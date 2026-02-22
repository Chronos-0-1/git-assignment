import { Prisma } from "@prisma/client";
import { hmacSha256 } from "@/lib/hmac";
import { sanitizeForLog } from "@/lib/requestContext";

export interface SecurityAuditContext {
  requestId?: string;
  clientIp?: string | null;
  userAgent?: string | null;
}

function normalizeString(value: string | null | undefined, maxLength = 240) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function normalizeEmail(value: string | null | undefined) {
  const normalized = normalizeString(value, 320);
  if (!normalized) return null;
  return normalized.toLowerCase();
}

function hashValue(value: string | null | undefined) {
  const normalized = normalizeString(value, 400);
  if (!normalized) return null;
  if (normalized === "unknown") return null;
  return hmacSha256(normalized);
}

function toMetadata(meta: unknown): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (meta === null || meta === undefined) {
    return Prisma.JsonNull;
  }

  const sanitized = sanitizeForLog(meta);
  return JSON.parse(JSON.stringify(sanitized)) as Prisma.InputJsonValue;
}

export function buildSecurityAuditPayload(input: {
  actorUserId?: string | null;
  actorRole?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  message?: string | null;
  meta?: unknown;
  requestContext?: SecurityAuditContext | null;
  emailToHash?: string | null;
}) {
  return {
    actorUserId: normalizeString(input.actorUserId, 120),
    actorRole: normalizeString(input.actorRole, 40),
    targetType: normalizeString(input.targetType, 120),
    targetId: normalizeString(input.targetId, 120),
    message: normalizeString(input.message, 500),
    meta: toMetadata(input.meta),
    ipHash: hashValue(input.requestContext?.clientIp ?? null),
    emailHash: hashValue(normalizeEmail(input.emailToHash)),
    userAgent: normalizeString(input.requestContext?.userAgent, 200),
    requestId: normalizeString(input.requestContext?.requestId, 64),
  };
}
