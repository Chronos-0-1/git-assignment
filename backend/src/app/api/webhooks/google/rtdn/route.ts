import { createHash } from "node:crypto";
import { AuditAction } from "@prisma/client";
import {
  GOOGLE_RTDN_MAX_MESSAGE_DATA_BYTES,
  googlePubSubPushBodySchema,
  googleRtdnDecodedPayloadSchema,
} from "@/contracts";
import { verifyGoogleRtdnOidcAuth } from "@/iap/google/rtdn/auth";
import { handleGoogleRtdn } from "@/iap/google/rtdn/handleGoogleRtdn";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { captureException } from "@/lib/sentry";

export const runtime = "nodejs";

function formatSchemaError(error: unknown) {
  if (!error || typeof error !== "object") {
    return "Invalid webhook payload.";
  }

  const maybeIssues = (error as { issues?: unknown }).issues;
  if (!Array.isArray(maybeIssues) || maybeIssues.length === 0) {
    return "Invalid webhook payload.";
  }

  const message = maybeIssues
    .map((issue) => {
      if (!issue || typeof issue !== "object") return "invalid";
      const path = Array.isArray((issue as { path?: unknown[] }).path)
        ? (issue as { path?: unknown[] }).path!.join(".")
        : "root";
      const text =
        typeof (issue as { message?: unknown }).message === "string"
          ? (issue as { message: string }).message
          : "invalid";
      return `${path}: ${text}`;
    })
    .join("; ");

  return `Invalid body. ${message}`;
}

function parseJsonOrThrow(rawBody: string) {
  try {
    return JSON.parse(rawBody) as unknown;
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected JSON.");
  }
}

function decodePubSubDataOrThrow(base64Data: string) {
  const normalized = base64Data.replace(/\s+/g, "");
  if (!normalized) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Pub/Sub message data is missing.");
  }

  const decodedBytes = Buffer.from(normalized, "base64");
  if (decodedBytes.byteLength > GOOGLE_RTDN_MAX_MESSAGE_DATA_BYTES) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Pub/Sub message data is too large.",
      413,
    );
  }

  const decodedText = decodedBytes.toString("utf8");
  if (!decodedText.trim()) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Pub/Sub message data must decode to non-empty JSON.",
    );
  }

  return decodedText;
}

function resolveEventId(messageId: string | undefined, messageData: string) {
  const normalizedMessageId = messageId?.trim();
  if (normalizedMessageId) {
    return normalizedMessageId;
  }

  const digest = createHash("sha256").update(messageData).digest("hex");
  return `google-rtdn-${digest}`;
}

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);
  await verifyGoogleRtdnOidcAuth(request);

  const rawBody = await request.text();
  const requestBody = parseJsonOrThrow(rawBody);

  const bodyResult = googlePubSubPushBodySchema.safeParse(requestBody);
  if (!bodyResult.success) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, formatSchemaError(bodyResult.error));
  }

  const pubsubMessage = bodyResult.data.message;
  const decodedMessageData = decodePubSubDataOrThrow(pubsubMessage.data);

  const decodedPayloadUnknown = parseJsonOrThrow(decodedMessageData);
  const payloadResult = googleRtdnDecodedPayloadSchema.safeParse(decodedPayloadUnknown);
  if (!payloadResult.success) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      formatSchemaError(payloadResult.error),
    );
  }

  const eventId = resolveEventId(
    pubsubMessage.messageId ?? pubsubMessage.message_id,
    pubsubMessage.data,
  );

  await writeAuditLog({
    action: AuditAction.WEBHOOK_RECEIVED,
    actorRole: "reader",
    targetType: "WebhookEvent",
    targetId: eventId,
    message: "Google RTDN webhook received.",
    meta: {
      provider: "GOOGLE",
      eventId,
      hasSubscriptionNotification: Boolean(payloadResult.data.subscriptionNotification),
      hasTestNotification: Boolean(payloadResult.data.testNotification),
      hasVoidedNotification: Boolean(payloadResult.data.voidedPurchaseNotification),
    },
    requestContext,
  });

  let result;
  try {
    result = await handleGoogleRtdn({
      eventId,
      payload: payloadResult.data,
    });
  } catch (error) {
    captureException(error, {
      requestId: requestContext.requestId,
      route: "/api/webhooks/google/rtdn",
      method: "POST",
      extra: {
        provider: "GOOGLE",
        eventId,
      },
    });

    await writeAuditLog({
      action: AuditAction.WEBHOOK_FAILED,
      actorRole: "reader",
      targetType: "WebhookEvent",
      targetId: eventId,
      message: "Google RTDN webhook failed.",
      meta: {
        provider: "GOOGLE",
        eventId,
        reason: error instanceof ApiError ? error.code : "WEBHOOK_FAILED",
      },
      requestContext,
    });
    throw error;
  }

  await writeAuditLog({
    action: AuditAction.WEBHOOK_PROCESSED,
    actorRole: "reader",
    targetType: "WebhookEvent",
    targetId: eventId,
    message: "Google RTDN webhook processed.",
    meta: {
      provider: "GOOGLE",
      eventId,
      deduped: result.idempotent,
    },
    requestContext,
  });

  return dataResponse({
    ok: true,
    deduped: result.idempotent,
  });
});
