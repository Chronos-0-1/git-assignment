import { MagazineStatus, Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { magazineSchema, magazineSectionSchema, type MagazineDTO } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { ApiPageInfo } from "@/lib/api-response";
import {
  normalizeFigure,
  normalizeOptionalText,
} from "@/lib/content/contractNormalization";
import { FEATURED_SECTION_KEY, buildMagazineSections } from "@/lib/magazine-curation";
import { prisma } from "@/lib/prisma";

type DbClient = PrismaClient | Prisma.TransactionClient;

const curationSectionInputSchema = z
  .object({
    title: z.string().min(1).max(160),
    description: z.string().min(1).max(500).optional(),
    articleSlugs: z.array(z.string().min(1).max(240)).default([]),
  })
  .strict();

const curationLayoutSchema = z.enum(["list", "grid", "carousel"]);
const articleSlugPattern = /^[a-z0-9-]{1,120}$/;
const maxSections = 20;
const maxSectionItems = 50;

const curationSectionUpdateSchema = magazineSectionSchema
  .extend({
    key: z.string().min(1).max(80),
    title: z.string().min(1).max(60),
    description: z.string().min(1).max(300).optional(),
    articleSlugs: z.array(z.string().min(1).max(240)).max(maxSectionItems).default([]),
    layout: curationLayoutSchema.optional(),
  })
  .strict();

const adminMagazineStatusSchema = z.enum(["draft", "published", "archived"]);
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

export const adminMagazineIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

export const listAdminMagazinesQuerySchema = z
  .object({
    status: adminMagazineStatusSchema.optional(),
    q: z.string().min(1).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type ListAdminMagazinesQuery = z.infer<typeof listAdminMagazinesQuerySchema>;

export const createAdminMagazineBodySchema = z
  .object({
    slug: z.string().min(1).max(240),
    title: z.string().min(1).max(240),
    subtitle: z.string().min(1).max(500).optional(),
    templateKey: z.string().min(1).max(160),
    themeKey: z.string().min(1).max(160),
    coverAssetId: z.string().min(1).nullable().optional(),
    coverPlacement: coverPlacementSchema.nullable().optional(),
    featured: z.boolean().optional(),
  })
  .strict();

export const patchAdminMagazineBodySchema = z
  .object({
    slug: z.string().min(1).max(240).optional(),
    title: z.string().min(1).max(240).optional(),
    subtitle: z.string().min(1).max(500).nullable().optional(),
    templateKey: z.string().min(1).max(160).optional(),
    themeKey: z.string().min(1).max(160).optional(),
    coverAssetId: z.string().min(1).nullable().optional(),
    coverPlacement: coverPlacementSchema.nullable().optional(),
    featured: z.boolean().optional(),
  })
  .strict()
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    "At least one field must be provided.",
  );

export const putMagazineCurationBodySchema = z
  .union([
    z
      .object({
        sections: z.array(curationSectionUpdateSchema).max(maxSections).default([]),
      })
      .strict(),
    z
      .object({
        featured: z.array(z.string().min(1).max(240)).default([]),
        sections: z.array(curationSectionInputSchema).default([]),
      })
      .strict(),
  ])
  .refine(
    (input) => {
      if ("sections" in input && input.sections.length > maxSections) {
        return false;
      }
      return true;
    },
    {
      message: `Sections cannot exceed ${maxSections}.`,
    },
  );

const adminMagazineSelect = {
  id: true,
  slug: true,
  title: true,
  subtitle: true,
  templateKey: true,
  themeKey: true,
  status: true,
  featured: true,
  sections: true,
  coverAssetId: true,
  coverPlacement: true,
  createdAt: true,
  updatedAt: true,
  coverAsset: {
    select: {
      id: true,
      url: true,
      alt: true,
      caption: true,
      credit: true,
    },
  },
  articleCurations: {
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
} satisfies Prisma.MagazineSelect;

type AdminMagazineRecord = Prisma.MagazineGetPayload<{
  select: typeof adminMagazineSelect;
}>;

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeSlug(value: string) {
  const normalized = slugify(value);
  if (!normalized) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid slug.");
  }
  return normalized;
}

function normalizeArticleSlugList(slugs: string[]) {
  return slugs.map((slug) => {
    const normalized = slug.trim().toLowerCase();
    if (!normalized) {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Article slug cannot be empty.");
    }
    if (!articleSlugPattern.test(normalized)) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        `Invalid article slug: ${slug.trim()}`,
      );
    }
    return normalized;
  });
}

