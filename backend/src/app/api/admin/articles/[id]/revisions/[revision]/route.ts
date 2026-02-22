import { z } from "zod";
import { requireRole } from "@/auth";
import { adminArticleIdParamsSchema, getAdminArticleRevisionByKey } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

const revisionParamsSchema = z
  .object({
    id: z.string().min(1),
    revision: z.coerce.number().int().min(1),
  })
  .strict();

interface AdminArticleRevisionDetailRouteContext {
  params: Promise<{ id: string; revision: string }>;
}

export const GET = withApiHandler<AdminArticleRevisionDetailRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const raw = await validateAsyncParams(context.params, adminArticleIdParamsSchema.merge(
      z.object({
        revision: z.string().min(1),
      }),
    ));
    const { id, revision } = revisionParamsSchema.parse(raw);
    const detail = await getAdminArticleRevisionByKey(id, revision);
    return dataResponse(detail);
  },
);

