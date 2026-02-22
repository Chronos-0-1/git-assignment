import {
  EntitlementStatus,
  Platform,
  Prisma,
} from "@prisma/client";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import {
  parseUserIdFromRevenueCatAppUserId,
} from "@/lib/revenuecat/appUserId";
import { getSubscriber, type RevenueCatEntitlementPayload } from "@/lib/revenuecat/client";
import { prisma } from "@/lib/prisma";

export { toRevenueCatAppUserId } from "@/lib/revenuecat/appUserId";

interface SyncRevenueCatSubscriberInput {
  appUserId: string;
  userIdHint?: string | null;
  entitlementId?: string;
  source?: string;
  lastEventType?: string | null;
  lastEventId?: string | null;
}

interface SyncRevenueCatSubscriberResult {
  appUserId: string;
  userId: string | null;
  entitlementId: string;
  isActive: boolean;
  expiresAt: Date | null;
  productId: string | null;
  source: "revenuecat";
  userMapped: boolean;
}

function normalizeSyncSource(source: string | undefined) {
  const normalized = source?.trim().toLowerCase();
  if (!normalized) return "reconcile";

  if (normalized === "webhook") return "webhook";
  if (normalized === "refresh") return "refresh";
  if (normalized === "reconcile") return "reconcile";
  if (normalized === "manual") return "manual";
  if (normalized === "admin_override") return "admin_override";
  if (normalized === "seed") return "seed";

  return "reconcile";
}

function resolveTrackedEntitlementId(input?: string) {
  const explicit = input?.trim();
  if (explicit) return explicit;

  const configured = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (configured) return configured;

  return "pro";
}

function normalizeString(value: unknown, max = 300) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function parseDateFromUnknown(value: unknown): Date | null {
  if (value === null || value === undefined) return null;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const maybeMillis = value > 10_000_000_000 ? value : value * 1000;
    const date = new Date(Math.trunc(maybeMillis));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric)) return null;
    const maybeMillis = numeric > 10_000_000_000 ? numeric : numeric * 1000;
    const date = new Date(Math.trunc(maybeMillis));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function mapStoreToPlatform(store: string | null): Platform | null {
  if (!store) return null;

  const normalized = store.trim().toUpperCase();

  if (normalized === "APP_STORE" || normalized === "MAC_APP_STORE") {
    return Platform.APPLE;
  }

  if (normalized === "PLAY_STORE") {
    return Platform.GOOGLE;
  }

  return null;
}

function resolveUserIdFromAppUserId(appUserId: string, userIdHint?: string | null) {
  const parsed = parseUserIdFromRevenueCatAppUserId(appUserId);
  if (parsed) return parsed;

  const hint = userIdHint?.trim();
  return hint || null;
}

async function resolveEffectiveUserId(userId: string) {
  let currentUserId = userId;
  const visited = new Set<string>();

  for (let depth = 0; depth < 8; depth += 1) {
    if (visited.has(currentUserId)) return null;
    visited.add(currentUserId);

    const user = await prisma.user.findUnique({
      where: { id: currentUserId },
      select: {
        id: true,
        status: true,
        deletedAt: true,
        mergedIntoUserId: true,
      },
    });

    if (!user || user.deletedAt) {
      return null;
    }

    if (user.status === "active") {
      return user.id;
    }

    if (user.status === "merged" && user.mergedIntoUserId) {
      currentUserId = user.mergedIntoUserId;
      continue;
    }

    return null;
  }

  return null;
}

function resolveEntitlementState(entitlementPayload?: RevenueCatEntitlementPayload) {
  if (!entitlementPayload) {
    return {
      found: false,
      isActive: false,
      expiresAt: null,
      productId: null,
      store: null,
      status: EntitlementStatus.REVOKED,
    };
  }

  const payloadObject = entitlementPayload as Record<string, unknown>;
  const expiresAt =
    parseDateFromUnknown(payloadObject.expires_date_ms) ??
    parseDateFromUnknown(payloadObject.expires_at_ms) ??
    parseDateFromUnknown(entitlementPayload.expires_date);
  const productId =
    normalizeString(payloadObject.product_identifier) ??
    normalizeString(payloadObject.product_id) ??
    null;
  const store = normalizeString(payloadObject.store) ?? null;

  const now = Date.now();
  const isActive = expiresAt ? expiresAt.getTime() > now : true;

  return {
    found: true,
    isActive,
    expiresAt,
    productId,
    store,
    status: isActive ? EntitlementStatus.ACTIVE : EntitlementStatus.EXPIRED,
  };
}

function toUserEntitlementSourceRef(appUserId: string) {
  return `revenuecat:subscriber:${appUserId}`;
}

export function toSafeSyncErrorSummary(error: unknown) {
  if (error instanceof ApiError) {
    return `${error.code}:${error.message}`.slice(0, 300);
  }

  if (error instanceof Error) {
    return `${error.name}:${error.message}`.slice(0, 300);
  }

  return "REVENUECAT_SYNC_FAILED";
}

