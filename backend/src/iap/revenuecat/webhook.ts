import { createHash } from "node:crypto";
import {
  EntitlementStatus,
  Platform,
  Prisma,
  type PrismaClient,
  WebhookEventStatus,
} from "@prisma/client";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import { parseUserIdFromRevenueCatAppUserId } from "@/lib/revenuecat/appUserId";
import { timingSafeEqualStr } from "@/lib/webhookSecurity";
import {
  createReceivedEventIfNotExists,
  markFailed,
  markProcessed,
  markProcessing,
} from "@/repositories/webhookEvents";

const REVENUECAT_PROVIDER = "revenuecat";
const REVENUECAT_EVENT_HASH_PREFIX = "revenuecat-hash-";

const revenueCatEventSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    type: z.string().trim().min(1).optional(),
    app_user_id: z.string().trim().min(1).optional(),
    original_app_user_id: z.string().trim().min(1).optional(),
    aliases: z.array(z.string().trim().min(1)).optional(),
    entitlement_ids: z.array(z.string().trim().min(1)).optional(),
    expiration_at_ms: z.union([z.number(), z.string()]).nullable().optional(),
    event_timestamp_ms: z.union([z.number(), z.string()]).optional(),
    product_id: z.string().trim().min(1).optional(),
    store: z.string().trim().min(1).optional(),
    environment: z.string().trim().min(1).optional(),
  })
  .passthrough();

const revenueCatWebhookBodySchema = z
  .object({
    api_version: z.union([z.string(), z.number()]).optional(),
    event: revenueCatEventSchema,
  })
  .passthrough();

const revenueCatStoredPayloadSummarySchema = z
  .object({
    provider: z.literal("revenuecat").optional(),
    eventId: z.string().trim().min(1),
    eventType: z.string().trim().min(1),
    appUserId: z.string().trim().min(1),
    entitlementIds: z.array(z.string().trim().min(1)).default([]),
    trackedEntitlementId: z.string().trim().min(1).optional(),
    eventAt: z.string().datetime({ offset: true }),
    expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
    productId: z.string().trim().min(1).nullable().optional(),
    store: z.string().trim().min(1).nullable().optional(),
    environment: z.string().trim().min(1).nullable().optional(),
  })
  .passthrough();

type RevenueCatEvent = z.infer<typeof revenueCatEventSchema>;
type RevenueCatWebhookBody = z.infer<typeof revenueCatWebhookBodySchema>;

interface NormalizedRevenueCatEvent {
  eventId: string;
  eventType: string;
  appUserId: string;
  entitlementIds: string[];
  hasTrackedEntitlement: boolean;
  eventAt: Date;
  expiresAt: Date | null;
  productId: string | null;
  store: string | null;
  environment: string | null;
  active: boolean;
  aliases: string[];
}

interface RevenueCatPayloadSummary {
  provider: "revenuecat";
  eventId: string;
  eventType: string;
  appUserId: string;
  entitlementIds: string[];
  trackedEntitlementId: string;
  hasTrackedEntitlement: boolean;
  eventAt: string;
  expiresAt: string | null;
  productId: string | null;
  store: string | null;
  environment: string | null;
}

interface ProcessRevenueCatWebhookInput {
  trackedEntitlementId: string;
  rawBody: string;
}

interface RevenueCatRetryInput {
  trackedEntitlementId: string;
  rawBody: string;
}

interface ProcessRevenueCatWebhookResult {
  ok: true;
  idempotent: boolean;
  duplicate: boolean;
  eventId: string;
  webhookEventId: string;
}

type TxClient = Prisma.TransactionClient | PrismaClient;

function normalizeString(value: unknown, maxLength = 400) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function toEpochMsFromIso(value: string | null | undefined) {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.getTime();
}

function normalizeMs(value: number | string | null | undefined) {
  if (value === null || value === undefined) return null;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return Math.trunc(value);
  }

  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.trunc(parsed);
}

