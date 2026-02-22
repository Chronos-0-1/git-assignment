import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getSubscriber } from "@/lib/revenuecat/client";
import { prisma } from "@/lib/prisma";

interface ReconcileOptions {
  requestedBy?: string;
  mode?: "manual_user" | "batch_recent" | "self_refresh";
}

interface ReconcileResult {
  active: boolean;
  expiresAt: Date | null;
  productId: string | null;
  updated: boolean;
  source: string;
}

function resolveTrackedEntitlementId() {
  const value = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (value) return value;
  return "premium";
}

function isOverrideEnabled() {
  const raw = process.env.ENTITLEMENT_OVERRIDE_ENABLED?.trim();
  if (!raw) return true;
  return raw.toLowerCase() === "true";
}

function parseIsoDate(value: string | null | undefined) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

function toBooleanActive(expiresAt: Date | null) {
  if (!expiresAt) return false;
  return expiresAt.getTime() > Date.now();
}

function selectEffectiveValues(row: {
  active: boolean;
  expiresAt: Date | null;
  productId: string | null;
  overrideActive: boolean | null;
  overrideExpiresAt: Date | null;
}): {
  active: boolean;
  expiresAt: Date | null;
  productId: string | null;
  source: "admin_override";
} {
  const overrideActive = row.overrideActive ?? false;
  return {
    active: overrideActive,
    expiresAt: row.overrideExpiresAt,
    productId: row.productId,
    source: "admin_override",
  };
}

function isDifferentValue(
  current: {
    active: boolean;
    expiresAt: Date | null;
    productId: string | null;
    source: string | null;
  } | null,
  next: {
    active: boolean;
    expiresAt: Date | null;
    productId: string | null;
    source: string;
  },
) {
  if (!current) return true;
  const currentExpiresAt = current.expiresAt?.getTime() ?? null;
  const nextExpiresAt = next.expiresAt?.getTime() ?? null;
  return (
    current.active !== next.active ||
    currentExpiresAt !== nextExpiresAt ||
    (current.productId ?? null) !== (next.productId ?? null) ||
    (current.source ?? null) !== next.source
  );
}

export async function reconcileUserEntitlement(
  userId: string,
  options: ReconcileOptions = {},
): Promise<ReconcileResult> {
  const entitlementId = resolveTrackedEntitlementId();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt || user.status !== "active") {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  const existing = await prisma.subscriptionEntitlement.findUnique({
    where: {
      appUserId_entitlementId: {
        appUserId: userId,
        entitlementId,
      },
    },
    select: {
      id: true,
      active: true,
      expiresAt: true,
      productId: true,
      source: true,
      overrideActive: true,
      overrideExpiresAt: true,
    },
  });

  if (isOverrideEnabled() && existing && existing.overrideActive !== null) {
    const effective = selectEffectiveValues(existing);

    await prisma.subscriptionEntitlement.update({
      where: { id: existing.id },
      data: {
        source: "admin_override",
        lastSyncedAt: new Date(),
      },
      select: { id: true },
    });

    return {
      active: effective.active,
      expiresAt: effective.expiresAt,
      productId: effective.productId,
      updated: false,
      source: effective.source,
    };
  }

  const subscriber = await getSubscriber(userId);
  const entitlementPayload =
    subscriber.subscriber?.entitlements?.[entitlementId] ?? undefined;

  const expiresAt = parseIsoDate(entitlementPayload?.expires_date);
  const productId = entitlementPayload?.product_identifier?.trim() || null;
  const store = entitlementPayload?.store?.trim() || null;
  const active = toBooleanActive(expiresAt);
  const source = "reconcile";
  const updated = isDifferentValue(existing, {
    active,
    expiresAt,
    productId,
    source,
  });

  const now = new Date();
  await prisma.subscriptionEntitlement.upsert({
    where: {
      appUserId_entitlementId: {
        appUserId: userId,
        entitlementId,
      },
    },
    create: {
      appUserId: userId,
      entitlementId,
      active,
      expiresAt,
      productId,
      store,
      source,
      lastSyncedAt: now,
      lastEventType: options.mode ?? "reconcile",
      lastEventAt: now,
      lastEventId: null,
      rawEvent: {
        type: "RECONCILE",
        requestedBy: options.requestedBy ?? null,
        mode: options.mode ?? "manual_user",
        syncedAt: now.toISOString(),
      },
    },
    update: {
      active,
      expiresAt,
      productId,
      store,
      source,
      lastSyncedAt: now,
      lastEventType: options.mode ?? "reconcile",
      lastEventAt: now,
      rawEvent: {
        type: "RECONCILE",
        requestedBy: options.requestedBy ?? null,
        mode: options.mode ?? "manual_user",
        syncedAt: now.toISOString(),
      },
    },
    select: { id: true },
  });

  return {
    active,
    expiresAt,
    productId,
    updated,
    source,
  };
}

export async function createEntitlementReconcileRun(input: {
  mode: string;
  requestedBy?: string;
  targetUserId?: string;
}) {
  return prisma.entitlementReconcileRun.create({
    data: {
      mode: input.mode,
      requestedBy: input.requestedBy ?? null,
      targetUserId: input.targetUserId ?? null,
    },
    select: {
      id: true,
    },
  });
}

export async function finalizeEntitlementReconcileRun(input: {
  runId: string;
  ok: boolean;
  processed: number;
  updated: number;
  error?: string | null;
}) {
  await prisma.entitlementReconcileRun.update({
    where: { id: input.runId },
    data: {
      ok: input.ok,
      processed: input.processed,
      updated: input.updated,
      error: input.error ?? null,
      finishedAt: new Date(),
    },
    select: { id: true },
  });
}
