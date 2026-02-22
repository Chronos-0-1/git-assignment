import { z } from "zod";
import { platformSchema } from "./iap";

export const APPLE_WEBHOOK_MAX_SIGNED_PAYLOAD_BYTES = 200 * 1024;

export const appleWebhookBodySchema = z
  .object({
    signedPayload: z.string().min(1).max(300_000),
  })
  .strict();

export type AppleWebhookBodyDTO = z.infer<typeof appleWebhookBodySchema>;

export const appleWebhookDecodedNotificationSchema = z.object({
  eventId: z.string().min(1),
  notificationType: z.string().min(1),
  subtype: z.string().nullable(),
  signedDate: z.string().datetime({ offset: true }).nullable(),
});

export type AppleWebhookDecodedNotificationDTO = z.infer<
  typeof appleWebhookDecodedNotificationSchema
>;

export const appleWebhookPayloadSummarySchema = z
  .object({
    notificationUUID: z.string().min(1),
    notificationType: z.string().nullable(),
    subtype: z.string().nullable(),
    signedDate: z.string().datetime({ offset: true }).nullable(),
    bundleId: z.string().nullable(),
    environment: z.string().nullable(),
    productId: z.string().nullable(),
    transactionId: z.string().nullable(),
    originalTransactionId: z.string().nullable(),
    platform: platformSchema.default("APPLE"),
  })
  .strict();

export type AppleWebhookPayloadSummaryDTO = z.infer<
  typeof appleWebhookPayloadSummarySchema
>;
