import { z } from "zod";
import { getPreviewArticleBySlugAndToken } from "@/lib/admin-articles";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const articleSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

const previewArticleQuerySchema = z
  .object({
    token: z.string().trim().optional(),
  })
  .strict();

interface PreviewArticleRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = withApiHandler<PreviewArticleRouteContext>(
  async (request, context) => {
    const { slug } = await validateAsyncParams(context.params, articleSlugParamsSchema);
    const { token } = validateQuery(request, previewArticleQuerySchema);
    if (!token) {
      throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Preview token is required.");
    }
    const article = await getPreviewArticleBySlugAndToken(slug, token);
    return dataResponse(article);
  },
);
