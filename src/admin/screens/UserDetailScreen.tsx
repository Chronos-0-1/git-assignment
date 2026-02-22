import { useEffect, useState } from "react";
import { getUserEntitlements, runUserReconcile } from "../adminApiClient";
import type { AdminUserItem, EntitlementItem } from "../types";
import { isEndpointUnsupported, toErrorText, toKoreanDateTime } from "../utils";

interface UserDetailScreenProps {
  user: AdminUserItem;
}

export function UserDetailScreen({ user }: UserDetailScreenProps) {
  const [loading, setLoading] = useState(true);
  const [runningReconcile, setRunningReconcile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [items, setItems] = useState<EntitlementItem[]>([]);

  const loadEntitlements = async () => {
    setLoading(true);
    setError(null);
    setStatusText(null);
    setUnsupported(false);

    try {
      const response = await getUserEntitlements(user.id);
      setItems(response);
    } catch (err) {
      setItems([]);
      if (isEndpointUnsupported(err)) {
        setUnsupported(true);
      } else {
        setError(toErrorText(err));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEntitlements();
  }, [user.id]);

  const handleReconcile = async () => {
    setRunningReconcile(true);
    setError(null);
    setStatusText(null);
    try {
      const response = await runUserReconcile(user.id);
      setStatusText(`reconcile 상태: ${response.result.state} (${response.result.reason})`);
      await loadEntitlements();
    } catch (err) {
      setError(toErrorText(err));
    } finally {
      setRunningReconcile(false);
    }
  };

  return (
    <aside className="admin-card admin-user-detail">
      <h3>User Detail</h3>
      <p className="admin-muted">ID: {user.id}</p>
      <p className="admin-muted">Email: {user.email ?? "-"}</p>
      <p className="admin-muted">Deleted: {user.deletedAt ? toKoreanDateTime(user.deletedAt) : "-"}</p>

      <div className="admin-row">
        <button
          type="button"
          onClick={() => void handleReconcile()}
          disabled={runningReconcile}
          aria-label="Reconcile entitlements"
        >
          {runningReconcile ? "실행 중..." : "Reconcile Entitlements"}
        </button>
        <button
          type="button"
          onClick={() => void loadEntitlements()}
          disabled={loading}
          aria-label="Refresh entitlements"
        >
          Refresh
        </button>
      </div>

      {statusText ? <p className="admin-ok">{statusText}</p> : null}
      {error ? <p className="admin-error">{error}</p> : null}
      {unsupported ? <p className="admin-muted">backend에서 entitlements endpoint가 아직 없습니다.</p> : null}
      {loading ? <p className="admin-muted">권한 정보를 불러오는 중...</p> : null}

      {!loading && !unsupported && items.length === 0 ? (
        <p className="admin-muted">권한 항목이 없습니다.</p>
      ) : null}

      {!unsupported ? (
        <ul className="admin-list">
          {items.map((item) => (
            <li key={`${item.key}:${item.startedAt}`}>
              <div>
                <strong>{item.key}</strong>
                <p>{item.status}</p>
              </div>
              <span>{item.expiresAt ? toKoreanDateTime(item.expiresAt) : "-"}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </aside>
  );
}
