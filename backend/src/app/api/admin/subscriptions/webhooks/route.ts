import { z } from "zod";
import { requireRole } from "@/auth";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listAdminSubscriptionWebhooks } from "@/repositories/adminSubscriptions";

export const runtime = "nodejs";

const listSubscriptionWebhooksQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    since: z.string().datetime({ offset: true }).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const query = validateQuery(request, listSubscriptionWebhooksQuerySchema);

  const result = await listAdminSubscriptionWebhooks({
    ...query,
    since: query.since ? new Date(query.since) : undefined,
  });

  return listResponse(result.items, result.pageInfo);
});
