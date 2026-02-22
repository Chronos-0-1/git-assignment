import { useEffect, useState } from "react";

interface AuthMagicCallbackScreenProps {
  token: string;
  onVerify: (token: string) => Promise<void>;
  onComplete: () => void;
  onBackToLogin: () => void;
}

type CallbackState = "idle" | "verifying" | "success" | "error";

function resolveMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "링크 확인에 실패했습니다. 다시 로그인 링크를 요청해주세요.";
}

export function AuthMagicCallbackScreen({
  token,
  onVerify,
  onComplete,
  onBackToLogin,
}: AuthMagicCallbackScreenProps) {
  const [state, setState] = useState<CallbackState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!token) {
        if (!cancelled) {
          setState("error");
          setErrorMessage("로그인 토큰이 없습니다. 다시 시도해주세요.");
        }
        return;
      }

      setState("verifying");
      setErrorMessage(null);

      try {
        await onVerify(token);
        if (cancelled) return;
        setState("success");
        window.setTimeout(() => {
          if (!cancelled) {
            onComplete();
          }
        }, 450);
      } catch (error) {
        if (cancelled) return;
        setState("error");
        setErrorMessage(resolveMessage(error));
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [onComplete, onVerify, token]);

  return (
    <div className="min-h-[60dvh] px-6 py-10 text-white">
      <h1 className="font-['Cinzel:Regular',sans-serif] text-[32px] tracking-[2px]">ARTÉ</h1>
      <p className="mt-8 font-['Noto_Sans_KR:Regular',sans-serif] text-[14px] leading-[22px] text-white/85">
        {state === "verifying" && "로그인 링크를 확인하는 중입니다..."}
        {state === "success" && "로그인 완료. 잠시 후 이동합니다."}
        {state === "error" && "로그인 링크를 확인할 수 없습니다."}
        {state === "idle" && "로그인을 준비하는 중입니다."}
      </p>
      {errorMessage && (
        <p className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] leading-[18px] text-red-300">
          {errorMessage}
        </p>
      )}
      {state === "error" && (
        <button
          type="button"
          onClick={onBackToLogin}
          className="mt-6 h-11 px-4 rounded-md border border-white/30 text-[12px] text-white"
          aria-label="로그인 화면으로 이동"
        >
          로그인 화면으로 이동
        </button>
      )}
    </div>
  );
}
