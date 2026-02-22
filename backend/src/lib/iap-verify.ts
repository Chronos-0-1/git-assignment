import {
  EntitlementStatus,
  Platform,
  Prisma,
  type IapProductType,
} from "@prisma/client";
import type {
  EntitlementItemDTO,
  IapVerifyBodyDTO,
  IapVerifyResponseDTO,
} from "@/contracts";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import { verifyAppleTransaction } from "@/iap/apple/verify";
import { verifyGooglePurchase } from "@/iap/google/verify";
import type { VerifiedPurchase } from "@/iap/types";
import { listUserEntitlements } from "@/repositories/entitlements";

const IAP_TRANSACTION_STATUS = {
  PENDING: "PENDING",
  VERIFIED: "VERIFIED",
  FAILED: "FAILED",
} as const;

const iapProductSelect = {
  id: true,
  platform: true,
  storeProductId: true,
  productType: true,
  entitlements: {
    select: {
      entitlement: {
        select: {
          id: true,
          key: true,
        },
      },
    },
  },
} satisfies Prisma.IapProductSelect;

type IapProductRecord = Prisma.IapProductGetPayload<{
  select: typeof iapProductSelect;
}>;

const iapTransactionSelect = {
  id: true,
  platform: true,
  storeProductId: true,
  status: true,
  userId: true,
  transactionId: true,
  originalTransactionId: true,
  purchaseToken: true,
  purchaseDate: true,
  expiresAt: true,
} satisfies Prisma.IapTransactionSelect;

type IapTransactionRecord = Prisma.IapTransactionGetPayload<{
  select: typeof iapTransactionSelect;
}>;

type TransactionLookup = {
  where: Prisma.IapTransactionWhereUniqueInput;
  transactionId: string | null;
  purchaseToken: string | null;
};

function isUniqueConstraintError(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return false;
  }
  return error.code === "P2002";
}

function resolveFailureReason(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === API_ERROR_CODE.UNAUTHORIZED) return "verification_rejected";
    if (error.code === API_ERROR_CODE.BAD_REQUEST) return "verification_bad_request";
    if (error.code === API_ERROR_CODE.INTERNAL) return "verification_internal_error";
    return "verification_failed";
  }

  return "verification_failed";
}

function isDevBypassEnabled() {
  const enabled = process.env.IAP_DEV_BYPASS === "1";
  const isProduction =
    process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
  return enabled && !isProduction;
}

function resolveLookup(input: IapVerifyBodyDTO): TransactionLookup {
  if (input.platform === "APPLE") {
    return {
      where: {
        platform_transactionId: {
          platform: Platform.APPLE,
          transactionId: input.transactionId!,
        },
      },
      transactionId: input.transactionId ?? null,
      purchaseToken: null,
    };
  }

  return {
    where: {
      platform_purchaseToken: {
        platform: Platform.GOOGLE,
        purchaseToken: input.purchaseToken!,
      },
    },
    transactionId: null,
    purchaseToken: input.purchaseToken ?? null,
  };
}

function ensureOwnership(record: IapTransactionRecord, userId: string) {
  if (record.userId && record.userId !== userId) {
    throw new ApiError(
      API_ERROR_CODE.CONFLICT,
      "This purchase is already associated with a different account.",
    );
  }
}

function defaultBypassExpiry(productType: IapProductType, now: Date) {
  if (productType !== "SUBSCRIPTION") {
    return null;
  }

  return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
}

function toJsonPayload(
  payload: Record<string, unknown> | null | undefined,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (!payload) {
    return Prisma.JsonNull;
  }

  return JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue;
}

function entitlementStatusFromVerification(verified: VerifiedPurchase) {
  return verified.isActive ? EntitlementStatus.ACTIVE : EntitlementStatus.EXPIRED;
}

function resolveSourceRef(verified: VerifiedPurchase) {
  if (verified.platform === "APPLE") {
    return verified.originalTransactionId ?? verified.transactionId ?? null;
  }

  return verified.purchaseToken ?? verified.transactionId ?? null;
}

function mapTransactionResponse(
  transaction: IapTransactionRecord,
  isActive: boolean,
) {
  return {
    id: transaction.id,
    platform: transaction.platform,
    storeProductId: transaction.storeProductId,
    status: transaction.status,
    transactionId: transaction.transactionId ?? undefined,
    originalTransactionId: transaction.originalTransactionId ?? undefined,
    purchaseDate: transaction.purchaseDate
      ? transaction.purchaseDate.toISOString()
      : null,
    expiresAt: transaction.expiresAt ? transaction.expiresAt.toISOString() : null,
    isActive,
  };
}

