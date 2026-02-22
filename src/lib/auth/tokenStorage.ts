import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

const ACCESS_TOKEN_KEY = "arte.accessToken";
const REFRESH_TOKEN_KEY = "arte.refreshToken";
const LEGACY_SESSION_TOKEN_KEY = "arte.sessionToken";

function hasWindow() {
  return typeof window !== "undefined";
}

function isNativeRuntime() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function getStoredValue(key: string): Promise<string | null> {
  if (isNativeRuntime()) {
    try {
      const result = await Preferences.get({ key });
      const token = result.value?.trim() ?? "";
      return token.length > 0 ? token : null;
    } catch {
      return null;
    }
  }

  if (!hasWindow()) {
    return null;
  }

  try {
    const value = window.localStorage.getItem(key);
    return value && value.trim().length > 0 ? value : null;
  } catch {
    return null;
  }
}

async function setStoredValue(key: string, value: string): Promise<void> {
  if (isNativeRuntime()) {
    try {
      await Preferences.set({ key, value });
      return;
    } catch {
      // Ignore storage failures to avoid runtime crashes.
    }
  }

  if (!hasWindow()) {
    return;
  }

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures to avoid runtime crashes.
  }
}

async function removeStoredValue(key: string): Promise<void> {
  if (isNativeRuntime()) {
    try {
      await Preferences.remove({ key });
      return;
    } catch {
      // Ignore storage failures to avoid runtime crashes.
    }
  }

  if (!hasWindow()) {
    return;
  }

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures to avoid runtime crashes.
  }
}

export async function getToken(): Promise<string | null> {
  const access = await getStoredValue(ACCESS_TOKEN_KEY);
  if (access) return access;

  // Backward compatibility for older builds that used a single session key.
  return getStoredValue(LEGACY_SESSION_TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await setStoredValue(ACCESS_TOKEN_KEY, token);
  await removeStoredValue(LEGACY_SESSION_TOKEN_KEY);
}

export async function clearToken(): Promise<void> {
  await removeStoredValue(ACCESS_TOKEN_KEY);
  await removeStoredValue(LEGACY_SESSION_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return getStoredValue(REFRESH_TOKEN_KEY);
}

export async function setRefreshToken(token: string): Promise<void> {
  await setStoredValue(REFRESH_TOKEN_KEY, token);
}

export async function clearRefreshToken(): Promise<void> {
  await removeStoredValue(REFRESH_TOKEN_KEY);
}

export async function setAuthTokens(tokens: { accessToken: string; refreshToken?: string | null }) {
  await setToken(tokens.accessToken);
  if (tokens.refreshToken) {
    await setRefreshToken(tokens.refreshToken);
  } else {
    await clearRefreshToken();
  }
}

export async function clearAuthTokens() {
  await clearToken();
  await clearRefreshToken();
}
