import { z } from "zod";

export const GOOGLE_RTDN_MAX_MESSAGE_DATA_BYTES = 200 * 1024;

export const googlePubSubPushBodySchema = z
  .object({
    message: z
      .object({
        data: z.string().min(1).max(300_000),
        messageId: z.string().min(1).optional(),
        message_id: z.string().min(1).optional(),
        publishTime: z.string().optional(),
        publish_time: z.string().optional(),
        attributes: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
    subscription: z.string().optional(),
  })
  .strict();

export type GooglePubSubPushBodyDTO = z.infer<typeof googlePubSubPushBodySchema>;

export const googleRtdnSubscriptionNotificationSchema = z
  .object({
    version: z.string().optional(),
    notificationType: z.number().int().nonnegative(),
    purchaseToken: z.string().min(1).max(4096),
    subscriptionId: z.string().min(1).max(240),
  })
  .strict();

export const googleRtdnTestNotificationSchema = z
  .object({
    version: z.string().optional(),
  })
  .strict();

export const googleRtdnVoidedPurchaseNotificationSchema = z
  .object({
    purchaseToken: z.string().min(1).max(4096),
    orderId: z.string().min(1).max(240).optional(),
    productType: z.number().int().optional(),
    purchaseTimeMillis: z.string().optional(),
    voidedTimeMillis: z.string().optional(),
    voidedSource: z.number().int().optional(),
    voidedReason: z.number().int().optional(),
    subscriptionId: z.string().min(1).max(240).optional(),
  })
  .strict();

export const googleRtdnDecodedPayloadSchema = z
  .object({
    version: z.string().optional(),
    packageName: z.string().min(1).max(240).optional(),
    eventTimeMillis: z.string().optional(),
    testNotification: googleRtdnTestNotificationSchema.optional(),
    subscriptionNotification: googleRtdnSubscriptionNotificationSchema.optional(),
    voidedPurchaseNotification: googleRtdnVoidedPurchaseNotificationSchema.optional(),
  })
  .strict();

export type GoogleRtdnDecodedPayloadDTO = z.infer<typeof googleRtdnDecodedPayloadSchema>;

export const googleRtdnPayloadSummarySchema = z
  .object({
    packageName: z.string().nullable(),
    eventTimeMillis: z.string().nullable(),
    hasTestNotification: z.boolean(),
    subscriptionNotificationType: z.number().int().nullable(),
    subscriptionId: z.string().nullable(),
    voidedReason: z.number().int().nullable(),
    voidedSource: z.number().int().nullable(),
    purchaseTokenHash: z.string().nullable(),
  })
  .strict();

export type GoogleRtdnPayloadSummaryDTO = z.infer<typeof googleRtdnPayloadSummarySchema>;
