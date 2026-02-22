import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../features/auth/AuthProvider";
import { useSubscription } from "../state/subscription";
import { openSubscriptionManagement } from "../lib/iap";
import { trackEvent } from "../lib/analytics";
import { useExperiment } from "../state/experiments";
import {
  normalizePaywallVariantConfig,
  sortByPreferredPlan,
} from "../features/paywall/paywallExperiment";

interface PaywallProps {
  onLoginClick?: () => void;
  onSignupClick?: () => void;
  purchaseDisabled?: boolean;
}

function toActionMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    if (/cancel/i.test(error.message)) {
      return "결제가 취소되었습니다.";
    }
    return error.message;
  }
  return "구독 처리 중 오류가 발생했습니다.";
}

export function Paywall({
  onLoginClick,
  onSignupClick,
  purchaseDisabled = false,
}: PaywallProps) {
  const { variant, config: rawVariantConfig } = useExperiment("paywall_v1");
  const { user, isAuthenticated } = useAuth();
  const {
    loading,
    isNativeRuntime,
    isPro,
    packages,
    error,
    purchase,
    restore,
    refreshServerEntitlements,
    serverSubscription,
  } = useSubscription({
    appUserId: user?.id,
  });

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [openingManage, setOpeningManage] = useState(false);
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
        (pkg) =>
          [
            pkg.identifier,
            pkg.product.title,
            pkg.product.description,
            pkg.product.identifier,
            pkg.packageType,
          ]
            .filter(Boolean)
            .join(" "),
      ),
    [packages, variantConfig.defaultPlan],
  );
  const hasPackage = useMemo(() => orderedPackages.length > 0, [orderedPackages.length]);
  const primaryPackageId = orderedPackages[0]?.identifier ?? null;
  const containerClass =
    variantConfig.layout === "editorial"
      ? "rounded-sm border border-white/35 bg-gradient-to-b from-white/10 via-black/80 to-black/70 p-5"
      : "rounded-sm border border-white/20 bg-black/70 p-5";

  useEffect(() => {
    void trackEvent("paywall_view", {
      source: "subscribe_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
    });
    void trackEvent("purchase_paywall_view", {
      source: "subscribe_screen",
      isAuthenticated,
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
    });
  }, [isAuthenticated, variant]);

  useEffect(() => {
    if (!isAuthenticated || !isNativeRuntime || loading || isPro || checkingServer) {
      return;
    }

    let cancelled = false;
    setCheckingServer(true);
    void refreshServerEntitlements()
      .catch(() => null)
      .finally(() => {
        if (cancelled) return;
        setCheckingServer(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    checkingServer,
    isAuthenticated,
    isNativeRuntime,
    isPro,
    loading,
    refreshServerEntitlements,
  ]);

  const handlePurchase = async (packageId?: string) => {
    if (purchaseDisabled) {
      setActionError("현재 결제/구독 기능이 점검 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }

    setActionMessage(null);
    setActionError(null);
    setActivePackageId(packageId ?? "__default__");
    void trackEvent("purchase_start", {
      source: "subscribe_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
      packageId: packageId ?? null,
    });
    void trackEvent("paywall_purchase_click", {
      source: "subscribe_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
      packageId: packageId ?? null,
    });
    try {
      const nextInfo = await purchase(packageId);
      const entitlementId = import.meta.env.VITE_RC_ENTITLEMENT_ID?.trim() || "premium";
      const nextEntitlement = nextInfo?.entitlements?.active?.[entitlementId];
      if (nextEntitlement?.isActive) {
        setActionMessage("구독이 활성화되었습니다.");
        void trackEvent("purchase_success", {
          source: "revenuecat",
          packageId: packageId ?? null,
          experimentKey: "paywall_v1",
          variant: variant ?? "control",
        });
        void trackEvent("paywall_purchase_success", {
          source: "subscribe_screen",
          packageId: packageId ?? null,
          experimentKey: "paywall_v1",
          variant: variant ?? "control",
        });
      } else {
        setActionMessage("결제 상태를 확인했습니다.");
      }
    } catch (requestError) {
      void trackEvent("purchase_fail", {
        source: "subscribe_screen",
        experimentKey: "paywall_v1",
        variant: variant ?? "control",
        packageId: packageId ?? null,
        errorCode: requestError instanceof Error ? requestError.name : "unknown",
      });
      setActionError(toActionMessage(requestError));
    } finally {
      setActivePackageId(null);
    }
  };

  const handleRestore = async () => {
    if (purchaseDisabled) {
      setActionError("현재 결제/구독 기능이 점검 중입니다. 잠시 후 다시 시도해주세요.");
      return;
    }

    setActionMessage(null);
    setActionError(null);
    setRestoring(true);
    void trackEvent("restore_start", {
      source: "subscribe_screen",
      experimentKey: "paywall_v1",
      variant: variant ?? "control",
    });
    try {
      const nextInfo = await restore();
      const refreshed = await refreshServerEntitlements();
      const entitlementId = import.meta.env.VITE_RC_ENTITLEMENT_ID?.trim() || "premium";
      const nextEntitlement = nextInfo?.entitlements?.active?.[entitlementId];
      const unlocked = Boolean(nextEntitlement?.isActive) || Boolean(refreshed?.isPro);
      if (unlocked) {
        setActionMessage("구매 복원이 완료되었습니다.");
        void trackEvent("paywall_restore_success", {
          source: "subscribe_screen",
          experimentKey: "paywall_v1",
          variant: variant ?? "control",
        });
      } else {
        await refreshServerEntitlements();
        setActionMessage("복원 가능한 구독 내역이 없습니다.");
      }
    } catch (requestError) {
      void trackEvent("restore_fail", {
        source: "subscribe_screen",
        experimentKey: "paywall_v1",
        variant: variant ?? "control",
        errorCode: requestError instanceof Error ? requestError.name : "unknown",
      });
      setActionError(toActionMessage(requestError));
    } finally {
      setRestoring(false);
    }
  };

  const handleManage = async () => {
    setActionMessage(null);
    setActionError(null);
    setOpeningManage(true);
    try {
      await openSubscriptionManagement();
    } catch (requestError) {
      setActionError(toActionMessage(requestError));
    } finally {
      setOpeningManage(false);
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

      {!isAuthenticated ? (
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
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          {isPro ? (
            <p className="rounded-sm border border-emerald-300/35 bg-emerald-500/10 px-3 py-2 font-['Inter:Regular',sans-serif] text-[11px] text-emerald-200/95">
              현재 구독이 활성 상태입니다.
            </p>
          ) : null}

          {!isNativeRuntime ? (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              웹에서는 결제가 지원되지 않습니다. 앱(iOS/Android)에서 구독을 진행해주세요.
            </p>
          ) : null}

          {isNativeRuntime && loading ? (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              구독 정보를 불러오는 중입니다...
            </p>
          ) : null}

          {isNativeRuntime && !loading && !isPro && checkingServer ? (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
              구독 상태 확인 중...
            </p>
          ) : null}

          {isNativeRuntime && !loading && !isPro && serverSubscription?.throttled ? (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-white/45">
              잠시 후 다시 상태를 확인해 주세요.
            </p>
          ) : null}

          {isNativeRuntime && !loading && !hasPackage ? (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-yellow-200/90">
              현재 표시할 구독 상품이 없습니다. RevenueCat Offering 설정을 확인해주세요.
            </p>
          ) : null}

          {isNativeRuntime
            ? orderedPackages.map((pkg) => {
                const isPrimary = pkg.identifier === primaryPackageId;
                return (
                <button
                  key={pkg.identifier}
                  type="button"
                  aria-label={`${pkg.product.title ?? pkg.identifier} ${variantConfig.cta}`}
                  disabled={purchaseDisabled || !!activePackageId || restoring || openingManage}
                  onClick={() => void handlePurchase(pkg.identifier)}
                  className={`h-12 rounded-sm px-3 text-left text-[12px] text-white disabled:opacity-60 ${
                    isPrimary
                      ? "border border-white/70 bg-white/10"
                      : "border border-white/35"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">{pkg.product.title || pkg.identifier}</span>
                    <span className="shrink-0 text-white/80">{pkg.product.priceString || "상품"}</span>
                  </div>
                  <div className="mt-1 truncate text-[10px] text-white/45">
                    {activePackageId === pkg.identifier
                      ? "결제 처리 중..."
                      : isPrimary
                        ? `${variantConfig.cta} · ${pkg.product.description || pkg.product.identifier}`
                        : pkg.product.description || pkg.product.identifier}
                  </div>
                </button>
                );
              })
            : null}

          <button
            type="button"
            onClick={() => void handleRestore()}
            disabled={
              purchaseDisabled ||
              !isNativeRuntime ||
              restoring ||
              openingManage ||
              !!activePackageId
            }
            aria-label="구매 복원"
            className="h-10 rounded-sm border border-white/35 text-[12px] text-white disabled:opacity-60"
          >
            {restoring ? "복원 중..." : "구매 복원"}
          </button>

          <button
            type="button"
            onClick={() => void handleManage()}
            disabled={!isNativeRuntime || restoring || openingManage || !!activePackageId}
            aria-label="구독 관리"
            className="h-10 rounded-sm border border-white/35 text-[12px] text-white disabled:opacity-60"
          >
            {openingManage ? "열는 중..." : "구독 관리"}
          </button>

          {purchaseDisabled && (
            <p className="font-['Inter:Regular',sans-serif] text-[11px] text-yellow-200/90">
              현재 결제/구독 기능이 점검 중입니다. 잠시 후 다시 시도해주세요.
            </p>
          )}
        </div>
      )}

      {(error || actionError) && (
        <p className="mt-2 font-['Inter:Regular',sans-serif] text-[11px] text-red-300/95">
          {actionError ?? error}
        </p>
      )}

      {actionMessage && (
        <p className="mt-2 font-['Inter:Regular',sans-serif] text-[11px] text-emerald-300/95">
          {actionMessage}
        </p>
      )}
    </div>
  );
}
