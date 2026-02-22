import { ArticleStatus, Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import {
  adminArticleDetailSchema,
  adminArticleListItemSchema,
  articleDetailSchema,
  blockSchema,
  type AdminArticleDetailDTO,
  type AdminArticleListQueryDTO,
  type AdminArticleRevisionListQueryDTO,
  type ArticleDetailDTO,
  type BlockDTO,
} from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import {
  normalizeAuthor,
  normalizeFigure,
  normalizeSummary,
} from "@/lib/content/contractNormalization";
import {
  createArticleRevision,
  getArticleRevisionOrThrow,
  listArticleRevisions,
  rollbackArticleToRevision,
  type RevisionActorContext,
} from "@/lib/publishing/revisions";
import {
  buildArticlePreviewUrl,
  createPreviewToken,
  verifyPreviewToken,
  type PreviewTokenActorContext,
} from "@/lib/publishing/previewTokens";
import { updateArticleSearchText } from "@/lib/search-index";

type DbClient = PrismaClient | Prisma.TransactionClient;

const tagInputSchema = z.string().min(1).max(120);

const authorInputSchema = z
  .object({
    slug: z.string().min(1).max(120),
    name: z.string().min(1).max(120).optional(),
    bio: z.string().min(1).max(2000).optional(),
    role: z.string().min(1).max(120).optional(),
  })
  .strict();

export const adminArticleIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const createAdminArticleBodySchema = z
  .object({
    title: z.string().min(1).max(240),
    slug: z.string().min(1).max(240).optional(),
    dek: z.string().max(5000).optional(),
    coverAssetId: z.string().min(1).nullable().optional(),
    blocks: z.array(blockSchema).optional(),
    tags: z.array(tagInputSchema).optional(),
    authors: z.array(authorInputSchema).optional(),
  })
  .strict();

export const patchAdminArticleBodySchema = z
  .object({
    title: z.string().min(1).max(240).optional(),
    slug: z.string().min(1).max(240).optional(),
    dek: z.string().max(5000).optional(),
    coverAssetId: z.string().min(1).nullable().optional(),
    blocks: z.array(blockSchema).optional(),
    tags: z.array(tagInputSchema).optional(),
    authors: z.array(authorInputSchema).optional(),
  })
  .strict()
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    "At least one field must be provided.",
  );

export const scheduleArticleBodySchema = z
  .object({
    scheduledAt: z.string().datetime({ offset: true }).nullable(),
  })
  .strict();

const articleAdminSelect = {
  id: true,
  slug: true,
  title: true,
  dek: true,
  status: true,
  coverAssetId: true,
  publishedAt: true,
  scheduledAt: true,
  createdAt: true,
  updatedAt: true,
  blocks: true,
  coverAsset: {
    select: {
      id: true,
      url: true,
      alt: true,
      caption: true,
      credit: true,
      width: true,
      height: true,
    },
  },
  tags: {
    select: {
      tag: {
        select: {
          slug: true,
          name: true,
        },
      },
    },
  },
  authors: {
    orderBy: [{ order: "asc" }],
    select: {
      order: true,
      role: true,
      author: {
        select: {
          slug: true,
          name: true,
          bio: true,
        },
      },
    },
  },
  magazineCurations: {
    orderBy: [{ order: "asc" }],
    take: 1,
    select: {
      magazine: {
        select: {
          slug: true,
          title: true,
        },
      },
    },
  },
} satisfies Prisma.ArticleSelect;

type AdminArticleRecord = Prisma.ArticleGetPayload<{
  select: typeof articleAdminSelect;
}>;

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeSlug(slugOrTitle: string) {
  const normalized = slugify(slugOrTitle);
  if (!normalized) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid slug.");
  }
  return normalized;
}

function normalizeTagNames(tagNames: string[]) {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const rawTag of tagNames) {
    const name = rawTag.trim();
    if (!name) {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Tag cannot be empty.");
    }

    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }

  return result;
}

function parseBlocks(blocks: Prisma.JsonValue | null): BlockDTO[] {
  const parsed = z.array(blockSchema).safeParse(blocks ?? []);
  if (!parsed.success) {
    return [];
  }
  return parsed.data;
}

function toAdminStatus(status: ArticleStatus) {
  if (status === ArticleStatus.DRAFT) return "draft";
  if (status === ArticleStatus.SCHEDULED) return "scheduled";
  if (status === ArticleStatus.PUBLISHED) return "published";
  return "archived";
}

