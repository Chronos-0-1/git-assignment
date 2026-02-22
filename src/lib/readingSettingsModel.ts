export type ThemeMode = "system" | "light" | "dark";
export type MotionMode = "system" | "reduce" | "full";
export type ContentWidth = "narrow" | "normal" | "wide";

export interface ReadingSettings {
  version: 1;
  fontScale: number;
  lineHeight: number;
  contentWidth: ContentWidth;
  theme: ThemeMode;
  motion: MotionMode;
  scenePanSpeed: number;
}

export const READING_SETTINGS_STORAGE_KEY = "arte.readingSettings.v1";

export const FONT_SCALE_RANGE = {
  min: 0.9,
  max: 1.3,
  step: 0.05,
} as const;

export const LINE_HEIGHT_RANGE = {
  min: 1.5,
  max: 2.0,
  step: 0.05,
} as const;

export const SCENE_PAN_SPEED_RANGE = {
  min: 0.4,
  max: 1.8,
  step: 0.1,
} as const;

export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  version: 1,
  fontScale: 1,
  lineHeight: 1.75,
  contentWidth: "normal",
  theme: "system",
  motion: "system",
  scenePanSpeed: 1,
};

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function roundStep(value: number, step: number) {
  return Math.round(value / step) * step;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseContentWidth(value: unknown): ContentWidth {
  if (value === "narrow" || value === "normal" || value === "wide") {
    return value;
  }
  return DEFAULT_READING_SETTINGS.contentWidth;
}

function parseTheme(value: unknown): ThemeMode {
  if (value === "system" || value === "light" || value === "dark") {
    return value;
  }
  return DEFAULT_READING_SETTINGS.theme;
}

function parseMotion(value: unknown): MotionMode {
  if (value === "system" || value === "reduce" || value === "full") {
    return value;
  }
  return DEFAULT_READING_SETTINGS.motion;
}

export function createDefaultReadingSettings(): ReadingSettings {
  return {
    ...DEFAULT_READING_SETTINGS,
  };
}

export function sanitizeReadingSettings(input: unknown): ReadingSettings {
  if (!isRecord(input)) {
    return createDefaultReadingSettings();
  }

  const rawFontScale =
    typeof input.fontScale === "number"
      ? input.fontScale
      : DEFAULT_READING_SETTINGS.fontScale;
  const rawLineHeight =
    typeof input.lineHeight === "number"
      ? input.lineHeight
      : DEFAULT_READING_SETTINGS.lineHeight;
  const rawScenePanSpeed =
    typeof input.scenePanSpeed === "number"
      ? input.scenePanSpeed
      : DEFAULT_READING_SETTINGS.scenePanSpeed;

  return {
    version: 1,
    fontScale: roundStep(
      clamp(rawFontScale, FONT_SCALE_RANGE.min, FONT_SCALE_RANGE.max),
      FONT_SCALE_RANGE.step,
    ),
    lineHeight: roundStep(
      clamp(rawLineHeight, LINE_HEIGHT_RANGE.min, LINE_HEIGHT_RANGE.max),
      LINE_HEIGHT_RANGE.step,
    ),
    contentWidth: parseContentWidth(input.contentWidth),
    theme: parseTheme(input.theme),
    motion: parseMotion(input.motion),
    scenePanSpeed: roundStep(
      clamp(rawScenePanSpeed, SCENE_PAN_SPEED_RANGE.min, SCENE_PAN_SPEED_RANGE.max),
      SCENE_PAN_SPEED_RANGE.step,
    ),
  };
}

export function serializeReadingSettings(settings: ReadingSettings) {
  return JSON.stringify(sanitizeReadingSettings(settings));
}

export function deserializeReadingSettings(raw: string | null): ReadingSettings {
  if (!raw) {
    return createDefaultReadingSettings();
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeReadingSettings(parsed);
  } catch {
    return createDefaultReadingSettings();
  }
}

export function patchReadingSettings(
  current: ReadingSettings,
  patch: Partial<Omit<ReadingSettings, "version">>,
): ReadingSettings {
  return sanitizeReadingSettings({
    ...current,
    ...patch,
    version: 1,
  });
}
