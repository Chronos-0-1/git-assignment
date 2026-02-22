import fs from "node:fs/promises";
import path from "node:path";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import type { StorageDriver } from "@/lib/storage/types";

const MIME_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function encodeKeyPath(key: string) {
  return key
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function resolveAssetPublicBaseUrl() {
  const raw = process.env.ASSET_PUBLIC_BASE_URL?.trim();
  if (!raw) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Asset public base URL is not configured.",
    );
  }
  return trimTrailingSlash(raw);
}

export function resolveAssetLocalDir() {
  const relativeDir = process.env.ASSET_LOCAL_DIR?.trim() || ".uploads";
  return path.resolve(process.cwd(), relativeDir);
}

function assertSafeStorageKey(key: string) {
  const normalized = key.trim().replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || normalized.includes("..")) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid asset storage key.");
  }
  return normalized;
}

export function resolveAssetLocalPath(key: string) {
  const safeKey = assertSafeStorageKey(key);
  const localDir = resolveAssetLocalDir();
  const absolutePath = path.resolve(localDir, safeKey);

  const relativePath = path.relative(localDir, absolutePath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid asset storage key.");
  }

  return absolutePath;
}

export function toLocalAssetPublicUrl(key: string) {
  const safeKey = assertSafeStorageKey(key);
  return `${resolveAssetPublicBaseUrl()}/uploads/${encodeKeyPath(safeKey)}`;
}

function detectMimeTypeFromKey(key: string) {
  const extension = path.extname(key).toLowerCase();
  return MIME_BY_EXTENSION[extension];
}

export const localStorageDriver: StorageDriver = {
  async putObject(input) {
    const safeKey = assertSafeStorageKey(input.key);
    const absolutePath = resolveAssetLocalPath(safeKey);
    const targetDir = path.dirname(absolutePath);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(absolutePath, input.body);
    return {
      publicUrl: toLocalAssetPublicUrl(safeKey),
    };
  },

  async deleteObject(input) {
    const absolutePath = resolveAssetLocalPath(input.key);
    try {
      await fs.unlink(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return;
      }
      throw error;
    }
  },

  async getObject(input) {
    const absolutePath = resolveAssetLocalPath(input.key);
    let body: Buffer;
    try {
      body = await fs.readFile(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Asset file not found.");
      }
      throw error;
    }

    return {
      body,
      contentType: detectMimeTypeFromKey(input.key),
    };
  },

  getPublicUrl(key: string) {
    return toLocalAssetPublicUrl(key);
  },
};
