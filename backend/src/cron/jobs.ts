import { Prisma, WebhookEventStatus } from "@prisma/client";
import type { CronJobNameDTO } from "@/contracts";
import { reconcileUserEntitlementsOnDemand } from "@/iap/reconcile/sync";
import { publishDueScheduledArticles } from "@/lib/admin-articles";
import { prisma } from "@/lib/prisma";

export type CronJobWindowKind = "daily" | "hourly";

export interface CronJobExecutionContext {
  now: Date;
  timeoutSeconds: number;
  startedAtMs: number;
}

export interface CronJobHandlerResult {
  status: "performed" | "skipped";
  stats: Record<string, unknown>;
}

export interface CronJobDefinition {
  name: CronJobNameDTO;
  windowKind: CronJobWindowKind;
  run: (context: CronJobExecutionContext) => Promise<CronJobHandlerResult>;
}

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function readBooleanFlag(value: string | undefined, fallback: boolean) {
  if (!value) return fallback;
  return value.trim() !== "0";
}

function subtractDays(date: Date, days: number) {
  return new Date(date.getTime() - days * 24 * 60 * 60 * 1000);
}

function isTableMissingError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2021"
  );
}

function isTimedOut(context: CronJobExecutionContext, reserveMs = 1_000) {
  const maxRuntimeMs = context.timeoutSeconds * 1000;
  return Date.now() - context.startedAtMs >= maxRuntimeMs - reserveMs;
}

async function cleanupRateLimitsJob(
  context: CronJobExecutionContext,
): Promise<CronJobHandlerResult> {
  const retentionDays = readPositiveInt(
    process.env.CRON_RATELIMIT_RETENTION_DAYS,
    7,
  );
  const cutoff = subtractDays(context.now, retentionDays);

  try {
    const result = await prisma.rateLimitBucket.deleteMany({
      where: {
        windowStart: {
          lt: cutoff,
        },
      },
    });

    return {
      status: "performed",
      stats: {
        retentionDays,
        cutoff: cutoff.toISOString(),
        deletedCount: result.count,
      },
    };
  } catch (error) {
    if (!isTableMissingError(error)) {
      throw error;
    }

    return {
      status: "skipped",
      stats: {
        reason: "table_missing",
        table: "RateLimitBucket",
      },
    };
  }
}

async function cleanupAuditLogsJob(
  context: CronJobExecutionContext,
): Promise<CronJobHandlerResult> {
  const retentionDays = readPositiveInt(
    process.env.CRON_AUDITLOG_RETENTION_DAYS,
    90,
  );
  const cutoff = subtractDays(context.now, retentionDays);

  try {
    const result = await prisma.auditLog.deleteMany({
      where: {
        createdAt: {
          lt: cutoff,
        },
      },
    });

    return {
      status: "performed",
      stats: {
        retentionDays,
        cutoff: cutoff.toISOString(),
        deletedCount: result.count,
      },
    };
  } catch (error) {
    if (!isTableMissingError(error)) {
      throw error;
    }

    return {
      status: "skipped",
      stats: {
        reason: "table_missing",
        table: "AuditLog",
      },
    };
  }
}

async function cleanupWebhookEventsJob(
  context: CronJobExecutionContext,
): Promise<CronJobHandlerResult> {
  const retentionDays = readPositiveInt(
    process.env.CRON_WEBHOOK_RETENTION_DAYS,
    30,
  );
  const cutoff = subtractDays(context.now, retentionDays);

  try {
    const result = await prisma.webhookEvent.deleteMany({
      where: {
        receivedAt: {
          lt: cutoff,
        },
        status: WebhookEventStatus.PROCESSED,
      },
    });

    return {
      status: "performed",
      stats: {
        retentionDays,
        cutoff: cutoff.toISOString(),
        deletedCount: result.count,
        deletedStatuses: [WebhookEventStatus.PROCESSED],
      },
    };
  } catch (error) {
    if (!isTableMissingError(error)) {
      throw error;
    }

    return {
      status: "skipped",
      stats: {
        reason: "table_missing",
        table: "WebhookEvent",
      },
    };
  }
}

