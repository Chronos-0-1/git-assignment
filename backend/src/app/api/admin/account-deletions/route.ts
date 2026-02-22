import { requireRole } from "@/auth";
import {
  adminAccountDeletionItemSchema,
  adminAccountDeletionsQuerySchema,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

function parseOptionalIsoDate(rawValue: string | undefined, key: "from" | "to") {
  if (!rawValue) return undefined;
  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `Invalid query. ${key} must be ISO date.`);
  }
  return parsed;
}

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, adminAccountDeletionsQuerySchema);

  const from = parseOptionalIsoDate(query.from, "from");
  const to = parseOptionalIsoDate(query.to, "to");

  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(from || to
      ? {
          requestedAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
  };

  const safePage = query.page;
  const safePageSize = query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.accountDeletionRequest.count({ where }),
    prisma.accountDeletionRequest.findMany({
      where,
      orderBy: [{ requestedAt: "desc" }],
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
      select: {
        id: true,
        userId: true,
        status: true,
        requestedAt: true,
        scheduledAt: true,
        processedAt: true,
        reason: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const page = Math.min(safePage, totalPages);

  if (page !== safePage) {
    const adjustedRows = await prisma.accountDeletionRequest.findMany({
      where,
      orderBy: [{ requestedAt: "desc" }],
      skip: (page - 1) * safePageSize,
      take: safePageSize,
      select: {
        id: true,
        userId: true,
        status: true,
        requestedAt: true,
        scheduledAt: true,
        processedAt: true,
        reason: true,
      },
    });

    const adjustedItems = adjustedRows.map((row) =>
      adminAccountDeletionItemSchema.parse({
        id: row.id,
        userId: row.userId,
        status: row.status,
        requestedAt: row.requestedAt.toISOString(),
        scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
        processedAt: row.processedAt ? row.processedAt.toISOString() : null,
        reason: row.reason,
      }),
    );

    return listResponse(adjustedItems, {
      page,
      pageSize: safePageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    });
  }

  const items = rows.map((row) =>
    adminAccountDeletionItemSchema.parse({
      id: row.id,
      userId: row.userId,
      status: row.status,
      requestedAt: row.requestedAt.toISOString(),
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      processedAt: row.processedAt ? row.processedAt.toISOString() : null,
      reason: row.reason,
    }),
  );

  return listResponse(items, {
    page,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  });
});
