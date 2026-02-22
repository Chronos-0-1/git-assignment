import { createHash } from "node:crypto";
import type {
  JWSRenewalInfoDecodedPayload,
  JWSTransactionDecodedPayload,
  ResponseBodyV2DecodedPayload,
  SignedDataVerifier,
} from "@apple/app-store-server-library";
import {
  EntitlementStatus,
  Platform,
  type Prisma,
  type PrismaClient,
} from "@prisma/client";
import {
  appleWebhookPayloadSummarySchema,
  type AppleWebhookPayloadSummaryDTO,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import {
  createReceivedEventIfNotExists,
  markFailed,
  markProcessed,
  markProcessing,
} from "@/repositories/webhookEvents";

type DbClient = PrismaClient | Prisma.TransactionClient;

interface HandleAppleNotificationInput {
  signedPayload: string;
  decodedNotification: ResponseBodyV2DecodedPayload;
  verifier: SignedDataVerifier;
}

interface HandleAppleNotificationResult {
  idempotent: boolean;
  eventId: string;
}

interface AppleDecodedSignedData {
  transactionInfo: JWSTransactionDecodedPayload | null;
  renewalInfo: JWSRenewalInfoDecodedPayload | null;
}

interface ResolvedAppleTransactionIdentifiers {
  transactionId: string | null;
  originalTransactionId: string | null;
}

interface ResolvedAppleTransactionDates {
  purchaseDate: Date | null;
  expiresAt: Date | null;
  revocationDate: Date | null;
}

function safeWebhookErrorReason(error: unknown) {
  if (error instanceof ApiError) {
    return `apple_webhook_${error.code.toLowerCase()}`;
  }
  return "apple_webhook_processing_failed";
}

function toDateFromEpochMs(value: number | undefined | null) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function resolveNotificationEventId(
  decodedNotification: ResponseBodyV2DecodedPayload,
  signedPayload: string,
) {
  const eventId = decodedNotification.notificationUUID?.trim();
  if (eventId) {
    return eventId;
  }

  const payloadHash = createHash("sha256").update(signedPayload).digest("hex");
  return `apple-${payloadHash}`;
}

function toIsoString(value: number | undefined) {
  const date = toDateFromEpochMs(value);
  return date ? date.toISOString() : null;
}

function resolveStoreProductId(data: AppleDecodedSignedData) {
  return (
    data.transactionInfo?.productId ??
    data.renewalInfo?.autoRenewProductId ??
    data.renewalInfo?.productId ??
    null
  );
}

function resolveIdentifiers(data: AppleDecodedSignedData): ResolvedAppleTransactionIdentifiers {
  return {
    transactionId: data.transactionInfo?.transactionId ?? null,
    originalTransactionId:
      data.transactionInfo?.originalTransactionId ??
      data.renewalInfo?.originalTransactionId ??
      null,
  };
}

function resolveDates(data: AppleDecodedSignedData): ResolvedAppleTransactionDates {
  const transaction = data.transactionInfo;
  const renewal = data.renewalInfo;

  const purchaseDate =
    toDateFromEpochMs(transaction?.purchaseDate) ??
    toDateFromEpochMs(transaction?.originalPurchaseDate) ??
    null;

  const expiresAt =
    toDateFromEpochMs(transaction?.expiresDate) ??
    toDateFromEpochMs(renewal?.renewalDate) ??
    toDateFromEpochMs(renewal?.gracePeriodExpiresDate) ??
    null;

  const revocationDate = toDateFromEpochMs(transaction?.revocationDate);

  return {
    purchaseDate,
    expiresAt,
    revocationDate,
  };
}

function buildPayloadSummary(
  decodedNotification: ResponseBodyV2DecodedPayload,
  decodedSignedData: AppleDecodedSignedData,
) {
  const identifiers = resolveIdentifiers(decodedSignedData);

  return appleWebhookPayloadSummarySchema.parse({
    notificationUUID: decodedNotification.notificationUUID ?? "unknown",
    notificationType: decodedNotification.notificationType ?? null,
    subtype: decodedNotification.subtype ?? null,
    signedDate: toIsoString(decodedNotification.signedDate),
    bundleId:
      decodedSignedData.transactionInfo?.bundleId ??
      decodedNotification.data?.bundleId ??
      null,
    environment:
      decodedSignedData.transactionInfo?.environment ??
      decodedNotification.data?.environment ??
      null,
    productId: resolveStoreProductId(decodedSignedData),
    transactionId: identifiers.transactionId,
    originalTransactionId: identifiers.originalTransactionId,
    platform: "APPLE",
  });
}

async function decodeNotificationSignedData(
  verifier: SignedDataVerifier,
  decodedNotification: ResponseBodyV2DecodedPayload,
): Promise<AppleDecodedSignedData> {
  const signedTransactionInfo = decodedNotification.data?.signedTransactionInfo;
  const signedRenewalInfo = decodedNotification.data?.signedRenewalInfo;

  let transactionInfo: JWSTransactionDecodedPayload | null = null;
  if (signedTransactionInfo) {
    try {
      transactionInfo = await verifier.verifyAndDecodeTransaction(signedTransactionInfo);
    } catch {
      throw new ApiError(
        API_ERROR_CODE.UNAUTHORIZED,
        "Invalid Apple transaction signature.",
      );
    }
  }

  let renewalInfo: JWSRenewalInfoDecodedPayload | null = null;
  if (signedRenewalInfo) {
    try {
      renewalInfo = await verifier.verifyAndDecodeRenewalInfo(signedRenewalInfo);
    } catch {
      throw new ApiError(
        API_ERROR_CODE.UNAUTHORIZED,
        "Invalid Apple renewal signature.",
      );
    }
  }

  return {
    transactionInfo,
    renewalInfo,
  };
}

function determineEntitlementStatus(
  revocationDate: Date | null,
  expiresAt: Date | null,
) {
  if (revocationDate) {
    return EntitlementStatus.REVOKED;
  }

  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return EntitlementStatus.EXPIRED;
  }

  return EntitlementStatus.ACTIVE;
}