function toArticleStatus(status: string): ArticleStatus {
  const upper = status.trim().toUpperCase();
  if (upper === "DRAFT") return ArticleStatus.DRAFT;
  if (upper === "SCHEDULED") return ArticleStatus.SCHEDULED;
  if (upper === "PUBLISHED") return ArticleStatus.PUBLISHED;
  if (upper === "ARCHIVED") return ArticleStatus.ARCHIVED;
  throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `Unsupported status: ${status}`);
}

function mapAdminArticle(record: AdminArticleRecord): AdminArticleDetailDTO {
  const normalizedCover = normalizeFigure(record.coverAsset);

  return adminArticleDetailSchema.parse({
    id: record.id,
    slug: record.slug,
    title: record.title,
    dek: record.dek ?? null,
    status: toAdminStatus(record.status),
    coverAssetId: record.coverAssetId ?? null,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    scheduledAt: record.scheduledAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    blocks: parseBlocks(record.blocks),
    cover: record.coverAsset && normalizedCover
      ? {
          id: record.coverAsset.id,
          url: normalizedCover.url,
          alt: normalizedCover.alt,
          caption: normalizedCover.caption,
          credit: normalizedCover.credit,
          width: record.coverAsset.width ?? undefined,
          height: record.coverAsset.height ?? undefined,
        }
      : null,
    tags: record.tags.map((tagLink) => ({
      slug: tagLink.tag.slug,
      name: tagLink.tag.name,
    })),
    authors: record.authors.map((authorLink) => ({
      ...normalizeAuthor(authorLink.author),
      role: authorLink.role ?? undefined,
      order: authorLink.order,
    })),
  });
}

function mapAdminArticleListItem(record: AdminArticleRecord) {
  return adminArticleListItemSchema.parse({
    id: record.id,
    slug: record.slug,
    title: record.title,
    dek: record.dek ?? null,
    status: toAdminStatus(record.status),
    publishedAt: record.publishedAt?.toISOString() ?? null,
    scheduledAt: record.scheduledAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  });
}

function mapPublicArticleDetail(record: AdminArticleRecord): ArticleDetailDTO {
  const tags = record.tags
    .map((tagLink) => tagLink.tag.name.trim())
    .filter((value) => value.length > 0);

  return articleDetailSchema.parse({
    slug: record.slug,
    title: record.title,
    summary: normalizeSummary(record.dek),
    publishedAt: (record.publishedAt ?? record.createdAt).toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    cover: normalizeFigure(record.coverAsset),
    tags,
    author: normalizeAuthor(record.authors[0]?.author),
    magazine: record.magazineCurations[0]?.magazine
      ? {
          slug: record.magazineCurations[0].magazine.slug,
          title: record.magazineCurations[0].magazine.title,
        }
      : undefined,
    blocks: parseBlocks(record.blocks),
  });
}

function assertCanPublish(current: ArticleStatus) {
  if (current === ArticleStatus.ARCHIVED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Invalid state transition: archived -> published is not allowed.",
    );
  }
  if (current === ArticleStatus.PUBLISHED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Article is already published.",
    );
  }
}

function assertCanSchedule(current: ArticleStatus) {
  if (current === ArticleStatus.ARCHIVED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Invalid state transition: archived -> scheduled is not allowed.",
    );
  }
}

function assertCanArchive(current: ArticleStatus) {
  if (current === ArticleStatus.ARCHIVED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Article is already archived.",
    );
  }
}

function assertCanUnpublish(current: ArticleStatus) {
  if (current === ArticleStatus.ARCHIVED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Invalid state transition: archived -> draft is not allowed.",
    );
  }
  if (current === ArticleStatus.DRAFT) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Article is already in draft status.",
    );
  }
}

async function assertCoverAssetExists(
  db: DbClient,
  coverAssetId: string | null | undefined,
) {
  if (coverAssetId === undefined || coverAssetId === null) {
    return;
  }

  const asset = await db.asset.findUnique({
    where: { id: coverAssetId },
    select: { id: true },
  });

  if (!asset) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `coverAssetId not found: ${coverAssetId}`,
    );
  }
}

