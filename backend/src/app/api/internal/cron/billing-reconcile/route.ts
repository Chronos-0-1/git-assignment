import { APP_CONFIG_KEY, getConfig } from "@/lib/appConfig";
import { dataResponse, withApiHandler } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireCronSecretOrThrow } from "@/security/cronAuth";
import { getTrackedEntitlementId } from "@/services/entitlements";
import { syncEntitlementFromRevenueCat } from "@/billing/entitlementSync";

export const runtime = "nodejs";

function parseBooleanFlag(value: string | null | undefined, fallback = false) {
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

function readPositiveIntEnv(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;

  return Math.floor(parsed);
}

async function isReconcileKilled() {
  if (Object.prototype.hasOwnProperty.call(process.env, "KILL_BILLING_RECONCILE")) {
    return parseBooleanFlag(process.env.KILL_BILLING_RECONCILE, false);
  }

  const configured = await getConfig(APP_CONFIG_KEY.KILL_BILLING_RECONCILE, "0");
  return parseBooleanFlag(configured, false);
}

function resolveBatchSize() {
  return Math.max(1, Math.min(200, readPositiveIntEnv("BILLING_RECONCILE_BATCH_SIZE", 50)));
}

function resolveStaleHours() {
  return Math.max(1, Math.min(24 * 30, readPositiveIntEnv("BILLING_RECONCILE_STALE_HOURS", 24)));
}

function resolveGraceMinutes() {
  return Math.max(0, Math.min(24 * 60, readPositiveIntEnv("BILLING_RECONCILE_GRACE_MIN", 0)));
}

export const POST = withApiHandler(async (request) => {
  requireCronSecretOrThrow(request);

  if (await isReconcileKilled()) {
    return dataResponse({
      ok: true,
      skipped: true,
      reason: "KILL_BILLING_RECONCILE",
      processed: 0,
      updatedActiveToInactive: 0,
      updatedInactiveToActive: 0,
      failed: 0,
    });
  }

  const now = new Date();
  const staleBefore = new Date(now.getTime() - resolveStaleHours() * 60 * 60 * 1000);
  const graceCutoff = new Date(now.getTime() - resolveGraceMinutes() * 60 * 1000);
  const entitlementId = getTrackedEntitlementId();

  const dueRows = await prisma.subscriptionEntitlement.findMany({
    where: {
      entitlementId,
      overrideActive: null,
      OR: [
        {
          active: true,
          expiresAt: {
            lte: graceCutoff,
          },
        },
        {
          lastSyncedAt: null,
        },
        {
          lastSyncedAt: {
            lte: staleBefore,
          },
        },
      ],
    },
    orderBy: [{ lastSyncedAt: "asc" }, { updatedAt: "asc" }],
    take: resolveBatchSize(),
    select: {
      appUserId: true,
      active: true,
    },
  });

  let processed = 0;
  let updatedActiveToInactive = 0;
  let updatedInactiveToActive = 0;
  let failed = 0;

  for (const row of dueRows) {
    processed += 1;

    try {
      const synced = await syncEntitlementFromRevenueCat({
        rcAppUserId: row.appUserId,
        source: "reconcile",
        note: "reconcile_batch_sync",
      });

      if (row.active && !synced.isActive) {
        updatedActiveToInactive += 1;
      } else if (!row.active && synced.isActive) {
        updatedInactiveToActive += 1;
      }
    } catch {
      failed += 1;
    }
  }

  return dataResponse({
    ok: true,
    processed,
    updatedActiveToInactive,
    updatedInactiveToActive,
    failed,
  });
});
