"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import RequireAdmin from "../_components/RequireAdmin";
import styles from "../_components/admin.module.css";
import {
  type AdminListResponse,
  type AdminPageInfo,
  adminFetch,
  formatAdminError,
} from "../_lib/adminFetch";

type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

interface ArticleListItem {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  status: ArticleStatus;
  publishedAt: string | null;
  scheduledAt: string | null;
  updatedAt: string;
}

const DEFAULT_PAGE_INFO: AdminPageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default function AdminArticlesPage() {
  const [items, setItems] = useState<ArticleListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<AdminPageInfo>(DEFAULT_PAGE_INFO);
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusInput, setStatusInput] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: "20",
        });
        if (query.trim()) params.set("q", query.trim());
        if (status.trim()) params.set("status", status);
        const response = await adminFetch<AdminListResponse<ArticleListItem>>(
          `/api/admin/articles?${params.toString()}`,
        );
        if (cancelled) return;
        setItems(response.items);
        setPageInfo(response.pageInfo);
      } catch (error) {
        if (!cancelled) setErrorMessage(formatAdminError(error));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
  }, [page, query, status]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setQuery(queryInput);
    setStatus(statusInput);
  };

  return (
    <RequireAdmin>
      <section className={styles.stack}>
        <header>
          <h1 className={styles.title}>Articles</h1>
          <p className={styles.subtitle}>
            Manage draft/scheduled/published/archived articles.
          </p>
        </header>

        <section className={styles.card}>
          <div className={styles.toolbar}>
            <Link href="/admin/articles/new" className={styles.button}>
              New Article
            </Link>
            <Link href="/admin/ops" className={styles.buttonSecondary}>
              Ops / Publish Tick
            </Link>
          </div>
        </section>

        <section className={styles.card}>
          <form className={styles.toolbar} onSubmit={handleSearch}>
            <input
              className={styles.input}
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="Search by slug/title/dek"
              aria-label="Search articles"
            />
            <select
              className={styles.select}
              value={statusInput}
              onChange={(event) => setStatusInput(event.target.value)}
              aria-label="Article status filter"
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <button type="submit" className={styles.buttonSecondary} aria-label="Search articles">
              Search
            </button>
          </form>
        </section>

        <section className={styles.card}>
          {errorMessage ? (
            <p className={styles.statusError} role="alert">
              {errorMessage}
            </p>
          ) : null}

          {loading ? <p className={styles.statusMuted}>Loading articles...</p> : null}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Slug</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Published</th>
                  <th>Scheduled</th>
                  <th>Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className={styles.mono}>{item.slug}</td>
                    <td>{item.title}</td>
                    <td>{item.status}</td>
                    <td>{item.publishedAt ? new Date(item.publishedAt).toLocaleString() : "-"}</td>
                    <td>{item.scheduledAt ? new Date(item.scheduledAt).toLocaleString() : "-"}</td>
                    <td>{new Date(item.updatedAt).toLocaleString()}</td>
                    <td>
                      <div className={styles.row}>
                        <Link href={`/admin/articles/${encodeURIComponent(item.slug)}`} className={styles.link}>
                          Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={7} className={styles.statusMuted}>
                      No articles found.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className={styles.row}>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={!pageInfo.hasPreviousPage}
              aria-label="Previous articles page"
            >
              Prev
            </button>
            <span className={styles.small}>
              Page {pageInfo.page} / {pageInfo.totalPages}
            </span>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => setPage((current) => current + 1)}
              disabled={!pageInfo.hasNextPage}
              aria-label="Next articles page"
            >
              Next
            </button>
          </div>
        </section>
      </section>
    </RequireAdmin>
  );
}

