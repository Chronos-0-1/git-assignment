import { requireRole } from "@/auth";
import {
  adminArticleIdParamsSchema,
  publishAdminArticle,
} from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticlePublishRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticlePublishRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const article = await publishAdminArticle(id, {
      actorRole: auth.role,
    });

    return dataResponse(article);
  },
);
