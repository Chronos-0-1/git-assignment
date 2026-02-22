import { AuditAction, CronRunStatus, Prisma } from "@prisma/client";
import type { CronJobNameDTO } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { logInfo, logWarn } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { sanitizeForLog } from "@/lib/requestContext";
import { getCronJobDefinition } from "@/cron/jobs";

interface CronActor {
  actorUserId?: string | null;
  actorRole?: string | null;
}

interface StartRunParams {
  jobName: CronJobNameDTO;
  windowKey: string;
  requestId?: string;
}

interface RunJobOptions extends CronActor {
  now?: Date;
  force?: boolean;
  requestId?: string;
  trigger: "external" | "admin";
}

export interface CronRunResult {
  ok: true;
  jobName: CronJobNameDTO;
  windowKey: string;
  effectiveWindowKey: string;
  runId: string | null;
  status: "performed" | "deduped" | "skipped";
  stats?: Record<string, unknown>;
  reason?: string;
}

function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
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

function toWindowDatePart(date: Date) {
  return date.toISOString().slice(0, 10);
}

function toWindowHourPart(date: Date) {
  return date.toISOString().slice(0, 13);
}

function toJsonValue(input: unknown) {
  if (input === null || input === undefined) {
    return Prisma.JsonNull;
  }
  const safe = sanitizeForLog(input);
  return JSON.parse(JSON.stringify(safe)) as Prisma.InputJsonValue;
}

function summarizeError(error: unknown) {
  if (error instanceof ApiError) {
    return `${error.code}:${error.message}`.slice(0, 300);
  }
  if (error instanceof Error) {
    return `${error.name}:${error.message}`.slice(0, 300);
  }
  return "Cron job failed.";
}

function isUniqueJobWindowError(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  if (error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes("jobName") && target.includes("windowKey");
  }

  if (typeof target === "string") {
    return target.includes("jobName") && target.includes("windowKey");
  }

  return false;
}

function readCronSecret() {
  return process.env.CRON_SECRET?.trim() || "";
}

function readProvidedCronSecret(request: Request) {
  const headerSecret = request.headers.get("x-cron-secret")?.trim();
  if (headerSecret) return headerSecret;

  const auth = request.headers.get("authorization")?.trim();
  if (!auth) return null;

  const [scheme, token, ...rest] = auth.split(/\s+/);
  if (scheme?.toLowerCase() !== "bearer" || !token || rest.length > 0) {
    return null;
  }

  return token;
}

export function ensureCronRequestAuthorized(request: Request) {
  const expected = readCronSecret();

  if (!expected) {
    if (isProductionRuntime()) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Cron secret is not configured.");
    }
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Cron secret is not configured.");
  }

  const provided = readProvidedCronSecret(request);
  if (!provided) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Missing cron credentials.");
  }

  if (provided !== expected) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Forbidden cron request.");
  }
}

export function isCronEnabled() {
  return readBooleanFlag(process.env.CRON_ENABLED, true);
}

function readCronTimeoutSeconds() {
  return readPositiveInt(process.env.CRON_JOB_TIMEOUT_SECONDS, 25);
}

export function computeWindowKey(jobName: CronJobNameDTO, now: Date) {
  const definition = getCronJobDefinition(jobName);
  if (definition.windowKind === "hourly") {
    return `${toWindowHourPart(now)}`;
  }
  return toWindowDatePart(now);
}

async function startRun(params: StartRunParams) {
  const existing = await prisma.cronJobRun.findUnique({
    where: {
      jobName_windowKey: {
        jobName: params.jobName,
        windowKey: params.windowKey,
      },
    },
    select: {
      id: true,
      status: true,
      stats: true,
    },
  });

  if (existing) {
    return {
      deduped: true as const,
      runId: existing.id,
      status: existing.status,
      stats: existing.stats,
    };
  }

  try {
    const created = await prisma.cronJobRun.create({
      data: {
        jobName: params.jobName,
        windowKey: params.windowKey,
        status: CronRunStatus.RUNNING,
        requestId: params.requestId ?? null,
      },
      select: {
        id: true,
      },
    });

    return {
      deduped: false as const,
      runId: created.id,
    };
  } catch (error) {
    if (!isUniqueJobWindowError(error)) {
      throw error;
    }

    const raced = await prisma.cronJobRun.findUnique({
      where: {
        jobName_windowKey: {
          jobName: params.jobName,
          windowKey: params.windowKey,
        },
      },
      select: {
        id: true,
        status: true,
        stats: true,
      },
    });

    return {
      deduped: true as const,
      runId: raced?.id ?? null,
      status: raced?.status ?? null,
      stats: raced?.stats ?? null,
    };
  }
}