function buildIdentifierSearchConditions(identifiers: ResolvedAppleTransactionIdentifiers) {
  const conditions: Prisma.IapTransactionWhereInput[] = [];

  if (identifiers.transactionId) {
    conditions.push({ transactionId: identifiers.transactionId });
  }
  if (identifiers.originalTransactionId) {
    conditions.push({ originalTransactionId: identifiers.originalTransactionId });
  }

  return conditions;
}

async function resolveMappedUserId(
  db: DbClient,
  identifiers: ResolvedAppleTransactionIdentifiers,
) {
  const conditions = buildIdentifierSearchConditions(identifiers);
  if (conditions.length === 0) {
    return null;
  }

  const matched = await db.iapTransaction.findFirst({
    where: {
      platform: Platform.APPLE,
      userId: {
        not: null,
      },
      OR: conditions,
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      userId: true,
    },
  });

  return matched?.userId ?? null;
}

async function upsertAppleTransactionFromWebhook(
  db: DbClient,
  input: {
    summary: AppleWebhookPayloadSummaryDTO;
    mappedUserId: string | null;
    status: string;
    dates: ResolvedAppleTransactionDates;
    identifiers: ResolvedAppleTransactionIdentifiers;
  },
) {
  const purchaseDate = input.dates.purchaseDate;
  const expiresAt = input.dates.expiresAt;

  if (input.identifiers.transactionId) {
    return db.iapTransaction.upsert({
      where: {
        platform_transactionId: {
          platform: Platform.APPLE,
          transactionId: input.identifiers.transactionId,
        },
      },
      update: {
        userId: input.mappedUserId ?? undefined,
        storeProductId: input.summary.productId ?? "",
        originalTransactionId: input.identifiers.originalTransactionId,
        status: input.status,
        error: null,
        purchaseDate,
        expiresAt,
      },
      create: {
        platform: Platform.APPLE,
        storeProductId: input.summary.productId ?? "",
        userId: input.mappedUserId,
        transactionId: input.identifiers.transactionId,
        originalTransactionId: input.identifiers.originalTransactionId,
        status: input.status,
        error: null,
        purchaseDate,
        expiresAt,
      },
      select: {
        id: true,
      },
    });
  }

  if (!input.identifiers.originalTransactionId) {
    return null;
  }

  const existing = await db.iapTransaction.findFirst({
    where: {
      platform: Platform.APPLE,
      originalTransactionId: input.identifiers.originalTransactionId,
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      id: true,
      userId: true,
    },
  });

  if (existing) {
    return db.iapTransaction.update({
      where: {
        id: existing.id,
      },
      data: {
        userId: existing.userId ?? input.mappedUserId ?? undefined,
        storeProductId: input.summary.productId ?? "",
        status: input.status,
        error: null,
        purchaseDate,
        expiresAt,
      },
      select: {
        id: true,
      },
    });
  }

  return db.iapTransaction.create({
    data: {
      platform: Platform.APPLE,
      storeProductId: input.summary.productId ?? "",
      userId: input.mappedUserId,
      transactionId: null,
      originalTransactionId: input.identifiers.originalTransactionId,
      status: input.status,
      error: null,
      purchaseDate,
      expiresAt,
    },
    select: {
      id: true,
    },
  });
}

