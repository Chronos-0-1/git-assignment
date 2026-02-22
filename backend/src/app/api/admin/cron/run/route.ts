import { requireRole } from "@/auth";
import { adminCronRunBodySchema } from "@/contracts";
import { runCronJob } from "@/cron/runner";
import { dataResponse } from "@/lib/api-response";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

export const POST = withRoute(async (request) => {
  const auth = await requireRole(request, ["admin"]);
  const body = await validateBody(request, adminCronRunBodySchema);
  const requestContext = getRequestContext(request);

  const result = await runCronJob(body.jobName, {
    trigger: "admin",
    force: body.force,
    requestId: requestContext.requestId,
    actorRole: auth.role,
  });

  return dataResponse({
    ok: true,
    jobName: result.jobName,
    status: result.status,
    stats: result.stats ?? null,
    windowKey: result.windowKey,
    effectiveWindowKey: result.effectiveWindowKey,
    runId: result.runId,
    forced: Boolean(body.force),
  });
});
