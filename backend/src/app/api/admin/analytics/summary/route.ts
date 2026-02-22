import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { getAdminAnalyticsSummary } from "@/repositories/analytics";

export const runtime = "nodejs";

const analyticsSummaryQuerySchema = z
  .object({
    from: z.string().trim().optional(),
    to: z.string().trim().optional(),
  })
  .strict();

function parseOptionalIsoDate(rawValue: string | undefined, key: "from" | "to") {
  if (!rawValue) return undefined;
  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, `Invalid query. ${key} must be an ISO date.`);
  }
  return parsed;
}

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, analyticsSummaryQuerySchema);

  const summary = await getAdminAnalyticsSummary({
    from: parseOptionalIsoDate(query.from, "from"),
    to: parseOptionalIsoDate(query.to, "to"),
  });

  return dataResponse(summary);
});

