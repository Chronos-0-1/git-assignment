import { createHash } from "node:crypto";
import {
  EntitlementStatus,
  Platform,
  Prisma,
  type IapProductType,
} from "@prisma/client";
import { reconcileAppleSubscriptionByOriginalTransactionId } from "@/iap/apple/reconcile";
import { verifyGooglePurchase } from "@/iap/google/verify";
import type { VerifiedPurchase } from "@/iap/types";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { logStructured } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

const DEFAULT_CONFIG = {
  enabled: true,
  minIntervalSeconds: 3600,
  lockSeconds: 60,
  failBackoffSeconds: 1800,
  maxCallsPerRequest: 3,
} as const;

const RECONCILE_TRANSACTION_STATUSES = ["VERIFIED", "WEBHOOK_VERIFIED"] as const;

export type EntitlementsSyncHeaderState = "performed" | "attempted" | "skipped";

export type EntitlementsSyncReason =
  | "ok"
  | "disabled"
  | "cooldown"
  | "fresh"
  | "locked"
  | "no_transactions"
  | "error";

export interface EntitlementsSyncResult {
  state: EntitlementsSyncHeaderState;
  reason: EntitlementsSyncReason;
  externalCalls: number;
  lastSyncedAt: string | null;
}

interface SyncStateRow {
  userId: string;
  lockUntil: Date | null;
  lastSyncedAt: Date | null;
  lastAttemptAt: Date | null;
  cooldownUntil: Date | null;
  lastError: string | null;
  failCount: number;
  updatedAt: Date;
}

interface SyncEligibilityResult {
  shouldAttempt: boolean;
  reason: EntitlementsSyncReason;
  state: SyncStateRow | null;
}

interface ReconcileCandidate {
  id: string;
  platform: Platform;
  storeProductId: string;
  transactionId: string | null;
  originalTransactionId: string | null;
  purchaseToken: string | null;
  updatedAt: Date;
}

interface ProductEntitlementMapping {
  entitlementId: string;
}

interface ProductRecord {
  id: string;
  platform: Platform;
  storeProductId: string;
  productType: IapProductType;
  entitlements: ProductEntitlementMapping[];
}

function readBooleanFlag(value: string | undefined, fallback: boolean) {
  if (!value) return fallback;
  return value.trim() !== "0";
}

function readPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.floor(parsed);
}

function resolveSyncConfig() {
  const enabled = readBooleanFlag(
    process.env.ENTITLEMENTS_SYNC_ENABLED,
    DEFAULT_CONFIG.enabled,
  );

  return {
    enabled,
    minIntervalSeconds: readPositiveInt(
      process.env.ENTITLEMENTS_SYNC_MIN_INTERVAL_SECONDS,
      DEFAULT_CONFIG.minIntervalSeconds,
    ),
    lockSeconds: readPositiveInt(
      process.env.ENTITLEMENTS_SYNC_LOCK_SECONDS,
      DEFAULT_CONFIG.lockSeconds,
    ),
    failBackoffSeconds: readPositiveInt(
      process.env.ENTITLEMENTS_SYNC_FAIL_BACKOFF_SECONDS,
      DEFAULT_CONFIG.failBackoffSeconds,
    ),
    maxCallsPerRequest: readPositiveInt(
      process.env.ENTITLEMENTS_SYNC_MAX_CALLS_PER_REQUEST,
      DEFAULT_CONFIG.maxCallsPerRequest,
    ),
  };
}

function toIso(value: Date | null | undefined) {
  if (!value) return null;
  return value.toISOString();
}

function buildProductMap(products: ProductRecord[]) {
  const map = new Map<string, ProductRecord>();
  for (const product of products) {
    map.set(`${product.platform}:${product.storeProductId}`, product);
  }
  return map;
}

function makeGoogleSourceRef(token: string | null) {
  if (!token) return null;
  return `sha256:${createHash("sha256").update(token).digest("hex")}`;
}

function resolveEntitlementStatus(verified: VerifiedPurchase): EntitlementStatus {
  const rawPayload = verified.rawPayload ?? null;
  const revocationDateMs = rawPayload?.revocationDateMs;
  if (typeof revocationDateMs === "number" && revocationDateMs > 0) {
    return EntitlementStatus.REVOKED;
  }

  if (!verified.isActive) {
    return EntitlementStatus.EXPIRED;
  }

  if (verified.expiresAt && verified.expiresAt.getTime() <= Date.now()) {
    return EntitlementStatus.EXPIRED;
  }

  return EntitlementStatus.ACTIVE;
}

