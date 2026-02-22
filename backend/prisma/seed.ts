import { ArticleStatus, Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import {
  articleCardSchema,
  articleDetailSchema,
  blockSchema,
  createIapProductBodySchema,
  magazineSchema,
  type BlockDTO,
  type FigureDTO,
} from "../src/contracts";
import { articleCardsData, articleDetailsData } from "../src/data/articles";
import { magazinesData } from "../src/data/magazines";
import { rebuildArticleDerivedById } from "../src/lib/content/derivedBuilder";

const prisma = new PrismaClient();
type DbClient = PrismaClient | Prisma.TransactionClient;

const entitlementSeedSchema = z
  .object({
    key: z.string().min(1).max(120),
    description: z.string().min(1).max(500).optional(),
  })
  .strict();

const entitlementSeedData = [
  {
    key: "premium",
    description: "Premium subscription access",
  },
] satisfies z.input<typeof entitlementSeedSchema>[];

const iapProductsSeedData = [
  {
    key: "premium_monthly_apple",
    platform: "APPLE" as const,
    storeProductId: "com.yourcompany.arte.premium.monthly",
    productType: "SUBSCRIPTION" as const,
    title: "ARTE Premium Monthly (Apple)",
    description: "Monthly premium subscription for Apple App Store.",
    active: true,
  },
  {
    key: "premium_monthly_google",
    platform: "GOOGLE" as const,
    storeProductId: "premium_monthly",
    productType: "SUBSCRIPTION" as const,
    title: "ARTE Premium Monthly (Google)",
    description: "Monthly premium subscription for Google Play.",
    active: true,
  },
] satisfies z.input<typeof createIapProductBodySchema>[];

const productEntitlementSeedSchema = z
  .object({
    productKey: z.string().min(1).max(120),
    entitlementKey: z.string().min(1).max(120),
  })
  .strict();

const productEntitlementSeedData = [
  {
    productKey: "premium_monthly_apple",
    entitlementKey: "premium",
  },
  {
    productKey: "premium_monthly_google",
    entitlementKey: "premium",
  },
] satisfies z.input<typeof productEntitlementSeedSchema>[];

function assertUnique(values: string[], label: string) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const value of values) {
    if (seen.has(value)) {
      duplicates.add(value);
      continue;
    }

    seen.add(value);
  }

  if (duplicates.size > 0) {
    throw new Error(`[seed] Duplicate ${label}: ${Array.from(duplicates).join(", ")}`);
  }
}

function validateSeedDataset(
  cards: z.infer<typeof articleCardSchema>[],
  details: z.infer<typeof articleDetailSchema>[],
  magazines: z.infer<typeof magazineSchema>[],
) {
  if (cards.length < 2) {
    throw new Error("[seed] At least 2 article cards are required.");
  }

  if (magazines.length < 1) {
    throw new Error("[seed] At least 1 magazine is required.");
  }

  assertUnique(
    cards.map((card) => card.slug),
    "article slug(s) in cards",
  );
  assertUnique(
    details.map((detail) => detail.slug),
    "article slug(s) in details",
  );
  assertUnique(
    magazines.map((magazine) => magazine.slug),
    "magazine slug(s)",
  );

  const cardSlugSet = new Set(cards.map((card) => card.slug));
  for (const detail of details) {
    if (!cardSlugSet.has(detail.slug)) {
      throw new Error(`[seed] Article detail has no matching card: ${detail.slug}`);
    }
  }

  const magazineSlugSet = new Set(magazines.map((magazine) => magazine.slug));
  for (const card of cards) {
    if (card.magazineSlug && !magazineSlugSet.has(card.magazineSlug)) {
      throw new Error(
        `[seed] Article "${card.slug}" references missing magazine "${card.magazineSlug}".`,
      );
    }
  }
}

