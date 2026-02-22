import React, { useState } from "react";
import type { AuthUserDTO } from "../lib/api";
import type { ContentWidth, MotionMode, ThemeMode } from "../lib/readingSettingsModel";

interface ReadingSettingsViewModel {
  fontScale: number;
  lineHeight: number;
  contentWidth: ContentWidth;
  theme: ThemeMode;
  motion: MotionMode;
  scenePanSpeed: number;
}

interface ProfileScreenProps {
  user: AuthUserDTO | null;
  isSubscriptionActive: boolean;
  subscriptionExpiresAt?: string | null;
  subscriptionProductId?: string | null;
  onLoginClick: () => void;
  onLogoutClick: () => Promise<void>;
  onOpenSubscribe: () => void;
  onOpenSaved: () => void;
  onOpenDeleteAccount: () => void;
  onSendEmailVerification?: () => Promise<void>;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
  onOpenSupport: () => void;
  onOpenAccountDeletionRequest: () => void;
  onOpenDebug?: () => void;
  analyticsOptOut?: boolean;
  onAnalyticsOptOutChange?: (next: boolean) => Promise<void>;
  personalizationOptOut?: boolean;
  onPersonalizationOptOutChange?: (next: boolean) => Promise<void>;
  onClearReadingHistory?: () => Promise<void>;
  onManageSubscriptionsClick?: () => Promise<void>;
  onRestorePurchasesClick?: () => Promise<void>;
  pushAvailable?: boolean;
  pushEnabled?: boolean;
  pushPermission?: "granted" | "denied" | "prompt" | "unavailable";
  onPushToggle?: (next: boolean) => Promise<void>;
  readingSettings?: ReadingSettingsViewModel;
  onReadingSettingsChange?: (patch: Partial<ReadingSettingsViewModel>) => void;
  onResetReadingSettings?: () => void;
}