export async function syncRevenueCatSubscriberEntitlement(
  input: SyncRevenueCatSubscriberInput,
): Promise<SyncRevenueCatSubscriberResult> {
  const appUserId = input.appUserId.trim();
  if (!appUserId) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "appUserId is required.");
  }

  const entitlementId = resolveTrackedEntitlementId(input.entitlementId);
  const syncSource = normalizeSyncSource(input.source);
  const lastEventType =
    normalizeString(input.lastEventType, 80) ?? "subscriber_sync";
  const lastEventId = normalizeString(input.lastEventId, 200) ?? null;
  const subscriber = await getSubscriber(appUserId);
  const entitlementPayload = subscriber.subscriber?.entitlements?.[entitlementId] ?? undefined;
  const resolved = resolveEntitlementState(entitlementPayload);

  const userId = resolveUserIdFromAppUserId(appUserId, input.userIdHint);
  if (!userId) {
    return {
      appUserId,
      userId: null,
      entitlementId,
      isActive: resolved.isActive,
      expiresAt: resolved.expiresAt,
      productId: resolved.productId,
      source: "revenuecat",
      userMapped: false,
    };
  }

  const effectiveUserId = await resolveEffectiveUserId(userId);
  if (!effectiveUserId) {
    return {
      appUserId,
      userId,
      entitlementId,
      isActive: resolved.isActive,
      expiresAt: resolved.expiresAt,
      productId: resolved.productId,
      source: "revenuecat",
      userMapped: false,
    };
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const entitlement = await tx.entitlement.upsert({
      where: {
        key: entitlementId,
      },
      update: {},
      create: {
        key: entitlementId,
        description: "RevenueCat tracked entitlement",
      },
      select: {
        id: true,
      },
    });

    await tx.userEntitlement.upsert({
      where: {
        userId_entitlementId: {
          userId: effectiveUserId,
          entitlementId: entitlement.id,
        },
      },
      create: {
        userId: effectiveUserId,
        entitlementId: entitlement.id,
        status: resolved.status,
        startedAt: now,
        expiresAt: resolved.expiresAt,
        sourcePlatform: mapStoreToPlatform(resolved.store),
        sourceRef: toUserEntitlementSourceRef(appUserId),
      },
      update: {
        status: resolved.status,
        expiresAt: resolved.expiresAt,
        sourcePlatform: mapStoreToPlatform(resolved.store),
        sourceRef: toUserEntitlementSourceRef(appUserId),
      },
      select: {
        id: true,
      },
    });

    await tx.subscriptionEntitlement.upsert({
      where: {
        appUserId_entitlementId: {
          appUserId,
          entitlementId,
        },
      },
      create: {
        appUserId,
        entitlementId,
        active: resolved.isActive,
        expiresAt: resolved.expiresAt,
        productId: resolved.productId,
        store: resolved.store,
        source: syncSource,
        lastSyncedAt: now,
        lastEventType,
        lastEventId,
        lastEventAt: now,
        rawEvent: {
          syncedAt: now.toISOString(),
          appUserId,
          entitlementId,
          hasEntitlement: resolved.found,
          active: resolved.isActive,
          expiresAt: resolved.expiresAt ? resolved.expiresAt.toISOString() : null,
          productId: resolved.productId,
          store: resolved.store,
        } as Prisma.InputJsonValue,
      },
      update: {
        active: resolved.isActive,
        expiresAt: resolved.expiresAt,
        productId: resolved.productId,
        store: resolved.store,
        source: syncSource,
        lastSyncedAt: now,
        lastEventType,
        lastEventId,
        lastEventAt: now,
        rawEvent: {
          syncedAt: now.toISOString(),
          appUserId,
          entitlementId,
          hasEntitlement: resolved.found,
          active: resolved.isActive,
          expiresAt: resolved.expiresAt ? resolved.expiresAt.toISOString() : null,
          productId: resolved.productId,
          store: resolved.store,
        } as Prisma.InputJsonValue,
      },
      select: {
        id: true,
      },
    });

    await tx.appUserAlias.upsert({
      where: {
        alias: effectiveUserId,
      },
      create: {
        alias: effectiveUserId,
        appUserId,
      },
      update: {
        appUserId,
      },
      select: {
        id: true,
      },
    });

    if (userId !== effectiveUserId) {
      await tx.appUserAlias.upsert({
        where: {
          alias: userId,
        },
        create: {
          alias: userId,
          appUserId,
        },
        update: {
          appUserId,
        },
        select: {
          id: true,
        },
      });
    }
  });

  return {
    appUserId,
    userId: effectiveUserId,
    entitlementId,
    isActive: resolved.isActive,
    expiresAt: resolved.expiresAt,
    productId: resolved.productId,
    source: "revenuecat",
    userMapped: true,
  };
}
