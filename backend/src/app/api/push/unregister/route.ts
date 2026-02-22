import { z } from "zod";
import { dataResponse } from "@/lib/api-response";
import { hmacSha256 } from "@/lib/hmac";
import { getClientIp } from "@/lib/ip";
import { withRoute } from "@/lib/routeWrapper";
import {
  buildRateLimitedResponse,
  consumeFixedWindowRateLimit,
} from "@/security/rateLimit";
import { validateBody } from "@/lib/validate";
import { revokePushDevice } from "@/repositories/pushDevices";

export const runtime = "nodejs";

const unregisterPushBodySchema = z
  .object({
    provider: z.enum(["fcm", "apns"]),
    token: z.string().trim().min(1).max(4096),
  })
  .strict();

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export const POST = withRoute(async (request) => {
  const body = await validateBody(request, unregisterPushBodySchema);

  const ip = getClientIp(request) ?? "unknown";
  const tokenFingerprint = hmacSha256(body.token).slice(0, 24);
  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: "push_unregister",
    identifier: `${ip}:${tokenFingerprint}`,
    limit: readPositiveInt(process.env.RATE_LIMIT_PUSH_UNREGISTER_PER_MINUTE, 30),
    windowSeconds: 60,
  });

  if (!rateLimit.allowed) {
    return buildRateLimitedResponse(rateLimit, "Too many push unregister attempts.");
  }

  await revokePushDevice({
    provider: body.provider,
    token: body.token,
  });

  return dataResponse({ ok: true });
});
