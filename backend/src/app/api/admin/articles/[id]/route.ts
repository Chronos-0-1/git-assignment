import { requireRole } from "@/auth";
import {
  archiveAdminArticle,
  getAdminArticleByKey,
  adminArticleIdParamsSchema,
  patchAdminArticleBodySchema,
  updateAdminArticle,
} from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminArticleRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const article = await getAdminArticleByKey(id);
    return dataResponse(article);
  },
);

export const PATCH = withApiHandler<AdminArticleRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const body = await validateBody(request, patchAdminArticleBodySchema);

    const article = await updateAdminArticle(id, body, {
      actorRole: auth.role,
    });
    return dataResponse(article);
  },
);

export const DELETE = withApiHandler<AdminArticleRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    await archiveAdminArticle(id, { actorRole: auth.role });
    return dataResponse({ ok: true });
  },
);
