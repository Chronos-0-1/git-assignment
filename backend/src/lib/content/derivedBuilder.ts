import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { blockSchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { buildArticleSearchText } from "@/lib/searchText";
import { extractFiguresFromBlocks } from "@/lib/content/extractFigures";
import { hashBlocks } from "@/lib/content/hash";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const articleDerivedSourceSelect = {
  id: true,
  slug: true,
  title: true,
  dek: true,
  blocks: true,
  blocksHash: true,
  searchText: true,
  derivedUpdatedAt: true,
  tags: {
    select: {
      tag: {
        select: {
          name: true,
        },
      },
    },
  },
  authors: {
    orderBy: [{ order: "asc" }],
    select: {
      author: {
        select: {
          name: true,
        },
      },
    },
  },
} satisfies Prisma.ArticleSelect;

const articleIdentitySelect = {
  id: true,
  slug: true,
} satisfies Prisma.ArticleSelect;

export interface RebuildDerivedOptions {
  force?: boolean;
}

export interface RebuildDerivedResult {
  articleId: string;
  slug: string;
  updated: boolean;
  figuresCount: number;
  blocksHash: string;
}

function hasText(value: string | null | undefined) {
  return !!value && value.trim().length > 0;
}

function normalizeText(value: string | null | undefined) {
  return hasText(value) ? value!.trim() : undefined;
}

async function findArticleIdentityByKey(db: DbClient, key: string) {
  const byId = await db.article.findUnique({
    where: { id: key },
    select: articleIdentitySelect,
  });

  if (byId) {
    return byId;
  }

  return db.article.findUnique({
    where: { slug: key },
    select: articleIdentitySelect,
  });
}

export async function resolveArticleIdentityOrThrow(db: DbClient, key: string) {
  const article = await findArticleIdentityByKey(db, key);
  if (!article) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${key}`);
  }
  return article;
}

export async function getArticleBlocksByKeyOrThrow(db: DbClient, key: string) {
  const identity = await resolveArticleIdentityOrThrow(db, key);
  const article = await db.article.findUnique({
    where: { id: identity.id },
    select: {
      id: true,
      slug: true,
      blocks: true,
    },
  });

  if (!article) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${key}`);
  }

  return article;
}

async function upsertFigureAsset(
  db: DbClient,
  figure: {
    assetUrl: string;
    alt?: string;
    caption?: string;
    credit?: string;
  },
) {
  const existing = await db.asset.findUnique({
    where: { url: figure.assetUrl },
    select: {
      id: true,
      alt: true,
      caption: true,
      credit: true,
    },
  });

  if (!existing) {
    const created = await db.asset.create({
      data: {
        url: figure.assetUrl,
        alt: normalizeText(figure.alt) ?? "(missing alt)",
        caption: normalizeText(figure.caption) ?? null,
        credit: normalizeText(figure.credit) ?? null,
      },
      select: {
        id: true,
      },
    });
    return created.id;
  }

  const updateData: Prisma.AssetUpdateInput = {};
  if (!hasText(existing.alt) && hasText(figure.alt)) {
    updateData.alt = figure.alt!.trim();
  }
  if (!existing.caption && hasText(figure.caption)) {
    updateData.caption = figure.caption!.trim();
  }
  if (!existing.credit && hasText(figure.credit)) {
    updateData.credit = figure.credit!.trim();
  }

  if (Object.keys(updateData).length > 0) {
    await db.asset.update({
      where: { id: existing.id },
      data: updateData,
      select: { id: true },
    });
  }

  return existing.id;
}

export async function rebuildArticleDerivedById(
  db: DbClient,
  articleId: string,
  options: RebuildDerivedOptions = {},
): Promise<RebuildDerivedResult> {
  const source = await db.article.findUnique({
    where: { id: articleId },
    select: articleDerivedSourceSelect,
  });

  if (!source) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${articleId}`);
  }

  const parsedBlocks = z.array(blockSchema).safeParse(source.blocks ?? []);
  if (!parsedBlocks.success) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Invalid article blocks: ${source.slug}`,
    );
  }

  const blocks = parsedBlocks.data;
  const nextBlocksHash = hashBlocks(blocks);
  const nextSearchText = buildArticleSearchText({
    title: source.title,
    dek: source.dek ?? "",
    tags: source.tags.map((link) => link.tag.name),
    authors: source.authors.map((link) => link.author.name),
    blocks,
  });

  const blocksChanged = source.blocksHash !== nextBlocksHash;
  const searchChanged = source.searchText !== nextSearchText;
  const shouldProcessFigures = options.force || blocksChanged;

  let figuresCount = 0;
  let updated = false;

  if (shouldProcessFigures) {
    const figures = extractFiguresFromBlocks(blocks);
    figuresCount = figures.length;

    const activeOrders: number[] = [];
    for (const figure of figures) {
      const assetId = await upsertFigureAsset(db, figure);
      activeOrders.push(figure.order);

      await db.articleFigure.upsert({
        where: {
          articleId_order: {
            articleId: source.id,
            order: figure.order,
          },
        },
        update: {
          assetId,
          alt: normalizeText(figure.alt) ?? "(missing alt)",
          caption: normalizeText(figure.caption) ?? null,
          credit: normalizeText(figure.credit) ?? null,
          blockType: figure.blockType,
        },
        create: {
          articleId: source.id,
          order: figure.order,
          assetId,
          alt: normalizeText(figure.alt) ?? "(missing alt)",
          caption: normalizeText(figure.caption) ?? null,
          credit: normalizeText(figure.credit) ?? null,
          blockType: figure.blockType,
        },
      });
    }

    if (activeOrders.length === 0) {
      await db.articleFigure.deleteMany({
        where: { articleId: source.id },
      });
    } else {
      await db.articleFigure.deleteMany({
        where: {
          articleId: source.id,
          order: {
            notIn: activeOrders,
          },
        },
      });
    }
  } else {
    figuresCount = await db.articleFigure.count({
      where: { articleId: source.id },
    });
  }

  const updateData: Prisma.ArticleUpdateInput = {};
  if (searchChanged) {
    updateData.searchText = nextSearchText;
    updateData.searchTextUpdatedAt = new Date();
  }
  if (blocksChanged || options.force) {
    updateData.blocksHash = nextBlocksHash;
  }
  if (searchChanged || blocksChanged || options.force) {
    updateData.derivedUpdatedAt = new Date();
  }

  if (Object.keys(updateData).length > 0) {
    await db.article.update({
      where: { id: source.id },
      data: updateData,
      select: { id: true },
    });
    updated = true;
  }

  return {
    articleId: source.id,
    slug: source.slug,
    updated,
    figuresCount,
    blocksHash: nextBlocksHash,
  };
}

export async function rebuildArticleDerivedByKey(
  db: DbClient,
  key: string,
  options: RebuildDerivedOptions = {},
) {
  const article = await resolveArticleIdentityOrThrow(db, key);
  return rebuildArticleDerivedById(db, article.id, options);
}
