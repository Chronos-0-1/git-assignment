import { requireRole } from "@/auth";
import { uploadAdminAssetFromFormData } from "@/lib/admin-assets-upload";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Invalid body. Expected multipart/form-data.");
  }

  const asset = await uploadAdminAssetFromFormData(formData);
  return dataResponse(asset, { status: 201 });
});
