import { Capacitor } from "@capacitor/core";
import { openExternal } from "../../lib/linking/openExternal";
import {
  getIapAdapter,
  getIapMissingKeyNameForCurrentPlatform,
  isIapFeatureEnabled,
  isIapReadyForCurrentPlatform,
  isNativeIapRuntimeSupported,
} from "../../lib/iap/adapter";
import type { EntitlementState, OfferingPackage } from "../../lib/iap/types";

export type ClientPlatform = "ios" | "android" | "web";

export function getPlatform(): ClientPlatform {
  const platform = Capacitor.getPlatform();
  if (platform === "ios") return "ios";
  if (platform === "android") return "android";
  return "web";
}

export function isNative() {
  return isNativeIapRuntimeSupported();
}

export function isIapAvailable() {
  return isIapFeatureEnabled() && isNativeIapRuntimeSupported();
}

export function isCurrentPlatformIapConfigured() {
  return isIapReadyForCurrentPlatform();
}

export async function ensureBillingSupported() {
  if (!isIapAvailable()) {
    throw new Error("In-app purchases are available only in native app builds.");
  }

  if (!isCurrentPlatformIapConfigured()) {
    const missingKeyName = getIapMissingKeyNameForCurrentPlatform();
    if (missingKeyName) {
      throw new Error(`Missing required key: ${missingKeyName}`);
    }
    throw new Error("스토어 결제 환경설정이 필요합니다.");
  }

  const adapter = getIapAdapter();
  await adapter.init();
}

export async function loadProducts(): Promise<OfferingPackage[]> {
  await ensureBillingSupported();
  const adapter = getIapAdapter();
  return adapter.getPackages();
}

export async function purchaseByPackageId(packageId: string): Promise<EntitlementState> {
  await ensureBillingSupported();
  const adapter = getIapAdapter();
  return adapter.purchase(packageId);
}

export async function restore(): Promise<EntitlementState> {
  await ensureBillingSupported();
  const adapter = getIapAdapter();
  return adapter.restore();
}

export async function manageSubscriptions() {
  if (!isIapAvailable()) {
    throw new Error("구독 관리는 iOS/Android 앱에서만 지원됩니다.");
  }

  const adapter = getIapAdapter();
  await adapter.init();
  const state = await adapter.getEntitlementState();

  if (state.managementUrl) {
    await openExternal(state.managementUrl);
    return;
  }

  if (getPlatform() === "ios") {
    await openExternal("https://apps.apple.com/account/subscriptions");
    return;
  }

  await openExternal("https://play.google.com/store/account/subscriptions");
}

export function getSafePurchaseError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "결제 처리 중 오류가 발생했습니다.";
}
