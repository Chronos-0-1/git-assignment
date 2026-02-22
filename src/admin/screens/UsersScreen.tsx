import { FormEvent, useEffect, useState } from "react";
import { listUsers } from "../adminApiClient";
import type { AdminUserItem, PageInfo } from "../types";
import { isEndpointUnsupported, toErrorText, toKoreanDateTime } from "../utils";
import { UserDetailScreen } from "./UserDetailScreen";

const INITIAL_PAGE_INFO: PageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export function UsersScreen() {
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);
  const [pageInfo, setPageInfo] = useState<PageInfo>(INITIAL_PAGE_INFO);

  const load = async () => {
    setLoading(true);
    setError(null);
    setUnsupported(false);
    try {
      const response = await listUsers({
        q: appliedQuery || undefined,
        page,
        pageSize: 20,
      });
      setItems(response.items);
      setPageInfo(response.pageInfo);
      if (response.items.length > 0 && !selectedUser) {
        setSelectedUser(response.items[0]);
      }
      if (response.items.length === 0) {
        setSelectedUser(null);
      }
    } catch (err) {
      setItems([]);
      setSelectedUser(null);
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
  }, [page, appliedQuery]);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedQuery(query.trim());
  };

  return (
    <section className="admin-screen">
      <h2>Users</h2>
      <p className="admin-muted">이메일 기준으로 유저를 찾고 entitlement/reconcile을 실행할 수 있습니다.</p>

      <form className="admin-filter-row" onSubmit={handleSearch}>
        <label htmlFor="users-search">Search</label>
        <input
          id="users-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="email 검색"
          aria-label="Search users by email"
        />
        <button type="submit" aria-label="Apply users search">
          Search
        </button>
      </form>

      {error ? <p className="admin-error">{error}</p> : null}
      {unsupported ? <p className="admin-muted">backend에서 users endpoint가 아직 없습니다.</p> : null}
      {loading ? <p className="admin-muted">유저 목록을 불러오는 중...</p> : null}

      {!unsupported ? (
        <div className="admin-grid-two">
          <div className="admin-card">
            <h3>User List</h3>
            {!loading && items.length === 0 ? <p className="admin-muted">검색 결과가 없습니다.</p> : null}
            <ul className="admin-list admin-list-selectable">
              {items.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    className={selectedUser?.id === user.id ? "is-active" : ""}
                    onClick={() => setSelectedUser(user)}
                    aria-label={`Open user ${user.email ?? user.id}`}
                  >
                    <div>
                      <strong>{user.email ?? "No Email"}</strong>
                      <p>{user.id}</p>
                    </div>
                    <span>{user.deletedAt ? "삭제됨" : toKoreanDateTime(user.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="admin-pagination">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={!pageInfo.hasPreviousPage}
                aria-label="Previous users page"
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
                aria-label="Next users page"
              >
                Next
              </button>
            </div>
          </div>

          {selectedUser ? (
            <UserDetailScreen user={selectedUser} />
          ) : (
            <div className="admin-card">
              <h3>User Detail</h3>
              <p className="admin-muted">좌측 목록에서 사용자를 선택하세요.</p>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
