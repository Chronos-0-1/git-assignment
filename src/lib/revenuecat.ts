import { Capacitor } from "@capacitor/core";
import {
  LOG_LEVEL,
  Purchases,
  type CustomerInfo,
  type PurchasesOffering,
  type PurchasesPackage,
} from "@revenuecat/purchases-capacitor";
import { toRevenueCatAppUserId } from "./iap/appUserId";

const FALLBACK_ENTITLEMENT_ID = "premium";
const ANONYMOUS_USER_KEY = "arte.rc.subscription.anon";

let configuredUserId: string | null = null;
let configured = false;
let listenerId: string | null = null;

function resolvePlatform() {
  const platform = Capacitor.getPlatform();
  if (platform === "ios" || platform === "android") {
    return platform;
  }
  return "web";
}

function resolveApiKey(platform: "ios" | "android") {
  if (platform === "ios") {
    return (
      import.meta.env.VITE_RC_API_KEY_IOS?.trim() ||
      import.meta.env.VITE_RC_IOS_API_KEY?.trim() ||
      ""
    );
  }

  return (
    import.meta.env.VITE_RC_API_KEY_ANDROID?.trim() ||
    import.meta.env.VITE_RC_ANDROID_API_KEY?.trim() ||
    ""
  );
}

function createAnonymousUserId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `anon_${crypto.randomUUID()}`;
  }
  return `anon_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getAnonymousUserId() {
  if (typeof window === "undefined") {
    return createAnonymousUserId();
  }

  try {
    const existing = window.localStorage.getItem(ANONYMOUS_USER_KEY)?.trim();
    if (existing) {
      return existing;
    }
    const next = createAnonymousUserId();
    window.localStorage.setItem(ANONYMOUS_USER_KEY, next);
    return next;
  } catch {
    return createAnonymousUserId();
  }
}

function getMissingKeyName(platform: "ios" | "android") {
  if (platform === "ios") {
    return "VITE_RC_API_KEY_IOS";
  }
  return "VITE_RC_API_KEY_ANDROID";
}

export function getRevenueCatEntitlementId() {
  return (
    import.meta.env.VITE_RC_ENTITLEMENT_ID?.trim() ||
    FALLBACK_ENTITLEMENT_ID
  );
}

export function isRevenueCatNativeRuntime() {
  return Capacitor.isNativePlatform() && resolvePlatform() !== "web";
}

async function clearCustomerInfoListener() {
  if (!listenerId) {
    return;
  }
  try {
    await Purchases.removeCustomerInfoUpdateListener({
      listenerToRemove: listenerId,
    });
  } catch {
    // Keep runtime stable when listener cleanup fails.
  } finally {
    listenerId = null;
  }
}

export async function configureRevenueCat(appUserId?: string | null) {
  if (!isRevenueCatNativeRuntime()) {
    return;
  }

  const platform = resolvePlatform();
  if (platform !== "ios" && platform !== "android") {
    return;
  }

  const apiKey = resolveApiKey(platform);
  if (!apiKey) {
    throw new Error(`Missing required key: ${getMissingKeyName(platform)}`);
  }

  const targetUserId =
    toRevenueCatAppUserId(appUserId) || configuredUserId || getAnonymousUserId();

  if (!configured) {
    await Purchases.setLogLevel({ level: LOG_LEVEL.ERROR });
    await Purchases.configure({
      apiKey,
      appUserID: targetUserId,
    });
    configured = true;
    configuredUserId = targetUserId;
    return;
  }

  if (configuredUserId !== targetUserId) {
    await Purchases.logIn({ appUserID: targetUserId });
    configuredUserId = targetUserId;
  }
}

export async function getOfferings() {
  if (!isRevenueCatNativeRuntime()) {
    return null;
  }
  await configureRevenueCat();
  return Purchases.getOfferings();
}

export async function getPackages() {
  const offerings = await getOfferings();
  if (!offerings) {
    return [] as PurchasesPackage[];
  }

  const configuredOfferingId = import.meta.env.VITE_RC_OFFERING_ID?.trim();
  const offering: PurchasesOffering | null =
    (configuredOfferingId && offerings.all[configuredOfferingId]) ||
    offerings.current ||
    Object.values(offerings.all)[0] ||
    null;

  return offering?.availablePackages ?? [];
}

export async function getCustomerInfo() {
  if (!isRevenueCatNativeRuntime()) {
    return null as CustomerInfo | null;
  }
  await configureRevenueCat();
  const { customerInfo } = await Purchases.getCustomerInfo();
  return customerInfo;
}

export async function purchasePackage(aPackage: PurchasesPackage) {
  if (!isRevenueCatNativeRuntime()) {
    throw new Error("결제는 iOS/Android 앱에서만 지원됩니다.");
  }
  await configureRevenueCat();
  const { customerInfo } = await Purchases.purchasePackage({ aPackage });
  return customerInfo;
}

export async function restorePurchases() {
  if (!isRevenueCatNativeRuntime()) {
    throw new Error("구매 복원은 iOS/Android 앱에서만 지원됩니다.");
  }
  await configureRevenueCat();
  const { customerInfo } = await Purchases.restorePurchases();
  return customerInfo;
}

export async function addCustomerInfoUpdateListener(
  onUpdate: (customerInfo: CustomerInfo) => void,
) {
  if (!isRevenueCatNativeRuntime()) {
    return async () => {};
  }

  await configureRevenueCat();
  await clearCustomerInfoListener();

  listenerId = await Purchases.addCustomerInfoUpdateListener((customerInfo) => {
    onUpdate(customerInfo);
  });

  return async () => {
    await clearCustomerInfoListener();
  };
}
