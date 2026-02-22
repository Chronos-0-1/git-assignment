import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getPersonalizationPreview } from "@/repositories/personalization";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

const previewQuerySchema = z
  .object({
    subjectType: z.enum(["user", "client"]),
    subjectId: z.string().trim().min(1).max(160),
    limit: z.coerce.number().int().min(1).max(20).default(10),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, previewQuerySchema);

  if (query.subjectType === "client" && !/^[a-f0-9]{64}$/i.test(query.subjectId)) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "subjectId for client preview must be a hashed id.",
    );
  }

  const preview = await getPersonalizationPreview({
    subject: {
      subjectType: query.subjectType,
      subjectId: query.subjectId,
    },
    limit: query.limit,
  });

  return dataResponse(preview);
});
