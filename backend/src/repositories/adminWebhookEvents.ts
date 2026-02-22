import { Prisma, WebhookEventStatus } from "@prisma/client";
import type {
  AdminWebhookEventItemDTO,
  ListWebhookEventsQueryDTO,
} from "@/contracts";
import { adminWebhookEventItemSchema } from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { sanitizeForLog } from "@/lib/requestContext";

interface ListWebhookEventsResult {
  items: AdminWebhookEventItemDTO[];
  pageInfo: ApiPageInfo;
}

function toDate(value: string | undefined) {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
}

function buildWhere(query: ListWebhookEventsQueryDTO): Prisma.WebhookEventWhereInput {
  const where: Prisma.WebhookEventWhereInput = {};
  if (query.provider) where.provider = query.provider;
  if (query.status) where.status = query.status as WebhookEventStatus;

  const from = toDate(query.from);
  const to = toDate(query.to);
  if (from || to) {
    where.receivedAt = {};
    if (from) where.receivedAt.gte = from;
    if (to) where.receivedAt.lte = to;
  }

  return where;
}

function toPayloadSummary(
  payload: Prisma.JsonValue | null,
): Record<string, unknown> | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  return sanitizeForLog(payload as Record<string, unknown>);
}

export async function listWebhookEvents(
  query: ListWebhookEventsQueryDTO,
): Promise<ListWebhookEventsResult> {
  const where = buildWhere(query);
  const totalItems = await prisma.webhookEvent.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.webhookEvent.findMany({
    where,
    orderBy: [{ receivedAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      provider: true,
      eventId: true,
      status: true,
      receivedAt: true,
      processedAt: true,
      error: true,
      payload: true,
    },
  });

  const items = rows.map((row) =>
    adminWebhookEventItemSchema.parse({
      id: row.id,
      provider: row.provider,
      eventId: row.eventId,
      status: row.status,
      receivedAt: row.receivedAt.toISOString(),
      processedAt: row.processedAt ? row.processedAt.toISOString() : null,
      error: row.error,
      payloadSummary: toPayloadSummary(row.payload),
    }),
  );

  return {
    items,
    pageInfo: {
      page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}
