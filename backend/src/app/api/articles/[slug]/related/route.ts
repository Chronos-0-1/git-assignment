import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateQuery } from "@/lib/validate";
import { listRelatedArticlesBySlug } from "@/repositories/articles";

export const runtime = "nodejs";

const articleSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

const relatedQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(12).default(6),
  })
  .strict();

interface RelatedRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = withApiHandler<RelatedRouteContext>(async (request, context) => {
  const { slug } = await validateAsyncParams(context.params, articleSlugParamsSchema);
  const query = validateQuery(request, relatedQuerySchema);

  const result = await listRelatedArticlesBySlug(slug, query.limit);
  if (!result) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${slug}`);
  }

  return itemsResponse(result.items);
});