function dateFromEpochMs(value: number | null) {
  if (value === null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function mapSourcePlatform(store: string | null): Platform | null {
  if (!store) {
    return null;
  }

  const normalized = store.toUpperCase();
  if (normalized === "APP_STORE" || normalized === "MAC_APP_STORE") {
    return Platform.APPLE;
  }

  if (normalized === "PLAY_STORE") {
    return Platform.GOOGLE;
  }

  return null;
}

function resolveUserEntitlementStatus(event: NormalizedRevenueCatEvent) {
  if (event.active) {
    return EntitlementStatus.ACTIVE;
  }

  if (event.hasTrackedEntitlement || event.expiresAt) {
    return EntitlementStatus.EXPIRED;
  }

  return EntitlementStatus.REVOKED;
}

async function applyRevenueCatEntitlementToUser(
  tx: TxClient,
  event: NormalizedRevenueCatEvent,
  trackedEntitlementId: string,
) {
  const userId = parseUserIdFromRevenueCatAppUserId(event.appUserId);
  if (!userId) {
    return;
  }

  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt || user.status !== "active") {
    return;
  }

  const entitlement = await tx.entitlement.upsert({
    where: { key: trackedEntitlementId },
    update: {},
    create: {
      key: trackedEntitlementId,
      description: "RevenueCat tracked entitlement",
    },
    select: { id: true },
  });

  const status = resolveUserEntitlementStatus(event);
  const now = new Date();
  const expiresAt =
    event.expiresAt ??
    (status === EntitlementStatus.ACTIVE ? null : event.eventAt ?? now);

  await tx.userEntitlement.upsert({
    where: {
      userId_entitlementId: {
        userId: user.id,
        entitlementId: entitlement.id,
      },
    },
    create: {
      userId: user.id,
      entitlementId: entitlement.id,
      status,
      startedAt: event.eventAt,
      expiresAt,
      sourcePlatform: mapSourcePlatform(event.store),
      sourceRef: `revenuecat:${event.eventId}`,
    },
    update: {
      status,
      startedAt: event.eventAt,
      expiresAt,
      sourcePlatform: mapSourcePlatform(event.store),
      sourceRef: `revenuecat:${event.eventId}`,
    },
  });
}

export function assertRevenueCatWebhookAuthorized(request: Request) {
  const secret = normalizeString(
    process.env.REVENUECAT_WEBHOOK_AUTH ?? process.env.REVENUECAT_WEBHOOK_SECRET,
  );
  if (!secret) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "RevenueCat webhook auth is not configured.",
    );
  }

  const normalizedSecret = secret.replace(/^Bearer\s+/i, "");
  const expected = `Bearer ${normalizedSecret}`;
  const actual = normalizeString(request.headers.get("authorization"));
  if (!actual) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Missing RevenueCat webhook authorization.",
    );
  }

  if (!timingSafeEqualStr(expected, actual)) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Invalid RevenueCat webhook authorization.",
    );
  }
}

function parseRevenueCatWebhookBody(rawBody: string) {
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected JSON.");
  }

  const result = revenueCatWebhookBodySchema.safeParse(json);
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join(".") : "root";
        return `${path}: ${issue.message}`;
      })
      .join("; ");
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `Invalid body. ${message}`);
  }

  return result.data;
}

function resolveEventId(event: RevenueCatEvent) {
  const explicit = normalizeString(event.id);
  if (explicit) return explicit;

  const digest = createHash("sha256")
    .update(JSON.stringify(event))
    .digest("hex");
  return `${REVENUECAT_EVENT_HASH_PREFIX}${digest}`;
}

function normalizeAliases(event: RevenueCatEvent, appUserId: string) {
  const aliases = new Set<string>();

  for (const alias of event.aliases ?? []) {
    const normalized = normalizeString(alias);
    if (!normalized) continue;
    if (normalized === appUserId) continue;
    aliases.add(normalized);
  }

  const originalAppUserId = normalizeString(event.original_app_user_id);
  if (originalAppUserId && originalAppUserId !== appUserId) {
    aliases.add(originalAppUserId);
  }

  return [...aliases];
}

