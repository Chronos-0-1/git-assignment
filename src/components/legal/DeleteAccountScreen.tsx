import React, { useEffect, useMemo, useState } from "react";
import type {
  AuthUserDTO,
  MyAccountDeletionStateDTO,
  RequestMyAccountDeletionInput,
} from "../../lib/api";
import { openExternal } from "../../lib/linking/openExternal";
import { LegalPageLayout } from "./LegalPageLayout";

interface DeleteAccountScreenProps {
  user: AuthUserDTO | null;
  onLoadStatus: () => Promise<MyAccountDeletionStateDTO>;
  onSubmitDelete: (
    payload: RequestMyAccountDeletionInput,
  ) => Promise<MyAccountDeletionStateDTO>;
  onOpenLogin: () => void;
  onOpenPublicRequest: () => void;
  onBack: () => void;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
}

export function DeleteAccountScreen({
  user,
  onLoadStatus,
  onSubmitDelete,
  onOpenLogin,
  onOpenPublicRequest,
  onBack,
}: DeleteAccountScreenProps) {
  const [deletionStatus, setDeletionStatus] = useState<MyAccountDeletionStateDTO | null>(
    null,
  );
  const [confirmText, setConfirmText] = useState("");
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canDeleteInApp = Boolean(user);
  const normalizedReason = reason.trim();
  const canSubmitDelete = useMemo(
    () => confirmText.trim().toUpperCase() === "DELETE" && !isSubmitting,
    [confirmText, isSubmitting],
  );
  useEffect(() => {
    let mounted = true;

    if (!canDeleteInApp) {
      setDeletionStatus(null);
      return () => {
        mounted = false;
      };
    }

    setIsLoadingStatus(true);
    void onLoadStatus()
      .then((state) => {
        if (!mounted) return;
        setDeletionStatus(state);
      })
      .catch(() => {
        if (!mounted) return;
        setDeletionStatus(null);
      })
      .finally(() => {
        if (!mounted) return;
        setIsLoadingStatus(false);
      });

    return () => {
      mounted = false;
    };
  }, [canDeleteInApp, onLoadStatus]);

  const handleSubmitDelete = async () => {
    setIsSubmitting(true);
    setMessage(null);
    setErrorMessage(null);
    try {
      const next = await onSubmitDelete({
        confirmText: confirmText.trim(),
        reason: normalizedReason || undefined,
      });
      setDeletionStatus(next);
      if (next.scheduledAt) {
        setMessage(
          `계정 삭제 요청이 접수되었습니다. 예정 시각: ${new Date(next.scheduledAt).toLocaleString()}`,
        );
      } else {
        setMessage("계정 삭제 요청이 접수되었습니다.");
      }
      setConfirmText("");
      setReason("");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingStatus =
    deletionStatus?.status === "REQUESTED" || deletionStatus?.status === "PROCESSING";

  return (
    <LegalPageLayout
      title="Delete Account"
      subtitle="계정 삭제는 되돌릴 수 없습니다. 아래 안내를 확인하고 진행하세요."
      lastUpdated="2026-02-15"
    >
      <section className="rounded-sm border border-red-300/25 bg-red-300/[0.06] p-4">
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-red-200">
          삭제 전 확인
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/85">
          <li>계정과 세션이 비활성화되며, 복구가 어려울 수 있습니다.</li>
          <li>구독/결제 관련 기록은 법적 의무에 따라 일정 기간 보관될 수 있습니다.</li>
          <li>계정 삭제는 스토어 구독을 자동 취소하지 않을 수 있습니다.</li>
          <li>문제가 있으면 먼저 Support를 통해 문의해 주세요.</li>
        </ul>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              void openExternal("https://apps.apple.com/account/subscriptions");
            }}
            className="h-10 rounded-sm border border-white/30 text-[12px] text-white"
            aria-label="iOS 구독 관리 열기"
          >
            iOS 구독 관리
          </button>
          <button
            type="button"
            onClick={() => {
              void openExternal("https://play.google.com/store/account/subscriptions");
            }}
            className="h-10 rounded-sm border border-white/30 text-[12px] text-white"
            aria-label="Android 구독 관리 열기"
          >
            Android 구독 관리
          </button>
        </div>
      </section>

      {canDeleteInApp ? (
        <section className="space-y-3 rounded-sm border border-white/15 bg-white/[0.03] p-4">
          {isLoadingStatus ? (
            <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/60">
              삭제 상태 확인 중...
            </p>
          ) : null}
          {pendingStatus ? (
            <div className="rounded-sm border border-amber-300/35 bg-amber-300/[0.08] p-3">
              <p className="font-['Inter:Regular',sans-serif] text-[12px] text-amber-100">
                현재 삭제 상태: {deletionStatus?.status}
              </p>
              {deletionStatus?.scheduledAt ? (
                <p className="mt-1 font-['Inter:Regular',sans-serif] text-[11px] text-amber-100/80">
                  예정 시각: {new Date(deletionStatus.scheduledAt).toLocaleString()}
                </p>
              ) : null}
            </div>
          ) : null}
          {deletionStatus?.status === "DELETED" ? (
            <div className="rounded-sm border border-emerald-300/35 bg-emerald-300/[0.08] p-3">
              <p className="font-['Inter:Regular',sans-serif] text-[12px] text-emerald-100">
                삭제 처리가 완료되었습니다.
              </p>
            </div>
          ) : null}
          {deletionStatus?.status === "CANCELED" ? (
            <div className="rounded-sm border border-white/20 bg-white/[0.06] p-3">
              <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/80">
                이전 삭제 요청이 취소되었거나 실패했습니다. 다시 요청할 수 있습니다.
              </p>
            </div>
          ) : null}
          <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70">
            현재 로그인 계정: <span className="text-white">{user?.email}</span>
          </p>
          <label className="block">
            <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
              확인 문자열 입력
            </span>
            <input
              type="text"
              aria-label="DELETE 확인 문자열"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder="DELETE"
              className="h-10 w-full rounded-sm border border-white/25 bg-black/30 px-3 text-[13px] text-white outline-none focus:border-white/55"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
              사유 (선택)
            </span>
            <textarea
              aria-label="삭제 사유"
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full rounded-sm border border-white/25 bg-black/30 px-3 py-2 text-[13px] text-white outline-none focus:border-white/55"
              placeholder="운영팀에 전달할 내용을 입력할 수 있습니다."
            />
          </label>
          <button
            type="button"
            onClick={() => void handleSubmitDelete()}
            disabled={!canSubmitDelete || pendingStatus}
            aria-label="계정 삭제 요청하기"
            className="h-10 w-full rounded-sm border border-red-300/50 text-[12px] text-red-200 disabled:opacity-50"
          >
            {isSubmitting ? "요청 처리 중..." : "계정 삭제 요청하기"}
          </button>
        </section>
      ) : (
        <section className="space-y-3 rounded-sm border border-white/15 bg-white/[0.03] p-4">
          <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70">
            계정 삭제는 로그인 후 진행할 수 있습니다. 로그인 상태가 아니라면 먼저 로그인하세요.
          </p>
          <button
            type="button"
            onClick={onOpenLogin}
            aria-label="로그인 화면 열기"
            className="h-10 w-full rounded-sm border border-white/35 text-[12px] text-white"
          >
            로그인하기
          </button>
          <button
            type="button"
            onClick={onOpenPublicRequest}
            aria-label="이메일 삭제 요청 화면 열기"
            className="h-10 w-full rounded-sm border border-white/20 text-[12px] text-white/85"
          >
            이메일 기반 삭제 요청
          </button>
        </section>
      )}

      {message ? (
        <p className="font-['Inter:Regular',sans-serif] text-[12px] text-emerald-300/95">
          {message}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="font-['Inter:Regular',sans-serif] text-[12px] text-red-300/95">
          {errorMessage}
        </p>
      ) : null}

      <button
        type="button"
        onClick={onBack}
        className="h-10 rounded-sm border border-white/25 px-4 text-[12px] text-white"
        aria-label="설정으로 돌아가기"
      >
        설정으로 돌아가기
      </button>
    </LegalPageLayout>
  );
}
