import { requireRole } from "@/auth";
import { listWebhookEventsQuerySchema } from "@/contracts";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listWebhookEvents } from "@/repositories/adminWebhookEvents";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, listWebhookEventsQuerySchema);
  const result = await listWebhookEvents(query);
  return listResponse(result.items, result.pageInfo);
});
