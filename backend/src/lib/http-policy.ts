const DEFAULT_ALLOWED_HEADERS = [
  "authorization",
  "content-type",
  "x-request-id",
  "x-client-id",
  "x-cron-secret",
  "x-webhook-signature",
  "x-webhook-event-id",
  "x-webhook-event-type",
  "stripe-signature",
];

const DEFAULT_ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];

const DEFAULT_EXPOSE_HEADERS = [
  "x-request-id",
  "x-ratelimit-limit",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "retry-after",
];

function readBooleanEnv(name: string, fallback: boolean) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  return raw.toLowerCase() !== "false";
}

function isLocalDevOrigin(origin: string) {
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return false;
  }
}

function parseAllowedOrigins() {
  const preferred = process.env.ALLOWED_ORIGINS?.trim();
  const raw =
    preferred && preferred.length > 0
      ? preferred
      : process.env.CORS_ALLOWED_ORIGINS?.trim() ?? "";
  const configured = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => origin.replace(/\/+$/, ""))
    .filter((origin) => origin !== "*");

  const allowCapacitorOrigins = readBooleanEnv("CORS_ALLOW_CAPACITOR_ORIGINS", true);

  if (allowCapacitorOrigins) {
    configured.push("capacitor://localhost", "ionic://localhost");
  }

  return Array.from(new Set(configured));
}

function parseAllowedMethods() {
  const raw = process.env.CORS_ALLOWED_METHODS?.trim();
  if (!raw) return DEFAULT_ALLOWED_METHODS;
  const parsed = raw
    .split(",")
    .map((method) => method.trim().toUpperCase())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_METHODS;
}

function parseAllowedHeaders() {
  const raw = process.env.CORS_ALLOWED_HEADERS?.trim();
  if (!raw) return DEFAULT_ALLOWED_HEADERS;
  const parsed = raw
    .split(",")
    .map((header) => header.trim().toLowerCase())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_HEADERS;
}

function isOriginAllowed(origin: string, allowedOrigins: string[]) {
  if (allowedOrigins.length === 0) {
    return readBooleanEnv("CORS_ALLOW_LOCALHOST", true) && isLocalDevOrigin(origin);
  }

  if (allowedOrigins.includes(origin)) {
    return true;
  }

  if (readBooleanEnv("CORS_ALLOW_LOCALHOST", true) && isLocalDevOrigin(origin)) {
    return true;
  }

  return false;
}

function appendVary(response: Response, value: string) {
  const existing = response.headers.get("vary");
  if (!existing) {
    response.headers.set("vary", value);
    return;
  }

  const current = existing
    .split(",")
    .map((part) => part.trim().toLowerCase());

  if (!current.includes(value.toLowerCase())) {
    response.headers.set("vary", `${existing}, ${value}`);
  }
}

function setCorsHeaders(response: Response, request: Request) {
  const origin = request.headers.get("origin")?.trim();
  if (!origin) {
    return {
      originPresent: false,
      originAllowed: false,
    };
  }

  const normalizedOrigin = origin.replace(/\/+$/, "");
  const allowedOrigins = parseAllowedOrigins();
  const originAllowed = isOriginAllowed(normalizedOrigin, allowedOrigins);
  appendVary(response, "Origin");
  if (!originAllowed) {
    return {
      originPresent: true,
      originAllowed: false,
    };
  }

  response.headers.set("access-control-allow-origin", normalizedOrigin);
  response.headers.set("access-control-allow-methods", parseAllowedMethods().join(", "));
  response.headers.set("access-control-allow-headers", parseAllowedHeaders().join(", "));
  response.headers.set("access-control-expose-headers", DEFAULT_EXPOSE_HEADERS.join(", "));
  response.headers.set("access-control-max-age", "600");

  return {
    originPresent: true,
    originAllowed: true,
  };
}

function setSecurityHeaders(response: Response) {
  if (!response.headers.has("x-content-type-options")) {
    response.headers.set("x-content-type-options", "nosniff");
  }
  if (!response.headers.has("x-frame-options")) {
    response.headers.set("x-frame-options", "DENY");
  }
  if (!response.headers.has("referrer-policy")) {
    response.headers.set("referrer-policy", "no-referrer");
  }
  if (!response.headers.has("cross-origin-resource-policy")) {
    response.headers.set("cross-origin-resource-policy", "same-site");
  }
  if (!response.headers.has("permissions-policy")) {
    response.headers.set(
      "permissions-policy",
      "camera=(), microphone=(), geolocation=(), gyroscope=(), magnetometer=()",
    );
  }

  const appEnv = process.env.APP_ENV?.trim();
  if (appEnv === "staging" || appEnv === "production") {
    if (!response.headers.has("strict-transport-security")) {
      response.headers.set("strict-transport-security", "max-age=63072000; includeSubDomains; preload");
    }
  }
}

export function applyHttpPolicyHeaders(response: Response, request: Request) {
  setCorsHeaders(response, request);
  setSecurityHeaders(response);
}

export function createPreflightResponse(request: Request) {
  const response = new Response(null, { status: 204 });
  const corsResult = setCorsHeaders(response, request);
  setSecurityHeaders(response);

  if (corsResult.originPresent && !corsResult.originAllowed) {
    return new Response(null, {
      status: 403,
      headers: response.headers,
    });
  }

  return response;
}
