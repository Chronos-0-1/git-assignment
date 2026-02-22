const SENSITIVE_KEY_PATTERNS = [
  "token",
  "secret",
  "password",
  "signature",
  "authorization",
  "api_key",
  "apikey",
  "access_key",
  "refresh_token",
];

const MAX_DEPTH = 6;
const MAX_OBJECT_KEYS = 120;
const MAX_ARRAY_ITEMS = 120;
const MAX_STRING_LENGTH = 4000;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function isSensitiveKey(key: string) {
  const lower = key.toLowerCase();
  return SENSITIVE_KEY_PATTERNS.some((pattern) => lower.includes(pattern));
}

function truncateString(value: string) {
  if (value.length <= MAX_STRING_LENGTH) {
    return value;
  }
  return `${value.slice(0, MAX_STRING_LENGTH)}...[truncated]`;
}

function sanitizeInternal(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) {
    return "[truncated-depth]";
  }

  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return truncateString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_ITEMS).map((item) => sanitizeInternal(item, depth + 1));
  }

  if (isPlainObject(value)) {
    const entries = Object.entries(value).slice(0, MAX_OBJECT_KEYS);
    const sanitized: Record<string, unknown> = {};

    for (const [key, nestedValue] of entries) {
      if (isSensitiveKey(key)) {
        sanitized[key] = "[redacted]";
        continue;
      }
      sanitized[key] = sanitizeInternal(nestedValue, depth + 1);
    }

    return sanitized;
  }

  return String(value);
}

export function sanitizeWebhookPayload(payload: unknown) {
  return sanitizeInternal(payload, 0);
}
