import { publicAccountDeletionRequestBodySchema } from "@/contracts";
import { hashToken, randomToken } from "@/auth/token";
import { sendDeletionConfirmEmail } from "@/lib/email/resend";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createDeletionConfirmToken } from "@/repositories/deletionConfirmTokens";
import {
  createAccountDeletionRequest,
  normalizeAccountDeletionEmail,
} from "@/repositories/accountDeletionRequests";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function getClientIp(request: Request) {
  const xForwardedFor = request.headers.get("x-forwarded-for")?.trim();
  if (xForwardedFor) {
    return xForwardedFor.split(",")[0]?.trim() ?? undefined;
  }

  const xRealIp = request.headers.get("x-real-ip")?.trim();
  if (xRealIp) {
    return xRealIp;
  }

  return undefined;
}

function resolveAuthPublicOrigin() {
  const value = process.env.AUTH_PUBLIC_ORIGIN?.trim();
  if (value) return value.replace(/\/+$/, "");
  return "http://localhost:3200";
}

function resolveDeletionConfirmPath() {
  const value = process.env.ACCOUNT_DELETION_CONFIRM_PATH?.trim();
  if (!value) return "/account/delete/confirm";
  return value.startsWith("/") ? value : `/${value}`;
}

function resolveConfirmTtlMinutes() {
  const raw = process.env.ACCOUNT_DELETION_CONFIRM_TTL_MINUTES?.trim();
  if (!raw) return 60;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 60;
  return Math.floor(parsed);
}

function resolvePublicDeleteEmailLimitPerHour() {
  const raw = process.env.RATE_LIMIT_PUBLIC_DELETE_EMAIL_PER_1H?.trim();
  if (!raw) return 2;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 2;
  return Math.floor(parsed);
}

function resolvePublicDeleteIpLimitPer10Minutes() {
  const raw = process.env.RATE_LIMIT_PUBLIC_DELETE_IP_PER_10M?.trim();
  if (!raw) return 5;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 5;
  return Math.floor(parsed);
}

export const POST = withApiHandler(async (request) => {
  let rawBody: unknown = {};

  try {
    rawBody = await request.json();
  } catch {
    return dataResponse({ ok: true });
  }

  const parsed = publicAccountDeletionRequestBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return dataResponse({ ok: true });
  }

  const body = parsed.data;

  // Honeypot: bots that fill hidden fields are accepted silently without persistence.
  if (body.website) {
    return dataResponse({ ok: true });
  }

  const emailNorm = normalizeAccountDeletionEmail(body.email);
  const rawIp = getClientIp(request);

  const emailRate = await consumeRateLimit({
    scope: "public.account_deletion_request.email",
    keyRaw: emailNorm,
    limit: resolvePublicDeleteEmailLimitPerHour(),
    windowSeconds: 60 * 60,
  });
  const ipRate = rawIp
    ? await consumeRateLimit({
        scope: "public.account_deletion_request.ip",
        keyRaw: rawIp,
        limit: resolvePublicDeleteIpLimitPer10Minutes(),
        windowSeconds: 10 * 60,
      })
    : { allowed: true, remaining: Number.MAX_SAFE_INTEGER, count: 0 };

  if (!emailRate.allowed || !ipRate.allowed) {
    return dataResponse({ ok: true });
  }

  try {
    const created = await createAccountDeletionRequest({
      email: emailNorm,
      reason: body.reason ?? body.message,
      via: body.via ?? "WEB",
      status: "REQUESTED",
      meta: {
        ip: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
    });

    const token = randomToken("del_");
    const tokenHash = hashToken(token);
    const ttlMinutes = resolveConfirmTtlMinutes();
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    await createDeletionConfirmToken(created.request.id, tokenHash, expiresAt);

    const confirmUrl = new URL(resolveDeletionConfirmPath(), `${resolveAuthPublicOrigin()}/`);
    confirmUrl.searchParams.set("token", token);

    const sent = await sendDeletionConfirmEmail({
      toEmail: emailNorm,
      confirmUrl: confirmUrl.toString(),
      ttlMinutes,
    });

    await prisma.accountDeletionAudit.create({
      data: {
        requestId: created.request.id,
        actor: "system",
        action: "requested",
        detail: {
          via: body.via ?? "WEB",
          deduped: created.deduped,
        },
      },
      select: { id: true },
    });

    await prisma.accountDeletionRequest.update({
      where: { id: created.request.id },
      data: {
        status: "REQUESTED",
        lastError: sent.sent ? null : "Deletion confirm email was not sent.",
      },
      select: { id: true },
    });

    await prisma.accountDeletionAudit.create({
      data: {
        requestId: created.request.id,
        actor: "system",
        action: sent.sent ? "confirm_sent" : "confirm_send_skipped",
        detail: {
          reason: sent.reason ?? null,
        },
      },
      select: { id: true },
    });
  } catch {
    // Keep response invariant to avoid account enumeration and state probing.
    return dataResponse({ ok: true });
  }

  return dataResponse({ ok: true });
});
