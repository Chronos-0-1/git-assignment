import { z } from "zod";
import { requireRole } from "@/auth";
import { syncEntitlementFromRevenueCat } from "@/billing/entitlementSync";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import {
  getEntitlementsStateForUser,
  resolveRevenueCatAppUserIdForUser,
} from "@/services/billingSelfHealing";

export const runtime = "nodejs";

const routeParamsSchema = z
  .object({
    userId: z.string().trim().min(1),
  })
  .strict();

interface RouteContext {
  params: Promise<{ userId: string }>;
}

export const POST = withApiHandler<RouteContext>(async (request, context) => {
  await requireRole(request, ["admin"]);

  const { userId } = await validateAsyncParams(context.params, routeParamsSchema);
  const appUserId = await resolveRevenueCatAppUserIdForUser(userId);

  await syncEntitlementFromRevenueCat({
    userId,
    rcAppUserId: appUserId,
    source: "refresh",
    note: "admin_manual_refresh",
  });

  const state = await getEntitlementsStateForUser(userId);

  return dataResponse({
    ok: true,
    appUserId,
    entitlements: state,
  });
});
