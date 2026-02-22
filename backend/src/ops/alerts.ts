import { AuditAction } from "@prisma/client";
import { postSlackMessage } from "@/lib/slack";
import { prisma } from "@/lib/prisma";

const REVENUECAT_PROVIDER = "revenuecat";

export interface AlertsConfig {
  enabled: boolean;
  minIntervalMinutes: number;
  windowMinutes: number;
  webhookUnauthorizedThreshold: number;
  syncjobErrorThreshold: number;
  processingStuckMinutes: number;
}

export interface AlertsMetricsSummary {
  webhookUnauthorized: number;
  syncJobError: number;
  processingStuck: number;
  windowMinutes: number;
  processingStuckMinutes: number;
}

export interface AlertsRunResult {
  skipped: boolean;
  sent: string[];
  suppressed: string[];
  metricsSummary: AlertsMetricsSummary;
}

function readIntEnv(name: string, fallback: number, min = 1, max = 10_000) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(parsed)));
}

export function readAlertsConfig(): AlertsConfig {
  return {
    enabled: process.env.ALERTS_ENABLED?.trim() === "1",
    minIntervalMinutes: readIntEnv("ALERTS_MIN_INTERVAL_MINUTES", 10, 1, 1_440),
    windowMinutes: readIntEnv("ALERTS_WINDOW_MINUTES", 15, 1, 1_440),
    webhookUnauthorizedThreshold: readIntEnv(
      "ALERTS_WEBHOOK_UNAUTH_THRESHOLD",
      5,
      1,
      100_000,
    ),
    syncjobErrorThreshold: readIntEnv("ALERTS_SYNCJOB_ERROR_THRESHOLD", 5, 1, 100_000),
    processingStuckMinutes: readIntEnv("ALERTS_PROCESSING_STUCK_MINUTES", 10, 1, 1_440),
  };
}

export async function collectAlertsMetrics(config: AlertsConfig): Promise<AlertsMetricsSummary> {
  const now = new Date();
  const windowSince = new Date(now.getTime() - config.windowMinutes * 60_000);
  const stuckBefore = new Date(now.getTime() - config.processingStuckMinutes * 60_000);

  const [webhookUnauthorized, syncJobError, processingStuck] = await Promise.all([
    prisma.auditLog.count({
      where: {
        action: AuditAction.WEBHOOK_FAILED,
        message: "webhook_revenuecat_unauthorized",
        createdAt: {
          gte: windowSince,
        },
      },
    }),
    prisma.subscriptionSyncJob.count({
      where: {
        provider: REVENUECAT_PROVIDER,
        status: "error",
        updatedAt: {
          gte: windowSince,
        },
      },
    }),
    prisma.subscriptionSyncJob.count({
      where: {
        provider: REVENUECAT_PROVIDER,
        status: "processing",
        lockedAt: {
          lte: stuckBefore,
          not: null,
        },
      },
    }),
  ]);

  return {
    webhookUnauthorized,
    syncJobError,
    processingStuck,
    windowMinutes: config.windowMinutes,
    processingStuckMinutes: config.processingStuckMinutes,
  };
}

async function shouldSendAlert(key: string, minIntervalMinutes: number, now: Date) {
  const state = await prisma.alertState.findUnique({
    where: { key },
    select: {
      lastSentAt: true,
    },
  });

  if (!state?.lastSentAt) {
    return true;
  }

  const elapsedMs = now.getTime() - state.lastSentAt.getTime();
  return elapsedMs >= minIntervalMinutes * 60_000;
}

async function markAlertSent(key: string, sentAt: Date) {
  await prisma.alertState.upsert({
    where: { key },
    create: {
      key,
      lastSentAt: sentAt,
    },
    update: {
      lastSentAt: sentAt,
    },
    select: { id: true },
  });
}

export async function runAlertsCron(config: AlertsConfig): Promise<AlertsRunResult> {
  const metrics = await collectAlertsMetrics(config);

  if (!config.enabled) {
    return {
      skipped: true,
      sent: [],
      suppressed: [],
      metricsSummary: metrics,
    };
  }

  const now = new Date();
  const candidates: Array<{ key: string; text: string }> = [];

  if (metrics.webhookUnauthorized >= config.webhookUnauthorizedThreshold) {
    candidates.push({
      key: "webhook_unauthorized_spike",
      text: `[ARTE][alerts] revenuecat webhook unauthorized count=${metrics.webhookUnauthorized} in ${config.windowMinutes}m`,
    });
  }

  if (metrics.syncJobError >= config.syncjobErrorThreshold) {
    candidates.push({
      key: "syncjob_error_spike",
      text: `[ARTE][alerts] revenuecat syncjob error count=${metrics.syncJobError} in ${config.windowMinutes}m`,
    });
  }

  if (metrics.processingStuck > 0) {
    candidates.push({
      key: "syncjob_processing_stuck",
      text: `[ARTE][alerts] revenuecat syncjob processing stuck count=${metrics.processingStuck} older than ${config.processingStuckMinutes}m`,
    });
  }

  const sent: string[] = [];
  const suppressed: string[] = [];

  for (const candidate of candidates) {
    const allow = await shouldSendAlert(candidate.key, config.minIntervalMinutes, now);
    if (!allow) {
      suppressed.push(candidate.key);
      continue;
    }

    await postSlackMessage({
      text: candidate.text,
    });
    await markAlertSent(candidate.key, now);
    sent.push(candidate.key);
  }

  return {
    skipped: false,
    sent,
    suppressed,
    metricsSummary: metrics,
  };
}
