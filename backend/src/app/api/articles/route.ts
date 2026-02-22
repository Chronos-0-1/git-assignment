import { z } from "zod";
import { listArticles } from "@/repositories/articles";
import { listResponse, withApiHandler } from "@/lib/api-response";
import {
  buildEtagFromValue,
  notModifiedResponse,
  publicCacheHeaders,
  withEtagHeaders,
} from "@/lib/cacheHeaders";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const multiValueQuerySchema = z.union([z.string(), z.array(z.string())]);

const articlesQuerySchema = z
  .object({
    tag: z.string().trim().min(1).max(80).optional(),
    tags: multiValueQuerySchema.optional(),
    author: z.string().trim().min(1).max(80).optional(),
    authors: multiValueQuerySchema.optional(),
    magazine: z.string().trim().min(1).max(80).optional(),
    q: z.string().trim().min(1).max(80).optional(),
    sort: z
      .enum([
        "latest",
        "oldest",
        "new",
        "old",
        "newest",
        "title_asc",
        "title_desc",
      ])
      .default("latest"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

function parseCsvParam(input: string | string[] | undefined) {
  if (input === undefined) return [];

  const raw = Array.isArray(input) ? input.join(",") : input;
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function normalizeSort(
  sort: z.infer<typeof articlesQuerySchema>["sort"],
): "latest" | "oldest" | "title_asc" | "title_desc" {
  if (sort === "latest" || sort === "new" || sort === "newest") {
    return "latest";
  }
  if (sort === "oldest" || sort === "old") {
    return "oldest";
  }
  return sort;
}

export const GET = withApiHandler(async (request) => {
  const query = validateQuery(request, articlesQuerySchema);
  const tags = Array.from(new Set([...(query.tag ? [query.tag] : []), ...parseCsvParam(query.tags)]));
  const authors = Array.from(
    new Set([...(query.author ? [query.author] : []), ...parseCsvParam(query.authors)]),
  );

  const { items, pageInfo } = await listArticles({
    tag: query.tag,
    tags,
    author: query.author,
    authors,
    magazine: query.magazine,
    q: query.q,
    sort: normalizeSort(query.sort),
    page: query.page,
    pageSize: query.pageSize,
  });
  const cacheHeaders = publicCacheHeaders({
    maxAgeSeconds: 60,
    staleWhileRevalidateSeconds: 300,
  });
  const etag = buildEtagFromValue({
    query,
    pageInfo,
    items: items.map((item) => ({
      slug: item.slug,
      publishedAt: item.publishedAt,
      title: item.title,
    })),
  });

  const notModified = notModifiedResponse(request, cacheHeaders, etag);
  if (notModified) {
    return notModified;
  }

  return listResponse(items, pageInfo, {
    headers: withEtagHeaders(cacheHeaders, etag),
  });
});
