import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { localStorageDriver } from "@/lib/storage/local";
import { s3StorageDriver } from "@/lib/storage/s3";
import type { StorageDriver } from "@/lib/storage/types";

export type AssetStorageDriverName = "local" | "s3";

export function resolveAssetStorageDriverName(): AssetStorageDriverName {
  const raw = process.env.ASSET_STORAGE_DRIVER?.trim().toLowerCase();
  if (!raw || raw === "local") {
    return "local";
  }
  if (raw === "s3") {
    return "s3";
  }
  throw new ApiError(API_ERROR_CODE.INTERNAL, "Invalid asset storage driver configuration.");
}

export function getStorageDriver(): StorageDriver {
  const driverName = resolveAssetStorageDriverName();
  return driverName === "s3" ? s3StorageDriver : localStorageDriver;
}
