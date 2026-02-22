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

const revokeBodySchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email().max(320)),
    entitlementId: z.string().trim().min(1).max(120),
  })
  .strict();

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const auth = await requireRole(request, ["admin"]);
  const body = await validateBody(request, revokeBodySchema);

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

  const entitlement = await prisma.entitlement.findUnique({
    where: { key: body.entitlementId },
    select: { id: true },
  });

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    if (entitlement) {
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
          status: EntitlementStatus.REVOKED,
          startedAt: now,
          expiresAt: now,
          sourceRef: "manual:admin_revoke",
        },
        update: {
          status: EntitlementStatus.REVOKED,
          expiresAt: now,
          sourceRef: "manual:admin_revoke",
        },
      });
    }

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
        active: false,
        expiresAt: now,
        productId: "manual_revoke",
        source: "manual",
        lastSyncedAt: now,
      },
      update: {
        active: false,
        expiresAt: now,
        productId: "manual_revoke",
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
    message: "admin_entitlement_revoke",
    emailToHash: body.email,
    meta: {
      entitlementId: body.entitlementId,
    },
    requestContext,
  });

  return dataResponse({ ok: true });
});
