import React, { useState } from "react";

interface SignupScreenProps {
  onBack: () => void;
  onLogin: () => void;
  onSubmit: (email: string, password: string, options?: { website?: string }) => Promise<void>;
  signupDisabled?: boolean;
}

function messageFromError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "회원가입에 실패했습니다.";
}

export function SignupScreen({
  onBack,
  onLogin,
  onSubmit,
  signupDisabled = false,
}: SignupScreenProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const normalizedEmail = email.trim();
  const emailMissingAt = normalizedEmail.length > 0 && !normalizedEmail.includes("@");

  const handleSubmit = async () => {
    if (signupDisabled) {
      setErrorMessage("현재 회원가입이 일시 중단되었습니다. 잠시 후 다시 시도해주세요.");
      return;
    }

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

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await onSubmit(normalizedEmail, password, { website });
    } catch (error) {
      setErrorMessage(messageFromError(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-24">
      <div className="px-8 pt-10">
        <div className="flex items-center justify-between">
          <p className="font-['Cinzel:Regular',sans-serif] text-[30px] text-white tracking-[1.5px] leading-[36px]">
            MEMBERSHIP
          </p>
          <button
            onClick={onBack}
            className="text-[12px] text-white/65 border border-white/20 px-3 py-1 rounded-sm"
          >
            Back
          </button>
        </div>
        <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[14px] text-white/40 mt-1">
          예술적 영감을 위한 여정을 시작하세요.
        </p>
      </div>

      <form
        className="px-8 mt-10"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSubmit();
        }}
      >
        <div className="mb-6">
          <p className="font-['Inter:Regular',sans-serif] text-[10px] text-white/60 tracking-[1.1px] uppercase">
            Name (Optional)
          </p>
          <div className="flex items-center gap-3 mt-4 border-b border-[rgba(255,255,255,0.2)] pb-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="이름을 입력하세요"
              className="bg-transparent w-full font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] text-[14px] text-white placeholder:text-white/20 outline-none"
            />
          </div>
        </div>

        <div className="absolute left-[-10000px] top-auto w-px h-px overflow-hidden" aria-hidden="true">
          <label htmlFor="signup-website">Website</label>
          <input
            id="signup-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>

        <div className="mb-6">
          <p className="font-['Inter:Regular',sans-serif] text-[10px] text-white/60 tracking-[1.1px] uppercase">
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
          <p className="mt-2 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[11px] text-white/45">
            이메일에는 반드시 <span className="text-white/70">@</span> 기호가 포함되어야 합니다.
          </p>
          {emailMissingAt ? (
            <p className="mt-1 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[11px] text-amber-300/90">
              현재 입력값에는 @가 없습니다.
            </p>
          ) : null}
        </div>

        <div className="mb-6">
          <p className="font-['Inter:Regular',sans-serif] text-[10px] text-white/60 tracking-[1.1px] uppercase">
            Password
          </p>
          <div className="flex items-center gap-3 mt-4 border-b border-[rgba(255,255,255,0.2)] pb-2">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호 설정"
              className="bg-transparent w-full font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] text-[14px] text-white placeholder:text-white/20 outline-none"
            />
          </div>
        </div>

        {errorMessage && (
          <p className="mb-2 font-['Inter:Regular',sans-serif] text-[12px] text-red-300/95">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || signupDisabled}
          className="w-full h-12 bg-white rounded-md flex items-center justify-center gap-2 mt-10 disabled:opacity-70"
        >
          <span className="font-['Cinzel:Bold',sans-serif] text-[14px] text-black tracking-[1.4px]">
            {submitting ? "JOINING..." : "JOIN ARTÉ"}
          </span>
        </button>
      </form>

      <div className="flex justify-center mt-10">
        <p className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white/30 text-center tracking-[0.12px]">
          이미 계정이 있으신가요?{" "}
          <button onClick={onLogin} className="text-white/80 underline">
            로그인
          </button>
        </p>
      </div>
    </div>
  );
}
