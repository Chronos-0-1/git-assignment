import type { Prisma } from "@prisma/client";

const ALLOWED_KEYS = [
  "appVersion",
  "buildNumber",
  "platform",
  "osVersion",
  "locale",
  "timezone",
  "apiBaseHost",
  "lastErrorCode",
  "lastRequestId",
] as const;

type AllowedDiagnosticsKey = (typeof ALLOWED_KEYS)[number];

const STRING_LIMIT_BY_KEY: Record<AllowedDiagnosticsKey, number> = {
  appVersion: 40,
  buildNumber: 40,
  platform: 20,
  osVersion: 40,
  locale: 40,
  timezone: 80,
  apiBaseHost: 160,
  lastErrorCode: 80,
  lastRequestId: 120,
};

type SafeDiagnostics = Partial<Record<AllowedDiagnosticsKey, string>>;

function normalizeString(value: unknown, maxLength: number) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized) return null;
  return normalized.slice(0, maxLength);
}

function toPlainObject(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  return input as Record<string, unknown>;
}

export function sanitizeSupportDiagnostics(input: unknown): {
  diagnostics: Prisma.InputJsonValue | null;
  lastErrorCode: string | null;
  lastRequestId: string | null;
} {
  const source = toPlainObject(input);
  if (!source) {
    return {
      diagnostics: null,
      lastErrorCode: null,
      lastRequestId: null,
    };
  }

  const diagnostics: SafeDiagnostics = {};
  for (const key of ALLOWED_KEYS) {
    const value = normalizeString(source[key], STRING_LIMIT_BY_KEY[key]);
    if (!value) continue;
    diagnostics[key] = value;
  }

  const diagnosticsPayload: Prisma.InputJsonValue | null =
    Object.keys(diagnostics).length > 0 ? diagnostics : null;

  return {
    diagnostics: diagnosticsPayload,
    lastErrorCode: diagnostics.lastErrorCode ?? null,
    lastRequestId: diagnostics.lastRequestId ?? null,
  };
}
