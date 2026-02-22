import { prisma } from "@/lib/prisma";

interface EntitlementResult {
  active: boolean;
  expiresAt: Date | null;
  productId: string | null;
  source: string | null;
  lastSyncedAt: Date | null;
  overrideActive: boolean | null;
  overrideExpiresAt: Date | null;
  overrideNote: string | null;
}

function resolveEntitlementId() {
  const value = process.env.REVENUECAT_ENTITLEMENT_ID?.trim();
  if (value) return value;
  return "premium";
}

function isEntitlementActive(active: boolean, expiresAt: Date | null) {
  if (!active) return false;
  if (!expiresAt) return true;
  return expiresAt.getTime() > Date.now();
}

function toEffectiveEntitlement(
  row: {
    active: boolean;
    expiresAt: Date | null;
    productId: string | null;
    source: string | null;
    lastSyncedAt: Date | null;
    overrideActive: boolean | null;
    overrideExpiresAt: Date | null;
    overrideNote: string | null;
  } | null,
): EntitlementResult {
  if (!row) {
    return {
      active: false,
      expiresAt: null,
      productId: null,
      source: null,
      lastSyncedAt: null,
      overrideActive: null,
      overrideExpiresAt: null,
      overrideNote: null,
    };
  }

  if (row.overrideActive !== null) {
    return {
      active: row.overrideActive,
      expiresAt: row.overrideExpiresAt,
      productId: row.productId,
      source: "admin_override",
      lastSyncedAt: row.lastSyncedAt,
      overrideActive: row.overrideActive,
      overrideExpiresAt: row.overrideExpiresAt,
      overrideNote: row.overrideNote,
    };
  }

  return {
    active: isEntitlementActive(row.active, row.expiresAt),
    expiresAt: row.expiresAt,
    productId: row.productId,
    source: row.source,
    lastSyncedAt: row.lastSyncedAt,
    overrideActive: row.overrideActive,
    overrideExpiresAt: row.overrideExpiresAt,
    overrideNote: row.overrideNote,
  };
}

function toEntitlementResult(
  row: {
    active: boolean;
    expiresAt: Date | null;
    productId: string | null;
    source: string | null;
    lastSyncedAt: Date | null;
    overrideActive: boolean | null;
    overrideExpiresAt: Date | null;
    overrideNote: string | null;
  } | null,
): EntitlementResult {
  return toEffectiveEntitlement(row);
}

export async function getEntitlementForUser(userId: string): Promise<EntitlementResult> {
  const entitlementId = resolveEntitlementId();

  const direct = await prisma.subscriptionEntitlement.findUnique({
    where: {
      appUserId_entitlementId: {
        appUserId: userId,
        entitlementId,
      },
    },
    select: {
      active: true,
      expiresAt: true,
      productId: true,
      source: true,
      lastSyncedAt: true,
      overrideActive: true,
      overrideExpiresAt: true,
      overrideNote: true,
    },
  });

  if (direct) {
    return toEntitlementResult(direct);
  }

  const alias = await prisma.appUserAlias.findUnique({
    where: { alias: userId },
    select: {
      appUserId: true,
    },
  });

  if (!alias || alias.appUserId === userId) {
    return toEntitlementResult(null);
  }

  const byAlias = await prisma.subscriptionEntitlement.findUnique({
    where: {
      appUserId_entitlementId: {
        appUserId: alias.appUserId,
        entitlementId,
      },
    },
    select: {
      active: true,
      expiresAt: true,
      productId: true,
      source: true,
      lastSyncedAt: true,
      overrideActive: true,
      overrideExpiresAt: true,
      overrideNote: true,
    },
  });

  return toEntitlementResult(byAlias);
}

export function getTrackedEntitlementId() {
  return resolveEntitlementId();
}