function computeProductEntitlementActive(
  product: IapProductRecord,
  entitlements: EntitlementItemDTO[],
) {
  const relatedKeys = new Set(
    product.entitlements.map((mapping) => mapping.entitlement.key),
  );
  return entitlements.some(
    (entitlement) =>
      relatedKeys.has(entitlement.key) && entitlement.status === "ACTIVE",
  );
}

async function getActiveProductOrThrow(
  platform: Platform,
  storeProductId: string,
) {
  const product = await prisma.iapProduct.findFirst({
    where: {
      platform,
      storeProductId,
      active: true,
    },
    select: iapProductSelect,
  });

  if (!product) {
    throw new ApiError(API_ERROR_CODE.BAD_REQUEST, "Unknown or inactive IAP product.");
  }

  if (product.entitlements.length === 0) {
    throw new ApiError(
      API_ERROR_CODE.BAD_REQUEST,
      "IAP product has no mapped entitlements.",
    );
  }

  return product;
}

async function getOrCreatePendingTransaction(
  userId: string,
  input: IapVerifyBodyDTO,
  lookup: TransactionLookup,
): Promise<{ transaction: IapTransactionRecord; alreadyVerified: boolean }> {
  const existing = await prisma.iapTransaction.findUnique({
    where: lookup.where,
    select: iapTransactionSelect,
  });

  if (existing) {
    ensureOwnership(existing, userId);

    if (existing.userId === null) {
      const claimed = await prisma.iapTransaction.update({
        where: { id: existing.id },
        data: { userId },
        select: iapTransactionSelect,
      });
      if (claimed.status === IAP_TRANSACTION_STATUS.VERIFIED) {
        return { transaction: claimed, alreadyVerified: true };
      }
      return { transaction: claimed, alreadyVerified: false };
    }

    if (existing.status === IAP_TRANSACTION_STATUS.VERIFIED) {
      return { transaction: existing, alreadyVerified: true };
    }

    const normalized = await prisma.iapTransaction.update({
      where: { id: existing.id },
      data: {
        status: IAP_TRANSACTION_STATUS.PENDING,
        error: null,
      },
      select: iapTransactionSelect,
    });
    return { transaction: normalized, alreadyVerified: false };
  }

  try {
    const created = await prisma.iapTransaction.create({
      data: {
        platform: input.platform,
        storeProductId: input.storeProductId,
        userId,
        purchaseToken: lookup.purchaseToken,
        transactionId: lookup.transactionId,
        status: IAP_TRANSACTION_STATUS.PENDING,
        error: null,
      },
      select: iapTransactionSelect,
    });
    return { transaction: created, alreadyVerified: false };
  } catch (error) {
    if (!isUniqueConstraintError(error)) {
      throw error;
    }

    const raced = await prisma.iapTransaction.findUnique({
      where: lookup.where,
      select: iapTransactionSelect,
    });
    if (!raced) {
      throw new ApiError(
        API_ERROR_CODE.INTERNAL,
        "Failed to resolve IAP transaction idempotency.",
      );
    }

    ensureOwnership(raced, userId);
    if (raced.status === IAP_TRANSACTION_STATUS.VERIFIED) {
      return { transaction: raced, alreadyVerified: true };
    }

    return { transaction: raced, alreadyVerified: false };
  }
}

async function verifyPurchaseWithProvider(
  input: IapVerifyBodyDTO,
  product: IapProductRecord,
) {
  if (isDevBypassEnabled()) {
    const now = new Date();
    return {
      platform: input.platform,
      storeProductId: product.storeProductId,
      transactionId: input.transactionId ?? undefined,
      purchaseToken: input.purchaseToken ?? undefined,
      purchaseDate: now,
      expiresAt: defaultBypassExpiry(product.productType, now),
      isActive: true,
      rawPayload: {
        mode: "dev_bypass",
      },
    } satisfies VerifiedPurchase;
  }

  if (input.platform === "APPLE") {
    return verifyAppleTransaction({
      transactionId: input.transactionId!,
      storeProductId: product.storeProductId,
    });
  }

  return verifyGooglePurchase({
    purchaseToken: input.purchaseToken!,
    storeProductId: product.storeProductId,
    packageName: input.packageName,
    productType: product.productType,
  });
}

