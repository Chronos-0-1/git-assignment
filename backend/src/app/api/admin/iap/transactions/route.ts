import { requireRole } from "@/auth";
import { listIapTransactionsQuerySchema } from "@/contracts";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listIapTransactions } from "@/repositories/iapTransactions";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, listIapTransactionsQuerySchema);
  const result = await listIapTransactions(query);
  return listResponse(result.items, result.pageInfo);
});
