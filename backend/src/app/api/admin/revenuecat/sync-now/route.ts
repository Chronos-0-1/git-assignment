import { z } from "zod";
import { requireRole } from "@/auth";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse } from "@/lib/api-response";
import { withRoute } from "@/lib/routeWrapper";
import { validateBody } from "@/lib/validate";
import {
  claimRevenueCatSyncJobNow,
  markSubscriptionSyncJobDone,
  markSubscriptionSyncJobError,
  upsertRevenueCatSyncJob,
} from "@/repositories/subscriptionSyncJobs";
import {
  syncRevenueCatSubscriberEntitlement,
  toSafeSyncErrorSummary,
} from "@/services/revenuecatSubscriptionSync";
import { resolveRevenueCatSyncTarget } from "@/services/revenuecatSyncTargets";

export const runtime = "nodejs";

const syncNowBodySchema = z
  .object({
    userId: z.string().trim().min(1).optional(),
    email: z.string().trim().toLowerCase().email().max(320).optional(),
    appUserId: z.string().trim().min(1).optional(),
  })
  .strict();

export const POST = withRoute(async (request) => {
  await requireRole(request, ["admin"]);

  const body = await validateBody(request, syncNowBodySchema);
  const target = await resolveRevenueCatSyncTarget(body);

  await upsertRevenueCatSyncJob({
    appUserId: target.appUserId,
    userId: target.userId,
  });

  const claimed = await claimRevenueCatSyncJobNow(target.appUserId);
  if (!claimed) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      "RevenueCat sync job is already being processed.",
    );
  }

  try {
    const synced = await syncRevenueCatSubscriberEntitlement({
      appUserId: claimed.appUserId,
      userIdHint: claimed.userId,
    });

    await markSubscriptionSyncJobDone(claimed.id);

    return dataResponse({
      ok: true,
      appUserId: synced.appUserId,
      userId: synced.userId,
      entitlementId: synced.entitlementId,
      isPro: synced.isActive,
      expiresAt: synced.expiresAt ? synced.expiresAt.toISOString() : null,
      source: synced.source,
      userMapped: synced.userMapped,
    });
  } catch (error) {
    await markSubscriptionSyncJobError({
      jobId: claimed.id,
      attempts: claimed.attempts,
      reason: toSafeSyncErrorSummary(error),
    });
    throw error;
  }
});