function mergeExpiresAt(
  previousExpiresAt: Date | null,
  nextExpiresAt: Date | null | undefined,
) {
  if (!previousExpiresAt) {
    return nextExpiresAt ?? null;
  }
  if (!nextExpiresAt) {
    return previousExpiresAt;
  }
  return previousExpiresAt.getTime() >= nextExpiresAt.getTime()
    ? previousExpiresAt
    : nextExpiresAt;
}

function summarizeSyncError(error: unknown) {
  if (error instanceof ApiError) {
    return `sync_${error.code.toLowerCase()}`;
  }

  if (error instanceof Error) {
    return error.message.trim().slice(0, 120) || "sync_error";
  }

  return "sync_error";
}

async function getSyncState(userId: string) {
  return prisma.userEntitlementSyncState.findUnique({
    where: { userId },
  });
}

async function evaluateSyncEligibility(
  userId: string,
  config: ReturnType<typeof resolveSyncConfig>,
): Promise<SyncEligibilityResult> {
  if (!config.enabled) {
    return {
      shouldAttempt: false,
      reason: "disabled",
      state: await getSyncState(userId),
    };
  }

  const now = new Date();
  const [state, entitlementCount, transactionCount] = await prisma.$transaction([
    prisma.userEntitlementSyncState.findUnique({
      where: { userId },
    }),
    prisma.userEntitlement.count({
      where: { userId },
    }),
    prisma.iapTransaction.count({
      where: {
        userId,
        status: {
          in: [...RECONCILE_TRANSACTION_STATUSES],
        },
        OR: [
          {
            platform: Platform.APPLE,
            OR: [
              { originalTransactionId: { not: null } },
              { transactionId: { not: null } },
            ],
          },
          {
            platform: Platform.GOOGLE,
            purchaseToken: { not: null },
          },
        ],
      },
    }),
  ]);

  if (entitlementCount === 0 || transactionCount === 0) {
    return {
      shouldAttempt: false,
      reason: "no_transactions",
      state,
    };
  }

  if (state?.cooldownUntil && state.cooldownUntil.getTime() > now.getTime()) {
    return {
      shouldAttempt: false,
      reason: "cooldown",
      state,
    };
  }

  if (
    state?.lastSyncedAt &&
    now.getTime() - state.lastSyncedAt.getTime() < config.minIntervalSeconds * 1000
  ) {
    return {
      shouldAttempt: false,
      reason: "fresh",
      state,
    };
  }

  return {
    shouldAttempt: true,
    reason: "ok",
    state,
  };
}

async function tryAcquireSyncLock(
  userId: string,
  config: ReturnType<typeof resolveSyncConfig>,
) {
  const now = new Date();
  const lockUntil = new Date(now.getTime() + config.lockSeconds * 1000);

  const updated = await prisma.userEntitlementSyncState.updateMany({
    where: {
      userId,
      OR: [{ lockUntil: null }, { lockUntil: { lte: now } }],
    },
    data: {
      lockUntil,
      lastAttemptAt: now,
    },
  });

  if (updated.count === 1) {
    const state = await getSyncState(userId);
    return {
      acquired: true as const,
      state,
    };
  }

  const existing = await getSyncState(userId);
  if (existing) {
    return {
      acquired: false as const,
      state: existing,
    };
  }

  try {
    const created = await prisma.userEntitlementSyncState.create({
      data: {
        userId,
        lockUntil,
        lastAttemptAt: now,
      },
    });

    return {
      acquired: true as const,
      state: created,
    };
  } catch (error) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== "P2002"
    ) {
      throw error;
    }
  }

  const state = await getSyncState(userId);
  return {
    acquired: false as const,
    state,
  };
}

async function releaseSyncLockSuccess(
  userId: string,
  config: ReturnType<typeof resolveSyncConfig>,
) {
  const now = new Date();
  const cooldownUntil = new Date(now.getTime() + config.minIntervalSeconds * 1000);

  const state = await prisma.userEntitlementSyncState.upsert({
    where: { userId },
    update: {
      lockUntil: null,
      lastAttemptAt: now,
      lastSyncedAt: now,
      cooldownUntil,
      failCount: 0,
      lastError: null,
    },
    create: {
      userId,
      lockUntil: null,
      lastAttemptAt: now,
      lastSyncedAt: now,
      cooldownUntil,
      failCount: 0,
      lastError: null,
    },
  });

  return state;
}

