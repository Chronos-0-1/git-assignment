import { Prisma } from "@prisma/client";
import type {
  AdminUserItemDTO,
  EntitlementItemDTO,
  ListUsersQueryDTO,
} from "@/contracts";
import { adminUserItemSchema } from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { listUserEntitlements } from "@/repositories/entitlements";

interface ListUsersResult {
  items: AdminUserItemDTO[];
  pageInfo: ApiPageInfo;
}

function buildWhere(query: ListUsersQueryDTO): Prisma.UserWhereInput {
  const keyword = query.q?.trim();
  if (!keyword) return {};
  return {
    email: {
      contains: keyword,
    },
  };
}

export async function listUsers(query: ListUsersQueryDTO): Promise<ListUsersResult> {
  const where = buildWhere(query);
  const totalItems = await prisma.user.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      email: true,
      deletedAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const items = rows.map((row) =>
    adminUserItemSchema.parse({
      id: row.id,
      email: row.email,
      deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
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

export async function listUserEntitlementsForAdmin(
  userId: string,
): Promise<EntitlementItemDTO[]> {
  return listUserEntitlements(userId);
}
