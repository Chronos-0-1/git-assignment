import { ArticleStatus, Prisma, type PrismaClient } from "@prisma/client";
import { rebuildArticleDerivedById } from "@/lib/content/derivedBuilder";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function updateArticleSearchText(db: DbClient, articleId: string) {
  const result = await rebuildArticleDerivedById(db, articleId);
  return result.updated;
}

export async function reindexArticles(options: {
  slug?: string;
  limit?: number;
  statuses?: ArticleStatus[];
  force?: boolean;
} = {}) {
  const where: Prisma.ArticleWhereInput = {
    ...(options.slug ? { slug: options.slug } : {}),
    ...(options.statuses && options.statuses.length > 0
      ? {
          status: {
            in: options.statuses,
          },
        }
      : {}),
  };

  const rows = await prisma.article.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    take: options.limit ?? 200,
    select: {
      id: true,
    },
  });

  let updatedCount = 0;
  let figuresCount = 0;
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const result = await rebuildArticleDerivedById(tx, row.id, {
        force: options.force,
      });
      figuresCount += result.figuresCount;
      if (result.updated) {
        updatedCount += 1;
      }
    }
  });

  return {
    scannedCount: rows.length,
    updatedCount,
    figuresCount,
  };
}
