import { prisma } from "@/lib/prisma";

export const APP_CONFIG_KEY = {
  KILL_PUSH_SEND: "KILL_PUSH_SEND",
  KILL_PURCHASE: "KILL_PURCHASE",
  KILL_SIGNUP: "KILL_SIGNUP",
  KILL_BILLING_REFRESH: "KILL_BILLING_REFRESH",
  KILL_BILLING_RECONCILE: "KILL_BILLING_RECONCILE",
  KILL_ANALYTICS: "KILL_ANALYTICS",
  KILL_PERSONALIZATION: "KILL_PERSONALIZATION",
  MAINTENANCE_MODE: "MAINTENANCE_MODE",
  MAINTENANCE_MESSAGE: "MAINTENANCE_MESSAGE",
} as const;

export type AppConfigKey = (typeof APP_CONFIG_KEY)[keyof typeof APP_CONFIG_KEY];

const CACHE_TTL_MS = 10_000;

type CacheEntry = {
  value: string | null;
  expiresAt: number;
};

const memoryCache = new Map<string, CacheEntry>();

function readEnvOverride(key: string) {
  if (!Object.prototype.hasOwnProperty.call(process.env, key)) {
    return undefined;
  }

  const value = process.env[key];
  if (value === undefined) return undefined;
  return value;
}

function normalizeBoolean(rawValue: string | undefined, fallback = false) {
  if (rawValue === undefined) return fallback;
  const value = rawValue.trim().toLowerCase();
  if (!value) return fallback;
  return value === "1" || value === "true" || value === "yes" || value === "on";
}

export async function getConfig(key: AppConfigKey, fallback = "") {
  const envOverride = readEnvOverride(key);
  if (envOverride !== undefined) {
    return envOverride;
  }

  const now = Date.now();
  const cached = memoryCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value ?? fallback;
  }

  const row = await prisma.appConfig.findUnique({
    where: { key },
    select: { value: true },
  });
  const value = row?.value ?? null;

  memoryCache.set(key, {
    value,
    expiresAt: now + CACHE_TTL_MS,
  });

  return value ?? fallback;
}

export async function setConfig(key: AppConfigKey, value: string) {
  await prisma.appConfig.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });

  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

export function clearAppConfigCache() {
  memoryCache.clear();
}

export interface KillSwitchesState {
  pushSend: boolean;
  purchase: boolean;
  signup: boolean;
  billingRefresh: boolean;
  billingReconcile: boolean;
  analytics: boolean;
  personalization: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export async function getKillSwitches(): Promise<KillSwitchesState> {
  const [
    killPushSend,
    killPurchase,
    killSignup,
    killBillingRefresh,
    killBillingReconcile,
    killAnalytics,
    killPersonalization,
    maintenanceMode,
    maintenanceMessage,
  ] =
    await Promise.all([
      getConfig(APP_CONFIG_KEY.KILL_PUSH_SEND, "0"),
      getConfig(APP_CONFIG_KEY.KILL_PURCHASE, "0"),
      getConfig(APP_CONFIG_KEY.KILL_SIGNUP, "0"),
      getConfig(APP_CONFIG_KEY.KILL_BILLING_REFRESH, "0"),
      getConfig(APP_CONFIG_KEY.KILL_BILLING_RECONCILE, "0"),
      getConfig(APP_CONFIG_KEY.KILL_ANALYTICS, "0"),
      getConfig(APP_CONFIG_KEY.KILL_PERSONALIZATION, "0"),
      getConfig(APP_CONFIG_KEY.MAINTENANCE_MODE, "0"),
      getConfig(APP_CONFIG_KEY.MAINTENANCE_MESSAGE, ""),
    ]);

  return {
    pushSend: normalizeBoolean(killPushSend, false),
    purchase: normalizeBoolean(killPurchase, false),
    signup: normalizeBoolean(killSignup, false),
    billingRefresh: normalizeBoolean(killBillingRefresh, false),
    billingReconcile: normalizeBoolean(killBillingReconcile, false),
    analytics: normalizeBoolean(killAnalytics, false),
    personalization: normalizeBoolean(killPersonalization, false),
    maintenanceMode: normalizeBoolean(maintenanceMode, false),
    maintenanceMessage: maintenanceMessage.trim(),
  };
}
