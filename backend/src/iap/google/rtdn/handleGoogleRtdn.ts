import { createHash } from "node:crypto";
import {
  EntitlementStatus,
  Platform,
  Prisma,
  type PrismaClient,
} from "@prisma/client";
import {
  googleRtdnPayloadSummarySchema,
  type GoogleRtdnDecodedPayloadDTO,
  type GoogleRtdnPayloadSummaryDTO,
} from "@/contracts";
import { verifyGooglePurchase } from "@/iap/google/verify";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import {
  createReceivedEventIfNotExists,
  markFailed,
  markProcessed,
  markProcessing,
} from "@/repositories/webhookEvents";

type DbClient = PrismaClient | Prisma.TransactionClient;

interface HandleGoogleRtdnInput {
  eventId: string;
  payload: GoogleRtdnDecodedPayloadDTO;
}

interface HandleGoogleRtdnResult {
  idempotent: boolean;
  eventId: string;
}

const WEBHOOK_TRANSACTION_STATUS = {
  VERIFIED: "WEBHOOK_VERIFIED",
  VOIDED: "WEBHOOK_VOIDED",
} as const;

function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
}

function isDevExternalSyncDisabled() {
  return process.env.GOOGLE_RTDN_DEV_NO_EXTERNAL_CALLS === "1" && !isProductionRuntime();
}

function safeWebhookErrorReason(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === API_ERROR_CODE.BAD_REQUEST) {
      return "google_rtdn_bad_request";
    }
    if (error.code === API_ERROR_CODE.UNAUTHORIZED) {
      return "google_rtdn_unauthorized";
    }
    if (error.code === API_ERROR_CODE.FORBIDDEN) {
      return "google_rtdn_forbidden";
    }
    if (error.code === API_ERROR_CODE.INTERNAL) {
      return "google_rtdn_internal";
    }
  }

  return "google_rtdn_processing_failed";
}

function hashPurchaseToken(token: string | undefined) {
  if (!token) return null;
  return createHash("sha256").update(token).digest("hex");
}

function toNullableString(value: string | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function buildPayloadSummary(payload: GoogleRtdnDecodedPayloadDTO): GoogleRtdnPayloadSummaryDTO {
  const subscriptionNotification = payload.subscriptionNotification;
  const voidedNotification = payload.voidedPurchaseNotification;
  const purchaseToken =
    subscriptionNotification?.purchaseToken ?? voidedNotification?.purchaseToken;

  return googleRtdnPayloadSummarySchema.parse({
    packageName: toNullableString(payload.packageName),
    eventTimeMillis: toNullableString(payload.eventTimeMillis),
    hasTestNotification: Boolean(payload.testNotification),
    subscriptionNotificationType: subscriptionNotification?.notificationType ?? null,
    subscriptionId: toNullableString(subscriptionNotification?.subscriptionId),
    voidedReason: voidedNotification?.voidedReason ?? null,
    voidedSource: voidedNotification?.voidedSource ?? null,
    purchaseTokenHash: hashPurchaseToken(purchaseToken),
  });
}

function toJsonPayload(summary: GoogleRtdnPayloadSummaryDTO) {
  return JSON.parse(JSON.stringify(summary)) as Prisma.InputJsonValue;
}

function resolveGooglePackageName(packageNameFromPayload: string | undefined) {
  const payloadPackage = packageNameFromPayload?.trim();
  if (payloadPackage) {
    return payloadPackage;
  }

  const configured = process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim();
  if (!configured) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "GOOGLE_PLAY_PACKAGE_NAME is not configured.",
    );
  }

  return configured;
}

function parseMillisDate(value: string | undefined) {
  if (!value) return null;
  const millis = Number(value);
  if (!Number.isFinite(millis)) {
    return null;
  }

  const parsed = new Date(millis);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function determineEntitlementStatus(expiresAt: Date | null, isActive: boolean) {
  if (!isActive) {
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      return EntitlementStatus.EXPIRED;
    }
    return EntitlementStatus.EXPIRED;
  }

  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return EntitlementStatus.EXPIRED;
  }

  return EntitlementStatus.ACTIVE;
}

async function resolveMappedUserIdByPurchaseToken(db: DbClient, purchaseToken: string) {
  const matched = await db.iapTransaction.findFirst({
    where: {
      platform: Platform.GOOGLE,
      purchaseToken,
      userId: {
        not: null,
      },
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      userId: true,
    },
  });

  return matched?.userId ?? null;
}

