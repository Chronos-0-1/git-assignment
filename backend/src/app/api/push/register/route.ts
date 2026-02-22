import { z } from "zod";
import { getAuthContext } from "@/auth";
import { dataResponse } from "@/lib/api-response";
import { hmacSha256 } from "@/lib/hmac";
import { getClientIp } from "@/lib/ip";
import { withRoute } from "@/lib/routeWrapper";
import {
  buildRateLimitedResponse,
  consumeFixedWindowRateLimit,
} from "@/security/rateLimit";
import { validateBody } from "@/lib/validate";
import { upsertPushDevice } from "@/repositories/pushDevices";

export const runtime = "nodejs";

const registerPushBodySchema = z
  .object({
    provider: z.enum(["fcm", "apns"]),
    platform: z.enum(["android", "ios"]),
    token: z.string().trim().min(1).max(4096),
    appVersion: z.string().trim().min(1).max(40).optional(),
    locale: z.string().trim().min(1).max(24).optional(),
  })
  .strict();

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export const POST = withRoute(async (request) => {
  const body = await validateBody(request, registerPushBodySchema);

  const ip = getClientIp(request) ?? "unknown";
  const tokenFingerprint = hmacSha256(body.token).slice(0, 24);
  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: "push_register",
    identifier: `${ip}:${tokenFingerprint}`,
    limit: readPositiveInt(process.env.RATE_LIMIT_PUSH_REGISTER_PER_MINUTE, 30),
    windowSeconds: 60,
  });

  if (!rateLimit.allowed) {
    return buildRateLimitedResponse(rateLimit, "Too many push registration attempts.");
  }

  const auth = await getAuthContext(request);
  const userId =
    auth.isAuthenticated && auth.authType === "session" && auth.user ? auth.user.id : null;

  await upsertPushDevice({
    provider: body.provider,
    platform: body.platform,
    token: body.token,
    userId,
    appVersion: body.appVersion,
    locale: body.locale,
  });

  return dataResponse({ ok: true });
});
