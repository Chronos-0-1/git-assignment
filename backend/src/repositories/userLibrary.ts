import { ArticleStatus, Prisma } from "@prisma/client";
import { articleCardSchema, type ArticleCardDTO } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { ApiPageInfo } from "@/lib/api-response";
import {
  normalizeAuthor,
  normalizeFigure,
  normalizeSummary,
} from "@/lib/content/contractNormalization";
import { prisma } from "@/lib/prisma";

const articleCardAssetSelect = {
  url: true,
  alt: true,
  caption: true,
  credit: true,
} satisfies Prisma.AssetSelect;

const articleCardSelect = {
  slug: true,
  title: true,
  dek: true,
  publishedAt: true,
  createdAt: true,
  coverAsset: {
    select: articleCardAssetSelect,
  },
  authors: {
    orderBy: [{ order: "asc" }],
    take: 1,
    select: {
      author: {
        select: {
          slug: true,
          name: true,
        },
      },
    },
  },
  tags: {
    select: {
      tag: {
        select: {
          name: true,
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
        },
      },
    },
  },
} satisfies Prisma.ArticleSelect;

type ArticleCardRow = Prisma.ArticleGetPayload<{
  select: typeof articleCardSelect;
}>;

export interface BookmarkListItem {
  article: ArticleCardDTO;
  bookmarkedAt: string;
}

export interface ReadingListItem {
  article: ArticleCardDTO;
  progress: number;
  lastReadAt: string;
}

export interface PaginatedResult<TItem> {
  items: TItem[];
  pageInfo: ApiPageInfo;
}

interface PaginationInput {
  page: number;
  pageSize: number;
}

interface UpsertReadingProgressInput {
  userId: string;
  slug: string;
  progress: number;
  meta?: Prisma.InputJsonObject;
  setMeta: boolean;
}

function toPageInfo(totalItems: number, page: number, pageSize: number): ApiPageInfo {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);

  return {
    page: currentPage,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: currentPage < totalPages,
    hasPreviousPage: currentPage > 1,
  };
}

function clampProgress(progress: number) {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  return progress;
}

function mapArticleCard(row: ArticleCardRow): ArticleCardDTO {
  const tags = row.tags
    .map((tagLink) => tagLink.tag.name.trim())
    .filter((value) => value.length > 0);

  return articleCardSchema.parse({
    slug: row.slug,
    title: row.title,
    summary: normalizeSummary(row.dek),
    publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
    cover: normalizeFigure(row.coverAsset),
    tags,
    author: normalizeAuthor(row.authors[0]?.author),
    magazineSlug: row.magazineCurations[0]?.magazine.slug,
  });
}

async function findPublishedArticleBySlug(slug: string) {
  return prisma.article.findFirst({
    where: {
      slug,
      status: ArticleStatus.PUBLISHED,
    },
    select: {
      id: true,
    },
  });
}

async function findArticleIdBySlug(slug: string) {
  return prisma.article.findUnique({
    where: { slug },
    select: { id: true },
  });
}

export async function listBookmarksByUserId(
  userId: string,
  pagination: PaginationInput,
): Promise<PaginatedResult<BookmarkListItem>> {
  const where: Prisma.BookmarkWhereInput = {
    userId,
    article: {
      status: ArticleStatus.PUBLISHED,
    },
  };

  const [totalItems, rows] = await Promise.all([
    prisma.bookmark.count({ where }),
    prisma.bookmark.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      select: {
        createdAt: true,
        article: {
          select: articleCardSelect,
        },
      },
    }),
  ]);

  const pageInfo = toPageInfo(totalItems, pagination.page, pagination.pageSize);
  const currentPage = pageInfo.page;
  const currentRows =
    currentPage === pagination.page
      ? rows
      : await prisma.bookmark.findMany({
          where,
          orderBy: [{ createdAt: "desc" }],
          skip: (currentPage - 1) * pagination.pageSize,
          take: pagination.pageSize,
          select: {
            createdAt: true,
            article: {
              select: articleCardSelect,
            },
          },
        });

  return {
    items: currentRows.map((row) => ({
      article: mapArticleCard(row.article),
      bookmarkedAt: row.createdAt.toISOString(),
    })),
    pageInfo,
  };
}

