import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { receiveWebhookAndAck } from "@/lib/webhooks";
import { ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateAsyncParams } from "@/lib/validate";
import { readRequestTextWithMaxSize } from "@/lib/webhookSecurity";
import { getWebhookProviderVerifier } from "@/webhooks/providers";

export const runtime = "nodejs";

const webhookProviderParamsSchema = z
  .object({
    provider: z.string().min(1),
  })
  .strict();

interface WebhookRouteContext {
  params: Promise<{ provider: string }>;
}

function resolveWebhookMaxBytes() {
  const raw = process.env.WEBHOOK_MAX_BYTES?.trim();
  const fallback = 256 * 1024;
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export const POST = withApiHandler<WebhookRouteContext>(async (request, context) => {
  const requestContext = getRequestContext(request);
  const { provider } = await validateAsyncParams(context.params, webhookProviderParamsSchema);
  const rawBody = await readRequestTextWithMaxSize(request, resolveWebhookMaxBytes());

  const verifier = getWebhookProviderVerifier(provider);
  const verifiedEvent = await verifier.verify({
    rawBody,
    headers: request.headers,
  });

  await writeAuditLog({
    action: AuditAction.WEBHOOK_RECEIVED,
    actorRole: "reader",
    targetType: "WebhookEvent",
    targetId: verifiedEvent.eventId,
    message: "Generic webhook received.",
    meta: {
      provider: verifiedEvent.provider,
      eventId: verifiedEvent.eventId,
      eventType: verifiedEvent.eventType,
    },
    requestContext,
  });

  let result;
  try {
    result = await receiveWebhookAndAck(verifiedEvent);
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.WEBHOOK_FAILED,
      actorRole: "reader",
      targetType: "WebhookEvent",
      targetId: verifiedEvent.eventId,
      message: "Generic webhook failed.",
      meta: {
        provider: verifiedEvent.provider,
        eventId: verifiedEvent.eventId,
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
    targetId: verifiedEvent.eventId,
    message: "Generic webhook processed.",
    meta: {
      provider: verifiedEvent.provider,
      eventId: verifiedEvent.eventId,
      idempotent: result.idempotent,
    },
    requestContext,
  });

  return dataResponse(
    {
      accepted: true,
      idempotent: result.idempotent,
      webhookEvent: result.webhookEvent,
    },
    { status: result.ackStatus },
  );
});
