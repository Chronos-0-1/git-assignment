import { requireRole } from "@/auth";
import {
  adminMagazineIdParamsSchema,
  publishAdminMagazine,
} from "@/lib/admin-magazines";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminMagazinePublishRouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withApiHandler<AdminMagazinePublishRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    const magazine = await publishAdminMagazine(id);
    return dataResponse(magazine);
  },
);