async function releaseSyncLockFailure(
  userId: string,
  config: ReturnType<typeof resolveSyncConfig>,
  errorReason: string,
) {
  const now = new Date();
  const cooldownUntil = new Date(now.getTime() + config.failBackoffSeconds * 1000);
  const safeError = errorReason.trim().slice(0, 120) || "sync_error";

  const state = await prisma.userEntitlementSyncState.upsert({
    where: { userId },
    update: {
      lockUntil: null,
      lastAttemptAt: now,
      cooldownUntil,
      failCount: {
        increment: 1,
      },
      lastError: safeError,
    },
    create: {
      userId,
      lockUntil: null,
      lastAttemptAt: now,
      cooldownUntil,
      failCount: 1,
      lastError: safeError,
    },
  });

  return state;
}

function toSyncCandidates(transactions: ReconcileCandidate[]) {
  const deduped = new Map<string, ReconcileCandidate>();

  for (const row of transactions) {
    if (row.platform === Platform.APPLE) {
      const identifier = row.originalTransactionId ?? row.transactionId;
      if (!identifier) continue;
      const key = `${row.platform}:${identifier}`;
      if (!deduped.has(key)) {
        deduped.set(key, row);
      }
      continue;
    }

    const purchaseToken = row.purchaseToken;
    if (!purchaseToken) continue;
    const key = `${row.platform}:${purchaseToken}`;
    if (!deduped.has(key)) {
      deduped.set(key, row);
    }
  }

  return Array.from(deduped.values());
}

async function fetchVerifyResult(
  candidate: ReconcileCandidate,
  product: ProductRecord,
) {
  if (candidate.platform === Platform.APPLE) {
    const referenceTransactionId =
      candidate.originalTransactionId ?? candidate.transactionId;
    if (!referenceTransactionId) {
      throw new ApiError(
        API_ERROR_CODE.BAD_REQUEST,
        "Apple transaction identifier is missing for reconcile.",
      );
    }
    return reconcileAppleSubscriptionByOriginalTransactionId({
      referenceTransactionId,
      expectedStoreProductId: product.storeProductId,
    });
  }

  if (!candidate.purchaseToken) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "Google purchase token is missing for reconcile.",
    );
  }

  return verifyGooglePurchase({
    purchaseToken: candidate.purchaseToken,
    storeProductId: product.storeProductId,
    productType: product.productType,
  });
}

