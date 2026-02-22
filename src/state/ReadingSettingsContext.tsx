import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { clearReadingSettings, loadReadingSettings, saveReadingSettings } from "../lib/readingSettings";
import {
  createDefaultReadingSettings,
  patchReadingSettings,
  type ContentWidth,
  type ReadingSettings,
  type ThemeMode,
} from "../lib/readingSettingsModel";

interface ResolvedReadingSettings {
  theme: Exclude<ThemeMode, "system">;
  reduceMotion: boolean;
}

interface ReadingSettingsContextValue {
  settings: ReadingSettings;
  resolved: ResolvedReadingSettings;
  updateSettings: (patch: Partial<Omit<ReadingSettings, "version">>) => void;
  resetSettings: () => void;
}

const ReadingSettingsContext = createContext<ReadingSettingsContextValue | null>(null);

const CONTENT_MAX_WIDTH: Record<ContentWidth, string> = {
  narrow: "620px",
  normal: "680px",
  wide: "760px",
};

function getSystemPreference(mediaQuery: string) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }

  return window.matchMedia(mediaQuery).matches;
}

function listenMediaQuery(mediaQuery: string, onChange: (matches: boolean) => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }

  const query = window.matchMedia(mediaQuery);
  const listener = () => onChange(query.matches);
  listener();

  if (typeof query.addEventListener === "function") {
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }

  query.addListener(listener);
  return () => query.removeListener(listener);
}

function applyToDocument(settings: ReadingSettings, resolved: ResolvedReadingSettings) {
  if (typeof document === "undefined") {
    return;
  }

  const root = document.documentElement;
  root.dataset.theme = resolved.theme;
  root.dataset.reduceMotion = resolved.reduceMotion ? "1" : "0";
  root.style.setProperty("--rs-font-scale", settings.fontScale.toFixed(2));
  root.style.setProperty("--rs-line-height", settings.lineHeight.toFixed(2));
  root.style.setProperty("--rs-content-max", CONTENT_MAX_WIDTH[settings.contentWidth]);
  root.style.setProperty("--rs-scene-pan-speed", settings.scenePanSpeed.toFixed(2));
}

export function ReadingSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ReadingSettings>(() => loadReadingSettings());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    getSystemPreference("(prefers-color-scheme: dark)"),
  );
  const [systemPrefersReduceMotion, setSystemPrefersReduceMotion] = useState<boolean>(() =>
    getSystemPreference("(prefers-reduced-motion: reduce)"),
  );

  const resolved = useMemo<ResolvedReadingSettings>(() => {
    const theme = settings.theme === "system" ? (systemPrefersDark ? "dark" : "light") : settings.theme;
    const reduceMotion =
      settings.motion === "system"
        ? systemPrefersReduceMotion
        : settings.motion === "reduce";

    return {
      theme,
      reduceMotion,
    };
  }, [settings.motion, settings.theme, systemPrefersDark, systemPrefersReduceMotion]);

  useEffect(() => {
    const unlistenTheme = listenMediaQuery("(prefers-color-scheme: dark)", setSystemPrefersDark);
    const unlistenMotion = listenMediaQuery(
      "(prefers-reduced-motion: reduce)",
      setSystemPrefersReduceMotion,
    );

    return () => {
      unlistenTheme();
      unlistenMotion();
    };
  }, []);

  useEffect(() => {
    applyToDocument(settings, resolved);
    saveReadingSettings(settings);
  }, [resolved, settings]);

  const updateSettings = useCallback((patch: Partial<Omit<ReadingSettings, "version">>) => {
    setSettings((current) => patchReadingSettings(current, patch));
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = createDefaultReadingSettings();
    setSettings(defaults);
    clearReadingSettings();
  }, []);

  const value = useMemo<ReadingSettingsContextValue>(
    () => ({
      settings,
      resolved,
      updateSettings,
      resetSettings,
    }),
    [resolved, resetSettings, settings, updateSettings],
  );

  return <ReadingSettingsContext.Provider value={value}>{children}</ReadingSettingsContext.Provider>;
}

export function useReadingSettings() {
  const context = useContext(ReadingSettingsContext);
  if (!context) {
    throw new Error("useReadingSettings must be used within ReadingSettingsProvider");
  }
  return context;
}
