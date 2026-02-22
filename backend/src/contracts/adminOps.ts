import { z } from "zod";
import { entitlementItemSchema } from "./auth";
import { platformSchema } from "./iap";

const pagingSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const optionalIsoDateSchema = z
  .string()
  .datetime({ offset: true })
  .optional();

export const auditActionSchema = z.enum([
  "AUTH_LOGIN",
  "AUTH_LOGOUT",
  "ACCOUNT_DELETE",
  "IAP_VERIFY_ATTEMPT",
  "IAP_VERIFY_SUCCESS",
  "IAP_VERIFY_FAILURE",
  "ENTITLEMENT_UPDATE",
  "WEBHOOK_RECEIVED",
  "WEBHOOK_PROCESSED",
  "WEBHOOK_FAILED",
  "ADMIN_ACTION",
  "SECURITY_RATE_LIMIT_BLOCK",
]);

export type AuditActionDTO = z.infer<typeof auditActionSchema>;

export const listAuditLogsQuerySchema = pagingSchema.extend({
  action: auditActionSchema.optional(),
  actorUserId: z.string().min(1).optional(),
  from: optionalIsoDateSchema,
  to: optionalIsoDateSchema,
});

export type ListAuditLogsQueryDTO = z.infer<typeof listAuditLogsQuerySchema>;

export const auditLogItemSchema = z.object({
  id: z.string().min(1),
  action: auditActionSchema,
  actorUserId: z.string().nullable(),
  actorRole: z.string().nullable(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  message: z.string().nullable(),
  ip: z.string().nullable(),
  requestId: z.string().nullable(),
  createdAt: z.string().datetime({ offset: true }),
});

export type AuditLogItemDTO = z.infer<typeof auditLogItemSchema>;

export const listIapTransactionsQuerySchema = pagingSchema.extend({
  userId: z.string().min(1).optional(),
  platform: platformSchema.optional(),
  status: z.string().min(1).optional(),
  storeProductId: z.string().min(1).optional(),
});

export type ListIapTransactionsQueryDTO = z.infer<typeof listIapTransactionsQuerySchema>;

export const adminIapTransactionItemSchema = z.object({
  id: z.string().min(1),
  userId: z.string().nullable(),
  platform: platformSchema,
  storeProductId: z.string().min(1),
  status: z.string().min(1),
  purchaseDate: z.string().datetime({ offset: true }).nullable(),
  expiresAt: z.string().datetime({ offset: true }).nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  referenceHash: z.string().nullable(),
});

export type AdminIapTransactionItemDTO = z.infer<typeof adminIapTransactionItemSchema>;

export const listUsersQuerySchema = pagingSchema.extend({
  q: z.string().min(1).optional(),
});

export type ListUsersQueryDTO = z.infer<typeof listUsersQuerySchema>;

export const adminUserItemSchema = z.object({
  id: z.string().min(1),
  email: z.string().nullable(),
  deletedAt: z.string().datetime({ offset: true }).nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export type AdminUserItemDTO = z.infer<typeof adminUserItemSchema>;

export const adminUserIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const listWebhookEventsQuerySchema = pagingSchema.extend({
  provider: z.string().min(1).optional(),
  status: z.enum(["RECEIVED", "PROCESSING", "PROCESSED", "FAILED"]).optional(),
  from: optionalIsoDateSchema,
  to: optionalIsoDateSchema,
});

export type ListWebhookEventsQueryDTO = z.infer<typeof listWebhookEventsQuerySchema>;

export const adminWebhookEventItemSchema = z.object({
  id: z.string().min(1),
  provider: z.string().min(1),
  eventId: z.string().min(1),
  status: z.enum(["RECEIVED", "PROCESSING", "PROCESSED", "FAILED"]),
  receivedAt: z.string().datetime({ offset: true }),
  processedAt: z.string().datetime({ offset: true }).nullable(),
  error: z.string().nullable(),
  payloadSummary: z.record(z.string(), z.unknown()).nullable(),
});

export type AdminWebhookEventItemDTO = z.infer<typeof adminWebhookEventItemSchema>;

export const adminReconcileUserBodySchema = z
  .object({
    userId: z.string().min(1),
  })
  .strict();

export type AdminReconcileUserBodyDTO = z.infer<typeof adminReconcileUserBodySchema>;

export const adminUserEntitlementsItemsSchema = z.array(entitlementItemSchema);
