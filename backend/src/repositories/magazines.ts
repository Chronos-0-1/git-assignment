import { ArticleStatus, MagazineStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import {
  articleCardSchema,
  magazineSchema,
  magazineSectionSchema,
  type MagazineDTO,
} from "@/contracts";
import {
  normalizeAuthor,
  normalizeFigure,
  normalizeOptionalText,
  normalizeSummary,
} from "@/lib/content/contractNormalization";
import { buildMagazineSections } from "@/lib/magazine-curation";
import { prisma } from "@/lib/prisma";

const CURATION_LAYOUT_VALUES = ["list", "grid", "carousel"] as const;
export type MagazineCurationLayout = (typeof CURATION_LAYOUT_VALUES)[number];

export interface MagazineCurationSection {
  section: {
    key: string;
    title: string;
    description?: string;
    articleSlugs?: string[];
  };
  layout: MagazineCurationLayout;
  items: ReturnType<typeof articleCardSchema.parse>[];
}

export interface MagazineCurationResult {
  slug: string;
  title?: string;
  sections: MagazineCurationSection[];
}

export interface MagazineShareMeta {
  slug: string;
  title: string;
  description: string;
  imageUrl: string | null;
}

const magazineAssetSelect = {
  url: true,
  alt: true,
  caption: true,
  credit: true,
} as const;

const curationArticleSelect = {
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

const curationSectionSchema = magazineSectionSchema
  .extend({
    layout: z.enum(CURATION_LAYOUT_VALUES).optional(),
  })
  .strict();

const coverPlacementSchema = z
  .object({
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    zoom: z.number().min(1).max(2.5),
    textX: z.number().min(0).max(100).optional(),
    textY: z.number().min(0).max(100).optional(),
    textWidth: z.number().min(30).max(100).optional(),
    textAlign: z.enum(["left", "center", "right"]).optional(),
    mediaType: z.enum(["image", "video"]).nullable().optional(),
    playbackMode: z.enum(["loop", "intro_then_hold", "intro_then_loop"]).optional(),
    holdAssetId: z.string().min(1).nullable().optional(),
    holdMediaUrl: z.string().min(1).nullable().optional(),
    holdMediaAlt: z.string().max(500).optional(),
    holdMediaType: z.enum(["image", "video"]).nullable().optional(),
    holdX: z.number().min(0).max(100).optional(),
    holdY: z.number().min(0).max(100).optional(),
    holdZoom: z.number().min(1).max(2.5).optional(),
  })
  .strict();

type StoredCurationSection = z.infer<typeof curationSectionSchema>;

function parseCoverPlacement(raw: unknown) {
  const parsed = coverPlacementSchema.safeParse(raw);
  if (!parsed.success) {
    return undefined;
  }
  return parsed.data;
}

function toArticleCard(
  row: Prisma.ArticleGetPayload<{ select: typeof curationArticleSelect }>,
) {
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

function normalizeSectionSlugs(input: string[] | undefined) {
  if (!Array.isArray(input) || input.length === 0) {
    return [];
  }

  const deduped = new Set<string>();
  for (const slug of input) {
    const normalized = slug.trim().toLowerCase();
    if (!normalized) continue;
    deduped.add(normalized);
  }
  return Array.from(deduped);
}

function parseStoredSections(raw: unknown): StoredCurationSection[] {
  const parsed = z.array(curationSectionSchema).safeParse(raw ?? []);
  if (!parsed.success) {
    return [];
  }

  return parsed.data
    .map((section) => ({
      ...section,
      articleSlugs: normalizeSectionSlugs(section.articleSlugs),
    }))
    .filter((section) => section.key.trim().length > 0);
}

export async function listMagazines(): Promise<MagazineDTO[]> {
  const rows = await prisma.magazine.findMany({
    where: {
      status: MagazineStatus.PUBLISHED,
    },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    select: {
      slug: true,
      title: true,
      subtitle: true,
      templateKey: true,
      themeKey: true,
      status: true,
      featured: true,
      sections: true,
      coverPlacement: true,
      articleCurations: {
        where: {
          article: {
            status: ArticleStatus.PUBLISHED,
          },
        },
        orderBy: [{ order: "asc" }],
        select: {
          sectionKey: true,
          isFeatured: true,
          order: true,
          article: {
            select: {
              slug: true,
            },
          },
        },
      },
      coverAsset: {
        select: magazineAssetSelect,
      },
    },
  });

  return rows.map((row) => {
    const sections = buildMagazineSections(row.sections, row.articleCurations);

    return magazineSchema.parse({
      slug: row.slug,
      title: row.title,
      subtitle: normalizeOptionalText(row.subtitle),
      templateKey: row.templateKey,
      themeKey: row.themeKey,
      featured: row.featured,
      sections,
      cover: normalizeFigure(row.coverAsset),
      coverPlacement: parseCoverPlacement(row.coverPlacement),
    });
  });
}

export async function getMagazineBySlug(slug: string): Promise<MagazineDTO | null> {
  const row = await prisma.magazine.findUnique({
    where: { slug },
    select: {
      slug: true,
      title: true,
      subtitle: true,
      templateKey: true,
      themeKey: true,
      status: true,
      featured: true,
      sections: true,
      coverPlacement: true,
      articleCurations: {
        where: {
          article: {
            status: ArticleStatus.PUBLISHED,
          },
        },
        orderBy: [{ order: "asc" }],
        select: {
          sectionKey: true,
          isFeatured: true,
          order: true,
          article: {
            select: {
              slug: true,
            },
          },
        },
      },
      coverAsset: {
        select: magazineAssetSelect,
      },
    },
  });

  if (!row) {
    return null;
  }

  if (row.status !== MagazineStatus.PUBLISHED) {
    return null;
  }

  const sections = buildMagazineSections(row.sections, row.articleCurations);

  return magazineSchema.parse({
    slug: row.slug,
    title: row.title,
    subtitle: normalizeOptionalText(row.subtitle),
    templateKey: row.templateKey,
    themeKey: row.themeKey,
    featured: row.featured,
    sections,
    cover: normalizeFigure(row.coverAsset),
    coverPlacement: parseCoverPlacement(row.coverPlacement),
  });
}

export async function getMagazineShareMetaBySlug(
  slug: string,
): Promise<MagazineShareMeta | null> {
  const row = await prisma.magazine.findUnique({
    where: { slug },
    select: {
      slug: true,
      title: true,
      subtitle: true,
      status: true,
      coverAsset: {
        select: {
          url: true,
        },
      },
    },
  });

  if (!row || row.status !== MagazineStatus.PUBLISHED) {
    return null;
  }

  return {
    slug: row.slug,
    title: row.title,
    description: row.subtitle?.trim() || "ARTE - Digital Art Magazine",
    imageUrl: row.coverAsset?.url ?? null,
  };
}

export async function getMagazineCurationBySlug(
  slug: string,
): Promise<MagazineCurationResult | null> {
  const row = await prisma.magazine.findUnique({
    where: { slug },
    select: {
      slug: true,
      title: true,
      status: true,
      sections: true,
    },
  });

  if (!row || row.status !== MagazineStatus.PUBLISHED) {
    return null;
  }

  const sections = parseStoredSections(row.sections);
  if (sections.length === 0) {
    return {
      slug: row.slug,
      title: row.title,
      sections: [],
    };
  }

  const allSlugs = Array.from(
    new Set(
      sections.flatMap((section) => normalizeSectionSlugs(section.articleSlugs)),
    ),
  );

  const articleRows =
    allSlugs.length > 0
      ? await prisma.article.findMany({
          where: {
            status: ArticleStatus.PUBLISHED,
            slug: {
              in: allSlugs,
            },
          },
          select: curationArticleSelect,
        })
      : [];

  const cardsBySlug = new Map<string, ReturnType<typeof articleCardSchema.parse>>();
  for (const article of articleRows) {
    cardsBySlug.set(article.slug, toArticleCard(article));
  }

  const resolvedSections: MagazineCurationSection[] = sections
    .map((section) => {
      const articleSlugs = normalizeSectionSlugs(section.articleSlugs);
      const items = articleSlugs
        .map((articleSlug) => cardsBySlug.get(articleSlug))
        .filter((item): item is ReturnType<typeof articleCardSchema.parse> => Boolean(item));

      return {
        section: {
          key: section.key,
          title: section.title,
          description: section.description,
          articleSlugs,
        },
        layout: section.layout ?? "list",
        items,
      };
    })
    .filter((entry) => entry.items.length > 0);

  return {
    slug: row.slug,
    title: row.title,
    sections: resolvedSections,
  };
}
