import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getAdminOpsSummary } from "@/repositories/adminOps";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const summary = await getAdminOpsSummary();
  return dataResponse(summary);
});
