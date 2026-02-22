import React, { useEffect, useMemo, useState } from "react";
import { DEV_IAP_ENABLED } from "../../config/access";
import { useAuth } from "../auth/AuthProvider";
import { useEntitlements } from "../entitlements/EntitlementsProvider";
import { useIap } from "../iap/IapProvider";
import { refreshMyEntitlementsState } from "../../lib/api";
import { PRIVACY_EXTERNAL_URL, TERMS_EXTERNAL_URL } from "../../config/legal";
import { openSubscriptionManagement } from "../../lib/iap";
import { trackEvent } from "../../lib/analytics";
import { openExternal } from "../../lib/linking/openExternal";
import { useExperiment } from "../../state/experiments";
import {
  normalizePaywallVariantConfig,
  sortByPreferredPlan,
} from "./paywallExperiment";

interface PaywallProps {
  onLoginClick?: () => void;
  onSignupClick?: () => void;
  onActivateDevPremium?: () => Promise<void>;
  devActionPending?: boolean;
  devActionError?: string | null;
}

function toActionMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    if (/cancel/i.test(error.message)) {
      return "결제가 취소되었습니다.";
    }
    return error.message;
  }
  return "결제 처리 중 오류가 발생했습니다.";
}

function openLegalDestination(path: string, externalUrl?: string) {
  const target = externalUrl?.trim();
  if (target) {
    void openExternal(target);
    return;
  }

  if (typeof window !== "undefined") {
    window.location.assign(path);
  }
}