async function markRunStatus(
  runId: string,
  status: CronRunStatus,
  stats?: Record<string, unknown>,
  errorMessage?: string,
) {
  await prisma.cronJobRun.update({
    where: { id: runId },
    data: {
      status,
      finishedAt: new Date(),
      stats: toJsonValue(stats),
      error: errorMessage?.slice(0, 500) ?? null,
    },
  });
}

async function writeCronAuditLog(
  action: "started" | "success" | "failed" | "deduped" | "skipped",
  jobName: CronJobNameDTO,
  windowKey: string,
  options: RunJobOptions,
  extras?: Record<string, unknown>,
) {
  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorUserId: options.actorUserId ?? null,
    actorRole: options.actorRole ?? (options.trigger === "admin" ? "admin" : "reader"),
    targetType: "CronJobRun",
    targetId: jobName,
    message: `Cron ${action}: ${jobName}`,
    meta: {
      action,
      jobName,
      windowKey,
      trigger: options.trigger,
      ...(extras ?? {}),
    },
    requestContext: {
      requestId: options.requestId,
    },
  });
}

export async function runCronJob(
  jobName: CronJobNameDTO,
  options: RunJobOptions,
): Promise<CronRunResult> {
  const now = options.now ?? new Date();
  const baseWindowKey = computeWindowKey(jobName, now);
  const effectiveWindowKey = options.force
    ? `${baseWindowKey}:force:${now.getTime()}`
    : baseWindowKey;

  const runStart = await startRun({
    jobName,
    windowKey: effectiveWindowKey,
    requestId: options.requestId,
  });

  if (runStart.deduped) {
    await writeCronAuditLog("deduped", jobName, effectiveWindowKey, options, {
      existingStatus: runStart.status ?? null,
    });

    return {
      ok: true,
      jobName,
      windowKey: baseWindowKey,
      effectiveWindowKey,
      runId: runStart.runId,
      status: "deduped",
      stats:
        runStart.stats && typeof runStart.stats === "object"
          ? (runStart.stats as Record<string, unknown>)
          : undefined,
      reason: "already_executed_for_window",
    };
  }

  const runId = runStart.runId;
  if (!runId) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to create cron run record.");
  }

  if (!isCronEnabled()) {
    const stats = {
      reason: "cron_disabled",
    };
    await markRunStatus(runId, CronRunStatus.SKIPPED, stats);
    await writeCronAuditLog("skipped", jobName, effectiveWindowKey, options, stats);

    return {
      ok: true,
      jobName,
      windowKey: baseWindowKey,
      effectiveWindowKey,
      runId,
      status: "skipped",
      stats,
      reason: "cron_disabled",
    };
  }

  await writeCronAuditLog("started", jobName, effectiveWindowKey, options);

  const definition = getCronJobDefinition(jobName);

  try {
    const result = await definition.run({
      now,
      timeoutSeconds: readCronTimeoutSeconds(),
      startedAtMs: Date.now(),
    });

    if (result.status === "skipped") {
      await markRunStatus(runId, CronRunStatus.SKIPPED, result.stats);
      await writeCronAuditLog("skipped", jobName, effectiveWindowKey, options, result.stats);
      logInfo("cron.job.skipped", {
        jobName,
        windowKey: effectiveWindowKey,
        requestId: options.requestId,
      });
      return {
        ok: true,
        jobName,
        windowKey: baseWindowKey,
        effectiveWindowKey,
        runId,
        status: "skipped",
        stats: result.stats,
      };
    }

    await markRunStatus(runId, CronRunStatus.SUCCESS, result.stats);
    await writeCronAuditLog("success", jobName, effectiveWindowKey, options, result.stats);
    logInfo("cron.job.success", {
      jobName,
      windowKey: effectiveWindowKey,
      requestId: options.requestId,
    });

    return {
      ok: true,
      jobName,
      windowKey: baseWindowKey,
      effectiveWindowKey,
      runId,
      status: "performed",
      stats: result.stats,
    };
  } catch (error) {
    const errorSummary = summarizeError(error);
    const stats = {
      reason: "job_failed",
    };
    await markRunStatus(runId, CronRunStatus.FAILED, stats, errorSummary);
    await writeCronAuditLog("failed", jobName, effectiveWindowKey, options, {
      error: errorSummary,
    });
    logWarn("cron.job.failed", {
      jobName,
      windowKey: effectiveWindowKey,
      requestId: options.requestId,
      error: errorSummary,
    });
    throw new ApiError(API_ERROR_CODE.INTERNAL, `Cron job failed: ${jobName}`);
  }
}