async function applyAppleEntitlementsFromWebhook(
  db: DbClient,
  input: {
    mappedUserId: string;
    summary: AppleWebhookPayloadSummaryDTO;
    dates: ResolvedAppleTransactionDates;
    identifiers: ResolvedAppleTransactionIdentifiers;
  },
) {
  const productId = input.summary.productId;
  if (!productId) {
    return {
      note: "missing_product_id",
    };
  }

  const product = await db.iapProduct.findFirst({
    where: {
      platform: Platform.APPLE,
      storeProductId: productId,
      active: true,
    },
    select: {
      id: true,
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

  const entitlementStatus = determineEntitlementStatus(
    input.dates.revocationDate,
    input.dates.expiresAt,
  );
  const startedAt = input.dates.purchaseDate ?? new Date();
  const sourceRef =
    input.identifiers.transactionId ?? input.identifiers.originalTransactionId ?? null;

  for (const mapping of product.entitlements) {
    await db.userEntitlement.upsert({
      where: {
        userId_entitlementId: {
          userId: input.mappedUserId,
          entitlementId: mapping.entitlementId,
        },
      },
      update: {
        status: entitlementStatus,
        startedAt,
        expiresAt: input.dates.expiresAt,
        sourcePlatform: Platform.APPLE,
        sourceRef,
      },
      create: {
        userId: input.mappedUserId,
        entitlementId: mapping.entitlementId,
        status: entitlementStatus,
        startedAt,
        expiresAt: input.dates.expiresAt,
        sourcePlatform: Platform.APPLE,
        sourceRef,
      },
    });
  }

  return {
    note: null,
  };
}

function normalizeNotificationType(notificationType: string | undefined) {
  return (notificationType ?? "").trim().toUpperCase();
}

export async function handleAppleNotification(
  input: HandleAppleNotificationInput,
): Promise<HandleAppleNotificationResult> {
  const decodedSignedData = await decodeNotificationSignedData(
    input.verifier,
    input.decodedNotification,
  );
  const eventId = resolveNotificationEventId(
    input.decodedNotification,
    input.signedPayload,
  );
  const summary = buildPayloadSummary(input.decodedNotification, decodedSignedData);
  const summaryPayload = JSON.parse(JSON.stringify(summary)) as Prisma.InputJsonValue;
  const identifiers = resolveIdentifiers(decodedSignedData);
  const dates = resolveDates(decodedSignedData);
  const notificationType = normalizeNotificationType(
    input.decodedNotification.notificationType?.toString(),
  );

  const result = await prisma.$transaction(async (tx) => {
    const created = await createReceivedEventIfNotExists(
      {
        provider: "APPLE",
        eventId,
        payloadSummary: summaryPayload,
      },
      tx,
    );

    if (created.idempotent) {
      return {
        idempotent: true,
        eventId,
        processed: true,
      };
    }

    await markProcessing(created.event.id, tx);

    try {
      if (notificationType === "TEST") {
        await markProcessed(
          created.event.id,
          {
            note: "apple_test_notification",
          },
          tx,
        );
        return {
          idempotent: false,
          eventId,
          processed: true,
        };
      }

      const mappedUserId = await resolveMappedUserId(tx, identifiers);

      await upsertAppleTransactionFromWebhook(tx, {
        summary,
        mappedUserId,
        status: "WEBHOOK_VERIFIED",
        dates,
        identifiers,
      });

      if (!mappedUserId) {
        await markProcessed(
          created.event.id,
          {
            note: "orphan_user_unmapped",
          },
          tx,
        );
        return {
          idempotent: false,
          eventId,
          processed: true,
        };
      }

      const entitlementResult = await applyAppleEntitlementsFromWebhook(tx, {
        mappedUserId,
        summary,
        dates,
        identifiers,
      });

      await markProcessed(
        created.event.id,
        {
          note: entitlementResult.note,
        },
        tx,
      );

      return {
        idempotent: false,
        eventId,
        processed: true,
      };
    } catch (error) {
      await markFailed(created.event.id, safeWebhookErrorReason(error), tx);
      return {
        idempotent: false,
        eventId,
        processed: false,
      };
    }
  });

  if (!result.processed) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "Failed to process Apple server notification.",
    );
  }

  return {
    idempotent: result.idempotent,
    eventId: result.eventId,
  };
}
