import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getAdminAnalyticsOverview } from "@/repositories/analytics";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const overview = await getAdminAnalyticsOverview();
  return dataResponse(overview);
});