async function assertSlugAvailable(db: DbClient, slug: string, excludeId?: string) {
  const existing = await db.article.findFirst({
    where: {
      slug,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ApiError(API_ERROR_CODE.CONFLICT, `Slug already exists: ${slug}`);
  }
}

async function syncTags(db: DbClient, articleId: string, inputTags: string[]) {
  const tags = normalizeTagNames(inputTags);

  await db.articleTag.deleteMany({
    where: { articleId },
  });

  for (const name of tags) {
    const slug = normalizeSlug(name);

    const tag = await db.tag.upsert({
      where: { slug },
      update: { name },
      create: { slug, name },
      select: { id: true },
    });

    await db.articleTag.create({
      data: {
        articleId,
        tagId: tag.id,
      },
    });
  }
}

async function syncAuthors(
  db: DbClient,
  articleId: string,
  inputAuthors: z.infer<typeof authorInputSchema>[],
) {
  await db.articleAuthor.deleteMany({
    where: { articleId },
  });

  for (const [index, inputAuthor] of inputAuthors.entries()) {
    const slug = normalizeSlug(inputAuthor.slug);
    const existing = await db.author.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!existing && !inputAuthor.name) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        `name is required when creating a new author: ${slug}`,
      );
    }

    const author = await db.author.upsert({
      where: { slug },
      update: {
        ...(inputAuthor.name ? { name: inputAuthor.name.trim() } : {}),
        ...(inputAuthor.bio !== undefined ? { bio: inputAuthor.bio.trim() } : {}),
      },
      create: {
        slug,
        name: inputAuthor.name!.trim(),
        bio: inputAuthor.bio?.trim() ?? null,
      },
      select: { id: true },
    });

    await db.articleAuthor.create({
      data: {
        articleId,
        authorId: author.id,
        order: index,
        role: inputAuthor.role?.trim() || "author",
      },
    });
  }
}

async function findArticleRecordByKey(db: DbClient, key: string) {
  const normalized = key.trim();
  if (!normalized) {
    return null;
  }

  const byId = await db.article.findUnique({
    where: { id: normalized },
    select: articleAdminSelect,
  });
  if (byId) {
    return byId;
  }

  return db.article.findUnique({
    where: { slug: normalized },
    select: articleAdminSelect,
  });
}

