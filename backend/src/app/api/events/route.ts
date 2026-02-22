import { z } from "zod";
import { getAuthContext } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getClientIp } from "@/lib/ip";
import { consumeFixedWindowRateLimit, buildRateLimitedResponse } from "@/security/rateLimit";
import { validateBody } from "@/lib/validate";
import {
  createAnalyticsEvent,
  getUserAnalyticsPreference,
} from "@/repositories/analytics";

export const runtime = "nodejs";

const MAX_PROPS_BYTES = 8 * 1024;
const DEFAULT_RATE_LIMIT_EVENTS_PER_MINUTE = 120;
const BLOCKED_PROP_KEY_PATTERN =
  /(email|password|authorization|cookie|token|receipt|base64|secret|signature|idtoken|refreshtoken|accesstoken)/i;

const eventBodySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    anonymousId: z.string().trim().min(1).max(120).optional(),
    sessionId: z.string().trim().min(1).max(120).optional(),
    platform: z.enum(["web", "ios", "android"]).optional(),
    appVersion: z.string().trim().min(1).max(40).optional(),
    route: z.string().trim().min(1).max(200).optional(),
    referrer: z.string().trim().min(1).max(200).optional(),
    props: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeEventPropValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated-depth]";

  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length <= 400 ? trimmed : `${trimmed.slice(0, 400)}...[truncated]`;
  }

  if (typeof value === "number" || typeof value === "boolean") return value;

  if (Array.isArray(value)) {
    return value.slice(0, 50).map((entry) => sanitizeEventPropValue(entry, depth + 1));
  }

  if (!isPlainObject(value)) {
    return String(value);
  }

  const next: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value).slice(0, 100)) {
    if (BLOCKED_PROP_KEY_PATTERN.test(key)) continue;
    next[key] = sanitizeEventPropValue(nested, depth + 1);
  }
  return next;
}

function sanitizeEventProps(props: Record<string, unknown> | undefined) {
  if (!props) return undefined;

  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props).slice(0, 100)) {
    if (BLOCKED_PROP_KEY_PATTERN.test(key)) continue;
    next[key] = sanitizeEventPropValue(value, 0);
  }
  return next;
}

function assertPropsSize(props: Record<string, unknown> | undefined) {
  if (!props) return;
  const serialized = JSON.stringify(props);
  if (Buffer.byteLength(serialized, "utf8") > MAX_PROPS_BYTES) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Invalid body. props must be <= ${MAX_PROPS_BYTES} bytes when serialized.`,
    );
  }
}

function extractArticleSlug(props: Record<string, unknown> | undefined) {
  const raw = props?.slug;
  if (typeof raw !== "string") return undefined;
  const normalized = raw.trim();
  if (!normalized) return undefined;
  return normalized.slice(0, 120);
}

function readRequestId(request: Request) {
  const requestId = request.headers.get("x-request-id")?.trim();
  if (!requestId) return null;
  return requestId.slice(0, 64);
}

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

export const POST = withApiHandler(async (request) => {
  const rateLimitPerMinute = readPositiveInt(
    process.env.RATE_LIMIT_EVENTS_PER_MINUTE,
    DEFAULT_RATE_LIMIT_EVENTS_PER_MINUTE,
  );
  const rateLimit = await consumeFixedWindowRateLimit({
    namespace: "events",
    identifier: getClientIp(request) ?? "unknown",
    limit: rateLimitPerMinute,
    windowSeconds: 60,
  });
  if (!rateLimit.allowed) {
    return buildRateLimitedResponse(rateLimit, "Too many analytics events. Please retry later.");
  }

  const body = await validateBody(request, eventBodySchema);
  const auth = await getAuthContext(request);
  const userId =
    auth.isAuthenticated && auth.authType === "session" && auth.user ? auth.user.id : null;

  if (userId) {
    const preference = await getUserAnalyticsPreference(userId);
    if (preference.analyticsOptOut) {
      return dataResponse({ ok: true, skipped: true });
    }
  }

  const safeProps = sanitizeEventProps(body.props);
  assertPropsSize(safeProps);

  await createAnalyticsEvent({
    name: body.name,
    userId,
    anonymousId: body.anonymousId,
    sessionId: body.sessionId,
    platform: body.platform,
    appVersion: body.appVersion,
    route: body.route,
    referrer: body.referrer,
    articleSlug: extractArticleSlug(safeProps),
    props: safeProps,
    requestId: readRequestId(request),
  });

  return dataResponse({ ok: true });
});
