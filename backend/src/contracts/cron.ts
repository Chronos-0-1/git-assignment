import { z } from "zod";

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

export const cronJobNameSchema = z.enum([
  "cleanup_rate_limits",
  "cleanup_audit_logs",
  "cleanup_webhook_events",
  "reconcile_entitlements_batch",
  "publish_scheduled_articles",
]);

export type CronJobNameDTO = z.infer<typeof cronJobNameSchema>;

export const cronRunStatusSchema = z.enum([
  "RUNNING",
  "SUCCESS",
  "FAILED",
  "SKIPPED",
]);

export type CronRunStatusDTO = z.infer<typeof cronRunStatusSchema>;

export const cronRunQuerySchema = z
  .object({
    job: cronJobNameSchema,
  })
  .strict();

export type CronRunQueryDTO = z.infer<typeof cronRunQuerySchema>;

export const adminCronRunBodySchema = z
  .object({
    jobName: cronJobNameSchema,
    force: z.boolean().optional().default(false),
  })
  .strict();

export type AdminCronRunBodyDTO = z.infer<typeof adminCronRunBodySchema>;

export const listCronRunsQuerySchema = pagingSchema.extend({
  jobName: cronJobNameSchema.optional(),
  status: cronRunStatusSchema.optional(),
  from: optionalIsoDateSchema,
  to: optionalIsoDateSchema,
});

export type ListCronRunsQueryDTO = z.infer<typeof listCronRunsQuerySchema>;

export const cronRunItemSchema = z.object({
  id: z.string().min(1),
  jobName: cronJobNameSchema,
  windowKey: z.string().min(1),
  status: cronRunStatusSchema,
  startedAt: z.string().datetime({ offset: true }),
  finishedAt: z.string().datetime({ offset: true }).nullable(),
  requestId: z.string().nullable(),
  stats: z.unknown().nullable(),
  error: z.string().nullable(),
});

export type CronRunItemDTO = z.infer<typeof cronRunItemSchema>;
