import { requireRole } from "@/auth";
import { adminArticleIdParamsSchema, unpublishAdminArticle } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleUnpublishRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticleUnpublishRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const article = await unpublishAdminArticle(id, {
      actorRole: auth.role,
    });
    return dataResponse(article);
  },
);

