import { useCallback, useEffect, useState } from "react";
import {
  adminGetSupportTicketDetail,
  adminListSupportTickets,
  adminUpdateSupportTicket,
  type AdminSupportTicketDetailDTO,
  type AdminSupportTicketListItemDTO,
  type SupportTicketStatus,
} from "../../lib/api";

interface SupportTicketsTabProps {
  adminApiKey: string;
  isAuthorized: boolean;
  onActionMessage: (message: string) => void;
}

interface PageInfo {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

const STATUS_OPTIONS: Array<{ value: "" | SupportTicketStatus; label: string }> = [
  { value: "", label: "all" },
  { value: "open", label: "open" },
  { value: "triaged", label: "triaged" },
  { value: "resolved", label: "resolved" },
  { value: "spam", label: "spam" },
];

const UPDATE_STATUS_OPTIONS: Array<{ value: SupportTicketStatus; label: string }> = [
  { value: "open", label: "open" },
  { value: "triaged", label: "triaged" },
  { value: "resolved", label: "resolved" },
  { value: "spam", label: "spam" },
];

function messageFromError(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다.";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function SupportTicketsTab({
  adminApiKey,
  isAuthorized,
  onActionMessage,
}: SupportTicketsTabProps) {
  const [status, setStatus] = useState<"" | SupportTicketStatus>("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tickets, setTickets] = useState<AdminSupportTicketListItemDTO[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const [detail, setDetail] = useState<AdminSupportTicketDetailDTO | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusDraft, setStatusDraft] = useState<SupportTicketStatus>("open");
  const [noteDraft, setNoteDraft] = useState("");

  const loadTickets = useCallback(async () => {
    if (!isAuthorized) return;

    setLoading(true);
    setError(null);
    try {
      const response = await adminListSupportTickets({
        adminApiKey: adminApiKey.trim(),
        status: status || undefined,
        page,
        pageSize: 20,
      });
      setTickets(response.items);
      setPageInfo(response.pageInfo);
      setSelectedTicketId((current) => {
        if (current && response.items.some((item) => item.id === current)) return current;
        return response.items[0]?.id ?? null;
      });
    } catch (loadError) {
      setError(messageFromError(loadError));
      setTickets([]);
      setPageInfo(null);
      setSelectedTicketId(null);
    } finally {
      setLoading(false);
    }
  }, [adminApiKey, isAuthorized, page, status]);

  const loadDetail = useCallback(async () => {
    if (!isAuthorized || !selectedTicketId) {
      setDetail(null);
      return;
    }

    setDetailLoading(true);
    setDetailError(null);
    try {
      const response = await adminGetSupportTicketDetail({
        adminApiKey: adminApiKey.trim(),
        id: selectedTicketId,
      });
      setDetail(response);
      setStatusDraft(response.status);
      setNoteDraft(response.adminNote ?? "");
    } catch (loadError) {
      setDetail(null);
      setDetailError(messageFromError(loadError));
    } finally {
      setDetailLoading(false);
    }
  }, [adminApiKey, isAuthorized, selectedTicketId]);

  useEffect(() => {
    if (!isAuthorized) {
      setTickets([]);
      setPageInfo(null);
      setSelectedTicketId(null);
      setDetail(null);
      setError(null);
      setDetailError(null);
      return;
    }

    void loadTickets();
  }, [isAuthorized, loadTickets]);

  useEffect(() => {
    if (!isAuthorized || !selectedTicketId) return;
    void loadDetail();
  }, [isAuthorized, loadDetail, selectedTicketId]);

  const saveDetail = async () => {
    if (!isAuthorized || !selectedTicketId) return;

    setSaving(true);
    setDetailError(null);
    try {
      await adminUpdateSupportTicket({
        adminApiKey: adminApiKey.trim(),
        id: selectedTicketId,
        status: statusDraft,
        adminNote: noteDraft,
      });
      onActionMessage("티켓 상태를 저장했습니다.");
      await loadDetail();
      await loadTickets();
    } catch (saveError) {
      setDetailError(messageFromError(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-8 border-t border-white/10 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[14px] text-white/80">Support Tickets</h2>
        <div className="flex flex-wrap gap-2">
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "" | SupportTicketStatus);
              setPage(1);
            }}
            className="h-9 rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              void loadTickets();
            }}
            disabled={!isAuthorized || loading}
            className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
          >
            {loading ? "새로고침중..." : "새로고침"}
          </button>
        </div>
      </div>

      {error ? <p className="mt-2 text-[12px] text-red-300/90">{error}</p> : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.05fr_1.2fr]">
        <div className="space-y-2 text-[12px]">
          {tickets.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              onClick={() => setSelectedTicketId(ticket.id)}
              className={`w-full rounded-sm border px-3 py-2 text-left ${
                selectedTicketId === ticket.id
                  ? "border-white/45 bg-white/10"
                  : "border-white/15 bg-white/[0.03]"
              }`}
            >
              <p className="text-white/80">{ticket.category} · {ticket.status}</p>
              <p className="mt-1 text-white/65">{ticket.messagePreview}</p>
              <p className="mt-1 text-white/50">{formatDate(ticket.createdAt)}</p>
            </button>
          ))}
          {!loading && tickets.length === 0 ? (
            <p className="text-white/55">표시할 티켓이 없습니다.</p>
          ) : null}

          {pageInfo ? (
            <div className="mt-2 flex items-center justify-between text-[11px] text-white/60">
              <p>
                page {pageInfo.page}/{pageInfo.totalPages} · total {pageInfo.totalItems}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!pageInfo.hasPreviousPage}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="h-7 px-2 rounded-sm border border-white/20 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={!pageInfo.hasNextPage}
                  onClick={() => setPage((current) => current + 1)}
                  className="h-7 px-2 rounded-sm border border-white/20 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="rounded-sm border border-white/15 bg-white/[0.03] p-3 text-[12px]">
          <div className="flex items-center justify-between">
            <p className="text-white/80">Ticket Detail</p>
            <button
              type="button"
              onClick={() => {
                void loadDetail();
              }}
              disabled={!selectedTicketId || detailLoading}
              className="h-8 px-2 rounded-sm border border-white/25 text-[11px] disabled:opacity-50"
            >
              {detailLoading ? "로딩중..." : "새로고침"}
            </button>
          </div>

          {detailError ? <p className="mt-2 text-red-300/90">{detailError}</p> : null}

          {detail ? (
            <div className="mt-3 space-y-3">
              <div className="rounded-sm border border-white/10 px-3 py-2">
                <p className="text-white/75 break-all">{detail.id}</p>
                <p className="mt-1 text-white/60">
                  {detail.category} · {detail.subjectType}
                </p>
                <p className="mt-1 text-white/60">
                  created: {formatDate(detail.createdAt)} · updated: {formatDate(detail.updatedAt)}
                </p>
                {detail.contactEmail ? (
                  <p className="mt-1 text-white/60 break-all">contact: {detail.contactEmail}</p>
                ) : null}
              </div>

              <div className="rounded-sm border border-white/10 px-3 py-2">
                <p className="text-white/75">Message</p>
                <p className="mt-1 whitespace-pre-wrap text-white/85">{detail.message}</p>
              </div>

              {detail.includeDiagnostics && detail.diagnostics ? (
                <div className="rounded-sm border border-white/10 px-3 py-2">
                  <p className="text-white/75">Diagnostics (safe)</p>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11px] text-white/70">
                    {JSON.stringify(detail.diagnostics, null, 2)}
                  </pre>
                </div>
              ) : (
                <p className="text-white/55">진단정보 첨부 없음</p>
              )}

              <label className="block text-white/70">
                Status
                <select
                  value={statusDraft}
                  onChange={(event) => setStatusDraft(event.target.value as SupportTicketStatus)}
                  className="mt-1 h-9 w-full rounded-sm border border-white/20 bg-[#161616] px-3 text-[12px]"
                >
                  {UPDATE_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-white/70">
                Admin Note
                <textarea
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value.slice(0, 4000))}
                  rows={5}
                  className="mt-1 w-full rounded-sm border border-white/20 bg-transparent px-3 py-2 text-[12px] outline-none"
                  placeholder="운영 메모"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  void saveDetail();
                }}
                disabled={!selectedTicketId || saving}
                className="h-9 px-3 rounded-sm border border-white/30 text-[12px] disabled:opacity-50"
              >
                {saving ? "저장중..." : "상태 저장"}
              </button>
            </div>
          ) : (
            <p className="mt-3 text-white/55">티켓을 선택해 상세를 확인하세요.</p>
          )}
        </div>
      </div>
    </div>
  );
}
