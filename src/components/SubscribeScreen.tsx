import React from "react";
import { Paywall } from "./Paywall";
import { useIap } from "../features/iap/IapProvider";

interface SubscribeScreenProps {
  onRequestLogin?: () => void;
  onRequestSignup?: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
  purchaseDisabled?: boolean;
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("ko-KR");
}

export function SubscribeScreen({
  onRequestLogin,
  onRequestSignup,
  onOpenPrivacy,
  onOpenTerms,
  purchaseDisabled = false,
}: SubscribeScreenProps) {
  const { entitlementState } = useIap();
  const expiresDateLabel = formatDate(entitlementState.expiresAt);

  return (
    <div className="px-6 pb-24 pt-8">
      <p className="font-['Cinzel:Regular',sans-serif] text-[28px] text-white">ARTE SUBSCRIBE</p>
      <p className="mt-3 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/75">
        프리미엄 구독으로 심층 아티클과 큐레이션 콘텐츠를 열람하세요.
      </p>

      <div className="mt-5 rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <p className="font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.14em] text-white/45">
          Subscription Status
        </p>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[14px] text-white">
          {entitlementState.active ? "구독 활성" : "구독 비활성"}
        </p>
        {entitlementState.active && expiresDateLabel ? (
          <p className="mt-1 font-['Inter:Regular',sans-serif] text-[12px] text-white/60">
            만료 예정일: {expiresDateLabel}
          </p>
        ) : null}
        {entitlementState.active && entitlementState.productId ? (
          <p className="mt-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/45">
            상품: {entitlementState.productId}
          </p>
        ) : null}
      </div>

      <div className="mt-6">
        <Paywall
          onLoginClick={onRequestLogin}
          onSignupClick={onRequestSignup}
          purchaseDisabled={purchaseDisabled}
        />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenTerms}
          className="text-[12px] text-white/60 underline underline-offset-4"
          aria-label="약관 열기"
        >
          Terms
        </button>
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="text-[12px] text-white/60 underline underline-offset-4"
          aria-label="개인정보처리방침 열기"
        >
          Privacy
        </button>
      </div>
    </div>
  );
}
