import { z } from "zod";
import { getMagazineBySlug } from "@/repositories/magazines";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import {
  buildEtagFromValue,
  notModifiedResponse,
  publicCacheHeaders,
  withEtagHeaders,
} from "@/lib/cacheHeaders";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

const magazineSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface MagazineRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = withApiHandler<MagazineRouteContext>(async (_request, context) => {
  const { slug } = await validateAsyncParams(context.params, magazineSlugParamsSchema);
  const magazine = await getMagazineBySlug(slug);

  if (!magazine) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Magazine not found: ${slug}`);
  }

  const cacheHeaders = publicCacheHeaders({
    maxAgeSeconds: 300,
    staleWhileRevalidateSeconds: 600,
  });
  const etag = buildEtagFromValue({
    slug: magazine.slug,
    title: magazine.title,
    featured: magazine.featured ?? false,
    sections: magazine.sections?.map((section) => ({
      key: section.key,
      title: section.title,
    })),
  });

  const notModified = notModifiedResponse(_request, cacheHeaders, etag);
  if (notModified) {
    return notModified;
  }

  return dataResponse(magazine, {
    headers: withEtagHeaders(cacheHeaders, etag),
  });
});