function toDate(value?: string | null) {
  if (!value) return null;
  return new Date(value);
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function upsertAsset(db: DbClient, figure?: FigureDTO) {
  if (!figure) return null;

  const asset = await db.asset.upsert({
    where: { url: figure.url },
    update: {
      alt: figure.alt,
      caption: figure.caption ?? null,
      credit: figure.credit ?? null,
    },
    create: {
      url: figure.url,
      alt: figure.alt,
      caption: figure.caption ?? null,
      credit: figure.credit ?? null,
    },
  });

  return asset.id;
}

async function seed() {
  // 1) Contracts-level validation gate: fail fast on malformed sample data.
  const cards = z.array(articleCardSchema).parse(articleCardsData);
  const details = z.array(articleDetailSchema).parse(articleDetailsData);
  const magazines = z.array(magazineSchema).parse(magazinesData);
  const entitlementSeeds = z.array(entitlementSeedSchema).parse(entitlementSeedData);
  const iapProductSeeds = z.array(createIapProductBodySchema).parse(iapProductsSeedData);
  const productEntitlementSeeds = z
    .array(productEntitlementSeedSchema)
    .parse(productEntitlementSeedData);
  validateSeedDataset(cards, details, magazines);

  const detailBySlug = new Map(details.map((detail) => [detail.slug, detail]));
  const magazineBySlug = new Map(magazines.map((magazine) => [magazine.slug, magazine]));
  const curationOrderByMagazine = new Map<string, number>();

  await prisma.$transaction(async (tx) => {
    for (const magazine of magazines) {
      const coverAssetId = await upsertAsset(tx, magazine.cover);

      await tx.magazine.upsert({
        where: { slug: magazine.slug },
        update: {
          title: magazine.title,
          templateKey: magazine.templateKey,
          themeKey: magazine.themeKey,
          featured: magazine.featured ?? false,
          sections: (magazine.sections ?? null) as Prisma.InputJsonValue,
          coverAssetId,
        },
        create: {
          slug: magazine.slug,
          title: magazine.title,
          templateKey: magazine.templateKey,
          themeKey: magazine.themeKey,
          featured: magazine.featured ?? false,
          sections: (magazine.sections ?? null) as Prisma.InputJsonValue,
          coverAssetId,
        },
      });
    }

    for (const card of cards) {
      const detail = detailBySlug.get(card.slug);
      const articleTitle = detail?.title ?? card.title;
      const articleSummary = detail?.summary ?? card.summary;
      const articlePublishedAt = toDate(detail?.publishedAt ?? card.publishedAt);
      const authorInput = detail?.author ?? card.author;
      const blocks: BlockDTO[] = detail?.blocks ?? [
        {
          type: "paragraph",
          text: articleSummary,
        },
      ];
      z.array(blockSchema).parse(blocks);
      const cover = detail?.cover ?? card.cover;
      const coverAssetId = await upsertAsset(tx, cover);

      for (const block of blocks) {
        if (block.type === "figure") {
          await upsertAsset(tx, block.figure);
        }
      }

      const author = await tx.author.upsert({
        where: { slug: authorInput.slug },
        update: {
          name: authorInput.name,
          bio: detail?.author.bio ?? null,
        },
        create: {
          slug: authorInput.slug,
          name: authorInput.name,
          bio: detail?.author.bio ?? null,
        },
      });

      const article = await tx.article.upsert({
        where: { slug: card.slug },
        update: {
          title: articleTitle,
          dek: articleSummary,
          status: articlePublishedAt ? ArticleStatus.PUBLISHED : ArticleStatus.DRAFT,
          publishedAt: articlePublishedAt,
          scheduledAt: null,
          coverAssetId,
          blocks: blocks as Prisma.InputJsonValue,
        },
        create: {
          slug: card.slug,
          title: articleTitle,
          dek: articleSummary,
          status: articlePublishedAt ? ArticleStatus.PUBLISHED : ArticleStatus.DRAFT,
          publishedAt: articlePublishedAt,
          scheduledAt: null,
          coverAssetId,
          blocks: blocks as Prisma.InputJsonValue,
        },
      });

      await tx.articleAuthor.upsert({
        where: {
          articleId_authorId: {
            articleId: article.id,
            authorId: author.id,
          },
        },
        update: {
          order: 0,
          role: "author",
        },
        create: {
          articleId: article.id,
          authorId: author.id,
          order: 0,
          role: "author",
        },
      });

      const tagNames = [...new Set([...(detail?.tags ?? []), ...card.tags])];
      for (const tagName of tagNames) {
        const tag = await tx.tag.upsert({
          where: { slug: slugify(tagName) },
          update: { name: tagName },
          create: {
            slug: slugify(tagName),
            name: tagName,
          },
        });

        await tx.articleTag.upsert({
          where: {
            articleId_tagId: {
              articleId: article.id,
              tagId: tag.id,
            },
          },
          update: {},
          create: {
            articleId: article.id,
            tagId: tag.id,
          },
        });
      }

      await rebuildArticleDerivedById(tx, article.id, { force: true });

      const linkedMagazineSlug = detail?.magazine?.slug ?? card.magazineSlug;
      if (!linkedMagazineSlug) continue;

      const linkedMagazine = magazineBySlug.get(linkedMagazineSlug);
      if (!linkedMagazine) continue;

      const dbMagazine = await tx.magazine.findUnique({
        where: { slug: linkedMagazineSlug },
        select: { id: true, sections: true },
      });
      if (!dbMagazine) continue;

      const currentOrder = curationOrderByMagazine.get(linkedMagazineSlug) ?? 0;
      curationOrderByMagazine.set(linkedMagazineSlug, currentOrder + 1);

      const sectionKeys =
        Array.isArray(linkedMagazine.sections) && linkedMagazine.sections.length > 0
          ? linkedMagazine.sections.map((section) => section.key)
          : [];
      const matchedSectionKey = sectionKeys.find((sectionKey) =>
        tagNames.some((tag) => slugify(tag) === slugify(sectionKey)),
      );
      const sectionKey = matchedSectionKey ?? sectionKeys[0] ?? null;

      await tx.magazineArticle.upsert({
        where: {
          magazineId_articleId: {
            magazineId: dbMagazine.id,
            articleId: article.id,
          },
        },
        update: {
          order: currentOrder,
          sectionKey,
          isFeatured: currentOrder === 0,
        },
        create: {
          magazineId: dbMagazine.id,
          articleId: article.id,
          order: currentOrder,
          sectionKey,
          isFeatured: currentOrder === 0,
        },
      });
    }

    const entitlementIdByKey = new Map<string, string>();
    const productIdByKey = new Map<string, string>();

    for (const entitlementSeed of entitlementSeeds) {
      const entitlement = await tx.entitlement.upsert({
        where: { key: entitlementSeed.key },
        update: {
          description: entitlementSeed.description ?? null,
        },
        create: {
          key: entitlementSeed.key,
          description: entitlementSeed.description ?? null,
        },
      });
      entitlementIdByKey.set(entitlementSeed.key, entitlement.id);
    }

    for (const productSeed of iapProductSeeds) {
      const product = await tx.iapProduct.upsert({
        where: { key: productSeed.key },
        update: {
          platform: productSeed.platform,
          storeProductId: productSeed.storeProductId,
          productType: productSeed.productType ?? "SUBSCRIPTION",
          title: productSeed.title,
          description: productSeed.description ?? null,
          active: productSeed.active ?? true,
        },
        create: {
          key: productSeed.key,
          platform: productSeed.platform,
          storeProductId: productSeed.storeProductId,
          productType: productSeed.productType ?? "SUBSCRIPTION",
          title: productSeed.title,
          description: productSeed.description ?? null,
          active: productSeed.active ?? true,
        },
        select: { id: true },
      });
      productIdByKey.set(productSeed.key, product.id);
    }

    for (const mapping of productEntitlementSeeds) {
      const productId = productIdByKey.get(mapping.productKey);
      const entitlementId = entitlementIdByKey.get(mapping.entitlementKey);

      if (!productId || !entitlementId) {
        throw new Error(
          `[seed] Invalid product-entitlement mapping: ${mapping.productKey} -> ${mapping.entitlementKey}`,
        );
      }

      await tx.productEntitlement.upsert({
        where: {
          productId_entitlementId: {
            productId,
            entitlementId,
          },
        },
        update: {},
        create: {
          productId,
          entitlementId,
        },
      });
    }

    const experimentEnv =
      process.env.APP_ENV?.trim().toLowerCase() === "production"
        ? "production"
        : "staging";

    await tx.experiment.upsert({
      where: {
        env_key: {
          env: experimentEnv,
          key: "paywall_v1",
        },
      },
      update: {
        status: "running",
        description: "Paywall copy/layout/default-plan experiment v1",
        variants: [
          {
            id: "A",
            weight: 50,
            config: {
              headline: "한 편의 에세이를 더 깊게",
              subhead: "매주 큐레이션 · 전체 아카이브 · 오프라인 저장",
              cta: "구독 시작하기",
              defaultPlan: "yearly",
              layout: "minimal",
              triggerType: "onPremiumOpen",
            },
          },
          {
            id: "B",
            weight: 50,
            config: {
              headline: "ARTE 전체 아카이브를 여세요",
              subhead: "광고 없이 · 오프라인 · 프리미엄 섹션",
              cta: "프리미엄 열기",
              defaultPlan: "monthly",
              layout: "editorial",
              triggerType: "onPremiumOpen",
            },
          },
        ] as Prisma.InputJsonValue,
      },
      create: {
        env: experimentEnv,
        key: "paywall_v1",
        status: "running",
        description: "Paywall copy/layout/default-plan experiment v1",
        variants: [
          {
            id: "A",
            weight: 50,
            config: {
              headline: "한 편의 에세이를 더 깊게",
              subhead: "매주 큐레이션 · 전체 아카이브 · 오프라인 저장",
              cta: "구독 시작하기",
              defaultPlan: "yearly",
              layout: "minimal",
              triggerType: "onPremiumOpen",
            },
          },
          {
            id: "B",
            weight: 50,
            config: {
              headline: "ARTE 전체 아카이브를 여세요",
              subhead: "광고 없이 · 오프라인 · 프리미엄 섹션",
              cta: "프리미엄 열기",
              defaultPlan: "monthly",
              layout: "editorial",
              triggerType: "onPremiumOpen",
            },
          },
        ] as Prisma.InputJsonValue,
      },
    });
  });

  const [articleCount, authorCount, tagCount, magazineCount, entitlementCount, iapProductCount] =
    await Promise.all([
    prisma.article.count(),
    prisma.author.count(),
    prisma.tag.count(),
    prisma.magazine.count(),
    prisma.entitlement.count(),
    prisma.iapProduct.count(),
  ]);

  console.log(
    `[seed] done: articles=${articleCount}, authors=${authorCount}, tags=${tagCount}, magazines=${magazineCount}, entitlements=${entitlementCount}, iapProducts=${iapProductCount}`,
  );
}

seed()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Seed completed successfully.");
  })
  .catch(async (error) => {
    await prisma.$disconnect();
    console.error("Seed failed.");
    console.error(error);
    process.exit(1);
  });
