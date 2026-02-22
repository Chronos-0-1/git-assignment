import { AuditAction, EntitlementStatus } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const grantBodySchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email().max(320)),
    entitlementId: z.string().trim().min(1).max(120),
    expiresAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const auth = await requireRole(request, ["admin"]);
  const body = await validateBody(request, grantBodySchema);

  const user = await prisma.user.findUnique({
    where: { email: body.email },
    select: {
      id: true,
      status: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt || user.status !== "active") {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "User not found.");
  }

  const entitlement = await prisma.entitlement.upsert({
    where: { key: body.entitlementId },
    update: {},
    create: {
      key: body.entitlementId,
      description: "Manual admin grant entitlement",
    },
    select: { id: true },
  });

  const now = new Date();
  const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;

  await prisma.$transaction(async (tx) => {
    await tx.userEntitlement.upsert({
      where: {
        userId_entitlementId: {
          userId: user.id,
          entitlementId: entitlement.id,
        },
      },
      create: {
        userId: user.id,
        entitlementId: entitlement.id,
        status: EntitlementStatus.ACTIVE,
        startedAt: now,
        expiresAt,
        sourceRef: "manual:admin_grant",
      },
      update: {
        status: EntitlementStatus.ACTIVE,
        startedAt: now,
        expiresAt,
        sourceRef: "manual:admin_grant",
      },
    });

    await tx.subscriptionEntitlement.upsert({
      where: {
        appUserId_entitlementId: {
          appUserId: user.id,
          entitlementId: body.entitlementId,
        },
      },
      create: {
        appUserId: user.id,
        entitlementId: body.entitlementId,
        active: true,
        expiresAt,
        productId: "manual_grant",
        source: "manual",
        lastSyncedAt: now,
      },
      update: {
        active: true,
        expiresAt,
        productId: "manual_grant",
        source: "manual",
        lastSyncedAt: now,
      },
    });
  });

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorUserId: auth.user?.id ?? null,
    actorRole: auth.role,
    targetType: "UserEntitlement",
    targetId: user.id,
    message: "admin_entitlement_grant",
    emailToHash: body.email,
    meta: {
      entitlementId: body.entitlementId,
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
    },
    requestContext,
  });

  return dataResponse({ ok: true });
});
