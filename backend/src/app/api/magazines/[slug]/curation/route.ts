import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { getMagazineCurationBySlug } from "@/repositories/magazines";

export const runtime = "nodejs";

const magazineSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface MagazineCurationRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = withApiHandler<MagazineCurationRouteContext>(
  async (_request, context) => {
    const { slug } = await validateAsyncParams(context.params, magazineSlugParamsSchema);
    const curation = await getMagazineCurationBySlug(slug);

    if (!curation) {
      throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Magazine not found: ${slug}`);
    }

    return dataResponse(curation);
  },
);