async function markTransactionFailed(transactionId: string, reason: string) {
  await prisma.iapTransaction.updateMany({
    where: {
      id: transactionId,
      status: {
        not: IAP_TRANSACTION_STATUS.VERIFIED,
      },
    },
    data: {
      status: IAP_TRANSACTION_STATUS.FAILED,
      error: reason.slice(0, 300),
    },
  });
}

async function applyVerificationResult(params: {
  userId: string;
  product: IapProductRecord;
  lookup: TransactionLookup;
  verified: VerifiedPurchase;
}) {
  const { userId, product, lookup, verified } = params;

  const sourceRef = resolveSourceRef(verified);
  const status = entitlementStatusFromVerification(verified);

  const updatedTransaction = await prisma.$transaction(async (tx) => {
    const current = await tx.iapTransaction.findUnique({
      where: lookup.where,
      select: iapTransactionSelect,
    });

    if (!current) {
      throw new ApiError(
        API_ERROR_CODE.INTERNAL,
        "IAP transaction disappeared before verification update.",
      );
    }

    ensureOwnership(current, userId);

    if (current.status === IAP_TRANSACTION_STATUS.VERIFIED) {
      return current;
    }

    const updated = await tx.iapTransaction.update({
      where: { id: current.id },
      data: {
        userId,
        status: IAP_TRANSACTION_STATUS.VERIFIED,
        error: null,
        storeProductId: product.storeProductId,
        purchaseToken:
          verified.purchaseToken ?? current.purchaseToken ?? lookup.purchaseToken,
        transactionId:
          verified.transactionId ?? current.transactionId ?? lookup.transactionId,
        originalTransactionId:
          verified.originalTransactionId ?? current.originalTransactionId ?? null,
        purchaseDate: verified.purchaseDate,
        expiresAt: verified.expiresAt ?? null,
        rawPayload: toJsonPayload(verified.rawPayload),
      },
      select: iapTransactionSelect,
    });

    for (const mapping of product.entitlements) {
      await tx.userEntitlement.upsert({
        where: {
          userId_entitlementId: {
            userId,
            entitlementId: mapping.entitlement.id,
          },
        },
        update: {
          status,
          startedAt: verified.purchaseDate,
          expiresAt: verified.expiresAt ?? null,
          sourcePlatform: product.platform,
          sourceRef,
        },
        create: {
          userId,
          entitlementId: mapping.entitlement.id,
          status,
          startedAt: verified.purchaseDate,
          expiresAt: verified.expiresAt ?? null,
          sourcePlatform: product.platform,
          sourceRef,
        },
      });
    }

    return updated;
  });

  return updatedTransaction;
}

export async function verifyIapAndGrantEntitlements(
  userId: string,
  input: IapVerifyBodyDTO,
): Promise<IapVerifyResponseDTO> {
  const product = await getActiveProductOrThrow(input.platform, input.storeProductId);
  const lookup = resolveLookup(input);

  const pending = await getOrCreatePendingTransaction(userId, input, lookup);
  if (pending.alreadyVerified) {
    const entitlements = await listUserEntitlements(userId);
    return {
      ok: true,
      entitlements,
      transaction: mapTransactionResponse(
        pending.transaction,
        computeProductEntitlementActive(product, entitlements),
      ),
    };
  }

  let verified: VerifiedPurchase;
  try {
    verified = await verifyPurchaseWithProvider(input, product);
  } catch (error) {
    await markTransactionFailed(pending.transaction.id, resolveFailureReason(error));

    if (error instanceof ApiError && error.code !== API_ERROR_CODE.INTERNAL) {
      throw new ApiError(
        API_ERROR_CODE.UNAUTHORIZED,
        "IAP purchase verification failed.",
      );
    }

    throw error;
  }

  if (verified.storeProductId !== product.storeProductId) {
    await markTransactionFailed(pending.transaction.id, "store_product_mismatch");
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "IAP purchase verification failed.");
  }

  const updatedTransaction = await applyVerificationResult({
    userId,
    product,
    lookup,
    verified,
  });

  const entitlements = await listUserEntitlements(userId);

  return {
    ok: true,
    entitlements,
    transaction: mapTransactionResponse(
      updatedTransaction,
      computeProductEntitlementActive(product, entitlements),
    ),
  };
}
