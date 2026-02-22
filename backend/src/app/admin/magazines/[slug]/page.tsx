"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import RequireAdmin from "../../_components/RequireAdmin";
import styles from "../../_components/admin.module.css";
import {
  type AdminDataResponse,
  adminFetch,
  formatAdminError,
} from "../../_lib/adminFetch";

type MagazineStatus = "draft" | "published" | "archived";

interface MagazineSectionInput {
  key?: string;
  title: string;
  description?: string;
  articleSlugs?: string[];
}

interface AdminMagazineDetail {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  templateKey: string;
  themeKey: string;
  status: MagazineStatus;
  featured: boolean;
  coverAssetId: string | null;
  sections: MagazineSectionInput[];
  featuredArticleSlugs: string[];
  updatedAt: string;
}

function parseStringArray(value: string) {
  const parsed = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error("featured must be a JSON array.");
  }
  const result = parsed.map((entry) => String(entry).trim()).filter(Boolean);
  return result;
}

function parseSections(value: string) {
  const parsed = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new Error("sections must be a JSON array.");
  }

  return parsed.map((section) => {
    if (typeof section !== "object" || section === null) {
      throw new Error("section must be an object.");
    }
    const title = String((section as { title?: unknown }).title ?? "").trim();
    if (!title) {
      throw new Error("section.title is required.");
    }
    const descriptionRaw = (section as { description?: unknown }).description;
    const articleSlugsRaw = (section as { articleSlugs?: unknown }).articleSlugs;
    const articleSlugs = Array.isArray(articleSlugsRaw)
      ? articleSlugsRaw.map((slug) => String(slug).trim()).filter(Boolean)
      : [];

    return {
      title,
      description:
        typeof descriptionRaw === "string" && descriptionRaw.trim()
          ? descriptionRaw.trim()
          : undefined,
      articleSlugs,
    };
  });
}

