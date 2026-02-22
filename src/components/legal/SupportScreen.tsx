import React, { useMemo, useState } from "react";
import { createSupportTicket, type SupportTicketCategory } from "../../lib/api";
import { trackEvent } from "../../lib/analytics";
import { getSafeDiagnostics } from "../../lib/diagnostics";
import { LegalPageLayout } from "./LegalPageLayout";

const MESSAGE_MIN_LENGTH = 20;
const MESSAGE_MAX_LENGTH = 4000;

const CATEGORY_OPTIONS: Array<{ value: SupportTicketCategory; label: string }> = [
  { value: "bug", label: "버그/오류" },
  { value: "billing", label: "결제/구독" },
  { value: "content", label: "콘텐츠 문의" },
  { value: "feedback", label: "의견 제안" },
  { value: "other", label: "기타" },
];

interface SupportScreenProps {
  initialContactEmail?: string;
}

export function SupportScreen({ initialContactEmail = "" }: SupportScreenProps) {
  const [category, setCategory] = useState<SupportTicketCategory>("bug");
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState(initialContactEmail);
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successTicketId, setSuccessTicketId] = useState<string | null>(null);

  const messageLength = message.trim().length;
  const canSubmit = useMemo(
    () => messageLength >= MESSAGE_MIN_LENGTH && messageLength <= MESSAGE_MAX_LENGTH && !submitting,
    [messageLength, submitting],
  );

  const handleSubmit = async () => {
    if (!canSubmit) {
      setErrorMessage(`문의 내용은 최소 ${MESSAGE_MIN_LENGTH}자 이상 입력해 주세요.`);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setSuccessTicketId(null);

    try {
      const diagnostics = includeDiagnostics ? await getSafeDiagnostics() : undefined;

      const result = await createSupportTicket({
        category,
        message: message.trim(),
        contactEmail: contactEmail.trim() || undefined,
        includeDiagnostics,
        diagnostics,
      });

      void trackEvent("support_ticket_created", {
        category,
        via: "in_app",
      });
      setSuccessTicketId(result.ticketId);
      setMessage("");
    } catch (error) {
      if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("문의 전송 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LegalPageLayout
      title="Support"
      subtitle="앱에서 바로 문의를 접수할 수 있습니다. 민감정보(비밀번호/토큰/영수증)는 입력하지 마세요."
    >
      <section className="rounded-sm border border-white/15 bg-white/[0.03] p-4 space-y-3">
        <label className="block">
          <span className="text-[12px] text-white/75">문의 카테고리</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as SupportTicketCategory)}
            className="mt-2 h-10 w-full rounded-sm border border-white/20 bg-[#161616] px-3 text-[13px] text-white outline-none"
          >
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-[12px] text-white/75">문의 내용</span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, MESSAGE_MAX_LENGTH))}
            rows={8}
            placeholder="문제 재현 단계, 발생 시각, 기대 동작을 함께 적어주시면 더 빨리 도와드릴 수 있습니다."
            className="mt-2 w-full rounded-sm border border-white/20 bg-transparent px-3 py-2 text-[13px] text-white outline-none"
          />
          <p className="mt-1 text-[11px] text-white/55">
            {messageLength}/{MESSAGE_MAX_LENGTH} (최소 {MESSAGE_MIN_LENGTH}자)
          </p>
        </label>

        <label className="block">
          <span className="text-[12px] text-white/75">답변받을 이메일 (선택)</span>
          <input
            type="email"
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            placeholder="name@example.com"
            className="mt-2 h-10 w-full rounded-sm border border-white/20 bg-transparent px-3 text-[13px] text-white outline-none"
          />
        </label>

        <label className="flex items-center gap-2 text-[12px] text-white/80">
          <input
            type="checkbox"
            checked={includeDiagnostics}
            onChange={(event) => setIncludeDiagnostics(event.target.checked)}
          />
          진단정보 첨부(앱 버전/플랫폼/요청 ID, 민감정보 제외)
        </label>

        <button
          type="button"
          onClick={() => {
            void handleSubmit();
          }}
          disabled={!canSubmit}
          className="h-10 w-full rounded-sm border border-white/30 text-[12px] text-white disabled:opacity-60"
        >
          {submitting ? "전송 중..." : "문의 접수"}
        </button>

        {errorMessage ? (
          <p className="text-[12px] text-red-300/90">{errorMessage}</p>
        ) : null}
        {successTicketId ? (
          <p className="text-[12px] text-emerald-200/90">
            접수가 완료되었습니다. 티켓 번호: <span className="font-mono">{successTicketId}</span>
          </p>
        ) : null}
      </section>

      <section className="rounded-sm border border-white/15 bg-white/[0.03] p-4">
        <h2 className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white">안내</h2>
        <ul className="mt-2 list-disc pl-5 space-y-1 text-[12px] leading-[20px] text-white/75">
          <li>민감정보(비밀번호, 토큰, 결제 영수증 원문)는 절대 입력하지 마세요.</li>
          <li>진단정보에는 앱 버전, 플랫폼, 최근 요청 ID만 포함됩니다.</li>
          <li>동일 문의 반복 전송은 자동 제한될 수 있습니다.</li>
        </ul>
      </section>
    </LegalPageLayout>
  );
}
