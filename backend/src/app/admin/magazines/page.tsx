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

type MagazineStatus = "draft" | "published" | "archived";

interface MagazineListItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  templateKey: string;
  themeKey: string;
  status: MagazineStatus;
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

export default function AdminMagazinesPage() {
  const [items, setItems] = useState<MagazineListItem[]>([]);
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
        const response = await adminFetch<AdminListResponse<MagazineListItem>>(
          `/api/admin/magazines?${params.toString()}`,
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
          <h1 className={styles.title}>Magazines</h1>
          <p className={styles.subtitle}>
            Update magazine metadata and curation sections.
          </p>
        </header>

        <section className={styles.card}>
          <form className={styles.toolbar} onSubmit={handleSearch}>
            <input
              className={styles.input}
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="Search by slug/title/subtitle"
              aria-label="Search magazines"
            />
            <select
              className={styles.select}
              value={statusInput}
              onChange={(event) => setStatusInput(event.target.value)}
              aria-label="Magazine status filter"
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <button type="submit" className={styles.buttonSecondary}>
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
          {loading ? <p className={styles.statusMuted}>Loading magazines...</p> : null}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Slug</th>
                  <th>Title</th>
                  <th>Status</th>
                  <th>Template</th>
                  <th>Theme</th>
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
                    <td>{item.templateKey}</td>
                    <td>{item.themeKey}</td>
                    <td>{new Date(item.updatedAt).toLocaleString()}</td>
                    <td>
                      <Link href={`/admin/magazines/${encodeURIComponent(item.slug)}`} className={styles.link}>
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={7} className={styles.statusMuted}>
                      No magazines found.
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
              aria-label="Previous magazines page"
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
              aria-label="Next magazines page"
            >
              Next
            </button>
          </div>
        </section>
      </section>
    </RequireAdmin>
  );
}

