import { z } from "zod";

const emailSchema = z
  .string()
  .max(320)
  .transform((value) => value.trim().toLowerCase())
  .pipe(z.email().max(320));

const optionalReasonSchema = z
  .string()
  .max(4000)
  .transform((value) => value.trim())
  .optional();

const honeypotSchema = z
  .string()
  .max(200)
  .transform((value) => value.trim())
  .optional();

export const publicAccountDeletionRequestBodySchema = z
  .object({
    email: emailSchema,
    reason: optionalReasonSchema,
    message: optionalReasonSchema,
    via: z.enum(["WEB", "IN_APP"]).optional(),
    website: honeypotSchema,
  })
  .strict();

export type PublicAccountDeletionRequestBodyDTO = z.infer<
  typeof publicAccountDeletionRequestBodySchema
>;

export const accountDeletionRequestStatusSchema = z.enum([
  "REQUESTED",
  "PROCESSING",
  "DONE",
  "REJECTED",
]);

export const accountDeletionRequestViaSchema = z.enum([
  "WEB",
  "IN_APP",
]);

export const accountDeletionRequestSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
  via: accountDeletionRequestViaSchema,
  reason: z.string().nullable(),
  status: accountDeletionRequestStatusSchema,
  requestedAt: z.string().datetime({ offset: true }),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  processedAt: z.string().datetime({ offset: true }).nullable(),
  notes: z.string().nullable(),
});

export type AccountDeletionRequestDTO = z.infer<typeof accountDeletionRequestSchema>;

export const accountDeletionRequestIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const markAccountDeletionRequestBodySchema = z
  .object({
    status: accountDeletionRequestStatusSchema,
    notes: z
      .string()
      .max(4000)
      .transform((value) => value.trim())
      .optional(),
  })
  .strict();

export const meAccountDeletionStatusSchema = z.enum([
  "NONE",
  "REQUESTED",
  "PROCESSING",
  "DELETED",
  "CANCELED",
]);

export type MeAccountDeletionStatusDTO = z.infer<typeof meAccountDeletionStatusSchema>;

export const meAccountDeletionStateSchema = z
  .object({
    status: meAccountDeletionStatusSchema,
    requestedAt: z.string().datetime({ offset: true }).nullable(),
    scheduledAt: z.string().datetime({ offset: true }).nullable(),
    processedAt: z.string().datetime({ offset: true }).nullable(),
    reason: z.string().nullable(),
  })
  .strict();

export type MeAccountDeletionStateDTO = z.infer<typeof meAccountDeletionStateSchema>;

export const requestMyAccountDeletionBodySchema = z
  .object({
    confirmText: z.string().trim().min(1).max(40),
    reason: z
      .string()
      .trim()
      .max(80)
      .optional(),
  })
  .strict();

export type RequestMyAccountDeletionBodyDTO = z.infer<
  typeof requestMyAccountDeletionBodySchema
>;

export const adminAccountDeletionsQuerySchema = z
  .object({
    status: accountDeletionRequestStatusSchema.optional(),
    from: z.string().trim().optional(),
    to: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type AdminAccountDeletionsQueryDTO = z.infer<typeof adminAccountDeletionsQuerySchema>;

export const adminAccountDeletionItemSchema = z
  .object({
    id: z.string().min(1),
    userId: z.string().min(1).nullable(),
    status: accountDeletionRequestStatusSchema,
    requestedAt: z.string().datetime({ offset: true }),
    scheduledAt: z.string().datetime({ offset: true }).nullable(),
    processedAt: z.string().datetime({ offset: true }).nullable(),
    reason: z.string().nullable(),
  })
  .strict();

export type AdminAccountDeletionItemDTO = z.infer<typeof adminAccountDeletionItemSchema>;
