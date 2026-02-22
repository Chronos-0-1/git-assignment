import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "../auth/AuthProvider";
import {
  getIapAdapter,
  getIapMissingKeyNameForCurrentPlatform,
  isIapFeatureEnabled,
  isIapReadyForCurrentPlatform,
  isNativeIapRuntimeSupported,
} from "../../lib/iap/adapter";
import type { EntitlementState, OfferingPackage } from "../../lib/iap/types";

const DEFAULT_ENTITLEMENT_STATE: EntitlementState = {
  active: false,
  expiresAt: null,
  productId: null,
  store: null,
  managementUrl: null,
};

interface IapContextValue {
  isFeatureEnabled: boolean;
  isNativeRuntime: boolean;
  isConfigured: boolean;
  missingKeyName: string | null;
  entitlementState: EntitlementState;
  packages: OfferingPackage[];
  loadingState: boolean;
  loadingPackages: boolean;
  error: string | null;
  refreshEntitlementState: () => Promise<EntitlementState>;
  refreshPackages: () => Promise<OfferingPackage[]>;
  purchase: (packageId: string) => Promise<EntitlementState>;
  restorePurchases: () => Promise<EntitlementState>;
  clearError: () => void;
}

const IapContext = createContext<IapContextValue | null>(null);

function toIapErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "구독 결제를 처리하지 못했습니다.";
}

