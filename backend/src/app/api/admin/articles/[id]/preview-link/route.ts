import { requireRole } from "@/auth";
import { adminArticleIdParamsSchema, createAdminArticlePreviewTokenByKey } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticlePreviewLinkRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticlePreviewLinkRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);

    const tokenResult = await createAdminArticlePreviewTokenByKey(
      id,
      {},
      { actorRole: auth.role, actorUserId: auth.user?.id ?? null },
    );

    return dataResponse({
      url: tokenResult.previewUrl,
    });
  },
);
