import { AuditAction, Prisma } from "@prisma/client";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { sanitizeForLog } from "@/lib/requestContext";

const REVENUECAT_PROVIDER = "revenuecat";

interface ListAdminSubscriptionJobsInput {
  status?: "pending" | "processing" | "done" | "error";
  q?: string;
  page: number;
  pageSize: number;
}

interface ListAdminSubscriptionWebhooksInput {
  q?: string;
  since?: Date;
  page: number;
  pageSize: number;
}

export interface AdminSubscriptionOverview {
  jobs: {
    pending: number;
    error: number;
    processing: number;
  };
  webhooks24h: {
    total: number;
    unauthorized: number;
    error: number;
  };
  lastErrors: Array<{
    kind: "job" | "webhook";
    id: string;
    at: string;
    message: string;
  }>;
}

export interface AdminSubscriptionJobItem {
  id: string;
  provider: string;
  appUserId: string;
  userId: string | null;
  status: string;
  attempts: number;
  nextRunAt: string;
  lastError: string | null;
  updatedAt: string;
}

export interface ListAdminSubscriptionJobsResult {
  items: AdminSubscriptionJobItem[];
  pageInfo: ApiPageInfo;
}

export interface AdminSubscriptionWebhookItem {
  id: string;
  provider: string;
  eventId: string;
  status: string;
  eventType: string | null;
  appUserId: string | null;
  userId: string | null;
  summary: string | null;
  receivedAt: string;
}

export interface ListAdminSubscriptionWebhooksResult {
  items: AdminSubscriptionWebhookItem[];
  pageInfo: ApiPageInfo;
}

export interface AdminSubscriptionWebhookDetail {
  id: string;
  provider: string;
  eventId: string;
  status: string;
  eventType: string | null;
  appUserId: string | null;
  userId: string | null;
  summary: string | null;
  error: string | null;
  receivedAt: string;
  processedAt: string | null;
  payload?: Prisma.JsonValue | null;
}

function normalizeSearch(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function normalizePage(value: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}

function normalizePageSize(value: number, fallback: number, max = 100) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(value)));
}

function truncateMessage(value: string | null | undefined, max = 280) {
  if (!value) return "unknown_error";
  const trimmed = value.trim();
  if (!trimmed) return "unknown_error";
  return trimmed.slice(0, max);
}

function buildJobWhere(input: ListAdminSubscriptionJobsInput): Prisma.SubscriptionSyncJobWhereInput {
  const q = normalizeSearch(input.q);

  const where: Prisma.SubscriptionSyncJobWhereInput = {
    provider: REVENUECAT_PROVIDER,
  };

  if (input.status) {
    where.status = input.status;
  }

  if (q) {
    where.OR = [{ appUserId: { contains: q } }, { userId: { contains: q } }];
  }

  return where;
}

function buildWebhookWhere(
  input: ListAdminSubscriptionWebhooksInput,
): Prisma.WebhookEventWhereInput {
  const q = normalizeSearch(input.q);

  const where: Prisma.WebhookEventWhereInput = {
    provider: REVENUECAT_PROVIDER,
  };

  if (input.since) {
    where.receivedAt = {
      gte: input.since,
    };
  }

  if (q) {
    where.OR = [
      { eventId: { contains: q } },
      { appUserId: { contains: q } },
      { userId: { contains: q } },
    ];
  }

  return where;
}

function toPageInfo(page: number, pageSize: number, totalItems: number): ApiPageInfo {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPreviousPage: safePage > 1,
  };
}

export async function getAdminSubscriptionOverview(): Promise<AdminSubscriptionOverview> {
  const now = new Date();
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [pendingJobs, errorJobs, processingJobs, webhooks24hTotal, webhooks24hError, unauthorized24h] =
    await Promise.all([
      prisma.subscriptionSyncJob.count({
        where: {
          provider: REVENUECAT_PROVIDER,
          status: "pending",
        },
      }),
      prisma.subscriptionSyncJob.count({
        where: {
          provider: REVENUECAT_PROVIDER,
          status: "error",
        },
      }),
      prisma.subscriptionSyncJob.count({
        where: {
          provider: REVENUECAT_PROVIDER,
          status: "processing",
        },
      }),
      prisma.webhookEvent.count({
        where: {
          provider: REVENUECAT_PROVIDER,
          receivedAt: {
            gte: since24h,
          },
        },
      }),
      prisma.webhookEvent.count({
        where: {
          provider: REVENUECAT_PROVIDER,
          status: "FAILED",
          receivedAt: {
            gte: since24h,
          },
        },
      }),
      prisma.auditLog.count({
        where: {
          action: AuditAction.WEBHOOK_FAILED,
          message: "webhook_revenuecat_unauthorized",
          createdAt: {
            gte: since24h,
          },
        },
      }),
    ]);

  const [jobErrors, webhookErrors] = await Promise.all([
    prisma.subscriptionSyncJob.findMany({
      where: {
        provider: REVENUECAT_PROVIDER,
        status: "error",
      },
      orderBy: [{ updatedAt: "desc" }],
      take: 10,
      select: {
        id: true,
        appUserId: true,
        updatedAt: true,
        lastError: true,
      },
    }),
    prisma.webhookEvent.findMany({
      where: {
        provider: REVENUECAT_PROVIDER,
        status: "FAILED",
      },
      orderBy: [{ processedAt: "desc" }, { receivedAt: "desc" }],
      take: 10,
      select: {
        id: true,
        eventId: true,
        processedAt: true,
        receivedAt: true,
        error: true,
        summary: true,
      },
    }),
  ]);

  const lastErrors = [
    ...jobErrors.map((row) => ({
      kind: "job" as const,
      id: row.id,
      at: row.updatedAt,
      message: truncateMessage(row.lastError) + ` (${row.appUserId})`,
    })),
    ...webhookErrors.map((row) => ({
      kind: "webhook" as const,
      id: row.eventId || row.id,
      at: row.processedAt ?? row.receivedAt,
      message: truncateMessage(row.error ?? row.summary),
    })),
  ]
    .sort((left, right) => right.at.getTime() - left.at.getTime())
    .slice(0, 10)
    .map((row) => ({
      kind: row.kind,
      id: row.id,
      at: row.at.toISOString(),
      message: row.message,
    }));

  return {
    jobs: {
      pending: pendingJobs,
      error: errorJobs,
      processing: processingJobs,
    },
    webhooks24h: {
      total: webhooks24hTotal,
      unauthorized: unauthorized24h,
      error: webhooks24hError,
    },
    lastErrors,
  };
}

