import * as Sentry from "@sentry/node";
import type { SeverityLevel } from "@sentry/node";
import { sanitizeForLog } from "@/lib/requestContext";

interface SentryContext {
  requestId?: string;
  route?: string;
  method?: string;
  userId?: string;
  role?: string;
  extra?: Record<string, unknown>;
}

const SENSITIVE_KEY_PATTERN =
  /(authorization|cookie|set-cookie|password|token|receipt|purchasetoken|signedpayload|privatekey|serviceaccount|secret|signature|api[-_]?key|jws|base64)/i;

let sentryInitialized = false;
let sentryEnabled = false;

function parseSampleRate(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return fallback;
  }
  return parsed;
}

function sanitizeUrl(value: string): string {
  try {
    const parsed = new URL(value);
    for (const [key] of parsed.searchParams.entries()) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        parsed.searchParams.set(key, "[redacted]");
      }
    }
    return parsed.toString();
  } catch {
    return value;
  }
}

function sanitizeUnknown(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated-depth]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return value.length > 1200 ? `${value.slice(0, 1200)}...[truncated]` : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((entry) => sanitizeUnknown(entry, depth + 1));
  }
  if (typeof value !== "object") return String(value);

  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value).slice(0, 200)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = "[redacted]";
      continue;
    }
    output[key] = sanitizeUnknown(nested, depth + 1);
  }

  return output;
}

function sanitizeSentryEvent(event: unknown) {
  const safe = sanitizeUnknown(event) as Record<string, unknown>;
  const request = safe.request;
  if (request && typeof request === "object" && !Array.isArray(request)) {
    const requestObject = request as Record<string, unknown>;
    if (typeof requestObject.url === "string") {
      requestObject.url = sanitizeUrl(requestObject.url);
    }
    const headers = requestObject.headers;
    if (headers && typeof headers === "object" && !Array.isArray(headers)) {
      const headersObject = headers as Record<string, unknown>;
      for (const key of Object.keys(headersObject)) {
        if (SENSITIVE_KEY_PATTERN.test(key)) {
          headersObject[key] = "[redacted]";
        }
      }
    }
  }
  return safe as unknown;
}

function resolveSentryEnabled() {
  const configured = process.env.SENTRY_ENABLED?.trim() ?? "1";
  const dsn = process.env.SENTRY_DSN?.trim();
  return configured === "1" && Boolean(dsn);
}

function resolveEnvironment() {
  return (
    process.env.SENTRY_ENV?.trim() ||
    process.env.SENTRY_ENVIRONMENT?.trim() ||
    process.env.APP_ENV ||
    process.env.NODE_ENV
  );
}

function resolveRelease() {
  const explicit = process.env.SENTRY_RELEASE?.trim();
  if (explicit) {
    return explicit;
  }

  const appVersion = process.env.APP_VERSION?.trim() || "0.0.0";
  const gitSha = (process.env.APP_GIT_SHA?.trim() || process.env.GITHUB_SHA?.trim() || "dev").slice(0, 12);
  return `${appVersion}-${gitSha}`;
}

export function ensureSentryInit() {
  if (sentryInitialized) return;

  sentryEnabled = resolveSentryEnabled();
  sentryInitialized = true;
  if (!sentryEnabled) return;

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: resolveEnvironment(),
    release: resolveRelease(),
    tracesSampleRate: parseSampleRate(process.env.SENTRY_TRACES_SAMPLE_RATE, 0.05),
    sendDefaultPii: false,
    beforeSend(event) {
      return sanitizeSentryEvent(event) as typeof event;
    },
  });
}

function withScopedContext(context?: SentryContext) {
  const sanitizedContext = sanitizeForLog(context ?? {}) as SentryContext;
  return sanitizedContext;
}

export function captureException(error: unknown, context?: SentryContext) {
  ensureSentryInit();
  if (!sentryEnabled) return;

  const safeContext = withScopedContext(context);
  Sentry.withScope((scope) => {
    if (safeContext.requestId) scope.setTag("request_id", safeContext.requestId);
    if (safeContext.route) scope.setTag("route", safeContext.route);
    if (safeContext.method) scope.setTag("method", safeContext.method);
    if (safeContext.role) scope.setTag("role", safeContext.role);
    if (safeContext.userId) scope.setUser({ id: safeContext.userId });

    const extra: Record<string, unknown> = {
      ...safeContext.extra,
    };
    scope.setExtras(extra);

    if (error instanceof Error) {
      Sentry.captureException(error);
      return;
    }

    Sentry.captureException(new Error("Non-Error exception captured"), {
      extra: {
        original: sanitizeUnknown(error),
      },
    });
  });
}

export function captureMessage(
  message: string,
  level: SeverityLevel = "error",
  context?: SentryContext,
) {
  ensureSentryInit();
  if (!sentryEnabled) return;

  const safeContext = withScopedContext(context);
  Sentry.withScope((scope) => {
    if (safeContext.requestId) scope.setTag("request_id", safeContext.requestId);
    if (safeContext.route) scope.setTag("route", safeContext.route);
    if (safeContext.method) scope.setTag("method", safeContext.method);
    if (safeContext.role) scope.setTag("role", safeContext.role);
    if (safeContext.userId) scope.setUser({ id: safeContext.userId });
    if (safeContext.extra) {
      scope.setExtras(safeContext.extra);
    }
    Sentry.captureMessage(message, level);
  });
}
