import React, { useMemo, useState } from "react";

interface ResetPasswordScreenProps {
  token: string;
  onBackToLogin: () => void;
  onSubmit: (token: string, newPassword: string) => Promise<void>;
}

function toMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "비밀번호 재설정에 실패했습니다.";
}

export function ResetPasswordScreen({
  token,
  onBackToLogin,
  onSubmit,
}: ResetPasswordScreenProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const hasToken = useMemo(() => token.trim().length > 0, [token]);

  const handleSubmit = async () => {
    setErrorMessage(null);
    if (!hasToken) {
      setErrorMessage("재설정 토큰이 없습니다. 다시 요청해 주세요.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage("비밀번호는 8자 이상이어야 합니다.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(token, newPassword);
      setDone(true);
    } catch (error) {
      setErrorMessage(toMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="px-6 pt-6">
        <button
          onClick={onBackToLogin}
          className="w-10 h-10 rounded-full border border-[rgba(255,255,255,0.2)] flex items-center justify-center"
          aria-label="로그인으로 돌아가기"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M8 12.66L3.33 8L8 3.33"
              stroke="white"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.33"
            />
            <path
              d="M12.66 8H3.33"
              stroke="white"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.33"
            />
          </svg>
        </button>
      </div>

      <div className="px-6 mt-10">
        <p className="font-['Cinzel:Regular',sans-serif] text-[30px] tracking-[2px] text-white">
          NEW PASSWORD
        </p>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/70">
          새 비밀번호를 입력하고 재설정을 완료하세요.
        </p>
      </div>

      <div className="px-6 mt-8">
        <label className="block">
          <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
            New Password
          </span>
          <input
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="h-11 w-full rounded-sm border border-white/25 bg-black/30 px-3 text-[13px] text-white outline-none focus:border-white/55"
            placeholder="새 비밀번호"
            aria-label="새 비밀번호"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
            Confirm Password
          </span>
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="h-11 w-full rounded-sm border border-white/25 bg-black/30 px-3 text-[13px] text-white outline-none focus:border-white/55"
            placeholder="비밀번호 확인"
            aria-label="비밀번호 확인"
          />
        </label>

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting || done}
          className="mt-4 h-11 w-full rounded-sm bg-white text-[12px] text-black disabled:opacity-60"
          aria-label="비밀번호 재설정 완료"
        >
          {done ? "완료됨" : submitting ? "처리 중..." : "비밀번호 재설정"}
        </button>

        {done ? (
          <p className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] text-emerald-300/95">
            비밀번호가 변경되었습니다. 다시 로그인해 주세요.
          </p>
        ) : null}
        {errorMessage ? (
          <p className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] text-red-300/95">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </div>
  );
}
