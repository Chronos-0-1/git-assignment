import { requireRole } from "@/auth";
import { adminArticleRollbackBodySchema } from "@/contracts";
import { adminArticleIdParamsSchema, rollbackAdminArticleByKey } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticleRollbackRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticleRollbackRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const body = await validateBody(request, adminArticleRollbackBodySchema);
    const result = await rollbackAdminArticleByKey(id, body.revision, {
      actorRole: auth.role,
    });

    return dataResponse({
      ok: true,
      rolledBackTo: result.rolledBackTo,
      article: result.article,
    });
  },
);

