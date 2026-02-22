import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { createSession, hashPassword } from "@/auth/user";
import { authResponseSchema, signupBodySchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getKillSwitches } from "@/lib/appConfig";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { createUserWithPassword, findUserByEmail } from "@/repositories/users";
import { buildRateLimitedResponse, consumeFixedWindowRateLimit } from "@/security/rateLimit";

export const runtime = "nodejs";

const signupWithHoneypotSchema = signupBodySchema.extend({
  website: z.string().max(256).optional(),
});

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

function resolveSignupIpLimit() {
  const fallback = isProductionEnvironment() ? 5 : 50;
  return readPositiveInt(process.env.RATE_LIMIT_SIGNUP_IP_PER_1H, fallback);
}

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const killSwitches = await getKillSwitches();
  if (killSwitches.signup) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "system",
      targetType: "Ops",
      message: "signup_blocked_by_kill_switch",
      meta: {
        key: "KILL_SIGNUP",
      },
      requestContext,
    });
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "Sign-up is temporarily unavailable. Please try again later.",
    );
  }

  const body = await validateBody(request, signupWithHoneypotSchema);
  const email = normalizeEmail(body.email);
  const ip = getClientIp(request) ?? "unknown";
  const honeypotWebsite = body.website?.trim() ?? "";

  if (honeypotWebsite.length > 0) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "signup_failed",
      meta: {
        reason: "honeypot_triggered",
      },
      emailToHash: email,
      requestContext,
    });
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid signup request.");
  }

  const ipRate = await consumeFixedWindowRateLimit({
    namespace: "auth.signup.ip",
    identifier: ip,
    limit: resolveSignupIpLimit(),
    windowSeconds: 60 * 60,
  });

  if (!ipRate.allowed) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "signup_failed",
      meta: {
        reason: "rate_limited",
      },
      emailToHash: email,
      requestContext,
    });
    return buildRateLimitedResponse(ipRate);
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      targetId: existing.id,
      message: "signup_failed",
      meta: {
        reason: "email_in_use",
      },
      emailToHash: email,
      requestContext,
    });
    throw new ApiError(API_ERROR_CODE.CONFLICT, "Unable to create account.");
  }

  const passwordHash = await hashPassword(body.password);
  const user = await createUserWithPassword(email, passwordHash);

  if (!user.email) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to create user account.");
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
    message: "signup_success",
    emailToHash: user.email,
    requestContext,
  });

  return dataResponse({
    ...basePayload,
    refreshToken,
    expiresIn,
  });
});
