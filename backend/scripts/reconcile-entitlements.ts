import { prisma } from "../src/lib/prisma";
import {
  createEntitlementReconcileRun,
  finalizeEntitlementReconcileRun,
  reconcileUserEntitlement,
} from "../src/services/entitlementReconcile";

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

async function collectCandidateUserIds(maxUsers: number, staleMinutes: number) {
  const now = new Date();
  const staleCutoff = new Date(now.getTime() - staleMinutes * 60 * 1000);
  const recentSessionCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [sessionUsers, staleEntitlementUsers] = await Promise.all([
    prisma.userSession.findMany({
      where: {
        revokedAt: null,
        expiresAt: { gt: now },
        user: {
          status: "active",
          deletedAt: null,
        },
        lastUsedAt: {
          gte: recentSessionCutoff,
        },
      },
      orderBy: [{ lastUsedAt: "desc" }],
      take: maxUsers * 3,
      select: {
        userId: true,
      },
    }),
    prisma.subscriptionEntitlement.findMany({
      where: {
        OR: [
          { lastSyncedAt: null },
          {
            lastSyncedAt: {
              lte: staleCutoff,
            },
          },
        ],
      },
      orderBy: [{ updatedAt: "desc" }],
      take: maxUsers * 3,
      select: {
        appUserId: true,
      },
    }),
  ]);

  const ids = new Set<string>();
  for (const row of sessionUsers) {
    ids.add(row.userId);
  }
  for (const row of staleEntitlementUsers) {
    ids.add(row.appUserId);
  }

  return [...ids].slice(0, maxUsers);
}

async function main() {
  const maxUsers = readPositiveInt(process.env.RECONCILE_MAX_USERS_PER_RUN, 200);
  const staleMinutes = readPositiveInt(process.env.RECONCILE_STALE_MINUTES, 60);

  const run = await createEntitlementReconcileRun({
    mode: "batch_recent",
    requestedBy: "system",
  });

  let processed = 0;
  let updated = 0;
  let failed = 0;
  let firstError: string | null = null;

  try {
    const userIds = await collectCandidateUserIds(maxUsers, staleMinutes);

    for (const userId of userIds) {
      try {
        const result = await reconcileUserEntitlement(userId, {
          requestedBy: "system",
          mode: "batch_recent",
        });
        processed += 1;
        if (result.updated) {
          updated += 1;
        }
      } catch (error) {
        failed += 1;
        if (!firstError) {
          if (error instanceof Error) {
            firstError = error.message.slice(0, 200);
          } else {
            firstError = "ENTITLEMENT_BATCH_RECONCILE_FAILED";
          }
        }
      }
    }

    await finalizeEntitlementReconcileRun({
      runId: run.id,
      ok: failed === 0,
      processed,
      updated,
      error: firstError,
    });

    console.log(
      JSON.stringify({
        ok: failed === 0,
        processed,
        updated,
        failed,
      }),
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message.slice(0, 200)
        : "ENTITLEMENT_BATCH_RECONCILE_FAILED";
    await finalizeEntitlementReconcileRun({
      runId: run.id,
      ok: false,
      processed,
      updated,
      error: message,
    });
    console.error(
      JSON.stringify({
        ok: false,
        processed,
        updated,
        failed,
        error: message,
      }),
    );
    process.exitCode = 1;
  }
}

void main();
