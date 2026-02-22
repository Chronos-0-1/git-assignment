import { z } from "zod";
import { requireRole } from "@/auth";
import { listResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listSubscriptionEntitlements } from "@/repositories/subscriptionEntitlements";

export const runtime = "nodejs";

const listAdminEntitlementsQuerySchema = z
  .object({
    appUserId: z.string().trim().min(1).optional(),
    entitlementId: z.string().trim().min(1).optional(),
    active: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin", "editor"]);
  const query = validateQuery(request, listAdminEntitlementsQuerySchema);
  const result = await listSubscriptionEntitlements(query);
  return listResponse(result.items, result.pageInfo);
});