export function IapProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const adapter = useMemo(() => getIapAdapter(), []);

  const [entitlementState, setEntitlementState] = useState<EntitlementState>(
    DEFAULT_ENTITLEMENT_STATE,
  );
  const [packages, setPackages] = useState<OfferingPackage[]>([]);
  const [loadingState, setLoadingState] = useState(false);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef<EntitlementState>(DEFAULT_ENTITLEMENT_STATE);

  useEffect(() => {
    stateRef.current = entitlementState;
  }, [entitlementState]);

  const isFeatureEnabled = isIapFeatureEnabled();
  const isNativeRuntime = isNativeIapRuntimeSupported();
  const isConfigured = isIapReadyForCurrentPlatform();
  const missingKeyName = getIapMissingKeyNameForCurrentPlatform();

  const resetLocalState = useCallback(() => {
    setEntitlementState(DEFAULT_ENTITLEMENT_STATE);
    setPackages([]);
  }, []);

  const ensureInitialized = useCallback(async () => {
    await adapter.init(user?.id);
  }, [adapter, user?.id]);

  const refreshEntitlementState = useCallback(async () => {
    if (!isFeatureEnabled || !isNativeRuntime) {
      setEntitlementState(DEFAULT_ENTITLEMENT_STATE);
      return DEFAULT_ENTITLEMENT_STATE;
    }

    if (!isConfigured) {
      const message = missingKeyName
        ? `Missing required key: ${missingKeyName}`
        : "스토어 결제 환경설정이 필요합니다.";
      setError(message);
      setEntitlementState(DEFAULT_ENTITLEMENT_STATE);
      return DEFAULT_ENTITLEMENT_STATE;
    }

    setLoadingState(true);
    setError(null);
    try {
      await ensureInitialized();
      const next = await adapter.getEntitlementState();
      setEntitlementState(next);
      return next;
    } catch (requestError) {
      setError(toIapErrorMessage(requestError));
      return stateRef.current;
    } finally {
      setLoadingState(false);
    }
  }, [
    adapter,
    ensureInitialized,
    isConfigured,
    isFeatureEnabled,
    isNativeRuntime,
    missingKeyName,
  ]);

  const refreshPackages = useCallback(async () => {
    if (!isFeatureEnabled || !isNativeRuntime) {
      setPackages([]);
      return [];
    }

    if (!isConfigured) {
      const message = missingKeyName
        ? `Missing required key: ${missingKeyName}`
        : "스토어 결제 환경설정이 필요합니다.";
      setError(message);
      setPackages([]);
      return [];
    }

    setLoadingPackages(true);
    setError(null);
    try {
      await ensureInitialized();
      const next = await adapter.getPackages();
      setPackages(next);
      return next;
    } catch (requestError) {
      setError(toIapErrorMessage(requestError));
      return [];
    } finally {
      setLoadingPackages(false);
    }
  }, [
    adapter,
    ensureInitialized,
    isConfigured,
    isFeatureEnabled,
    isNativeRuntime,
    missingKeyName,
  ]);

  const purchase = useCallback(
    async (packageId: string) => {
      if (!isFeatureEnabled || !isNativeRuntime) {
        throw new Error("결제는 iOS/Android 앱에서만 지원됩니다.");
      }

      if (!isConfigured) {
        throw new Error(
          missingKeyName
            ? `Missing required key: ${missingKeyName}`
            : "스토어 결제 환경설정이 필요합니다.",
        );
      }

      setError(null);
      await ensureInitialized();
      const next = await adapter.purchase(packageId);
      setEntitlementState(next);
      return next;
    },
    [
      adapter,
      ensureInitialized,
      isConfigured,
      isFeatureEnabled,
      isNativeRuntime,
      missingKeyName,
    ],
  );

  const restorePurchases = useCallback(async () => {
    if (!isFeatureEnabled || !isNativeRuntime) {
      throw new Error("구매 복원은 iOS/Android 앱에서만 지원됩니다.");
    }

    if (!isConfigured) {
      throw new Error(
        missingKeyName
          ? `Missing required key: ${missingKeyName}`
          : "스토어 결제 환경설정이 필요합니다.",
      );
    }

    setError(null);
    await ensureInitialized();
    const next = await adapter.restore();
    setEntitlementState(next);
    return next;
  }, [
    adapter,
    ensureInitialized,
    isConfigured,
    isFeatureEnabled,
    isNativeRuntime,
    missingKeyName,
  ]);

  useEffect(() => {
    let cancelled = false;

    if (!isFeatureEnabled || !isNativeRuntime) {
      setError(null);
      resetLocalState();
      return;
    }

    if (!isConfigured) {
      const message = missingKeyName
        ? `Missing required key: ${missingKeyName}`
        : "스토어 결제 환경설정이 필요합니다.";
      setError(message);
      resetLocalState();
      return;
    }

    const bootstrap = async () => {
      try {
        await ensureInitialized();
        const [nextState, nextPackages] = await Promise.all([
          adapter.getEntitlementState(),
          adapter.getPackages(),
        ]);

        if (cancelled) return;
        setEntitlementState(nextState);
        setPackages(nextPackages);
        setError(null);
      } catch (requestError) {
        if (cancelled) return;
        setError(toIapErrorMessage(requestError));
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [
    adapter,
    ensureInitialized,
    isConfigured,
    isFeatureEnabled,
    isNativeRuntime,
    missingKeyName,
    resetLocalState,
    user?.id,
  ]);

  useEffect(() => {
    let cancelled = false;
    let detachListener: (() => Promise<void>) | null = null;

    if (!adapter.setCustomerInfoListener) {
      return () => {};
    }

    if (!isFeatureEnabled || !isNativeRuntime || !isConfigured) {
      return () => {};
    }

    const attachListener = async () => {
      try {
        await ensureInitialized();
        detachListener = await adapter.setCustomerInfoListener?.((next) => {
          if (cancelled) return;
          setEntitlementState(next);
        }) ?? null;
      } catch (requestError) {
        if (cancelled) return;
        setError(toIapErrorMessage(requestError));
      }
    };

    void attachListener();

    return () => {
      cancelled = true;
      if (detachListener) {
        void detachListener();
      }
    };
  }, [
    adapter,
    ensureInitialized,
    isConfigured,
    isFeatureEnabled,
    isNativeRuntime,
    user?.id,
  ]);

  const value = useMemo<IapContextValue>(
    () => ({
      isFeatureEnabled,
      isNativeRuntime,
      isConfigured,
      missingKeyName,
      entitlementState,
      packages,
      loadingState,
      loadingPackages,
      error,
      refreshEntitlementState,
      refreshPackages,
      purchase,
      restorePurchases,
      clearError: () => setError(null),
    }),
    [
      entitlementState,
      error,
      isConfigured,
      isFeatureEnabled,
      isNativeRuntime,
      loadingPackages,
      loadingState,
      missingKeyName,
      packages,
      purchase,
      refreshEntitlementState,
      refreshPackages,
      restorePurchases,
    ],
  );

  return <IapContext.Provider value={value}>{children}</IapContext.Provider>;
}

export function useIap() {
  const context = useContext(IapContext);
  if (!context) {
    throw new Error("useIap must be used within IapProvider.");
  }
  return context;
}
