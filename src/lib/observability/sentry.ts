import { Capacitor } from "@capacitor/core";
import { init as initSentryCapacitor } from "@sentry/capacitor";
import * as Sentry from "@sentry/react";

const SENSITIVE_PATTERNS = [
  /authorization/i,
  /cookie/i,
  /token/i,
  /refresh[-_]?token/i,
  /id[-_]?token/i,
  /receipt/i,
  /api[-_]?key/i,
  /secret/i,
  /password/i,
  /signedpayload/i,
  /base64/i,
];
const MASK = "[Filtered]";
let sentryInitialized = false;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSensitiveKey = (key: string) => SENSITIVE_PATTERNS.some((pattern) => pattern.test(key));

const scrubValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item));
  }

  if (!isObject(value)) {
    return value;
  }

  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    output[key] = isSensitiveKey(key) ? MASK : scrubValue(item);
  }
  return output;
};

const scrubUrl = (value: string): string => {
  try {
    const parsed = new URL(value);
    for (const [key] of parsed.searchParams) {
      if (isSensitiveKey(key)) {
        parsed.searchParams.set(key, MASK);
      }
    }
    return parsed.toString();
  } catch {
    return value;
  }
};

const parseSampleRate = (raw: string | undefined, fallback: number): number => {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  if (parsed < 0 || parsed > 1) return fallback;
  return parsed;
};

const resolveRelease = (): string | undefined => {
  const explicit = (import.meta.env.VITE_SENTRY_RELEASE as string | undefined)?.trim();
  if (explicit) {
    return explicit;
  }

  const appVersion = (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || "0.0.0";
  const gitSha = (import.meta.env.VITE_GIT_SHA as string | undefined)?.trim() || "dev";
  const normalizedSha = gitSha.slice(0, 12);
  return `${appVersion}-${normalizedSha}`;
};

const beforeSend: NonNullable<Parameters<typeof Sentry.init>[0]>["beforeSend"] = (event) => {
  if (event.request?.url) {
    event.request.url = scrubUrl(event.request.url);
  }

  if (event.request?.headers) {
    event.request.headers = scrubValue(event.request.headers) as Record<string, string>;
  }

  if (event.request?.data) {
    event.request.data = scrubValue(event.request.data) as unknown;
  }

  if (event.user) {
    event.user = scrubValue(event.user) as NonNullable<typeof event.user>;
  }

  if (event.contexts) {
    event.contexts = scrubValue(event.contexts) as NonNullable<typeof event.contexts>;
  }

  if (event.extra) {
    event.extra = scrubValue(event.extra) as NonNullable<typeof event.extra>;
  }

  if (event.tags) {
    event.tags = scrubValue(event.tags) as NonNullable<typeof event.tags>;
  }

  if (Array.isArray(event.breadcrumbs)) {
    event.breadcrumbs = event.breadcrumbs.map((breadcrumb) => {
      if (!breadcrumb) return breadcrumb;
      const next = { ...breadcrumb };
      if (next.data) {
        next.data = scrubValue(next.data) as Record<string, unknown>;
        const rawUrl = typeof next.data.url === "string" ? next.data.url : null;
        if (rawUrl) {
          next.data.url = scrubUrl(rawUrl);
        }
      }
      return next;
    });
  }

  return event;
};

export const initSentry = (): boolean => {
  if (sentryInitialized) {
    return true;
  }

  const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();
  const enabledFlag = (import.meta.env.VITE_SENTRY_ENABLED as string | undefined)?.trim();
  const enabledByFlag = enabledFlag ? enabledFlag === "1" : Boolean(dsn);
  const enabled = enabledByFlag && Boolean(dsn);

  if (!enabled || !dsn) {
    return false;
  }

  const environment =
    (import.meta.env.VITE_SENTRY_ENV as string | undefined)?.trim() ||
    (import.meta.env.VITE_SENTRY_ENVIRONMENT as string | undefined)?.trim() ||
    (import.meta.env.MODE as string | undefined) ||
    "development";
  const release = resolveRelease();
  const tracesSampleRate = parseSampleRate(
    (import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE as string | undefined)?.trim(),
    0.05,
  );
  const replaysSessionSampleRate = parseSampleRate(
    (import.meta.env.VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE as string | undefined)?.trim(),
    0,
  );
  const replaysOnErrorSampleRate = parseSampleRate(
    (import.meta.env.VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE as string | undefined)?.trim(),
    0,
  );

  const sentryOptions: Parameters<typeof Sentry.init>[0] = {
    dsn,
    enabled: true,
    environment,
    release: release || undefined,
    sendDefaultPii: false,
    tracesSampleRate,
    replaysSessionSampleRate,
    replaysOnErrorSampleRate,
    beforeSend,
  };

  if (Capacitor.isNativePlatform()) {
    try {
      initSentryCapacitor(sentryOptions, Sentry.init);
      sentryInitialized = true;
      return true;
    } catch {
      // Fallback: if native bridge fails, keep web SDK enabled.
    }
  }

  Sentry.init(sentryOptions);
  sentryInitialized = true;
  return true;
};
