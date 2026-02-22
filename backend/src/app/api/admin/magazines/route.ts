import { requireRole } from "@/auth";
import {
  createAdminMagazine,
  createAdminMagazineBodySchema,
  listAdminMagazines,
  listAdminMagazinesQuerySchema,
} from "@/lib/admin-magazines";
import { dataResponse, listResponse, withApiHandler } from "@/lib/api-response";
import { validateBody, validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, listAdminMagazinesQuerySchema);
  const result = await listAdminMagazines(query);
  return listResponse(result.items, result.pageInfo);
});

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const body = await validateBody(request, createAdminMagazineBodySchema);
  const magazine = await createAdminMagazine(body);
  return dataResponse(magazine, { status: 201 });
});
