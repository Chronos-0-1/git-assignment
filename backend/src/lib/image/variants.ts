import sharp from "sharp";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

export type VariantFormat = "webp" | "jpeg" | "png";

export interface GenerateVariantsOptions {
  widths: number[];
  formats: VariantFormat[];
  quality: number;
}

export interface GeneratedVariant {
  format: VariantFormat;
  width: number;
  height: number;
  buffer: Buffer;
  mimeType: string;
  sizeBytes: number;
}

export interface GenerateVariantsResult {
  sourceWidth: number;
  sourceHeight: number;
  variants: GeneratedVariant[];
}

function clampQuality(value: number) {
  if (!Number.isFinite(value)) return 78;
  return Math.max(1, Math.min(100, Math.floor(value)));
}

function normalizeWidths(widths: number[], sourceWidth: number) {
  const unique = new Set<number>();
  for (const width of widths) {
    if (!Number.isFinite(width)) continue;
    const normalized = Math.floor(width);
    if (normalized > 0 && normalized <= sourceWidth) {
      unique.add(normalized);
    }
  }

  return [...unique].sort((a, b) => a - b);
}

function formatToMimeType(format: VariantFormat) {
  if (format === "webp") return "image/webp";
  if (format === "jpeg") return "image/jpeg";
  return "image/png";
}

async function renderVariant(
  sourceBuffer: Buffer,
  format: VariantFormat,
  width: number,
  quality: number,
): Promise<GeneratedVariant> {
  let pipeline = sharp(sourceBuffer, { failOn: "none" }).rotate().resize({
    width,
    fit: "inside",
    withoutEnlargement: true,
  });

  if (format === "webp") {
    pipeline = pipeline.webp({ quality });
  } else if (format === "jpeg") {
    pipeline = pipeline.jpeg({ quality });
  } else {
    pipeline = pipeline.png({ quality });
  }

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  if (!info.width || !info.height) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to resolve generated variant dimensions.");
  }

  return {
    format,
    width: info.width,
    height: info.height,
    buffer: data,
    mimeType: formatToMimeType(format),
    sizeBytes: info.size,
  };
}

export async function generateVariantsFromBuffer(
  sourceBuffer: Buffer,
  options: GenerateVariantsOptions,
): Promise<GenerateVariantsResult> {
  let sourceMeta;
  try {
    sourceMeta = await sharp(sourceBuffer, { failOn: "none" }).metadata();
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid source image data for variants generation.");
  }

  if (!sourceMeta.width || !sourceMeta.height) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid source image dimensions.");
  }

  const sourceWidth = sourceMeta.width;
  const sourceHeight = sourceMeta.height;
  const safeQuality = clampQuality(options.quality);
  const widths = normalizeWidths(options.widths, sourceWidth);
  const formats = Array.from(new Set(options.formats));

  if (widths.length === 0 || formats.length === 0) {
    return {
      sourceWidth,
      sourceHeight,
      variants: [],
    };
  }

  const variants: GeneratedVariant[] = [];
  for (const format of formats) {
    for (const width of widths) {
      try {
        const rendered = await renderVariant(sourceBuffer, format, width, safeQuality);
        variants.push(rendered);
      } catch {
        // Skip per-size/per-format failure to avoid collapsing whole generation.
      }
    }
  }

  if (variants.length === 0) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to generate image variants.");
  }

  return {
    sourceWidth,
    sourceHeight,
    variants,
  };
}