function findDuplicates(values: string[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const value of values) {
    if (seen.has(value)) {
      duplicates.add(value);
      continue;
    }
    seen.add(value);
  }

  return Array.from(duplicates);
}

function isSlugConflictError(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }

  if (error.code !== "P2002") {
    return false;
  }

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes("slug");
  }
  if (typeof target === "string") {
    return target.includes("slug");
  }
  return false;
}

function toAdminMagazineStatus(status: MagazineStatus) {
  if (status === MagazineStatus.DRAFT) return "draft";
  if (status === MagazineStatus.PUBLISHED) return "published";
  return "archived";
}

function toMagazineStatus(status: z.infer<typeof adminMagazineStatusSchema>) {
  if (status === "draft") return MagazineStatus.DRAFT;
  if (status === "published") return MagazineStatus.PUBLISHED;
  return MagazineStatus.ARCHIVED;
}

function assertCanPublish(status: MagazineStatus) {
  if (status === MagazineStatus.PUBLISHED) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Magazine is already published.");
  }
  if (status === MagazineStatus.ARCHIVED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Invalid state transition: archived -> published is not allowed.",
    );
  }
}

function assertCanUnpublish(status: MagazineStatus) {
  if (status === MagazineStatus.DRAFT) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Magazine is already in draft status.");
  }
  if (status === MagazineStatus.ARCHIVED) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Invalid state transition: archived -> draft is not allowed.",
    );
  }
}

function assertCanArchive(status: MagazineStatus) {
  if (status === MagazineStatus.ARCHIVED) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Magazine is already archived.");
  }
}

