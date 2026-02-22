import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getAdminSubscriptionOverview } from "@/repositories/adminSubscriptions";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const summary = await getAdminSubscriptionOverview();
  return dataResponse(summary);
});
