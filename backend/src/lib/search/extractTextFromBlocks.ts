import type { BlockDTO } from "@/contracts";

const MAX_TEXT_LENGTH = 50_000;

const EXCLUDED_EXACT_KEYS = new Set(["url", "src", "href"]);
const EXCLUDED_SUFFIXES = ["Url", "URL", "Src", "Href"];

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ");
}

function isExcludedKey(keyPath: string) {
  const lastSegment = keyPath.split(".").pop()?.split("[").shift() ?? "";
  if (EXCLUDED_EXACT_KEYS.has(lastSegment.toLowerCase())) {
    return true;
  }

  return EXCLUDED_SUFFIXES.some((suffix) => lastSegment.endsWith(suffix));
}

function collectStrings(
  value: unknown,
  output: string[],
  keyPath = "",
) {
  if (typeof value === "string") {
    if (isExcludedKey(keyPath)) {
      return;
    }
    const cleaned = normalizeWhitespace(stripHtml(value));
    if (cleaned) {
      output.push(cleaned);
    }
    return;
  }

  if (!value || typeof value !== "object") {
    return;
  }

  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      collectStrings(value[index], output, `${keyPath}[${index}]`);
    }
    return;
  }

  for (const [key, nested] of Object.entries(value)) {
    const nextPath = keyPath ? `${keyPath}.${key}` : key;
    collectStrings(nested, output, nextPath);
  }
}

export function extractTextFromBlocks(blocks: BlockDTO[]) {
  const chunks: string[] = [];

  for (const block of blocks) {
    collectStrings(block, chunks, block.type);
    if (chunks.length >= 2000) {
      break;
    }
  }

  const joined = normalizeWhitespace(chunks.join(" "));
  if (joined.length <= MAX_TEXT_LENGTH) {
    return joined;
  }

  return joined.slice(0, MAX_TEXT_LENGTH).trim();
}
