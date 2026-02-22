import { requireRole } from "@/auth";
import { listCronRunsQuerySchema } from "@/contracts";
import { listResponse } from "@/lib/api-response";
import { withRoute } from "@/lib/routeWrapper";
import { validateQuery } from "@/lib/validate";
import { listCronRuns } from "@/repositories/cronRuns";

export const runtime = "nodejs";

export const GET = withRoute(async (request) => {
  await requireRole(request, ["admin"]);
  const query = validateQuery(request, listCronRunsQuerySchema);
  const result = await listCronRuns(query);
  return listResponse(result.items, result.pageInfo);
});
