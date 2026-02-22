import type { FigureDTO } from "@/contracts";

const DEFAULT_SUMMARY = "Summary unavailable.";
const FALLBACK_AUTHOR_SLUG = "unknown";
const FALLBACK_AUTHOR_NAME = "Unknown Author";

function toTrimmedNonEmpty(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeOptionalText(value: string | null | undefined): string | undefined {
  return toTrimmedNonEmpty(value);
}

export function normalizeSummary(value: string | null | undefined): string {
  return toTrimmedNonEmpty(value) ?? DEFAULT_SUMMARY;
}

export interface FigureLikeInput {
  url: string | null | undefined;
  alt: string | null | undefined;
  caption?: string | null | undefined;
  credit?: string | null | undefined;
}

export function normalizeFigure(input: FigureLikeInput | null | undefined): FigureDTO | undefined {
  if (!input) return undefined;

  const url = toTrimmedNonEmpty(input.url);
  const alt = toTrimmedNonEmpty(input.alt);
  if (!url || !alt) {
    return undefined;
  }

  const figure: FigureDTO = {
    url,
    alt,
  };

  const caption = toTrimmedNonEmpty(input.caption);
  if (caption) {
    figure.caption = caption;
  }

  const credit = toTrimmedNonEmpty(input.credit);
  if (credit) {
    figure.credit = credit;
  }

  return figure;
}

export interface AuthorLikeInput {
  slug: string | null | undefined;
  name: string | null | undefined;
  bio?: string | null | undefined;
}

export function normalizeAuthor(input: AuthorLikeInput | null | undefined): {
  slug: string;
  name: string;
  bio?: string;
} {
  const slug = toTrimmedNonEmpty(input?.slug) ?? FALLBACK_AUTHOR_SLUG;
  const name = toTrimmedNonEmpty(input?.name) ?? FALLBACK_AUTHOR_NAME;
  const bio = toTrimmedNonEmpty(input?.bio);

  if (bio) {
    return { slug, name, bio };
  }

  return { slug, name };
}
