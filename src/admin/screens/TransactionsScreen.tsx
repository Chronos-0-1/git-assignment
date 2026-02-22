import { FormEvent, useEffect, useState } from "react";
import { listTransactions } from "../adminApiClient";
import type { AdminIapTransactionItem, PageInfo } from "../types";
import { isEndpointUnsupported, toErrorText, toKoreanDateTime } from "../utils";

const INITIAL_PAGE_INFO: PageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

interface TransactionFilters {
  userId: string;
  platform: "" | "APPLE" | "GOOGLE";
  status: string;
  storeProductId: string;
}

const DEFAULT_FILTERS: TransactionFilters = {
  userId: "",
  platform: "",
  status: "",
  storeProductId: "",
};

export function TransactionsScreen() {
  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<TransactionFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [items, setItems] = useState<AdminIapTransactionItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>(INITIAL_PAGE_INFO);

  const load = async () => {
    setLoading(true);
    setError(null);
    setUnsupported(false);
    try {
      const response = await listTransactions({
        userId: applied.userId || undefined,
        platform: applied.platform || undefined,
        status: applied.status || undefined,
        storeProductId: applied.storeProductId || undefined,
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
    setApplied({ ...filters, userId: filters.userId.trim(), status: filters.status.trim(), storeProductId: filters.storeProductId.trim() });
  };

  return (
    <section className="admin-screen">
      <h2>IAP Transactions</h2>
      <p className="admin-muted">
        purchaseToken/receipt는 표시하지 않습니다. 운영에는 userId/platform/status 필터를 우선 사용하세요.
      </p>

      <form className="admin-filter-grid" onSubmit={handleSubmit}>
        <label htmlFor="tx-user-id">User ID</label>
        <input
          id="tx-user-id"
          value={filters.userId}
          onChange={(event) => setFilters((prev) => ({ ...prev, userId: event.target.value }))}
          aria-label="Filter transactions by user id"
        />

        <label htmlFor="tx-platform">Platform</label>
        <select
          id="tx-platform"
          value={filters.platform}
          onChange={(event) =>
            setFilters((prev) => ({ ...prev, platform: event.target.value as TransactionFilters["platform"] }))
          }
          aria-label="Filter transactions by platform"
        >
          <option value="">All</option>
          <option value="APPLE">APPLE</option>
          <option value="GOOGLE">GOOGLE</option>
        </select>

        <label htmlFor="tx-status">Status</label>
        <input
          id="tx-status"
          value={filters.status}
          onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value }))}
          aria-label="Filter transactions by status"
        />

        <label htmlFor="tx-product-id">Store Product ID</label>
        <input
          id="tx-product-id"
          value={filters.storeProductId}
          onChange={(event) => setFilters((prev) => ({ ...prev, storeProductId: event.target.value }))}
          aria-label="Filter transactions by product id"
        />

        <button type="submit" aria-label="Apply transaction filters">
          Apply Filters
        </button>
      </form>

      {error ? <p className="admin-error">{error}</p> : null}
      {unsupported ? <p className="admin-muted">backend에서 iap transactions endpoint가 아직 없습니다.</p> : null}
      {loading ? <p className="admin-muted">트랜잭션 목록을 불러오는 중...</p> : null}

      {!unsupported ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Platform</th>
                <th>Status</th>
                <th>User</th>
                <th>Product</th>
                <th>Expires</th>
                <th>Updated</th>
                <th>RefHash</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.platform}</td>
                  <td>{item.status}</td>
                  <td>{item.userId ?? "-"}</td>
                  <td>{item.storeProductId}</td>
                  <td>{toKoreanDateTime(item.expiresAt)}</td>
                  <td>{toKoreanDateTime(item.updatedAt)}</td>
                  <td>{item.referenceHash ?? "-"}</td>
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
            aria-label="Previous transactions page"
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
            aria-label="Next transactions page"
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}
