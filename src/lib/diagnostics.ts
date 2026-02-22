import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { API_BASE_URL, getLatestApiDiagnostic, type ApiDiagnosticEntry } from "./apiClient";

export interface SafeDiagnosticsDTO {
  appVersion?: string;
  buildNumber?: string;
  platform: string;
  osVersion?: string;
  locale?: string;
  timezone?: string;
  apiBaseHost?: string;
  lastErrorCode?: string;
  lastRequestId?: string;
}

function resolveLocale() {
  if (typeof navigator === "undefined") return undefined;
  return navigator.language?.trim() || undefined;
}

function resolveTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function resolveApiBaseHost() {
  try {
    return new URL(API_BASE_URL).host;
  } catch {
    return undefined;
  }
}

function parseOsVersionFromUserAgent() {
  if (typeof navigator === "undefined") return undefined;
  const ua = navigator.userAgent;
  const iosMatch = ua.match(/OS ([0-9_]+)/i);
  if (iosMatch?.[1]) return iosMatch[1].replace(/_/g, ".");

  const androidMatch = ua.match(/Android ([0-9.]+)/i);
  if (androidMatch?.[1]) return androidMatch[1];

  return undefined;
}

async function resolveAppInfo() {
  if (!Capacitor.isNativePlatform()) {
    return {
      version: undefined as string | undefined,
      build: undefined as string | undefined,
    };
  }

  try {
    const info = await CapacitorApp.getInfo();
    return {
      version: info.version?.trim() || undefined,
      build: info.build?.trim() || undefined,
    };
  } catch {
    return {
      version: undefined,
      build: undefined,
    };
  }
}

function mapLatestDiagnostic(entry: ApiDiagnosticEntry | null) {
  if (!entry) {
    return {
      lastErrorCode: undefined,
      lastRequestId: undefined,
    };
  }

  return {
    lastErrorCode: entry.errorCode?.trim() || undefined,
    lastRequestId: entry.requestId?.trim() || undefined,
  };
}

export async function getSafeDiagnostics(): Promise<SafeDiagnosticsDTO> {
  const appInfo = await resolveAppInfo();
  const latest = mapLatestDiagnostic(getLatestApiDiagnostic());

  return {
    appVersion: appInfo.version,
    buildNumber: appInfo.build,
    platform: Capacitor.getPlatform(),
    osVersion: parseOsVersionFromUserAgent(),
    locale: resolveLocale(),
    timezone: resolveTimezone(),
    apiBaseHost: resolveApiBaseHost(),
    lastErrorCode: latest.lastErrorCode,
    lastRequestId: latest.lastRequestId,
  };
}
