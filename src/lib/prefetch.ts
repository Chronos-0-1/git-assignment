import { prefetchArticleDetail } from "./api";

const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;
const PREFETCH_CONCURRENCY = 2;

const inFlightBySlug = new Map<string, Promise<void>>();
const queue: Array<() => void> = [];
let activeWorkers = 0;

function sanitizeSlug(slug: string) {
  const normalized = slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

function shouldSkipPrefetch() {
  if (typeof navigator === "undefined") {
    return false;
  }

  if (!navigator.onLine) {
    return true;
  }

  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean };
  }).connection;

  return connection?.saveData === true;
}

function runQueuedJob() {
  if (activeWorkers >= PREFETCH_CONCURRENCY) {
    return;
  }

  const job = queue.shift();
  if (!job) {
    return;
  }

  activeWorkers += 1;
  job();
}

function withConcurrencyLimit(task: () => Promise<void>) {
  return new Promise<void>((resolve, reject) => {
    const wrapped = () => {
      void task()
        .then(resolve)
        .catch(reject)
        .finally(() => {
          activeWorkers -= 1;
          runQueuedJob();
        });
    };

    queue.push(wrapped);
    runQueuedJob();
  });
}

export async function prefetchArticle(slug: string) {
  const normalizedSlug = sanitizeSlug(slug);
  if (!normalizedSlug) {
    return;
  }

  if (shouldSkipPrefetch()) {
    return;
  }

  const existing = inFlightBySlug.get(normalizedSlug);
  if (existing) {
    await existing;
    return;
  }

  const task = withConcurrencyLimit(async () => {
    await prefetchArticleDetail(normalizedSlug);
  }).finally(() => {
    inFlightBySlug.delete(normalizedSlug);
  });

  inFlightBySlug.set(normalizedSlug, task);
  await task;
}

export async function prefetchArticleList(slugs: string[]) {
  for (const slug of slugs) {
    await prefetchArticle(slug);
  }
}
