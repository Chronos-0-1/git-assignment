import {
  Prisma,
  WebhookEventStatus,
  type PrismaClient,
} from "@prisma/client";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

const webhookEventSelect = {
  id: true,
  provider: true,
  eventId: true,
  status: true,
  appUserId: true,
  eventType: true,
  userId: true,
  summary: true,
  receivedAt: true,
  processedAt: true,
  error: true,
} satisfies Prisma.WebhookEventSelect;

export type WebhookEventRecord = Prisma.WebhookEventGetPayload<{
  select: typeof webhookEventSelect;
}>;

interface CreateWebhookEventOptions {
  allowRetryOnFailed?: boolean;
}

function normalizeWebhookErrorMessage(message: string | null | undefined) {
  if (!message) return null;
  return message.trim().slice(0, 400);
}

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

export async function createReceivedEventIfNotExists(
  input: {
    provider: string;
    eventId: string;
    payloadSummary: Prisma.InputJsonValue;
    appUserId?: string | null;
    eventType?: string | null;
    userId?: string | null;
    summary?: string | null;
  },
  db: DbClient = prisma,
  options: CreateWebhookEventOptions = {},
) {
  const existing = await db.webhookEvent.findUnique({
    where: {
      provider_eventId: {
        provider: input.provider,
        eventId: input.eventId,
      },
    },
    select: webhookEventSelect,
  });

  if (existing) {
    if (options.allowRetryOnFailed && existing.status === WebhookEventStatus.FAILED) {
      const resetResult = await db.webhookEvent.updateMany({
        where: {
          id: existing.id,
          status: WebhookEventStatus.FAILED,
        },
        data: {
          status: WebhookEventStatus.RECEIVED,
          processedAt: null,
          error: null,
          payload: input.payloadSummary,
          appUserId: input.appUserId?.trim() || null,
          eventType: input.eventType?.trim() || null,
          userId: input.userId?.trim() || null,
          summary: input.summary?.trim() || null,
        },
      });

      if (resetResult.count > 0) {
        const retried = await db.webhookEvent.findUnique({
          where: {
            id: existing.id,
          },
          select: webhookEventSelect,
        });

        if (!retried) {
          throw new ApiError(
            API_ERROR_CODE.INTERNAL,
            "Failed to reset webhook event for retry.",
          );
        }

        return {
          idempotent: false,
          event: retried,
        };
      }
    }

    return {
      idempotent: true,
      event: existing,
    };
  }

  try {
    const created = await db.webhookEvent.create({
      data: {
        provider: input.provider,
        eventId: input.eventId,
        status: WebhookEventStatus.RECEIVED,
        payload: input.payloadSummary,
        appUserId: input.appUserId?.trim() || null,
        eventType: input.eventType?.trim() || null,
        userId: input.userId?.trim() || null,
        summary: input.summary?.trim() || null,
        error: null,
        processedAt: null,
      },
      select: webhookEventSelect,
    });

    return {
      idempotent: false,
      event: created,
    };
  } catch (error) {
    if (!isProviderEventIdConflict(error)) {
      throw error;
    }

    const raced = await db.webhookEvent.findUnique({
      where: {
        provider_eventId: {
          provider: input.provider,
          eventId: input.eventId,
        },
      },
      select: webhookEventSelect,
    });

    if (!raced) {
      throw new ApiError(
        API_ERROR_CODE.INTERNAL,
        "Failed to resolve webhook event idempotency.",
      );
    }

    return {
      idempotent: true,
      event: raced,
    };
  }
}

export async function markProcessing(webhookEventId: string, db: DbClient = prisma) {
  await db.webhookEvent.update({
    where: { id: webhookEventId },
    data: {
      status: WebhookEventStatus.PROCESSING,
      error: null,
    },
    select: { id: true },
  });
}

export async function markProcessed(
  webhookEventId: string,
  options?: { note?: string | null },
  db: DbClient = prisma,
) {
  return db.webhookEvent.update({
    where: { id: webhookEventId },
    data: {
      status: WebhookEventStatus.PROCESSED,
      processedAt: new Date(),
      error: normalizeWebhookErrorMessage(options?.note) ?? null,
    },
    select: webhookEventSelect,
  });
}

export async function markFailed(
  webhookEventId: string,
  errorMessage: string,
  db: DbClient = prisma,
) {
  return db.webhookEvent.update({
    where: { id: webhookEventId },
    data: {
      status: WebhookEventStatus.FAILED,
      processedAt: new Date(),
      error: normalizeWebhookErrorMessage(errorMessage),
    },
    select: webhookEventSelect,
  });
}
