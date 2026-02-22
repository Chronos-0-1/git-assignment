import { FormEvent, useEffect, useState } from "react";
import { listWebhookEvents } from "../adminApiClient";
import type { AdminWebhookEventItem, PageInfo } from "../types";
import { isEndpointUnsupported, toErrorText, toKoreanDateTime } from "../utils";

const INITIAL_PAGE_INFO: PageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

interface WebhookFilters {
  provider: string;
  status: "" | "RECEIVED" | "PROCESSING" | "PROCESSED" | "FAILED";
}

const DEFAULT_FILTERS: WebhookFilters = {
  provider: "",
  status: "",
};

export function WebhooksScreen() {
  const [filters, setFilters] = useState<WebhookFilters>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<WebhookFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [items, setItems] = useState<AdminWebhookEventItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>(INITIAL_PAGE_INFO);

  const load = async () => {
    setLoading(true);
    setError(null);
    setUnsupported(false);
    try {
      const response = await listWebhookEvents({
        provider: applied.provider || undefined,
        status: applied.status || undefined,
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
      provider: filters.provider.trim(),
      status: filters.status,
    });
  };

  return (
    <section className="admin-screen">
      <h2>Webhook Events</h2>
      <p className="admin-muted">Payload는 요약 정보만 표시합니다. raw payload dump는 금지됩니다.</p>

      <form className="admin-filter-grid" onSubmit={handleSubmit}>
        <label htmlFor="webhook-provider">Provider</label>
        <input
          id="webhook-provider"
          value={filters.provider}
          onChange={(event) => setFilters((prev) => ({ ...prev, provider: event.target.value }))}
          aria-label="Filter webhook events by provider"
        />

        <label htmlFor="webhook-status">Status</label>
        <select
          id="webhook-status"
          value={filters.status}
          onChange={(event) =>
            setFilters((prev) => ({ ...prev, status: event.target.value as WebhookFilters["status"] }))
          }
          aria-label="Filter webhook events by status"
        >
          <option value="">All</option>
          <option value="RECEIVED">RECEIVED</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="PROCESSED">PROCESSED</option>
          <option value="FAILED">FAILED</option>
        </select>
        <button type="submit" aria-label="Apply webhook filters">
          Apply Filters
        </button>
      </form>

      {error ? <p className="admin-error">{error}</p> : null}
      {unsupported ? <p className="admin-muted">backend에서 webhook-events endpoint가 아직 없습니다.</p> : null}
      {loading ? <p className="admin-muted">Webhook 이벤트를 불러오는 중...</p> : null}

      {!unsupported ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Status</th>
                <th>Event ID</th>
                <th>Received</th>
                <th>Processed</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.provider}</td>
                  <td>{item.status}</td>
                  <td>{item.eventId}</td>
                  <td>{toKoreanDateTime(item.receivedAt)}</td>
                  <td>{toKoreanDateTime(item.processedAt)}</td>
                  <td>{item.error ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {!unsupported ? (
        <div className="admin-pagination">
          <button
            type="button"
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            disabled={!pageInfo.hasPreviousPage}
            aria-label="Previous webhook page"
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
            aria-label="Next webhook page"
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}