async function getAdminArticleRecordOrThrow(db: DbClient, key: string) {
  const article = await findArticleRecordByKey(db, key);
  if (!article) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${key}`);
  }
  return article;
}

export async function resolveArticleIdByKey(db: DbClient, key: string) {
  const article = await getAdminArticleRecordOrThrow(db, key);
  return article.id;
}

export async function getAdminArticleByKey(key: string) {
  const article = await getAdminArticleRecordOrThrow(prisma, key);
  return mapAdminArticle(article);
}

export async function listAdminArticles(query: AdminArticleListQueryDTO) {
  const where: Prisma.ArticleWhereInput = {};
  if (query.status) {
    where.status = toArticleStatus(query.status);
  }

  const keyword = query.q?.trim();
  if (keyword) {
    where.AND = [
      {
        OR: [
          { title: { contains: keyword } },
          { dek: { contains: keyword } },
          { slug: { contains: keyword } },
        ],
      },
    ];
  }

  const totalItems = await prisma.article.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.article.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: articleAdminSelect,
  });

  const items = rows.map((row) => mapAdminArticleListItem(row));
  const pageInfo: ApiPageInfo = {
    page,
    pageSize: query.pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };

  return { items, pageInfo };
}

export async function createAdminArticle(
  input: z.infer<typeof createAdminArticleBodySchema>,
  actor?: RevisionActorContext,
) {
  const normalizedSlug = normalizeSlug(input.slug ?? input.title);
  const normalizedBlocks = (input.blocks ?? []) as Prisma.InputJsonValue;

  const created = await prisma.$transaction(async (tx) => {
    await assertSlugAvailable(tx, normalizedSlug);
    await assertCoverAssetExists(tx, input.coverAssetId);

    const article = await tx.article.create({
      data: {
        title: input.title.trim(),
        slug: normalizedSlug,
        dek: input.dek?.trim() ?? null,
        status: ArticleStatus.DRAFT,
        coverAssetId: input.coverAssetId === undefined ? null : input.coverAssetId,
        blocks: normalizedBlocks,
      },
      select: { id: true },
    });

    if (input.tags) {
      await syncTags(tx, article.id, input.tags);
    }

    if (input.authors) {
      await syncAuthors(tx, article.id, input.authors);
    }

    await updateArticleSearchText(tx, article.id);
    const full = await getAdminArticleRecordOrThrow(tx, article.id);
    const mapped = mapAdminArticle(full);
    await createArticleRevision(tx, {
      articleId: article.id,
      reason: "create",
      snapshot: mapped,
      actorRole: actor?.actorRole ?? null,
      actorUserId: actor?.actorUserId ?? null,
    });
    return mapped;
  });

  return created;
}

export async function updateAdminArticle(
  key: string,
  input: z.infer<typeof patchAdminArticleBodySchema>,
  actor?: RevisionActorContext,
) {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await getAdminArticleRecordOrThrow(tx, key);
    const data: Prisma.ArticleUncheckedUpdateInput = {};

    if (input.slug !== undefined) {
      const normalizedSlug = normalizeSlug(input.slug);
      await assertSlugAvailable(tx, normalizedSlug, existing.id);
      data.slug = normalizedSlug;
    }

    if (input.title !== undefined) {
      data.title = input.title.trim();
    }

    if (input.dek !== undefined) {
      data.dek = input.dek.trim();
    }

    if (input.blocks !== undefined) {
      data.blocks = input.blocks as Prisma.InputJsonValue;
    }

    if (input.coverAssetId !== undefined) {
      await assertCoverAssetExists(tx, input.coverAssetId);
      data.coverAssetId = input.coverAssetId;
    }

    if (Object.keys(data).length > 0) {
      await tx.article.update({
        where: { id: existing.id },
        data,
        select: { id: true },
      });
    }

    if (input.tags !== undefined) {
      await syncTags(tx, existing.id, input.tags);
    }

    if (input.authors !== undefined) {
      await syncAuthors(tx, existing.id, input.authors);
    }

    await updateArticleSearchText(tx, existing.id);
    const full = await getAdminArticleRecordOrThrow(tx, existing.id);
    const mapped = mapAdminArticle(full);
    await createArticleRevision(tx, {
      articleId: existing.id,
      reason: "update",
      snapshot: mapped,
      actorRole: actor?.actorRole ?? null,
      actorUserId: actor?.actorUserId ?? null,
    });
    return mapped;
  });

  return updated;
}

export async function publishAdminArticle(
  key: string,
  actor?: RevisionActorContext,
) {
  const updated = await prisma.$transaction(async (tx) => {
    const article = await getAdminArticleRecordOrThrow(tx, key);
    assertCanPublish(article.status);

    await tx.article.update({
      where: { id: article.id },
      data: {
        status: ArticleStatus.PUBLISHED,
        publishedAt: new Date(),
        scheduledAt: null,
      },
      select: { id: true },
    });

    await updateArticleSearchText(tx, article.id);
    const full = await getAdminArticleRecordOrThrow(tx, article.id);
    const mapped = mapAdminArticle(full);
    await createArticleRevision(tx, {
      articleId: article.id,
      reason: "publish",
      snapshot: mapped,
      actorRole: actor?.actorRole ?? null,
      actorUserId: actor?.actorUserId ?? null,
    });
    return mapped;
  });

  return updated;
}

export async function unpublishAdminArticle(
  key: string,
  actor?: RevisionActorContext,
) {
  const updated = await prisma.$transaction(async (tx) => {
    const article = await getAdminArticleRecordOrThrow(tx, key);
    assertCanUnpublish(article.status);

    await tx.article.update({
      where: { id: article.id },
      data: {
        status: ArticleStatus.DRAFT,
        scheduledAt: null,
      },
      select: { id: true },
    });

    await updateArticleSearchText(tx, article.id);
    const full = await getAdminArticleRecordOrThrow(tx, article.id);
    const mapped = mapAdminArticle(full);
    await createArticleRevision(tx, {
      articleId: article.id,
      reason: "unpublish",
      snapshot: mapped,
      actorRole: actor?.actorRole ?? null,
      actorUserId: actor?.actorUserId ?? null,
    });
    return mapped;
  });

  return updated;
}

export async function scheduleAdminArticle(
  key: string,
  input: z.infer<typeof scheduleArticleBodySchema>,
  actor?: RevisionActorContext,
) {
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;

  const updated = await prisma.$transaction(async (tx) => {
    const article = await getAdminArticleRecordOrThrow(tx, key);
    assertCanSchedule(article.status);

    const nextStatus = scheduledAt ? ArticleStatus.SCHEDULED : ArticleStatus.DRAFT;
    const revisionReason = scheduledAt ? "schedule" : "unschedule";

    await tx.article.update({
      where: { id: article.id },
      data: {
        status: nextStatus,
        scheduledAt,
      },
      select: { id: true },
    });

    await updateArticleSearchText(tx, article.id);
    const full = await getAdminArticleRecordOrThrow(tx, article.id);
    const mapped = mapAdminArticle(full);
    await createArticleRevision(tx, {
      articleId: article.id,
      reason: revisionReason,
      snapshot: mapped,
      actorRole: actor?.actorRole ?? null,
      actorUserId: actor?.actorUserId ?? null,
    });
    return mapped;
  });

  return updated;
}

export async function archiveAdminArticle(
  key: string,
  actor?: RevisionActorContext,
) {
  const updated = await prisma.$transaction(async (tx) => {
    const article = await getAdminArticleRecordOrThrow(tx, key);
    assertCanArchive(article.status);

    await tx.article.update({
      where: { id: article.id },
      data: {
        status: ArticleStatus.ARCHIVED,
        scheduledAt: null,
      },
      select: { id: true },
    });

    await updateArticleSearchText(tx, article.id);
    const full = await getAdminArticleRecordOrThrow(tx, article.id);
    const mapped = mapAdminArticle(full);
    await createArticleRevision(tx, {
      articleId: article.id,
      reason: "archive",
      snapshot: mapped,
      actorRole: actor?.actorRole ?? null,
      actorUserId: actor?.actorUserId ?? null,
    });
    return mapped;
  });

  return updated;
}

export async function listAdminArticleRevisionsByKey(
  key: string,
  query: AdminArticleRevisionListQueryDTO,
) {
  const article = await getAdminArticleRecordOrThrow(prisma, key);
  return listArticleRevisions(prisma, article.id, query);
}

export async function getAdminArticleRevisionByKey(
  key: string,
  revision: number,
) {
  const article = await getAdminArticleRecordOrThrow(prisma, key);
  return getArticleRevisionOrThrow(prisma, article.id, revision);
}

export async function rollbackAdminArticleByKey(
  key: string,
  revision: number,
  actor?: RevisionActorContext,
) {
  return prisma.$transaction(async (tx) => {
    const article = await getAdminArticleRecordOrThrow(tx, key);
    return rollbackArticleToRevision(tx, {
      articleId: article.id,
      revision,
      actor,
    });
  });
}

export async function createAdminArticlePreviewTokenByKey(
  key: string,
  options: { ttlMinutes?: number },
  actor?: PreviewTokenActorContext,
) {
  return prisma.$transaction(async (tx) => {
    const article = await getAdminArticleRecordOrThrow(tx, key);
    const tokenRecord = await createPreviewToken(tx, {
      articleId: article.id,
      ttlMinutes: options.ttlMinutes,
      actor,
    });

    return {
      token: tokenRecord.token,
      expiresAt: tokenRecord.expiresAt.toISOString(),
      previewUrl: buildArticlePreviewUrl(article.slug, tokenRecord.token),
      slug: article.slug,
    };
  });
}

export async function getPreviewArticleBySlugAndToken(
  slug: string,
  token: string,
) {
  const article = await prisma.$transaction(async (tx) => {
    const record = await tx.article.findUnique({
      where: { slug },
      select: articleAdminSelect,
    });

    if (!record) {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${slug}`);
    }

    await verifyPreviewToken(tx, {
      articleId: record.id,
      token,
    });

    return mapPublicArticleDetail(record);
  });

  return article;
}

export async function publishDueScheduledArticles(
  now: Date,
  actor?: RevisionActorContext,
) {
  return prisma.$transaction(async (tx) => {
    const dueArticles = await tx.article.findMany({
      where: {
        status: ArticleStatus.SCHEDULED,
        scheduledAt: {
          lte: now,
        },
      },
      orderBy: [{ scheduledAt: "asc" }],
      select: {
        id: true,
      },
      take: 50,
    });

    for (const article of dueArticles) {
      await tx.article.update({
        where: { id: article.id },
        data: {
          status: ArticleStatus.PUBLISHED,
          publishedAt: now,
          scheduledAt: null,
        },
        select: { id: true },
      });

      await updateArticleSearchText(tx, article.id);
      const full = await getAdminArticleRecordOrThrow(tx, article.id);
      const mapped = mapAdminArticle(full);
      await createArticleRevision(tx, {
        articleId: article.id,
        reason: "auto_publish",
        snapshot: mapped,
        actorRole: actor?.actorRole ?? null,
        actorUserId: actor?.actorUserId ?? null,
      });
    }

    return {
      now: now.toISOString(),
      publishedCount: dueArticles.length,
    };
  });
}
