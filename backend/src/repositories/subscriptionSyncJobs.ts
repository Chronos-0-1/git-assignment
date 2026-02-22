import { Prisma, type PrismaClient } from "@prisma/client";
import { parseUserIdFromRevenueCatAppUserId as parseUserIdFromRevenueCatAppUserIdFromEnv } from "@/lib/revenuecat/appUserId";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

const REVENUECAT_PROVIDER = "revenuecat";
const MAX_ERROR_LENGTH = 300;

const subscriptionSyncJobSelect = {
  id: true,
  provider: true,
  appUserId: true,
  userId: true,
  status: true,
  attempts: true,
  nextRunAt: true,
  lastError: true,
  lockedAt: true,
  processedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SubscriptionSyncJobSelect;

export type SubscriptionSyncJobRecord = Prisma.SubscriptionSyncJobGetPayload<{
  select: typeof subscriptionSyncJobSelect;
}>;

function sanitizeErrorMessage(message: string | null | undefined) {
  if (!message) return null;
  const trimmed = message.trim();
  return trimmed ? trimmed.slice(0, MAX_ERROR_LENGTH) : null;
}

export function parseUserIdFromRevenueCatAppUserId(appUserId: string) {
  return parseUserIdFromRevenueCatAppUserIdFromEnv(appUserId);
}

export async function upsertRevenueCatSyncJob(
  input: {
    appUserId: string;
    userId?: string | null;
    resetAttempts?: boolean;
  },
  db: DbClient = prisma,
) {
  const appUserId = input.appUserId.trim();
  const userId =
    input.userId?.trim() || parseUserIdFromRevenueCatAppUserId(appUserId) || null;
  const now = new Date();

  const existing = await db.subscriptionSyncJob.findUnique({
    where: {
      provider_appUserId: {
        provider: REVENUECAT_PROVIDER,
        appUserId,
      },
    },
    select: subscriptionSyncJobSelect,
  });

  if (!existing) {
    const created = await db.subscriptionSyncJob.create({
      data: {
        provider: REVENUECAT_PROVIDER,
        appUserId,
        userId,
        status: "pending",
        nextRunAt: now,
      },
      select: subscriptionSyncJobSelect,
    });

    return { job: created, created: true as const };
  }

  const updated = await db.subscriptionSyncJob.update({
    where: {
      provider_appUserId: {
        provider: REVENUECAT_PROVIDER,
        appUserId,
      },
    },
    data: {
      userId: userId ?? existing.userId,
      status: existing.status === "processing" ? "processing" : "pending",
      nextRunAt: now,
      lockedAt: existing.status === "processing" ? existing.lockedAt : null,
      processedAt: existing.status === "processing" ? existing.processedAt : null,
      lastError: null,
      ...(input.resetAttempts ? { attempts: 0 } : {}),
    },
    select: subscriptionSyncJobSelect,
  });

  return { job: updated, created: false as const };
}

export async function claimDueRevenueCatSyncJobs(
  limit: number,
  db: DbClient = prisma,
) {
  const now = new Date();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));

  const candidates = await db.subscriptionSyncJob.findMany({
    where: {
      provider: REVENUECAT_PROVIDER,
      status: {
        in: ["pending", "error"],
      },
      nextRunAt: {
        lte: now,
      },
    },
    orderBy: [{ nextRunAt: "asc" }, { createdAt: "asc" }],
    take: safeLimit * 3,
    select: subscriptionSyncJobSelect,
  });

  const claimed: SubscriptionSyncJobRecord[] = [];
  for (const candidate of candidates) {
    if (claimed.length >= safeLimit) break;

    const claim = await db.subscriptionSyncJob.updateMany({
      where: {
        id: candidate.id,
        provider: REVENUECAT_PROVIDER,
        status: {
          in: ["pending", "error"],
        },
        nextRunAt: {
          lte: now,
        },
      },
      data: {
        status: "processing",
        lockedAt: now,
        attempts: {
          increment: 1,
        },
      },
    });

    if (claim.count === 0) {
      continue;
    }

    const row = await db.subscriptionSyncJob.findUnique({
      where: { id: candidate.id },
      select: subscriptionSyncJobSelect,
    });

    if (row) {
      claimed.push(row);
    }
  }

  return claimed;
}

export async function markSubscriptionSyncJobDone(jobId: string, db: DbClient = prisma) {
  return db.subscriptionSyncJob.update({
    where: { id: jobId },
    data: {
      status: "done",
      processedAt: new Date(),
      lockedAt: null,
      lastError: null,
    },
    select: subscriptionSyncJobSelect,
  });
}

export async function markSubscriptionSyncJobError(
  input: {
    jobId: string;
    attempts: number;
    reason?: string | null;
  },
  db: DbClient = prisma,
) {
  const attempts = Math.max(1, input.attempts);
  const backoffMinutes = Math.min(2 ** attempts, 60);
  const nextRunAt = new Date(Date.now() + backoffMinutes * 60_000);

  return db.subscriptionSyncJob.update({
    where: { id: input.jobId },
    data: {
      status: "error",
      nextRunAt,
      lockedAt: null,
      lastError: sanitizeErrorMessage(input.reason),
    },
    select: subscriptionSyncJobSelect,
  });
}

export async function claimRevenueCatSyncJobNow(appUserId: string, db: DbClient = prisma) {
  const normalized = appUserId.trim();
  const now = new Date();

  const claim = await db.subscriptionSyncJob.updateMany({
    where: {
      provider: REVENUECAT_PROVIDER,
      appUserId: normalized,
      status: {
        in: ["pending", "error", "done"],
      },
    },
    data: {
      status: "processing",
      lockedAt: now,
      attempts: {
        increment: 1,
      },
      lastError: null,
      nextRunAt: now,
    },
  });

  if (claim.count === 0) {
    return null;
  }

  return db.subscriptionSyncJob.findUnique({
    where: {
      provider_appUserId: {
        provider: REVENUECAT_PROVIDER,
        appUserId: normalized,
      },
    },
    select: subscriptionSyncJobSelect,
  });
}
