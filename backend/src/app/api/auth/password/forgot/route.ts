import { z } from "zod";
import { AuditAction } from "@prisma/client";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { writeAuditLog } from "@/lib/audit";
import { requestPasswordReset } from "@/auth/passwordReset";

export const runtime = "nodejs";

const forgotPasswordBodySchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(320)),
  })
  .strict();

function readPositiveInt(raw: string | undefined, fallback: number) {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function resolveForgotEmailLimit() {
  return readPositiveInt(process.env.RATE_LIMIT_PASSWORD_FORGOT_EMAIL_PER_1H, 3);
}

function resolveForgotIpLimit() {
  return readPositiveInt(process.env.RATE_LIMIT_PASSWORD_FORGOT_IP_PER_10M, 10);
}

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const body = await validateBody(request, forgotPasswordBodySchema);
  const email = body.email;
  const ip = getClientIp(request) ?? "unknown";

  const [emailRate, ipRate] = await Promise.all([
    consumeRateLimit({
      scope: "auth.password_forgot.email",
      keyRaw: email,
      limit: resolveForgotEmailLimit(),
      windowSeconds: 60 * 60,
    }),
    consumeRateLimit({
      scope: "auth.password_forgot.ip",
      keyRaw: ip,
      limit: resolveForgotIpLimit(),
      windowSeconds: 10 * 60,
    }),
  ]);

  if (!emailRate.allowed || !ipRate.allowed) {
    await writeAuditLog({
      action: AuditAction.AUTH_LOGIN,
      actorRole: "reader",
      targetType: "User",
      message: "password_reset_requested_rate_limited",
      emailToHash: email,
      requestContext,
      meta: {
        reason: "rate_limited",
      },
    });
    return dataResponse({ ok: true });
  }

  await requestPasswordReset({
    email,
    requestContext,
  });

  await writeAuditLog({
    action: AuditAction.AUTH_LOGIN,
    actorRole: "reader",
    targetType: "User",
    message: "password_reset_requested",
    emailToHash: email,
    requestContext,
  });

  return dataResponse({ ok: true });
});
