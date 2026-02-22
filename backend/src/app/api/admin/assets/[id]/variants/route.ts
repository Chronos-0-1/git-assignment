import { requireRole } from "@/auth";
import { adminAssetIdParamsSchema } from "@/lib/admin-assets-upload";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { listAssetVariants } from "@/services/assets/variants";

export const runtime = "nodejs";

interface AdminAssetVariantsRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminAssetVariantsRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminAssetIdParamsSchema);
    const items = await listAssetVariants(id);
    return itemsResponse(items);
  },
);