export async function addBookmarkBySlug(userId: string, slug: string) {
  const article = await findPublishedArticleBySlug(slug);
  if (!article) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${slug}`);
  }

  await prisma.bookmark.upsert({
    where: {
      userId_articleId: {
        userId,
        articleId: article.id,
      },
    },
    create: {
      userId,
      articleId: article.id,
    },
    update: {},
    select: { id: true },
  });
}

export async function removeBookmarkBySlug(userId: string, slug: string) {
  const article = await findArticleIdBySlug(slug);
  if (!article) {
    return;
  }

  await prisma.bookmark.deleteMany({
    where: {
      userId,
      articleId: article.id,
    },
  });
}

export async function listReadingProgressByUserId(
  userId: string,
  pagination: PaginationInput,
): Promise<PaginatedResult<ReadingListItem>> {
  const where: Prisma.ReadingProgressWhereInput = {
    userId,
    article: {
      status: ArticleStatus.PUBLISHED,
    },
  };

  const [totalItems, rows] = await Promise.all([
    prisma.readingProgress.count({ where }),
    prisma.readingProgress.findMany({
      where,
      orderBy: [{ lastReadAt: "desc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      select: {
        progress: true,
        lastReadAt: true,
        article: {
          select: articleCardSelect,
        },
      },
    }),
  ]);

  const pageInfo = toPageInfo(totalItems, pagination.page, pagination.pageSize);
  const currentPage = pageInfo.page;
  const currentRows =
    currentPage === pagination.page
      ? rows
      : await prisma.readingProgress.findMany({
          where,
          orderBy: [{ lastReadAt: "desc" }],
          skip: (currentPage - 1) * pagination.pageSize,
          take: pagination.pageSize,
          select: {
            progress: true,
            lastReadAt: true,
            article: {
              select: articleCardSelect,
            },
          },
        });

  return {
    items: currentRows.map((row) => ({
      article: mapArticleCard(row.article),
      progress: clampProgress(row.progress),
      lastReadAt: row.lastReadAt.toISOString(),
    })),
    pageInfo,
  };
}

export async function upsertReadingProgressBySlug(input: UpsertReadingProgressInput) {
  const article = await findPublishedArticleBySlug(input.slug);
  if (!article) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${input.slug}`);
  }

  const nextProgress = clampProgress(input.progress);
  const now = new Date();

  const updateData: Prisma.ReadingProgressUpdateInput = {
    progress: nextProgress,
    lastReadAt: now,
  };

  if (input.setMeta) {
    updateData.meta = input.meta ?? Prisma.JsonNull;
  }

  await prisma.readingProgress.upsert({
    where: {
      userId_articleId: {
        userId: input.userId,
        articleId: article.id,
      },
    },
    create: {
      userId: input.userId,
      articleId: article.id,
      progress: nextProgress,
      lastReadAt: now,
      meta: input.meta ?? undefined,
    },
    update: updateData,
    select: { id: true },
  });
}

export async function listContinueReadingByUserId(userId: string, limit = 6) {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 20);

  const rows = await prisma.readingProgress.findMany({
    where: {
      userId,
      progress: {
        gt: 0,
        lt: 1,
      },
      article: {
        status: ArticleStatus.PUBLISHED,
      },
    },
    orderBy: [{ lastReadAt: "desc" }],
    take: safeLimit,
    select: {
      progress: true,
      lastReadAt: true,
      article: {
        select: articleCardSelect,
      },
    },
  });

  return rows.map((row) => ({
    article: mapArticleCard(row.article),
    progress: clampProgress(row.progress),
    lastReadAt: row.lastReadAt.toISOString(),
  }));
}
