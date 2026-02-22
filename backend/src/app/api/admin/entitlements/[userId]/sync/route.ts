import { z } from "zod";
import { requireRole } from "@/auth";
import { ApiError } from "@/lib/api-error";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { validateAsyncParams } from "@/lib/validate";
import {
  createEntitlementReconcileRun,
  finalizeEntitlementReconcileRun,
  reconcileUserEntitlement,
} from "@/services/entitlementReconcile";

export const runtime = "nodejs";

const paramsSchema = z
  .object({
    userId: z.string().trim().min(1),
  })
  .strict();

interface RouteContext {
  params: Promise<{ userId: string }>;
}

function toSafeErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return `${error.code}:${error.message}`.slice(0, 200);
  }
  if (error instanceof Error) {
    return error.message.slice(0, 200);
  }
  return "ENTITLEMENT_RECONCILE_FAILED";
}

export const POST = withApiHandler<RouteContext>(async (request, context) => {
  const auth = await requireRole(request, ["admin"]);
  const { userId } = await validateAsyncParams(context.params, paramsSchema);

  const run = await createEntitlementReconcileRun({
    mode: "manual_user",
    requestedBy: auth.user?.id ?? auth.authType ?? auth.role,
    targetUserId: userId,
  });

  try {
    const result = await reconcileUserEntitlement(userId, {
      requestedBy: auth.user?.id ?? auth.authType ?? auth.role,
      mode: "manual_user",
    });

    await finalizeEntitlementReconcileRun({
      runId: run.id,
      ok: true,
      processed: 1,
      updated: result.updated ? 1 : 0,
    });

    return dataResponse({
      ok: true,
      active: result.active,
      expiresAt: result.expiresAt ? result.expiresAt.toISOString() : null,
      productId: result.productId,
      source: result.source,
      updated: result.updated,
      reconcileRunId: run.id,
    });
  } catch (error) {
    await finalizeEntitlementReconcileRun({
      runId: run.id,
      ok: false,
      processed: 1,
      updated: 0,
      error: toSafeErrorMessage(error),
    });
    throw error;
  }
});