async function upsertGoogleTransaction(
  db: DbClient,
  input: {
    purchaseToken: string;
    storeProductId: string;
    userId: string | null;
    transactionId: string | null;
    purchaseDate: Date | null;
    expiresAt: Date | null;
    status: string;
    error: string | null;
  },
) {
  return db.iapTransaction.upsert({
    where: {
      platform_purchaseToken: {
        platform: Platform.GOOGLE,
        purchaseToken: input.purchaseToken,
      },
    },
    update: {
      userId: input.userId ?? undefined,
      storeProductId: input.storeProductId,
      transactionId: input.transactionId ?? undefined,
      status: input.status,
      error: input.error,
      purchaseDate: input.purchaseDate,
      expiresAt: input.expiresAt,
    },
    create: {
      platform: Platform.GOOGLE,
      purchaseToken: input.purchaseToken,
      storeProductId: input.storeProductId,
      userId: input.userId,
      transactionId: input.transactionId,
      status: input.status,
      error: input.error,
      purchaseDate: input.purchaseDate,
      expiresAt: input.expiresAt,
    },
    select: {
      id: true,
      userId: true,
    },
  });
}

async function applyEntitlementsFromGoogleSubscription(
  db: DbClient,
  input: {
    userId: string;
    storeProductId: string;
    purchaseToken: string;
    purchaseDate: Date | null;
    expiresAt: Date | null;
    isActive: boolean;
  },
) {
  const product = await db.iapProduct.findFirst({
    where: {
      platform: Platform.GOOGLE,
      storeProductId: input.storeProductId,
      active: true,
    },
    select: {
      entitlements: {
        select: {
          entitlementId: true,
        },
      },
    },
  });

  if (!product) {
    return {
      note: "unknown_product_id",
    };
  }

  if (product.entitlements.length === 0) {
    return {
      note: "product_without_entitlements",
    };
  }

  const status = determineEntitlementStatus(input.expiresAt, input.isActive);
  const startedAt = input.purchaseDate ?? new Date();
  const sourceRef = `sha256:${hashPurchaseToken(input.purchaseToken)}`;

  for (const mapping of product.entitlements) {
    await db.userEntitlement.upsert({
      where: {
        userId_entitlementId: {
          userId: input.userId,
          entitlementId: mapping.entitlementId,
        },
      },
      update: {
        status,
        startedAt,
        expiresAt: input.expiresAt,
        sourcePlatform: Platform.GOOGLE,
        sourceRef,
      },
      create: {
        userId: input.userId,
        entitlementId: mapping.entitlementId,
        status,
        startedAt,
        expiresAt: input.expiresAt,
        sourcePlatform: Platform.GOOGLE,
        sourceRef,
      },
    });
  }

  return {
    note: null,
  };
}

async function applyVoidedEntitlements(
  db: DbClient,
  input: {
    purchaseToken: string;
    storeProductId: string | null;
    userId: string | null;
  },
) {
  if (!input.userId) {
    return { note: "voided_orphan_transaction" };
  }

  const storeProductId = input.storeProductId;
  if (!storeProductId) {
    return { note: "voided_missing_product_id" };
  }

  const product = await db.iapProduct.findFirst({
    where: {
      platform: Platform.GOOGLE,
      storeProductId,
      active: true,
    },
    select: {
      entitlements: {
        select: {
          entitlementId: true,
        },
      },
    },
  });

  if (!product || product.entitlements.length === 0) {
    return { note: "voided_unknown_product_id" };
  }

  const now = new Date();
  const sourceRef = `sha256:${hashPurchaseToken(input.purchaseToken)}`;

  for (const mapping of product.entitlements) {
    await db.userEntitlement.upsert({
      where: {
        userId_entitlementId: {
          userId: input.userId,
          entitlementId: mapping.entitlementId,
        },
      },
      update: {
        status: EntitlementStatus.REVOKED,
        expiresAt: now,
        sourcePlatform: Platform.GOOGLE,
        sourceRef,
      },
      create: {
        userId: input.userId,
        entitlementId: mapping.entitlementId,
        status: EntitlementStatus.REVOKED,
        startedAt: now,
        expiresAt: now,
        sourcePlatform: Platform.GOOGLE,
        sourceRef,
      },
    });
  }

  return { note: null };
}

