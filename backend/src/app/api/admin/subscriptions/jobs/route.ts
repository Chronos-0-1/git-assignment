import { z } from "zod";
import { requireRole } from "@/auth";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listAdminSubscriptionJobs } from "@/repositories/adminSubscriptions";

export const runtime = "nodejs";

const listSubscriptionJobsQuerySchema = z
  .object({
    status: z.enum(["pending", "processing", "done", "error"]).optional(),
    q: z.string().trim().min(1).max(160).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const query = validateQuery(request, listSubscriptionJobsQuerySchema);
  const result = await listAdminSubscriptionJobs(query);
  return listResponse(result.items, result.pageInfo);
});
