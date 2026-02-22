import { AuditAction } from "@prisma/client";
import { z } from "zod";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse } from "@/lib/api-response";
import { requireCronSecret } from "@/lib/cron";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { validateQuery } from "@/lib/validate";
import {
  claimDueRevenueCatSyncJobs,
  markSubscriptionSyncJobDone,
  markSubscriptionSyncJobError,
} from "@/repositories/subscriptionSyncJobs";
import {
  syncRevenueCatSubscriberEntitlement,
  toSafeSyncErrorSummary,
} from "@/services/revenuecatSubscriptionSync";

export const runtime = "nodejs";

const cronQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);

  try {
    requireCronSecret(request);
  } catch (error) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorRole: "reader",
      targetType: "CronJob",
      message: "cron_unauthorized",
      meta: {
        job: "revenuecat_sync",
      },
      requestContext,
    });
    throw error;
  }

  const query = validateQuery(request, cronQuerySchema);
  const limit = query.limit ?? 20;

  const jobs = await claimDueRevenueCatSyncJobs(limit);

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const job of jobs) {
    processed += 1;

    try {
      await syncRevenueCatSubscriberEntitlement({
        appUserId: job.appUserId,
        userIdHint: job.userId,
      });

      await markSubscriptionSyncJobDone(job.id);
      succeeded += 1;
    } catch (error) {
      failed += 1;

      const reason = toSafeSyncErrorSummary(error);

      try {
        await markSubscriptionSyncJobError({
          jobId: job.id,
          attempts: job.attempts,
          reason,
        });
      } catch {
        throw new ApiError(
          API_ERROR_CODE.INTERNAL,
          "Failed to update subscription sync job failure state.",
        );
      }
    }
  }

  await writeAuditLog({
    action: AuditAction.ADMIN_ACTION,
    actorRole: "system",
    targetType: "CronJob",
    targetId: "revenuecat_sync",
    message: "cron_revenuecat_sync_run",
    meta: {
      processed,
      succeeded,
      failed,
      limit,
    },
    requestContext,
  });

  return dataResponse({
    processed,
    succeeded,
    failed,
  });
});
