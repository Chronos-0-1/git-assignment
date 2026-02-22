import { z } from "zod";
import { magazineSectionSchema } from "@/contracts";

export const FEATURED_SECTION_KEY = "featured";
const FALLBACK_SECTION_KEY = "general";

export interface MagazineCurationArticle {
  sectionKey: string | null;
  isFeatured: boolean;
  order: number;
  article: {
    slug: string;
  };
}

function uniquePush(target: string[], slug: string) {
  if (!target.includes(slug)) {
    target.push(slug);
  }
}

export function buildMagazineSections(
  rawSections: unknown,
  articleCurations: MagazineCurationArticle[],
) {
  const parsedSections = z.array(magazineSectionSchema).safeParse(rawSections ?? []);
  const metadataSections = parsedSections.success ? parsedSections.data : [];

  const featuredArticleSlugs: string[] = [];
  const sectionArticleMap = new Map<string, string[]>();

  for (const curation of articleCurations) {
    const slug = curation.article.slug;
    const sectionKey =
      curation.sectionKey?.trim() || (curation.isFeatured ? FEATURED_SECTION_KEY : FALLBACK_SECTION_KEY);

    if (curation.isFeatured || sectionKey === FEATURED_SECTION_KEY) {
      uniquePush(featuredArticleSlugs, slug);
      continue;
    }

    const sectionList = sectionArticleMap.get(sectionKey) ?? [];
    uniquePush(sectionList, slug);
    sectionArticleMap.set(sectionKey, sectionList);
  }

  const usedKeys = new Set<string>();
  const sections = metadataSections
    .filter((section) => section.key !== FEATURED_SECTION_KEY)
    .map((section) => {
      usedKeys.add(section.key);
      const articleSlugs = sectionArticleMap.get(section.key) ?? section.articleSlugs ?? [];

      return {
        key: section.key,
        title: section.title,
        description: section.description,
        articleSlugs,
      };
    });

  for (const [key, articleSlugs] of sectionArticleMap.entries()) {
    if (usedKeys.has(key)) {
      continue;
    }

    sections.push({
      key,
      title: key,
      description: undefined,
      articleSlugs,
    });
  }

  if (featuredArticleSlugs.length > 0) {
    const featuredMeta = metadataSections.find((section) => section.key === FEATURED_SECTION_KEY);
    sections.unshift({
      key: FEATURED_SECTION_KEY,
      title: featuredMeta?.title ?? "Featured",
      description: featuredMeta?.description,
      articleSlugs: featuredArticleSlugs,
    });
  }

  return sections.length > 0 ? sections : undefined;
}
