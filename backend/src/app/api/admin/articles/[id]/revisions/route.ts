import { requireRole } from "@/auth";
import { adminArticleRevisionListQuerySchema } from "@/contracts";
import { adminArticleIdParamsSchema, listAdminArticleRevisionsByKey } from "@/lib/admin-articles";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleRevisionsRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminArticleRevisionsRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const query = validateQuery(request, adminArticleRevisionListQuerySchema);
    const { items, pageInfo } = await listAdminArticleRevisionsByKey(id, query);
    return listResponse(items, pageInfo);
  },
);

