import { z } from "zod";
import { requireRole } from "@/auth";
import { assertNotProduction } from "@/auth/devOnly";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const grantEntitlementBodySchema = z
  .object({
    userId: z.string().trim().min(1),
    active: z.boolean().optional(),
    expiresInDays: z.number().int().positive().nullable().optional(),
  })
  .strict();

function resolveEntitlementId() {
  const value = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (value) return value;
  return "premium";
}

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  assertNotProduction();

  const body = await validateBody(request, grantEntitlementBodySchema);
  const entitlementId = resolveEntitlementId();
  const active = body.active ?? true;
  const expiresInDays = body.expiresInDays === undefined ? 30 : body.expiresInDays;
  const expiresAt = expiresInDays === null ? null : new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  const now = new Date();

  await prisma.subscriptionEntitlement.upsert({
    where: {
      appUserId_entitlementId: {
        appUserId: body.userId,
        entitlementId,
      },
    },
    update: {
      active,
      expiresAt,
      productId: "dev_grant",
      store: "DEV",
      environment: "DEV",
      lastEventType: "DEV_GRANT",
      lastEventAt: now,
    },
    create: {
      appUserId: body.userId,
      entitlementId,
      active,
      expiresAt,
      productId: "dev_grant",
      store: "DEV",
      environment: "DEV",
      lastEventType: "DEV_GRANT",
      lastEventAt: now,
    },
  });

  return dataResponse({ ok: true });
});
