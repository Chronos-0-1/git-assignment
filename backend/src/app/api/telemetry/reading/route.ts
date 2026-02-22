import { z } from "zod";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getKillSwitches } from "@/lib/appConfig";
import { getClientIp } from "@/lib/ip";
import {
  getPersonalizationPreference,
  recordReadingTelemetry,
} from "@/repositories/personalization";
import { consumeFixedWindowRateLimit } from "@/security/rateLimit";
import { resolvePersonalizationSubject } from "@/security/subject";

export const runtime = "nodejs";

const DEFAULT_TELEMETRY_LIMIT = 60;
const DEFAULT_TELEMETRY_PROGRESS_LIMIT = 180;
const DEFAULT_TELEMETRY_WINDOW_SECONDS = 10 * 60;
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

const readingBodySchema = z
  .object({
    slug: z.string().trim().min(1).max(80),
    event: z.enum(["open", "progress", "complete"]),
    progress: z.number().min(0).max(1).optional(),
    durationMs: z.number().int().min(0).max(600_000).optional(),
  })
  .strict();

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
  const switches = await getKillSwitches();
  if (switches.personalization) {
    return dataResponse({ ok: true });
  }

  const subject = await resolvePersonalizationSubject(request);

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return dataResponse({ ok: true });
  }

  const parsedBody = readingBodySchema.safeParse(json);
  if (!parsedBody.success) {
    return dataResponse({ ok: true });
  }

  const normalizedSlug = parsedBody.data.slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalizedSlug)) {
    return dataResponse({ ok: true });
  }
  if (parsedBody.data.event === "progress" && typeof parsedBody.data.progress !== "number") {
    return dataResponse({ ok: true });
  }

  const subjectId = subject?.subjectId ?? null;
  const isProgressEvent = parsedBody.data.event === "progress";
  const limit = readPositiveInt(
    isProgressEvent
      ? process.env.RATE_LIMIT_TELEMETRY_READING_PROGRESS_PER_10M
      : process.env.RATE_LIMIT_TELEMETRY_READING_PER_10M,
    isProgressEvent ? DEFAULT_TELEMETRY_PROGRESS_LIMIT : DEFAULT_TELEMETRY_LIMIT,
  );
  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: isProgressEvent ? "telemetry.reading.progress" : "telemetry.reading",
    identifier: buildRateLimitIdentifier(request, subjectId),
    limit,
    windowSeconds: readPositiveInt(
      process.env.RATE_LIMIT_TELEMETRY_READING_WINDOW_SEC,
      DEFAULT_TELEMETRY_WINDOW_SECONDS,
    ),
  });

  if (!rateLimit.allowed) {
    return dataResponse({ ok: true });
  }

  if (!subject) {
    return dataResponse({ ok: true });
  }

  const preference = await getPersonalizationPreference(subject);
  if (preference.optOut) {
    return dataResponse({ ok: true });
  }

  await recordReadingTelemetry({
    subject,
    slug: normalizedSlug,
    event: parsedBody.data.event,
    progress: parsedBody.data.progress,
    durationMs: parsedBody.data.durationMs,
  });

  return dataResponse({ ok: true });
});
