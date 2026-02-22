"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  type AdminDataResponse,
  adminFetch,
  formatAdminError,
} from "../_lib/adminFetch";
import styles from "./admin.module.css";

type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

interface ArticleTag {
  slug: string;
  name: string;
}

interface ArticleAuthor {
  slug: string;
  name: string;
  bio?: string;
  role?: string;
  order: number;
}

interface AdminArticleDetail {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  status: ArticleStatus;
  coverAssetId: string | null;
  publishedAt: string | null;
  scheduledAt: string | null;
  blocks: unknown[];
  tags: ArticleTag[];
  authors: ArticleAuthor[];
  updatedAt: string;
}

interface ArticleEditorProps {
  articleKey?: string;
}

function normalizeCommaSeparated(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function toLocalDateTimeInput(value: string | null) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const offset = parsed.getTimezoneOffset() * 60_000;
  return new Date(parsed.getTime() - offset).toISOString().slice(0, 16);
}

function slugToFallbackName(slug: string) {
  const normalized = slug.replace(/[-_]+/g, " ").trim();
  if (!normalized) return slug;
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export default function ArticleEditor({ articleKey }: ArticleEditorProps) {
  const router = useRouter();
  const isEdit = Boolean(articleKey);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [id, setId] = useState<string>("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [dek, setDek] = useState("");
  const [coverAssetId, setCoverAssetId] = useState("");
  const [tagsCsv, setTagsCsv] = useState("");
  const [authorsCsv, setAuthorsCsv] = useState("");
  const [blocksText, setBlocksText] = useState("[]");
  const [status, setStatus] = useState<ArticleStatus>("draft");
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [scheduleInput, setScheduleInput] = useState("");

  const isBusy = saving || loading;
  const activeKey = useMemo(() => (slug.trim() || articleKey || "").trim(), [articleKey, slug]);

  useEffect(() => {
    if (!articleKey) return;

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const response = await adminFetch<AdminDataResponse<AdminArticleDetail>>(
          `/api/admin/articles/${encodeURIComponent(articleKey)}`,
        );
        if (cancelled) return;
        const article = response.data;
        setId(article.id);
        setSlug(article.slug);
        setTitle(article.title);
        setDek(article.dek ?? "");
        setCoverAssetId(article.coverAssetId ?? "");
        setTagsCsv(article.tags.map((tag) => tag.slug).join(", "));
        setAuthorsCsv(article.authors.map((author) => author.slug).join(", "));
        setBlocksText(JSON.stringify(article.blocks ?? [], null, 2));
        setStatus(article.status);
        setPublishedAt(article.publishedAt);
        setScheduledAt(article.scheduledAt);
        setScheduleInput(toLocalDateTimeInput(article.scheduledAt));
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
  }, [articleKey]);

  const buildPayload = () => {
    const parsedBlocks = JSON.parse(blocksText);
    if (!Array.isArray(parsedBlocks)) {
      throw new Error("blocks must be a JSON array.");
    }

    const tags = normalizeCommaSeparated(tagsCsv);
    const authorSlugs = normalizeCommaSeparated(authorsCsv);
    const authors = authorSlugs.map((authorSlug) => ({
      slug: authorSlug,
      name: slugToFallbackName(authorSlug),
      role: "author",
    }));

    return {
      slug: slug.trim() || undefined,
      title: title.trim(),
      dek: dek.trim() || undefined,
      coverAssetId: coverAssetId.trim() || null,
      tags,
      authors,
      blocks: parsedBlocks,
    };
  };

  const applyArticle = (article: AdminArticleDetail) => {
    setId(article.id);
    setSlug(article.slug);
    setTitle(article.title);
    setDek(article.dek ?? "");
    setCoverAssetId(article.coverAssetId ?? "");
    setTagsCsv(article.tags.map((tag) => tag.slug).join(", "));
    setAuthorsCsv(article.authors.map((author) => author.slug).join(", "));
    setBlocksText(JSON.stringify(article.blocks ?? [], null, 2));
    setStatus(article.status);
    setPublishedAt(article.publishedAt);
    setScheduledAt(article.scheduledAt);
    setScheduleInput(toLocalDateTimeInput(article.scheduledAt));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      const payload = buildPayload();
      if (!payload.title) {
        throw new Error("title is required.");
      }

      if (isEdit && articleKey) {
        const response = await adminFetch<AdminDataResponse<AdminArticleDetail>>(
          `/api/admin/articles/${encodeURIComponent(articleKey)}`,
          {
            method: "PATCH",
            body: payload,
          },
        );
        applyArticle(response.data);
        setMessage("Article updated.");
        if (response.data.slug !== articleKey) {
          router.replace(`/admin/articles/${encodeURIComponent(response.data.slug)}`);
        }
      } else {
        const response = await adminFetch<AdminDataResponse<AdminArticleDetail>>(
          "/api/admin/articles",
          {
            method: "POST",
            body: payload,
          },
        );
        applyArticle(response.data);
        setMessage("Article created.");
        router.replace(`/admin/articles/${encodeURIComponent(response.data.slug)}`);
      }
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setSaving(false);
    }
  };

  const runStatusAction = async (action: "publish" | "archive" | "unpublish" | "schedule") => {
    const key = (articleKey ?? activeKey).trim();
    if (!key) {
      setErrorMessage("Article key is missing.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setMessage("");
    try {
      if (action === "schedule") {
        if (!scheduleInput) {
          throw new Error("scheduledAt is required.");
        }
        const scheduleIso = new Date(scheduleInput).toISOString();
        const scheduleResponse = await adminFetch<AdminDataResponse<AdminArticleDetail>>(
          `/api/admin/articles/${encodeURIComponent(key)}/schedule`,
          {
            method: "POST",
            body: { scheduledAt: scheduleIso },
          },
        );
        applyArticle(scheduleResponse.data);
      } else {
        const response = await adminFetch<AdminDataResponse<AdminArticleDetail>>(
          `/api/admin/articles/${encodeURIComponent(key)}/${action}`,
          { method: "POST" },
        );
        applyArticle(response.data);
      }

      setMessage(`Action "${action}" completed.`);
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className={styles.card}>
        <p className={styles.statusMuted}>Loading article...</p>
      </section>
    );
  }

  return (
    <section className={styles.stack}>
      <header className={styles.row}>
        <h1 className={styles.title}>{isEdit ? "Edit Article" : "New Article"}</h1>
        <Link href="/admin/articles" className={styles.buttonSecondary}>
          Back to list
        </Link>
      </header>

      <form onSubmit={handleSave} className={styles.card}>
        <div className={styles.stack}>
          <div className={styles.fieldGroup}>
            <label htmlFor="article-slug" className={styles.label}>
              Slug
            </label>
            <input
              id="article-slug"
              className={styles.input}
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder="example-article-slug"
              aria-label="Article slug"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="article-title" className={styles.label}>
              Title
            </label>
            <input
              id="article-title"
              className={styles.input}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-label="Article title"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="article-dek" className={styles.label}>
              Dek
            </label>
            <textarea
              id="article-dek"
              className={styles.textarea}
              value={dek}
              onChange={(event) => setDek(event.target.value)}
              aria-label="Article dek"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="article-cover" className={styles.label}>
              Cover Asset ID (optional)
            </label>
            <input
              id="article-cover"
              className={styles.input}
              value={coverAssetId}
              onChange={(event) => setCoverAssetId(event.target.value)}
              aria-label="Article cover asset id"
            />
            <p className={styles.small}>
              Find/upload assets in <Link href="/admin/assets">Assets</Link>.
            </p>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="article-tags" className={styles.label}>
              Tags (comma-separated)
            </label>
            <input
              id="article-tags"
              className={styles.input}
              value={tagsCsv}
              onChange={(event) => setTagsCsv(event.target.value)}
              placeholder="premium, space, science"
              aria-label="Article tags"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="article-authors" className={styles.label}>
              Author slugs (comma-separated)
            </label>
            <input
              id="article-authors"
              className={styles.input}
              value={authorsCsv}
              onChange={(event) => setAuthorsCsv(event.target.value)}
              placeholder="john-doe, jane-smith"
              aria-label="Article authors"
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="article-blocks" className={styles.label}>
              Blocks JSON
            </label>
            <textarea
              id="article-blocks"
              className={`${styles.textarea} ${styles.jsonText}`}
              value={blocksText}
              onChange={(event) => setBlocksText(event.target.value)}
              aria-label="Article blocks JSON"
            />
          </div>

          <div className={styles.row}>
            <button
              type="submit"
              className={styles.button}
              disabled={isBusy}
              aria-label="Save article draft"
            >
              {saving ? "Saving..." : "Save Draft"}
            </button>
            <span className={styles.small}>
              Current status: <strong>{status}</strong>
            </span>
            {id ? <span className={styles.small}>ID: {id}</span> : null}
          </div>

          {message ? <p className={styles.statusSuccess}>{message}</p> : null}
          {errorMessage ? (
            <p className={styles.statusError} role="alert">
              {errorMessage}
            </p>
          ) : null}
        </div>
      </form>

      {isEdit ? (
        <section className={styles.card}>
          <h2>State Actions</h2>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                void runStatusAction("publish");
              }}
              disabled={isBusy}
              aria-label="Publish article"
            >
              Publish
            </button>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                void runStatusAction("unpublish");
              }}
              disabled={isBusy}
              aria-label="Unpublish article"
            >
              Unpublish (admin)
            </button>
            <button
              type="button"
              className={styles.buttonDanger}
              onClick={() => {
                void runStatusAction("archive");
              }}
              disabled={isBusy}
              aria-label="Archive article"
            >
              Archive
            </button>
          </div>

          <div className={styles.stack}>
            <div className={styles.fieldGroup}>
              <label htmlFor="schedule-at" className={styles.label}>
                Schedule at
              </label>
              <input
                id="schedule-at"
                type="datetime-local"
                className={styles.input}
                value={scheduleInput}
                onChange={(event) => setScheduleInput(event.target.value)}
                aria-label="Scheduled datetime"
              />
            </div>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                void runStatusAction("schedule");
              }}
              disabled={isBusy}
              aria-label="Schedule article publication"
            >
              Schedule
            </button>
          </div>

          <div className={styles.small}>
            <div>PublishedAt: {publishedAt ? new Date(publishedAt).toLocaleString() : "-"}</div>
            <div>ScheduledAt: {scheduledAt ? new Date(scheduledAt).toLocaleString() : "-"}</div>
          </div>

          <div className={styles.row}>
            <a
              href={`/api/articles/${encodeURIComponent(slug)}`}
              target="_blank"
              rel="noreferrer"
              className={styles.link}
            >
              Open Public API
            </a>
          </div>
        </section>
      ) : null}
    </section>
  );
}

