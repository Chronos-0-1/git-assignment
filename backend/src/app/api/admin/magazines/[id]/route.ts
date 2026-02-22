import { requireRole } from "@/auth";
import {
  archiveAdminMagazine,
  adminMagazineIdParamsSchema,
  getAdminMagazineByKey,
  patchAdminMagazineBodySchema,
  updateAdminMagazine,
} from "@/lib/admin-magazines";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminMagazineRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminMagazineRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);
    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    const magazine = await getAdminMagazineByKey(id);
    return dataResponse(magazine);
  },
);

export const PATCH = withApiHandler<AdminMagazineRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    const body = await validateBody(request, patchAdminMagazineBodySchema);
    const magazine = await updateAdminMagazine(id, body);

    return dataResponse(magazine);
  },
);

export const DELETE = withApiHandler<AdminMagazineRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin"]);
    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    await archiveAdminMagazine(id);
    return dataResponse({ ok: true });
  },
);
