import { ArticleStatus, Prisma, type PrismaClient } from "@prisma/client";
import { adminArticleDetailSchema, adminArticleRevisionItemSchema } from "@/contracts";
import type { AdminArticleDetailDTO } from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { normalizeAuthor, normalizeFigure } from "@/lib/content/contractNormalization";
import { updateArticleSearchText } from "@/lib/search-index";

type DbClient = PrismaClient | Prisma.TransactionClient;

const articleSnapshotSelect = {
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
} satisfies Prisma.ArticleSelect;

type ArticleSnapshotRecord = Prisma.ArticleGetPayload<{
  select: typeof articleSnapshotSelect;
}>;

export interface RevisionActorContext {
  actorRole?: string | null;
  actorUserId?: string | null;
}

function toStatus(status: string): ArticleStatus {
  const upper = status.toUpperCase();
  if (upper === "DRAFT") return ArticleStatus.DRAFT;
  if (upper === "SCHEDULED") return ArticleStatus.SCHEDULED;
  if (upper === "PUBLISHED") return ArticleStatus.PUBLISHED;
  if (upper === "ARCHIVED") return ArticleStatus.ARCHIVED;
  throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `Unknown article status: ${status}`);
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toInputJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function mapSnapshot(record: ArticleSnapshotRecord): AdminArticleDetailDTO {
  const normalizedCover = normalizeFigure(record.coverAsset);

  const snapshot = {
    id: record.id,
    slug: record.slug,
    title: record.title,
    dek: record.dek ?? null,
    status: record.status.toLowerCase(),
    coverAssetId: record.coverAssetId ?? null,
    publishedAt: record.publishedAt?.toISOString() ?? null,
    scheduledAt: record.scheduledAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    blocks: Array.isArray(record.blocks) ? record.blocks : [],
    cover: record.coverAsset && normalizedCover
      ? {
          id: record.coverAsset.id,
          url: normalizedCover.url,
          alt: normalizedCover.alt,
          caption: normalizedCover.caption,
          credit: normalizedCover.credit,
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
  };
  return adminArticleDetailSchema.parse(snapshot);
}

async function getArticleSnapshotOrThrow(db: DbClient, articleId: string) {
  const record = await db.article.findUnique({
    where: { id: articleId },
    select: articleSnapshotSelect,
  });
  if (!record) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${articleId}`);
  }
  return mapSnapshot(record);
}

async function assertSlugAvailable(
  db: DbClient,
  articleId: string,
  slug: string,
) {
  const existing = await db.article.findFirst({
    where: {
      slug,
      NOT: { id: articleId },
    },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(API_ERROR_CODE.CONFLICT, `Slug already exists: ${slug}`);
  }
}

async function syncTagsFromSnapshot(
  db: DbClient,
  articleId: string,
  tags: AdminArticleDetailDTO["tags"],
) {
  await db.articleTag.deleteMany({
    where: { articleId },
  });

  for (const tag of tags) {
    const slug = slugify(tag.slug || tag.name);
    if (!slug) {
      continue;
    }

    const tagRecord = await db.tag.upsert({
      where: { slug },
      update: { name: tag.name.trim() || slug },
      create: {
        slug,
        name: tag.name.trim() || slug,
      },
      select: { id: true },
    });

    await db.articleTag.create({
      data: {
        articleId,
        tagId: tagRecord.id,
      },
    });
  }
}

async function syncAuthorsFromSnapshot(
  db: DbClient,
  articleId: string,
  authors: AdminArticleDetailDTO["authors"],
) {
  await db.articleAuthor.deleteMany({
    where: { articleId },
  });

  const sorted = authors.slice().sort((a, b) => a.order - b.order);
  for (const [index, author] of sorted.entries()) {
    const slug = slugify(author.slug || author.name);
    if (!slug || !author.name.trim()) {
      continue;
    }

    const authorRecord = await db.author.upsert({
      where: { slug },
      update: {
        name: author.name.trim(),
        bio: author.bio?.trim() ?? null,
      },
      create: {
        slug,
        name: author.name.trim(),
        bio: author.bio?.trim() ?? null,
      },
      select: { id: true },
    });

    await db.articleAuthor.create({
      data: {
        articleId,
        authorId: authorRecord.id,
        order: index,
        role: author.role?.trim() || "author",
      },
    });
  }
}

export async function createArticleRevision(
  db: DbClient,
  input: {
    articleId: string;
    reason?: string | null;
    snapshot: unknown;
    actorRole?: string | null;
    actorUserId?: string | null;
  },
) {
  const snapshot = adminArticleDetailSchema.parse(input.snapshot);
  const latest = await db.articleRevision.findFirst({
    where: { articleId: input.articleId },
    orderBy: [{ revision: "desc" }],
    select: { revision: true },
  });

  return db.articleRevision.create({
    data: {
      articleId: input.articleId,
      revision: (latest?.revision ?? 0) + 1,
      reason: input.reason ?? null,
      snapshot: toInputJson(snapshot),
      actorRole: input.actorRole ?? null,
      actorUserId: input.actorUserId ?? null,
    },
    select: {
      id: true,
      revision: true,
      reason: true,
      createdAt: true,
      actorRole: true,
      actorUserId: true,
    },
  });
}

export async function createArticleRevisionFromCurrent(
  db: DbClient,
  articleId: string,
  reason: string,
  actor?: RevisionActorContext,
) {
  const snapshot = await getArticleSnapshotOrThrow(db, articleId);
  return createArticleRevision(db, {
    articleId,
    reason,
    snapshot,
    actorRole: actor?.actorRole,
    actorUserId: actor?.actorUserId,
  });
}

export async function listArticleRevisions(
  db: DbClient,
  articleId: string,
  input: { page: number; pageSize: number },
) {
  const totalItems = await db.articleRevision.count({
    where: { articleId },
  });
  const totalPages = Math.max(1, Math.ceil(totalItems / input.pageSize));
  const page = Math.min(input.page, totalPages);

  const rows = await db.articleRevision.findMany({
    where: { articleId },
    orderBy: [{ revision: "desc" }],
    skip: (page - 1) * input.pageSize,
    take: input.pageSize,
    select: {
      id: true,
      revision: true,
      reason: true,
      actorRole: true,
      actorUserId: true,
      createdAt: true,
    },
  });

  const items = rows.map((row) =>
    adminArticleRevisionItemSchema.parse({
      id: row.id,
      revision: row.revision,
      reason: row.reason,
      actorRole: row.actorRole,
      actorUserId: row.actorUserId,
      createdAt: row.createdAt.toISOString(),
    }),
  );

  const pageInfo: ApiPageInfo = {
    page,
    pageSize: input.pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };

  return { items, pageInfo };
}

export async function getArticleRevisionOrThrow(
  db: DbClient,
  articleId: string,
  revision: number,
) {
  const row = await db.articleRevision.findUnique({
    where: {
      articleId_revision: {
        articleId,
        revision,
      },
    },
    select: {
      id: true,
      revision: true,
      reason: true,
      actorRole: true,
      actorUserId: true,
      createdAt: true,
      snapshot: true,
    },
  });

  if (!row) {
    throw new ApiError(
      API_ERROR_CODE.NOT_FOUND,
      `Revision not found: ${articleId}#${revision}`,
    );
  }

  const snapshot = adminArticleDetailSchema.parse(row.snapshot ?? {});

  return {
    id: row.id,
    revision: row.revision,
    reason: row.reason,
    actorRole: row.actorRole,
    actorUserId: row.actorUserId,
    createdAt: row.createdAt.toISOString(),
    snapshot,
  };
}

