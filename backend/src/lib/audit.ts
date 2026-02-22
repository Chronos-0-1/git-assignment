import { AuditAction, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/auth";
import { buildSecurityAuditPayload } from "@/security/audit";

interface RequestAuditContext {
  requestId?: string;
  clientIp?: string;
  userAgent?: string;
}

interface WriteAuditLogInput {
  action: AuditAction;
  actorUserId?: string | null;
  actorRole?: Role | string | null;
  targetType?: string | null;
  targetId?: string | null;
  message?: string | null;
  meta?: unknown;
  requestContext?: RequestAuditContext | null;
  emailToHash?: string | null;
}

type AuditLogSchemaMode = "modern" | "legacy";
let cachedAuditLogSchemaMode: AuditLogSchemaMode | null = null;

async function resolveAuditLogSchemaMode(): Promise<AuditLogSchemaMode> {
  if (cachedAuditLogSchemaMode) {
    return cachedAuditLogSchemaMode;
  }

  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name?: string }>>(
      "PRAGMA table_info('AuditLog')",
    );
    const columnNames = new Set(rows.map((row) => row.name ?? ""));
    cachedAuditLogSchemaMode =
      columnNames.has("ipHash") && columnNames.has("emailHash") ? "modern" : "legacy";
  } catch {
    // Non-SQLite environments may not support PRAGMA. Assume current schema.
    cachedAuditLogSchemaMode = "modern";
  }

  return cachedAuditLogSchemaMode;
}

export async function writeAuditLog(input: WriteAuditLogInput) {
  try {
    const payload = buildSecurityAuditPayload({
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      targetType: input.targetType,
      targetId: input.targetId,
      message: input.message,
      meta: input.meta,
      requestContext: input.requestContext,
      emailToHash: input.emailToHash,
    });

    const commonData = {
      action: input.action,
      actorUserId: payload.actorUserId,
      actorRole: payload.actorRole,
      targetType: payload.targetType,
      targetId: payload.targetId,
      message: payload.message,
      meta: payload.meta as Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput,
      ip: null,
      userAgent: payload.userAgent,
      requestId: payload.requestId,
    };

    const schemaMode = await resolveAuditLogSchemaMode();
    if (schemaMode === "modern") {
      await prisma.auditLog.create({
        data: {
          ...commonData,
          ipHash: payload.ipHash,
          emailHash: payload.emailHash,
        },
        select: { id: true },
      });
    } else {
      await prisma.auditLog.create({
        data: commonData,
        select: { id: true },
      });
    }
  } catch {
    // Audit logging must never block core API path.
  }
}