export function Paywall({
  onLoginClick,
  onSignupClick,
  onActivateDevPremium,
  devActionPending = false,
  devActionError = null,
}: PaywallProps) {
  const { variant, config: rawVariantConfig } = useExperiment("paywall_v1");
  const { isAuthenticated } = useAuth();
  const { refreshEntitlements } = useEntitlements();
  const {
    isFeatureEnabled,
    isNativeRuntime,
    isConfigured,
    missingKeyName,
    entitlementState,
    packages,
    loadingPackages,
    error,
    refreshPackages,
    refreshEntitlementState,
    purchase,
    restorePurchases,
    clearError,
  } = useIap();

  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isManaging, setIsManaging] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionInfo, setActionInfo] = useState<string | null>(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const variantConfig = useMemo(
    () => normalizePaywallVariantConfig(rawVariantConfig),
    [rawVariantConfig],
  );
  const orderedPackages = useMemo(
    () =>
      sortByPreferredPlan(
        packages,
        variantConfig.defaultPlan,
        (pkg) => [pkg.id, pkg.title, pkg.description, pkg.productId, pkg.period].join(" "),
      ),
    [packages, variantConfig.defaultPlan],
  );
  const primaryPackageId = orderedPackages[0]?.id ?? null;
  const containerClass =
    variantConfig.layout === "editorial"
      ? "rounded-sm border border-white/35 bg-gradient-to-b from-white/10 via-black/80 to-black/70 p-5"
      : "rounded-sm border border-white/20 bg-black/70 p-5";

  const canLoadNativeStore = useMemo(
    () => isFeatureEnabled && isNativeRuntime && isConfigured,
    [isConfigured, isFeatureEnabled, isNativeRuntime],
  );
  const canRunNativeActions = canLoadNativeStore;

  useEffect(() => {
    void trackEvent("paywall_view", {
      source: "cinema_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
    });
    void trackEvent("purchase_paywall_view", {
      source: "cinema_screen",
      isAuthenticated,
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
    });
  }, [isAuthenticated, variant]);

  useEffect(() => {
    if (!isAuthenticated) {
      setActionError(null);
      setActionInfo(null);
      return;
    }

    if (!canLoadNativeStore) {
      return;
    }

    void refreshPackages();
    void refreshEntitlementState();
  }, [canLoadNativeStore, isAuthenticated, refreshEntitlementState, refreshPackages]);

  useEffect(() => {
    if (!isAuthenticated || !canLoadNativeStore || entitlementState.active || checkingServer) {
      return;
    }

    let cancelled = false;
    setCheckingServer(true);

    void refreshMyEntitlementsState()
      .then(async (state) => {
        if (cancelled) return;
        if (state.isActive) {
          await refreshEntitlements({ force: true });
          setActionInfo("구독 상태를 갱신했습니다.");
        }
      })
      .catch(() => null)
      .finally(() => {
        if (cancelled) return;
        setCheckingServer(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    canLoadNativeStore,
    checkingServer,
    entitlementState.active,
    isAuthenticated,
    refreshEntitlements,
  ]);

  const handlePurchase = async (packageId: string) => {
    setActionError(null);
    setActionInfo(null);
    clearError();
    setActivePackageId(packageId);
    void trackEvent("purchase_start", {
      source: "cinema_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
      packageId,
    });
    void trackEvent("paywall_purchase_click", {
      source: "cinema_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
      packageId,
    });
    try {
      const nextState = await purchase(packageId);
      const serverState = await refreshMyEntitlementsState();
      await refreshEntitlements({ force: true });
      await refreshEntitlementState();
      if (nextState.active || serverState.isActive) {
        setActionInfo("구독이 활성화되었습니다.");
        void trackEvent("purchase_success", {
          source: "revenuecat",
          packageId,
          experimentKey: "paywall_v1",
          variant: variant ?? "control",
        });
        void trackEvent("paywall_purchase_success", {
          source: "cinema_screen",
          packageId,
          experimentKey: "paywall_v1",
          variant: variant ?? "control",
        });
      } else {
        setActionInfo("결제 상태를 확인했습니다.");
      }
    } catch (requestError) {
      void trackEvent("purchase_fail", {
        source: "cinema_screen",
        experimentKey: "paywall_v1",
        variant: variant ?? "control",
        packageId,
        errorCode: requestError instanceof Error ? requestError.name : "unknown",
      });
      setActionError(toActionMessage(requestError));
    } finally {
      setActivePackageId(null);
    }
  };

  const handleRestore = async () => {
    setActionError(null);
    setActionInfo(null);
    clearError();
    setIsRestoring(true);
    void trackEvent("restore_start", {
      source: "cinema_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
    });
    try {
      const nextState = await restorePurchases();
      const serverState = await refreshMyEntitlementsState();
      await refreshEntitlements({ force: true });
      await refreshEntitlementState();
      if (nextState.active || serverState.isActive) {
        setActionInfo("구독 복원이 완료되었습니다.");
        void trackEvent("paywall_restore_success", {
          source: "cinema_screen",
          experimentKey: "paywall_v1",
          variant: variant ?? "control",
        });
      } else {
        setActionInfo("복원 가능한 구독 내역이 없습니다.");
      }
    } catch (requestError) {
      void trackEvent("restore_fail", {
        source: "cinema_screen",
        experimentKey: "paywall_v1",
        variant: variant ?? "control",
        errorCode: requestError instanceof Error ? requestError.name : "unknown",
      });
      setActionError(toActionMessage(requestError));
    } finally {
      setIsRestoring(false);
    }
  };

  const handleManage = async () => {
    setActionError(null);
    setActionInfo(null);
    setIsManaging(true);
    try {
      await openSubscriptionManagement();
    } catch (requestError) {
      setActionError(toActionMessage(requestError));
    } finally {
      setIsManaging(false);
    }
  };

  return (
    <div className={containerClass}>
      <p className="font-['Cinzel:Regular',sans-serif] text-[18px] text-white">
        {variantConfig.headline}
      </p>
      <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[12px] leading-[20px] text-white/75">
        {variantConfig.subhead}
      </p>

      {!isAuthenticated && (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onLoginClick}
            aria-label="로그인하기"
            className="h-10 flex-1 rounded-sm border border-white/35 text-[12px] text-white"
          >
            로그인
          </button>
          <button
            type="button"
            onClick={onSignupClick}
            aria-label="회원가입하기"
            className="h-10 flex-1 rounded-sm bg-white text-[12px] text-black"
          >
            회원가입
          </button>
        </div>
      )}

      {isAuthenticated && (
        <div className="mt-4 flex flex-col gap-2">
          {entitlementState.active ? (
            <p className="rounded-sm border border-emerald-300/35 bg-emerald-500/10 px-3 py-2 font-['Inter:Regular',sans-serif] text-[11px] text-emerald-200/95">
              현재 구독이 활성 상태입니다.
            </p>
          ) : null}

          {!isFeatureEnabled && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              구독 결제 기능이 현재 비활성화되어 있습니다.
            </p>
          )}

          {isFeatureEnabled && !isNativeRuntime && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              웹에서는 결제가 지원되지 않습니다. 앱(iOS/Android)에서 구독을 진행해주세요.
            </p>
          )}

          {isFeatureEnabled && isNativeRuntime && !isConfigured && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-yellow-200/90">
              {missingKeyName
                ? `스토어 상품 설정이 필요합니다. ${missingKeyName} 값을 확인해주세요.`
                : "스토어 상품 설정이 필요합니다."}
            </p>
          )}

          {canLoadNativeStore && loadingPackages && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              상품 정보를 불러오는 중입니다...
            </p>
          )}

          {canLoadNativeStore && !loadingPackages && !entitlementState.active && checkingServer && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              구독 상태 확인 중...
            </p>
          )}

          {canLoadNativeStore && !loadingPackages && packages.length === 0 && (
            <div className="rounded-sm border border-yellow-300/30 bg-yellow-500/10 p-3">
              <p className="font-['Inter:Regular',sans-serif] text-[11px] text-yellow-200/90">
                현재 표시할 스토어 패키지가 없습니다. RevenueCat Offering 설정을 확인해주세요.
              </p>
              <button
                type="button"
                onClick={() => void refreshPackages()}
                className="mt-2 h-8 rounded-sm border border-yellow-200/45 px-3 text-[11px] text-yellow-100"
              >
                다시 시도
              </button>
            </div>
          )}

          {canLoadNativeStore &&
            orderedPackages.map((pkg) => {
              const isPrimary = pkg.id === primaryPackageId;
              return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => void handlePurchase(pkg.id)}
                disabled={!!activePackageId || isRestoring || isManaging}
                className={`h-12 rounded-sm px-3 text-left text-[12px] text-white disabled:opacity-60 ${
                  isPrimary
                    ? "border border-white/70 bg-white/10"
                    : "border border-white/35"
                }`}
                aria-label={`${pkg.title} ${variantConfig.cta}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{pkg.title}</span>
                  <span className="shrink-0 text-white/80">{pkg.priceString || "상품"}</span>
                </div>
                <div className="mt-1 text-[10px] text-white/45 truncate">
                  {activePackageId === pkg.id ? "결제 처리 중..." : pkg.description || pkg.productId}
                </div>
              </button>
              );
            })}

          <button
            type="button"
            onClick={() => void handleRestore()}
            disabled={!canRunNativeActions || isRestoring || isManaging || !!activePackageId}
            aria-label="구매 복원"
            className="h-10 rounded-sm border border-white/35 text-[12px] text-white disabled:opacity-60"
          >
            {isRestoring ? "복원 중..." : "구매 복원"}
          </button>

          <button
            type="button"
            onClick={() => void handleManage()}
            disabled={!canRunNativeActions || isRestoring || isManaging || !!activePackageId}
            aria-label="구독 관리"
            className="h-10 rounded-sm border border-white/35 text-[12px] text-white disabled:opacity-60"
          >
            {isManaging ? "열는 중..." : "구독 관리"}
          </button>

          <div className="mt-1 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                openLegalDestination("/terms", TERMS_EXTERNAL_URL);
              }}
              className="text-[11px] text-white/60 underline underline-offset-4"
              aria-label="약관 열기"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => {
                openLegalDestination("/privacy", PRIVACY_EXTERNAL_URL);
              }}
              className="text-[11px] text-white/60 underline underline-offset-4"
              aria-label="개인정보처리방침 열기"
            >
              Privacy
            </button>
          </div>
          <p className="font-['Inter:Regular',sans-serif] text-[10px] leading-[16px] text-white/50">
            구독은 자동 갱신되며, 해지 및 관리는 iOS/Android 계정 설정의 구독 관리 메뉴에서 진행할 수 있습니다.
          </p>

          {DEV_IAP_ENABLED && onActivateDevPremium && (
            <button
              type="button"
              onClick={() => void onActivateDevPremium()}
              disabled={devActionPending}
              aria-label="개발용 프리미엄 활성화"
              className="h-10 rounded-sm border border-emerald-400/45 text-[12px] text-emerald-300 disabled:opacity-60"
            >
              {devActionPending ? "처리 중..." : "DEV: Activate Premium (bypass)"}
            </button>
          )}

          {(error || actionError || devActionError) && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-red-300/95">
              {actionError ?? error ?? devActionError}
            </p>
          )}

          {actionInfo && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-emerald-300/95">
              {actionInfo}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