async function assertCoverAssetExists(db: DbClient, coverAssetId: string | null | undefined) {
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

async function assertMagazineSlugAvailable(db: DbClient, slug: string, excludeId?: string) {
  const existing = await db.magazine.findFirst({
    where: {
      slug,
      ...(excludeId
        ? {
            NOT: { id: excludeId },
          }
        : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new ApiError(API_ERROR_CODE.CONFLICT, `Slug already exists: ${slug}`);
  }
}

async function findMagazineByKey(db: DbClient, key: string) {
  const normalized = key.trim();
  if (!normalized) {
    return null;
  }

  const byId = await db.magazine.findUnique({
    where: { id: normalized },
    select: adminMagazineSelect,
  });

  if (byId) {
    return byId;
  }

  return db.magazine.findUnique({
    where: { slug: normalized },
    select: adminMagazineSelect,
  });
}

async function getMagazineOrThrow(db: DbClient, key: string) {
  const magazine = await findMagazineByKey(db, key);
  if (!magazine) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Magazine not found: ${key}`);
  }
  return magazine;
}

function mapPublicMagazine(record: AdminMagazineRecord): MagazineDTO {
  const sections = buildMagazineSections(record.sections, record.articleCurations);

  return magazineSchema.parse({
    slug: record.slug,
    title: record.title,
    subtitle: normalizeOptionalText(record.subtitle),
    templateKey: record.templateKey,
    themeKey: record.themeKey,
    featured: record.featured,
    sections,
    cover: normalizeFigure(record.coverAsset),
    coverPlacement: coverPlacementSchema.safeParse(record.coverPlacement).success
      ? coverPlacementSchema.parse(record.coverPlacement)
      : undefined,
  });
}

function mapAdminMagazine(record: AdminMagazineRecord) {
  const publicMagazine = mapPublicMagazine(record);
  const featuredArticleSlugs = record.articleCurations
    .filter((curation) => curation.isFeatured)
    .map((curation) => curation.article.slug);

  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    subtitle: record.subtitle ?? null,
    templateKey: record.templateKey,
    themeKey: record.themeKey,
    status: toAdminMagazineStatus(record.status),
    featured: record.featured,
    coverAssetId: record.coverAssetId ?? null,
    coverPlacement: coverPlacementSchema.safeParse(record.coverPlacement).success
      ? coverPlacementSchema.parse(record.coverPlacement)
      : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    sections: publicMagazine.sections ?? [],
    featuredArticleSlugs,
    cover: record.coverAsset
      ? {
          id: record.coverAsset.id,
          url: record.coverAsset.url,
          alt: record.coverAsset.alt,
          caption: record.coverAsset.caption ?? undefined,
          credit: record.coverAsset.credit ?? undefined,
        }
      : null,
  };
}

function toStoredSections(
  inputSections: Array<{
    key: string;
    title: string;
    description?: string;
    articleSlugs: string[];
    layout?: z.infer<typeof curationLayoutSchema>;
  }>,
): Prisma.InputJsonValue {
  const validated = z.array(curationSectionUpdateSchema).parse(
    inputSections.map((section) => ({
      key: section.key,
      title: section.title,
      description: section.description,
      articleSlugs: section.articleSlugs,
      layout: section.layout,
    })),
  );

  return validated as Prisma.InputJsonValue;
}

async function resolveArticleSlugMap(db: DbClient, requestedSlugs: string[]) {
  const uniqueSlugs = Array.from(new Set(requestedSlugs));
  if (uniqueSlugs.length === 0) {
    return new Map<string, string>();
  }

  const rows = await db.article.findMany({
    where: { slug: { in: uniqueSlugs } },
    select: { id: true, slug: true },
  });

  const slugToId = new Map(rows.map((row) => [row.slug, row.id]));
  const missing = uniqueSlugs.filter((slug) => !slugToId.has(slug));
  if (missing.length > 0) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Unknown article slug(s): ${missing.join(", ")}`,
    );
  }

  return slugToId;
}

export async function listAdminMagazines(query: ListAdminMagazinesQuery) {
  const where: Prisma.MagazineWhereInput = {};

  if (query.status) {
    where.status = toMagazineStatus(query.status);
  }

  const keyword = query.q?.trim();
  if (keyword) {
    where.OR = [
      { slug: { contains: keyword } },
      { title: { contains: keyword } },
      { subtitle: { contains: keyword } },
    ];
  }

  const totalItems = await prisma.magazine.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.magazine.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: adminMagazineSelect,
  });

  const items = rows.map((row) => mapAdminMagazine(row));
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

export async function getAdminMagazineByKey(key: string) {
  const magazine = await getMagazineOrThrow(prisma, key);
  return mapAdminMagazine(magazine);
}

export async function createAdminMagazine(
  input: z.infer<typeof createAdminMagazineBodySchema>,
) {
  const slug = normalizeSlug(input.slug);

  try {
    const created = await prisma.$transaction(async (tx) => {
      await assertMagazineSlugAvailable(tx, slug);
      await assertCoverAssetExists(tx, input.coverAssetId);
      await assertCoverAssetExists(tx, input.coverPlacement?.holdAssetId);

      const createdMagazine = await tx.magazine.create({
        data: {
          slug,
          title: input.title.trim(),
          subtitle: input.subtitle?.trim() ?? null,
          templateKey: input.templateKey.trim(),
          themeKey: input.themeKey.trim(),
          coverAssetId:
            input.coverAssetId === undefined ? null : input.coverAssetId,
          ...(input.coverPlacement !== undefined
            ? {
                coverPlacement:
                  input.coverPlacement === null
                    ? Prisma.DbNull
                    : (input.coverPlacement as Prisma.InputJsonValue),
              }
            : {}),
          featured: input.featured ?? false,
          status: MagazineStatus.DRAFT,
          sections: toStoredSections([]),
        },
        select: { id: true },
      });

      return getMagazineOrThrow(tx, createdMagazine.id);
    });

    return mapAdminMagazine(created);
  } catch (error) {
    if (isSlugConflictError(error)) {
      throw new ApiError(API_ERROR_CODE.CONFLICT, `Slug already exists: ${slug}`);
    }
    throw error;
  }
}

export async function updateAdminMagazine(
  key: string,
  input: z.infer<typeof patchAdminMagazineBodySchema>,
) {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await getMagazineOrThrow(tx, key);
      const data: Prisma.MagazineUncheckedUpdateInput = {};

      if (input.slug !== undefined) {
        const slug = normalizeSlug(input.slug);
        await assertMagazineSlugAvailable(tx, slug, existing.id);
        data.slug = slug;
      }
      if (input.title !== undefined) {
        data.title = input.title.trim();
      }
      if (input.subtitle !== undefined) {
        data.subtitle = input.subtitle?.trim() ?? null;
      }
      if (input.templateKey !== undefined) {
        data.templateKey = input.templateKey.trim();
      }
      if (input.themeKey !== undefined) {
        data.themeKey = input.themeKey.trim();
      }
      if (input.featured !== undefined) {
        data.featured = input.featured;
      }
      if (input.coverAssetId !== undefined) {
        await assertCoverAssetExists(tx, input.coverAssetId);
        data.coverAssetId = input.coverAssetId;
      }
      if (input.coverPlacement !== undefined) {
        await assertCoverAssetExists(tx, input.coverPlacement?.holdAssetId);
        data.coverPlacement =
          input.coverPlacement === null
            ? Prisma.DbNull
            : (input.coverPlacement as Prisma.InputJsonValue);
      }

      await tx.magazine.update({
        where: { id: existing.id },
        data,
        select: { id: true },
      });

      return getMagazineOrThrow(tx, existing.id);
    });

    return mapAdminMagazine(updated);
  } catch (error) {
    if (isSlugConflictError(error)) {
      throw new ApiError(API_ERROR_CODE.CONFLICT, "Slug already exists.");
    }
    throw error;
  }
}

