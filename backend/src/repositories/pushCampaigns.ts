import { EntitlementStatus, Prisma } from "@prisma/client";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

const campaignSelect = {
  id: true,
  status: true,
  title: true,
  body: true,
  data: true,
  audience: true,
  platform: true,
  scheduledAt: true,
  startedAt: true,
  finishedAt: true,
  cursor: true,
  sentCount: true,
  failCount: true,
  lastError: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PushCampaignSelect;

const campaignListSelect = {
  id: true,
  status: true,
  title: true,
  body: true,
  audience: true,
  platform: true,
  scheduledAt: true,
  startedAt: true,
  finishedAt: true,
  sentCount: true,
  failCount: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PushCampaignSelect;

const pushDeviceTargetSelect = {
  id: true,
  provider: true,
  platform: true,
  token: true,
  userId: true,
} satisfies Prisma.PushDeviceSelect;

export type PushCampaignRecord = Prisma.PushCampaignGetPayload<{
  select: typeof campaignSelect;
}>;

export type PushCampaignListRow = Prisma.PushCampaignGetPayload<{
  select: typeof campaignListSelect;
}>;

export type PushDeviceTarget = Prisma.PushDeviceGetPayload<{
  select: typeof pushDeviceTargetSelect;
}>;

export interface CreatePushCampaignInput {
  title: string;
  body: string;
  data?: Prisma.InputJsonValue | null;
  audience: "all" | "signedIn" | "premium";
  platform: "all" | "ios" | "android";
  scheduledAt?: Date;
}

export interface ListPushCampaignsInput {
  status?: "scheduled" | "sending" | "sent" | "failed";
  page: number;
  pageSize: number;
}

export interface ListPushCampaignsResult {
  items: Array<{
    id: string;
    status: string;
    title: string;
    body: string;
    audience: string;
    platform: string;
    scheduledAt: string;
    startedAt: string | null;
    finishedAt: string | null;
    sentCount: number;
    failCount: number;
    createdAt: string;
    updatedAt: string;
  }>;
  pageInfo: ApiPageInfo;
}

interface PushSendAttemptInput {
  deviceId: string;
  provider: string;
  ok: boolean;
  errorCode?: string | null;
}

export interface FinalizePushCampaignBatchInput {
  campaignId: string;
  sentCount: number;
  failCount: number;
  attempts: PushSendAttemptInput[];
  invalidDeviceIds: string[];
  cursor: string | null;
  done: boolean;
}

function normalizePage(value: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.floor(value));
}

function normalizePageSize(value: number, fallback: number, max = 100) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(value)));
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

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function resolvePremiumEntitlementKey() {
  const explicit = process.env.PUSH_PREMIUM_ENTITLEMENT_ID?.trim();
  if (explicit) return explicit;

  const tracked = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (tracked) return tracked;

  return "pro";
}

function toCampaignWhere(input: ListPushCampaignsInput): Prisma.PushCampaignWhereInput {
  if (!input.status) {
    return {};
  }
  return {
    status: input.status,
  };
}

export async function createPushCampaign(input: CreatePushCampaignInput): Promise<PushCampaignRecord> {
  return prisma.pushCampaign.create({
    data: {
      status: "scheduled",
      title: input.title.trim(),
      body: input.body.trim(),
      data: input.data ?? Prisma.JsonNull,
      audience: input.audience,
      platform: input.platform,
      scheduledAt: input.scheduledAt ?? new Date(),
      cursor: null,
      sentCount: 0,
      failCount: 0,
      lastError: null,
      startedAt: null,
      finishedAt: null,
    },
    select: campaignSelect,
  });
}

