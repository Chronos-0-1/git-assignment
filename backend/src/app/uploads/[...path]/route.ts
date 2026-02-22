import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { withApiHandler } from "@/lib/api-response";
import { resolveAssetLocalPath } from "@/lib/storage/local";
import { resolveAssetStorageDriverName } from "@/lib/storage";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

const paramsSchema = z
  .object({
    path: z.array(z.string().min(1)).min(1),
  })
  .strict();

const MIME_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".m4v": "video/x-m4v",
};

interface UploadPathRouteContext {
  params: Promise<{ path: string[] }>;
}

function detectMimeType(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();
  return MIME_BY_EXTENSION[extension] ?? "application/octet-stream";
}

export const GET = withApiHandler<UploadPathRouteContext>(
  async (_request, context) => {
    if (resolveAssetStorageDriverName() !== "local") {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Not found.");
    }

    const { path: pathSegments } = await validateAsyncParams(context.params, paramsSchema);
    const storageKey = pathSegments.join("/");
    const absolutePath = resolveAssetLocalPath(storageKey);

    let fileBuffer: Buffer;
    try {
      fileBuffer = await fs.readFile(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new ApiError(API_ERROR_CODE.NOT_FOUND, "Not found.");
      }
      throw error;
    }

    return new Response(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "content-type": detectMimeType(absolutePath),
        "cache-control": "public, max-age=31536000, immutable",
        // Upload assets must be embeddable from app/web origins (localhost, 127.0.0.1, capacitor://localhost, etc).
        "cross-origin-resource-policy": "cross-origin",
      },
    });
  },
);
