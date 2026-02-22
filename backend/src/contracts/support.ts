import { z } from "zod";

export const supportTicketCategorySchema = z.enum([
  "bug",
  "billing",
  "content",
  "feedback",
  "other",
]);

export type SupportTicketCategoryDTO = z.infer<typeof supportTicketCategorySchema>;

export const supportTicketStatusSchema = z.enum([
  "open",
  "triaged",
  "resolved",
  "spam",
]);

export type SupportTicketStatusDTO = z.infer<typeof supportTicketStatusSchema>;

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.trim())
    .optional();

export const supportTicketDiagnosticsSchema = z
  .object({
    appVersion: optionalTrimmedString(40),
    buildNumber: optionalTrimmedString(40),
    platform: optionalTrimmedString(20),
    osVersion: optionalTrimmedString(40),
    locale: optionalTrimmedString(40),
    timezone: optionalTrimmedString(80),
    apiBaseHost: optionalTrimmedString(160),
    lastErrorCode: optionalTrimmedString(80),
    lastRequestId: optionalTrimmedString(120),
  })
  .strict();

export type SupportTicketDiagnosticsDTO = z.infer<typeof supportTicketDiagnosticsSchema>;

export const createSupportTicketBodySchema = z
  .object({
    category: supportTicketCategorySchema,
    message: z
      .string()
      .min(20)
      .max(4000)
      .transform((value) => value.trim()),
    contactEmail: z
      .string()
      .max(120)
      .transform((value) => value.trim().toLowerCase())
      .pipe(z.email().max(120))
      .optional(),
    includeDiagnostics: z.boolean(),
    diagnostics: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type CreateSupportTicketBodyDTO = z.infer<typeof createSupportTicketBodySchema>;

export const supportTicketIdParamsSchema = z
  .object({
    id: z.string().trim().min(1).max(120),
  })
  .strict();

const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const listSupportTicketsQuerySchema = paginationSchema.extend({
  status: supportTicketStatusSchema.optional(),
});

export type ListSupportTicketsQueryDTO = z.infer<typeof listSupportTicketsQuerySchema>;

export const updateSupportTicketBodySchema = z
  .object({
    status: supportTicketStatusSchema.optional(),
    adminNote: z
      .string()
      .max(4000)
      .transform((value) => value.trim())
      .optional(),
  })
  .strict()
  .refine((value) => value.status !== undefined || value.adminNote !== undefined, {
    message: "status or adminNote is required.",
  });

export type UpdateSupportTicketBodyDTO = z.infer<typeof updateSupportTicketBodySchema>;

export const supportTicketListItemSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  status: supportTicketStatusSchema,
  category: supportTicketCategorySchema,
  messagePreview: z.string(),
  contactEmail: z.string().email().max(120).nullable(),
  includeDiagnostics: z.boolean(),
  lastErrorCode: z.string().nullable(),
  lastRequestId: z.string().nullable(),
  subjectType: z.enum(["user", "client", "unknown"]),
});

export type SupportTicketListItemDTO = z.infer<typeof supportTicketListItemSchema>;

export const supportTicketDetailSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  status: supportTicketStatusSchema,
  category: supportTicketCategorySchema,
  message: z.string(),
  contactEmail: z.string().email().max(120).nullable(),
  includeDiagnostics: z.boolean(),
  diagnostics: supportTicketDiagnosticsSchema.nullable(),
  lastErrorCode: z.string().nullable(),
  lastRequestId: z.string().nullable(),
  subjectType: z.enum(["user", "client", "unknown"]),
  userId: z.string().nullable(),
  adminNote: z.string().nullable(),
});

export type SupportTicketDetailDTO = z.infer<typeof supportTicketDetailSchema>;