function normalizeRevenueCatEvent(
  body: RevenueCatWebhookBody,
  trackedEntitlementId: string,
): NormalizedRevenueCatEvent {
  const event = body.event;
  const appUserId = normalizeString(event.app_user_id);

  if (!appUserId) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Missing event.app_user_id.");
  }

  const entitlementIds = Array.from(
    new Set(
      (event.entitlement_ids ?? [])
        .map((value) => value.trim())
        .filter((value) => value.length > 0)
        .slice(0, 50),
    ),
  );

  const eventId = resolveEventId(event);
  const eventType = normalizeString(event.type)?.toUpperCase() ?? "UNKNOWN";

  const eventAtMs = normalizeMs(event.event_timestamp_ms);
  const eventAt = dateFromEpochMs(eventAtMs) ?? new Date();

  const expiresAtMs = normalizeMs(event.expiration_at_ms);
  const expiresAt = dateFromEpochMs(expiresAtMs);

  const hasTrackedEntitlement = entitlementIds.includes(trackedEntitlementId);

  let active = hasTrackedEntitlement;
  if (eventType === "EXPIRATION") {
    active = false;
  } else if (expiresAt) {
    active = hasTrackedEntitlement && expiresAt.getTime() > Date.now();
  }

  return {
    eventId,
    eventType,
    appUserId,
    entitlementIds,
    hasTrackedEntitlement,
    eventAt,
    expiresAt,
    productId: normalizeString(event.product_id),
    store: normalizeString(event.store),
    environment: normalizeString(event.environment),
    active,
    aliases: normalizeAliases(event, appUserId),
  };
}

function toPayloadSummary(
  event: NormalizedRevenueCatEvent,
  trackedEntitlementId: string,
): RevenueCatPayloadSummary {
  return {
    provider: "revenuecat",
    eventId: event.eventId,
    eventType: event.eventType,
    appUserId: event.appUserId,
    entitlementIds: event.entitlementIds,
    trackedEntitlementId,
    hasTrackedEntitlement: event.hasTrackedEntitlement,
    eventAt: event.eventAt.toISOString(),
    expiresAt: event.expiresAt ? event.expiresAt.toISOString() : null,
    productId: event.productId,
    store: event.store,
    environment: event.environment,
  };
}

function toRawEventSnapshot(
  event: NormalizedRevenueCatEvent,
  trackedEntitlementId: string,
): Prisma.InputJsonValue {
  return {
    eventId: event.eventId,
    type: event.eventType,
    appUserId: event.appUserId,
    aliases: event.aliases,
    entitlementIds: event.entitlementIds,
    trackedEntitlementId,
    hasTrackedEntitlement: event.hasTrackedEntitlement,
    active: event.active,
    productId: event.productId,
    store: event.store,
    environment: event.environment,
    eventAt: event.eventAt.toISOString(),
    expiresAt: event.expiresAt ? event.expiresAt.toISOString() : null,
  };
}

export function buildRetryInputFromStoredRevenueCatPayload(
  payload: unknown,
  fallbackTrackedEntitlementId?: string,
): RevenueCatRetryInput {
  const parsed = revenueCatStoredPayloadSummarySchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Webhook payload is not retryable for RevenueCat.",
    );
  }

  const summary = parsed.data;
  const trackedEntitlementId =
    normalizeString(summary.trackedEntitlementId) ??
    normalizeString(fallbackTrackedEntitlementId) ??
    "premium";

  const eventPayload: Record<string, unknown> = {
    id: summary.eventId,
    type: summary.eventType,
    app_user_id: summary.appUserId,
    entitlement_ids: summary.entitlementIds,
    product_id: summary.productId ?? undefined,
    store: summary.store ?? undefined,
    environment: summary.environment ?? undefined,
  };

  const eventTimestampMs = toEpochMsFromIso(summary.eventAt);
  if (typeof eventTimestampMs === "number") {
    eventPayload.event_timestamp_ms = eventTimestampMs;
  }

  const expirationTimestampMs = toEpochMsFromIso(summary.expiresAt ?? null);
  if (typeof expirationTimestampMs === "number") {
    eventPayload.expiration_at_ms = expirationTimestampMs;
  } else {
    eventPayload.expiration_at_ms = null;
  }

  return {
    trackedEntitlementId,
    rawBody: JSON.stringify({
      api_version: "ops-retry",
      event: eventPayload,
    }),
  };
}

