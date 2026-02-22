import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { clearReadingStateBySubject } from "@/repositories/personalization";
import { consumeFixedWindowRateLimit } from "@/security/rateLimit";
import { resolvePersonalizationSubject } from "@/security/subject";

export const runtime = "nodejs";

const DEFAULT_CLEAR_RATE_LIMIT = 10;
const DEFAULT_CLEAR_RATE_WINDOW_SECONDS = 24 * 60 * 60;

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function buildRateLimitIdentifier(request: Request, subjectId: string | null) {
  if (subjectId) {
    return `subject:${subjectId.slice(0, 24)}`;
  }
  return `ip:${getClientIp(request) ?? "unknown"}`;
}

export const POST = withApiHandler(async (request) => {
  const subject = await resolvePersonalizationSubject(request);
  const subjectId = subject?.subjectId ?? null;

  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: "reading.clear",
    identifier: buildRateLimitIdentifier(request, subjectId),
    limit: readPositiveInt(
      process.env.RATE_LIMIT_READING_CLEAR_PER_DAY,
      DEFAULT_CLEAR_RATE_LIMIT,
    ),
    windowSeconds: readPositiveInt(
      process.env.RATE_LIMIT_READING_CLEAR_WINDOW_SEC,
      DEFAULT_CLEAR_RATE_WINDOW_SECONDS,
    ),
  });

  if (!rateLimit.allowed) {
    return dataResponse({ ok: true });
  }

  if (!subject) {
    return dataResponse({ ok: true });
  }

  await clearReadingStateBySubject(subject);
  return dataResponse({ ok: true });
});