export async function rollbackArticleToRevision(
  db: DbClient,
  input: {
    articleId: string;
    revision: number;
    actor?: RevisionActorContext;
  },
) {
  const revision = await getArticleRevisionOrThrow(db, input.articleId, input.revision);
  const snapshot = adminArticleDetailSchema.parse(revision.snapshot);

  await assertSlugAvailable(db, input.articleId, snapshot.slug);

  await db.article.update({
    where: { id: input.articleId },
    data: {
      slug: snapshot.slug,
      title: snapshot.title,
      dek: snapshot.dek,
      status: toStatus(snapshot.status),
      publishedAt: snapshot.publishedAt ? new Date(snapshot.publishedAt) : null,
      scheduledAt: snapshot.scheduledAt ? new Date(snapshot.scheduledAt) : null,
      coverAssetId: snapshot.coverAssetId,
      blocks: toInputJson(snapshot.blocks),
    },
    select: { id: true },
  });

  await syncTagsFromSnapshot(db, input.articleId, snapshot.tags);
  await syncAuthorsFromSnapshot(db, input.articleId, snapshot.authors);
  await updateArticleSearchText(db, input.articleId);

  const updated = await getArticleSnapshotOrThrow(db, input.articleId);
  await createArticleRevision(db, {
    articleId: input.articleId,
    reason: "rollback",
    snapshot: updated,
    actorRole: input.actor?.actorRole ?? null,
    actorUserId: input.actor?.actorUserId ?? null,
  });

  return {
    article: updated,
    rolledBackTo: revision.revision,
  };
}
