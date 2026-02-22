import { type SubscriptionSyncJob } from "@prisma/client";
import { syncEntitlementFromRevenueCat } from "@/billing/entitlementSync";
import { entitlementsStateSchema, type EntitlementsStateDTO } from "@/contracts";
import { APP_CONFIG_KEY, getConfig } from "@/lib/appConfig";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { toRevenueCatAppUserId } from "@/lib/revenuecat/appUserId";
import { prisma } from "@/lib/prisma";
import { getEntitlementForUser, getTrackedEntitlementId } from "@/services/entitlements";

function readPositiveIntEnv(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function resolveMinRefreshIntervalSeconds() {
  return readPositiveIntEnv("BILLING_REFRESH_MIN_INTERVAL_SEC", 30);
}

function resolveStaleSeconds() {
  return readPositiveIntEnv("BILLING_STALE_AFTER_SEC", 15 * 60);
}

function normalizeEntitlementSource(source: string | null | undefined) {
  if (!source) return "unknown";

  const normalized = source.trim().toLowerCase();
  if (normalized === "webhook") return "webhook";
  if (normalized === "refresh") return "refresh";
  if (normalized === "reconcile") return "reconcile";
  if (normalized === "manual") return "manual";
  if (normalized === "admin_override") return "admin_override";
  if (normalized === "seed") return "seed";

  return "unknown";
}

function parseBooleanFlag(value: string | null | undefined, fallback: boolean) {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return fallback;
  return (
    normalized === "1" ||
    normalized === "true" ||
    normalized === "yes" ||
    normalized === "on"
  );
}

function isRecent(date: Date | null, windowSeconds: number) {
  if (!date) return false;
  return Date.now() - date.getTime() < windowSeconds * 1000;
}

async function resolveKillBillingRefreshEnabled() {
  if (Object.prototype.hasOwnProperty.call(process.env, "KILL_BILLING_REFRESH")) {
    return parseBooleanFlag(process.env.KILL_BILLING_REFRESH, false);
  }

  const configured = await getConfig(APP_CONFIG_KEY.KILL_BILLING_REFRESH, "0");
  return parseBooleanFlag(configured, false);
}

export async function resolveRevenueCatAppUserIdForUser(userId: string) {
  const entitlementId = getTrackedEntitlementId();

  const [alias, legacyRow] = await Promise.all([
    prisma.appUserAlias.findUnique({
      where: {
        alias: userId,
      },
      select: {
        appUserId: true,
      },
    }),
    prisma.subscriptionEntitlement.findUnique({
      where: {
        appUserId_entitlementId: {
          appUserId: userId,
          entitlementId,
        },
      },
      select: {
        appUserId: true,
      },
    }),
  ]);

  if (alias?.appUserId) {
    return alias.appUserId;
  }

  if (legacyRow?.appUserId) {
    return legacyRow.appUserId;
  }

  return toRevenueCatAppUserId(userId);
}

export async function getEntitlementsStateForUser(
  userId: string,
  options: { throttled?: boolean } = {},
): Promise<EntitlementsStateDTO> {
  const entitlementId = getTrackedEntitlementId();
  const entitlement = await getEntitlementForUser(userId);
  const staleSeconds = resolveStaleSeconds();
  const stale = !isRecent(entitlement.lastSyncedAt, staleSeconds);

  return entitlementsStateSchema.parse({
    isActive: entitlement.active,
    entitlementId,
    productId: entitlement.productId ?? null,
    expiresAt: entitlement.expiresAt ? entitlement.expiresAt.toISOString() : null,
    lastSyncedAt: entitlement.lastSyncedAt
      ? entitlement.lastSyncedAt.toISOString()
      : null,
    source: normalizeEntitlementSource(entitlement.source),
    stale,
    ...(options.throttled ? { throttled: true } : {}),
  });
}

export async function refreshEntitlementsStateForUser(userId: string) {
  if (await resolveKillBillingRefreshEnabled()) {
    return {
      state: await getEntitlementsStateForUser(userId),
      throttled: false,
      refreshed: false,
      skipped: "kill_switch" as const,
    };
  }

  const minIntervalSeconds = resolveMinRefreshIntervalSeconds();
  const current = await getEntitlementsStateForUser(userId);
  const currentLastSyncedAt = current.lastSyncedAt
    ? new Date(current.lastSyncedAt)
    : null;
  if (isRecent(currentLastSyncedAt, minIntervalSeconds)) {
    return {
      state: await getEntitlementsStateForUser(userId, { throttled: true }),
      throttled: true,
      refreshed: false,
      skipped: "min_interval" as const,
    };
  }

  const appUserId = await resolveRevenueCatAppUserIdForUser(userId);

  try {
    await syncEntitlementFromRevenueCat({
      rcAppUserId: appUserId,
      userId,
      source: "refresh",
      note: "refresh_requested_by_user",
    });
  } catch (error) {
    if (error instanceof ApiError) {
      if (
        error.code === API_ERROR_CODE.SERVICE_UNAVAILABLE ||
        error.code === API_ERROR_CODE.INTERNAL
      ) {
        throw new ApiError(
          API_ERROR_CODE.SERVICE_UNAVAILABLE,
          "Subscription sync provider is temporarily unavailable.",
        );
      }
      throw error;
    }

    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "Subscription sync provider is temporarily unavailable.",
    );
  }

  return {
    state: await getEntitlementsStateForUser(userId),
    throttled: false,
    refreshed: true,
    skipped: null,
  };
}

export function buildBillingDebugHints(input: {
  state: EntitlementsStateDTO;
  syncJob: Pick<SubscriptionSyncJob, "status" | "attempts" | "lastError" | "nextRunAt"> | null;
  hasRecentRevenueCatWebhook: boolean;
}) {
  const hints: string[] = [];

  if (!input.state.isActive && input.state.stale) {
    hints.push("Entitlement cache is stale. Ask user to trigger Refresh/Restore once.");
  }

  if (!input.hasRecentRevenueCatWebhook) {
    hints.push("No recent RevenueCat webhook event was found for this user/appUserId.");
  }

  if (input.syncJob?.status === "error") {
    hints.push("RevenueCat sync job is in error status. Requeue or Sync Now from admin.");
  } else if (input.syncJob?.status === "pending") {
    hints.push("RevenueCat sync job is pending. Ensure cron revenuecat-sync is running.");
  } else if (input.syncJob?.status === "processing") {
    hints.push("RevenueCat sync job is processing. Check for stuck jobs if this persists.");
  }

  if (input.state.source === "admin_override") {
    hints.push("Entitlement is currently controlled by admin override.");
  }

  if (hints.length === 0) {
    hints.push("No immediate inconsistency detected.");
  }

  return hints;
}
