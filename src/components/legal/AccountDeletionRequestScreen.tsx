import React, { useState } from "react";
import { requestAccountDeletion, type AccountDeletionRequestInput } from "../../lib/api";
import { LegalPageLayout } from "./LegalPageLayout";

const initialForm: AccountDeletionRequestInput = {
  email: "",
  message: "",
  website: "",
};

function toSafeMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
}

export function AccountDeletionRequestScreen() {
  const [form, setForm] = useState<AccountDeletionRequestInput>(initialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitted(false);
    setIsSubmitting(true);

    try {
      await requestAccountDeletion({
        email: form.email,
        reason: form.message,
        via: "WEB",
        website: form.website,
      });
      setSubmitted(true);
      setForm(initialForm);
    } catch (error) {
      setErrorMessage(toSafeMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <LegalPageLayout
      title="Account Deletion"
      subtitle="Google Play 제출용 공개 경로입니다. 로그인 없이 삭제 요청 접수를 시작할 수 있습니다."
      lastUpdated="2026-02-15"
    >
      <section className="rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">요청 안내</h2>
        <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/80">
          본 요청은 계정 삭제 절차를 시작하기 위한 접수입니다. 본인 확인 및 처리 정책에 따라 순차
          처리되며, 앱 내 로그인 상태에서는 프로필 화면의 “계정 삭제” 버튼으로 즉시 삭제를 시작할 수
          있습니다.
        </p>
      </section>

      <form onSubmit={submit} className="space-y-3 rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <label className="block">
          <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
            Email
          </span>
          <input
            type="email"
            required
            aria-label="계정 이메일"
            value={form.email}
            onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            className="h-10 w-full rounded-sm border border-white/25 bg-black/30 px-3 text-[13px] text-white outline-none focus:border-white/55"
            placeholder="you@example.com"
          />
        </label>

        <label className="block">
          <span className="mb-1 block font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.1em] text-white/70">
            Message (optional)
          </span>
          <textarea
            aria-label="추가 메시지"
            rows={4}
            value={form.message ?? ""}
            onChange={(event) => setForm((prev) => ({ ...prev, message: event.target.value }))}
            className="w-full rounded-sm border border-white/25 bg-black/30 px-3 py-2 text-[13px] text-white outline-none focus:border-white/55"
            placeholder="삭제 사유나 요청사항을 남길 수 있습니다."
          />
        </label>

        <label className="hidden" aria-hidden="true">
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website ?? ""}
            onChange={(event) => setForm((prev) => ({ ...prev, website: event.target.value }))}
          />
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          aria-label="계정 삭제 요청 제출"
          className="h-10 w-full rounded-sm bg-white text-[12px] text-black disabled:opacity-60"
        >
          {isSubmitting ? "요청 전송 중..." : "계정 삭제 요청 보내기"}
        </button>

        {submitted ? (
          <p className="font-['Inter:Regular',sans-serif] text-[11px] text-emerald-300/95">
            요청이 접수되었습니다. 확인 후 순차 처리됩니다.
          </p>
        ) : null}

        {errorMessage ? (
          <p className="font-['Inter:Regular',sans-serif] text-[11px] text-red-300/95">
            {errorMessage}
          </p>
        ) : null}
      </form>
    </LegalPageLayout>
  );
}
