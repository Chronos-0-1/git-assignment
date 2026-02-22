import { ArticleStatus, Prisma } from "@prisma/client";
import {
  articleCardSchema,
  continueReadingItemSchema,
  type ArticleCardDTO,
  type ContinueReadingItemDTO,
} from "@/contracts";
import {
  normalizeAuthor,
  normalizeFigure,
  normalizeSummary,
} from "@/lib/content/contractNormalization";
import { prisma } from "@/lib/prisma";
import type { PersonalizationSubject } from "@/security/subject";

const DEFAULT_RECOMMENDATION_LIMIT = 10;
const MAX_RECENT_READ_ARTICLES = 50;
const MAX_TOP_TAGS = 8;

const recommendationArticleSelect = {
  id: true,
  slug: true,
  title: true,
  dek: true,
  publishedAt: true,
  createdAt: true,
  coverAsset: {
    select: {
      url: true,
      alt: true,
      caption: true,
      credit: true,
    },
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
      tagId: true,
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

type RecommendationArticleRow = Prisma.ArticleGetPayload<{
  select: typeof recommendationArticleSelect;
}>;

function normalizeLimit(limit: number | undefined) {
  if (!Number.isFinite(limit)) {
    return DEFAULT_RECOMMENDATION_LIMIT;
  }

  return Math.max(1, Math.min(20, Math.floor(limit ?? DEFAULT_RECOMMENDATION_LIMIT)));
}

function clampProgress(progress: number | undefined) {
  if (typeof progress !== "number" || Number.isNaN(progress)) {
    return undefined;
  }

  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  return progress;
}

function toArticleCard(row: RecommendationArticleRow): ArticleCardDTO {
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

async function getRecentReadArticleIds(subject: PersonalizationSubject) {
  const recent = await prisma.readingState.findMany({
    where: {
      subjectType: subject.subjectType,
      subjectId: subject.subjectId,
    },
    orderBy: [{ lastSeenAt: "desc" }],
    take: MAX_RECENT_READ_ARTICLES,
    select: {
      articleId: true,
    },
  });

  return recent.map((row) => row.articleId);
}

async function getTopTagStats(articleIds: string[]) {
  if (articleIds.length === 0) {
    return [] as Array<{ tagId: string; count: number }>;
  }

  const grouped = await prisma.articleTag.groupBy({
    by: ["tagId"],
    where: {
      articleId: {
        in: articleIds,
      },
    },
    _count: {
      tagId: true,
    },
    orderBy: {
      _count: {
        tagId: "desc",
      },
    },
    take: MAX_TOP_TAGS,
  });

  return grouped.map((row) => ({
    tagId: row.tagId,
    count: row._count.tagId,
  }));
}

export async function getPersonalizationPreference(subject: PersonalizationSubject) {
  const preference = await prisma.personalizationPreference.findUnique({
    where: {
      subjectType_subjectId: {
        subjectType: subject.subjectType,
        subjectId: subject.subjectId,
      },
    },
    select: {
      optOut: true,
    },
  });

  return {
    optOut: preference?.optOut ?? false,
  };
}

export async function setPersonalizationPreference(
  subject: PersonalizationSubject,
  optOut: boolean,
) {
  const updated = await prisma.personalizationPreference.upsert({
    where: {
      subjectType_subjectId: {
        subjectType: subject.subjectType,
        subjectId: subject.subjectId,
      },
    },
    create: {
      subjectType: subject.subjectType,
      subjectId: subject.subjectId,
      optOut,
    },
    update: {
      optOut,
    },
    select: {
      optOut: true,
    },
  });

  return {
    optOut: updated.optOut,
  };
}

export async function recordReadingTelemetry(input: {
  subject: PersonalizationSubject;
  slug: string;
  event: "open" | "progress" | "complete";
  progress?: number;
  durationMs?: number;
}) {
  const article = await prisma.article.findFirst({
    where: {
      slug: input.slug,
    },
    select: {
      id: true,
    },
  });

  if (!article) {
    return;
  }

  const normalizedProgress =
    input.event === "complete" ? 1 : clampProgress(input.progress);
  const completedAt = input.event === "complete" ? new Date() : undefined;

  await prisma.readingState.upsert({
    where: {
      subjectType_subjectId_articleId: {
        subjectType: input.subject.subjectType,
        subjectId: input.subject.subjectId,
        articleId: article.id,
      },
    },
    create: {
      subjectType: input.subject.subjectType,
      subjectId: input.subject.subjectId,
      articleId: article.id,
      readCount: 1,
      progress: normalizedProgress,
      completedAt: completedAt ?? null,
    },
    update: {
      readCount: input.event === "open" ? { increment: 1 } : undefined,
      progress: normalizedProgress,
      completedAt,
    },
  });
}

export async function listContinueReadingBySubject(
  subject: PersonalizationSubject,
  limitInput?: number,
): Promise<ContinueReadingItemDTO[]> {
  const limit = normalizeLimit(limitInput);
  const rows = await prisma.readingState.findMany({
    where: {
      subjectType: subject.subjectType,
      subjectId: subject.subjectId,
      completedAt: null,
      progress: {
        gte: 0.05,
        lt: 0.98,
      },
    },
    orderBy: [{ lastSeenAt: "desc" }],
    take: Math.max(limit * 2, limit),
    select: {
      articleId: true,
      progress: true,
      lastSeenAt: true,
    },
  });

  if (rows.length === 0) {
    return [];
  }

  const articleIds = Array.from(new Set(rows.map((row) => row.articleId)));
  const articles = await prisma.article.findMany({
    where: {
      id: {
        in: articleIds,
      },
      status: ArticleStatus.PUBLISHED,
    },
    select: recommendationArticleSelect,
  });
  const articleById = new Map(articles.map((article) => [article.id, article]));

  const items: ContinueReadingItemDTO[] = [];
  for (const row of rows) {
    const article = articleById.get(row.articleId);
    if (!article || typeof row.progress !== "number") {
      continue;
    }

    const parsed = continueReadingItemSchema.parse({
      article: toArticleCard(article),
      progress: clampProgress(row.progress) ?? 0,
      lastSeenAt: row.lastSeenAt.toISOString(),
    });
    items.push(parsed);

    if (items.length >= limit) {
      break;
    }
  }

  return items;
}

export async function clearReadingStateBySubject(subject: PersonalizationSubject) {
  await prisma.readingState.deleteMany({
    where: {
      subjectType: subject.subjectType,
      subjectId: subject.subjectId,
    },
  });
}

export async function getPersonalizedRecommendations(
  subject: PersonalizationSubject,
  limitInput?: number,
) {
  const limit = normalizeLimit(limitInput);
  const recentReadArticleIds = await getRecentReadArticleIds(subject);
  const excludedIds = new Set(recentReadArticleIds);
  const topTagStats = await getTopTagStats(recentReadArticleIds);
  const topTagIds = topTagStats.map((tag) => tag.tagId);
  const topTagIdSet = new Set(topTagIds);

  const candidateTake = Math.max(limit * 4, limit);
  const tagCandidates =
    topTagIds.length > 0
      ? await prisma.article.findMany({
          where: {
            status: ArticleStatus.PUBLISHED,
            ...(excludedIds.size > 0
              ? {
                  id: {
                    notIn: Array.from(excludedIds),
                  },
                }
              : {}),
            tags: {
              some: {
                tagId: {
                  in: topTagIds,
                },
              },
            },
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: candidateTake,
          select: recommendationArticleSelect,
        })
      : [];

  const rankedCandidates = tagCandidates
    .map((candidate) => {
      const overlapTagCount = candidate.tags.reduce((count, tagLink) => {
        if (topTagIdSet.has(tagLink.tagId)) {
          return count + 1;
        }
        return count;
      }, 0);
      const publishedAtScore =
        candidate.publishedAt?.getTime() ?? candidate.createdAt.getTime();

      return {
        candidate,
        score: overlapTagCount * 10_000_000_000 + publishedAtScore,
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((entry) => entry.candidate);

  const selectedIds = new Set(rankedCandidates.map((candidate) => candidate.id));
  const fallbackCount = Math.max(0, limit - rankedCandidates.length);
  const fallbackRows =
    fallbackCount > 0
      ? await prisma.article.findMany({
          where: {
            status: ArticleStatus.PUBLISHED,
            id: {
              notIn: Array.from(new Set([...excludedIds, ...selectedIds])),
            },
          },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: fallbackCount,
          select: recommendationArticleSelect,
        })
      : [];

  const items = [...rankedCandidates, ...fallbackRows]
    .map((candidate) => toArticleCard(candidate))
    .slice(0, limit);

  return {
    items,
    debug: {
      recentReadCount: recentReadArticleIds.length,
      topTagIds,
    },
  };
}

export async function getPersonalizationPreview(input: {
  subject: PersonalizationSubject;
  limit?: number;
}) {
  const [preference, recentReadArticleIds, recommendations] = await Promise.all([
    getPersonalizationPreference(input.subject),
    getRecentReadArticleIds(input.subject),
    getPersonalizedRecommendations(input.subject, input.limit),
  ]);

  const topTagStats = await getTopTagStats(recentReadArticleIds);
  const tagIds = topTagStats.map((row) => row.tagId);
  const tags =
    tagIds.length > 0
      ? await prisma.tag.findMany({
          where: {
            id: {
              in: tagIds,
            },
          },
          select: {
            id: true,
            name: true,
          },
        })
      : [];
  const tagNameById = new Map(tags.map((tag) => [tag.id, tag.name]));

  return {
    profile: {
      subjectType: input.subject.subjectType,
      subjectId: input.subject.subjectId,
      optOut: preference.optOut,
      recentReadCount: recentReadArticleIds.length,
      topTags: topTagStats.map((tag) => ({
        tagId: tag.tagId,
        name: tagNameById.get(tag.tagId) ?? "unknown",
        count: tag.count,
      })),
    },
    items: recommendations.items,
  };
}
