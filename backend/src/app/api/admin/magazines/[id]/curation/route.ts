import { requireRole } from "@/auth";
import {
  adminMagazineIdParamsSchema,
  getAdminMagazineCuration,
  putMagazineCurationBodySchema,
  updateMagazineCuration,
} from "@/lib/admin-magazines";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams, validateBody } from "@/lib/validate";

export const runtime = "nodejs";

interface AdminMagazineCurationRouteContext {
  params: Promise<{ id: string }>;
}

export const GET = withApiHandler<AdminMagazineCurationRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    const curation = await getAdminMagazineCuration(id);
    return dataResponse(curation);
  },
);

export const PUT = withApiHandler<AdminMagazineCurationRouteContext>(
  async (request, context) => {
    await requireRole(request, ["admin", "editor"]);

    const { id } = await validateAsyncParams(context.params, adminMagazineIdParamsSchema);
    const body = await validateBody(request, putMagazineCurationBodySchema);
    await updateMagazineCuration(id, body);

    return dataResponse({ ok: true });
  },
);
