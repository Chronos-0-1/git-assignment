import { z } from "zod";

export const platformSchema = z.enum(["APPLE", "GOOGLE"]);
export type PlatformDTO = z.infer<typeof platformSchema>;

export const entitlementStatusSchema = z.enum(["ACTIVE", "EXPIRED", "REVOKED"]);
export type EntitlementStatusDTO = z.infer<typeof entitlementStatusSchema>;

export const iapProductTypeSchema = z.enum([
  "SUBSCRIPTION",
  "NON_CONSUMABLE",
  "CONSUMABLE",
]);
export type IapProductTypeDTO = z.infer<typeof iapProductTypeSchema>;

export const iapProductSchema = z.object({
  id: z.string().min(1),
  key: z.string().min(1).max(120),
  platform: platformSchema,
  storeProductId: z.string().min(1).max(240),
  productType: iapProductTypeSchema,
  title: z.string().min(1).max(240),
  description: z.string().max(4000).nullable(),
  active: z.boolean(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export type IapProductDTO = z.infer<typeof iapProductSchema>;

export const iapProductIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const createIapProductBodySchema = z
  .object({
    key: z.string().min(1).max(120),
    platform: platformSchema,
    storeProductId: z.string().min(1).max(240),
    productType: iapProductTypeSchema.optional(),
    title: z.string().min(1).max(240),
    description: z.string().max(4000).optional(),
    active: z.boolean().optional(),
  })
  .strict();

export const updateIapProductBodySchema = z
  .object({
    key: z.string().min(1).max(120).optional(),
    platform: platformSchema.optional(),
    storeProductId: z.string().min(1).max(240).optional(),
    productType: iapProductTypeSchema.optional(),
    title: z.string().min(1).max(240).optional(),
    description: z.string().max(4000).nullable().optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    "At least one field must be provided.",
  );
