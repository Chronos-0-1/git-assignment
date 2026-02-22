import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { requireUser } from "@/auth/user";
import { requestEmailVerification } from "@/auth/emailVerification";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { getRequestContext } from "@/lib/requestContext";
import { buildRateLimitedResponse, consumeFixedWindowRateLimit } from "@/security/rateLimit";

export const runtime = "nodejs";

const emptyBodySchema = z.object({}).strict();

function readPositiveInt(raw: string | undefined, fallback: number) {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function resolveUserLimit() {
  return readPositiveInt(process.env.RATE_LIMIT_EMAIL_VERIFY_USER_PER_1H, 3);
}

function resolveIpLimit() {
  return readPositiveInt(process.env.RATE_LIMIT_EMAIL_VERIFY_IP_PER_10M, 8);
}

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const { user } = await requireUser(request);

  const payload = await request.json().catch(() => ({}));
  const parsedPayload = emptyBodySchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid request payload.");
  }

  if (!user.email || user.emailVerified) {
    return dataResponse({ ok: true });
  }

  const ip = getClientIp(request) ?? "unknown";

  const [userRate, ipRate] = await Promise.all([
    consumeFixedWindowRateLimit({
      namespace: "auth.email_verify.user",
      identifier: user.id,
      limit: resolveUserLimit(),
      windowSeconds: 60 * 60,
    }),
    consumeFixedWindowRateLimit({
      namespace: "auth.email_verify.ip",
      identifier: ip,
      limit: resolveIpLimit(),
      windowSeconds: 10 * 60,
    }),
  ]);

  if (!userRate.allowed || !ipRate.allowed) {
    const limited = !userRate.allowed ? userRate : ipRate;

    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "User",
      targetId: user.id,
      message: "email_verification_rate_limited",
      requestContext,
    });

    return buildRateLimitedResponse(limited, "Too many verification requests. Please retry later.");
  }

  await requestEmailVerification({
    userId: user.id,
    email: user.email,
    requestContext,
  });

  await writeAuditLog({
    action: AuditAction.AUTH_LOGIN,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "User",
    targetId: user.id,
    message: "email_verification_sent",
    requestContext,
  });

  return dataResponse({ ok: true });
});
