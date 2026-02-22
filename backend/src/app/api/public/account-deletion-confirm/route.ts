import { z } from "zod";
import { hashToken, isDeletionConfirmToken } from "@/auth/token";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { consumeDeletionConfirmToken } from "@/repositories/deletionConfirmTokens";
import { markAccountDeletionRequestFailed } from "@/repositories/accountDeletionRequests";
import { executeDeletionForRequest } from "@/services/accountDeletion";

export const runtime = "nodejs";

const confirmBodySchema = z
  .object({
    token: z.string().min(1),
  })
  .strict();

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

function resolvePublicDeleteConfirmIpLimitPer10Minutes() {
  const raw = process.env.RATE_LIMIT_PUBLIC_DELETE_CONFIRM_IP_PER_10M?.trim();
  if (!raw) return 10;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 10;
  return Math.floor(parsed);
}

export const POST = withApiHandler(async (request) => {
  const rawIp = getClientIp(request);
  if (rawIp) {
    const ipRate = await consumeRateLimit({
      scope: "public.account_deletion_confirm.ip",
      keyRaw: rawIp,
      limit: resolvePublicDeleteConfirmIpLimitPer10Minutes(),
      windowSeconds: 10 * 60,
    });
    if (!ipRate.allowed) {
      return dataResponse({ ok: true });
    }
  }

  let rawBody: unknown = {};

  try {
    rawBody = await request.json();
  } catch {
    return dataResponse({ ok: true });
  }

  const parsed = confirmBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return dataResponse({ ok: true });
  }

  const token = parsed.data.token.trim();
  if (!isDeletionConfirmToken(token)) {
    return dataResponse({ ok: true });
  }

  let requestId: string | null = null;

  try {
    const consumed = await consumeDeletionConfirmToken(hashToken(token));
    if (!consumed) {
      return dataResponse({ ok: true });
    }
    requestId = consumed.requestId;

    await executeDeletionForRequest(consumed.requestId, {
      actor: "system",
    });
  } catch {
    // Best-effort failure marker only; response is intentionally invariant.
    try {
      if (requestId) {
        await markAccountDeletionRequestFailed(
          requestId,
          "Deletion confirm execution failed.",
        );
      }
    } catch {
      // ignore
    }

    return dataResponse({ ok: true });
  }

  return dataResponse({ ok: true });
});
