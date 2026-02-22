import { requireRole } from "@/auth";
import { listSupportTicketsQuerySchema } from "@/contracts";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listSupportTickets } from "@/repositories/supportTickets";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);

  const query = validateQuery(request, listSupportTicketsQuerySchema);
  const result = await listSupportTickets({
    status: query.status,
    page: query.page,
    pageSize: query.pageSize,
  });

  return listResponse(result.items, result.pageInfo);
});
