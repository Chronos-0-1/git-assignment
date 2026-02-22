import { requireRole } from "@/auth";
import {
  adminAssetPresignBodySchema,
  createAssetPresignData,
} from "@/lib/admin-assets";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const body = await validateBody(request, adminAssetPresignBodySchema);
  const data = await createAssetPresignData(body);

  return dataResponse(data);
});
