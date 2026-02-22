import { requireRole } from "@/auth";
import { listUsersQuerySchema } from "@/contracts";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listUsers } from "@/repositories/adminUsers";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, listUsersQuerySchema);
  const result = await listUsers(query);
  return listResponse(result.items, result.pageInfo);
});
