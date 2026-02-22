import {
  getPersonalizationPreference,
  trackReadingTelemetry,
  updatePersonalizationPreference,
  type ReadingTelemetryInput,
} from "./api";

const PERSONALIZATION_OPT_OUT_KEY = "arte.personalization.optOut";
const TELEMETRY_QUEUE_KEY = "arte.personalization.telemetryQueue";
const RESUME_PROGRESS_KEY = "arte.reading.resumeProgress";
const MAX_QUEUE_SIZE = 40;
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

type QueuedTelemetryItem = ReadingTelemetryInput & {
  queuedAt: number;
};

type ResumeProgressMap = Record<string, number>;

let personalizationOptOutCache: boolean | null = null;
let personalizationDisabledByServer = false;
let flushInFlight: Promise<void> | null = null;
const sentOpenSlugs = new Set<string>();
const sentCompleteSlugs = new Set<string>();

function hasWindow() {
  return typeof window !== "undefined";
}

function normalizeSlug(slug: string) {
  const normalized = slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(normalized)) return null;
  return normalized;
}

function readStoredOptOut() {
  if (!hasWindow()) return false;
  try {
    return window.localStorage.getItem(PERSONALIZATION_OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

function writeStoredOptOut(value: boolean) {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(PERSONALIZATION_OPT_OUT_KEY, value ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

function readQueue() {
  if (!hasWindow()) return [] as QueuedTelemetryItem[];
  try {
    const raw = window.localStorage.getItem(TELEMETRY_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is QueuedTelemetryItem => {
        if (!entry || typeof entry !== "object") return false;
        if (
          entry.event !== "open" &&
          entry.event !== "progress" &&
          entry.event !== "complete"
        ) {
          return false;
        }
        if (typeof entry.slug !== "string") return false;
        if (typeof entry.queuedAt !== "number") return false;
        return true;
      })
      .slice(-MAX_QUEUE_SIZE);
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedTelemetryItem[]) {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(TELEMETRY_QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE_SIZE)));
  } catch {
    // ignore storage errors
  }
}

function clampProgress(value: number) {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function readResumeProgressMap(): ResumeProgressMap {
  if (!hasWindow()) return {};
  try {
    const raw = window.localStorage.getItem(RESUME_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};

    const next: ResumeProgressMap = {};
    Object.entries(parsed).forEach(([slug, value]) => {
      if (!SLUG_PATTERN.test(slug)) return;
      if (typeof value !== "number" || Number.isNaN(value)) return;
      next[slug] = clampProgress(value);
    });
    return next;
  } catch {
    return {};
  }
}

function writeResumeProgressMap(map: ResumeProgressMap) {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(RESUME_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function saveResumeProgress(slug: string, progress: number) {
  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return;

  const nextProgress = clampProgress(progress);
  const map = readResumeProgressMap();
  const current = map[normalizedSlug] ?? 0;
  map[normalizedSlug] = Math.max(current, nextProgress);
  writeResumeProgressMap(map);
}

function enqueueTelemetry(event: ReadingTelemetryInput) {
  const queue = readQueue();
  queue.push({
    ...event,
    queuedAt: Date.now(),
  });
  writeQueue(queue);
}

async function flushQueueInternal() {
  if (!hasWindow()) return;
  if (!navigator.onLine) return;
  if (personalizationDisabledByServer) return;
  if (await getPersonalizationOptOut()) return;

  const queue = readQueue();
  if (queue.length === 0) return;

  const remaining: QueuedTelemetryItem[] = [];
  for (const item of queue) {
    try {
      await trackReadingTelemetry({
        slug: item.slug,
        event: item.event,
        progress: item.progress,
        durationMs: item.durationMs,
      });
    } catch {
      remaining.push(item);
    }
  }

  writeQueue(remaining);
}

async function flushQueueSingleFlight() {
  if (!flushInFlight) {
    flushInFlight = flushQueueInternal().finally(() => {
      flushInFlight = null;
    });
  }
  return flushInFlight;
}

if (hasWindow()) {
  window.addEventListener("online", () => {
    void flushQueueSingleFlight();
  });
}

export function setPersonalizationServerDisabled(value: boolean) {
  personalizationDisabledByServer = value;
}

export async function flushPersonalizationTelemetryQueue() {
  await flushQueueSingleFlight();
}

export async function getPersonalizationOptOut() {
  if (personalizationOptOutCache !== null) {
    return personalizationOptOutCache;
  }
  personalizationOptOutCache = readStoredOptOut();
  return personalizationOptOutCache;
}

export async function setPersonalizationOptOut(
  value: boolean,
  options?: { syncServer?: boolean },
) {
  personalizationOptOutCache = value;
  writeStoredOptOut(value);

  if (options?.syncServer) {
    await updatePersonalizationPreference({ optOut: value });
  }
}

export async function syncPersonalizationOptOutFromServer() {
  try {
    const preference = await getPersonalizationPreference();
    personalizationOptOutCache = preference.optOut;
    writeStoredOptOut(preference.optOut);
    return preference.optOut;
  } catch {
    return null;
  }
}

async function sendTelemetry(event: ReadingTelemetryInput) {
  if (personalizationDisabledByServer) return;
  if (await getPersonalizationOptOut()) return;

  if (!hasWindow() || !navigator.onLine) {
    enqueueTelemetry(event);
    return;
  }

  try {
    await trackReadingTelemetry(event);
    void flushQueueSingleFlight();
  } catch {
    enqueueTelemetry(event);
  }
}

export async function trackReadingOpen(slug: string) {
  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return;
  if (sentOpenSlugs.has(normalizedSlug)) return;

  sentOpenSlugs.add(normalizedSlug);
  await sendTelemetry({
    slug: normalizedSlug,
    event: "open",
  });
}

export async function trackReadingProgress(
  slug: string,
  progress: number,
  durationMs?: number,
) {
  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return;

  const clamped = clampProgress(progress);
  if (clamped <= 0 || clamped >= 1) return;

  saveResumeProgress(normalizedSlug, clamped);
  await sendTelemetry({
    slug: normalizedSlug,
    event: "progress",
    progress: clamped,
    durationMs,
  });
}

export async function trackReadingComplete(slug: string, durationMs?: number) {
  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return;
  if (sentCompleteSlugs.has(normalizedSlug)) return;

  sentCompleteSlugs.add(normalizedSlug);
  saveResumeProgress(normalizedSlug, 1);
  await sendTelemetry({
    slug: normalizedSlug,
    event: "complete",
    progress: 1,
    durationMs,
  });
}

export function resetReadingTelemetrySession(slug?: string) {
  if (!slug) {
    sentOpenSlugs.clear();
    sentCompleteSlugs.clear();
    return;
  }

  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return;
  sentOpenSlugs.delete(normalizedSlug);
  sentCompleteSlugs.delete(normalizedSlug);
}

export function getLocalResumeProgress(slug: string) {
  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return null;
  const map = readResumeProgressMap();
  const value = map[normalizedSlug];
  if (typeof value !== "number") return null;
  return clampProgress(value);
}

export function clearLocalResumeProgress(slug?: string) {
  if (!slug) {
    writeResumeProgressMap({});
    return;
  }

  const normalizedSlug = normalizeSlug(slug);
  if (!normalizedSlug) return;
  const map = readResumeProgressMap();
  if (!(normalizedSlug in map)) return;
  delete map[normalizedSlug];
  writeResumeProgressMap(map);
}
