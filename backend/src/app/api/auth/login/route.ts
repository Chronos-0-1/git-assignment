import { AuditAction } from "@prisma/client";
import { createSession, verifyPassword } from "@/auth/user";
import { authResponseSchema, loginBodySchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { findUserByEmail } from "@/repositories/users";
import {
  buildRateLimitedResponse,
  consumeFixedWindowRateLimit,
  getFixedWindowRateLimit,
} from "@/security/rateLimit";

export const runtime = "nodejs";

const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
const TOO_MANY_ATTEMPTS_MESSAGE = "Too many attempts. Please retry later.";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function readPositiveInt(rawValue: string | undefined, fallback: number) {
  if (!rawValue) return fallback;
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function isProductionEnvironment() {
  const appEnv = process.env.APP_ENV?.trim().toLowerCase();
  const nodeEnv = process.env.NODE_ENV?.trim().toLowerCase();
  return appEnv === "production" || nodeEnv === "production";
}

function resolveLoginIpLimit() {
  const fallback = isProductionEnvironment() ? 10 : 120;
  return readPositiveInt(process.env.RATE_LIMIT_LOGIN_IP_PER_10M, fallback);
}

function resolveLoginEmailLimit() {
  const fallback = isProductionEnvironment() ? 6 : 80;
  return readPositiveInt(process.env.RATE_LIMIT_LOGIN_EMAIL_PER_10M, fallback);
}

function resolveLoginFailedEmailLimit() {
  const fallback = isProductionEnvironment() ? 5 : 40;
  return readPositiveInt(process.env.RATE_LIMIT_LOGIN_FAILED_EMAIL_PER_15M, fallback);
}

function resolveLoginFailedIpLimit() {
  const fallback = isProductionEnvironment() ? 20 : 200;
  return readPositiveInt(process.env.RATE_LIMIT_LOGIN_FAILED_IP_PER_15M, fallback);
}

function resolveMaxRetryAfterSeconds(...values: number[]) {
  return values.reduce((max, value) => (value > max ? value : max), 1);
}

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const body = await validateBody(request, loginBodySchema);
  const email = normalizeEmail(body.email);
  const ip = getClientIp(request) ?? "unknown";

  const [ipRate, emailRate, failedEmailState, failedIpState] = await Promise.all([
    consumeFixedWindowRateLimit({
      namespace: "auth.login.ip",
      identifier: ip,
      limit: resolveLoginIpLimit(),
      windowSeconds: 10 * 60,
    }),
    consumeFixedWindowRateLimit({
      namespace: "auth.login.email",
      identifier: email,
      limit: resolveLoginEmailLimit(),
      windowSeconds: 10 * 60,
    }),
    getFixedWindowRateLimit({
      namespace: "auth.login.failed.email",
      identifier: email,
      limit: resolveLoginFailedEmailLimit(),
      windowSeconds: 15 * 60,
    }),
    getFixedWindowRateLimit({
      namespace: "auth.login.failed.ip",
      identifier: ip,
      limit: resolveLoginFailedIpLimit(),
      windowSeconds: 15 * 60,
    }),
  ]);

  if (!ipRate.allowed || !emailRate.allowed || !failedEmailState.allowed || !failedIpState.allowed) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "login_failed",
      meta: {
        reason: "rate_limited",
      },
      emailToHash: email,
      requestContext,
    });

    const retryAfterSeconds = resolveMaxRetryAfterSeconds(
      ipRate.retryAfterSeconds,
      emailRate.retryAfterSeconds,
      failedEmailState.retryAfterSeconds,
      failedIpState.retryAfterSeconds,
    );

    const response = buildRateLimitedResponse(
      {
        allowed: false,
        retryAfterSeconds,
        resetAt: new Date(Date.now() + retryAfterSeconds * 1000),
        count: Math.max(
          ipRate.count,
          emailRate.count,
          failedEmailState.count,
          failedIpState.count,
        ),
        remaining: 0,
      },
      TOO_MANY_ATTEMPTS_MESSAGE,
    );
    return response;
  }

  const user = await findUserByEmail(email);
  if (!user || !user.passwordHash || user.deletedAt || user.status !== "active") {
    const [failedEmailRate, failedIpRate] = await Promise.all([
      consumeFixedWindowRateLimit({
        namespace: "auth.login.failed.email",
        identifier: email,
        limit: resolveLoginFailedEmailLimit(),
        windowSeconds: 15 * 60,
      }),
      consumeFixedWindowRateLimit({
        namespace: "auth.login.failed.ip",
        identifier: ip,
        limit: resolveLoginFailedIpLimit(),
        windowSeconds: 15 * 60,
      }),
    ]);

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "login_failed",
      meta: {
        reason: "invalid_credentials",
      },
      emailToHash: email,
      requestContext,
    });

    if (!failedEmailRate.allowed || !failedIpRate.allowed) {
      const retryAfterSeconds = resolveMaxRetryAfterSeconds(
        failedEmailRate.retryAfterSeconds,
        failedIpRate.retryAfterSeconds,
      );

      return buildRateLimitedResponse(
        {
          allowed: false,
          retryAfterSeconds,
          resetAt: new Date(Date.now() + retryAfterSeconds * 1000),
          count: Math.max(failedEmailRate.count, failedIpRate.count),
          remaining: 0,
        },
        TOO_MANY_ATTEMPTS_MESSAGE,
      );
    }

    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, INVALID_CREDENTIALS_MESSAGE);
  }

  const matched = await verifyPassword(body.password, user.passwordHash);
  if (!matched) {
    const [failedEmailRate, failedIpRate] = await Promise.all([
      consumeFixedWindowRateLimit({
        namespace: "auth.login.failed.email",
        identifier: email,
        limit: resolveLoginFailedEmailLimit(),
        windowSeconds: 15 * 60,
      }),
      consumeFixedWindowRateLimit({
        namespace: "auth.login.failed.ip",
        identifier: ip,
        limit: resolveLoginFailedIpLimit(),
        windowSeconds: 15 * 60,
      }),
    ]);

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      targetId: user.id,
      message: "login_failed",
      meta: {
        reason: "invalid_credentials",
      },
      emailToHash: email,
      requestContext,
    });

    if (!failedEmailRate.allowed || !failedIpRate.allowed) {
      const retryAfterSeconds = resolveMaxRetryAfterSeconds(
        failedEmailRate.retryAfterSeconds,
        failedIpRate.retryAfterSeconds,
      );

      return buildRateLimitedResponse(
        {
          allowed: false,
          retryAfterSeconds,
          resetAt: new Date(Date.now() + retryAfterSeconds * 1000),
          count: Math.max(failedEmailRate.count, failedIpRate.count),
          remaining: 0,
        },
        TOO_MANY_ATTEMPTS_MESSAGE,
      );
    }

    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, INVALID_CREDENTIALS_MESSAGE);
  }

  if (!user.email) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, INVALID_CREDENTIALS_MESSAGE);
  }

  const { token, refreshToken, expiresIn } = await createSession(user.id, request);
  const basePayload = authResponseSchema.parse({
    token,
    user: {
      id: user.id,
      email: user.email,
    },
  });

  await writeAuditLog({
    action: AuditAction.AUTH_LOGIN,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "User",
    targetId: user.id,
    message: "login_success",
    emailToHash: user.email,
    requestContext,
  });

  return dataResponse({
    ...basePayload,
    refreshToken,
    expiresIn,
  });
});
