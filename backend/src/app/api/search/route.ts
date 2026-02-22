import { z } from "zod";
import { searchArticles } from "@/repositories/articles";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { publicCacheHeaders } from "@/lib/cacheHeaders";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const searchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(2, "Search query must be at least 2 characters.")
      .max(80, "Search query is too long."),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const query = validateQuery(request, searchQuerySchema);
  const { items, pageInfo } = await searchArticles(query);

  return listResponse(items, pageInfo, {
    headers: publicCacheHeaders({
      maxAgeSeconds: 60,
      staleWhileRevalidateSeconds: 180,
    }),
  });
});
