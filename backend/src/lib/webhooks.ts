import { Prisma, WebhookEventStatus } from "@prisma/client";
import {
  buildRetryInputFromStoredRevenueCatPayload,
  processRevenueCatWebhook,
} from "@/iap/revenuecat/webhook";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import {
  enqueueWebhookProcessing,
  processWebhookEventById,
  toWebhookEventSummary,
  webhookEventSummarySelectFields,
} from "@/webhooks/processor";
import { sanitizeWebhookPayload } from "@/webhooks/sanitize";
import type { VerifiedWebhookEvent } from "@/webhooks/types";

function isProviderEventIdConflict(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  if (error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes("provider") && target.includes("eventId");
  }
  if (typeof target === "string") {
    return target.includes("provider") && target.includes("eventId");
  }
  return false;
}

function shouldProcessSynchronously() {
  return process.env.WEBHOOK_SYNC_PROCESSING === "true";
}

export async function receiveWebhookAndAck(verifiedEvent: VerifiedWebhookEvent) {
  const existing = await prisma.webhookEvent.findUnique({
    where: {
      provider_eventId: {
        provider: verifiedEvent.provider,
        eventId: verifiedEvent.eventId,
      },
    },
    select: webhookEventSummarySelectFields,
  });

  if (existing) {
    return {
      idempotent: true,
      webhookEvent: toWebhookEventSummary(existing),
      ackStatus: 200,
    };
  }

  const sanitizedPayload = sanitizeWebhookPayload(verifiedEvent.payload);

  let createdId: string;

  try {
    const created = await prisma.webhookEvent.create({
      data: {
        provider: verifiedEvent.provider,
        eventId: verifiedEvent.eventId,
        status: WebhookEventStatus.RECEIVED,
        payload: sanitizedPayload as Prisma.InputJsonValue,
        error: null,
      },
      select: {
        id: true,
      },
    });

    createdId = created.id;
  } catch (error) {
    if (!isProviderEventIdConflict(error)) {
      throw error;
    }

    const raced = await prisma.webhookEvent.findUnique({
      where: {
        provider_eventId: {
          provider: verifiedEvent.provider,
          eventId: verifiedEvent.eventId,
        },
      },
      select: webhookEventSummarySelectFields,
    });

    if (!raced) {
      throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to resolve idempotent webhook event.");
    }

    return {
      idempotent: true,
      webhookEvent: toWebhookEventSummary(raced),
      ackStatus: 200,
    };
  }

  if (shouldProcessSynchronously()) {
    await processWebhookEventById(createdId);
  } else {
    enqueueWebhookProcessing(createdId);
  }

  const latest = await prisma.webhookEvent.findUnique({
    where: { id: createdId },
    select: webhookEventSummarySelectFields,
  });

  if (!latest) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Webhook event disappeared after create.");
  }

  return {
    idempotent: false,
    webhookEvent: toWebhookEventSummary(latest),
    ackStatus: shouldProcessSynchronously() ? 200 : 202,
  };
}

export async function retryWebhookEvent(webhookEventId: string) {
  const event = await prisma.webhookEvent.findUnique({
    where: { id: webhookEventId },
    select: {
      id: true,
      provider: true,
      eventId: true,
      status: true,
      payload: true,
    },
  });

  if (!event) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Webhook event not found: ${webhookEventId}`);
  }

  if (event.provider === "revenuecat") {
    if (!event.payload || typeof event.payload !== "object" || Array.isArray(event.payload)) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        "Webhook payload is unavailable for RevenueCat retry.",
      );
    }

    const retryInput = buildRetryInputFromStoredRevenueCatPayload(
      event.payload,
      process.env.REVENUECAT_ENTITLEMENT_ID?.trim() || "premium",
    );

    await processRevenueCatWebhook(retryInput);

    const updated = await prisma.webhookEvent.findUnique({
      where: { id: webhookEventId },
      select: webhookEventSummarySelectFields,
    });

    if (!updated) {
      throw new ApiError(API_ERROR_CODE.INTERNAL, "Webhook event disappeared after retry.");
    }

    return toWebhookEventSummary(updated);
  }

  await prisma.webhookEvent.update({
    where: { id: webhookEventId },
    data: {
      status: WebhookEventStatus.RECEIVED,
      processedAt: null,
      error: null,
    },
  });

  if (shouldProcessSynchronously()) {
    await processWebhookEventById(webhookEventId);
  } else {
    enqueueWebhookProcessing(webhookEventId);
  }

  const updated = await prisma.webhookEvent.findUnique({
    where: { id: webhookEventId },
    select: webhookEventSummarySelectFields,
  });

  if (!updated) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Webhook event disappeared after retry.");
  }

  return toWebhookEventSummary(updated);
}
