import { z } from "zod";
import { hashToken, randomToken } from "@/auth/token";
import { sendMagicLinkEmail } from "@/lib/email/resend";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { validateBody } from "@/lib/validate";
import {
  createMagicLinkRequestLog,
} from "@/repositories/authMagicLinkRequestLogs";
import { createMagicLinkToken } from "@/repositories/magicLinkTokens";

export const runtime = "nodejs";

const requestMagicLinkBodySchema = z.object({
  email: z.string().email().max(320),
});

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function resolveMagicLinkTtlMinutes() {
  const raw = process.env.AUTH_MAGICLINK_TTL_MINUTES?.trim();
  if (!raw) return 15;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 15;
  }
  return Math.floor(parsed);
}

function resolveMagicLinkPath() {
  const value = process.env.AUTH_MAGICLINK_PATH?.trim();
  if (!value) return "/auth/magic";
  return value.startsWith("/") ? value : `/${value}`;
}

function resolveAuthPublicOrigin() {
  const value = process.env.AUTH_PUBLIC_ORIGIN?.trim();
  if (value) return value.replace(/\/+$/, "");
  return "http://localhost:3200";
}

function resolveEmailLimitPer15Minutes() {
  const value = Number(
    process.env.RATE_LIMIT_AUTH_EMAIL_PER_15M ?? process.env.AUTH_RATE_LIMIT_EMAIL_PER_15M,
  );
  if (!Number.isFinite(value) || value <= 0) return 3;
  return Math.floor(value);
}

function resolveIpLimitPer10Minutes() {
  const value = Number(
    process.env.RATE_LIMIT_AUTH_IP_PER_10M ?? process.env.AUTH_RATE_LIMIT_IP_PER_10M,
  );
  if (!Number.isFinite(value) || value <= 0) return 10;
  return Math.floor(value);
}

function getRawClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.trim();
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || undefined;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return undefined;
}

export const POST = withApiHandler(async (request) => {
  const body = await validateBody(request, requestMagicLinkBodySchema);
  const email = normalizeEmail(body.email);
  const now = Date.now();
  const ttlMinutes = resolveMagicLinkTtlMinutes();
  const rawIp = getRawClientIp(request);
  const ipHash = rawIp ? hashToken(rawIp) : undefined;

  await createMagicLinkRequestLog(email, ipHash);

  const emailRate = await consumeRateLimit({
    scope: "auth.request_magic_link.email",
    keyRaw: email,
    limit: resolveEmailLimitPer15Minutes(),
    windowSeconds: 15 * 60,
  });
  const ipRate = rawIp
    ? await consumeRateLimit({
        scope: "auth.request_magic_link.ip",
        keyRaw: rawIp,
        limit: resolveIpLimitPer10Minutes(),
        windowSeconds: 10 * 60,
      })
    : { allowed: true, remaining: Number.MAX_SAFE_INTEGER, count: 0 };

  const emailLimited = !emailRate.allowed;
  const ipLimited = !ipRate.allowed;
  if (emailLimited || ipLimited) {
    return dataResponse({ ok: true });
  }

  const token = randomToken("ml_");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(now + ttlMinutes * 60 * 1000);
  await createMagicLinkToken(email, tokenHash, expiresAt);

  const origin = resolveAuthPublicOrigin();
  const path = resolveMagicLinkPath();
  const magicLinkUrl = new URL(path, `${origin}/`);
  magicLinkUrl.searchParams.set("token", token);

  await sendMagicLinkEmail({
    toEmail: email,
    magicLinkUrl: magicLinkUrl.toString(),
    ttlMinutes,
  });

  return dataResponse({ ok: true });
});
