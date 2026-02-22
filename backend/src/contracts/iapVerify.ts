import { z } from "zod";
import { entitlementItemSchema } from "./auth";
import { platformSchema } from "./iap";

export const iapVerifyBodySchema = z
  .object({
    platform: platformSchema,
    storeProductId: z.string().min(1).max(240),
    transactionId: z.string().min(1).max(240).optional(),
    purchaseToken: z.string().min(1).max(4096).optional(),
    packageName: z.string().min(1).max(240).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.platform === "APPLE" && !value.transactionId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["transactionId"],
        message: "transactionId is required for APPLE verification.",
      });
    }

    if (value.platform === "GOOGLE" && !value.purchaseToken) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["purchaseToken"],
        message: "purchaseToken is required for GOOGLE verification.",
      });
    }
  });

export type IapVerifyBodyDTO = z.infer<typeof iapVerifyBodySchema>;

export const iapVerifyTransactionSchema = z.object({
  id: z.string().min(1),
  platform: platformSchema,
  storeProductId: z.string().min(1),
  status: z.string().min(1),
  transactionId: z.string().min(1).optional(),
  originalTransactionId: z.string().min(1).optional(),
  purchaseDate: z.string().datetime({ offset: true }).nullable().optional(),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  isActive: z.boolean(),
});

export const iapVerifyResponseSchema = z.object({
  ok: z.literal(true),
  entitlements: z.array(entitlementItemSchema),
  transaction: iapVerifyTransactionSchema,
});

export type IapVerifyResponseDTO = z.infer<typeof iapVerifyResponseSchema>;
