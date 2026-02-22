import { Prisma } from "@prisma/client";
import type {
  AdminIapTransactionItemDTO,
  ListIapTransactionsQueryDTO,
} from "@/contracts";
import { adminIapTransactionItemSchema } from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { createStableHash } from "@/lib/requestContext";

interface ListIapTransactionsResult {
  items: AdminIapTransactionItemDTO[];
  pageInfo: ApiPageInfo;
}

function buildWhere(query: ListIapTransactionsQueryDTO): Prisma.IapTransactionWhereInput {
  const where: Prisma.IapTransactionWhereInput = {};
  if (query.userId) where.userId = query.userId;
  if (query.platform) where.platform = query.platform;
  if (query.status) where.status = query.status;
  if (query.storeProductId) where.storeProductId = query.storeProductId;
  return where;
}

function buildReferenceHash(input: {
  purchaseToken: string | null;
  transactionId: string | null;
  originalTransactionId: string | null;
}) {
  const source =
    input.purchaseToken ??
    input.originalTransactionId ??
    input.transactionId;
  if (!source) return null;
  return createStableHash(source, 32);
}

export async function listIapTransactions(
  query: ListIapTransactionsQueryDTO,
): Promise<ListIapTransactionsResult> {
  const where = buildWhere(query);
  const totalItems = await prisma.iapTransaction.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.iapTransaction.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      userId: true,
      platform: true,
      storeProductId: true,
      status: true,
      purchaseDate: true,
      expiresAt: true,
      createdAt: true,
      updatedAt: true,
      purchaseToken: true,
      transactionId: true,
      originalTransactionId: true,
    },
  });

  const items = rows.map((row) =>
    adminIapTransactionItemSchema.parse({
      id: row.id,
      userId: row.userId,
      platform: row.platform,
      storeProductId: row.storeProductId,
      status: row.status,
      purchaseDate: row.purchaseDate ? row.purchaseDate.toISOString() : null,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      referenceHash: buildReferenceHash(row),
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
