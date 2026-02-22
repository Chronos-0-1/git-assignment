import { z } from "zod";
import { listMagazines } from "@/repositories/magazines";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import {
  buildEtagFromValue,
  notModifiedResponse,
  publicCacheHeaders,
  withEtagHeaders,
} from "@/lib/cacheHeaders";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const magazinesQuerySchema = z.object({}).strict();

export const GET = withApiHandler(async (request) => {
  validateQuery(request, magazinesQuerySchema);
  const items = await listMagazines();
  const cacheHeaders = publicCacheHeaders({
    maxAgeSeconds: 300,
    staleWhileRevalidateSeconds: 600,
  });
  const etag = buildEtagFromValue(
    items.map((item) => ({
      slug: item.slug,
      title: item.title,
      featured: item.featured ?? false,
    })),
  );

  const notModified = notModifiedResponse(request, cacheHeaders, etag);
  if (notModified) {
    return notModified;
  }

  return itemsResponse(items, {
    headers: withEtagHeaders(cacheHeaders, etag),
  });
});
