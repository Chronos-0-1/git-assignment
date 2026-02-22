import {
  createDefaultReadingSettings,
  deserializeReadingSettings,
  READING_SETTINGS_STORAGE_KEY,
  sanitizeReadingSettings,
  serializeReadingSettings,
  type ReadingSettings,
} from "./readingSettingsModel";

function hasWindow() {
  return typeof window !== "undefined";
}

export function loadReadingSettings(): ReadingSettings {
  if (!hasWindow()) {
    return createDefaultReadingSettings();
  }

  try {
    const raw = window.localStorage.getItem(READING_SETTINGS_STORAGE_KEY);
    return deserializeReadingSettings(raw);
  } catch {
    return createDefaultReadingSettings();
  }
}

export function saveReadingSettings(next: ReadingSettings) {
  if (!hasWindow()) {
    return;
  }

  try {
    const serialized = serializeReadingSettings(sanitizeReadingSettings(next));
    window.localStorage.setItem(READING_SETTINGS_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage failures (private mode/quota).
  }
}

export function clearReadingSettings() {
  if (!hasWindow()) {
    return;
  }

  try {
    window.localStorage.removeItem(READING_SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
