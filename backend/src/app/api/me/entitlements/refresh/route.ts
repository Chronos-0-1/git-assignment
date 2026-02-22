import { requireUser } from "@/auth/user";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { refreshEntitlementsStateForUser } from "@/services/billingSelfHealing";

export const runtime = "nodejs";

function readPositiveIntEnv(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function resolveRefreshRateLimitPerHour() {
  return readPositiveIntEnv("BILLING_REFRESH_RATE_LIMIT_PER_HOUR", 20);
}

export const POST = withApiHandler(async (request) => {
  const { user } = await requireUser(request);

  const rate = await consumeRateLimit({
    scope: "billing.refresh.user",
    keyRaw: user.id,
    limit: resolveRefreshRateLimitPerHour(),
    windowSeconds: 60 * 60,
  });

  if (!rate.allowed) {
    throw new ApiError(
      API_ERROR_CODE.TOO_MANY_REQUESTS,
      "Too many refresh attempts. Please retry later.",
      429,
    );
  }

  const result = await refreshEntitlementsStateForUser(user.id);
  return dataResponse(result.state);
});
