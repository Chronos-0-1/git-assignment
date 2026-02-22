import crypto from "node:crypto";
import { z } from "zod";
import { assetSchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import { buildPublicAssetUrl, createR2PresignedUploadUrl } from "@/lib/r2-presign";

const DEFAULT_VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];
const DEFAULT_ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  ...DEFAULT_VIDEO_MIME,
];
const DEFAULT_MAX_BYTES = 25 * 1024 * 1024;
const DEFAULT_SIGNED_URL_TTL_SEC = 900;

function parseAllowedMimeList(raw: string | undefined) {
  const values = raw
    ?.split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (!values || values.length === 0) {
    return DEFAULT_ALLOWED_MIME;
  }
  const videoUploadDisabled = process.env.ASSET_ALLOW_VIDEO_UPLOAD?.trim() === "0";
  if (videoUploadDisabled) {
    return values;
  }
  return Array.from(new Set([...values, ...DEFAULT_VIDEO_MIME]));
}

function contentTypeAllowed(contentType: string, allowedMimeList: string[]) {
  const normalized = contentType.trim().toLowerCase();
  return allowedMimeList.some((allowed) => {
    if (allowed.endsWith("/*")) {
      const prefix = allowed.slice(0, allowed.length - 1);
      return normalized.startsWith(prefix);
    }
    return normalized === allowed;
  });
}

function readPositiveInt(
  value: string | undefined,
  fallbackValue: number,
  variableName: string,
) {
  if (!value) return fallbackValue;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      `Invalid environment value: ${variableName}`,
    );
  }
  return parsed;
}

function readStorageConfig() {
  const endpoint = process.env.R2_ENDPOINT?.trim();
  const bucket = process.env.R2_BUCKET?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const publicBaseUrl =
    process.env.ASSET_PUBLIC_BASE_URL?.trim() ?? process.env.R2_PUBLIC_BASE_URL?.trim();

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Asset storage is not configured.",
    );
  }

  const region = process.env.R2_REGION?.trim() || "auto";
  const signedUrlTtlSec = readPositiveInt(
    process.env.ASSET_SIGNED_URL_TTL_SEC,
    DEFAULT_SIGNED_URL_TTL_SEC,
    "ASSET_SIGNED_URL_TTL_SEC",
  );
  const maxBytes = readPositiveInt(
    process.env.ASSET_MAX_BYTES,
    DEFAULT_MAX_BYTES,
    "ASSET_MAX_BYTES",
  );
  const allowedMimeList = parseAllowedMimeList(process.env.ASSET_ALLOWED_MIME);

  return {
    endpoint,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
    region,
    signedUrlTtlSec,
    maxBytes,
    allowedMimeList,
  };
}

function sanitizeFilename(filename: string) {
  const basename = filename.split(/[\\/]/).pop() ?? "file";
  const normalized = basename
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || "file";
}

function createAssetKey(filename: string, now = new Date()) {
  const safeFilename = sanitizeFilename(filename);
  const randomSuffix = crypto.randomBytes(8).toString("hex");
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");

  return `uploads/${year}/${month}/${day}/${randomSuffix}-${safeFilename}`;
}

export const adminAssetPresignBodySchema = z
  .object({
    filename: z.string().min(1).max(255),
    contentType: z.string().min(1).max(255),
    size: z.number().int().positive(),
  })
  .strict();

export const adminCreateAssetBodySchema = z
  .object({
    url: z.string().url().optional(),
    publicUrl: z.string().url().optional(),
    alt: z.string().min(1).max(1000),
    caption: z.string().min(1).max(4000).optional(),
    credit: z.string().min(1).max(4000).optional(),
    width: z.number().int().positive().max(50000).optional(),
    height: z.number().int().positive().max(50000).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.url || value.publicUrl), {
    message: "url or publicUrl is required.",
  });

export async function createAssetPresignData(
  input: z.infer<typeof adminAssetPresignBodySchema>,
) {
  const config = readStorageConfig();

  if (input.size > config.maxBytes) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `File exceeds maximum allowed size (${config.maxBytes} bytes).`,
    );
  }

  if (!contentTypeAllowed(input.contentType, config.allowedMimeList)) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Unsupported content type.",
    );
  }

  const assetKey = createAssetKey(input.filename);
  const uploadUrl = createR2PresignedUploadUrl({
    endpoint: config.endpoint,
    bucket: config.bucket,
    key: assetKey,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: config.region,
    expiresInSec: config.signedUrlTtlSec,
  });
  const publicUrl = buildPublicAssetUrl(config.publicBaseUrl, assetKey);

  return {
    uploadUrl,
    publicUrl,
    assetKey,
  };
}

export async function createAssetMetadata(input: z.infer<typeof adminCreateAssetBodySchema>) {
  const url = (input.publicUrl ?? input.url)!.trim();

  const asset = await prisma.asset.upsert({
    where: { url },
    update: {
      alt: input.alt.trim(),
      caption: input.caption?.trim() ?? null,
      credit: input.credit?.trim() ?? null,
      width: input.width ?? null,
      height: input.height ?? null,
    },
    create: {
      url,
      alt: input.alt.trim(),
      caption: input.caption?.trim() ?? null,
      credit: input.credit?.trim() ?? null,
      width: input.width ?? null,
      height: input.height ?? null,
    },
    select: {
      id: true,
      url: true,
      alt: true,
      caption: true,
      credit: true,
      width: true,
      height: true,
      createdAt: true,
    },
  });

  return assetSchema.parse({
    id: asset.id,
    url: asset.url,
    alt: asset.alt,
    caption: asset.caption ?? undefined,
    credit: asset.credit ?? undefined,
    width: asset.width ?? undefined,
    height: asset.height ?? undefined,
    createdAt: asset.createdAt.toISOString(),
  });
}
