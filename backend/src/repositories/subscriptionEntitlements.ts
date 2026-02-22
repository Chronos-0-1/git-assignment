import { Prisma } from "@prisma/client";
import type { ApiPageInfo } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export interface ListSubscriptionEntitlementsQuery {
  appUserId?: string;
  entitlementId?: string;
  active?: boolean;
  page: number;
  pageSize: number;
}

export interface SubscriptionEntitlementItem {
  id: string;
  appUserId: string;
  entitlementId: string;
  active: boolean;
  productId: string | null;
  store: string | null;
  environment: string | null;
  expiresAt: string | null;
  lastEventId: string | null;
  lastEventType: string | null;
  lastEventAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ListSubscriptionEntitlementsResult {
  items: SubscriptionEntitlementItem[];
  pageInfo: ApiPageInfo;
}

function buildWhere(
  query: ListSubscriptionEntitlementsQuery,
): Prisma.SubscriptionEntitlementWhereInput {
  const where: Prisma.SubscriptionEntitlementWhereInput = {};

  if (query.appUserId) {
    where.appUserId = query.appUserId;
  }

  if (query.entitlementId) {
    where.entitlementId = query.entitlementId;
  }

  if (typeof query.active === "boolean") {
    where.active = query.active;
  }

  return where;
}

export async function listSubscriptionEntitlements(
  query: ListSubscriptionEntitlementsQuery,
): Promise<ListSubscriptionEntitlementsResult> {
  const where = buildWhere(query);
  const totalItems = await prisma.subscriptionEntitlement.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.subscriptionEntitlement.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      appUserId: true,
      entitlementId: true,
      active: true,
      productId: true,
      store: true,
      environment: true,
      expiresAt: true,
      lastEventId: true,
      lastEventType: true,
      lastEventAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const items = rows.map((row) => ({
    id: row.id,
    appUserId: row.appUserId,
    entitlementId: row.entitlementId,
    active: row.active,
    productId: row.productId,
    store: row.store,
    environment: row.environment,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    lastEventId: row.lastEventId,
    lastEventType: row.lastEventType,
    lastEventAt: row.lastEventAt ? row.lastEventAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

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
