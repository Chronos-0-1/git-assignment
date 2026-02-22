import { z } from "zod";
import { blockSchema } from "../src/contracts";
import { prisma } from "../src/lib/prisma";
import { buildArticleSearchText } from "../src/lib/searchText";

async function main() {
  const rows = await prisma.article.findMany({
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
    },
  });

  let updatedCount = 0;
  for (const row of rows) {
    const parsedBlocks = z.array(blockSchema).safeParse(row.blocks ?? []);
    const nextSearchText = buildArticleSearchText({
      title: row.title,
      dek: row.dek,
      tags: row.tags.map((link) => link.tag.name),
      authors: row.authors.map((link) => link.author.name),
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
    updatedCount += 1;
  }

  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        scanned: rows.length,
        updated: updatedCount,
      },
      null,
      2,
    ),
  );
  process.stdout.write("\n");
}

main()
  .catch((error) => {
    process.stderr.write(`backfill-searchText failed: ${error instanceof Error ? error.message : "unknown"}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
