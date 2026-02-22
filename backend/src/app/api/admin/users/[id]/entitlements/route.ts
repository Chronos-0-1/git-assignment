import { requireRole } from "@/auth";
import { adminUserIdParamsSchema } from "@/contracts";
import { itemsResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import { listUserEntitlementsForAdmin } from "@/repositories/adminUsers";

export const runtime = "nodejs";

interface AdminUserEntitlementsRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminUserEntitlementsRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminUserIdParamsSchema);
    const items = await listUserEntitlementsForAdmin(id);
    return itemsResponse(items);
  },
);
