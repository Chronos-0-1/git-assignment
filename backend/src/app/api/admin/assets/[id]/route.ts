import { requireRole } from "@/auth";
import {
  adminAssetIdParamsSchema,
  softDeleteAdminAssetById,
} from "@/lib/admin-assets-upload";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminAssetRouteContext {
  params: Promise<{ id: string }>;
}

export const DELETE = withApiHandler<AdminAssetRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminAssetIdParamsSchema);
    await softDeleteAdminAssetById(id);
    return dataResponse({ ok: true });
  },
);
