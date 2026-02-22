import { requireRole } from "@/auth";
import {
  adminArticleIdParamsSchema,
  archiveAdminArticle,
} from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleArchiveRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticleArchiveRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const article = await archiveAdminArticle(id, {
      actorRole: auth.role,
    });

    return dataResponse(article);
  },
);