export default function AdminMagazineDetailPage() {
  const params = useParams<{ slug: string }>();
  const slugParam = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [savingBasic, setSavingBasic] = useState(false);
  const [savingCuration, setSavingCuration] = useState(false);
  const [runningAction, setRunningAction] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [id, setId] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [templateKey, setTemplateKey] = useState("");
  const [themeKey, setThemeKey] = useState("");
  const [coverAssetId, setCoverAssetId] = useState("");
  const [featuredFlag, setFeaturedFlag] = useState(false);
  const [status, setStatus] = useState<MagazineStatus>("draft");
  const [featuredJson, setFeaturedJson] = useState("[]");
  const [sectionsJson, setSectionsJson] = useState("[]");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMessage("");
      try {
        const response = await adminFetch<AdminDataResponse<AdminMagazineDetail>>(
          `/api/admin/magazines/${encodeURIComponent(slugParam)}`,
        );
        if (cancelled) return;
        const magazine = response.data;
        setId(magazine.id);
        setSlug(magazine.slug);
        setTitle(magazine.title);
        setSubtitle(magazine.subtitle ?? "");
        setTemplateKey(magazine.templateKey);
        setThemeKey(magazine.themeKey);
        setCoverAssetId(magazine.coverAssetId ?? "");
        setFeaturedFlag(magazine.featured);
        setStatus(magazine.status);
        setFeaturedJson(JSON.stringify(magazine.featuredArticleSlugs ?? [], null, 2));
        setSectionsJson(JSON.stringify(magazine.sections ?? [], null, 2));
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(formatAdminError(error));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
  }, [slugParam]);

  const applyMagazine = (magazine: AdminMagazineDetail) => {
    setId(magazine.id);
    setSlug(magazine.slug);
    setTitle(magazine.title);
    setSubtitle(magazine.subtitle ?? "");
    setTemplateKey(magazine.templateKey);
    setThemeKey(magazine.themeKey);
    setCoverAssetId(magazine.coverAssetId ?? "");
    setFeaturedFlag(magazine.featured);
    setStatus(magazine.status);
    setFeaturedJson(JSON.stringify(magazine.featuredArticleSlugs ?? [], null, 2));
    setSectionsJson(JSON.stringify(magazine.sections ?? [], null, 2));
  };

  const saveBasic = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingBasic(true);
    setMessage("");
    setErrorMessage("");
    try {
      const response = await adminFetch<AdminDataResponse<AdminMagazineDetail>>(
        `/api/admin/magazines/${encodeURIComponent(slugParam)}`,
        {
          method: "PATCH",
          body: {
            slug: slug.trim(),
            title: title.trim(),
            subtitle: subtitle.trim() || null,
            templateKey: templateKey.trim(),
            themeKey: themeKey.trim(),
            coverAssetId: coverAssetId.trim() || null,
            featured: featuredFlag,
          },
        },
      );
      applyMagazine(response.data);
      setMessage("Magazine basic fields updated.");
      if (response.data.slug !== slugParam) {
        router.replace(`/admin/magazines/${encodeURIComponent(response.data.slug)}`);
      }
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setSavingBasic(false);
    }
  };

  const saveCuration = async () => {
    setSavingCuration(true);
    setMessage("");
    setErrorMessage("");
    try {
      const featured = parseStringArray(featuredJson);
      const sections = parseSections(sectionsJson);
      const response = await adminFetch<AdminDataResponse<AdminMagazineDetail>>(
        `/api/admin/magazines/${encodeURIComponent(slugParam)}/curation`,
        {
          method: "PUT",
          body: { featured, sections },
        },
      );
      applyMagazine(response.data);
      setMessage("Magazine curation updated.");
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setSavingCuration(false);
    }
  };

  const runAction = async (action: "publish" | "unpublish" | "archive") => {
    setRunningAction(true);
    setMessage("");
    setErrorMessage("");
    try {
      const response = await adminFetch<AdminDataResponse<AdminMagazineDetail>>(
        `/api/admin/magazines/${encodeURIComponent(slugParam)}/${action}`,
        { method: "POST" },
      );
      applyMagazine(response.data);
      setMessage(`Action "${action}" completed.`);
    } catch (error) {
      setErrorMessage(formatAdminError(error));
    } finally {
      setRunningAction(false);
    }
  };

  if (loading) {
    return (
      <RequireAdmin>
        <section className={styles.card}>
          <p className={styles.statusMuted}>Loading magazine...</p>
        </section>
      </RequireAdmin>
    );
  }

  return (
    <RequireAdmin>
      <section className={styles.stack}>
        <header className={styles.row}>
          <h1 className={styles.title}>Edit Magazine</h1>
          <Link href="/admin/magazines" className={styles.buttonSecondary}>
            Back to list
          </Link>
        </header>

        <form onSubmit={saveBasic} className={styles.card}>
          <div className={styles.stack}>
            <div className={styles.small}>ID: {id}</div>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="magazine-slug">
                Slug
              </label>
              <input
                id="magazine-slug"
                className={styles.input}
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="magazine-title">
                Title
              </label>
              <input
                id="magazine-title"
                className={styles.input}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="magazine-subtitle">
                Subtitle
              </label>
              <input
                id="magazine-subtitle"
                className={styles.input}
                value={subtitle}
                onChange={(event) => setSubtitle(event.target.value)}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="magazine-template">
                Template Key
              </label>
              <input
                id="magazine-template"
                className={styles.input}
                value={templateKey}
                onChange={(event) => setTemplateKey(event.target.value)}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="magazine-theme">
                Theme Key
              </label>
              <input
                id="magazine-theme"
                className={styles.input}
                value={themeKey}
                onChange={(event) => setThemeKey(event.target.value)}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor="magazine-cover-id">
                Cover Asset ID
              </label>
              <input
                id="magazine-cover-id"
                className={styles.input}
                value={coverAssetId}
                onChange={(event) => setCoverAssetId(event.target.value)}
              />
              <p className={styles.small}>
                Find/upload assets in <Link href="/admin/assets">Assets</Link>.
              </p>
            </div>
            <label className={styles.row}>
              <input
                type="checkbox"
                checked={featuredFlag}
                onChange={(event) => setFeaturedFlag(event.target.checked)}
                aria-label="Mark magazine as featured"
              />
              Featured Magazine
            </label>

            <div className={styles.row}>
              <button type="submit" className={styles.button} disabled={savingBasic}>
                {savingBasic ? "Saving..." : "Save Basic"}
              </button>
              <span className={styles.small}>Status: {status}</span>
            </div>
          </div>
        </form>

        <section className={styles.card}>
          <h2>Curation JSON</h2>
          <div className={styles.stack}>
            <div className={styles.fieldGroup}>
              <label htmlFor="featured-json" className={styles.label}>
                Featured Article Slugs JSON
              </label>
              <textarea
                id="featured-json"
                className={`${styles.textarea} ${styles.jsonText}`}
                value={featuredJson}
                onChange={(event) => setFeaturedJson(event.target.value)}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label htmlFor="sections-json" className={styles.label}>
                Sections JSON
              </label>
              <textarea
                id="sections-json"
                className={`${styles.textarea} ${styles.jsonText}`}
                value={sectionsJson}
                onChange={(event) => setSectionsJson(event.target.value)}
              />
            </div>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                void saveCuration();
              }}
              disabled={savingCuration}
            >
              {savingCuration ? "Saving..." : "Save Curation"}
            </button>
          </div>
        </section>

        <section className={styles.card}>
          <h2>State Actions</h2>
          <div className={styles.row}>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                void runAction("publish");
              }}
              disabled={runningAction}
            >
              Publish
            </button>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => {
                void runAction("unpublish");
              }}
              disabled={runningAction}
            >
              Unpublish (admin)
            </button>
            <button
              type="button"
              className={styles.buttonDanger}
              onClick={() => {
                void runAction("archive");
              }}
              disabled={runningAction}
            >
              Archive
            </button>
          </div>
        </section>

        {message ? <p className={styles.statusSuccess}>{message}</p> : null}
        {errorMessage ? (
          <p className={styles.statusError} role="alert">
            {errorMessage}
          </p>
        ) : null}
      </section>
    </RequireAdmin>
  );
}

