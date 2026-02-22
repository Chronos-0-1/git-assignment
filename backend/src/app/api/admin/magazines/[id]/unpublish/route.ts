import { requireRole } from "@/auth";
import {
  adminMagazineIdParamsSchema,
  unpublishAdminMagazine,
} from "@/lib/admin-magazines";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminMagazineUnpublishRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminMagazineUnpublishRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    const magazine = await unpublishAdminMagazine(id);
    return dataResponse(magazine);
  },
);
