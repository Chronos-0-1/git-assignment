import { requireRole } from "@/auth";
import { adminArticlePreviewTokenBodySchema } from "@/contracts";
import { adminArticleIdParamsSchema, createAdminArticlePreviewTokenByKey } from "@/lib/admin-articles";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminArticlePreviewTokenRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminArticlePreviewTokenRouteContext>(
  async (request, context) => {
    const auth = await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminArticleIdParamsSchema);
    const body = await validateBody(request, adminArticlePreviewTokenBodySchema);

    const tokenResult = await createAdminArticlePreviewTokenByKey(
      id,
      { ttlMinutes: body.ttlMinutes },
      { actorRole: auth.role },
    );

    return dataResponse({
      token: tokenResult.token,
      expiresAt: tokenResult.expiresAt,
      previewUrl: tokenResult.previewUrl,
      slug: tokenResult.slug,
    });
  },
);

