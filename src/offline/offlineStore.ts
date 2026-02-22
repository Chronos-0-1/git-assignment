import { articleDetailSchema } from "../contracts/content";
import type { ArticleDetailDTO } from "../lib/api";
import { getOfflineDb, type SavedArticleRecord } from "./db";

const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;
const MAX_SAVED_ARTICLES = 30;
const MAX_ASSETS_PER_ARTICLE = 12;
const MAX_ASSET_RECORDS = MAX_SAVED_ARTICLES * MAX_ASSETS_PER_ARTICLE;
const ASSET_CACHE_CONCURRENCY = 2;

const assetObjectUrlMap = new Map<string, { objectUrl: string; refs: number }>();

function nowMs() {
  return Date.now();
}

function normalizeSlug(slug: string) {
  const normalized = slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) {
    throw new Error("Invalid slug");
  }
  return normalized;
}

function toAbsoluteUrl(input: string) {
  const value = input.trim();
  if (!value) return null;

  try {
    return new URL(value).toString();
  } catch {
    const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
    if (configuredBaseUrl) {
      try {
        return new URL(value, configuredBaseUrl).toString();
      } catch {
        // Ignore invalid base URL and continue with runtime fallback.
      }
    }

    if (typeof window !== "undefined") {
      try {
        return new URL(value, window.location.origin).toString();
      } catch {
        return null;
      }
    }

    return null;
  }
}

function serializeSavedArticle(article: ArticleDetailDTO): SavedArticleRecord {
  const parsed = articleDetailSchema.parse(article);
  const savedAt = nowMs();

  return {
    slug: normalizeSlug(parsed.slug),
    savedAt,
    updatedAt: savedAt,
    title: parsed.title,
    dek: parsed.summary,
    magazineSlug: parsed.magazine?.slug,
    cover: parsed.cover
      ? {
          url: parsed.cover.url,
          alt: parsed.cover.alt,
        }
      : undefined,
    articleJson: JSON.stringify(parsed),
  };
}

function parseSavedArticleJson(raw: string): ArticleDetailDTO | null {
  try {
    const parsed = JSON.parse(raw);
    return articleDetailSchema.parse(parsed);
  } catch {
    return null;
  }
}

function collectArticleAssetUrls(article: ArticleDetailDTO) {
  const urls: string[] = [];

  if (article.cover?.url) {
    const coverUrl = toAbsoluteUrl(article.cover.url);
    if (coverUrl) urls.push(coverUrl);
  }

  for (const block of article.blocks) {
    if (block.type === "figure") {
      const figureUrl = toAbsoluteUrl(block.figure.url);
      if (figureUrl) urls.push(figureUrl);
      continue;
    }
    if (block.type === "stickyScene" && block.mediaType !== "video" && block.mediaUrl) {
      const sceneUrl = toAbsoluteUrl(block.mediaUrl);
      if (sceneUrl) urls.push(sceneUrl);
    }
  }

  return Array.from(new Set(urls)).slice(0, MAX_ASSETS_PER_ARTICLE);
}

async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
) {
  if (items.length === 0) return;

  let cursor = 0;
  const maxWorkers = Math.max(1, Math.min(concurrency, items.length));

  const workers = Array.from({ length: maxWorkers }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await worker(items[index]);
    }
  });

  await Promise.all(workers);
}

async function enforceSavedArticleLimit() {
  const db = await getOfflineDb();
  const records = await db.getAllFromIndex("saved_articles", "by-savedAt");

  if (records.length <= MAX_SAVED_ARTICLES) {
    return;
  }

  const overflow = records.length - MAX_SAVED_ARTICLES;
  const transaction = db.transaction("saved_articles", "readwrite");
  const store = transaction.objectStore("saved_articles");

  for (let index = 0; index < overflow; index += 1) {
    await store.delete(records[index].slug);
  }

  await transaction.done;
}

async function enforceSavedAssetLimit() {
  const db = await getOfflineDb();
  const records = await db.getAllFromIndex("saved_assets", "by-savedAt");

  if (records.length <= MAX_ASSET_RECORDS) {
    return;
  }

  const overflow = records.length - MAX_ASSET_RECORDS;
  const transaction = db.transaction("saved_assets", "readwrite");
  const store = transaction.objectStore("saved_assets");

  for (let index = 0; index < overflow; index += 1) {
    await store.delete(records[index].url);
  }

  await transaction.done;
}

async function getSavedAssetBlob(url: string) {
  const db = await getOfflineDb();
  const record = await db.get("saved_assets", url);
  return record?.blob ?? null;
}

interface SaveArticleOptions {
  cacheAssets?: boolean;
}

