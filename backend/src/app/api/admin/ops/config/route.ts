import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { APP_CONFIG_KEY, getKillSwitches, setConfig } from "@/lib/appConfig";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

const updateOpsConfigBodySchema = z
  .object({
    KILL_PUSH_SEND: z.boolean().optional(),
    KILL_PURCHASE: z.boolean().optional(),
    KILL_SIGNUP: z.boolean().optional(),
    KILL_BILLING_REFRESH: z.boolean().optional(),
    KILL_BILLING_RECONCILE: z.boolean().optional(),
    KILL_ANALYTICS: z.boolean().optional(),
    KILL_PERSONALIZATION: z.boolean().optional(),
    MAINTENANCE_MODE: z.boolean().optional(),
    MAINTENANCE_MESSAGE: z.string().trim().max(200).optional(),
  })
  .strict();

export const GET = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const switches = await getKillSwitches();

  return dataResponse({
    switches,
  });
});

export const PUT = withApiHandler(async (request) => {
  await requireRole(request, ["admin"]);
  const body = await validateBody(request, updateOpsConfigBodySchema);

  const updates: Array<Promise<void>> = [];

  if (body.KILL_PUSH_SEND !== undefined) {
    updates.push(setConfig(APP_CONFIG_KEY.KILL_PUSH_SEND, body.KILL_PUSH_SEND ? "1" : "0"));
  }
  if (body.KILL_PURCHASE !== undefined) {
    updates.push(setConfig(APP_CONFIG_KEY.KILL_PURCHASE, body.KILL_PURCHASE ? "1" : "0"));
  }
  if (body.KILL_SIGNUP !== undefined) {
    updates.push(setConfig(APP_CONFIG_KEY.KILL_SIGNUP, body.KILL_SIGNUP ? "1" : "0"));
  }
  if (body.KILL_BILLING_REFRESH !== undefined) {
    updates.push(
      setConfig(
        APP_CONFIG_KEY.KILL_BILLING_REFRESH,
        body.KILL_BILLING_REFRESH ? "1" : "0",
      ),
    );
  }
  if (body.KILL_BILLING_RECONCILE !== undefined) {
    updates.push(
      setConfig(
        APP_CONFIG_KEY.KILL_BILLING_RECONCILE,
        body.KILL_BILLING_RECONCILE ? "1" : "0",
      ),
    );
  }
  if (body.KILL_ANALYTICS !== undefined) {
    updates.push(
      setConfig(APP_CONFIG_KEY.KILL_ANALYTICS, body.KILL_ANALYTICS ? "1" : "0"),
    );
  }
  if (body.KILL_PERSONALIZATION !== undefined) {
    updates.push(
      setConfig(
        APP_CONFIG_KEY.KILL_PERSONALIZATION,
        body.KILL_PERSONALIZATION ? "1" : "0",
      ),
    );
  }
  if (body.MAINTENANCE_MODE !== undefined) {
    updates.push(
      setConfig(APP_CONFIG_KEY.MAINTENANCE_MODE, body.MAINTENANCE_MODE ? "1" : "0"),
    );
  }
  if (body.MAINTENANCE_MESSAGE !== undefined) {
    updates.push(setConfig(APP_CONFIG_KEY.MAINTENANCE_MESSAGE, body.MAINTENANCE_MESSAGE.trim()));
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }

  const switches = await getKillSwitches();
  return dataResponse({
    ok: true,
    switches,
  });
});