export async function updateMagazineCuration(
  key: string,
  input: z.infer<typeof putMagazineCurationBodySchema>,
) {
  const normalizedSections =
    "featured" in input
      ? (() => {
          const featuredSlugs = normalizeArticleSlugList(input.featured ?? []);
          const transformedSections: Array<{
            key: string;
            title: string;
            description?: string;
            articleSlugs: string[];
            layout: z.infer<typeof curationLayoutSchema>;
          }> = input.sections.map((section, index) => {
            const baseKey = normalizeSlug(section.title);
            return {
              key: baseKey || `section-${index + 1}`,
              title: section.title.trim(),
              description: section.description?.trim(),
              articleSlugs: normalizeArticleSlugList(section.articleSlugs),
              layout: "list",
            };
          });

          if (featuredSlugs.length > 0) {
            transformedSections.unshift({
              key: FEATURED_SECTION_KEY,
              title: "Featured",
              description: undefined,
              articleSlugs: featuredSlugs,
              layout: "carousel",
            });
          }

          return transformedSections;
        })()
      : input.sections.map((section) => ({
          key: normalizeSlug(section.key),
          title: section.title.trim(),
          description: section.description?.trim(),
          articleSlugs: normalizeArticleSlugList(section.articleSlugs ?? []),
          layout: section.layout ?? "list",
        }));

  if (normalizedSections.length > maxSections) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Sections cannot exceed ${maxSections}.`,
    );
  }

  const sectionKeySet = new Set<string>();
  const allSectionSlugs: string[] = [];

  for (const section of normalizedSections) {
    if (!section.key) {
      throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Section key cannot be empty.");
    }
    if (sectionKeySet.has(section.key)) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        `Duplicate section key: ${section.key}`,
      );
    }
    sectionKeySet.add(section.key);

    if (section.articleSlugs.length === 0) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        `Section "${section.title}" must include at least one article slug.`,
      );
    }

    if (section.articleSlugs.length > maxSectionItems) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        `Section "${section.title}" exceeds ${maxSectionItems} article slugs.`,
      );
    }

    const duplicatesInSection = findDuplicates(section.articleSlugs);
    if (duplicatesInSection.length > 0) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        `Duplicate article slug(s) in section "${section.title}": ${duplicatesInSection.join(", ")}`,
      );
    }

    allSectionSlugs.push(...section.articleSlugs);
  }

  const duplicateAcrossSections = findDuplicates(allSectionSlugs);
  if (duplicateAcrossSections.length > 0) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Duplicate article slug(s) across sections: ${duplicateAcrossSections.join(", ")}`,
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const magazine = await getMagazineOrThrow(tx, key);
    const articleSlugMap = await resolveArticleSlugMap(tx, allSectionSlugs);

    await tx.magazine.update({
      where: { id: magazine.id },
      data: {
        sections: toStoredSections(normalizedSections),
      },
      select: { id: true },
    });

    await tx.magazineArticle.deleteMany({
      where: { magazineId: magazine.id },
    });

    const createManyRows: Prisma.MagazineArticleCreateManyInput[] = [];
    let globalOrder = 0;

    for (const section of normalizedSections) {
      const isFeaturedSection = section.key === FEATURED_SECTION_KEY;
      for (const slug of section.articleSlugs) {
        createManyRows.push({
          magazineId: magazine.id,
          articleId: articleSlugMap.get(slug)!,
          sectionKey: section.key,
          isFeatured: isFeaturedSection,
          order: globalOrder,
        });
        globalOrder += 1;
      }
    }

    if (createManyRows.length > 0) {
      await tx.magazineArticle.createMany({
        data: createManyRows,
      });
    }

    return getMagazineOrThrow(tx, magazine.id);
  });

  return mapAdminMagazine(updated);
}

