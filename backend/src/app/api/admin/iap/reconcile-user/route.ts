import { AuditAction } from "@prisma/client";
import { requireRole } from "@/auth";
import { adminReconcileUserBodySchema } from "@/contracts";
import { reconcileUserEntitlementsOnDemand } from "@/iap/reconcile/sync";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  const requestContext = getRequestContext(request);
  const auth = await requireRole(request, ["admin", "editor"]);
  const { userId } = await validateBody(request, adminReconcileUserBodySchema);

  const result = await reconcileUserEntitlementsOnDemand(userId, {
    requestedByQuery: false,
  });

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorRole: auth.role,
    targetType: "User",
    targetId: userId,
    message: "Admin reconcile-user requested.",
    meta: {
      resultState: result.state,
      resultReason: result.reason,
      externalCalls: result.externalCalls,
    },
    requestContext,
  });

  return dataResponse({
    ok: true,
    result,
  });
});
