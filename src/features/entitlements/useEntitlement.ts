import { useCallback } from "react";
import { PREMIUM_ENTITLEMENT_KEY } from "../../config/iap";
import { useEntitlements } from "./EntitlementsProvider";
import { useIap } from "../iap/IapProvider";

export function useEntitlement() {
  const { entitlements } = useEntitlements();
  const { entitlementState } = useIap();

  const hasEntitlement = useCallback(
    (key = PREMIUM_ENTITLEMENT_KEY) => {
      if (key === PREMIUM_ENTITLEMENT_KEY && entitlementState.active) {
        return true;
      }

      const now = Date.now();
      return entitlements.some((entry) => {
        if (entry.key !== key || entry.status !== "ACTIVE") {
          return false;
        }

        if (!entry.expiresAt) {
          return true;
        }

        const expiresAt = new Date(entry.expiresAt).getTime();
        if (Number.isNaN(expiresAt)) {
          return true;
        }

        return expiresAt > now;
      });
    },
    [entitlementState.active, entitlements],
  );

  return {
    hasEntitlement,
  };
}
