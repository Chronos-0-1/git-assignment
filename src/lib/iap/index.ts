import { Capacitor } from "@capacitor/core";
import { openExternal } from "../linking/openExternal";
import { getIapAdapter, isIapReadyForCurrentPlatform } from "./adapter";

export async function openSubscriptionManagement() {
  if (isIapReadyForCurrentPlatform()) {
    try {
      const adapter = getIapAdapter();
      await adapter.init();
      const entitlementState = await adapter.getEntitlementState();
      if (entitlementState.managementUrl) {
        await openExternal(entitlementState.managementUrl);
        return;
      }
    } catch {
      // Fallback to store URLs below.
    }
  }

  const platform = Capacitor.getPlatform();
  if (platform === "ios") {
    await openExternal("https://apps.apple.com/account/subscriptions");
    return;
  }

  await openExternal("https://play.google.com/store/account/subscriptions");
}
