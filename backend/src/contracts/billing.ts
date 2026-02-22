import { z } from "zod";

export const entitlementSourceSchema = z.enum([
  "unknown",
  "webhook",
  "refresh",
  "reconcile",
  "manual",
  "admin_override",
  "seed",
]);

export const entitlementsStateSchema = z
  .object({
    isActive: z.boolean(),
    entitlementId: z.string().min(1),
    productId: z.string().trim().min(1).nullable(),
    expiresAt: z.string().datetime({ offset: true }).nullable(),
    lastSyncedAt: z.string().datetime({ offset: true }).nullable(),
    source: entitlementSourceSchema,
    stale: z.boolean(),
    throttled: z.boolean().optional(),
  })
  .strict();

export type EntitlementsStateDTO = z.infer<typeof entitlementsStateSchema>;
