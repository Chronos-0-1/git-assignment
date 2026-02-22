import { Prisma } from "@prisma/client";
import { entitlementItemSchema, type EntitlementItemDTO } from "@/contracts";
import { prisma } from "@/lib/prisma";

const userEntitlementSelect = {
  status: true,
  startedAt: true,
  expiresAt: true,
  entitlement: {
    select: {
      key: true,
    },
  },
} satisfies Prisma.UserEntitlementSelect;

export async function listUserEntitlements(userId: string): Promise<EntitlementItemDTO[]> {
  const rows = await prisma.userEntitlement.findMany({
    where: { userId },
    orderBy: [{ startedAt: "desc" }],
    select: userEntitlementSelect,
  });

  return rows.map((row) =>
    entitlementItemSchema.parse({
      key: row.entitlement.key,
      status: row.status,
      startedAt: row.startedAt.toISOString(),
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    }),
  );
}
