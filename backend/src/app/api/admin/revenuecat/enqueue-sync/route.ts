import { z } from "zod";
import { requireRole } from "@/auth";
import { dataResponse } from "@/lib/api-response";
import { withRoute } from "@/lib/routeWrapper";
import { validateBody } from "@/lib/validate";
import { upsertRevenueCatSyncJob } from "@/repositories/subscriptionSyncJobs";
import { resolveRevenueCatSyncTarget } from "@/services/revenuecatSyncTargets";

export const runtime = "nodejs";

const enqueueSyncBodySchema = z
  .object({
    userId: z.string().trim().min(1).optional(),
    email: z.string().trim().toLowerCase().email().max(320).optional(),
    appUserId: z.string().trim().min(1).optional(),
  })
  .strict();

export const POST = withRoute(async (request) => {
  await requireRole(request, ["admin"]);

  const body = await validateBody(request, enqueueSyncBodySchema);
  const target = await resolveRevenueCatSyncTarget(body);

  const { job } = await upsertRevenueCatSyncJob({
    appUserId: target.appUserId,
    userId: target.userId,
    resetAttempts: true,
  });

  return dataResponse({
    ok: true,
    appUserId: target.appUserId,
    userId: target.userId,
    status: job.status,
    nextRunAt: job.nextRunAt.toISOString(),
  });
});
