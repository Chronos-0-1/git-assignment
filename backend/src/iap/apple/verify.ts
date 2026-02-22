import { type JWSTransactionDecodedPayload } from "@apple/app-store-server-library";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getAppleIapConfig } from "@/iap/apple/client";
import type { VerifyAppleInput, VerifiedPurchase } from "@/iap/types";

function decodeSignedTransactionInfo(
  signedTransactionInfo: string,
): JWSTransactionDecodedPayload {
  const parts = signedTransactionInfo.split(".");
  if (parts.length < 2) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Apple transaction signature.");
  }

  try {
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
    const parsed = JSON.parse(payloadJson) as JWSTransactionDecodedPayload;
    return parsed;
  } catch {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Invalid Apple transaction payload.");
  }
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
        "Apple purchase verification failed.",
      );
    }
  }

  throw new ApiError(
    API_ERROR_CODE.INTERNAL,
    "Apple verification provider call failed.",
  );
}

export async function verifyAppleTransaction(
  input: VerifyAppleInput,
): Promise<VerifiedPurchase> {
  const { client, bundleId, environmentLabel } = getAppleIapConfig();
  const response = await client
    .getTransactionInfo(input.transactionId)
    .catch((error) => wrapAppleProviderError(error));
  const signedTransactionInfo = response.signedTransactionInfo;

  if (!signedTransactionInfo) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Apple transaction not found.");
  }

  const decoded = decodeSignedTransactionInfo(signedTransactionInfo);

  if (!decoded.bundleId || decoded.bundleId !== bundleId) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Apple bundle ID mismatch.");
  }

  if (!decoded.productId || decoded.productId !== input.storeProductId) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Apple product ID mismatch.");
  }

  if (
    decoded.environment &&
    decoded.environment.toUpperCase() !== environmentLabel
  ) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Apple environment mismatch.");
  }

  if (!decoded.transactionId) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Apple transaction is missing identifier.");
  }

  const now = new Date();
  const purchaseDate = toDate(decoded.purchaseDate, now);
  const expiresAt =
    typeof decoded.expiresDate === "number" ? toDate(decoded.expiresDate, now) : null;
  const isRevoked = typeof decoded.revocationDate === "number";
  const isActive = !isRevoked && (!expiresAt || expiresAt.getTime() > Date.now());

  return {
    platform: "APPLE",
    storeProductId: decoded.productId,
    transactionId: decoded.transactionId,
    originalTransactionId: decoded.originalTransactionId ?? undefined,
    purchaseDate,
    expiresAt,
    isActive,
    rawPayload: {
      environment: decoded.environment ?? null,
      purchaseDateMs: decoded.purchaseDate ?? null,
      expiresDateMs: decoded.expiresDate ?? null,
      revocationDateMs: decoded.revocationDate ?? null,
    },
  };
}
