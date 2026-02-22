import { FormEvent, useEffect, useState } from "react";
import { listAuditLogs } from "../adminApiClient";
import type { AuditLogItem, PageInfo } from "../types";
import { isEndpointUnsupported, isForbidden, toErrorText, toKoreanDateTime } from "../utils";

const INITIAL_PAGE_INFO: PageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

interface AuditFilters {
  action: string;
  actorUserId: string;
}

const DEFAULT_FILTERS: AuditFilters = {
  action: "",
  actorUserId: "",
};

export function AuditLogsScreen() {
  const [filters, setFilters] = useState<AuditFilters>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<AuditFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>(INITIAL_PAGE_INFO);

  const load = async () => {
    setLoading(true);
    setError(null);
    setUnsupported(false);
    setForbidden(false);
    try {
      const response = await listAuditLogs({
        action: applied.action || undefined,
        actorUserId: applied.actorUserId || undefined,
        page,
        pageSize: 20,
      });
      setItems(response.items);
      setPageInfo(response.pageInfo);
    } catch (err) {
      setItems([]);
      setPageInfo(INITIAL_PAGE_INFO);
      if (isEndpointUnsupported(err)) {
        setUnsupported(true);
      } else if (isForbidden(err)) {
        setForbidden(true);
      } else {
        setError(toErrorText(err));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [page, applied]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setApplied({
      action: filters.action.trim(),
      actorUserId: filters.actorUserId.trim(),
    });
  };

  return (
    <section className="admin-screen">
      <h2>Audit Logs</h2>
      <p className="admin-muted">
        민감정보는 backend에서 sanitize되어 내려옵니다. 이 화면은 admin 전용일 수 있습니다.
      </p>

      <form className="admin-filter-grid" onSubmit={handleSubmit}>
        <label htmlFor="audit-action">Action</label>
        <input
          id="audit-action"
          value={filters.action}
          onChange={(event) => setFilters((prev) => ({ ...prev, action: event.target.value }))}
          aria-label="Filter audit logs by action"
        />

        <label htmlFor="audit-actor-user-id">Actor User ID</label>
        <input
          id="audit-actor-user-id"
          value={filters.actorUserId}
          onChange={(event) => setFilters((prev) => ({ ...prev, actorUserId: event.target.value }))}
          aria-label="Filter audit logs by actor user id"
        />

        <button type="submit" aria-label="Apply audit filters">
          Apply Filters
        </button>
      </form>

      {error ? <p className="admin-error">{error}</p> : null}
      {unsupported ? <p className="admin-muted">backend에서 audit-logs endpoint가 아직 없습니다.</p> : null}
      {forbidden ? <p className="admin-muted">현재 토큰은 audit logs 조회 권한이 없습니다(403).</p> : null}
      {loading ? <p className="admin-muted">Audit 로그를 불러오는 중...</p> : null}

      {!unsupported && !forbidden ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Message</th>
                <th>Request ID</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.action}</td>
                  <td>{item.actorUserId ?? "-"}</td>
                  <td>{item.targetType ? `${item.targetType}:${item.targetId ?? "-"}` : "-"}</td>
                  <td>{item.message ?? "-"}</td>
                  <td>{item.requestId ?? "-"}</td>
                  <td>{toKoreanDateTime(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {!unsupported && !forbidden ? (
        <div className="admin-pagination">
          <button
            type="button"
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={!pageInfo.hasPreviousPage}
            aria-label="Previous audit logs page"
          >
            Prev
          </button>
          <span>
            {pageInfo.page} / {pageInfo.totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((prev) => prev + 1)}
            disabled={!pageInfo.hasNextPage}
            aria-label="Next audit logs page"
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}
