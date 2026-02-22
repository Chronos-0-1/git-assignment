import { ArticleStatus } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { reindexArticles } from "@/lib/search-index";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const reindexBodySchema = z
  .object({
    slug: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    force: z.boolean().optional(),
  })
  .strict()
  .default({});

export const POST = withApiHandler(async (request) => {
  const auth = await requireRole(request, ["admin", "editor"]);

  const body = await validateBody(request, reindexBodySchema);
  if (body.force && auth.role !== "admin") {
    throw new ApiError(
      API_ERROR_CODE.FORBIDDEN,
      "Forbidden. force reindex is admin-only.",
    );
  }

  const result = await reindexArticles({
    slug: body.slug,
    limit: body.limit ?? 200,
    statuses: body.slug ? undefined : [ArticleStatus.PUBLISHED],
    force: body.force,
  });

  return dataResponse({
    ok: true,
    ...result,
  });
});
