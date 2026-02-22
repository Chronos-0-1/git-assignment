import { API_ERROR_CODE } from "@/lib/api-error";
import { errorResponse } from "@/lib/api-response";
import { hmacSha256 } from "@/lib/hmac";
import { prisma } from "@/lib/prisma";

interface FixedWindowRateLimitInput {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}

export interface FixedWindowRateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  resetAt: Date;
  count: number;
  remaining: number;
}

function safeLimit(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 1;
  return Math.floor(value);
}

function safeWindow(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 60;
  return Math.floor(value);
}

function isRateLimitEnabled() {
  return (process.env.RATE_LIMIT_ENABLED?.trim() ?? "1") !== "0";
}

function resolveRateLimitSalt() {
  const explicit = process.env.RATE_LIMIT_SALT?.trim();
  if (explicit) return explicit;
  return process.env.PII_HASH_PEPPER?.trim() ?? process.env.AUTH_TOKEN_PEPPER?.trim() ?? "";
}

function buildWindowStartEpochSeconds(nowSeconds: number, windowSeconds: number) {
  return Math.floor(nowSeconds / windowSeconds) * windowSeconds;
}

function buildResetAt(windowStartSeconds: number, windowSeconds: number) {
  return new Date((windowStartSeconds + windowSeconds) * 1000);
}

function computeRetryAfterSeconds(resetAt: Date, nowMs: number) {
  return Math.max(1, Math.ceil((resetAt.getTime() - nowMs) / 1000));
}

function toCounterKey(namespace: string, identifier: string) {
  return hmacSha256(`${namespace}:${identifier}`, resolveRateLimitSalt());
}

function toResult(input: {
  count: number;
  limit: number;
  resetAt: Date;
  nowMs: number;
}): FixedWindowRateLimitResult {
  const allowed = input.count <= input.limit;
  const remaining = Math.max(0, input.limit - input.count);

  return {
    allowed,
    retryAfterSeconds: computeRetryAfterSeconds(input.resetAt, input.nowMs),
    resetAt: input.resetAt,
    count: input.count,
    remaining,
  };
}

export async function getFixedWindowRateLimit(
  input: FixedWindowRateLimitInput,
): Promise<FixedWindowRateLimitResult> {
  if (!isRateLimitEnabled()) {
    return {
      allowed: true,
      retryAfterSeconds: 1,
      resetAt: new Date(Date.now() + 60_000),
      count: 0,
      remaining: Number.MAX_SAFE_INTEGER,
    };
  }

  const limit = safeLimit(input.limit);
  const windowSeconds = safeWindow(input.windowSeconds);
  const nowMs = Date.now();
  const nowSeconds = Math.floor(nowMs / 1000);
  const windowStart = buildWindowStartEpochSeconds(nowSeconds, windowSeconds);
  const resetAt = buildResetAt(windowStart, windowSeconds);
  const keyHash = toCounterKey(input.namespace, input.identifier);

  const counter = await prisma.rateLimitCounter.findUnique({
    where: {
      scope_keyHash_windowStart_windowSeconds: {
        scope: input.namespace,
        keyHash,
        windowStart,
        windowSeconds,
      },
    },
    select: {
      count: true,
    },
  });

  return toResult({
    count: counter?.count ?? 0,
    limit,
    resetAt,
    nowMs,
  });
}

export async function consumeFixedWindowRateLimit(
  input: FixedWindowRateLimitInput,
): Promise<FixedWindowRateLimitResult> {
  if (!isRateLimitEnabled()) {
    return {
      allowed: true,
      retryAfterSeconds: 1,
      resetAt: new Date(Date.now() + 60_000),
      count: 0,
      remaining: Number.MAX_SAFE_INTEGER,
    };
  }

  const limit = safeLimit(input.limit);
  const windowSeconds = safeWindow(input.windowSeconds);
  const nowMs = Date.now();
  const nowSeconds = Math.floor(nowMs / 1000);
  const windowStart = buildWindowStartEpochSeconds(nowSeconds, windowSeconds);
  const resetAt = buildResetAt(windowStart, windowSeconds);
  const keyHash = toCounterKey(input.namespace, input.identifier);

  const row = await prisma.rateLimitCounter.upsert({
    where: {
      scope_keyHash_windowStart_windowSeconds: {
        scope: input.namespace,
        keyHash,
        windowStart,
        windowSeconds,
      },
    },
    create: {
      scope: input.namespace,
      keyHash,
      windowStart,
      windowSeconds,
      count: 1,
    },
    update: {
      count: {
        increment: 1,
      },
    },
    select: {
      count: true,
    },
  });

  return toResult({
    count: row.count,
    limit,
    resetAt,
    nowMs,
  });
}

export function buildRateLimitedResponse(
  result: FixedWindowRateLimitResult,
  message = "Too many attempts. Please retry later.",
) {
  const response = errorResponse(API_ERROR_CODE.TOO_MANY_REQUESTS, message, {
    status: 429,
  });
  response.headers.set("Retry-After", String(result.retryAfterSeconds));
  response.headers.set("x-ratelimit-remaining", String(result.remaining));
  response.headers.set(
    "x-ratelimit-reset",
    String(Math.ceil(result.resetAt.getTime() / 1000)),
  );
  return response;
}
