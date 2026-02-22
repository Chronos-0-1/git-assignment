import { Capacitor } from "@capacitor/core";
import {
  IAP_ENABLED,
  getIapClientPlatform,
  getRevenueCatMissingKeyName,
  isRevenueCatConfiguredForCurrentPlatform,
} from "../../config/iap";
import { createRevenueCatAdapter } from "./revenuecat";
import type { IapAdapter } from "./types";

let adapterInstance: IapAdapter | null = null;

export function getIapAdapter(): IapAdapter {
  if (!adapterInstance) {
    adapterInstance = createRevenueCatAdapter();
  }
  return adapterInstance;
}

export function isNativeIapRuntimeSupported() {
  return Capacitor.isNativePlatform() && getIapClientPlatform() !== "web";
}

export function isIapFeatureEnabled() {
  return IAP_ENABLED;
}

export function isIapReadyForCurrentPlatform() {
  if (!isIapFeatureEnabled()) return false;
  if (!isNativeIapRuntimeSupported()) return false;
  return isRevenueCatConfiguredForCurrentPlatform();
}

export function getIapMissingKeyNameForCurrentPlatform() {
  return getRevenueCatMissingKeyName(getIapClientPlatform());
}
