import { ArticleStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import {
  articleCardSchema,
  articleDetailSchema,
  blockSchema,
  type ArticleCardDTO,
  type ArticleDetailDTO,
} from "@/contracts";
import type { ApiPageInfo } from "@/lib/api-response";
import {
  normalizeAuthor,
  normalizeFigure,
  normalizeSummary,
} from "@/lib/content/contractNormalization";
import { prisma } from "@/lib/prisma";

export type ArticleSort =
  | "latest"
  | "oldest"
  | "new"
  | "old"
  | "newest"
  | "title_asc"
  | "title_desc";

export interface ListArticlesQuery {
  tag?: string;
  tags?: string[];
  author?: string;
  authors?: string[];
  magazine?: string;
  q?: string;
  sort?: ArticleSort;
  page: number;
  pageSize: number;
}

export interface ListArticlesResult {
  items: ArticleCardDTO[];
  pageInfo: ApiPageInfo;
}

export interface SearchArticlesQuery {
  q: string;
  page: number;
  pageSize: number;
}

export interface ArticleShareMeta {
  slug: string;
  title: string;
  description: string;
  imageUrl: string | null;
}

export interface ArticleAccessMeta {
  slug: string;
  isPremium: boolean;
}

export interface RelatedArticlesResult {
  items: ArticleCardDTO[];
}

function normalizeTagSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getOrderBy(sort: ArticleSort): Prisma.ArticleOrderByWithRelationInput[] {
  if (sort === "latest" || sort === "newest" || sort === "new") {
    return [{ publishedAt: "desc" }, { createdAt: "desc" }];
  }
  if (sort === "oldest" || sort === "old") {
    return [{ publishedAt: "asc" }, { createdAt: "asc" }];
  }
  if (sort === "title_asc") {
    return [{ title: "asc" }];
  }
  return [{ title: "desc" }];
}

function buildArticleWhere(query: ListArticlesQuery): Prisma.ArticleWhereInput {
  const conditions: Prisma.ArticleWhereInput[] = [
    { status: ArticleStatus.PUBLISHED },
  ];

  const tagCandidates = Array.from(
    new Set(
      [...(query.tags ?? []), query.tag ?? ""]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ).slice(0, 10);
  if (tagCandidates.length > 0) {
    const tagSlugs = tagCandidates
      .map((value) => normalizeTagSlug(value))
      .filter(Boolean);
    const tagOrConditions: Prisma.TagWhereInput[] = [];

    if (tagSlugs.length > 0) {
      tagOrConditions.push({ slug: { in: tagSlugs } });
    }
    tagOrConditions.push({ name: { in: tagCandidates } });

    conditions.push({
      tags: {
        some: {
          tag: {
            OR: tagOrConditions,
          },
        },
      },
    });
  }

  const authorCandidates = Array.from(
    new Set(
      [...(query.authors ?? []), query.author ?? ""]
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ).slice(0, 10);
  if (authorCandidates.length > 0) {
    const authorSlugs = authorCandidates.map((value) => value.toLowerCase());

    conditions.push({
      authors: {
        some: {
          author: {
            OR: [{ slug: { in: authorSlugs } }, { id: { in: authorCandidates } }],
          },
        },
      },
    });
  }

  if (query.q) {
    const keyword = query.q.trim();
    if (keyword.length > 0) {
      conditions.push({
        OR: [
          { title: { contains: keyword } },
          { dek: { contains: keyword } },
        ],
      });
    }
  }

  if (query.magazine) {
    const raw = query.magazine.trim();
    if (raw.length > 0) {
      conditions.push({
        magazineCurations: {
          some: {
            magazine: {
              slug: raw.toLowerCase(),
            },
          },
        },
      });
    }
  }

  if (conditions.length === 0) {
    return { status: ArticleStatus.PUBLISHED };
  }

  return { AND: conditions };
}

function buildSearchWhere(query: SearchArticlesQuery): Prisma.ArticleWhereInput {
  const normalizedTerms = Array.from(
    new Set(
      query.q
        .trim()
        .split(/\s+/)
        .map((term) => term.trim())
        .filter((term) => term.length > 0)
        .slice(0, 5),
    ),
  );

  const andConditions: Prisma.ArticleWhereInput[] = normalizedTerms.map((term) => ({
    OR: [
      { title: { contains: term } },
      { dek: { contains: term } },
      { searchText: { contains: term } },
      {
        tags: {
          some: {
            tag: {
              OR: [{ name: { contains: term } }, { slug: { contains: term } }],
            },
          },
        },
      },
      {
        authors: {
          some: {
            author: {
              OR: [{ name: { contains: term } }, { slug: { contains: term } }],
            },
          },
        },
      },
      {
        magazineCurations: {
          some: {
            magazine: {
              OR: [{ title: { contains: term } }, { slug: { contains: term } }],
            },
          },
        },
      },
    ],
  }));

  return {
    status: ArticleStatus.PUBLISHED,
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  };
}

const assetCardSelect = {
  url: true,
  alt: true,
  caption: true,
  credit: true,
} satisfies Prisma.AssetSelect;

const listArticleSelect = {
  slug: true,
  title: true,
  dek: true,
  publishedAt: true,
  createdAt: true,
  coverAsset: {
    select: assetCardSelect,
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

const articleDetailSelect = {
  slug: true,
  title: true,
  dek: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  blocks: true,
  coverAsset: {
    select: assetCardSelect,
  },
  authors: {
    orderBy: [{ order: "asc" }],
    take: 1,
    select: {
      author: {
        select: {
          slug: true,
          name: true,
          bio: true,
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
          title: true,
        },
      },
    },
  },
} satisfies Prisma.ArticleSelect;

function mapArticleCard(row: Prisma.ArticleGetPayload<{ select: typeof listArticleSelect }>) {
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

export async function listArticles(query: ListArticlesQuery): Promise<ListArticlesResult> {
  const where = buildArticleWhere(query);
  const orderBy = getOrderBy(query.sort ?? "latest");
  const fetchPageRows = (page: number) =>
    prisma.article.findMany({
      where,
      orderBy,
      skip: (page - 1) * query.pageSize,
      take: query.pageSize,
      select: listArticleSelect,
    });

  const requestedPage = Math.max(1, query.page);
  const [totalItems, initialRows] = await Promise.all([
    prisma.article.count({ where }),
    fetchPageRows(requestedPage),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const rows =
    currentPage === requestedPage ? initialRows : await fetchPageRows(currentPage);

  const items = rows.map((row) => mapArticleCard(row));

  return {
    items,
    pageInfo: {
      page: currentPage,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1,
    },
  };
}

export async function searchArticles(query: SearchArticlesQuery): Promise<ListArticlesResult> {
  const where = buildSearchWhere(query);
  const orderBy: Prisma.ArticleOrderByWithRelationInput[] = [
    { publishedAt: "desc" },
    { createdAt: "desc" },
  ];
  const fetchPageRows = (page: number) =>
    prisma.article.findMany({
      where,
      orderBy,
      skip: (page - 1) * query.pageSize,
      take: query.pageSize,
      select: listArticleSelect,
    });

  const requestedPage = Math.max(1, query.page);
  const [totalItems, initialRows] = await Promise.all([
    prisma.article.count({ where }),
    fetchPageRows(requestedPage),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const rows =
    currentPage === requestedPage ? initialRows : await fetchPageRows(currentPage);

  const items = rows.map((row) => mapArticleCard(row));

  return {
    items,
    pageInfo: {
      page: currentPage,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1,
    },
  };
}

export async function getArticleBySlug(slug: string): Promise<ArticleDetailDTO | null> {
  const row = await prisma.article.findFirst({
    where: {
      slug,
      status: ArticleStatus.PUBLISHED,
    },
    select: articleDetailSelect,
  });

  if (!row) {
    return null;
  }

  const parsedBlocks = z.array(blockSchema).safeParse(row.blocks ?? []);
  const blocks = parsedBlocks.success ? parsedBlocks.data : [];
  const normalizedAuthor = normalizeAuthor(row.authors[0]?.author);
  const primaryMagazine = row.magazineCurations[0]?.magazine;

  const tags = row.tags
    .map((tagLink) => tagLink.tag.name.trim())
    .filter((value) => value.length > 0);

  return articleDetailSchema.parse({
    slug: row.slug,
    title: row.title,
    summary: normalizeSummary(row.dek),
    publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
    cover: normalizeFigure(row.coverAsset),
    tags,
    author: normalizedAuthor,
    magazine: primaryMagazine
      ? {
          slug: primaryMagazine.slug,
          title: primaryMagazine.title,
        }
      : undefined,
    blocks,
  });
}

export async function getArticleShareMetaBySlug(slug: string): Promise<ArticleShareMeta | null> {
  const row = await prisma.article.findFirst({
    where: {
      slug,
      status: ArticleStatus.PUBLISHED,
    },
    select: {
      slug: true,
      title: true,
      dek: true,
      coverAsset: {
        select: {
          url: true,
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  return {
    slug: row.slug,
    title: row.title,
    description: row.dek?.trim() || "ARTE - Digital Art Magazine",
    imageUrl: row.coverAsset?.url ?? null,
  };
}

export async function getArticleAccessMetaBySlug(
  slug: string,
  premiumTagSlug: string,
): Promise<ArticleAccessMeta | null> {
  const row = await prisma.article.findFirst({
    where: {
      slug,
      status: ArticleStatus.PUBLISHED,
    },
    select: {
      slug: true,
      tags: {
        select: {
          tag: {
            select: {
              slug: true,
            },
          },
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  return {
    slug: row.slug,
    isPremium: row.tags.some((link) => link.tag.slug === premiumTagSlug),
  };
}

export async function listRelatedArticlesBySlug(
  slug: string,
  limit: number,
): Promise<RelatedArticlesResult | null> {
  const normalizedLimit = Math.max(1, Math.min(12, Math.floor(limit)));
  const source = await prisma.article.findFirst({
    where: {
      slug,
      status: ArticleStatus.PUBLISHED,
    },
    select: {
      id: true,
      tags: {
        select: {
          tagId: true,
        },
      },
    },
  });

  if (!source) {
    return null;
  }

  const tagIds = source.tags.map((row) => row.tagId);
  const sourceTagIdSet = new Set(tagIds);
  const candidateTake = Math.max(normalizedLimit * 3, normalizedLimit);
  const relatedCandidateSelect = {
    ...listArticleSelect,
    id: true,
    tags: {
      select: {
        tagId: true,
        tag: {
          select: {
            name: true,
          },
        },
      },
    },
  } satisfies Prisma.ArticleSelect;

  const tagMatchedRows =
    sourceTagIdSet.size > 0
      ? await prisma.article.findMany({
          where: {
            status: ArticleStatus.PUBLISHED,
            slug: {
              not: slug,
            },
            tags: {
              some: {
                tagId: {
                  in: tagIds,
                },
              },
            },
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: candidateTake,
          select: relatedCandidateSelect,
        })
      : [];

  const ranked = tagMatchedRows
    .map((row) => {
      const matchCount = row.tags.reduce((count, link) => {
        if (sourceTagIdSet.has(link.tagId)) {
          return count + 1;
        }
        return count;
      }, 0);

      return {
        row,
        matchCount,
        publishedAtTs: row.publishedAt?.getTime() ?? row.createdAt.getTime(),
      };
    })
    .sort((left, right) => {
      if (left.matchCount !== right.matchCount) {
        return right.matchCount - left.matchCount;
      }
      return right.publishedAtTs - left.publishedAtTs;
    });

  const selectedCandidates = ranked
    .slice(0, normalizedLimit)
    .map((entry) => entry.row);
  const selectedIds = new Set(selectedCandidates.map((row) => row.id));

  let fallbackRows: Prisma.ArticleGetPayload<{ select: typeof listArticleSelect }>[] = [];
  if (selectedCandidates.length < normalizedLimit) {
    fallbackRows = await prisma.article.findMany({
      where: {
        status: ArticleStatus.PUBLISHED,
        slug: {
          not: slug,
        },
        ...(selectedIds.size > 0
          ? {
              id: {
                notIn: Array.from(selectedIds),
              },
            }
          : {}),
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: normalizedLimit - selectedCandidates.length,
      select: listArticleSelect,
    });
  }

  return {
    items: [
      ...selectedCandidates.map((row) => mapArticleCard(row)),
      ...fallbackRows.map((row) => mapArticleCard(row)),
    ].slice(0, normalizedLimit),
  };
}
