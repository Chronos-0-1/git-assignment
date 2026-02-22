import { ApiError, API_ERROR_CODE } from "@/lib/api-error";
import {
  ALLOWED_CONTEXT_KEYS,
  getAllowedAnalyticsPropKeys,
} from "@/telemetry/analyticsAllowlist";

const MAX_EVENT_NAME_LENGTH = 80;
const MAX_STRING_LENGTH = 200;
const MAX_USER_AGENT_LENGTH = 200;
const MAX_ROUTE_LENGTH = 200;
const MAX_PAYLOAD_BYTES = 8 * 1024;
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;
const SENSITIVE_KEY_PATTERN =
  /(authorization|cookie|token|receipt|secret|signature|password|email|phone|base64)/i;

const textEncoder = new TextEncoder();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeString(value: unknown, maxLength = MAX_STRING_LENGTH) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized) return null;
  return normalized.slice(0, maxLength);
}

function sanitizeBoolean(value: unknown) {
  return typeof value === "boolean" ? value : null;
}

function sanitizeNumber(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(value * 1000) / 1000;
}

function sanitizeScalar(value: unknown) {
  const normalizedString = sanitizeString(value);
  if (normalizedString !== null) return normalizedString;

  const normalizedBoolean = sanitizeBoolean(value);
  if (normalizedBoolean !== null) return normalizedBoolean;

  const normalizedNumber = sanitizeNumber(value);
  if (normalizedNumber !== null) return normalizedNumber;

  return null;
}

function assertPayloadSizeOrThrow(payload: unknown) {
  if (!payload) return;
  const serialized = JSON.stringify(payload);
  const size = textEncoder.encode(serialized).length;
  if (size > MAX_PAYLOAD_BYTES) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Invalid body. telemetry payload must be <= ${MAX_PAYLOAD_BYTES} bytes.`,
    );
  }
}

export function sanitizeTelemetryEventName(name: string) {
  return name.trim().toLowerCase().slice(0, MAX_EVENT_NAME_LENGTH);
}

export function sanitizeTelemetryProps(name: string, input: unknown) {
  if (!isPlainObject(input)) return null;

  const allowedKeys = getAllowedAnalyticsPropKeys(name);
  if (allowedKeys.length === 0) return null;

  const sanitized: Record<string, string | number | boolean> = {};
  for (const key of allowedKeys) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    const value = sanitizeScalar(input[key]);
    if (value === null) continue;
    sanitized[key] = value;
  }

  assertPayloadSizeOrThrow(sanitized);
  return Object.keys(sanitized).length > 0 ? sanitized : null;
}

export function sanitizeTelemetryContext(input: unknown) {
  if (!isPlainObject(input)) return null;

  const sanitized: Record<string, string | number | boolean> = {};
  for (const key of ALLOWED_CONTEXT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    const value = sanitizeScalar(input[key]);
    if (value === null) continue;
    sanitized[key] = value;
  }

  assertPayloadSizeOrThrow(sanitized);
  return Object.keys(sanitized).length > 0 ? sanitized : null;
}

export function sanitizeTelemetryRoute(input: unknown) {
  const normalized = sanitizeString(input, MAX_ROUTE_LENGTH);
  if (!normalized) return null;

  if (!normalized.startsWith("/")) return null;
  return normalized;
}

export function extractArticleSlugFromTelemetryProps(
  props: Record<string, unknown> | null,
) {
  if (!props) return null;
  const raw = props.slug;
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) return null;
  return normalized;
}

export function sanitizeTelemetryUserAgent(input: unknown) {
  return sanitizeString(input, MAX_USER_AGENT_LENGTH);
}

