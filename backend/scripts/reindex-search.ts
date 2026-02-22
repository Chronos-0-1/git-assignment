import { z } from "zod";
import { blockSchema } from "../src/contracts";
import { prisma } from "../src/lib/prisma";
import { buildArticleSearchText } from "../src/lib/searchText";

function parseBatchSize(argv: string[]) {
  const raw = argv.find((entry) => entry.startsWith("--batch="));
  if (!raw) return 100;
  const value = Number(raw.slice("--batch=".length));
  if (!Number.isFinite(value) || value < 1 || value > 500) {
    return 100;
  }
  return Math.floor(value);
}

async function main() {
  const strictMode = !process.argv.includes("--lenient");
  const batchSize = parseBatchSize(process.argv);
  let cursorId: string | undefined;
  let scanned = 0;
  let updated = 0;
  let invalid = 0;

  while (true) {
    const rows = await prisma.article.findMany({
      where: {
        status: "PUBLISHED",
      },
      orderBy: [{ id: "asc" }],
      take: batchSize,
      ...(cursorId
        ? {
            cursor: { id: cursorId },
            skip: 1,
          }
        : {}),
      select: {
        id: true,
        title: true,
        dek: true,
        blocks: true,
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
        magazineCurations: {
          orderBy: [{ order: "asc" }],
          take: 1,
          select: {
            magazine: {
              select: {
                title: true,
              },
            },
          },
        },
      },
    });

    if (rows.length === 0) {
      break;
    }

    for (const row of rows) {
      scanned += 1;

      const parsedBlocks = z.array(blockSchema).safeParse(row.blocks ?? []);
      if (!parsedBlocks.success) {
        invalid += 1;
        if (strictMode) {
          throw new Error(`Invalid blocks at article: ${row.id}`);
        }
      }

      const nextSearchText = buildArticleSearchText({
        title: row.title,
        dek: row.dek,
        tags: row.tags.map((link) => link.tag.name),
        authors: row.authors.map((link) => link.author.name),
        magazineTitle: row.magazineCurations[0]?.magazine.title,
        blocks: parsedBlocks.success ? parsedBlocks.data : [],
      });

      await prisma.article.update({
        where: { id: row.id },
        data: {
          searchText: nextSearchText,
          searchTextUpdatedAt: new Date(),
        },
        select: { id: true },
      });
      updated += 1;
    }

    cursorId = rows[rows.length - 1]?.id;
  }

  process.stdout.write(
    `${JSON.stringify(
      {
        ok: true,
        strictMode,
        batchSize,
        scanned,
        updated,
        invalid,
      },
      null,
      2,
    )}\n`,
  );
}

main()
  .catch((error) => {
    process.stderr.write(
      `reindex-search failed: ${error instanceof Error ? error.message : "unknown"}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
