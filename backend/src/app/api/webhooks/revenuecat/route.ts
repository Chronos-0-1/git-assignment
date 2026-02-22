import { AuditAction, Prisma, WebhookEventStatus } from "@prisma/client";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse } from "@/lib/api-response";
import { syncEntitlementFromRevenueCat } from "@/billing/entitlementSync";
import { prisma } from "@/lib/prisma";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { readRequestTextWithMaxSize } from "@/lib/webhookSecurity";
import { assertRevenueCatWebhookAuthorized } from "@/iap/revenuecat/webhook";
import {
  createReceivedEventIfNotExists,
  markProcessing,
  markProcessed,
} from "@/repositories/webhookEvents";
import {
  parseUserIdFromRevenueCatAppUserId,
  upsertRevenueCatSyncJob,
} from "@/repositories/subscriptionSyncJobs";
import { sanitizeWebhookPayload } from "@/webhooks/sanitize";

export const runtime = "nodejs";

const revenueCatWebhookBodySchema = z
  .object({
    api_version: z.union([z.string(), z.number()]).optional(),
    event: z
      .object({
        id: z.string().trim().min(1),
        type: z.string().trim().min(1).optional(),
        app_user_id: z.string().trim().min(1).optional(),
        entitlement_ids: z.array(z.string().trim().min(1)).optional(),
        expiration_at_ms: z.union([z.number(), z.string()]).nullable().optional(),
      })
      .passthrough(),
    app_user_id: z.string().trim().min(1).optional(),
  })
  .passthrough();

function resolveRevenueCatWebhookMaxBytes() {
  const raw = process.env.REVENUECAT_WEBHOOK_MAX_BYTES?.trim();
  const fallback = 256 * 1024;
  if (!raw) return fallback;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;

  return Math.floor(parsed);
}

function resolveTrackedEntitlementId() {
  const configured = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (configured) return configured;
  return "pro";
}

function parseRevenueCatWebhookBody(rawBody: string) {
  let json: unknown;

  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected JSON.");
  }

  const parsed = revenueCatWebhookBodySchema.safeParse(json);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join(".") : "root";
        return `${path}: ${issue.message}`;
      })
      .join("; ");

    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `Invalid body. ${message}`);
  }

  return parsed.data;
}

function toStoredPayload(body: z.infer<typeof revenueCatWebhookBodySchema>) {
  const trackedEntitlementId = resolveTrackedEntitlementId();
  const appUserId = body.event.app_user_id ?? body.app_user_id ?? null;
  const entitlementIds = body.event.entitlement_ids ?? [];
  const hasTrackedEntitlement =
    appUserId !== null && entitlementIds.includes(trackedEntitlementId);
  const nowIso = new Date().toISOString();

  const payload = {
    provider: "revenuecat",
    eventId: body.event.id,
    eventType: body.event.type ?? "UNKNOWN",
    appUserId,
    entitlementIds,
    trackedEntitlementId,
    hasTrackedEntitlement,
    eventAt: nowIso,
    expiresAt: null,
    productId: null,
    store: null,
    environment: null,
  };

  return sanitizeWebhookPayload(payload) as Prisma.InputJsonValue;
}

function buildWebhookSummary(input: {
  eventType: string | null;
  appUserId: string | null;
  trackedEntitlementMatched: boolean;
}) {
  const typePart = input.eventType?.trim() || "UNKNOWN";
  const userPart = input.appUserId ? "appUserId:present" : "appUserId:missing";
  const trackedPart = input.trackedEntitlementMatched ? "entitlement:tracked" : "entitlement:other";
  return `${typePart} | ${userPart} | ${trackedPart}`.slice(0, 280);
}

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);
  try {
    assertRevenueCatWebhookAuthorized(request);
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.WEBHOOK_FAILED,
      actorRole: "reader",
      targetType: "WebhookEvent",
      message: "webhook_revenuecat_unauthorized",
      meta: {
        provider: "revenuecat",
        reason: "unauthorized",
      },
      requestContext,
    });
    throw error;
  }

  const rawBody = await readRequestTextWithMaxSize(
    request,
    resolveRevenueCatWebhookMaxBytes(),
  );

  const body = parseRevenueCatWebhookBody(rawBody);
  const eventId = body.event.id.trim();
  const eventType = body.event.type?.trim() || null;
  const appUserId = body.event.app_user_id?.trim() || body.app_user_id?.trim() || null;
  const trackedEntitlementId = resolveTrackedEntitlementId();
  const trackedEntitlementMatched =
    appUserId !== null && (body.event.entitlement_ids ?? []).includes(trackedEntitlementId);
  const userId = appUserId ? parseUserIdFromRevenueCatAppUserId(appUserId) : null;

  const received = await createReceivedEventIfNotExists(
    {
      provider: "revenuecat",
      eventId,
      payloadSummary: toStoredPayload(body),
      appUserId,
      eventType,
      userId,
      summary: buildWebhookSummary({
        eventType,
        appUserId,
        trackedEntitlementMatched,
      }),
    },
    prisma,
    { allowRetryOnFailed: true },
  );

  let queued = false;
  let synced = false;

  if (!received.idempotent && appUserId) {
    await markProcessing(received.event.id);

    try {
      await syncEntitlementFromRevenueCat({
        userId,
        rcAppUserId: appUserId,
        source: "webhook",
        providerEventId: eventId,
        eventType,
        note: "webhook_converged_via_rc_rest",
      });
      await markProcessed(received.event.id);
      synced = true;
    } catch {
      await upsertRevenueCatSyncJob({
        appUserId,
        userId,
      });
      await markProcessed(received.event.id, { note: "sync_deferred_to_job" });
      queued = true;
    }
  }

  if (
    received.idempotent &&
    received.event.status !== WebhookEventStatus.PROCESSED &&
    appUserId
  ) {
    queued = true;
  }

  if (!appUserId && received.event.status !== WebhookEventStatus.PROCESSED) {
    await markProcessed(received.event.id);
  }

  await writeAuditLog({
    action: AuditAction.WEBHOOK_RECEIVED,
    actorRole: "reader",
    targetType: "WebhookEvent",
    targetId: eventId,
    message: "webhook_revenuecat_received",
    meta: {
      provider: "revenuecat",
      duplicate: received.idempotent,
      queued,
      synced,
      hasAppUserId: Boolean(appUserId),
      eventType: body.event.type ?? "UNKNOWN",
    },
    requestContext,
  });

  return dataResponse({
    ok: true,
    duplicate: received.idempotent,
    queued,
    synced,
  });
});
