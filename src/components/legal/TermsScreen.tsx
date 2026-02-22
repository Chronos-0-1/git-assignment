import React from "react";
import { TERMS_EXTERNAL_URL } from "../../config/legal";
import { openExternal } from "../../lib/linking/openExternal";
import { LegalPageLayout } from "./LegalPageLayout";

export function TermsScreen() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle="아래 내용은 템플릿입니다. 실제 서비스 이용약관으로 교체해주세요."
      lastUpdated="2026-02-15"
    >
      <section>
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">1. 서비스 이용</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          사용자는 본 서비스의 정책과 관련 법령을 준수해야 하며, 서비스 안정성을 해치는 행위를
          해서는 안 됩니다.
        </p>
      </section>

      <section>
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">2. 구독 결제</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          디지털 콘텐츠 구독은 앱 스토어 정책에 따라 인앱결제(IAP)로 처리됩니다. 결제/환불 규정은
          각 스토어 약관을 따릅니다.
        </p>
      </section>

      <section>
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">3. 계정 및 해지</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          앱 내 계정 삭제 기능으로 삭제를 시작할 수 있으며, 로그인 불가 상태에서는 웹 삭제 요청
          페이지를 이용할 수 있습니다.
        </p>
      </section>

      <section className="rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <p className="font-['Inter:Regular',sans-serif] text-[11px] leading-[18px] text-white/65">
          TODO: 법무 검토 후 최종 Terms 전문으로 교체
        </p>
        {TERMS_EXTERNAL_URL ? (
          <button
            type="button"
            aria-label="공식 Terms of Service 열기"
            onClick={() => {
              void openExternal(TERMS_EXTERNAL_URL);
            }}
            className="mt-3 h-9 rounded-sm border border-white/30 px-3 text-[11px] text-white"
          >
            공식 문서 열기
          </button>
        ) : null}
      </section>
    </LegalPageLayout>
  );
}