export function ProfileScreen({
  user,
  isSubscriptionActive,
  subscriptionExpiresAt,
  subscriptionProductId,
  onLoginClick,
  onLogoutClick,
  onOpenSubscribe,
  onOpenSaved,
  onOpenDeleteAccount,
  onSendEmailVerification,
  onOpenPrivacy,
  onOpenTerms,
  onOpenSupport,
  onOpenAccountDeletionRequest,
  onOpenDebug,
  analyticsOptOut = false,
  onAnalyticsOptOutChange,
  personalizationOptOut = false,
  onPersonalizationOptOutChange,
  onClearReadingHistory,
  onManageSubscriptionsClick,
  onRestorePurchasesClick,
  pushAvailable = false,
  pushEnabled = false,
  pushPermission = "unavailable",
  onPushToggle,
  readingSettings,
  onReadingSettingsChange,
  onResetReadingSettings,
}: ProfileScreenProps) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionInfo, setActionInfo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const runAction = async (action: () => Promise<void>, successMessage?: string) => {
    setActionError(null);
    setActionInfo(null);
    setIsSubmitting(true);
    try {
      await action();
      if (successMessage) {
        setActionInfo(successMessage);
      }
    } catch (error) {
      if (error instanceof Error && error.message) {
        setActionError(error.message);
      } else {
        setActionError("요청 처리 중 오류가 발생했습니다.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const legalItems = [
    { key: "privacy", label: "Privacy Policy", onClick: onOpenPrivacy },
    { key: "terms", label: "Terms of Service", onClick: onOpenTerms },
    { key: "support", label: "Support", onClick: onOpenSupport },
    { key: "saved", label: "Saved Articles", onClick: onOpenSaved },
    { key: "deletion-web", label: "웹 계정삭제 요청", onClick: onOpenAccountDeletionRequest },
  ];

  if (onOpenDebug) {
    legalItems.push({ key: "debug", label: "Debug / Diagnostics", onClick: onOpenDebug });
  }

  const pushPermissionLabel =
    pushPermission === "granted"
      ? "허용"
      : pushPermission === "denied"
        ? "거부됨"
        : pushPermission === "prompt"
          ? "요청 필요"
          : "지원 안됨";
  const appVersion = import.meta.env.VITE_APP_VERSION?.trim() || "0.1.0";
  const appGitSha = import.meta.env.VITE_GIT_SHA?.trim();
  const appVersionLabel = appGitSha ? `${appVersion} (${appGitSha.slice(0, 7)})` : appVersion;

  const renderReadingSettingsSection =
    readingSettings && onReadingSettingsChange ? (
      <div className="mt-3 rounded-sm border border-white/12 bg-white/[0.02] px-3 py-3">
        <p className="font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
          Reading Settings
        </p>

        <div className="mt-3">
          <label
            htmlFor="reading-font-scale"
            className="flex items-center justify-between text-[12px] text-white/78"
          >
            <span>글꼴 크기</span>
            <span>{Math.round(readingSettings.fontScale * 100)}%</span>
          </label>
          <input
            id="reading-font-scale"
            aria-label="글꼴 크기 조절"
            type="range"
            min={0.9}
            max={1.3}
            step={0.05}
            value={readingSettings.fontScale}
            onChange={(event) => {
              const next = Number(event.currentTarget.value);
              onReadingSettingsChange({ fontScale: next });
            }}
            className="mt-1 w-full"
          />
        </div>

        <div className="mt-3">
          <label
            htmlFor="reading-line-height"
            className="flex items-center justify-between text-[12px] text-white/78"
          >
            <span>줄간격</span>
            <span>{readingSettings.lineHeight.toFixed(2)}</span>
          </label>
          <input
            id="reading-line-height"
            aria-label="줄간격 조절"
            type="range"
            min={1.5}
            max={2}
            step={0.05}
            value={readingSettings.lineHeight}
            onChange={(event) => {
              const next = Number(event.currentTarget.value);
              onReadingSettingsChange({ lineHeight: next });
            }}
            className="mt-1 w-full"
          />
        </div>

        <div className="mt-3">
          <p className="text-[11px] text-white/68">본문 폭</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              { value: "narrow", label: "좁게" },
              { value: "normal", label: "보통" },
              { value: "wide", label: "넓게" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={readingSettings.contentWidth === option.value}
                onClick={() =>
                  onReadingSettingsChange({
                    contentWidth: option.value as ContentWidth,
                  })
                }
                className={`h-9 rounded-sm border text-[11px] ${
                  readingSettings.contentWidth === option.value
                    ? "border-white/45 bg-white/12 text-white"
                    : "border-white/20 text-white/75"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <p className="text-[11px] text-white/68">테마</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              { value: "system", label: "시스템" },
              { value: "light", label: "라이트" },
              { value: "dark", label: "다크" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={readingSettings.theme === option.value}
                onClick={() =>
                  onReadingSettingsChange({
                    theme: option.value as ThemeMode,
                  })
                }
                className={`h-9 rounded-sm border text-[11px] ${
                  readingSettings.theme === option.value
                    ? "border-white/45 bg-white/12 text-white"
                    : "border-white/20 text-white/75"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <p className="text-[11px] text-white/68">Reduce Motion</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              { value: "system", label: "시스템" },
              { value: "reduce", label: "감소" },
              { value: "full", label: "전체" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={readingSettings.motion === option.value}
                onClick={() =>
                  onReadingSettingsChange({
                    motion: option.value as MotionMode,
                  })
                }
                className={`h-9 rounded-sm border text-[11px] ${
                  readingSettings.motion === option.value
                    ? "border-white/45 bg-white/12 text-white"
                    : "border-white/20 text-white/75"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-white/52">
            모션 감소를 켜면 전환/애니메이션 강도를 낮춰 GPU/배터리 부담을 줄입니다.
          </p>
        </div>

        <div className="mt-3">
          <label
            htmlFor="reading-scene-pan-speed"
            className="flex items-center justify-between text-[12px] text-white/78"
          >
            <span>가로 이미지 전환 속도</span>
            <span>{readingSettings.scenePanSpeed.toFixed(1)}x</span>
          </label>
          <input
            id="reading-scene-pan-speed"
            aria-label="가로 이미지 전환 속도 조절"
            type="range"
            min={0.4}
            max={1.8}
            step={0.1}
            value={readingSettings.scenePanSpeed}
            onChange={(event) => {
              const next = Number(event.currentTarget.value);
              onReadingSettingsChange({ scenePanSpeed: next });
            }}
            className="mt-1 w-full"
          />
          <p className="mt-2 text-[10px] text-white/52">
            가로로 긴 사진(파노라마)의 스크롤 패닝 속도를 조절합니다.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetReadingSettings}
          disabled={!onResetReadingSettings}
          className="mt-4 h-10 w-full rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-60"
        >
          기본값으로 초기화
        </button>
      </div>
    ) : null;

  return (
    <div className="pb-24">
      <div className="flex flex-col items-center pt-10">
        <div className="w-20 h-20 rounded-full border border-[rgba(255,255,255,0.1)] bg-white/5 flex items-center justify-center overflow-hidden">
          <div className="opacity-60">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <path
                d="M31.67 35V31.67C31.67 29.9 30.96 28.2 29.71 26.95C28.46 25.7 26.77 25 25 25H15C13.23 25 11.54 25.7 10.29 26.95C9.04 28.2 8.33 29.9 8.33 31.67V35"
                stroke="white"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M20 18.33C23.68 18.33 26.67 15.35 26.67 11.67C26.67 7.98 23.68 5 20 5C16.32 5 13.33 7.98 13.33 11.67C13.33 15.35 16.32 18.33 20 18.33Z"
                fill="rgba(255,255,255,0.1)"
                stroke="white"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="0.92"
              />
            </svg>
          </div>
        </div>

        {!user && (
          <>
            <button onClick={onLoginClick} className="mt-4">
              <div className="flex items-center gap-2 leading-[28px] text-white">
                <span className="font-['Cinzel:Regular','Noto_Sans_KR:Regular',sans-serif] text-[20px]">
                  로그인
                </span>
                <span className="font-['Cinzel:Black',sans-serif] text-[28px]">/</span>
                <span className="font-['Cinzel:Regular','Noto_Sans_KR:Regular',sans-serif] text-[20px]">
                  가입
                </span>
              </div>
            </button>
            <p className="font-['Inter:Regular',sans-serif] text-[10px] text-white/40 tracking-[2.1px] uppercase mt-1">
              Guest User
            </p>
            <div className="mt-5 w-full px-6 flex flex-col gap-2">
              <p className="font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Subscription
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (!onManageSubscriptionsClick) {
                    setActionError(null);
                    setActionInfo("구독 관리는 스토어 환경에서만 동작할 수 있습니다.");
                    return;
                  }
                  void runAction(onManageSubscriptionsClick);
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                구독 관리
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (!onRestorePurchasesClick) {
                    setActionError(null);
                    setActionInfo("구매 복원은 앱(iOS/Android) 스토어 결제 환경에서 지원됩니다.");
                    return;
                  }
                  void runAction(onRestorePurchasesClick, "구매 복원을 시도했습니다.");
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                구매 복원
              </button>
              <p className="mt-3 font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Push Notifications
              </p>
              <button
                type="button"
                disabled={isSubmitting || !pushAvailable || !onPushToggle}
                onClick={() => {
                  if (!pushAvailable) {
                    setActionError(null);
                    setActionInfo("현재 환경에서는 푸시 알림을 지원하지 않습니다.");
                    return;
                  }
                  if (!onPushToggle) {
                    setActionError(null);
                    setActionInfo("푸시 알림 설정 기능을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(
                    () => onPushToggle(!pushEnabled),
                    pushEnabled ? "푸시 알림을 껐습니다." : "푸시 알림을 켰습니다.",
                  );
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                {pushEnabled ? "푸시 알림 끄기" : "푸시 알림 켜기"}
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[10px] text-white/55">
                상태: {pushEnabled ? "켜짐" : "꺼짐"} · 권한: {pushPermissionLabel}
              </p>
              <p className="mt-3 font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Personalization
              </p>
              <button
                type="button"
                disabled={isSubmitting || !onPersonalizationOptOutChange}
                onClick={() => {
                  if (!onPersonalizationOptOutChange) {
                    setActionError(null);
                    setActionInfo("개인화 추천 설정을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(
                    () => onPersonalizationOptOutChange(!personalizationOptOut),
                    personalizationOptOut ? "개인화 추천을 켰습니다." : "개인화 추천을 껐습니다.",
                  );
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                {personalizationOptOut ? "개인화 추천 켜기" : "개인화 추천 끄기"}
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[10px] text-white/55">
                개인화 추천: {personalizationOptOut ? "꺼짐" : "켜짐"}
              </p>
              {renderReadingSettingsSection}
              <button
                type="button"
                disabled={isSubmitting || !onClearReadingHistory}
                onClick={() => {
                  if (!onClearReadingHistory) {
                    setActionError(null);
                    setActionInfo("읽기 기록 삭제 기능을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(onClearReadingHistory, "읽기 기록을 삭제했습니다.");
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                읽기 기록 삭제
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onOpenDeleteAccount}
                className="h-10 rounded-sm border border-red-400/40 text-[12px] text-red-300 disabled:opacity-70"
              >
                계정 삭제 시작
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[10px] text-white/50">
                계정 삭제만으로 스토어 구독이 자동 취소되지 않을 수 있습니다. 반드시 구독 관리에서 취소 상태를 확인해 주세요.
              </p>
            </div>
          </>
        )}

        {user && (
          <>
            <p className="mt-4 font-['Cinzel:Regular',sans-serif] text-[20px] text-white tracking-[0.08em]">
              MEMBER
            </p>
            <p className="mt-1 font-['Inter:Regular',sans-serif] text-[12px] text-white/60">
              {user.email}
            </p>
            <div className="mt-4 w-full px-6 flex flex-col gap-2">
              <p className="font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Account
              </p>
              <button
                type="button"
                onClick={() => void runAction(onLogoutClick)}
                disabled={isSubmitting}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                로그아웃
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onOpenDeleteAccount}
                className="h-10 rounded-sm border border-red-400/40 text-[12px] text-red-300 disabled:opacity-70"
              >
                계정 삭제 시작
              </button>
              {!user.emailVerified && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    if (!onSendEmailVerification) {
                      setActionError(null);
                      setActionInfo("이메일 인증 기능을 사용할 수 없습니다.");
                      return;
                    }
                    void runAction(onSendEmailVerification, "인증 메일을 보냈습니다. 메일함을 확인해 주세요.");
                  }}
                  className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
                >
                  이메일 인증 메일 보내기
                </button>
              )}
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
                이메일 인증: {user.emailVerified ? "완료" : "미완료"}
              </p>
              <p className="mt-3 font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Privacy
              </p>
              <button
                type="button"
                disabled={isSubmitting || !onAnalyticsOptOutChange}
                onClick={() => {
                  if (!onAnalyticsOptOutChange) {
                    setActionError(null);
                    setActionInfo("분석 설정 변경 기능을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(
                    () => onAnalyticsOptOutChange(!analyticsOptOut),
                    analyticsOptOut
                      ? "사용 데이터 수집을 켰습니다."
                      : "사용 데이터 수집을 껐습니다.",
                  );
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                {analyticsOptOut ? "분석 수집 켜기" : "분석 수집 끄기"}
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
                사용 데이터 수집: {analyticsOptOut ? "꺼짐" : "켜짐"}
              </p>
              <button
                type="button"
                disabled={isSubmitting || !onPersonalizationOptOutChange}
                onClick={() => {
                  if (!onPersonalizationOptOutChange) {
                    setActionError(null);
                    setActionInfo("개인화 추천 설정을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(
                    () => onPersonalizationOptOutChange(!personalizationOptOut),
                    personalizationOptOut ? "개인화 추천을 켰습니다." : "개인화 추천을 껐습니다.",
                  );
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                {personalizationOptOut ? "개인화 추천 켜기" : "개인화 추천 끄기"}
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
                개인화 추천: {personalizationOptOut ? "꺼짐" : "켜짐"}
              </p>
              {renderReadingSettingsSection}
              <button
                type="button"
                disabled={isSubmitting || !onClearReadingHistory}
                onClick={() => {
                  if (!onClearReadingHistory) {
                    setActionError(null);
                    setActionInfo("읽기 기록 삭제 기능을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(onClearReadingHistory, "읽기 기록을 삭제했습니다.");
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                읽기 기록 삭제
              </button>
              <p className="mt-3 font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Push Notifications
              </p>
              <button
                type="button"
                disabled={isSubmitting || !pushAvailable || !onPushToggle}
                onClick={() => {
                  if (!pushAvailable) {
                    setActionError(null);
                    setActionInfo("현재 환경에서는 푸시 알림을 지원하지 않습니다.");
                    return;
                  }
                  if (!onPushToggle) {
                    setActionError(null);
                    setActionInfo("푸시 알림 설정 기능을 사용할 수 없습니다.");
                    return;
                  }
                  void runAction(
                    () => onPushToggle(!pushEnabled),
                    pushEnabled ? "푸시 알림을 껐습니다." : "푸시 알림을 켰습니다.",
                  );
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                {pushEnabled ? "푸시 알림 끄기" : "푸시 알림 켜기"}
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
                상태: {pushEnabled ? "켜짐" : "꺼짐"} · 권한: {pushPermissionLabel}
              </p>
              <p className="mt-3 font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
                Subscription
              </p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onOpenSubscribe}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                {isSubscriptionActive ? "구독 플랜 보기" : "구독 시작"}
              </button>
              <p className="mt-1 px-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/60">
                상태: {isSubscriptionActive ? "구독 활성" : "구독 필요"}
                {isSubscriptionActive && subscriptionExpiresAt
                  ? ` · 만료 예정일 ${subscriptionExpiresAt}`
                  : ""}
              </p>
              {isSubscriptionActive && subscriptionProductId ? (
                <p className="px-1 font-['Inter:Regular',sans-serif] text-[10px] text-white/45">
                  상품: {subscriptionProductId}
                </p>
              ) : null}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (!onManageSubscriptionsClick) {
                    setActionError(null);
                    setActionInfo("구독 관리는 스토어 환경에서만 동작할 수 있습니다.");
                    return;
                  }
                  void runAction(onManageSubscriptionsClick);
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                구독 관리
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  if (!onRestorePurchasesClick) {
                    setActionError(null);
                    setActionInfo("구매 복원은 추후 IAP 모듈과 연결됩니다.");
                    return;
                  }
                  void runAction(onRestorePurchasesClick, "구매 복원을 시도했습니다.");
                }}
                className="h-10 rounded-sm border border-white/25 text-[12px] text-white disabled:opacity-70"
              >
                구매 복원
              </button>
              <p className="px-1 font-['Inter:Regular',sans-serif] text-[10px] text-white/50">
                계정 삭제만으로 스토어 구독이 자동 취소되지 않을 수 있습니다. 반드시 구독 관리에서 취소 상태를 확인해 주세요.
              </p>
            </div>
          </>
        )}

        {(actionError || actionInfo) && (
          <p
            className={`mt-3 px-6 font-['Inter:Regular',sans-serif] text-[12px] text-center ${
              actionError ? "text-red-300/90" : "text-emerald-300/90"
            }`}
          >
            {actionError ?? actionInfo}
          </p>
        )}
      </div>

      <div className="mx-6 mt-12 border-t border-[rgba(255,255,255,0.1)]">
        {legalItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className="w-full h-[61px] flex items-center justify-between border-b border-[rgba(255,255,255,0.05)]"
            aria-label={`${item.label} 열기`}
          >
            <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[14px] text-white/65 tracking-[0.35px]">
              {item.label}
            </p>
            <span className="text-white/45 text-[12px]">열기</span>
          </button>
        ))}
      </div>

      <div className="mx-6 mt-5 rounded-sm border border-white/10 bg-white/[0.02] px-4 py-3">
        <p className="font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.14em] text-white/45">
          About
        </p>
        <p className="mt-1 font-['Inter:Regular',sans-serif] text-[12px] text-white/72">
          App Version: {appVersionLabel}
        </p>
      </div>
    </div>
  );
}
