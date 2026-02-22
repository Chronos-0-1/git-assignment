import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/auth/user";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, listResponse, withApiHandler } from "@/lib/api-response";
import { validateBody, validateQuery } from "@/lib/validate";
import {
  listReadingProgressByUserId,
  upsertReadingProgressBySlug,
} from "@/repositories/userLibrary";

export const runtime = "nodejs";

const MAX_META_BYTES = 4 * 1024;

const readingListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

const readingWriteBodySchema = z
  .object({
    slug: z.string().trim().min(1),
    progress: z.number().finite(),
    meta: z.object({}).catchall(z.unknown()).optional(),
  })
  .strict();

function clampProgress(progress: number) {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  return progress;
}

function toMetaJsonValue(meta: Record<string, unknown> | undefined) {
  if (!meta) return undefined;
  const serialized = JSON.stringify(meta);
  if (Buffer.byteLength(serialized, "utf8") > MAX_META_BYTES) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      `Invalid body. meta must be <= ${MAX_META_BYTES} bytes when serialized.`,
    );
  }
  return meta as Prisma.InputJsonObject;
}

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const query = validateQuery(request, readingListQuerySchema);

  const { items, pageInfo } = await listReadingProgressByUserId(user.id, {
    page: query.page,
    pageSize: query.pageSize,
  });

  return listResponse(items, pageInfo);
});

export const POST = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const body = await validateBody(request, readingWriteBodySchema);
  const setMeta = Object.prototype.hasOwnProperty.call(body, "meta");

  await upsertReadingProgressBySlug({
    userId: user.id,
    slug: body.slug,
    progress: clampProgress(body.progress),
    meta: toMetaJsonValue(body.meta),
    setMeta,
  });

  return dataResponse({ ok: true });
});
