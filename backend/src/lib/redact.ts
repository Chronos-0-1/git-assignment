const SENSITIVE_KEY_PATTERN =
  /(authorization|cookie|set-cookie|x-api-key|api[-_]?key|signature|token|secret|password|privatekey|serviceaccount|receipt|purchase|base64|jws)/i;

const SENSITIVE_VALUE_PATTERN = /^Bearer\s+/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function redactString(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (SENSITIVE_VALUE_PATTERN.test(trimmed)) {
    return "[redacted]";
  }

  if (trimmed.length > 80) {
    return "[redacted]";
  }

  return trimmed;
}

function redactUnknown(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated-depth]";
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    return redactString(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.slice(0, 100).map((entry) => redactUnknown(entry, depth + 1));
  }

  if (!isPlainObject(value)) {
    return String(value);
  }

  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value).slice(0, 200)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      output[key] = "[redacted]";
      continue;
    }
    output[key] = redactUnknown(nested, depth + 1);
  }

  return output;
}

export function redactAny<T>(value: T): T {
  return redactUnknown(value) as T;
}
