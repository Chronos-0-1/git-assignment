import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getGooglePlayConfig } from "@/iap/google/client";
import type { VerifyGoogleInput, VerifiedPurchase } from "@/iap/types";

const ACTIVE_SUBSCRIPTION_STATES = new Set([
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
]);

function parseIsoDate(value: string | undefined, fallback: Date) {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }
  return parsed;
}

function parseMillisDate(value: string | undefined, fallback: Date) {
  if (!value) return fallback;
  const millis = Number(value);
  if (!Number.isFinite(millis)) {
    return fallback;
  }

  const parsed = new Date(millis);
  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }

  return parsed;
}

function resolvePackageName(inputPackageName: string | undefined) {
  if (inputPackageName?.trim()) {
    return inputPackageName.trim();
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

function wrapGoogleProviderError(error: unknown): never {
  if (error instanceof ApiError) {
    throw error;
  }

  if (typeof error === "object" && error !== null) {
    const maybeStatus = (error as { code?: number; status?: number }).status
      ?? (error as { code?: number; status?: number }).code;
    if (
      maybeStatus === 400 ||
      maybeStatus === 401 ||
      maybeStatus === 403 ||
      maybeStatus === 404
    ) {
      throw new ApiError(
        API_ERROR_CODE.UNAUTHORIZED,
        "Google purchase verification failed.",
      );
    }
  }

  throw new ApiError(
    API_ERROR_CODE.INTERNAL,
    "Google verification provider call failed.",
  );
}

async function verifySubscriptionV2(
  purchaseToken: string,
  packageName: string,
  storeProductId: string,
): Promise<VerifiedPurchase> {
  const { client } = getGooglePlayConfig();
  const response = await client.purchases.subscriptionsv2
    .get({
      packageName,
      token: purchaseToken,
    })
    .catch((error) => wrapGoogleProviderError(error));

  const payload = response.data;
  const lineItems = Array.isArray(payload.lineItems) ? payload.lineItems : [];
  const matchedLineItem =
    lineItems.find((item) => item.productId === storeProductId) ?? null;
  if (!matchedLineItem) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Google product ID mismatch.");
  }

  const now = new Date();
  const purchaseDate = parseIsoDate(payload.startTime ?? undefined, now);
  const expiresAt = parseIsoDate(matchedLineItem.expiryTime ?? undefined, now);
  const subscriptionState = payload.subscriptionState ?? "";
  const isActive =
    ACTIVE_SUBSCRIPTION_STATES.has(subscriptionState) &&
    expiresAt.getTime() > Date.now();

  return {
    platform: "GOOGLE",
    storeProductId,
    purchaseToken,
    transactionId: payload.latestOrderId ?? undefined,
    purchaseDate,
    expiresAt,
    isActive,
    rawPayload: {
      subscriptionState,
      latestOrderId: payload.latestOrderId ?? null,
      lineItemExpiryTime: matchedLineItem.expiryTime ?? null,
    },
  };
}

async function verifyOneTimeProduct(
  purchaseToken: string,
  packageName: string,
  storeProductId: string,
): Promise<VerifiedPurchase> {
  const { client } = getGooglePlayConfig();
  const response = await client.purchases.products
    .get({
      packageName,
      productId: storeProductId,
      token: purchaseToken,
    })
    .catch((error) => wrapGoogleProviderError(error));

  const payload = response.data;
  if (!payload.productId || payload.productId !== storeProductId) {
    throw new ApiError(API_ERROR_CODE.UNAUTHORIZED, "Google product ID mismatch.");
  }

  const purchaseDate = parseMillisDate(payload.purchaseTimeMillis ?? undefined, new Date());
  const purchaseState = payload.purchaseState ?? 1;
  const isActive = purchaseState === 0;

  return {
    platform: "GOOGLE",
    storeProductId,
    purchaseToken,
    transactionId: payload.orderId ?? undefined,
    purchaseDate,
    expiresAt: null,
    isActive,
    rawPayload: {
      orderId: payload.orderId ?? null,
      purchaseState: payload.purchaseState ?? null,
    },
  };
}

export async function verifyGooglePurchase(
  input: VerifyGoogleInput,
): Promise<VerifiedPurchase> {
  const packageName = resolvePackageName(input.packageName);
  const { useSubscriptionsV2 } = getGooglePlayConfig();

  const shouldUseSubscriptionsV2 =
    input.productType === "SUBSCRIPTION" ? useSubscriptionsV2 : false;

  if (shouldUseSubscriptionsV2) {
    return verifySubscriptionV2(
      input.purchaseToken,
      packageName,
      input.storeProductId,
    );
  }

  return verifyOneTimeProduct(
    input.purchaseToken,
    packageName,
    input.storeProductId,
  );
}
