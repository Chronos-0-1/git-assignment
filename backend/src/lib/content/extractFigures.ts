import type { BlockDTO } from "@/contracts";

export interface ExtractedFigure {
  order: number;
  assetUrl: string;
  alt?: string;
  caption?: string;
  credit?: string;
  blockType: "figure";
}

function isUsableUrl(value: string) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeText(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export function extractFiguresFromBlocks(blocks: BlockDTO[]): ExtractedFigure[] {
  const figures: ExtractedFigure[] = [];
  let figureOrder = 0;

  for (const block of blocks) {
    if (block.type !== "figure") {
      continue;
    }

    const assetUrl = normalizeText(block.figure.url);
    if (!assetUrl || !isUsableUrl(assetUrl)) {
      continue;
    }

    figures.push({
      order: figureOrder,
      assetUrl,
      alt: normalizeText(block.figure.alt),
      caption: normalizeText(block.figure.caption),
      credit: normalizeText(block.figure.credit),
      blockType: "figure",
    });
    figureOrder += 1;
  }

  return figures;
}

