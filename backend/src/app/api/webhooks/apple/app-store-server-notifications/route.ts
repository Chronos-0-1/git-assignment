import { VerificationException } from "@apple/app-store-server-library";
import { AuditAction } from "@prisma/client";
import {
  APPLE_WEBHOOK_MAX_SIGNED_PAYLOAD_BYTES,
  appleWebhookBodySchema,
} from "@/contracts";
import { handleAppleNotification } from "@/iap/apple/notifications/handleAppleNotification";
import { getAppleSignedDataVerifier } from "@/iap/apple/verifier";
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

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);
  const rawBody = await request.text();
  const rawBodyBytes = Buffer.byteLength(rawBody, "utf8");
  if (rawBodyBytes > APPLE_WEBHOOK_MAX_SIGNED_PAYLOAD_BYTES) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Webhook payload is too large.",
      413,
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected JSON.");
  }

  const bodyResult = appleWebhookBodySchema.safeParse(json);
  if (!bodyResult.success) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      formatSchemaError(bodyResult.error),
    );
  }

  const { verifier } = getAppleSignedDataVerifier();

  let decodedNotification;
  try {
    decodedNotification = await verifier.verifyAndDecodeNotification(
      bodyResult.data.signedPayload,
    );
  } catch (error) {
    if (error instanceof VerificationException) {
      throw new ApiError(
        API_ERROR_CODE.UNAUTHORIZED,
        "Invalid Apple notification signature.",
      );
    }

    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Apple notification verification failed.",
    );
  }

  await writeAuditLog({
    action: AuditAction.WEBHOOK_RECEIVED,
    actorRole: "reader",
    targetType: "WebhookEvent",
    targetId: decodedNotification.notificationUUID ?? null,
    message: "Apple webhook received.",
    meta: {
      provider: "APPLE",
      eventId: decodedNotification.notificationUUID ?? null,
      notificationType: decodedNotification.notificationType ?? null,
      subtype: decodedNotification.subtype ?? null,
    },
    requestContext,
  });

  try {
    await handleAppleNotification({
      signedPayload: bodyResult.data.signedPayload,
      decodedNotification,
      verifier,
    });
  } catch (error) {
    captureException(error, {
      requestId: requestContext.requestId,
      route: "/api/webhooks/apple/app-store-server-notifications",
      method: "POST",
      extra: {
        provider: "APPLE",
        eventId: decodedNotification.notificationUUID ?? null,
      },
    });

    await writeAuditLog({
      action: AuditAction.WEBHOOK_FAILED,
      actorRole: "reader",
      targetType: "WebhookEvent",
      targetId: decodedNotification.notificationUUID ?? null,
      message: "Apple webhook failed.",
      meta: {
        provider: "APPLE",
        eventId: decodedNotification.notificationUUID ?? null,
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
    targetId: decodedNotification.notificationUUID ?? null,
    message: "Apple webhook processed.",
    meta: {
      provider: "APPLE",
      eventId: decodedNotification.notificationUUID ?? null,
      notificationType: decodedNotification.notificationType ?? null,
    },
    requestContext,
  });

  return dataResponse({ ok: true });
});
