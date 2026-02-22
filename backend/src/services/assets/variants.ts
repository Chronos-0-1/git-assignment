import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { generateVariantsFromBuffer, type VariantFormat } from "@/lib/image/variants";
import { prisma } from "@/lib/prisma";
import { getStorageDriver } from "@/lib/storage";

const DEFAULT_VARIANTS_WIDTHS = [720, 1080, 1440];
const DEFAULT_VARIANTS_FORMATS: VariantFormat[] = ["webp"];
const DEFAULT_VARIANTS_QUALITY = 78;
const DEFAULT_MAX_SOURCE_BYTES = 10 * 1024 * 1024;

export interface AssetVariantItem {
  id: string;
  assetId: string;
  format: string;
  width: number;
  height?: number;
  url: string;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: string;
}

export interface VariantGenerationOptions {
  widths?: number[];
  formats?: string[];
  quality?: number;
}

export interface CreateMissingVariantsResult {
  created: number;
  skipped: number;
}

function readFlagEnv(value: string | undefined, fallback: boolean) {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function readPositiveIntEnv(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function parseWidths(raw: string | undefined, fallback: number[]) {
  if (!raw) return fallback;
  const parsed = raw
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((entry) => Number.isFinite(entry) && entry > 0)
    .map((entry) => Math.floor(entry));
  return parsed.length > 0 ? parsed : fallback;
}

function normalizeFormat(format: string): VariantFormat | null {
  const normalized = format.trim().toLowerCase();
  if (normalized === "webp" || normalized === "jpeg" || normalized === "png") {
    return normalized;
  }
  if (normalized === "jpg") {
    return "jpeg";
  }
  return null;
}

function parseFormats(raw: string | undefined, fallback: VariantFormat[]) {
  if (!raw) return fallback;
  const parsed: VariantFormat[] = [];
  for (const token of raw.split(",")) {
    const normalized = normalizeFormat(token);
    if (normalized) {
      parsed.push(normalized);
    }
  }

  const unique = Array.from(new Set(parsed));
  return unique.length > 0 ? unique : fallback;
}

function toVariantKey(storageKey: string, width: number, format: VariantFormat) {
  const normalized = storageKey.trim().replace(/\\/g, "/");
  const withoutExtension = normalized.replace(/\.[^/.]+$/, "");

  const variantRoot = withoutExtension.startsWith("images/")
    ? `images/variants/${withoutExtension.slice("images/".length)}`
    : withoutExtension.startsWith("uploads/")
      ? `uploads/variants/${withoutExtension.slice("uploads/".length)}`
      : `variants/${withoutExtension}`;

  const extension = format === "jpeg" ? "jpg" : format;
  return `${variantRoot}/w${width}.${extension}`;
}

function selectGenerationPolicy(options?: VariantGenerationOptions) {
  const envWidths = parseWidths(process.env.ASSET_VARIANTS_WIDTHS, DEFAULT_VARIANTS_WIDTHS);
  const envFormats = parseFormats(process.env.ASSET_VARIANTS_FORMATS, DEFAULT_VARIANTS_FORMATS);
  const envQuality = readPositiveIntEnv(
    process.env.ASSET_VARIANTS_QUALITY,
    DEFAULT_VARIANTS_QUALITY,
  );

  const optionWidths = options?.widths?.filter((value) => Number.isFinite(value) && value > 0);
  const optionFormats = options?.formats
    ?.map((value) => normalizeFormat(value))
    .filter((value): value is VariantFormat => Boolean(value));

  return {
    widths: optionWidths && optionWidths.length > 0 ? optionWidths : envWidths,
    formats: optionFormats && optionFormats.length > 0 ? optionFormats : envFormats,
    quality: options?.quality ? readPositiveIntEnv(String(options.quality), envQuality) : envQuality,
    maxSourceBytes: readPositiveIntEnv(
      process.env.ASSET_VARIANTS_MAX_SOURCE_BYTES,
      DEFAULT_MAX_SOURCE_BYTES,
    ),
  };
}

function createVariantFingerprint(format: string, width: number) {
  return `${format}:${width}`;
}

export function isAssetVariantsEnabled() {
  return readFlagEnv(process.env.ASSET_VARIANTS_ENABLED, true);
}

export function isAutogenOnUploadEnabled() {
  return readFlagEnv(process.env.ASSET_VARIANTS_AUTOGEN_ON_UPLOAD, true);
}

export async function listAssetVariants(assetId: string): Promise<AssetVariantItem[]> {
  const assetExists = await prisma.asset.findUnique({
    where: { id: assetId },
    select: { id: true },
  });

  if (!assetExists) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Asset not found.");
  }

  const rows = await prisma.assetVariant.findMany({
    where: { assetId },
    orderBy: [{ width: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      assetId: true,
      format: true,
      width: true,
      height: true,
      url: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    assetId: row.assetId,
    format: row.format,
    width: row.width,
    height: row.height ?? undefined,
    url: row.url,
    mimeType: row.mimeType ?? undefined,
    sizeBytes: row.sizeBytes ?? undefined,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createMissingVariantsForAsset(
  assetId: string,
  options?: VariantGenerationOptions,
): Promise<CreateMissingVariantsResult> {
  if (!isAssetVariantsEnabled()) {
    return { created: 0, skipped: 0 };
  }

  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    select: {
      id: true,
      storageKey: true,
      sizeBytes: true,
      variants: {
        select: {
          format: true,
          width: true,
        },
      },
    },
  });

  if (!asset) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Asset not found.");
  }

  if (!asset.storageKey) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Asset does not have a storage key. Variants generation is unavailable.",
    );
  }

  const policy = selectGenerationPolicy(options);

  const existingKeys = new Set(
    asset.variants.map((item) => createVariantFingerprint(item.format, item.width)),
  );

  const storage = getStorageDriver();
  const original = await storage.getObject({ key: asset.storageKey });

  const sourceSize = asset.sizeBytes ?? original.body.byteLength;
  if (sourceSize > policy.maxSourceBytes) {
    return {
      created: 0,
      skipped: policy.widths.length * policy.formats.length,
    };
  }

  const generated = await generateVariantsFromBuffer(original.body, {
    widths: policy.widths,
    formats: policy.formats,
    quality: policy.quality,
  });

  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const variant of generated.variants) {
    const fingerprint = createVariantFingerprint(variant.format, variant.width);
    if (existingKeys.has(fingerprint)) {
      skipped += 1;
      continue;
    }

    try {
      const storageKey = toVariantKey(asset.storageKey, variant.width, variant.format);
      const upload = await storage.putObject({
        key: storageKey,
        body: variant.buffer,
        contentType: variant.mimeType,
      });

      await prisma.assetVariant.upsert({
        where: {
          assetId_format_width: {
            assetId: asset.id,
            format: variant.format,
            width: variant.width,
          },
        },
        create: {
          assetId: asset.id,
          format: variant.format,
          width: variant.width,
          height: variant.height,
          url: upload.publicUrl,
          storageKey,
          mimeType: variant.mimeType,
          sizeBytes: variant.sizeBytes,
        },
        update: {
          height: variant.height,
          url: upload.publicUrl,
          storageKey,
          mimeType: variant.mimeType,
          sizeBytes: variant.sizeBytes,
        },
        select: { id: true },
      });

      created += 1;
      existingKeys.add(fingerprint);
    } catch {
      failed += 1;
    }
  }

  if (created === 0 && failed > 0 && skipped === 0) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Failed to persist generated image variants.");
  }

  skipped += failed;
  return {
    created,
    skipped,
  };
}

export async function createMissingVariantsForAllAssets(input?: {
  limit?: number;
  onlyMissing?: boolean;
}) {
  const limit = readPositiveIntEnv(String(input?.limit ?? ""), 50);
  const onlyMissing = input?.onlyMissing ?? true;

  const rows = await prisma.asset.findMany({
    where: {
      deletedAt: null,
      storageKey: {
        not: null,
      },
      ...(onlyMissing
        ? {
            variants: {
              none: {},
            },
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
    },
  });

  let processed = 0;
  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const row of rows) {
    try {
      const result = await createMissingVariantsForAsset(row.id);
      processed += 1;
      created += result.created;
      skipped += result.skipped;
    } catch {
      failed += 1;
    }
  }

  return {
    scanned: rows.length,
    processed,
    created,
    skipped,
    failed,
  };
}
