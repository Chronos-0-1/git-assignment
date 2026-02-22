import { Capacitor, registerPlugin } from "@capacitor/core";
import {
  registerPushDevice,
  unregisterPushDevice,
  type PushPlatform,
  type PushProvider,
} from "../lib/api";

type PushPermission = "granted" | "denied" | "prompt" | "unavailable";

interface PushPermissionStatus {
  receive: PushPermission;
}

interface PushRegistrationToken {
  value: string;
}

interface PushNotificationSchema {
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
}

interface PushNotificationActionPerformed {
  actionId: string;
  notification: PushNotificationSchema;
}

interface PluginListenerHandle {
  remove: () => Promise<void>;
}

interface PushNotificationsPlugin {
  checkPermissions: () => Promise<PushPermissionStatus>;
  requestPermissions: () => Promise<PushPermissionStatus>;
  register: () => Promise<void>;
  unregister?: () => Promise<void>;
  addListener: (
    eventName:
      | "registration"
      | "registrationError"
      | "pushNotificationReceived"
      | "pushNotificationActionPerformed",
    listenerFunc: (data: any) => void,
  ) => Promise<PluginListenerHandle>;
}

const PushNotifications = registerPlugin<PushNotificationsPlugin>("PushNotifications");
const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;
const PUSH_ENABLED_KEY = "arte_push_enabled";
const PUSH_REGISTRATION_KEY = "arte_push_registration";

interface StoredPushRegistration {
  provider: PushProvider;
  platform: PushPlatform;
  token: string;
}

interface InitPushNotificationsOptions {
  onNavigatePath?: (path: string) => void;
  onForegroundNotification?: (notification: { title: string; body: string }) => void;
}

export interface PushRuntimeState {
  available: boolean;
  enabled: boolean;
  permission: PushPermission;
}

