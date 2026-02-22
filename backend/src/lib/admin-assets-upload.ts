import crypto from "node:crypto";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { assetSchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getImageMeta } from "@/lib/imageMeta";
import { prisma } from "@/lib/prisma";
import { getStorageDriver } from "@/lib/storage";
import {
  createMissingVariantsForAsset,
  isAssetVariantsEnabled,
  isAutogenOnUploadEnabled,
} from "@/services/assets/variants";

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];
const DEFAULT_ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  ...DEFAULT_VIDEO_MIME,
];

const MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/x-m4v": "m4v",
};

export const adminAssetListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
    q: z.string().trim().min(1).max(200).optional(),
    includeDeleted: z.string().optional(),
  })
  .strict();

export type AdminAssetListQuery = z.infer<typeof adminAssetListQuerySchema>;

export const adminAssetIdParamsSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict();

function parseAllowedMimeList(raw: string | undefined) {
  const parsed = raw
    ?.split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  if (!parsed || parsed.length === 0) {
    return DEFAULT_ALLOWED_MIME;
  }

  const videoUploadDisabled = process.env.ASSET_ALLOW_VIDEO_UPLOAD?.trim() === "0";
  if (videoUploadDisabled) {
    return parsed;
  }

  // Backward-compat: older env values often contain image-only allowlists.
  return Array.from(new Set([...parsed, ...DEFAULT_VIDEO_MIME]));
}

function normalizeMimeType(value: string) {
  return value.trim().toLowerCase();
}

function isAllowedMimeType(mimeType: string, allowedMimeTypes: string[]) {
  const normalized = normalizeMimeType(mimeType);
  return allowedMimeTypes.some((allowed) => {
    if (allowed.endsWith("/*")) {
      const prefix = allowed.slice(0, allowed.length - 1);
      return normalized.startsWith(prefix);
    }
    return allowed === normalized;
  });
}

function readMaxUploadBytes() {
  const raw = process.env.ASSET_MAX_BYTES?.trim();
  if (!raw) return DEFAULT_MAX_BYTES;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ApiError(API_ERROR_CODE.INTERNAL, "Invalid asset max bytes configuration.");
  }
  return parsed;
}

function getFileExtension(fileName: string, mimeType: string) {
  const byName = path.extname(fileName).replace(/^\./, "").trim().toLowerCase();
  if (byName && /^[a-z0-9]+$/.test(byName)) {
    return byName;
  }
  return MIME_EXTENSION_MAP[mimeType] ?? "bin";
}

function createAssetStorageKey(fileName: string, mimeType: string, now = new Date()) {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const extension = getFileExtension(fileName, mimeType);
  const randomPart = crypto.randomUUID();
  return `images/${year}/${month}/${randomPart}.${extension}`;
}

function toOptionalString(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseIncludeDeleted(raw: string | undefined) {
  if (!raw) return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
}

function mapAssetForResponse(asset: {
  id: string;
  url: string;
  alt: string;
  caption: string | null;
  credit: string | null;
  width: number | null;
  height: number | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt: Date;
}) {
  const base = assetSchema.parse({
    id: asset.id,
    url: asset.url,
    alt: asset.alt,
    caption: asset.caption ?? undefined,
    credit: asset.credit ?? undefined,
    width: asset.width ?? undefined,
    height: asset.height ?? undefined,
    createdAt: asset.createdAt.toISOString(),
  });
  return {
    ...base,
    mimeType: asset.mimeType ?? undefined,
    sizeBytes: asset.sizeBytes ?? undefined,
  };
}

export async function uploadAdminAssetFromFormData(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "file is required.");
  }

  const alt = toOptionalString(formData.get("alt"));
  if (!alt) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "alt is required.");
  }

  const caption = toOptionalString(formData.get("caption"));
  const credit = toOptionalString(formData.get("credit"));

  const maxBytes = readMaxUploadBytes();
  if (file.size > maxBytes) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `File exceeds maximum allowed size (${maxBytes} bytes).`,
    );
  }

  const contentType = normalizeMimeType(file.type || "");
  if (!contentType) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Missing file content type.");
  }

  const allowedMimeTypes = parseAllowedMimeList(process.env.ASSET_ALLOWED_MIME);
  if (!isAllowedMimeType(contentType, allowedMimeTypes)) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Unsupported content type.");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const meta = getImageMeta(bytes);
  const storageKey = createAssetStorageKey(file.name, contentType);
  const storageDriver = getStorageDriver();
  const { publicUrl } = await storageDriver.putObject({
    key: storageKey,
    body: bytes,
    contentType,
  });

  const asset = await prisma.asset.create({
    data: {
      url: publicUrl,
      storageKey,
      mimeType: contentType,
      sizeBytes: file.size,
      width: meta.width ?? null,
      height: meta.height ?? null,
      alt,
      caption,
      credit,
    },
    select: {
      id: true,
      url: true,
      alt: true,
      caption: true,
      credit: true,
      width: true,
      height: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  });

  if (isAssetVariantsEnabled() && isAutogenOnUploadEnabled()) {
    try {
      await createMissingVariantsForAsset(asset.id);
    } catch {
      // Upload should stay successful even when optional variants generation fails.
    }
  }

  return mapAssetForResponse(asset);
}

export interface ListAdminAssetsResult {
  items: Array<
    ReturnType<typeof mapAssetForResponse> & {
      mimeType?: string;
      sizeBytes?: number;
      deletedAt?: string;
    }
  >;
  pageInfo: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export async function listAdminAssets(query: AdminAssetListQuery): Promise<ListAdminAssetsResult> {
  const includeDeleted = parseIncludeDeleted(query.includeDeleted);

  const where: Prisma.AssetWhereInput = {
    deletedAt: includeDeleted ? undefined : null,
  };

  if (query.q) {
    where.OR = [
      {
        alt: {
          contains: query.q,
        },
      },
      {
        caption: {
          contains: query.q,
        },
      },
      {
        credit: {
          contains: query.q,
        },
      },
    ];
  }

  const totalItems = await prisma.asset.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));
  const page = Math.min(query.page, totalPages);

  const rows = await prisma.asset.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
    skip: (page - 1) * query.pageSize,
    take: query.pageSize,
    select: {
      id: true,
      url: true,
      alt: true,
      caption: true,
      credit: true,
      width: true,
      height: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      deletedAt: true,
    },
  });

  const items = rows.map((row) => {
    const base = mapAssetForResponse(row);
    return {
      ...base,
      mimeType: row.mimeType ?? undefined,
      sizeBytes: row.sizeBytes ?? undefined,
      deletedAt: row.deletedAt?.toISOString(),
    };
  });

  return {
    items,
    pageInfo: {
      page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

export async function softDeleteAdminAssetById(id: string) {
  const existing = await prisma.asset.findUnique({
    where: { id },
    select: {
      id: true,
      deletedAt: true,
    },
  });

  if (!existing) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Asset not found.");
  }

  if (!existing.deletedAt) {
    await prisma.asset.update({
      where: { id },
      data: {
        deletedAt: new Date(),
      },
      select: { id: true },
    });
  }
}
