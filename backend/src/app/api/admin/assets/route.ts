import { requireRole } from "@/auth";
import { adminCreateAssetBodySchema, createAssetMetadata } from "@/lib/admin-assets";
import { listAdminAssets, adminAssetListQuerySchema } from "@/lib/admin-assets-upload";
import { dataResponse, listResponse, withApiHandler } from "@/lib/api-response";
import { validateBody, validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const query = validateQuery(request, adminAssetListQuerySchema);
  const result = await listAdminAssets(query);

  return listResponse(result.items, result.pageInfo);
});

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const body = await validateBody(request, adminCreateAssetBodySchema);
  const asset = await createAssetMetadata(body);

  return dataResponse(asset, { status: 201 });
});
