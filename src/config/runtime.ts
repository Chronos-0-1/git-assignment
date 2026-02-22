export type AppEnvironment = "development" | "staging" | "production";

function normalizeEnv(value?: string): AppEnvironment {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "staging") return "staging";
  if (normalized === "production") return "production";
  return "development";
}

export const APP_ENV = normalizeEnv(
  import.meta.env.VITE_APP_ENV || import.meta.env.MODE,
);

export const DEBUG_TOOLS_ENABLED =
  APP_ENV !== "production" &&
  (import.meta.env.DEV ||
    APP_ENV === "staging" ||
    import.meta.env.VITE_ENABLE_DEBUG_TOOLS === "1");
