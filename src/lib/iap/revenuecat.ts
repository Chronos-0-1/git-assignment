import { Capacitor } from "@capacitor/core";
import {
  LOG_LEVEL,
  Purchases,
  type CustomerInfo,
  type PurchasesOffering,
  type PurchasesPackage,
} from "@revenuecat/purchases-capacitor";
import {
  RC_ENTITLEMENT_ID,
  RC_OFFERING_ID,
  getIapClientPlatform,
  getRevenueCatApiKeyForPlatform,
  getRevenueCatMissingKeyName,
} from "../../config/iap";
import { toRevenueCatAppUserId } from "./appUserId";
import type { EntitlementState, IapAdapter, IapStore, OfferingPackage } from "./types";

const ANONYMOUS_USER_ID_KEY = "arte.rc.anonymousUserId";

let configured = false;
let currentAppUserId: string | null = null;
let packagesCache: PurchasesPackage[] = [];
let customerInfoUpdateListenerId: string | null = null;

function isNativeRuntime() {
  return Capacitor.isNativePlatform() && getIapClientPlatform() !== "web";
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
    const existing = window.localStorage
      .getItem(ANONYMOUS_USER_ID_KEY)
      ?.trim();
    if (existing) {
      return existing;
    }

    const next = createAnonymousUserId();
    window.localStorage.setItem(ANONYMOUS_USER_ID_KEY, next);
    return next;
  } catch {
    return createAnonymousUserId();
  }
}

function mapStore(store: string | null | undefined): IapStore {
  if (store === "APP_STORE" || store === "MAC_APP_STORE") {
    return "app_store";
  }
  if (store === "PLAY_STORE") {
    return "play_store";
  }
  return null;
}

function mapCustomerInfoToEntitlementState(customerInfo: CustomerInfo): EntitlementState {
  const entitlement = customerInfo.entitlements.all[RC_ENTITLEMENT_ID];
  return {
    active: entitlement?.isActive ?? false,
    expiresAt: entitlement?.expirationDate ?? null,
    productId: entitlement?.productIdentifier ?? null,
    store: mapStore(entitlement?.store),
    managementUrl: customerInfo.managementURL ?? null,
    customerInfo,
  };
}

function mapPackageToView(aPackage: PurchasesPackage): OfferingPackage {
  return {
    id: aPackage.identifier,
    title: aPackage.product.title?.trim() || aPackage.identifier,
    description: aPackage.product.description?.trim() || "",
    priceString: aPackage.product.priceString?.trim() || "",
    productId: aPackage.product.identifier,
    period: aPackage.product.subscriptionPeriod ?? null,
  };
}

async function resolveOffering() {
  const offerings = await Purchases.getOfferings();

  let offering: PurchasesOffering | null = null;
  if (RC_OFFERING_ID && offerings.all[RC_OFFERING_ID]) {
    offering = offerings.all[RC_OFFERING_ID];
  } else if (offerings.current) {
    offering = offerings.current;
  } else {
    const firstOffering = Object.values(offerings.all)[0];
    offering = firstOffering ?? null;
  }

  return offering;
}

function ensureNativeReadyForIap() {
  if (!isNativeRuntime()) {
    throw new Error("In-app purchases are supported only in native app builds.");
  }

  const missingKeyName = getRevenueCatMissingKeyName(getIapClientPlatform());
  if (missingKeyName) {
    throw new Error(`Missing required key: ${missingKeyName}`);
  }
}

async function switchUserIfNeeded(targetUserId: string) {
  if (!configured) {
    return;
  }

  if (currentAppUserId === targetUserId) {
    return;
  }

  await Purchases.logIn({ appUserID: targetUserId });
  currentAppUserId = targetUserId;
}

async function ensureInitialized(appUserId?: string) {
  ensureNativeReadyForIap();

  const platform = getIapClientPlatform();
  const apiKey = getRevenueCatApiKeyForPlatform(platform);
  const fallbackUserId = currentAppUserId || getAnonymousUserId();
  const targetUserId = toRevenueCatAppUserId(appUserId) || fallbackUserId;

  if (!configured) {
    await Purchases.setLogLevel({ level: LOG_LEVEL.ERROR });
    await Purchases.configure({
      apiKey,
      appUserID: targetUserId,
    });
    configured = true;
    currentAppUserId = targetUserId;
    return;
  }

  await switchUserIfNeeded(targetUserId);
}

async function clearCustomerInfoListener() {
  if (!customerInfoUpdateListenerId) {
    return;
  }

  try {
    await Purchases.removeCustomerInfoUpdateListener({
      listenerToRemove: customerInfoUpdateListenerId,
    });
  } catch {
    // Ignore listener cleanup errors to keep app runtime stable.
  } finally {
    customerInfoUpdateListenerId = null;
  }
}

export function createRevenueCatAdapter(): IapAdapter {
  return {
    async init(appUserId?: string) {
      if (!isNativeRuntime()) return;
      await ensureInitialized(appUserId);
    },

    async getEntitlementState() {
      if (!isNativeRuntime()) {
        return { active: false };
      }

      await ensureInitialized();
      const { customerInfo } = await Purchases.getCustomerInfo();
      return mapCustomerInfoToEntitlementState(customerInfo);
    },

    async getPackages() {
      if (!isNativeRuntime()) {
        return [];
      }

      await ensureInitialized();
      const offering = await resolveOffering();
      if (!offering) {
        packagesCache = [];
        return [];
      }

      packagesCache = offering.availablePackages ?? [];
      return packagesCache.map(mapPackageToView);
    },

    async purchase(packageId: string) {
      if (!isNativeRuntime()) {
        throw new Error("In-app purchases are supported only in native app builds.");
      }

      await ensureInitialized();

      if (packagesCache.length === 0) {
        await this.getPackages();
      }

      const targetPackage = packagesCache.find((item) => item.identifier === packageId);
      if (!targetPackage) {
        throw new Error("Selected package is not available.");
      }

      const { customerInfo } = await Purchases.purchasePackage({
        aPackage: targetPackage,
      });

      return mapCustomerInfoToEntitlementState(customerInfo);
    },

    async restore() {
      if (!isNativeRuntime()) {
        throw new Error("In-app purchases are supported only in native app builds.");
      }

      await ensureInitialized();
      const { customerInfo } = await Purchases.restorePurchases();
      return mapCustomerInfoToEntitlementState(customerInfo);
    },

    async logIn(appUserId: string) {
      if (!isNativeRuntime()) return;
      await ensureInitialized(appUserId);
    },

    async logOut() {
      if (!isNativeRuntime()) return;
      const anonymousUserId = getAnonymousUserId();
      await ensureInitialized(anonymousUserId);
    },

    async setCustomerInfoListener(onUpdate) {
      if (!isNativeRuntime()) {
        return async () => {};
      }

      await ensureInitialized();
      await clearCustomerInfoListener();

      customerInfoUpdateListenerId = await Purchases.addCustomerInfoUpdateListener(
        (customerInfo) => {
          onUpdate(mapCustomerInfoToEntitlementState(customerInfo));
        },
      );

      return async () => {
        await clearCustomerInfoListener();
      };
    },
  };
}
