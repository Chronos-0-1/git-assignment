import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { validateAsyncParams, validateBody } from "@/lib/validate";
import { getTrackedEntitlementId } from "@/services/entitlements";
import { reconcileUserEntitlement } from "@/services/entitlementReconcile";

export const runtime = "nodejs";

const paramsSchema = z
  .object({
    userId: z.string().trim().min(1),
  })
  .strict();

const overrideBodySchema = z
  .object({
    active: z.boolean(),
    expiresInDays: z.number().int().positive().nullable().optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

interface RouteContext {
  params: Promise<{ userId: string }>;
}

function isOverrideEnabled() {
  const raw = process.env.ENTITLEMENT_OVERRIDE_ENABLED?.trim();
  if (!raw) return true;
  return raw.toLowerCase() === "true";
}

async function assertActiveUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt || user.status !== "active") {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }
}

export const POST = withApiHandler<RouteContext>(async (request, context) => {
  await requireRole(request, ["admin"]);
  if (!isOverrideEnabled()) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Entitlement override is disabled.");
  }

  const { userId } = await validateAsyncParams(context.params, paramsSchema);
  const body = await validateBody(request, overrideBodySchema);
  await assertActiveUser(userId);

  const entitlementId = getTrackedEntitlementId();
  const now = new Date();
  const expiresInDays = body.expiresInDays === undefined ? 30 : body.expiresInDays;
  const overrideExpiresAt =
    expiresInDays === null
      ? null
      : new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000);

  await prisma.subscriptionEntitlement.upsert({
    where: {
      appUserId_entitlementId: {
        appUserId: userId,
        entitlementId,
      },
    },
    create: {
      appUserId: userId,
      entitlementId,
      active: body.active,
      expiresAt: overrideExpiresAt,
      productId: "admin_override",
      source: "admin_override",
      lastSyncedAt: now,
      overrideActive: body.active,
      overrideExpiresAt,
      overrideNote: body.note ?? null,
      overrideUpdatedAt: now,
    },
    update: {
      source: "admin_override",
      lastSyncedAt: now,
      overrideActive: body.active,
      overrideExpiresAt,
      overrideNote: body.note ?? null,
      overrideUpdatedAt: now,
    },
    select: { id: true },
  });

  return dataResponse({ ok: true });
});

export const DELETE = withApiHandler<RouteContext>(async (request, context) => {
  await requireRole(request, ["admin"]);
  const { userId } = await validateAsyncParams(context.params, paramsSchema);
  await assertActiveUser(userId);

  const entitlementId = getTrackedEntitlementId();
  const now = new Date();

  await prisma.subscriptionEntitlement.updateMany({
    where: {
      appUserId: userId,
      entitlementId,
    },
    data: {
      active: false,
      expiresAt: null,
      source: "reconcile",
      lastSyncedAt: now,
      overrideActive: null,
      overrideExpiresAt: null,
      overrideNote: null,
      overrideUpdatedAt: null,
    },
  });

  try {
    await reconcileUserEntitlement(userId, {
      requestedBy: "admin_override_clear",
      mode: "manual_user",
    });
  } catch {
    // Override removal should remain successful even when remote sync is temporarily unavailable.
  }

  return dataResponse({ ok: true });
});
