import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listAdminAnalyticsEvents } from "@/repositories/analytics";

export const runtime = "nodejs";

const analyticsEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    from: z.string().trim().optional(),
    to: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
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
  const query = validateQuery(request, analyticsEventsQuerySchema);

  const result = await listAdminAnalyticsEvents({
    name: query.name,
    from: parseOptionalIsoDate(query.from, "from"),
    to: parseOptionalIsoDate(query.to, "to"),
    page: query.page,
    pageSize: query.pageSize,
  });

  return listResponse(result.items, result.pageInfo);
});

