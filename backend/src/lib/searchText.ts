import { z } from "zod";
import { blockSchema, type BlockDTO } from "@/contracts";
import { extractTextFromBlocks } from "@/lib/search/extractTextFromBlocks";

const SEARCH_TEXT_MAX_LEN = 20_000;

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ");
}

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function sanitizeSegment(value: string | null | undefined) {
  if (!value) return "";
  const cleaned = normalizeWhitespace(stripHtml(value));
  return cleaned;
}

function sanitizeTextArray(values: Array<string | null | undefined>) {
  return values
    .map((value) => sanitizeSegment(value ?? ""))
    .filter((value) => value.length > 0);
}

export interface BuildArticleSearchTextInput {
  title: string;
  dek?: string | null;
  tags?: string[];
  authors?: string[];
  magazineTitle?: string | null;
  blocks?: BlockDTO[] | unknown;
}

export function buildArticleSearchText(input: BuildArticleSearchTextInput) {
  const parsedBlocks = z.array(blockSchema).safeParse(input.blocks ?? []);
  const blockText = parsedBlocks.success ? extractTextFromBlocks(parsedBlocks.data) : "";
  const segments = sanitizeTextArray([
    input.title,
    input.dek ?? "",
    input.magazineTitle ?? "",
    ...(input.tags ?? []),
    ...(input.authors ?? []),
    blockText,
  ]);

  const merged = normalizeWhitespace(segments.join(" "));
  if (merged.length <= SEARCH_TEXT_MAX_LEN) {
    return merged;
  }

  return merged.slice(0, SEARCH_TEXT_MAX_LEN).trim();
}
