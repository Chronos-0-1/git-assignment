import { z } from "zod";
import { blockSchema, figureSchema } from "./content";

export const adminArticleStatusSchema = z.enum([
  "draft",
  "scheduled",
  "published",
  "archived",
]);

export type AdminArticleStatusDTO = z.infer<typeof adminArticleStatusSchema>;

export const adminArticleListQuerySchema = z
  .object({
    status: adminArticleStatusSchema.optional(),
    q: z.string().min(1).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type AdminArticleListQueryDTO = z.infer<typeof adminArticleListQuerySchema>;

export const adminArticleKeyParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export type AdminArticleKeyParamsDTO = z.infer<typeof adminArticleKeyParamsSchema>;

const adminArticleAuthorSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  bio: z.string().min(1).optional(),
  role: z.string().min(1).optional(),
  order: z.number().int().min(0),
});

const adminArticleTagSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
});

export const adminArticleListItemSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  dek: z.string().nullable(),
  status: adminArticleStatusSchema,
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  scheduledAt: z.string().datetime({ offset: true }).nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
});

export type AdminArticleListItemDTO = z.infer<typeof adminArticleListItemSchema>;

export const adminArticleDetailSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  dek: z.string().nullable(),
  status: adminArticleStatusSchema,
  coverAssetId: z.string().nullable(),
  publishedAt: z.string().datetime({ offset: true }).nullable(),
  scheduledAt: z.string().datetime({ offset: true }).nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  blocks: z.array(blockSchema),
  cover: figureSchema.extend({ id: z.string().min(1).optional() }).nullable(),
  tags: z.array(adminArticleTagSchema),
  authors: z.array(adminArticleAuthorSchema),
});

export type AdminArticleDetailDTO = z.infer<typeof adminArticleDetailSchema>;

export const adminArticleRevisionListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type AdminArticleRevisionListQueryDTO = z.infer<
  typeof adminArticleRevisionListQuerySchema
>;

export const adminArticleRevisionItemSchema = z.object({
  id: z.string().min(1),
  revision: z.number().int().min(1),
  reason: z.string().nullable(),
  actorRole: z.string().nullable(),
  actorUserId: z.string().nullable(),
  createdAt: z.string().datetime({ offset: true }),
});

export type AdminArticleRevisionItemDTO = z.infer<typeof adminArticleRevisionItemSchema>;

export const adminArticleRevisionDetailSchema = adminArticleRevisionItemSchema.extend({
  snapshot: z.unknown(),
});

export type AdminArticleRevisionDetailDTO = z.infer<
  typeof adminArticleRevisionDetailSchema
>;

export const adminArticleRollbackBodySchema = z
  .object({
    revision: z.coerce.number().int().min(1),
  })
  .strict();

export type AdminArticleRollbackBodyDTO = z.infer<typeof adminArticleRollbackBodySchema>;

export const adminArticlePreviewTokenBodySchema = z
  .object({
    ttlMinutes: z.coerce.number().int().min(1).max(60 * 24).optional(),
  })
  .strict()
  .default({});

export type AdminArticlePreviewTokenBodyDTO = z.infer<
  typeof adminArticlePreviewTokenBodySchema
>;