async function applyVerifiedPurchase(
  userId: string,
  candidate: ReconcileCandidate,
  product: ProductRecord,
  verified: VerifiedPurchase,
) {
  const entitlementStatus = resolveEntitlementStatus(verified);
  const sourceRef =
    verified.platform === Platform.GOOGLE
      ? makeGoogleSourceRef(verified.purchaseToken ?? candidate.purchaseToken)
      : verified.originalTransactionId ?? verified.transactionId ?? null;
  const startedAt = verified.purchaseDate ?? new Date();
  const nextExpiresAt = verified.expiresAt ?? null;

  await prisma.$transaction(async (tx) => {
    await tx.iapTransaction.update({
      where: {
        id: candidate.id,
      },
      data: {
        storeProductId: verified.storeProductId,
        status:
          entitlementStatus === EntitlementStatus.REVOKED
            ? "WEBHOOK_VOIDED"
            : verified.isActive
              ? "VERIFIED"
              : "WEBHOOK_VERIFIED",
        error: null,
        purchaseDate: verified.purchaseDate,
        expiresAt: nextExpiresAt,
        transactionId: verified.transactionId ?? candidate.transactionId ?? undefined,
        originalTransactionId:
          verified.originalTransactionId ?? candidate.originalTransactionId ?? undefined,
        rawPayload: verified.rawPayload
          ? (JSON.parse(JSON.stringify(verified.rawPayload)) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });

    for (const mapping of product.entitlements) {
      const existing = await tx.userEntitlement.findUnique({
        where: {
          userId_entitlementId: {
            userId,
            entitlementId: mapping.entitlementId,
          },
        },
        select: {
          id: true,
          startedAt: true,
          expiresAt: true,
        },
      });

      if (existing) {
        await tx.userEntitlement.update({
          where: { id: existing.id },
          data: {
            status: entitlementStatus,
            startedAt: existing.startedAt ?? startedAt,
            expiresAt: mergeExpiresAt(existing.expiresAt, nextExpiresAt),
            sourcePlatform: candidate.platform,
            sourceRef,
          },
        });
        continue;
      }

      await tx.userEntitlement.create({
        data: {
          userId,
          entitlementId: mapping.entitlementId,
          status: entitlementStatus,
          startedAt,
          expiresAt: nextExpiresAt,
          sourcePlatform: candidate.platform,
          sourceRef,
        },
      });
    }
  });
}

async function runSyncForUser(
  userId: string,
  config: ReturnType<typeof resolveSyncConfig>,
) {
  const transactions = await prisma.iapTransaction.findMany({
    where: {
      userId,
      status: {
        in: [...RECONCILE_TRANSACTION_STATUSES],
      },
      OR: [
        {
          platform: Platform.APPLE,
          OR: [
            { originalTransactionId: { not: null } },
            { transactionId: { not: null } },
          ],
        },
        {
          platform: Platform.GOOGLE,
          purchaseToken: { not: null },
        },
      ],
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      id: true,
      platform: true,
      storeProductId: true,
      transactionId: true,
      originalTransactionId: true,
      purchaseToken: true,
      updatedAt: true,
    },
  });

  const candidates = toSyncCandidates(transactions);
  if (candidates.length === 0) {
    return {
      externalCalls: 0,
    };
  }

  const uniqueProductPairs = new Map<string, { platform: Platform; storeProductId: string }>();
  for (const candidate of candidates) {
    const key = `${candidate.platform}:${candidate.storeProductId}`;
    if (!uniqueProductPairs.has(key)) {
      uniqueProductPairs.set(key, {
        platform: candidate.platform,
        storeProductId: candidate.storeProductId,
      });
    }
  }

  const productFilters = Array.from(uniqueProductPairs.values()).map((pair) => ({
    platform: pair.platform,
    storeProductId: pair.storeProductId,
    active: true,
  }));

  const products = productFilters.length
    ? await prisma.iapProduct.findMany({
      where: {
        OR: productFilters,
      },
      select: {
        id: true,
        platform: true,
        storeProductId: true,
        productType: true,
        entitlements: {
          select: {
            entitlementId: true,
          },
        },
      },
    })
    : [];
  const productMap = buildProductMap(products);

  let externalCalls = 0;
  for (const candidate of candidates) {
    if (externalCalls >= config.maxCallsPerRequest) {
      break;
    }

    const product = productMap.get(`${candidate.platform}:${candidate.storeProductId}`);
    if (!product || product.entitlements.length === 0) {
      continue;
    }

    const verified = await fetchVerifyResult(candidate, product);
    await applyVerifiedPurchase(userId, candidate, product, verified);
    externalCalls += 1;
  }

  return {
    externalCalls,
  };
}

interface ReconcileOptions {
  requestedByQuery?: boolean;
}

export async function reconcileUserEntitlementsOnDemand(
  userId: string,
  options: ReconcileOptions = {},
): Promise<EntitlementsSyncResult> {
  const config = resolveSyncConfig();
  const eligibility = await evaluateSyncEligibility(userId, config);

  if (!eligibility.shouldAttempt) {
    return {
      state: "skipped",
      reason: eligibility.reason,
      externalCalls: 0,
      lastSyncedAt: toIso(eligibility.state?.lastSyncedAt),
    };
  }

  const lock = await tryAcquireSyncLock(userId, config);
  if (!lock.acquired) {
    return {
      state: "skipped",
      reason: "locked",
      externalCalls: 0,
      lastSyncedAt: toIso(lock.state?.lastSyncedAt),
    };
  }

  try {
    const syncResult = await runSyncForUser(userId, config);
    const state = await releaseSyncLockSuccess(userId, config);
    return {
      state: "performed",
      reason: "ok",
      externalCalls: syncResult.externalCalls,
      lastSyncedAt: toIso(state.lastSyncedAt),
    };
  } catch (error) {
    const errorReason = summarizeSyncError(error);
    const state = await releaseSyncLockFailure(userId, config, errorReason);

    logStructured("warn", "iap.entitlements.sync.failed", {
      userId,
      requestedByQuery: options.requestedByQuery ?? false,
      reason: errorReason,
      failCount: state.failCount,
    });

    return {
      state: "attempted",
      reason: "error",
      externalCalls: 0,
      lastSyncedAt: toIso(state.lastSyncedAt),
    };
  }
}
