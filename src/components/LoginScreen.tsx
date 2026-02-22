import React, { useState } from "react";

interface LoginScreenProps {
  onBack: () => void;
  onSignup: () => void;
  onForgotPassword?: () => void;
  onRequestMagicLink: (email: string) => Promise<void>;
  onSubmit: (email: string, password: string) => Promise<void>;
  showOAuthButtons?: boolean;
  onSignInWithApple?: () => Promise<void>;
  onSignInWithGoogle?: () => Promise<void>;
}

function messageFromError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "로그인에 실패했습니다.";
}

export function LoginScreen({
  onBack,
  onSignup,
  onForgotPassword,
  onRequestMagicLink,
  onSubmit,
  showOAuthButtons = false,
  onSignInWithApple,
  onSignInWithGoogle,
}: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [requestingLink, setRequestingLink] = useState(false);
  const [oauthSubmitting, setOauthSubmitting] = useState<"apple" | "google" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const normalizedEmail = email.trim();
  const emailMissingAt = normalizedEmail.length > 0 && !normalizedEmail.includes("@");

  const handleSubmit = async () => {
    if (!normalizedEmail) {
      setErrorMessage("이메일을 입력해주세요.");
      return;
    }

    if (!normalizedEmail.includes("@")) {
      setErrorMessage("이메일 형식이 올바르지 않습니다. '@'를 포함해 주세요.");
      return;
    }

    if (!password.trim()) {
      setErrorMessage("비밀번호를 입력해주세요.");
      return;
    }

    setNoticeMessage(null);
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await onSubmit(normalizedEmail, password);
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestMagicLink = async () => {
    setNoticeMessage(null);
    setErrorMessage(null);
    if (!normalizedEmail) {
      setErrorMessage("이메일을 먼저 입력해주세요.");
      return;
    }

    if (!normalizedEmail.includes("@")) {
      setErrorMessage("이메일 형식이 올바르지 않습니다. '@'를 포함해 주세요.");
      return;
    }

    setRequestingLink(true);
    try {
      await onRequestMagicLink(normalizedEmail);
      setNoticeMessage("로그인 링크를 이메일로 보냈습니다. 메일함을 확인해주세요.");
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setRequestingLink(false);
    }
  };

  const handleAppleSignIn = async () => {
    if (!onSignInWithApple) return;
    setNoticeMessage(null);
    setErrorMessage(null);
    setOauthSubmitting("apple");
    try {
      await onSignInWithApple();
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setOauthSubmitting(null);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!onSignInWithGoogle) return;
    setNoticeMessage(null);
    setErrorMessage(null);
    setOauthSubmitting("google");
    try {
      await onSignInWithGoogle();
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setOauthSubmitting(null);
    }
  };

  return (
    <div className="pb-24">
      <div className="px-6 pt-6">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full border border-[rgba(255,255,255,0.2)] flex items-center justify-center"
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

      <div className="flex flex-col items-center mt-4">
        <p className="font-['Cinzel:Regular',sans-serif] text-[42px] text-white tracking-[4px] text-center">
          ARTÉ
        </p>
        <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[14px] text-white/40 mt-2">
          예술적 영감을 위한 여정
        </p>
      </div>

      <form
        className="px-5 mt-10"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <div className="mb-6">
          <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70 tracking-[1px] uppercase">
            Email
          </p>
          <div className="flex items-center gap-3 mt-4 border-b border-[rgba(255,255,255,0.2)] pb-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              className="bg-transparent w-full font-['Tinos:Regular',sans-serif] text-[14px] text-white placeholder:text-white/20 outline-none"
            />
          </div>
          {emailMissingAt ? (
            <p className="mt-2 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[11px] text-amber-300/90">
              이메일에는 @ 기호가 포함되어야 합니다.
            </p>
          ) : null}
        </div>

        <div className="mb-6">
          <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70 tracking-[1px] uppercase">
            Password
          </p>
          <div className="flex items-center gap-3 mt-4 border-b border-[rgba(255,255,255,0.2)] pb-2">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="bg-transparent w-full font-['Tinos:Regular',sans-serif] text-[14px] text-white placeholder:text-white/20 outline-none"
            />
          </div>
        </div>

        {errorMessage && (
          <p className="mb-2 font-['Inter:Regular',sans-serif] text-[12px] text-red-300/95">
            {errorMessage}
          </p>
        )}

        {noticeMessage && (
          <p className="mb-2 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white/70">
            {noticeMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-12 bg-white rounded-md flex items-center justify-center gap-2 mt-8 disabled:opacity-70"
        >
          <span className="font-['Cinzel:Bold',sans-serif] text-[14px] text-black tracking-[1.4px]">
            {submitting ? "LOGGING IN..." : "LOGIN"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleRequestMagicLink()}
          disabled={requestingLink}
          className="w-full h-11 rounded-md border border-white/35 flex items-center justify-center gap-2 mt-3 disabled:opacity-70"
          aria-label="이메일로 로그인 링크 받기"
        >
          <span className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white tracking-[0.2px]">
            {requestingLink ? "링크 전송 중..." : "이메일 로그인 링크 받기"}
          </span>
        </button>

        {showOAuthButtons && (
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() => void handleAppleSignIn()}
              disabled={oauthSubmitting !== null}
              className="w-full h-11 rounded-md border border-white/35 flex items-center justify-center gap-2 disabled:opacity-70"
              aria-label="Apple로 로그인"
            >
              <span className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white tracking-[0.2px]">
                {oauthSubmitting === "apple" ? "Apple 로그인 중..." : "Apple로 계속하기"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={oauthSubmitting !== null}
              className="w-full h-11 rounded-md border border-white/35 flex items-center justify-center gap-2 disabled:opacity-70"
              aria-label="Google로 로그인"
            >
              <span className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white tracking-[0.2px]">
                {oauthSubmitting === "google" ? "Google 로그인 중..." : "Google로 계속하기"}
              </span>
            </button>
          </div>
        )}

        {onForgotPassword ? (
          <button
            type="button"
            onClick={onForgotPassword}
            className="mt-3 text-[12px] text-white/65 underline"
            aria-label="비밀번호 재설정 화면 열기"
          >
            비밀번호를 잊으셨나요?
          </button>
        ) : null}
      </form>

      <div className="flex justify-center mt-8">
        <p className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white/40 text-center">
          아직 회원이 아니신가요?{" "}
          <button onClick={onSignup} className="text-white underline">
            회원가입
          </button>
        </p>
      </div>
    </div>
  );
}
