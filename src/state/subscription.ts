import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CustomerInfo, PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { ApiClientError } from "../lib/apiClient";
import {
  getMyEntitlementsState,
  refreshMyEntitlementsState,
  type EntitlementsStateDTO,
} from "../lib/api";
import {
  addCustomerInfoUpdateListener,
  configureRevenueCat,
  getCustomerInfo,
  getPackages,
  getRevenueCatEntitlementId,
  isRevenueCatNativeRuntime,
  purchasePackage,
  restorePurchases,
} from "../lib/revenuecat";

function toSubscriptionErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    if (/cancel/i.test(error.message)) {
      return "결제가 취소되었습니다.";
    }
    return error.message;
  }
  return "구독 처리 중 오류가 발생했습니다.";
}

interface UseSubscriptionOptions {
  appUserId?: string | null;
}

interface ServerSubscriptionState {
  isPro: boolean;
  expiresAt?: string | null;
  source:
    | "revenuecat"
    | "manual"
    | "none"
    | "unknown"
    | "webhook"
    | "refresh"
    | "reconcile"
    | "admin_override"
    | "seed";
  lastSyncedAt?: string | null;
  stale?: boolean;
  throttled?: boolean;
}

function mapEntitlementsStateToServerSubscription(
  state: EntitlementsStateDTO,
): ServerSubscriptionState {
  return {
    isPro: state.isActive,
    expiresAt: state.expiresAt,
    source: state.source === "manual" || state.source === "admin_override" ? "manual" : state.source,
    lastSyncedAt: state.lastSyncedAt,
    stale: state.stale,
    throttled: state.throttled,
  };
}

export function useSubscription(options: UseSubscriptionOptions = {}) {
  const [loading, setLoading] = useState(true);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [serverSubscription, setServerSubscription] =
    useState<ServerSubscriptionState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const mountedRef = useRef(true);

  const isNativeRuntime = isRevenueCatNativeRuntime();
  const entitlementId = getRevenueCatEntitlementId();

  const isPro = useMemo(() => {
    if (!customerInfo) return false;
    const activeEntitlement = customerInfo.entitlements.active?.[entitlementId];
    return Boolean(activeEntitlement?.isActive);
  }, [customerInfo, entitlementId]);

  const refreshServerSubscription = useCallback(async () => {
    if (!options.appUserId) {
      setServerSubscription(null);
      return null;
    }

    try {
      const next = mapEntitlementsStateToServerSubscription(
        await getMyEntitlementsState(),
      );
      if (!mountedRef.current) {
        return next;
      }
      setServerSubscription(next);
      return next;
    } catch (requestError) {
      if (requestError instanceof ApiClientError && requestError.status === 401) {
        if (mountedRef.current) {
          setServerSubscription(null);
        }
        return null;
      }
      return null;
    }
  }, [options.appUserId]);

  const refreshServerEntitlements = useCallback(async () => {
    if (!options.appUserId) {
      setServerSubscription(null);
      return null;
    }

    try {
      const next = mapEntitlementsStateToServerSubscription(
        await refreshMyEntitlementsState(),
      );
      if (!mountedRef.current) {
        return next;
      }
      setServerSubscription(next);
      return next;
    } catch (requestError) {
      if (requestError instanceof ApiClientError && requestError.status === 401) {
        if (mountedRef.current) {
          setServerSubscription(null);
        }
        return null;
      }

      return refreshServerSubscription();
    }
  }, [options.appUserId, refreshServerSubscription]);

  const refresh = useCallback(async () => {
    if (!isNativeRuntime) {
      if (!mountedRef.current) {
        return null;
      }
      setLoading(false);
      setCustomerInfo(null);
      await refreshServerSubscription();
      return null;
    }

    setLoading(true);
    setError(null);
    try {
      await configureRevenueCat(options.appUserId);
      const [nextInfo, nextPackages] = await Promise.all([
        getCustomerInfo(),
        getPackages(),
      ]);
      if (!mountedRef.current) {
        return nextInfo;
      }
      setCustomerInfo(nextInfo);
      setPackages(nextPackages);
      setLastUpdatedAt(Date.now());
      await refreshServerSubscription();
      return nextInfo;
    } catch (requestError) {
      if (mountedRef.current) {
        setError(toSubscriptionErrorMessage(requestError));
      }
      return null;
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [isNativeRuntime, options.appUserId, refreshServerSubscription]);

  const purchase = useCallback(
    async (packageId?: string) => {
      if (!isNativeRuntime) {
        throw new Error("결제는 iOS/Android 앱에서만 지원됩니다.");
      }

      setError(null);

      const nextPackages = packages.length > 0 ? packages : await getPackages();
      if (mountedRef.current && packages.length === 0) {
        setPackages(nextPackages);
      }

      const target =
        (packageId
          ? nextPackages.find((candidate) => candidate.identifier === packageId)
          : nextPackages[0]) || null;

      if (!target) {
        throw new Error("결제 가능한 상품을 찾을 수 없습니다.");
      }

      try {
        await configureRevenueCat(options.appUserId);
        const nextInfo = await purchasePackage(target);
        if (mountedRef.current) {
          setCustomerInfo(nextInfo);
          setLastUpdatedAt(Date.now());
        }
        await refreshServerEntitlements();
        return nextInfo;
      } catch (requestError) {
        const nextError = toSubscriptionErrorMessage(requestError);
        if (mountedRef.current) {
          setError(nextError);
        }
        throw new Error(nextError);
      }
    },
    [isNativeRuntime, options.appUserId, packages, refreshServerEntitlements],
  );

  const restore = useCallback(async () => {
    if (!isNativeRuntime) {
      throw new Error("구매 복원은 iOS/Android 앱에서만 지원됩니다.");
    }

    setError(null);
    try {
      await configureRevenueCat(options.appUserId);
      const nextInfo = await restorePurchases();
      if (mountedRef.current) {
        setCustomerInfo(nextInfo);
        setLastUpdatedAt(Date.now());
      }
      await refreshServerEntitlements();
      return nextInfo;
    } catch (requestError) {
      const nextError = toSubscriptionErrorMessage(requestError);
      if (mountedRef.current) {
        setError(nextError);
      }
      throw new Error(nextError);
    }
  }, [isNativeRuntime, options.appUserId, refreshServerEntitlements]);

  useEffect(() => {
    mountedRef.current = true;
    let detachListener: (() => Promise<void>) | null = null;

    const bootstrap = async () => {
      await refresh();
      if (!isNativeRuntime) {
        return;
      }

      try {
        detachListener = await addCustomerInfoUpdateListener((nextInfo) => {
          if (!mountedRef.current) return;
          setCustomerInfo(nextInfo);
          setLastUpdatedAt(Date.now());
        });
      } catch (requestError) {
        if (mountedRef.current) {
          setError(toSubscriptionErrorMessage(requestError));
        }
      }
    };

    void bootstrap();

    return () => {
      mountedRef.current = false;
      if (detachListener) {
        void detachListener();
      }
    };
  }, [isNativeRuntime, refresh]);

  const serverIsPro = serverSubscription?.isPro ?? false;
  const serverSource = serverSubscription?.source ?? "none";
  const serverExpiresAt = serverSubscription?.expiresAt ?? null;

  return {
    loading,
    isNativeRuntime,
    isPro,
    serverIsPro,
    serverSource,
    serverExpiresAt,
    customerInfo,
    packages,
    entitlementId,
    error,
    lastUpdatedAt,
    serverSubscription,
    refresh,
    refreshServerSubscription,
    refreshServerEntitlements,
    purchase,
    restore,
  };
}
