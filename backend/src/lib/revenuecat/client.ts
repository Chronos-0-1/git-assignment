import { API_ERROR_CODE, ApiError } from "@/lib/api-error";

interface RevenueCatEntitlementPayload {
  expires_date?: string | null;
  product_identifier?: string | null;
  store?: string | null;
}

interface RevenueCatSubscriberPayload {
  subscriber?: {
    entitlements?: Record<string, RevenueCatEntitlementPayload | undefined>;
    management_url?: string | null;
    original_app_user_id?: string | null;
  };
}

function resolveApiBase() {
  const base = process.env.REVENUECAT_API_BASE?.trim();
  if (!base) return "https://api.revenuecat.com";
  return base.replace(/\/+$/, "");
}

function resolveRevenueCatSecretApiKey() {
  const key = process.env.REVENUECAT_SECRET_API_KEY?.trim();
  if (!key) {
    throw new ApiError(
      API_ERROR_CODE.INTERNAL,
      "RevenueCat secret API key is not configured.",
    );
  }
  return key;
}

function normalizeErrorStatus(error: unknown) {
  if (error instanceof ApiError) return error;
  return new ApiError(API_ERROR_CODE.SERVICE_UNAVAILABLE, "RevenueCat request failed.");
}

function isMockEnabled() {
  const value = process.env.REVENUECAT_MOCK?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

function resolveTrackedEntitlementId() {
  return process.env.REVENUECAT_ENTITLEMENT_ID?.trim() || "pro";
}

function resolveMockActive() {
  const value = process.env.REVENUECAT_MOCK_ACTIVE?.trim().toLowerCase();
  if (!value) return true;
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

function resolveMockExpiresAt() {
  const explicit = process.env.REVENUECAT_MOCK_EXPIRES_AT?.trim();
  if (explicit) {
    const parsed = new Date(explicit);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  const fallback = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return fallback.toISOString();
}

function buildMockSubscriberPayload(appUserId: string): RevenueCatSubscriberPayload {
  const entitlementId = resolveTrackedEntitlementId();
  const active = resolveMockActive();
  const productId =
    process.env.REVENUECAT_MOCK_PRODUCT_ID?.trim() || "mock.premium.monthly";
  const store = process.env.REVENUECAT_MOCK_STORE?.trim() || "APP_STORE";

  return {
    subscriber: {
      original_app_user_id: appUserId,
      entitlements: active
        ? {
            [entitlementId]: {
              expires_date: resolveMockExpiresAt(),
              product_identifier: productId,
              store,
            },
          }
        : {},
    },
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError(
        API_ERROR_CODE.SERVICE_UNAVAILABLE,
        "RevenueCat request timeout.",
      );
    }
    throw normalizeErrorStatus(error);
  } finally {
    clearTimeout(timer);
  }
}

export async function getSubscriber(appUserId: string): Promise<RevenueCatSubscriberPayload> {
  if (isMockEnabled()) {
    return buildMockSubscriberPayload(appUserId);
  }

  const apiKey = resolveRevenueCatSecretApiKey();
  const base = resolveApiBase();
  const encodedUserId = encodeURIComponent(appUserId);
  const url = `${base}/v1/subscribers/${encodedUserId}`;

  const response = await fetchWithTimeout(
    url,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    },
    8_000,
  );

  if (!response.ok) {
    if (response.status === 404) {
      return { subscriber: { entitlements: {} } };
    }

    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      `RevenueCat request failed with status ${response.status}.`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "RevenueCat response is not valid JSON.",
    );
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ApiError(
      API_ERROR_CODE.SERVICE_UNAVAILABLE,
      "RevenueCat response format is invalid.",
    );
  }

  return payload as RevenueCatSubscriberPayload;
}

export type { RevenueCatEntitlementPayload, RevenueCatSubscriberPayload };
