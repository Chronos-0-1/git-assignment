import { Capacitor } from "@capacitor/core";

export type IapClientPlatform = "ios" | "android" | "web";

export const IAP_ENABLED = import.meta.env.VITE_IAP_ENABLED !== "0";
export const RC_IOS_API_KEY =
  import.meta.env.VITE_RC_API_KEY_IOS?.trim() ||
  import.meta.env.VITE_RC_IOS_API_KEY?.trim() ||
  "";
export const RC_ANDROID_API_KEY =
  import.meta.env.VITE_RC_API_KEY_ANDROID?.trim() ||
  import.meta.env.VITE_RC_ANDROID_API_KEY?.trim() ||
  "";
export const RC_ENTITLEMENT_ID =
  import.meta.env.VITE_RC_ENTITLEMENT_ID?.trim() || "premium";
export const RC_OFFERING_ID =
  import.meta.env.VITE_RC_OFFERING_ID?.trim() || "default";

export const PREMIUM_ENTITLEMENT_KEY =
  import.meta.env.VITE_PREMIUM_ENTITLEMENT_KEY?.trim() || RC_ENTITLEMENT_ID;

export function getIapClientPlatform(): IapClientPlatform {
  const platform = Capacitor.getPlatform();
  if (platform === "ios") return "ios";
  if (platform === "android") return "android";
  return "web";
}

export function getRevenueCatApiKeyForPlatform(
  platform: IapClientPlatform = getIapClientPlatform(),
) {
  if (platform === "ios") return RC_IOS_API_KEY;
  if (platform === "android") return RC_ANDROID_API_KEY;
  return "";
}

export function getRevenueCatMissingKeyName(
  platform: IapClientPlatform = getIapClientPlatform(),
) {
  if (platform === "ios" && !RC_IOS_API_KEY) {
    return "VITE_RC_API_KEY_IOS";
  }
  if (platform === "android" && !RC_ANDROID_API_KEY) {
    return "VITE_RC_API_KEY_ANDROID";
  }
  return null;
}

export function isRevenueCatConfiguredForCurrentPlatform() {
  if (!IAP_ENABLED) return false;
  const platform = getIapClientPlatform();
  if (platform === "web") return false;
  return Boolean(getRevenueCatApiKeyForPlatform(platform));
}
