import { requireUser } from "@/auth/requireUser";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { reconcileUserEntitlement } from "@/services/entitlementReconcile";
import { getEntitlementForUser, getTrackedEntitlementId } from "@/services/entitlements";

export const runtime = "nodejs";

function shouldRefresh(request: Request) {
  const refresh = new URL(request.url).searchParams.get("refresh");
  return refresh === "1" || refresh === "true";
}

function resolveRefreshLimit() {
  const raw = process.env.RATE_LIMIT_ENTITLEMENTS_REFRESH_PER_5M?.trim();
  if (!raw) return 5;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 5;
  return Math.floor(parsed);
}

export const GET = withApiHandler(async (request) => {
  const { user } = await requireUser(request);
  const entitlementId = getTrackedEntitlementId();

  if (shouldRefresh(request)) {
    const rate = await consumeRateLimit({
      scope: "entitlements.refresh.user",
      keyRaw: user.id,
      limit: resolveRefreshLimit(),
      windowSeconds: 5 * 60,
    });

    if (rate.allowed) {
      try {
        await reconcileUserEntitlement(user.id, {
          requestedBy: user.id,
          mode: "self_refresh",
        });
      } catch {
        // Keep response stable with DB state even when refresh fails.
      }
    }
  }

  const entitlement = await getEntitlementForUser(user.id);

  return dataResponse({
    entitlementId,
    active: entitlement.active,
    expiresAt: entitlement.expiresAt ? entitlement.expiresAt.toISOString() : null,
    productId: entitlement.productId,
  });
});
