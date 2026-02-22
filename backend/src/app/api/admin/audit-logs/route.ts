import { requireRole } from "@/auth";
import { listAuditLogsQuerySchema } from "@/contracts";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listAuditLogs } from "@/repositories/auditLogs";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const query = validateQuery(request, listAuditLogsQuerySchema);
  const result = await listAuditLogs(query);
  return listResponse(result.items, result.pageInfo);
});