export async function listPushCampaigns(
  input: ListPushCampaignsInput,
): Promise<ListPushCampaignsResult> {
  const page = normalizePage(input.page, 1);
  const pageSize = normalizePageSize(input.pageSize, 20, 100);
  const where = toCampaignWhere(input);

  const [totalItems, rows] = await Promise.all([
    prisma.pushCampaign.count({ where }),
    prisma.pushCampaign.findMany({
      where,
      orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: campaignListSelect,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      status: row.status,
      title: row.title,
      body: row.body,
      audience: row.audience,
      platform: row.platform,
      scheduledAt: row.scheduledAt.toISOString(),
      startedAt: row.startedAt ? row.startedAt.toISOString() : null,
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
      sentCount: row.sentCount,
      failCount: row.failCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    pageInfo: toPageInfo(page, pageSize, totalItems),
  };
}

async function claimCampaignById(params: {
  id: string;
  expectedStatus: string;
  now: Date;
  expectedUpdatedAt?: Date;
}): Promise<PushCampaignRecord | null> {
  const claimed = await prisma.pushCampaign.updateMany({
    where: {
      id: params.id,
      status: params.expectedStatus,
      ...(params.expectedUpdatedAt
        ? {
            updatedAt: {
              lte: params.expectedUpdatedAt,
            },
          }
        : {}),
    },
    data: {
      status: "sending",
      startedAt: params.now,
      lastError: null,
    },
  });

  if (claimed.count === 0) {
    return null;
  }

  return prisma.pushCampaign.findUnique({
    where: { id: params.id },
    select: campaignSelect,
  });
}

export async function claimNextPushCampaign(now = new Date()): Promise<PushCampaignRecord | null> {
  const scheduled = await prisma.pushCampaign.findFirst({
    where: {
      status: "scheduled",
      scheduledAt: {
        lte: now,
      },
    },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      status: true,
    },
  });

  if (scheduled) {
    const claimed = await claimCampaignById({
      id: scheduled.id,
      expectedStatus: scheduled.status,
      now,
    });
    if (claimed) {
      return claimed;
    }
  }

  const staleSeconds = readPositiveInt(process.env.PUSH_SENDING_STALE_SECONDS, 120);
  const staleBefore = new Date(now.getTime() - staleSeconds * 1000);

  const staleSending = await prisma.pushCampaign.findFirst({
    where: {
      status: "sending",
      updatedAt: {
        lte: staleBefore,
      },
    },
    orderBy: [{ updatedAt: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      status: true,
      updatedAt: true,
    },
  });

  if (!staleSending) {
    return null;
  }

  return claimCampaignById({
    id: staleSending.id,
    expectedStatus: staleSending.status,
    now,
    expectedUpdatedAt: staleSending.updatedAt,
  });
}

export async function listPushDevicesForCampaign(params: {
  campaign: PushCampaignRecord;
  limit: number;
  now?: Date;
}): Promise<PushDeviceTarget[]> {
  const now = params.now ?? new Date();
  const where: Prisma.PushDeviceWhereInput = {
    revokedAt: null,
  };

  if (params.campaign.cursor) {
    where.id = {
      gt: params.campaign.cursor,
    };
  }

  if (params.campaign.platform === "ios" || params.campaign.platform === "android") {
    where.platform = params.campaign.platform;
  }

  if (params.campaign.audience === "signedIn") {
    where.userId = {
      not: null,
    };
  }

  if (params.campaign.audience === "premium") {
    const premiumEntitlementKey = resolvePremiumEntitlementKey();

    where.user = {
      status: "active",
      deletedAt: null,
      entitlements: {
        some: {
          status: EntitlementStatus.ACTIVE,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          entitlement: {
            key: premiumEntitlementKey,
          },
        },
      },
    };
  }

  return prisma.pushDevice.findMany({
    where,
    orderBy: [{ id: "asc" }],
    take: params.limit,
    select: pushDeviceTargetSelect,
  });
}

export async function finalizePushCampaignBatch(
  input: FinalizePushCampaignBatchInput,
): Promise<PushCampaignRecord> {
  const now = new Date();
  const sanitizedFailCount = Math.max(0, input.failCount);
  const sanitizedSentCount = Math.max(0, input.sentCount);
  const invalidDeviceIds = Array.from(new Set(input.invalidDeviceIds)).filter(Boolean);

  await prisma.$transaction(async (tx) => {
    if (input.attempts.length > 0) {
      await tx.pushSendAttempt.createMany({
        data: input.attempts.map((attempt) => ({
          campaignId: input.campaignId,
          deviceId: attempt.deviceId,
          provider: attempt.provider,
          ok: attempt.ok,
          errorCode: attempt.errorCode?.trim() || null,
        })),
      });
    }

    if (invalidDeviceIds.length > 0) {
      await tx.pushDevice.updateMany({
        where: {
          id: {
            in: invalidDeviceIds,
          },
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });
    }

    await tx.pushCampaign.update({
      where: { id: input.campaignId },
      data: {
        status: input.done ? "sent" : "sending",
        cursor: input.done ? null : input.cursor,
        sentCount: {
          increment: sanitizedSentCount,
        },
        failCount: {
          increment: sanitizedFailCount,
        },
        finishedAt: input.done ? now : null,
        lastError: null,
      },
      select: { id: true },
    });
  });

  const campaign = await prisma.pushCampaign.findUnique({
    where: { id: input.campaignId },
    select: campaignSelect,
  });

  if (!campaign) {
    throw new Error("Push campaign not found after finalize.");
  }

  return campaign;
}

export async function markPushCampaignFailed(campaignId: string, errorCode: string) {
  return prisma.pushCampaign.update({
    where: { id: campaignId },
    data: {
      status: "failed",
      finishedAt: new Date(),
      lastError: errorCode.trim().slice(0, 280),
    },
    select: campaignSelect,
  });
}
