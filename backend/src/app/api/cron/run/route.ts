import { cronRunQuerySchema } from "@/contracts";
import { dataResponse } from "@/lib/api-response";
import { ensureCronRequestAuthorized, runCronJob } from "@/cron/runner";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { validateQuery } from "@/lib/validate";

export const runtime = "nodejs";

export const POST = withRoute(async (request) => {
  ensureCronRequestAuthorized(request);
  const { job } = validateQuery(request, cronRunQuerySchema);
  const requestContext = getRequestContext(request);

  const result = await runCronJob(job, {
    trigger: "external",
    requestId: requestContext.requestId,
  });

  return dataResponse({
    ok: true,
    jobName: result.jobName,
    status: result.status,
    stats: result.stats ?? null,
    windowKey: result.windowKey,
    effectiveWindowKey: result.effectiveWindowKey,
    runId: result.runId,
  });
});
