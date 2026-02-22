import React from "react";
import { PRIVACY_EXTERNAL_URL } from "../../config/legal";
import { openExternal } from "../../lib/linking/openExternal";
import { LegalPageLayout } from "./LegalPageLayout";

export function PrivacyPolicyScreen() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      subtitle="아래 내용은 템플릿입니다. 실제 서비스 정책 문구로 교체해주세요."
      lastUpdated="2026-02-15"
    >
      <section>
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">1. 수집 정보</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          계정 운영을 위해 이메일, 세션 정보, 구독 권한 상태를 처리할 수 있습니다. 결제 검증에
          필요한 스토어 거래 식별자는 서버에서 최소 범위로 처리됩니다.
        </p>
      </section>

      <section>
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">2. 이용 목적</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          콘텐츠 제공, 구독 상태 확인, 고객 문의 대응, 서비스 품질 개선을 위해 정보를 사용합니다.
        </p>
      </section>

      <section>
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">3. 보관 및 삭제</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          앱 내 계정 삭제 기능 또는 웹 기반 삭제 요청 경로를 통해 삭제 절차를 시작할 수 있습니다.
          법령상 보관 의무가 없는 데이터는 정책에 따라 정리합니다.
        </p>
      </section>

      <section className="rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <p className="font-['Inter:Regular',sans-serif] text-[11px] leading-[18px] text-white/65">
          TODO: 법무 검토 후 최종 Privacy Policy 전문으로 교체
        </p>
        {PRIVACY_EXTERNAL_URL ? (
          <button
            type="button"
            aria-label="공식 Privacy Policy 열기"
            onClick={() => {
              void openExternal(PRIVACY_EXTERNAL_URL);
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
