"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import RequireAdmin from "../_components/RequireAdmin";
import styles from "../_components/admin.module.css";
import {
  type AdminDataResponse,
  type AdminListResponse,
  type AdminPageInfo,
  adminFetch,
  formatAdminError,
} from "../_lib/adminFetch";

interface AssetItem {
  id: string;
  url: string;
  alt: string;
  caption?: string;
  credit?: string;
  width?: number;
  height?: number;
  createdAt: string;
  mimeType?: string;
  sizeBytes?: number;
}

const DEFAULT_PAGE_INFO: AdminPageInfo = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default function AdminAssetsPage() {
  const [items, setItems] = useState<AssetItem[]>([]);
  const [pageInfo, setPageInfo] = useState<AdminPageInfo>(DEFAULT_PAGE_INFO);
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [uploading, setUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadCredit, setUploadCredit] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");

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
        if (query.trim()) {
          params.set("q", query.trim());
        }
        const response = await adminFetch<AdminListResponse<AssetItem>>(
          `/api/admin/assets?${params.toString()}`,
        );
        if (cancelled) return;
        setItems(response.items);
        setPageInfo(response.pageInfo);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(formatAdminError(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [page, query, reloadNonce]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setQuery(queryInput);
  };

  const handleUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!uploadFile) {
      setUploadMessage("Select an image file first.");
      return;
    }
    if (!uploadAlt.trim()) {
      setUploadMessage("Alt text is required.");
      return;
    }

    const formData = new FormData();
    formData.append("file", uploadFile);
    formData.append("alt", uploadAlt.trim());
    if (uploadCaption.trim()) {
      formData.append("caption", uploadCaption.trim());
    }
    if (uploadCredit.trim()) {
      formData.append("credit", uploadCredit.trim());
    }

    setUploading(true);
    setUploadMessage("");
    try {
      const response = await adminFetch<AdminDataResponse<AssetItem>>(
        "/api/admin/assets/upload",
        {
          method: "POST",
          rawBody: formData,
        },
      );
      setUploadMessage(`Uploaded asset ${response.data.id}.`);
      setUploadFile(null);
      setUploadAlt("");
      setUploadCaption("");
      setUploadCredit("");
      setPage(1);
      setReloadNonce((current) => current + 1);
    } catch (error) {
      setUploadMessage(formatAdminError(error));
    } finally {
      setUploading(false);
    }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setUploadMessage("Copied asset URL to clipboard.");
    } catch {
      setUploadMessage("Copy failed. Clipboard access is unavailable.");
    }
  };

  return (
    <RequireAdmin>
      <section className={styles.stack}>
        <header>
          <h1 className={styles.title}>Assets</h1>
          <p className={styles.subtitle}>Upload and manage image assets.</p>
        </header>

        <section className={styles.card}>
          <h2>Upload</h2>
          <form className={styles.stack} onSubmit={handleUpload}>
            <div className={styles.fieldGroup}>
              <label htmlFor="asset-file" className={styles.label}>
                Image file
              </label>
              <input
                id="asset-file"
                className={styles.input}
                type="file"
                accept="image/*"
                aria-label="Asset image file"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setUploadFile(file);
                }}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="asset-alt" className={styles.label}>
                Alt text
              </label>
              <input
                id="asset-alt"
                className={styles.input}
                value={uploadAlt}
                onChange={(event) => setUploadAlt(event.target.value)}
                aria-label="Asset alt text"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="asset-caption" className={styles.label}>
                Caption (optional)
              </label>
              <input
                id="asset-caption"
                className={styles.input}
                value={uploadCaption}
                onChange={(event) => setUploadCaption(event.target.value)}
                aria-label="Asset caption"
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="asset-credit" className={styles.label}>
                Credit (optional)
              </label>
              <input
                id="asset-credit"
                className={styles.input}
                value={uploadCredit}
                onChange={(event) => setUploadCredit(event.target.value)}
                aria-label="Asset credit"
              />
            </div>

            <button
              type="submit"
              className={styles.button}
              disabled={uploading}
              aria-label="Upload asset"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </form>

          {uploadMessage ? <p className={styles.statusMuted}>{uploadMessage}</p> : null}
        </section>

        <section className={styles.card}>
          <div className={styles.toolbar}>
            <h2>Asset List</h2>
            <form className={styles.toolbar} onSubmit={handleSearch}>
              <input
                className={styles.input}
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                placeholder="Search alt/caption/credit"
                aria-label="Search assets"
              />
              <button type="submit" className={styles.buttonSecondary} aria-label="Search assets">
                Search
              </button>
            </form>
          </div>

          {errorMessage ? (
            <p role="alert" className={styles.statusError}>
              {errorMessage}
            </p>
          ) : null}

          {loading ? <p className={styles.statusMuted}>Loading assets...</p> : null}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Preview</th>
                  <th>Alt</th>
                  <th>Meta</th>
                  <th>Created</th>
                  <th>URL</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Image
                        src={item.url}
                        alt={item.alt}
                        width={84}
                        height={56}
                        className={styles.imagePreview}
                        unoptimized
                      />
                    </td>
                    <td>{item.alt}</td>
                    <td>
                      <div className={styles.small}>
                        {item.mimeType ?? "-"} / {item.width ?? "-"}x{item.height ?? "-"}
                      </div>
                    </td>
                    <td>{new Date(item.createdAt).toLocaleString()}</td>
                    <td className={styles.mono}>
                      <a href={item.url} target="_blank" rel="noreferrer">
                        open
                      </a>
                    </td>
                    <td>
                      <div className={styles.row}>
                        <button
                          type="button"
                          className={styles.buttonSecondary}
                          aria-label={`Copy URL for asset ${item.id}`}
                          onClick={() => {
                            void copyUrl(item.url);
                          }}
                        >
                          Copy URL
                        </button>
                        <Link href={`/admin/assets?selected=${item.id}`} className={styles.link}>
                          ID
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && !loading ? (
                  <tr>
                    <td colSpan={6} className={styles.statusMuted}>
                      No assets found.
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
              aria-label="Previous assets page"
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
              aria-label="Next assets page"
            >
              Next
            </button>
          </div>
        </section>
      </section>
    </RequireAdmin>
  );
}
