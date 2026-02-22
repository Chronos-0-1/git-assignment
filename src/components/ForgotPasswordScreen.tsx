import React, { useState } from "react";

interface ForgotPasswordScreenProps {
  onBack: () => void;
  onSubmit: (email: string) => Promise<void>;
}

function toMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다.";
}

export function ForgotPasswordScreen({ onBack, onSubmit }: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setNoticeMessage(null);
    setSubmitting(true);
    try {
      await onSubmit(email);
      setNoticeMessage("입력한 이메일로 안내를 보냈습니다. 메일함을 확인해주세요.");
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
          onClick={onBack}
          className="w-10 h-10 rounded-full border border-[rgba(255,255,255,0.2)] flex items-center justify-center"
          aria-label="뒤로 가기"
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
          RESET PASSWORD
        </p>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/70">
          계정 이메일을 입력하면 비밀번호 재설정 링크를 전송합니다.
        </p>
      </div>

      <div className="px-6 mt-8">
        <label className="block">
          <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
            Email
          </span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 w-full rounded-sm border border-white/25 bg-black/30 px-3 text-[13px] text-white outline-none focus:border-white/55"
            placeholder="email@example.com"
            aria-label="비밀번호 재설정 이메일"
          />
        </label>

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting}
          className="mt-4 h-11 w-full rounded-sm bg-white text-[12px] text-black disabled:opacity-60"
          aria-label="비밀번호 재설정 요청"
        >
          {submitting ? "전송 중..." : "재설정 링크 보내기"}
        </button>

        {noticeMessage ? (
          <p className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] text-emerald-300/95">
            {noticeMessage}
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
