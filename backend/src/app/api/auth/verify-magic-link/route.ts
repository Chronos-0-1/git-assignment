import { z } from "zod";
import { createSession } from "@/auth/user";
import { hashToken, isMagicLinkToken } from "@/auth/token";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";
import { consumeMagicLinkToken } from "@/repositories/magicLinkTokens";
import { upsertActiveUserByEmail } from "@/repositories/users";

export const runtime = "nodejs";

const verifyMagicLinkBodySchema = z.object({
  token: z.string().min(1),
});

function resolveVerifyIpLimitPer5Minutes() {
  const raw = process.env.RATE_LIMIT_VERIFY_IP_PER_5M?.trim();
  if (!raw) return 30;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 30;
  return Math.floor(parsed);
}

function resolveVerifyTokenLimitPer5Minutes() {
  const raw = process.env.RATE_LIMIT_VERIFY_TOKEN_PER_5M?.trim();
  if (!raw) return 10;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 10;
  return Math.floor(parsed);
}

export const POST = withApiHandler(async (request) => {
  const body = await validateBody(request, verifyMagicLinkBodySchema);
  const token = body.token.trim();
  const ip = getClientIp(request);

  const ipRate = await consumeRateLimit({
    scope: "auth.verify_magic_link.ip",
    keyRaw: ip,
    limit: resolveVerifyIpLimitPer5Minutes(),
    windowSeconds: 5 * 60,
  });
  if (!ipRate.allowed) {
    throw new ApiError(
      API_ERROR_CODE.RATE_LIMITED,
      "Too many verification attempts. Please retry later.",
      429,
    );
  }

  if (!isMagicLinkToken(token)) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid or expired magic link token.");
  }

  const tokenHash = hashToken(token);
  const tokenRate = await consumeRateLimit({
    scope: "auth.verify_magic_link.token",
    keyRaw: tokenHash,
    limit: resolveVerifyTokenLimitPer5Minutes(),
    windowSeconds: 5 * 60,
  });
  if (!tokenRate.allowed) {
    throw new ApiError(
      API_ERROR_CODE.RATE_LIMITED,
      "Too many verification attempts. Please retry later.",
      429,
    );
  }

  const consumed = await consumeMagicLinkToken(tokenHash);
  if (!consumed) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid or expired magic link token.");
  }

  const user = await upsertActiveUserByEmail(consumed.email);
  const { token: sessionToken, refreshToken, expiresIn } = await createSession(user.id, request);

  return dataResponse({
    sessionToken,
    refreshToken,
    expiresIn,
    user: {
      id: user.id,
      email: consumed.email,
    },
  });
});
