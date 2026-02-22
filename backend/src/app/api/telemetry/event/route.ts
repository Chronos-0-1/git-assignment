import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getKillSwitches } from "@/lib/appConfig";
import { getClientIp } from "@/lib/ip";
import { validateBody } from "@/lib/validate";
import {
  createAnalyticsEvent,
  getUserAnalyticsPreference,
} from "@/repositories/analytics";
import { consumeFixedWindowRateLimit } from "@/security/rateLimit";
import { resolveAnalyticsSubject } from "@/security/analyticsSubject";
import { isAllowedAnalyticsEventName } from "@/telemetry/analyticsAllowlist";
import {
  extractArticleSlugFromTelemetryProps,
  sanitizeTelemetryContext,
  sanitizeTelemetryEventName,
  sanitizeTelemetryProps,
  sanitizeTelemetryRoute,
  sanitizeTelemetryUserAgent,
} from "@/telemetry/sanitize";

export const runtime = "nodejs";

const DEFAULT_EVENT_RATE_LIMIT_PER_10M = 300;
const DEFAULT_EVENT_RATE_LIMIT_WINDOW_SECONDS = 10 * 60;

const telemetryEventBodySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    properties: z.record(z.string(), z.unknown()).optional(),
    context: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function readRequestId(request: Request) {
  const requestId = request.headers.get("x-request-id")?.trim();
  if (!requestId) return null;
  return requestId.slice(0, 64);
}

function buildRateLimitIdentifier(input: {
  request: Request;
  subjectType: "user" | "client" | "unknown";
  subjectIdHash: string | null;
  eventName: string;
}) {
  if (input.subjectIdHash) {
    return `${input.subjectType}:${input.subjectIdHash.slice(0, 32)}:${input.eventName}`;
  }

  return `ip:${getClientIp(input.request) ?? "unknown"}:${input.eventName}`;
}

export const POST = withApiHandler(async (request) => {
  const switches = await getKillSwitches();
  if (switches.analytics) {
    return dataResponse({ ok: true });
  }

  const body = await validateBody(request, telemetryEventBodySchema);
  const eventName = sanitizeTelemetryEventName(body.name);
  if (!eventName) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. name is required.");
  }

  if (!isAllowedAnalyticsEventName(eventName)) {
    return dataResponse({ ok: true });
  }

  const subject = await resolveAnalyticsSubject(request);
  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: "analytics_event",
    identifier: buildRateLimitIdentifier({
      request,
      subjectType: subject.subjectType,
      subjectIdHash: subject.subjectIdHash,
      eventName,
    }),
    limit: readPositiveInt(
      process.env.RATE_LIMIT_ANALYTICS_EVENT_PER_10M,
      DEFAULT_EVENT_RATE_LIMIT_PER_10M,
    ),
    windowSeconds: readPositiveInt(
      process.env.RATE_LIMIT_ANALYTICS_EVENT_WINDOW_SEC,
      DEFAULT_EVENT_RATE_LIMIT_WINDOW_SECONDS,
    ),
  });
  if (!rateLimit.allowed) {
    return dataResponse({ ok: true });
  }

  if (subject.subjectType === "user" && subject.userId) {
    const preference = await getUserAnalyticsPreference(subject.userId);
    if (preference.analyticsOptOut) {
      return dataResponse({ ok: true });
    }
  }

  const properties = sanitizeTelemetryProps(eventName, body.properties);
  const context = sanitizeTelemetryContext(body.context);
  const route = sanitizeTelemetryRoute(properties?.path);
  const articleSlug = extractArticleSlugFromTelemetryProps(properties);

  await createAnalyticsEvent({
    name: eventName,
    subjectType: subject.subjectType,
    subjectIdHash: subject.subjectIdHash,
    userId: subject.userId,
    anonymousId: subject.subjectType === "client" ? subject.subjectIdHash ?? undefined : undefined,
    sessionId: undefined,
    platform: context?.platform as "web" | "ios" | "android" | undefined,
    appVersion: typeof context?.appVersion === "string" ? context.appVersion : undefined,
    route: route ?? undefined,
    articleSlug: articleSlug ?? undefined,
    properties,
    context,
    requestId: readRequestId(request),
    userAgent: sanitizeTelemetryUserAgent(request.headers.get("user-agent")),
  });

  return dataResponse({ ok: true });
});

