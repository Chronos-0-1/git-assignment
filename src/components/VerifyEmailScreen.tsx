import { useEffect, useState } from "react";

interface VerifyEmailScreenProps {
  token: string;
  onVerify: (token: string) => Promise<void>;
  onBackToProfile: () => void;
}

function messageFromError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "이메일 인증에 실패했습니다.";
}

export function VerifyEmailScreen({
  token,
  onVerify,
  onBackToProfile,
}: VerifyEmailScreenProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token || isCompleted || isSubmitting) return;
    setIsSubmitting(true);
    setMessage(null);
    void onVerify(token)
      .then(() => {
        setIsCompleted(true);
        setMessage("이메일 인증이 완료되었습니다.");
      })
      .catch((error) => {
        setMessage(messageFromError(error));
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }, [isCompleted, isSubmitting, onVerify, token]);

  return (
    <div className="pb-24 px-8 pt-10">
      <p className="font-['Cinzel:Regular',sans-serif] text-[28px] tracking-[0.08em] text-white">
        EMAIL VERIFY
      </p>
      <p className="mt-3 font-['Inter:Regular',sans-serif] text-[13px] text-white/70 leading-6">
        {isSubmitting
          ? "인증을 진행하고 있습니다..."
          : isCompleted
            ? "계정 이메일 인증이 완료되었습니다."
            : "인증 링크를 확인할 수 없습니다. 다시 요청해 주세요."}
      </p>
      {message && (
        <p className="mt-4 font-['Inter:Regular',sans-serif] text-[12px] text-white/80">
          {message}
        </p>
      )}
      <button
        type="button"
        className="mt-8 h-11 px-5 rounded-sm border border-white/30 text-[12px] text-white"
        onClick={onBackToProfile}
      >
        프로필로 이동
      </button>
    </div>
  );
}
