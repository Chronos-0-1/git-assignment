import { parseUserIdFromRevenueCatAppUserId } from "@/lib/revenuecat/appUserId";
import { prisma } from "@/lib/prisma";
import { getTrackedEntitlementId } from "@/services/entitlements";
import { syncRevenueCatSubscriberEntitlement } from "@/services/revenuecatSubscriptionSync";

const MAX_EVENT_TYPE_LENGTH = 80;
const MAX_PROVIDER_EVENT_ID_LENGTH = 200;
const MAX_NOTE_LENGTH = 200;

const REVENUECAT_PROVIDER = "revenuecat";

type EntitlementSnapshot = {
  active: boolean;
  expiresAt: Date | null;
  productId: string | null;
  source: string | null;
};

export type EntitlementSyncSource = "webhook" | "refresh" | "reconcile" | "admin_refresh";

export interface SyncEntitlementFromRevenueCatInput {
  userId?: string | null;
  rcAppUserId: string;
  source: EntitlementSyncSource;
  providerEventId?: string | null;
  eventType?: string | null;
  note?: string | null;
}

export interface SyncEntitlementFromRevenueCatResult {
  userId: string | null;
  rcAppUserId: string;
  entitlementId: string;
  isActive: boolean;
  expiresAt: Date | null;
  productId: string | null;
  changed: boolean;
}

function normalizeOptionalString(value: string | null | undefined, maxLength: number) {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized) return null;
  return normalized.slice(0, maxLength);
}

function compareDate(left: Date | null, right: Date | null) {
  const leftValue = left ? left.getTime() : null;
  const rightValue = right ? right.getTime() : null;
  return leftValue === rightValue;
}

function isSnapshotChanged(before: EntitlementSnapshot | null, after: EntitlementSnapshot | null) {
  if (!before && !after) return false;
  if (!before || !after) return true;

  return (
    before.active !== after.active ||
    !compareDate(before.expiresAt, after.expiresAt) ||
    before.productId !== after.productId ||
    before.source !== after.source
  );
}

async function loadEntitlementSnapshot(appUserId: string, entitlementId: string) {
  return prisma.subscriptionEntitlement.findUnique({
    where: {
      appUserId_entitlementId: {
        appUserId,
        entitlementId,
      },
    },
    select: {
      active: true,
      expiresAt: true,
      productId: true,
      source: true,
    },
  });
}

async function resolveUserIdHint(input: {
  userId?: string | null;
  rcAppUserId: string;
}) {
  const directUserId = normalizeOptionalString(input.userId, 200);
  if (directUserId) return directUserId;

  const billingCustomer = await prisma.billingCustomer.findUnique({
    where: {
      rcAppUserId: input.rcAppUserId,
    },
    select: {
      userId: true,
    },
  });

  if (billingCustomer?.userId) {
    return billingCustomer.userId;
  }

  const parsedUserId = parseUserIdFromRevenueCatAppUserId(input.rcAppUserId);
  if (parsedUserId) {
    return parsedUserId;
  }

  const alias = await prisma.appUserAlias.findFirst({
    where: {
      appUserId: input.rcAppUserId,
    },
    orderBy: {
      updatedAt: "desc",
    },
    select: {
      alias: true,
    },
  });

  return alias?.alias ?? null;
}

async function recordBillingEvent(input: {
  userId: string | null;
  rcAppUserId: string;
  entitlementId: string;
  source: EntitlementSyncSource;
  providerEventId?: string | null;
  eventType?: string | null;
  note?: string | null;
  before: EntitlementSnapshot | null;
  after: EntitlementSnapshot | null;
}) {
  const providerEventId = normalizeOptionalString(
    input.providerEventId,
    MAX_PROVIDER_EVENT_ID_LENGTH,
  );

  if (providerEventId && input.source === "webhook") {
    const existing = await prisma.billingEvent.findFirst({
      where: {
        provider: REVENUECAT_PROVIDER,
        source: input.source,
        providerEventId,
      },
      select: {
        id: true,
      },
    });

    if (existing) return;
  }

  await prisma.billingEvent.create({
    data: {
      provider: REVENUECAT_PROVIDER,
      source: input.source,
      eventType: normalizeOptionalString(input.eventType, MAX_EVENT_TYPE_LENGTH),
      providerEventId,
      rcAppUserId: normalizeOptionalString(input.rcAppUserId, 200),
      userId: input.userId,
      wasActive: input.before?.active ?? null,
      isActive: input.after?.active ?? null,
      expiresAt: input.after?.expiresAt ?? null,
      productId: input.after?.productId ?? null,
      entitlementId: input.entitlementId,
      note:
        normalizeOptionalString(input.note, MAX_NOTE_LENGTH) ??
        "converged_via_rc_rest",
    },
    select: {
      id: true,
    },
  });
}

export async function syncEntitlementFromRevenueCat(
  input: SyncEntitlementFromRevenueCatInput,
): Promise<SyncEntitlementFromRevenueCatResult> {
  const rcAppUserId = normalizeOptionalString(input.rcAppUserId, 200);
  if (!rcAppUserId) {
    throw new Error("rcAppUserId is required.");
  }

  const entitlementId = getTrackedEntitlementId();
  const before = await loadEntitlementSnapshot(rcAppUserId, entitlementId);
  const userIdHint = await resolveUserIdHint({
    userId: input.userId,
    rcAppUserId,
  });

  const synced = await syncRevenueCatSubscriberEntitlement({
    appUserId: rcAppUserId,
    userIdHint,
    entitlementId,
    source: input.source,
    lastEventId: input.providerEventId,
    lastEventType: input.eventType,
  });

  const userId = synced.userMapped ? synced.userId : null;

  if (userId) {
    await prisma.billingCustomer.upsert({
      where: {
        userId,
      },
      create: {
        userId,
        rcAppUserId,
      },
      update: {
        rcAppUserId,
      },
      select: {
        id: true,
      },
    });
  }

  const after = await loadEntitlementSnapshot(rcAppUserId, entitlementId);
  const changed = isSnapshotChanged(before, after);

  const shouldRecordEvent = changed || input.source !== "reconcile";
  if (shouldRecordEvent) {
    await recordBillingEvent({
      userId,
      rcAppUserId,
      entitlementId,
      source: input.source,
      providerEventId: input.providerEventId,
      eventType: input.eventType,
      note: input.note,
      before,
      after,
    });
  }

  return {
    userId,
    rcAppUserId,
    entitlementId,
    isActive: after?.active ?? false,
    expiresAt: after?.expiresAt ?? null,
    productId: after?.productId ?? null,
    changed,
  };
}
