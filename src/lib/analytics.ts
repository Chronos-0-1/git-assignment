import {
  getMyPreferences,
  trackAnalyticsEvent,
  updateMyPreferences,
} from "./api";

const OPT_OUT_KEY = "arte.analytics.optOut";
const MAX_PROPS_BYTES = 8 * 1024;
const BLOCKED_PROP_KEY_PATTERN =
  /(email|password|authorization|cookie|token|receipt|base64|secret|signature|idtoken|refreshtoken|accesstoken)/i;

let optOutCache: boolean | null = null;

const textEncoder = new TextEncoder();

function hasWindow() {
  return typeof window !== "undefined";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAnalyticsEnabled() {
  const explicit = import.meta.env.VITE_ANALYTICS_ENABLED?.trim();
  if (explicit === "1") return true;
  if (explicit === "0") return false;
  return !import.meta.env.DEV;
}

function sanitizePropValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated-depth]";
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length <= 200 ? trimmed : `${trimmed.slice(0, 200)}...[truncated]`;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((entry) => sanitizePropValue(entry, depth + 1));
  }

  if (!isPlainObject(value)) {
    return String(value);
  }

  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value).slice(0, 60)) {
    if (BLOCKED_PROP_KEY_PATTERN.test(key)) continue;
    output[key] = sanitizePropValue(nested, depth + 1);
  }
  return output;
}

function sanitizeProps(props: Record<string, unknown> | undefined) {
  if (!props) return undefined;

  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props).slice(0, 60)) {
    if (BLOCKED_PROP_KEY_PATTERN.test(key)) continue;
    output[key] = sanitizePropValue(value);
  }
  return output;
}

async function readStoredValue(key: string) {
  if (!hasWindow()) return null;

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function writeStoredValue(key: string, value: string) {
  if (!hasWindow()) return;

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage failures
  }
}

function resolvePlatform(): "web" | "ios" | "android" {
  const platform = (import.meta.env.VITE_PLATFORM?.trim() || "").toLowerCase();
  if (platform === "ios" || platform === "android") return platform;

  const ua = hasWindow() ? navigator.userAgent.toLowerCase() : "";
  if (ua.includes("iphone") || ua.includes("ipad")) return "ios";
  if (ua.includes("android")) return "android";
  return "web";
}

function resolveLocale() {
  if (!hasWindow()) return undefined;
  const value = navigator.language?.trim();
  return value || undefined;
}

function resolveTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function resolveContext() {
  return {
    platform: resolvePlatform(),
    appVersion:
      import.meta.env.VITE_APP_VERSION?.trim() ||
      import.meta.env.VITE_SENTRY_RELEASE?.trim() ||
      "dev",
    locale: resolveLocale(),
    timezone: resolveTimezone(),
  };
}

export async function getAnalyticsOptOut() {
  if (optOutCache !== null) {
    return optOutCache;
  }

  const stored = (await readStoredValue(OPT_OUT_KEY))?.trim();
  if (!stored) {
    optOutCache = false;
    return false;
  }

  optOutCache = stored === "1";
  return optOutCache;
}

export async function setAnalyticsOptOut(value: boolean, options?: { syncServer?: boolean }) {
  optOutCache = value;
  await writeStoredValue(OPT_OUT_KEY, value ? "1" : "0");

  if (options?.syncServer) {
    await updateMyPreferences({ analyticsOptOut: value });
  }
}

export async function syncAnalyticsOptOutFromServer() {
  try {
    const preference = await getMyPreferences();
    await setAnalyticsOptOut(preference.analyticsOptOut);
    return preference.analyticsOptOut;
  } catch {
    return null;
  }
}

export async function trackEvent(name: string, props?: Record<string, unknown>) {
  if (!isAnalyticsEnabled()) return;

  const optedOut = await getAnalyticsOptOut();
  if (optedOut) return;

  try {
    const sanitizedProps = sanitizeProps(props);
    if (sanitizedProps) {
      const serialized = JSON.stringify(sanitizedProps);
      if (textEncoder.encode(serialized).length > MAX_PROPS_BYTES) {
        return;
      }
    }

    await trackAnalyticsEvent({
      name,
      properties: sanitizedProps,
      context: resolveContext(),
    });
  } catch {
    // Analytics failure must not affect UI flow.
    if (import.meta.env.DEV) {
      console.debug("[analytics:fallback]", name);
    }
  }
}

