import { AuditAction } from "@prisma/client";
import { requireUser } from "@/auth/user";
import { iapVerifyBodySchema, iapVerifyResponseSchema } from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getKillSwitches } from "@/lib/appConfig";
import { writeAuditLog } from "@/lib/audit";
import { dataResponse } from "@/lib/api-response";
import { verifyIapAndGrantEntitlements } from "@/lib/iap-verify";
import {
  assertRateLimitAllowed,
  checkIapUserRateLimit,
} from "@/lib/rate-limit";
import { getRequestContext } from "@/lib/requestContext";
import { withRoute } from "@/lib/routeWrapper";
import { captureException } from "@/lib/sentry";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";

export const POST = withRoute(async (request) => {
  const requestContext = getRequestContext(request);
  const { user } = await requireUser(request);
  const killSwitches = await getKillSwitches();
  if (killSwitches.purchase) {
    await writeAuditLog({
      action: AuditAction.ADMIN_ACTION,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "Ops",
      message: "purchase_blocked_by_kill_switch",
      meta: {
        key: "KILL_PURCHASE",
      },
      requestContext,
    });
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "Purchases are temporarily unavailable.",
    );
  }

  const body = await validateBody(request, iapVerifyBodySchema);

  const userRateLimitDecision = await checkIapUserRateLimit(user.id);
  if (!userRateLimitDecision.allowed) {
    await writeAuditLog({
      action: AuditAction.SECURITY_RATE_LIMIT_BLOCK,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "RateLimit",
      targetId: "iap_user",
      message: "IAP verify blocked by user scope rate limit.",
      meta: {
        scope: userRateLimitDecision.scope,
        limit: userRateLimitDecision.limit,
        count: userRateLimitDecision.count,
      },
      requestContext,
    });
  }
  assertRateLimitAllowed(
    userRateLimitDecision,
    "IAP verify rate limit exceeded. Please retry later.",
  );

  await writeAuditLog({
    action: AuditAction.IAP_VERIFY_ATTEMPT,
    actorUserId: user.id,
    actorRole: "reader",
    targetType: "IapProduct",
    message: "IAP verify requested.",
    meta: {
      platform: body.platform,
      storeProductId: body.storeProductId,
    },
    requestContext,
  });

  try {
    const result = await verifyIapAndGrantEntitlements(user.id, body);
    const payload = iapVerifyResponseSchema.parse(result);

    await writeAuditLog({
      action: AuditAction.IAP_VERIFY_SUCCESS,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "IapTransaction",
      targetId: payload.transaction.id,
      message: "IAP verify succeeded.",
      meta: {
        platform: payload.transaction.platform,
        storeProductId: payload.transaction.storeProductId,
        status: payload.transaction.status,
      },
      requestContext,
    });

    await writeAuditLog({
      action: AuditAction.ENTITLEMENT_UPDATE,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "UserEntitlement",
      message: "Entitlements updated after IAP verify.",
      meta: {
        entitlementCount: payload.entitlements.length,
        activeEntitlementKeys: payload.entitlements
          .filter((item) => item.status === "ACTIVE")
          .map((item) => item.key),
      },
      requestContext,
    });

    return dataResponse(payload);
  } catch (error) {
    captureException(error, {
      requestId: requestContext.requestId,
      route: "/api/iap/verify",
      method: "POST",
      userId: user.id,
      role: "reader",
      extra: {
        platform: body.platform,
        storeProductId: body.storeProductId,
      },
    });

    await writeAuditLog({
      action: AuditAction.IAP_VERIFY_FAILURE,
      actorUserId: user.id,
      actorRole: "reader",
      targetType: "IapProduct",
      message: "IAP verify failed.",
      meta: {
        platform: body.platform,
        storeProductId: body.storeProductId,
        reason: error instanceof ApiError ? error.code : "VERIFY_FAILED",
      },
      requestContext,
    });
    throw error;
  }
});
