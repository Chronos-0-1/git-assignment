import { z } from "zod";
import { requireUser } from "@/auth/user";
import { reconcileUserEntitlementsOnDemand } from "@/iap/reconcile/sync";
import { dataResponse, itemsResponse, withApiHandler } from "@/lib/api-response";
import { validateQuery } from "@/lib/validate";
import { listUserEntitlements } from "@/repositories/entitlements";
import { getEntitlementsStateForUser } from "@/services/billingSelfHealing";

export const runtime = "nodejs";

const entitlementsQuerySchema = z
  .object({
    sync: z.enum(["0", "1"]).optional(),
    legacy: z.enum(["0", "1"]).optional(),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);

  const query = validateQuery(request, entitlementsQuerySchema);
  const legacy = query.legacy === "1";

  if (!legacy) {
    const state = await getEntitlementsStateForUser(user.id);
    return dataResponse(state);
  }

  const syncRequested = query.sync === "1";
  const syncResult = await reconcileUserEntitlementsOnDemand(user.id, {
    requestedByQuery: syncRequested,
  });

  const items = await listUserEntitlements(user.id);
  const response = itemsResponse(items);
  response.headers.set("X-Entitlements-Sync", syncResult.state);
  response.headers.set("X-Entitlements-Sync-Reason", syncResult.reason);
  if (syncResult.lastSyncedAt) {
    response.headers.set("X-Entitlements-Last-Synced-At", syncResult.lastSyncedAt);
  }
  return response;
});
