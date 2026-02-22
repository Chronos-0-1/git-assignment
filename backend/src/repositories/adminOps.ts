import {
  AccountDeletionRequestStatus,
  AuditAction,
  Prisma,
  WebhookEventStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ApiPageInfo } from "@/lib/api-response";

export interface AdminOpsSummary {
  failedWebhooks: number;
  pendingDeletionRequests: number;
  activeUsers: number;
  activeSessions: number;
  recentErrors: {
    webhookFailed24h: number;
    iapVerifyFailure24h: number;
  };
  updatedAt: string;
}

export interface ListAdminOpsWebhooksQuery {
  provider?: string;
  status: WebhookEventStatus;
  page: number;
  pageSize: number;
}

export interface AdminOpsWebhookItem {
  id: string;
  provider: string;
  eventId: string;
  status: WebhookEventStatus;
  receivedAt: string;
  processedAt: string | null;
  error: string | null;
  attempts: number | null;
}

export interface ListAdminOpsWebhooksResult {
  items: AdminOpsWebhookItem[];
  pageInfo: ApiPageInfo;
}

function buildWebhookWhere(
  query: ListAdminOpsWebhooksQuery,
): Prisma.WebhookEventWhereInput {
  const where: Prisma.WebhookEventWhereInput = {
    status: query.status,
  };

  if (query.provider) {
    where.provider = query.provider;
  }

  return where;
}

export async function getAdminOpsSummary(): Promise<AdminOpsSummary> {
  const now = new Date();
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    failedWebhooks,
    pendingDeletionRequests,
    activeUsers,
    activeSessions,
    webhookFailed24h,
    iapVerifyFailure24h,
  ] = await prisma.$transaction([
    prisma.webhookEvent.count({
      where: {
        status: WebhookEventStatus.FAILED,
      },
    }),
    prisma.accountDeletionRequest.count({
      where: {
        status: {
          in: [AccountDeletionRequestStatus.REQUESTED, AccountDeletionRequestStatus.PROCESSING],
        },
      },
    }),
    prisma.user.count({
      where: {
        status: "active",
        deletedAt: null,
      },
    }),
    prisma.userSession.count({
      where: {
        revokedAt: null,
        expiresAt: {
          gt: now,
        },
      },
    }),
    prisma.auditLog.count({
      where: {
        action: AuditAction.WEBHOOK_FAILED,
        createdAt: {
          gte: since24h,
        },
      },
    }),
    prisma.auditLog.count({
      where: {
        action: AuditAction.IAP_VERIFY_FAILURE,
        createdAt: {
          gte: since24h,
        },
      },
    }),
  ]);

  return {
    failedWebhooks,
    pendingDeletionRequests,
    activeUsers,
    activeSessions,
    recentErrors: {
      webhookFailed24h,
      iapVerifyFailure24h,
    },
    updatedAt: now.toISOString(),
  };
}

export async function listAdminOpsWebhooks(
  query: ListAdminOpsWebhooksQuery,
): Promise<ListAdminOpsWebhooksResult> {
  const where = buildWebhookWhere(query);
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
    },
  });

  return {
    items: rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      eventId: row.eventId,
      status: row.status,
      receivedAt: row.receivedAt.toISOString(),
      processedAt: row.processedAt ? row.processedAt.toISOString() : null,
      error: row.error,
      attempts: null,
    })),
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
