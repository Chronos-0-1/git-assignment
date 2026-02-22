import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { hmacSha256 } from "@/lib/hmac";
import { prisma } from "@/lib/prisma";
import { createStableHash, getClientIp } from "@/lib/requestContext";

type RateLimitScope =
  | "auth_login"
  | "auth_signup"
  | "account_delete"
  | "iap_ip"
  | "iap_user"
  | "public_deletion"
  | "webhook"
  | "admin"
  | "ops_cron";

interface RateLimitConfig {
  scope: RateLimitScope;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitDecision {
  scope: RateLimitScope;
  key: string;
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: Date;
  count: number;
}

interface CheckRateLimitInput {
  scope: RateLimitScope;
  key: string;
  limit: number;
  windowSeconds: number;
}

interface ConsumeRateLimitInput {
  scope: string;
  keyRaw: string;
  limit: number;
  windowSeconds: number;
}

export interface ConsumeRateLimitResult {
  allowed: boolean;
  remaining: number;
  count: number;
}

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function isRateLimitEnabled() {
  return (process.env.RATE_LIMIT_ENABLED?.trim() ?? "1") !== "0";
}

function isProductionEnvironment() {
  const appEnv = process.env.APP_ENV?.trim().toLowerCase();
  const nodeEnv = process.env.NODE_ENV?.trim().toLowerCase();
  return appEnv === "production" || nodeEnv === "production";
}

function resolveRateLimitSalt() {
  const explicit = process.env.RATE_LIMIT_SALT?.trim();
  if (explicit) return explicit;
  return process.env.AUTH_TOKEN_PEPPER?.trim() ?? "";
}

function resolveRateLimitConfig(scope: RateLimitScope): RateLimitConfig {
  const keyBase = scope.toUpperCase();
  const production = isProductionEnvironment();
  const defaultAuthLoginLimit = production ? 10 : 120;
  const defaultAuthSignupLimit = production ? 5 : 50;
  const limit = readPositiveInt(
    process.env[`RATE_LIMIT_${keyBase}_MAX`],
    scope === "auth_login"
      ? readPositiveInt(process.env.RATE_LIMIT_LOGIN_MAX, defaultAuthLoginLimit)
      : scope === "auth_signup"
        ? defaultAuthSignupLimit
        : scope === "account_delete"
          ? 3
        : scope === "iap_ip"
          ? 30
        : scope === "iap_user"
            ? 10
            : scope === "public_deletion"
              ? 6
            : scope === "webhook"
              ? readPositiveInt(process.env.RATE_LIMIT_WEBHOOK_MAX, 120)
              : scope === "ops_cron"
                ? readPositiveInt(process.env.RATE_LIMIT_OPS_MAX, 60)
                : readPositiveInt(process.env.RATE_LIMIT_ADMIN_MAX, 120),
  );
  const windowSeconds = readPositiveInt(
    process.env[`RATE_LIMIT_${keyBase}_WINDOW_SEC`],
    scope === "auth_login"
      ? readPositiveInt(process.env.RATE_LIMIT_LOGIN_WINDOW_SEC, 10 * 60)
      : scope === "auth_signup"
        ? 60 * 60
        : scope === "account_delete"
          ? 10 * 60
        : scope === "iap_ip"
          ? 60
        : scope === "iap_user"
            ? 60
            : scope === "public_deletion"
              ? 300
            : scope === "webhook"
              ? readPositiveInt(process.env.RATE_LIMIT_WEBHOOK_WINDOW_SEC, 60)
              : scope === "ops_cron"
                ? readPositiveInt(process.env.RATE_LIMIT_OPS_WINDOW_SEC, 10 * 60)
                : readPositiveInt(process.env.RATE_LIMIT_ADMIN_WINDOW_SEC, 60),
  );

  return {
    scope,
    limit,
    windowSeconds,
  };
}

function buildWindowStart(now: Date, windowSeconds: number) {
  const windowMs = windowSeconds * 1000;
  const startMs = Math.floor(now.getTime() / windowMs) * windowMs;
  return new Date(startMs);
}

function buildWindowReset(windowStart: Date, windowSeconds: number) {
  return new Date(windowStart.getTime() + windowSeconds * 1000);
}

function normalizeKey(scope: RateLimitScope, key: string) {
  const trimmed = key.trim() || "unknown";
  if (trimmed.length <= 256) return trimmed;
  return `${scope}:${createStableHash(trimmed, 64)}`;
}

function buildBucketId(scope: RateLimitScope, key: string, windowStart: Date) {
  const stable = createStableHash(`${scope}:${key}:${windowStart.toISOString()}`, 64);
  return `${scope}:${stable}`;
}

export async function checkRateLimit(
  input: CheckRateLimitInput,
): Promise<RateLimitDecision> {
  if (input.limit <= 0 || input.windowSeconds <= 0) {
    return {
      scope: input.scope,
      key: input.key,
      allowed: true,
      limit: Number.MAX_SAFE_INTEGER,
      remaining: Number.MAX_SAFE_INTEGER,
      retryAfterSeconds: 0,
      resetAt: new Date(Date.now() + 60_000),
      count: 0,
    };
  }

  const now = new Date();
  const normalizedKey = normalizeKey(input.scope, input.key);
  const windowStart = buildWindowStart(now, input.windowSeconds);
  const resetAt = buildWindowReset(windowStart, input.windowSeconds);
  const id = buildBucketId(input.scope, normalizedKey, windowStart);

  try {
    const bucket = await prisma.rateLimitBucket.upsert({
      where: { id },
      create: {
        id,
        scope: input.scope,
        key: normalizedKey,
        windowStart,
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

    const allowed = bucket.count <= input.limit;
    const remaining = Math.max(0, input.limit - bucket.count);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((resetAt.getTime() - now.getTime()) / 1000),
    );

    return {
      scope: input.scope,
      key: normalizedKey,
      allowed,
      limit: input.limit,
      remaining,
      retryAfterSeconds,
      resetAt,
      count: bucket.count,
    };
  } catch {
    // Fail-open to preserve API availability on transient DB errors.
    return {
      scope: input.scope,
      key: normalizedKey,
      allowed: true,
      limit: input.limit,
      remaining: input.limit,
      retryAfterSeconds: 0,
      resetAt,
      count: 0,
    };
  }
}

function readAuthorizationFingerprint(request: Request) {
  const authorization = request.headers.get("authorization")?.trim();
  if (!authorization) return "anonymous";
  return createStableHash(authorization, 24);
}

function resolveRouteScope(pathname: string, method: string): RateLimitScope | null {
  const normalizedMethod = method.toUpperCase();
  if (pathname === "/api/auth/login") return "auth_login";
  if (pathname === "/api/auth/signup") return "auth_signup";
  if (
    normalizedMethod === "DELETE" &&
    (pathname === "/api/me" || pathname === "/api/account")
  ) {
    return "account_delete";
  }
  if (normalizedMethod === "POST" && pathname === "/api/account/delete") {
    return "account_delete";
  }
  if (pathname === "/api/iap/verify") return "iap_ip";
  if (pathname.startsWith("/api/webhooks/")) return "webhook";
  if (pathname.startsWith("/api/ops/") || pathname.startsWith("/api/cron/")) return "ops_cron";
  if (pathname.startsWith("/api/admin/")) return "admin";
  return null;
}

function buildRouteKey(scope: RateLimitScope, request: Request) {
  const ip = getClientIp(request);
  if (scope === "admin") {
    return `${ip}:${readAuthorizationFingerprint(request)}`;
  }
  return ip;
}

export async function evaluateRateLimit(request: Request) {
  if (!isRateLimitEnabled()) return null;

  const pathname = new URL(request.url).pathname;
  const scope = resolveRouteScope(pathname, request.method);
  if (!scope) return null;

  const config = resolveRateLimitConfig(scope);
  const key = buildRouteKey(scope, request);
  return checkRateLimit({
    scope,
    key,
    limit: config.limit,
    windowSeconds: config.windowSeconds,
  });
}

export async function checkIapUserRateLimit(userId: string) {
  const config = resolveRateLimitConfig("iap_user");
  return checkRateLimit({
    scope: "iap_user",
    key: userId,
    limit: config.limit,
    windowSeconds: config.windowSeconds,
  });
}

export function applyRateLimitHeaders(response: Response, decision: RateLimitDecision) {
  response.headers.set("x-ratelimit-limit", String(decision.limit));
  response.headers.set("x-ratelimit-remaining", String(decision.remaining));
  response.headers.set(
    "x-ratelimit-reset",
    String(Math.ceil(decision.resetAt.getTime() / 1000)),
  );
  response.headers.set("x-ratelimit-policy", `${decision.scope};w=${decision.retryAfterSeconds || 0}`);

  if (!decision.allowed) {
    response.headers.set("retry-after", String(decision.retryAfterSeconds));
  }
}

export function assertRateLimitAllowed(
  decision: RateLimitDecision,
  message = "Rate limit exceeded. Please retry later.",
) {
  if (!decision.allowed) {
    throw new ApiError(API_ERROR_CODE.TOO_MANY_REQUESTS, message, 429);
  }
}

export async function resetRateLimitStoreForTests() {
  try {
    await prisma.rateLimitBucket.deleteMany({});
    await prisma.rateLimitCounter.deleteMany({});
  } catch {
    // no-op for tests when table is not yet available.
  }
}

export async function consumeRateLimit(
  input: ConsumeRateLimitInput,
): Promise<ConsumeRateLimitResult> {
  if (!isRateLimitEnabled()) {
    return {
      allowed: true,
      remaining: Number.MAX_SAFE_INTEGER,
      count: 0,
    };
  }

  if (input.limit <= 0 || input.windowSeconds <= 0) {
    return {
      allowed: true,
      remaining: Number.MAX_SAFE_INTEGER,
      count: 0,
    };
  }

  const keyHash = hmacSha256(input.keyRaw, resolveRateLimitSalt());
  const nowSec = Math.floor(Date.now() / 1000);
  const windowStart = Math.floor(nowSec / input.windowSeconds) * input.windowSeconds;

  try {
    const counter = await prisma.rateLimitCounter.upsert({
      where: {
        scope_keyHash_windowStart_windowSeconds: {
          scope: input.scope,
          keyHash,
          windowStart,
          windowSeconds: input.windowSeconds,
        },
      },
      create: {
        scope: input.scope,
        keyHash,
        windowStart,
        windowSeconds: input.windowSeconds,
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

    return {
      allowed: counter.count <= input.limit,
      remaining: Math.max(0, input.limit - counter.count),
      count: counter.count,
    };
  } catch {
    return {
      allowed: true,
      remaining: input.limit,
      count: 0,
    };
  }
}