async function processSubscriptionNotification(
  db: DbClient,
  payload: GoogleRtdnDecodedPayloadDTO,
) {
  const subscription = payload.subscriptionNotification;
  if (!subscription) {
    return { note: "missing_subscription_notification" };
  }

  const packageName = resolveGooglePackageName(payload.packageName);
  const purchaseToken = subscription.purchaseToken;
  const storeProductId = subscription.subscriptionId;
  const mappedUserId = await resolveMappedUserIdByPurchaseToken(db, purchaseToken);

  if (isDevExternalSyncDisabled()) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await upsertGoogleTransaction(db, {
      purchaseToken,
      storeProductId,
      userId: mappedUserId,
      transactionId: null,
      purchaseDate: now,
      expiresAt,
      status: WEBHOOK_TRANSACTION_STATUS.VERIFIED,
      error: null,
    });

    if (!mappedUserId) {
      return { note: "orphan_user_unmapped" };
    }

    const entitlement = await applyEntitlementsFromGoogleSubscription(db, {
      userId: mappedUserId,
      storeProductId,
      purchaseToken,
      purchaseDate: now,
      expiresAt,
      isActive: true,
    });

    return {
      note: entitlement.note ?? "dev_external_sync_skipped",
    };
  }

  const verifyResult = await verifyGooglePurchase({
    purchaseToken,
    storeProductId,
    packageName,
    productType: "SUBSCRIPTION",
  });

  await upsertGoogleTransaction(db, {
    purchaseToken,
    storeProductId,
    userId: mappedUserId,
    transactionId: verifyResult.transactionId ?? null,
    purchaseDate: verifyResult.purchaseDate ?? null,
    expiresAt: verifyResult.expiresAt ?? null,
    status: WEBHOOK_TRANSACTION_STATUS.VERIFIED,
    error: null,
  });

  if (!mappedUserId) {
    return { note: "orphan_user_unmapped" };
  }

  const entitlement = await applyEntitlementsFromGoogleSubscription(db, {
    userId: mappedUserId,
    storeProductId,
    purchaseToken,
    purchaseDate: verifyResult.purchaseDate ?? null,
    expiresAt: verifyResult.expiresAt ?? null,
    isActive: verifyResult.isActive,
  });

  return {
    note: entitlement.note,
  };
}

async function processVoidedPurchaseNotification(
  db: DbClient,
  payload: GoogleRtdnDecodedPayloadDTO,
) {
  const voided = payload.voidedPurchaseNotification;
  if (!voided) {
    return { note: "missing_voided_notification" };
  }

  const purchaseToken = voided.purchaseToken;
  const storeProductId = voided.subscriptionId ?? null;

  const matchedTransaction = await upsertGoogleTransaction(db, {
    purchaseToken,
    storeProductId: storeProductId ?? "unknown",
    userId: await resolveMappedUserIdByPurchaseToken(db, purchaseToken),
    transactionId: voided.orderId ?? null,
    purchaseDate: parseMillisDate(voided.purchaseTimeMillis),
    expiresAt: parseMillisDate(voided.voidedTimeMillis),
    status: WEBHOOK_TRANSACTION_STATUS.VOIDED,
    error: null,
  });

  const entitlement = await applyVoidedEntitlements(db, {
    purchaseToken,
    storeProductId,
    userId: matchedTransaction.userId ?? null,
  });

  return {
    note: entitlement.note ?? "voided_processed",
  };
}

function isRetryableError(error: unknown) {
  if (error instanceof ApiError) {
    if (
      error.code === API_ERROR_CODE.BAD_REQUEST ||
      error.code === API_ERROR_CODE.UNAUTHORIZED ||
      error.code === API_ERROR_CODE.FORBIDDEN
    ) {
      return false;
    }
  }

  return true;
}

export async function handleGoogleRtdn(
  input: HandleGoogleRtdnInput,
): Promise<HandleGoogleRtdnResult> {
  const payloadSummary = buildPayloadSummary(input.payload);

  const created = await prisma.$transaction(async (tx) => {
    return createReceivedEventIfNotExists(
      {
        provider: "GOOGLE",
        eventId: input.eventId,
        payloadSummary: toJsonPayload(payloadSummary),
      },
      tx,
      { allowRetryOnFailed: true },
    );
  });

  if (created.idempotent) {
    return {
      idempotent: true,
      eventId: input.eventId,
    };
  }

  await markProcessing(created.event.id);

  try {
    if (input.payload.testNotification) {
      await markProcessed(created.event.id, {
        note: "google_test_notification",
      });
      return { idempotent: false, eventId: input.eventId };
    }

    let note: string | null = null;
    if (input.payload.subscriptionNotification) {
      const result = await prisma.$transaction((tx) =>
        processSubscriptionNotification(tx, input.payload),
      );
      note = result.note ?? null;
    } else if (input.payload.voidedPurchaseNotification) {
      const result = await prisma.$transaction((tx) =>
        processVoidedPurchaseNotification(tx, input.payload),
      );
      note = result.note ?? null;
    } else {
      note = "unsupported_notification_type";
    }

    await markProcessed(created.event.id, { note });

    return {
      idempotent: false,
      eventId: input.eventId,
    };
  } catch (error) {
    await markFailed(created.event.id, safeWebhookErrorReason(error));
    if (isRetryableError(error)) {
      throw new ApiError(
        API_ERROR_CODE.INTERNAL,
        "Failed to process Google RTDN event.",
      );
    }
    throw error;
  }
}
