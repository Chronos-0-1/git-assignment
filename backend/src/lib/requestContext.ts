import { createHash, randomUUID } from "node:crypto";

export const REQUEST_ID_HEADER = "x-request-id";

type JsonRecord = Record<string, unknown>;

const SENSITIVE_KEY_PATTERN =
  /(authorization|cookie|set-cookie|password|token|receipt|purchasetoken|signedpayload|privatekey|serviceaccount|secret|signature|api[-_]?key)/i;

function isPlainObject(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trimString(value: string, maxLength = 512) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength)}...[truncated]`;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return "[truncated-depth]";
  }

  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return trimString(value, 1200);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 120).map((entry) => sanitizeValue(entry, depth + 1));
  }

  if (!isPlainObject(value)) {
    return String(value);
  }

  const output: JsonRecord = {};
  const entries = Object.entries(value).slice(0, 200);
  for (const [key, nestedValue] of entries) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = "[redacted]";
      continue;
    }
    output[key] = sanitizeValue(nestedValue, depth + 1);
  }

  return output;
}

export function sanitizeForLog<T>(value: T): T {
  return sanitizeValue(value) as T;
}

export function getRequestId(request: Request) {
  const incoming = request.headers.get(REQUEST_ID_HEADER);
  if (incoming) {
    const normalized = trimString(incoming, 64);
    if (normalized) return normalized;
  }
  return randomUUID();
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.trim();
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

export function getUserAgent(request: Request) {
  return trimString(request.headers.get("user-agent") ?? "unknown", 500) || "unknown";
}

export function getRequestPath(request: Request) {
  try {
    return new URL(request.url).pathname;
  } catch {
    return "/";
  }
}

export function getRequestContext(request: Request, requestId?: string) {
  return {
    requestId: requestId ?? getRequestId(request),
    clientIp: getClientIp(request),
    userAgent: getUserAgent(request),
    method: request.method,
    path: getRequestPath(request),
  };
}

export function createStableHash(value: string, length = 16) {
  return createHash("sha256").update(value).digest("hex").slice(0, length);
}
