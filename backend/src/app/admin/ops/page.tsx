"use client";

import { FormEvent, useEffect, useState } from "react";
import RequireAdmin from "../_components/RequireAdmin";
import styles from "../_components/admin.module.css";
import { type AdminDataResponse, type AdminListResponse, adminFetch, formatAdminError } from "../_lib/adminFetch";

interface AdminOpsSummary {
  failedWebhooks: number;
  pendingDeletionRequests: number;
  activeUsers: number;
  activeSessions: number;
  recentErrors: {
    webhookFailed24h: number;
    iapVerifyFailure24h: number;
  };
  updatedAt: string;
}

interface AdminWebhookItem {
  id: string;
  provider: string;
  eventId: string;
  status: string;
  receivedAt: string;
  processedAt: string | null;
  error: string | null;
}

const EMPTY_SUMMARY: AdminOpsSummary = {
  failedWebhooks: 0,
  pendingDeletionRequests: 0,
  activeUsers: 0,
  activeSessions: 0,
  recentErrors: {
    webhookFailed24h: 0,
    iapVerifyFailure24h: 0,
  },
  updatedAt: new Date(0).toISOString(),
};

export default function AdminOpsPage() {
  const [summary, setSummary] = useState<AdminOpsSummary>(EMPTY_SUMMARY);
  const [failedWebhooks, setFailedWebhooks] = useState<AdminWebhookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [runningTick, setRunningTick] = useState(false);
  const [retryingWebhookId, setRetryingWebhookId] = useState<string | null>(null);
  const [syncingUserId, setSyncingUserId] = useState("");
  const [syncLoading, setSyncLoading] = useState(false);

  const loadOps = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [summaryResponse, webhooksResponse] = await Promise.all([
        adminFetch<AdminDataResponse<AdminOpsSummary>>("/api/admin/ops/summary"),
        adminFetch<AdminListResponse<AdminWebhookItem>>(
          "/api/admin/ops/webhooks?provider=revenuecat&status=FAILED&page=1&pageSize=20",
        ),
      ]);

      setSummary(summaryResponse.data);
      setFailedWebhooks(webhooksResponse.items);
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOps();
  }, []);

  const runPublishTick = async () => {
    setRunningTick(true);
    setActionMessage("");
    setErrorMessage("");
    try {
      const response = await adminFetch<AdminDataResponse<{ processed: number }>>(
        "/api/admin/ops/publish-tick",
        { method: "POST" },
      );
      setActionMessage(`Publish tick executed: processed=${response.data.processed}`);
      await loadOps();
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setRunningTick(false);
    }
  };

  const retryWebhook = async (id: string) => {
    setRetryingWebhookId(id);
    setActionMessage("");
    setErrorMessage("");
    try {
      await adminFetch<AdminDataResponse<{ ok: boolean }>>(
        `/api/admin/ops/webhooks/${encodeURIComponent(id)}/retry`,
        {
          method: "POST",
        },
      );
      setActionMessage(`Webhook retry queued for ${id}.`);
      await loadOps();
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setRetryingWebhookId(null);
    }
  };

  const handleEntitlementSync = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const userId = syncingUserId.trim();
    if (!userId) {
      setErrorMessage("userId is required.");
      return;
    }
    setSyncLoading(true);
    setActionMessage("");
    setErrorMessage("");
    try {
      await adminFetch<AdminDataResponse<{ ok: boolean }>>(
        `/api/admin/entitlements/${encodeURIComponent(userId)}/sync`,
        {
          method: "POST",
        },
      );
      setActionMessage(`Entitlement sync completed for userId=${userId}.`);
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setSyncLoading(false);
    }
  };

  return (
    <RequireAdmin>
      <section className={styles.stack}>
        <header>
          <h1 className={styles.title}>Ops</h1>
          <p className={styles.subtitle}>
            Operational summary, publish tick, webhook retry, and entitlement sync.
          </p>
        </header>

        {errorMessage ? (
          <p className={styles.statusError} role="alert">
            {errorMessage}
          </p>
        ) : null}
        {actionMessage ? <p className={styles.statusSuccess}>{actionMessage}</p> : null}

        {loading ? (
          <section className={styles.card}>
            <p className={styles.statusMuted}>Loading ops data...</p>
          </section>
        ) : (
          <section className={styles.grid}>
            <article className={styles.card}>
              <h2>Failed Webhooks</h2>
              <p>{summary.failedWebhooks}</p>
            </article>
            <article className={styles.card}>
              <h2>Pending Deletion Requests</h2>
              <p>{summary.pendingDeletionRequests}</p>
            </article>
            <article className={styles.card}>
              <h2>Active Users</h2>
              <p>{summary.activeUsers}</p>
            </article>
            <article className={styles.card}>
              <h2>Active Sessions</h2>
              <p>{summary.activeSessions}</p>
            </article>
          </section>
        )}

        <section className={styles.card}>
          <h2>Actions</h2>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                void runPublishTick();
              }}
              disabled={runningTick}
              aria-label="Run publish tick"
            >
              {runningTick ? "Running..." : "Run Publish Tick"}
            </button>
          </div>
          <p className={styles.small}>
            Last updated: {new Date(summary.updatedAt).toLocaleString()}
          </p>
        </section>

        <section className={styles.card}>
          <h2>Entitlement Sync</h2>
          <form className={styles.row} onSubmit={handleEntitlementSync}>
            <input
              className={styles.input}
              value={syncingUserId}
              onChange={(event) => setSyncingUserId(event.target.value)}
              placeholder="User ID"
              aria-label="User ID for entitlement sync"
            />
            <button type="submit" className={styles.buttonSecondary} disabled={syncLoading}>
              {syncLoading ? "Syncing..." : "Sync Entitlement"}
            </button>
          </form>
        </section>

        <section className={styles.card}>
          <h2>Failed RevenueCat Webhooks</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Event ID</th>
                  <th>Status</th>
                  <th>Received</th>
                  <th>Error</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {failedWebhooks.map((webhook) => (
                  <tr key={webhook.id}>
                    <td className={styles.mono}>{webhook.id}</td>
                    <td className={styles.mono}>{webhook.eventId}</td>
                    <td>{webhook.status}</td>
                    <td>{new Date(webhook.receivedAt).toLocaleString()}</td>
                    <td>{webhook.error ?? "-"}</td>
                    <td>
                      <button
                        type="button"
                        className={styles.buttonSecondary}
                        onClick={() => {
                          void retryWebhook(webhook.id);
                        }}
                        disabled={retryingWebhookId === webhook.id}
                        aria-label={`Retry webhook ${webhook.id}`}
                      >
                        {retryingWebhookId === webhook.id ? "Retrying..." : "Retry"}
                      </button>
                    </td>
                  </tr>
                ))}
                {failedWebhooks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className={styles.statusMuted}>
                      No failed webhooks.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </section>
    </RequireAdmin>
  );
}