function getStorage() {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

function readPushEnabledPreference() {
  const storage = getStorage();
  if (!storage) return false;
  return storage.getItem(PUSH_ENABLED_KEY) === "1";
}

function writePushEnabledPreference(enabled: boolean) {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(PUSH_ENABLED_KEY, enabled ? "1" : "0");
}

function readStoredRegistration(): StoredPushRegistration | null {
  const storage = getStorage();
  if (!storage) return null;

  const raw = storage.getItem(PUSH_REGISTRATION_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredPushRegistration;
    if (
      (parsed.provider === "fcm" || parsed.provider === "apns") &&
      (parsed.platform === "android" || parsed.platform === "ios") &&
      typeof parsed.token === "string" &&
      parsed.token.trim().length > 0
    ) {
      return {
        provider: parsed.provider,
        platform: parsed.platform,
        token: parsed.token.trim(),
      };
    }
  } catch {
    return null;
  }

  return null;
}

function writeStoredRegistration(registration: StoredPushRegistration | null) {
  const storage = getStorage();
  if (!storage) return;

  if (!registration) {
    storage.removeItem(PUSH_REGISTRATION_KEY);
    return;
  }

  storage.setItem(PUSH_REGISTRATION_KEY, JSON.stringify(registration));
}

function resolvePlatform(): PushPlatform {
  return Capacitor.getPlatform() === "ios" ? "ios" : "android";
}

function resolveProvider(): PushProvider {
  return Capacitor.getPlatform() === "ios" ? "apns" : "fcm";
}

function sanitizeSlug(value: unknown) {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return SLUG_PATTERN.test(slug) ? slug : null;
}

function resolveRouteFromPushPayload(data: Record<string, unknown> | undefined) {
  if (!data) return null;

  const type = typeof data.type === "string" ? data.type.trim().toLowerCase() : "";
  const articleSlug = sanitizeSlug(data.articleSlug ?? data.slug);
  const magazineSlug = sanitizeSlug(data.magazineSlug ?? data.slug);

  if (type === "article" && articleSlug) {
    return `/articles/${articleSlug}`;
  }

  if (type === "magazine" && magazineSlug) {
    return `/magazines/${magazineSlug}`;
  }

  if (articleSlug) {
    return `/articles/${articleSlug}`;
  }

  if (magazineSlug) {
    return `/magazines/${magazineSlug}`;
  }

  if (type === "article" || type === "magazine") {
    return "/";
  }

  return null;
}

async function safeCheckPermissions(): Promise<PushPermission> {
  if (!Capacitor.isNativePlatform()) {
    return "unavailable";
  }

  try {
    const status = await PushNotifications.checkPermissions();
    if (status.receive === "granted") return "granted";
    if (status.receive === "denied") return "denied";
    if (status.receive === "prompt") return "prompt";
    return "prompt";
  } catch {
    return "unavailable";
  }
}

async function syncRegistrationToBackend(registration: StoredPushRegistration) {
  await registerPushDevice({
    provider: registration.provider,
    platform: registration.platform,
    token: registration.token,
    appVersion: import.meta.env.VITE_APP_VERSION?.trim() || undefined,
    locale:
      typeof navigator !== "undefined" && typeof navigator.language === "string"
        ? navigator.language.slice(0, 24)
        : undefined,
  });
}

async function safeSyncRegistrationToBackend(registration: StoredPushRegistration) {
  try {
    await syncRegistrationToBackend(registration);
  } catch {
    // Keep UX resilient when registration API is temporarily unavailable.
  }
}

export async function initPushNotifications(
  options: InitPushNotificationsOptions = {},
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const listeners: PluginListenerHandle[] = [];

  try {
    listeners.push(
      await PushNotifications.addListener("registration", (token: PushRegistrationToken) => {
        const value = token?.value?.trim();
        if (!value) return;

        const registration: StoredPushRegistration = {
          provider: resolveProvider(),
          platform: resolvePlatform(),
          token: value,
        };

        writeStoredRegistration(registration);
        if (readPushEnabledPreference()) {
          void safeSyncRegistrationToBackend(registration);
        }
      }),
    );

    listeners.push(
      await PushNotifications.addListener("registrationError", () => {
        // Keep app stable when native push registration fails.
      }),
    );

    listeners.push(
      await PushNotifications.addListener(
        "pushNotificationReceived",
        (notification: PushNotificationSchema) => {
          const title = typeof notification?.title === "string" ? notification.title : "새 알림";
          const body =
            typeof notification?.body === "string" && notification.body.trim()
              ? notification.body
              : "새 콘텐츠를 확인해 보세요.";

          options.onForegroundNotification?.({ title, body });
        },
      ),
    );

    listeners.push(
      await PushNotifications.addListener(
        "pushNotificationActionPerformed",
        (event: PushNotificationActionPerformed) => {
          const nextPath = resolveRouteFromPushPayload(event.notification?.data);
          if (!nextPath) return;
          options.onNavigatePath?.(nextPath);
        },
      ),
    );
  } catch {
    return () => {};
  }

  if (readPushEnabledPreference()) {
    const permission = await safeCheckPermissions();
    if (permission === "granted") {
      const stored = readStoredRegistration();
      if (stored) {
        void safeSyncRegistrationToBackend(stored);
      } else {
        try {
          await PushNotifications.register();
        } catch {
          // No-op: permission is granted but register can fail transiently.
        }
      }
    }
  }

  return () => {
    for (const listener of listeners) {
      void listener.remove();
    }
  };
}

export async function getPushRuntimeState(): Promise<PushRuntimeState> {
  const permission = await safeCheckPermissions();
  const enabledPreference = readPushEnabledPreference();
  const available = permission !== "unavailable";

  return {
    available,
    enabled: available && enabledPreference && permission === "granted",
    permission,
  };
}

export async function enablePushNotifications(): Promise<PushRuntimeState> {
  if (!Capacitor.isNativePlatform()) {
    return {
      available: false,
      enabled: false,
      permission: "unavailable",
    };
  }

  try {
    const requested = await PushNotifications.requestPermissions();
    if (requested.receive !== "granted") {
      writePushEnabledPreference(false);
      return getPushRuntimeState();
    }

    writePushEnabledPreference(true);
    await PushNotifications.register();
    return getPushRuntimeState();
  } catch {
    writePushEnabledPreference(false);
    return getPushRuntimeState();
  }
}

export async function disablePushNotifications(): Promise<PushRuntimeState> {
  writePushEnabledPreference(false);

  const stored = readStoredRegistration();
  if (stored) {
    try {
      await unregisterPushDevice({
        provider: stored.provider,
        token: stored.token,
      });
    } catch {
      // Keep local opt-out resilient even if backend unregister is unavailable.
    }
  }

  writeStoredRegistration(null);

  if (Capacitor.isNativePlatform()) {
    try {
      await PushNotifications.unregister?.();
    } catch {
      // Optional on some plugin/runtime versions.
    }
  }

  return getPushRuntimeState();
}