async function reconcileEntitlementsBatchJob(
  context: CronJobExecutionContext,
): Promise<CronJobHandlerResult> {
  const reconcileEnabled = readBooleanFlag(
    process.env.CRON_RECONCILE_ENABLED,
    true,
  );
  if (!reconcileEnabled) {
    return {
      status: "skipped",
      stats: {
        reason: "reconcile_disabled",
      },
    };
  }

  const limitUsers = readPositiveInt(process.env.CRON_RECONCILE_LIMIT_USERS, 50);
  const maxExternalCalls = readPositiveInt(
    process.env.CRON_RECONCILE_MAX_EXTERNAL_CALLS,
    100,
  );

  const seedUsers = await prisma.user.findMany({
    where: {
      deletedAt: null,
      OR: [
        {
          iapTransactions: {
            some: {
              status: {
                in: ["VERIFIED", "WEBHOOK_VERIFIED"],
              },
            },
          },
        },
        {
          entitlements: {
            some: {},
          },
        },
      ],
    },
    select: {
      id: true,
      entitlementSync: {
        select: {
          lastSyncedAt: true,
        },
      },
    },
    take: Math.max(1, limitUsers) * 3,
  });

  const sortedUsers = seedUsers
    .slice()
    .sort((a, b) => {
      const aTime = a.entitlementSync?.lastSyncedAt?.getTime() ?? 0;
      const bTime = b.entitlementSync?.lastSyncedAt?.getTime() ?? 0;
      return aTime - bTime;
    })
    .slice(0, limitUsers);

  const stats = {
    scannedUsers: seedUsers.length,
    selectedUsers: sortedUsers.length,
    attemptedUsers: 0,
    performedUsers: 0,
    skippedLocked: 0,
    skippedCooldown: 0,
    skippedNoTransactions: 0,
    attemptedWithErrors: 0,
    stoppedByTimeout: false,
    stoppedByExternalLimit: false,
    externalCallsEstimated: 0,
  };

  for (const user of sortedUsers) {
    if (isTimedOut(context)) {
      stats.stoppedByTimeout = true;
      break;
    }

    if (stats.externalCallsEstimated >= maxExternalCalls) {
      stats.stoppedByExternalLimit = true;
      break;
    }

    const result = await reconcileUserEntitlementsOnDemand(user.id, {
      requestedByQuery: false,
    });

    if (result.state === "performed") {
      stats.attemptedUsers += 1;
      stats.performedUsers += 1;
      stats.externalCallsEstimated += result.externalCalls;
      continue;
    }

    if (result.state === "attempted") {
      stats.attemptedUsers += 1;
      stats.attemptedWithErrors += 1;
      continue;
    }

    if (result.reason === "locked") {
      stats.skippedLocked += 1;
    } else if (result.reason === "cooldown" || result.reason === "fresh") {
      stats.skippedCooldown += 1;
    } else if (result.reason === "no_transactions") {
      stats.skippedNoTransactions += 1;
    }
  }

  return {
    status: "performed",
    stats,
  };
}

async function publishScheduledArticlesJob(
  context: CronJobExecutionContext,
): Promise<CronJobHandlerResult> {
  const result = await publishDueScheduledArticles(context.now, {
    actorRole: "system",
  });

  return {
    status: "performed",
    stats: {
      now: result.now,
      publishedCount: result.publishedCount,
    },
  };
}

const CRON_JOB_DEFINITIONS: Record<CronJobNameDTO, CronJobDefinition> = {
  cleanup_rate_limits: {
    name: "cleanup_rate_limits",
    windowKind: "daily",
    run: cleanupRateLimitsJob,
  },
  cleanup_audit_logs: {
    name: "cleanup_audit_logs",
    windowKind: "daily",
    run: cleanupAuditLogsJob,
  },
  cleanup_webhook_events: {
    name: "cleanup_webhook_events",
    windowKind: "daily",
    run: cleanupWebhookEventsJob,
  },
  reconcile_entitlements_batch: {
    name: "reconcile_entitlements_batch",
    windowKind: "hourly",
    run: reconcileEntitlementsBatchJob,
  },
  publish_scheduled_articles: {
    name: "publish_scheduled_articles",
    windowKind: "hourly",
    run: publishScheduledArticlesJob,
  },
};

export function getCronJobDefinition(jobName: CronJobNameDTO) {
  return CRON_JOB_DEFINITIONS[jobName];
}

export function getCronJobNames() {
  return Object.keys(CRON_JOB_DEFINITIONS) as CronJobNameDTO[];
}