export async function processRevenueCatWebhook(
  input: ProcessRevenueCatWebhookInput,
): Promise<ProcessRevenueCatWebhookResult> {
  const trackedEntitlementId = normalizeString(input.trackedEntitlementId) ?? "premium";

  const body = parseRevenueCatWebhookBody(input.rawBody);
  const normalizedEvent = normalizeRevenueCatEvent(body, trackedEntitlementId);
  const payloadSummary = toPayloadSummary(normalizedEvent, trackedEntitlementId);

  const received = await createReceivedEventIfNotExists(
    {
      provider: REVENUECAT_PROVIDER,
      eventId: normalizedEvent.eventId,
      payloadSummary: payloadSummary as unknown as Prisma.InputJsonValue,
    },
    prisma,
    { allowRetryOnFailed: true },
  );

  if (received.idempotent && received.event.status === WebhookEventStatus.PROCESSED) {
    return {
      ok: true,
      idempotent: true,
      duplicate: true,
      eventId: normalizedEvent.eventId,
      webhookEventId: received.event.id,
    };
  }

  if (received.idempotent && received.event.status === WebhookEventStatus.PROCESSING) {
    return {
      ok: true,
      idempotent: true,
      duplicate: true,
      eventId: normalizedEvent.eventId,
      webhookEventId: received.event.id,
    };
  }

  await markProcessing(received.event.id);

  try {
    await prisma.$transaction(async (tx) => {
      for (const alias of normalizedEvent.aliases) {
        await tx.appUserAlias.upsert({
          where: { alias },
          create: {
            alias,
            appUserId: normalizedEvent.appUserId,
          },
          update: {
            appUserId: normalizedEvent.appUserId,
          },
          select: { id: true },
        });
      }

      const existingEntitlement = await tx.subscriptionEntitlement.findUnique({
        where: {
          appUserId_entitlementId: {
            appUserId: normalizedEvent.appUserId,
            entitlementId: trackedEntitlementId,
          },
        },
        select: {
          id: true,
          overrideActive: true,
        },
      });

      const now = new Date();
      if (!existingEntitlement) {
        await tx.subscriptionEntitlement.create({
          data: {
            appUserId: normalizedEvent.appUserId,
            entitlementId: trackedEntitlementId,
            active: normalizedEvent.active,
            productId: normalizedEvent.productId,
            store: normalizedEvent.store,
            environment: normalizedEvent.environment,
            expiresAt: normalizedEvent.expiresAt,
            lastEventId: normalizedEvent.eventId,
            lastEventType: normalizedEvent.eventType,
            lastEventAt: normalizedEvent.eventAt,
            lastSyncedAt: now,
            source: "webhook",
            rawEvent: toRawEventSnapshot(normalizedEvent, trackedEntitlementId),
          },
          select: { id: true },
        });
      } else if (existingEntitlement.overrideActive !== null) {
        await tx.subscriptionEntitlement.update({
          where: {
            id: existingEntitlement.id,
          },
          data: {
            source: "admin_override",
            lastSyncedAt: now,
            lastEventId: normalizedEvent.eventId,
            lastEventType: normalizedEvent.eventType,
            lastEventAt: normalizedEvent.eventAt,
            rawEvent: toRawEventSnapshot(normalizedEvent, trackedEntitlementId),
          },
          select: { id: true },
        });
      } else {
        await tx.subscriptionEntitlement.update({
          where: {
            id: existingEntitlement.id,
          },
          data: {
            active: normalizedEvent.active,
            productId: normalizedEvent.productId,
            store: normalizedEvent.store,
            environment: normalizedEvent.environment,
            expiresAt: normalizedEvent.expiresAt,
            source: "webhook",
            lastSyncedAt: now,
            lastEventId: normalizedEvent.eventId,
            lastEventType: normalizedEvent.eventType,
            lastEventAt: normalizedEvent.eventAt,
            rawEvent: toRawEventSnapshot(normalizedEvent, trackedEntitlementId),
          },
          select: { id: true },
        });
      }

      await applyRevenueCatEntitlementToUser(
        tx,
        normalizedEvent,
        trackedEntitlementId,
      );

      await markProcessed(received.event.id, undefined, tx);
    });
  } catch (error) {
    const reason =
      error instanceof ApiError
        ? `${error.code}:${error.message}`
        : "REVENUECAT_PROCESSING_FAILED";

    try {
      await markFailed(received.event.id, reason);
    } catch {
      // Best-effort failure marker.
    }

    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Failed to process RevenueCat webhook event.",
    );
  }

  return {
    ok: true,
    idempotent: received.idempotent,
    duplicate: false,
    eventId: normalizedEvent.eventId,
    webhookEventId: received.event.id,
  };
}
