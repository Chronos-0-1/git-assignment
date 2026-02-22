import { dataResponse, withApiHandler } from "@/lib/api-response";
import {
  getPublicExperimentDecisions,
  resolveExperimentSubject,
  resolveRuntimeExperimentEnv,
} from "@/lib/experiments";

export const runtime = "nodejs";

export const GET = withApiHandler(async (request) => {
  const env = resolveRuntimeExperimentEnv();
  const subject = await resolveExperimentSubject(request);
  const decisions = await getPublicExperimentDecisions({ env, subject });

  return dataResponse(decisions);
});
