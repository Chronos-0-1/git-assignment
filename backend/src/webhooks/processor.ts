import { Prisma, WebhookEventStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

function normalizeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message.slice(0, 4000);
  }
  return String(error).slice(0, 4000);
}

async function dispatchWebhookEvent(
  provider: string,
  eventId: string,
  eventType: string,
  payload: unknown,
) {
  // Heavy business processing should be delegated to queue workers.
  // This baseline keeps a fast ACK model and a lightweight async dispatcher.
  void provider;
  void eventId;
  void eventType;
  void payload;
}

export async function processWebhookEventById(webhookEventId: string) {
  const locked = await prisma.webhookEvent.updateMany({
    where: {
      id: webhookEventId,
      status: {
        in: [WebhookEventStatus.RECEIVED, WebhookEventStatus.FAILED],
      },
    },
    data: {
      status: WebhookEventStatus.PROCESSING,
      error: null,
    },
  });

  if (locked.count === 0) {
    return;
  }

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
    return;
  }

  try {
    let eventType = "unknown";
    if (event.payload && typeof event.payload === "object" && !Array.isArray(event.payload)) {
      const payloadRecord = event.payload as Record<string, unknown>;
      const maybeType = payloadRecord.type;
      if (typeof maybeType === "string" && maybeType.trim().length > 0) {
        eventType = maybeType;
      }
    }

    await dispatchWebhookEvent(event.provider, event.eventId, eventType, event.payload);

    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: {
        status: WebhookEventStatus.PROCESSED,
        processedAt: new Date(),
        error: null,
      },
    });
  } catch (error) {
    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: {
        status: WebhookEventStatus.FAILED,
        processedAt: new Date(),
        error: normalizeErrorMessage(error),
      },
    });
  }
}

export function enqueueWebhookProcessing(webhookEventId: string) {
  setTimeout(() => {
    void processWebhookEventById(webhookEventId);
  }, 0);
}

export function mapWebhookEventStatus(status: WebhookEventStatus) {
  return status.toLowerCase();
}

export type WebhookEventSummary = {
  id: string;
  provider: string;
  eventId: string;
  status: ReturnType<typeof mapWebhookEventStatus>;
  receivedAt: string;
  processedAt: string | null;
  error: string | null;
};

const webhookEventSummarySelect = {
  id: true,
  provider: true,
  eventId: true,
  status: true,
  receivedAt: true,
  processedAt: true,
  error: true,
} satisfies Prisma.WebhookEventSelect;

export type WebhookEventSummaryRow = Prisma.WebhookEventGetPayload<{
  select: typeof webhookEventSummarySelect;
}>;

export function toWebhookEventSummary(row: WebhookEventSummaryRow): WebhookEventSummary {
  return {
    id: row.id,
    provider: row.provider,
    eventId: row.eventId,
    status: mapWebhookEventStatus(row.status),
    receivedAt: row.receivedAt.toISOString(),
    processedAt: row.processedAt ? row.processedAt.toISOString() : null,
    error: row.error ?? null,
  };
}

export const webhookEventSummarySelectFields = webhookEventSummarySelect;
