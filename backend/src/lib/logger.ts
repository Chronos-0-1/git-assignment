import { getRequestContext, sanitizeForLog } from "@/lib/requestContext";
import { redactAny } from "@/lib/redact";

type LogLevel = "info" | "warn" | "error";
type JsonLike = Record<string, unknown>;

export function buildRequestLogContext(request: Request) {
  return getRequestContext(request);
}

export function logStructured(level: LogLevel, event: string, fields: JsonLike = {}) {
  const redactedFields = redactAny(fields) as JsonLike;
  const sanitizedFields = sanitizeForLog(redactedFields) as JsonLike;
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitizedFields,
  };

  if (level === "error") {
    console.error(JSON.stringify(payload));
    return;
  }

  if (level === "warn") {
    console.warn(JSON.stringify(payload));
    return;
  }

  console.log(JSON.stringify(payload));
}

export function logInfo(event: string, meta: JsonLike = {}) {
  logStructured("info", event, meta);
}

export function logWarn(event: string, meta: JsonLike = {}) {
  logStructured("warn", event, meta);
}

export function logError(event: string, meta: JsonLike = {}) {
  logStructured("error", event, meta);
}