export async function listAdminSubscriptionJobs(
  input: ListAdminSubscriptionJobsInput,
): Promise<ListAdminSubscriptionJobsResult> {
  const page = normalizePage(input.page, 1);
  const pageSize = normalizePageSize(input.pageSize, 20, 100);
  const where = buildJobWhere(input);

  const [totalItems, rows] = await Promise.all([
    prisma.subscriptionSyncJob.count({ where }),
    prisma.subscriptionSyncJob.findMany({
      where,
      orderBy: [{ nextRunAt: "asc" }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        provider: true,
        appUserId: true,
        userId: true,
        status: true,
        attempts: true,
        nextRunAt: true,
        lastError: true,
        updatedAt: true,
      },
    }),
  ]);

  const pageInfo = toPageInfo(page, pageSize, totalItems);

  return {
    items: rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      appUserId: row.appUserId,
      userId: row.userId,
      status: row.status,
      attempts: row.attempts,
      nextRunAt: row.nextRunAt.toISOString(),
      lastError: row.lastError,
      updatedAt: row.updatedAt.toISOString(),
    })),
    pageInfo,
  };
}

export async function requeueAdminSubscriptionJob(input: {
  jobId?: string;
  appUserId?: string;
}) {
  const now = new Date();
  const jobId = input.jobId?.trim();
  const appUserId = input.appUserId?.trim();

  if (!jobId && !appUserId) {
    return null;
  }

  if (jobId) {
    const updated = await prisma.subscriptionSyncJob.updateMany({
      where: {
        id: jobId,
        provider: REVENUECAT_PROVIDER,
      },
      data: {
        status: "pending",
        nextRunAt: now,
        lockedAt: null,
        processedAt: null,
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return prisma.subscriptionSyncJob.findUnique({
      where: {
        id: jobId,
      },
      select: {
        id: true,
        provider: true,
        appUserId: true,
        status: true,
        nextRunAt: true,
      },
    });
  }

  if (!appUserId) {
    return null;
  }

  const updated = await prisma.subscriptionSyncJob.updateMany({
    where: {
      provider: REVENUECAT_PROVIDER,
      appUserId,
    },
    data: {
      status: "pending",
      nextRunAt: now,
      lockedAt: null,
      processedAt: null,
    },
  });

  if (updated.count === 0) {
    return null;
  }

  return prisma.subscriptionSyncJob.findUnique({
    where: {
      provider_appUserId: {
        provider: REVENUECAT_PROVIDER,
        appUserId,
      },
    },
    select: {
      id: true,
      provider: true,
      appUserId: true,
      status: true,
      nextRunAt: true,
    },
  });
}

export async function listAdminSubscriptionWebhooks(
  input: ListAdminSubscriptionWebhooksInput,
): Promise<ListAdminSubscriptionWebhooksResult> {
  const page = normalizePage(input.page, 1);
  const pageSize = normalizePageSize(input.pageSize, 20, 100);
  const where = buildWebhookWhere(input);

  const [totalItems, rows] = await Promise.all([
    prisma.webhookEvent.count({ where }),
    prisma.webhookEvent.findMany({
      where,
      orderBy: [{ receivedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        provider: true,
        eventId: true,
        status: true,
        eventType: true,
        appUserId: true,
        userId: true,
        summary: true,
        receivedAt: true,
      },
    }),
  ]);

  const pageInfo = toPageInfo(page, pageSize, totalItems);

  return {
    items: rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      eventId: row.eventId,
      status: row.status,
      eventType: row.eventType,
      appUserId: row.appUserId,
      userId: row.userId,
      summary: row.summary,
      receivedAt: row.receivedAt.toISOString(),
    })),
    pageInfo,
  };
}

export async function getAdminSubscriptionWebhookById(
  id: string,
  includePayload: boolean,
): Promise<AdminSubscriptionWebhookDetail | null> {
  const row = await prisma.webhookEvent.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      provider: true,
      eventId: true,
      status: true,
      eventType: true,
      appUserId: true,
      userId: true,
      summary: true,
      error: true,
      receivedAt: true,
      processedAt: true,
      payload: true,
    },
  });

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    provider: row.provider,
    eventId: row.eventId,
    status: row.status,
    eventType: row.eventType,
    appUserId: row.appUserId,
    userId: row.userId,
    summary: row.summary,
    error: row.error,
    receivedAt: row.receivedAt.toISOString(),
    processedAt: row.processedAt ? row.processedAt.toISOString() : null,
    ...(includePayload
      ? {
          payload: row.payload ? (sanitizeForLog(row.payload) as Prisma.JsonValue) : null,
        }
      : {}),
  };
}
