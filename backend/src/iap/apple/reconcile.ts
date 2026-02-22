import type { JWSTransactionDecodedPayload } from "@apple/app-store-server-library";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getAppleIapConfig } from "@/iap/apple/client";
import { getAppleSignedDataVerifier } from "@/iap/apple/verifier";
import type { VerifiedPurchase } from "@/iap/types";

interface ReconcileAppleInput {
  referenceTransactionId: string;
  expectedStoreProductId?: string;
}

function toDate(value: number | undefined, fallback: Date) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }

  return parsed;
}

function wrapAppleProviderError(error: unknown): never {
  if (error instanceof ApiError) {
    throw error;
  }

  if (typeof error === "object" && error !== null) {
    const maybeStatus = (error as { apiStatus?: number; status?: number }).status
      ?? (error as { apiStatus?: number; status?: number }).apiStatus;
    if (
      maybeStatus === 400 ||
      maybeStatus === 401 ||
      maybeStatus === 403 ||
      maybeStatus === 404
    ) {
      throw new ApiError(
        API_ERROR_CODE.UNAUTHORIZED,
        "Apple subscription status verification failed.",
      );
    }
  }

  throw new ApiError(
    API_ERROR_CODE.INTERNAL,
    "Apple subscription status provider call failed.",
  );
}

function toComparableTimestamp(decoded: JWSTransactionDecodedPayload) {
  return (
    decoded.expiresDate ??
    decoded.purchaseDate ??
    decoded.signedDate ??
    decoded.originalPurchaseDate ??
    0
  );
}

export async function reconcileAppleSubscriptionByOriginalTransactionId(
  input: ReconcileAppleInput,
): Promise<VerifiedPurchase> {
  const { client, bundleId, environmentLabel } = getAppleIapConfig();
  const { verifier } = getAppleSignedDataVerifier();

  const response = await client
    .getAllSubscriptionStatuses(input.referenceTransactionId)
    .catch((error) => wrapAppleProviderError(error));

  const groups = Array.isArray(response.data) ? response.data : [];
  const decodedTransactions: JWSTransactionDecodedPayload[] = [];

  for (const group of groups) {
    const lastTransactions = Array.isArray(group.lastTransactions)
      ? group.lastTransactions
      : [];

    for (const entry of lastTransactions) {
      if (!entry.signedTransactionInfo) {
        continue;
      }

      let decoded: JWSTransactionDecodedPayload;
      try {
        decoded = await verifier.verifyAndDecodeTransaction(entry.signedTransactionInfo);
      } catch {
        throw new ApiError(
          API_ERROR_CODE.UNAUTHORIZED,
          "Invalid Apple transaction signature.",
        );
      }

      if (!decoded.bundleId || decoded.bundleId !== bundleId) {
        continue;
      }

      if (
        decoded.environment &&
        decoded.environment.toUpperCase() !== environmentLabel
      ) {
        continue;
      }

      if (
        input.expectedStoreProductId &&
        decoded.productId !== input.expectedStoreProductId
      ) {
        continue;
      }

      decodedTransactions.push(decoded);
    }
  }

  if (decodedTransactions.length === 0) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Apple subscription status not found.",
    );
  }

  decodedTransactions.sort(
    (a, b) => toComparableTimestamp(b) - toComparableTimestamp(a),
  );

  const latest = decodedTransactions[0];
  if (!latest.productId) {
    throw new ApiError(
      API_ERROR_CODE.UNAUTHORIZED,
      "Apple subscription product ID is missing.",
    );
  }

  const now = new Date();
  const purchaseDate = toDate(latest.purchaseDate, now);
  const expiresAt =
    typeof latest.expiresDate === "number" ? toDate(latest.expiresDate, now) : null;
  const isRevoked = typeof latest.revocationDate === "number";
  const isActive = !isRevoked && (!expiresAt || expiresAt.getTime() > Date.now());

  return {
    platform: "APPLE",
    storeProductId: latest.productId,
    transactionId: latest.transactionId ?? undefined,
    originalTransactionId: latest.originalTransactionId ?? undefined,
    purchaseDate,
    expiresAt,
    isActive,
    rawPayload: {
      environment: latest.environment ?? null,
      purchaseDateMs: latest.purchaseDate ?? null,
      expiresDateMs: latest.expiresDate ?? null,
      revocationDateMs: latest.revocationDate ?? null,
    },
  };
}