export async function getAdminMagazineCuration(key: string) {
  const magazine = await getMagazineOrThrow(prisma, key);

  const parsedSections = z.array(curationSectionUpdateSchema).safeParse(magazine.sections ?? []);
  const sections = parsedSections.success
    ? parsedSections.data
    : [];

  return {
    slug: magazine.slug,
    title: magazine.title,
    sections,
  };
}

export async function publishAdminMagazine(key: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const magazine = await getMagazineOrThrow(tx, key);
    assertCanPublish(magazine.status);

    await tx.magazine.update({
      where: { id: magazine.id },
      data: {
        status: MagazineStatus.PUBLISHED,
      },
      select: { id: true },
    });

    return getMagazineOrThrow(tx, magazine.id);
  });

  return mapAdminMagazine(updated);
}

export async function unpublishAdminMagazine(key: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const magazine = await getMagazineOrThrow(tx, key);
    assertCanUnpublish(magazine.status);

    await tx.magazine.update({
      where: { id: magazine.id },
      data: {
        status: MagazineStatus.DRAFT,
      },
      select: { id: true },
    });

    return getMagazineOrThrow(tx, magazine.id);
  });

  return mapAdminMagazine(updated);
}

export async function archiveAdminMagazine(key: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const magazine = await getMagazineOrThrow(tx, key);
    assertCanArchive(magazine.status);

    await tx.magazine.update({
      where: { id: magazine.id },
      data: {
        status: MagazineStatus.ARCHIVED,
      },
      select: { id: true },
    });

    return getMagazineOrThrow(tx, magazine.id);
  });

  return mapAdminMagazine(updated);
}