export async function saveArticle(article: ArticleDetailDTO, options: SaveArticleOptions = {}) {
  const record = serializeSavedArticle(article);
  const db = await getOfflineDb();
  const existing = await db.get("saved_articles", record.slug);

  await db.put("saved_articles", {
    ...record,
    savedAt: existing?.savedAt ?? record.savedAt,
    updatedAt: nowMs(),
  });

  await enforceSavedArticleLimit();

  if (!options.cacheAssets) {
    return;
  }

  const assetUrls = collectArticleAssetUrls(article);
  await runWithConcurrency(assetUrls, ASSET_CACHE_CONCURRENCY, async (assetUrl) => {
    await saveAsset(assetUrl);
  });
}

export async function getSavedArticle(slug: string) {
  let normalizedSlug: string;
  try {
    normalizedSlug = normalizeSlug(slug);
  } catch {
    return null;
  }
  const db = await getOfflineDb();
  const record = await db.get("saved_articles", normalizedSlug);

  if (!record) {
    return null;
  }

  const parsedArticle = parseSavedArticleJson(record.articleJson);
  if (!parsedArticle) {
    await db.delete("saved_articles", normalizedSlug);
    return null;
  }

  return parsedArticle;
}

export async function listSavedArticles() {
  const db = await getOfflineDb();
  const records = await db.getAllFromIndex("saved_articles", "by-savedAt");

  return records
    .slice()
    .reverse()
    .map((record) => ({
      slug: record.slug,
      title: record.title,
      dek: record.dek,
      magazineSlug: record.magazineSlug,
      savedAt: record.savedAt,
      cover: record.cover,
    }));
}

export async function removeSavedArticle(slug: string) {
  let normalizedSlug: string;
  try {
    normalizedSlug = normalizeSlug(slug);
  } catch {
    return;
  }
  const db = await getOfflineDb();
  await db.delete("saved_articles", normalizedSlug);
}

export async function isSaved(slug: string) {
  let normalizedSlug: string;
  try {
    normalizedSlug = normalizeSlug(slug);
  } catch {
    return false;
  }
  const db = await getOfflineDb();
  const value = await db.getKey("saved_articles", normalizedSlug);
  return Boolean(value);
}

export async function clearOfflineSavedData() {
  const db = await getOfflineDb();
  const transaction = db.transaction(["saved_articles", "saved_assets"], "readwrite");
  await transaction.objectStore("saved_articles").clear();
  await transaction.objectStore("saved_assets").clear();
  await transaction.done;

  for (const [url, entry] of assetObjectUrlMap.entries()) {
    URL.revokeObjectURL(entry.objectUrl);
    assetObjectUrlMap.delete(url);
  }
}

export async function saveAsset(url: string) {
  const normalizedUrl = toAbsoluteUrl(url);
  if (!normalizedUrl) return;

  const db = await getOfflineDb();
  const existing = await db.getKey("saved_assets", normalizedUrl);
  if (existing) return;

  let response: Response;
  try {
    response = await fetch(normalizedUrl, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
    });
  } catch {
    return;
  }

  if (!response.ok) {
    return;
  }

  let blob: Blob;
  try {
    blob = await response.blob();
  } catch {
    return;
  }

  if (!blob || blob.size <= 0) {
    return;
  }

  await db.put("saved_assets", {
    url: normalizedUrl,
    contentType: response.headers.get("content-type") ?? blob.type ?? "application/octet-stream",
    blob,
    sizeBytes: blob.size,
    savedAt: nowMs(),
  });

  await enforceSavedAssetLimit();
}

export async function acquireAssetBlobUrl(url: string) {
  const normalizedUrl = toAbsoluteUrl(url);
  if (!normalizedUrl) return null;

  const existing = assetObjectUrlMap.get(normalizedUrl);
  if (existing) {
    existing.refs += 1;
    return existing.objectUrl;
  }

  const blob = await getSavedAssetBlob(normalizedUrl);
  if (!blob) {
    return null;
  }

  const objectUrl = URL.createObjectURL(blob);
  assetObjectUrlMap.set(normalizedUrl, {
    objectUrl,
    refs: 1,
  });

  return objectUrl;
}

export function releaseAssetBlobUrl(url: string) {
  const normalizedUrl = toAbsoluteUrl(url);
  if (!normalizedUrl) return;

  const entry = assetObjectUrlMap.get(normalizedUrl);
  if (!entry) return;

  entry.refs -= 1;
  if (entry.refs > 0) {
    return;
  }

  URL.revokeObjectURL(entry.objectUrl);
  assetObjectUrlMap.delete(normalizedUrl);
}
