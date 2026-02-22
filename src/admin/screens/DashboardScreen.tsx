import { useEffect, useState } from "react";
import { listAuditLogs, listWebhookEvents } from "../adminApiClient";
import type { AdminView, AuditLogItem, AdminWebhookEventItem } from "../types";
import { isEndpointUnsupported, isForbidden, toErrorText, toKoreanDateTime } from "../utils";

interface DashboardScreenProps {
  onNavigate: (view: AdminView) => void;
}

export function DashboardScreen({ onNavigate }: DashboardScreenProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [auditItems, setAuditItems] = useState<AuditLogItem[]>([]);
  const [webhookItems, setWebhookItems] = useState<AdminWebhookEventItem[]>([]);
  const [auditUnsupported, setAuditUnsupported] = useState(false);
  const [webhookUnsupported, setWebhookUnsupported] = useState(false);
  const [auditForbidden, setAuditForbidden] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadSummary() {
      setLoading(true);
      setError(null);
      setAuditUnsupported(false);
      setWebhookUnsupported(false);
      setAuditForbidden(false);

      const [auditResult, webhookResult] = await Promise.allSettled([
        listAuditLogs({ page: 1, pageSize: 5 }),
        listWebhookEvents({ page: 1, pageSize: 5 }),
      ]);

      if (!active) return;

      if (auditResult.status === "fulfilled") {
        setAuditItems(auditResult.value.items);
      } else {
        setAuditItems([]);
        if (isEndpointUnsupported(auditResult.reason)) {
          setAuditUnsupported(true);
        } else if (isForbidden(auditResult.reason)) {
          setAuditForbidden(true);
        } else {
          setError(toErrorText(auditResult.reason));
        }
      }

      if (webhookResult.status === "fulfilled") {
        setWebhookItems(webhookResult.value.items);
      } else {
        setWebhookItems([]);
        if (isEndpointUnsupported(webhookResult.reason)) {
          setWebhookUnsupported(true);
        } else {
          setError((prev) => prev ?? toErrorText(webhookResult.reason));
        }
      }

      setLoading(false);
    }

    void loadSummary();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="admin-screen">
      <h2>Dashboard</h2>
      <p className="admin-muted">
        운영/CS 작업을 위한 최소 대시보드입니다. 권한이 없는 메뉴는 API에서 403으로 차단됩니다.
      </p>

      <div className="admin-grid-links">
        <button type="button" onClick={() => onNavigate("articles")} aria-label="Articles screen">
          Articles
        </button>
        <button type="button" onClick={() => onNavigate("users")} aria-label="Users screen">
          Users
        </button>
        <button type="button" onClick={() => onNavigate("transactions")} aria-label="Transactions screen">
          IAP Transactions
        </button>
        <button type="button" onClick={() => onNavigate("webhooks")} aria-label="Webhook events screen">
          Webhook Events
        </button>
        <button type="button" onClick={() => onNavigate("audit")} aria-label="Audit logs screen">
          Audit Logs
        </button>
        <button type="button" onClick={() => onNavigate("cron")} aria-label="Cron screen">
          Cron
        </button>
      </div>

      {error ? <p className="admin-error">{error}</p> : null}
      {loading ? <p className="admin-muted">요약 데이터를 불러오는 중...</p> : null}

      <div className="admin-grid-two">
        <div className="admin-card">
          <h3>최근 Audit Logs</h3>
          {auditUnsupported ? <p className="admin-muted">backend에서 audit endpoint가 아직 없습니다.</p> : null}
          {auditForbidden ? <p className="admin-muted">현재 토큰은 audit 조회 권한이 없습니다(403).</p> : null}
          {!auditUnsupported && !auditForbidden && auditItems.length === 0 && !loading ? (
            <p className="admin-muted">표시할 항목이 없습니다.</p>
          ) : null}
          {!auditUnsupported && !auditForbidden ? (
            <ul className="admin-list">
              {auditItems.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.action}</strong>
                    <p>{item.message ?? "-"}</p>
                  </div>
                  <span>{toKoreanDateTime(item.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="admin-card">
          <h3>최근 Webhook Events</h3>
          {webhookUnsupported ? (
            <p className="admin-muted">backend에서 webhook-events endpoint가 아직 없습니다.</p>
          ) : null}
          {!webhookUnsupported && webhookItems.length === 0 && !loading ? (
            <p className="admin-muted">표시할 항목이 없습니다.</p>
          ) : null}
          {!webhookUnsupported ? (
            <ul className="admin-list">
              {webhookItems.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>
                      {item.provider} / {item.status}
                    </strong>
                    <p>{item.eventId}</p>
                  </div>
                  <span>{toKoreanDateTime(item.receivedAt)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
