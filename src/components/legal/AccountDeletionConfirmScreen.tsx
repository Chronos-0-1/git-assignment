import { useEffect, useState } from "react";
import { confirmAccountDeletion } from "../../lib/api";
import { LegalPageLayout } from "./LegalPageLayout";

interface AccountDeletionConfirmScreenProps {
  token: string;
  onBackHome: () => void;
}

type ConfirmState = "idle" | "processing" | "done" | "error";

function toSafeMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 확인 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
}

export function AccountDeletionConfirmScreen({ token, onBackHome }: AccountDeletionConfirmScreenProps) {
  const [state, setState] = useState<ConfirmState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!token) {
        if (!cancelled) {
          setState("error");
          setMessage("확인 토큰이 없습니다. 다시 요청해 주세요.");
        }
        return;
      }

      setState("processing");
      setMessage(null);

      try {
        await confirmAccountDeletion({ token });
        if (cancelled) return;
        setState("done");
        setMessage("삭제 요청이 확인되었습니다. 처리가 완료되면 계정 접근이 제한됩니다.");
      } catch (error) {
        if (cancelled) return;
        setState("error");
        setMessage(toSafeMessage(error));
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <LegalPageLayout
      title="Delete Account Confirmation"
      subtitle="이메일 확인 링크를 통해 계정 삭제 요청을 확인합니다."
      lastUpdated="2026-02-15"
    >
      <section className="rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <p className="font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/85">
          {state === "processing" && "요청 확인을 처리 중입니다..."}
          {state === "done" && "삭제 요청이 확인되었습니다."}
          {state === "error" && "요청 확인 처리에 실패했습니다."}
          {state === "idle" && "요청 확인을 준비 중입니다."}
        </p>
        {message ? (
          <p className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] text-white/70">{message}</p>
        ) : null}
      </section>

      <button
        type="button"
        onClick={onBackHome}
        className="h-10 rounded-sm border border-white/25 px-4 text-[12px] text-white"
        aria-label="홈으로 이동"
      >
        홈으로 이동
      </button>
    </LegalPageLayout>
  );
}
