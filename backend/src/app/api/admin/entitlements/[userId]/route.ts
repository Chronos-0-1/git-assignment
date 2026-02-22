import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { validateAsyncParams } from "@/lib/validate";
import { getTrackedEntitlementId } from "@/services/entitlements";

export const runtime = "nodejs";

const paramsSchema = z
  .object({
    userId: z.string().trim().min(1),
  })
  .strict();

interface RouteContext {
  params: Promise<{ userId: string }>;
}

export const GET = withApiHandler<RouteContext>(async (request, context) => {
  await requireRole(request, ["admin", "editor"]);
  const { userId } = await validateAsyncParams(context.params, paramsSchema);
  const entitlementId = getTrackedEntitlementId();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  const row = await prisma.subscriptionEntitlement.findUnique({
    where: {
      appUserId_entitlementId: {
        appUserId: userId,
        entitlementId,
      },
    },
    select: {
      id: true,
      active: true,
      expiresAt: true,
      productId: true,
      store: true,
      environment: true,
      source: true,
      lastSyncedAt: true,
      lastEventId: true,
      lastEventType: true,
      lastEventAt: true,
      overrideActive: true,
      overrideExpiresAt: true,
      overrideNote: true,
      overrideUpdatedAt: true,
      updatedAt: true,
      createdAt: true,
    },
  });

  return dataResponse({
    user: {
      id: user.id,
      email: user.email,
      status: user.status,
      deletedAt: user.deletedAt ? user.deletedAt.toISOString() : null,
    },
    entitlement: row
      ? {
          id: row.id,
          entitlementId,
          active: row.overrideActive !== null ? row.overrideActive : row.active,
          expiresAt:
            row.overrideActive !== null
              ? row.overrideExpiresAt
                ? row.overrideExpiresAt.toISOString()
                : null
              : row.expiresAt
                ? row.expiresAt.toISOString()
                : null,
          productId: row.productId,
          store: row.store,
          environment: row.environment,
          source: row.overrideActive !== null ? "admin_override" : row.source,
          lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
          lastEventId: row.lastEventId,
          lastEventType: row.lastEventType,
          lastEventAt: row.lastEventAt ? row.lastEventAt.toISOString() : null,
          overrideActive: row.overrideActive,
          overrideExpiresAt: row.overrideExpiresAt
            ? row.overrideExpiresAt.toISOString()
            : null,
          overrideNote: row.overrideNote,
          overrideUpdatedAt: row.overrideUpdatedAt
            ? row.overrideUpdatedAt.toISOString()
            : null,
          updatedAt: row.updatedAt.toISOString(),
          createdAt: row.createdAt.toISOString(),
        }
      : null,
  });
});
