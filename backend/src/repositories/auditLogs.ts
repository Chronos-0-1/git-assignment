import { Prisma } from "@prisma/client";
import type { AuditLogItemDTO, ListAuditLogsQueryDTO } from "@/contracts";
import { auditLogItemSchema } from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

interface ListAuditLogsResult {
  items: AuditLogItemDTO[];
  pageInfo: ApiPageInfo;
}

function toDate(value: string | undefined) {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
}

function buildWhere(query: ListAuditLogsQueryDTO): Prisma.AuditLogWhereInput {
  const from = toDate(query.from);
  const to = toDate(query.to);
  const where: Prisma.AuditLogWhereInput = {};

  if (query.action) {
    where.action = query.action;
  }

  if (query.actorUserId) {
    where.actorUserId = query.actorUserId;
  }

  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = from;
    if (to) where.createdAt.lte = to;
  }

  return where;
}

export async function listAuditLogs(query: ListAuditLogsQueryDTO): Promise<ListAuditLogsResult> {
  const where = buildWhere(query);
  const totalItems = await prisma.auditLog.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      action: true,
      actorUserId: true,
      actorRole: true,
      targetType: true,
      targetId: true,
      message: true,
      ip: true,
      requestId: true,
      createdAt: true,
    },
  });

  const items = rows.map((row) =>
    auditLogItemSchema.parse({
      id: row.id,
      action: row.action,
      actorUserId: row.actorUserId,
      actorRole: row.actorRole,
      targetType: row.targetType,
      targetId: row.targetId,
      message: row.message,
      ip: row.ip,
      requestId: row.requestId,
      createdAt: row.createdAt.toISOString(),
    }),
  );

  return {
    items,
    pageInfo: {
      page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}
