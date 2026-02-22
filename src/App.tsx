import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import * as Sentry from "@sentry/react";
import { Capacitor } from "@capacitor/core";
import { Header } from "./components/Header";
import { BottomNav } from "./components/BottomNav";
import { HomeScreen } from "./components/HomeScreen";
import { ExploreScreen } from "./components/ExploreScreen";
import { SearchScreen } from "./components/SearchScreen";
import { ArchiveScreen } from "./components/ArchiveScreen";
import { ProfileScreen } from "./components/ProfileScreen";
import { LoginScreen } from "./components/LoginScreen";
import { SignupScreen } from "./components/SignupScreen";
import { ForgotPasswordScreen } from "./components/ForgotPasswordScreen";
import { ResetPasswordScreen } from "./components/ResetPasswordScreen";
import { VerifyEmailScreen } from "./components/VerifyEmailScreen";
import { SubscribeScreen } from "./components/SubscribeScreen";
import { AuthMagicCallbackScreen } from "./components/AuthMagicCallbackScreen";
import { PrivacyPolicyScreen } from "./components/legal/PrivacyPolicyScreen";
import { TermsScreen } from "./components/legal/TermsScreen";
import { SupportScreen } from "./components/legal/SupportScreen";
import { AccountDeletionRequestScreen } from "./components/legal/AccountDeletionRequestScreen";
import { DeleteAccountScreen } from "./components/legal/DeleteAccountScreen";
import { AccountDeletionConfirmScreen } from "./components/legal/AccountDeletionConfirmScreen";
import { SavedScreen } from "./components/SavedScreen";
import { useAuth } from "./features/auth/AuthProvider";
import { DebugScreen } from "./features/debug/DebugScreen";
import { useIap } from "./features/iap/IapProvider";
import { DEBUG_TOOLS_ENABLED } from "./config/runtime";
import {
  clearReadingHistory,
  getMyAccountDeletionState,
  getPublicAppConfig,
  type PublicAppConfigDTO,
  refreshMyEntitlementsState,
  requestMyAccountDeletion,
  requestPasswordReset,
  resetPassword,
  sendEmailVerification,
  verifyEmail,
} from "./lib/api";
import {
  getAnalyticsOptOut,
  setAnalyticsOptOut,
  syncAnalyticsOptOutFromServer,
  trackEvent,
} from "./lib/analytics";
import { openSubscriptionManagement } from "./lib/iap";
import {
  clearLocalResumeProgress,
  flushPersonalizationTelemetryQueue,
  getPersonalizationOptOut,
  setPersonalizationOptOut,
  setPersonalizationServerDisabled,
  syncPersonalizationOptOutFromServer,
} from "./lib/personalization";
import { installDeepLinkHandlers } from "./mobile/deepLinks";
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushRuntimeState,
  initPushNotifications,
  type PushRuntimeState,
} from "./mobile/push";
import { loadExperiments } from "./state/experiments";
import { useReadingSettings } from "./state/ReadingSettingsContext";

type Screen =
  | "opening"
  | "home"
  | "explore"
  | "search"
  | "archive"
  | "profile"
  | "login"
  | "signup"
  | "forgotPassword"
  | "resetPassword"
  | "verifyEmail"
  | "magicAuth"
  | "cinema"
  | "magazine"
  | "subscribe"
  | "saved"
  | "privacy"
  | "terms"
  | "support"
  | "accountDeletion"
  | "accountDeletionConfirm"
  | "deleteAccount"
  | "admin"
  | "article"
  | "previewArticle"
  | "debug";
type Tab = "home" | "explore" | "archive" | "profile";

type NavigableScreen = Exclude<Screen, "opening">;
const ADMIN_UI_ENABLED =
  import.meta.env.VITE_ENABLE_ADMIN_UI === "1" ||
  (import.meta.env.DEV && import.meta.env.VITE_ENABLE_ADMIN_UI !== "0");
const LazyAdminPage = ADMIN_UI_ENABLED
  ? React.lazy(() =>
      import("./components/AdminUnifiedPage").then((module) => ({
        default: module.AdminUnifiedPage,
      })),
    )
  : null;
const LazyCinemaScreen = React.lazy(() =>
  import("./components/CinemaScreen").then((module) => ({
    default: module.CinemaScreen,
  })),
);
const LazyMagazineScreen = React.lazy(() =>
  import("./components/MagazineScreen").then((module) => ({
    default: module.MagazineScreen,
  })),
);
const LazyArticleDetailScreen = React.lazy(() =>
  import("./components/ArticleDetailScreen").then((module) => ({
    default: module.ArticleDetailScreen,
  })),
);
const LazyPreviewArticleScreen = React.lazy(() =>
  import("./components/PreviewArticleScreen").then((module) => ({
    default: module.PreviewArticleScreen,
  })),
);

const SCREEN_PATHS: Record<NavigableScreen, string> = {
  home: "/",
  explore: "/explore",
  search: "/search",
  archive: "/archive",
  profile: "/settings",
  login: "/login",
  signup: "/signup",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
  magicAuth: "/auth/magic",
  cinema: "/cinema",
  magazine: "/magazines/arte-cinema-issue-01",
  subscribe: "/subscribe",
  saved: "/saved",
  privacy: "/legal/privacy",
  terms: "/legal/terms",
  support: "/support",
  accountDeletion: "/account/delete",
  accountDeletionConfirm: "/account/delete/confirm",
  deleteAccount: "/settings/delete-account",
  admin: "/admin",
  article: "/articles",
  previewArticle: "/preview",
  debug: "/debug",
};

const LEGAL_SCREENS = new Set<Screen>([
  "privacy",
  "terms",
  "support",
  "subscribe",
  "accountDeletion",
  "accountDeletionConfirm",
  "deleteAccount",
  "verifyEmail",
  "saved",
  "admin",
  "article",
  "previewArticle",
  "debug",
]);

const TAB_SCREENS = new Set<Screen>(["home", "explore", "archive", "profile"]);

function normalizePath(pathname: string) {
  if (!pathname) return "/";
  if (pathname === "/") return pathname;
  return pathname.replace(/\/+$/, "") || "/";
}

function resolveScreenFromPath(pathname: string): NavigableScreen {
  const normalized = normalizePath(pathname);
  if (normalized === "/profile" || normalized === "/settings") {
    return "profile";
  }
  if (normalized === "/privacy" || normalized === "/legal/privacy") {
    return "privacy";
  }
  if (normalized === "/terms" || normalized === "/legal/terms") {
    return "terms";
  }
  if (normalized === "/subscribe") {
    return "subscribe";
  }
  if (normalized === "/saved" || normalized === "/library") {
    return "saved";
  }
  if (normalized === "/auth/magic") {
    return "magicAuth";
  }
  if (normalized === "/forgot-password") {
    return "forgotPassword";
  }
  if (normalized === "/reset-password") {
    return "resetPassword";
  }
  if (normalized === "/verify-email") {
    return "verifyEmail";
  }
  if (normalized === "/admin") {
    return ADMIN_UI_ENABLED ? "admin" : "home";
  }
  if (
    normalized === "/account/delete/confirm"
  ) {
    return "accountDeletionConfirm";
  }
  if (
    normalized === "/account-deletion" ||
    normalized === "/account/delete"
  ) {
    return "accountDeletion";
  }
  if (
    normalized === "/delete-account" ||
    normalized === "/settings/delete-account"
  ) {
    return "deleteAccount";
  }
  if (/^\/articles\/[^/]+$/i.test(normalized)) {
    return "article";
  }
  if (/^\/magazines\/[^/]+$/i.test(normalized)) {
    return "magazine";
  }
  if (/^\/preview\/articles\/[^/]+$/i.test(normalized)) {
    return "previewArticle";
  }
  if (normalized === "/debug" || normalized === "/debug/sentry") {
    return DEBUG_TOOLS_ENABLED ? "debug" : "home";
  }
  const found = (Object.entries(SCREEN_PATHS) as Array<[NavigableScreen, string]>).find(
    ([, path]) => path === normalized,
  );
  return found?.[0] ?? "home";
}

interface PreviewRouteParams {
  slug: string;
  token: string;
}

interface ArticleRouteParams {
  slug: string;
}

interface MagazineRouteParams {
  slug: string;
}

interface MagicAuthRouteParams {
  token: string;
}

interface DeletionConfirmRouteParams {
  token: string;
}

interface ResetPasswordRouteParams {
  token: string;
}

interface VerifyEmailRouteParams {
  token: string;
}

function resolvePreviewRoute(pathname: string, search: string): PreviewRouteParams | null {
  const normalized = normalizePath(pathname);
  const matched = normalized.match(/^\/preview\/articles\/([^/]+)$/i);
  if (!matched) {
    return null;
  }

  const token = new URLSearchParams(search).get("token")?.trim() ?? "";
  let slug = matched[1];
  try {
    slug = decodeURIComponent(matched[1]);
  } catch {
    slug = matched[1];
  }

  return { slug, token };
}

function resolveArticleRoute(pathname: string): ArticleRouteParams | null {
  const normalized = normalizePath(pathname);
  const matched = normalized.match(/^\/articles\/([^/]+)$/i);
  if (!matched) {
    return null;
  }

  let slug = matched[1];
  try {
    slug = decodeURIComponent(matched[1]);
  } catch {
    slug = matched[1];
  }

  return { slug };
}

function resolveMagazineRoute(pathname: string): MagazineRouteParams | null {
  const normalized = normalizePath(pathname);
  const matched = normalized.match(/^\/magazines\/([^/]+)$/i);
  if (!matched) {
    return null;
  }

  let slug = matched[1];
  try {
    slug = decodeURIComponent(matched[1]);
  } catch {
    slug = matched[1];
  }

  return { slug };
}

function resolveMagicAuthRoute(pathname: string, search: string): MagicAuthRouteParams | null {
  const normalized = normalizePath(pathname);
  if (normalized !== "/auth/magic") {
    return null;
  }
  const token = new URLSearchParams(search).get("token")?.trim() ?? "";
  return { token };
}

function resolveDeletionConfirmRoute(
  pathname: string,
  search: string,
): DeletionConfirmRouteParams | null {
  const normalized = normalizePath(pathname);
  if (normalized !== "/account/delete/confirm") {
    return null;
  }
  const token = new URLSearchParams(search).get("token")?.trim() ?? "";
  return { token };
}

function resolveResetPasswordRoute(
  pathname: string,
  search: string,
): ResetPasswordRouteParams | null {
  const normalized = normalizePath(pathname);
  if (normalized !== "/reset-password") {
    return null;
  }
  const token = new URLSearchParams(search).get("token")?.trim() ?? "";
  return { token };
}

function resolveVerifyEmailRoute(
  pathname: string,
  search: string,
): VerifyEmailRouteParams | null {
  const normalized = normalizePath(pathname);
  if (normalized !== "/verify-email") {
    return null;
  }
  const token = new URLSearchParams(search).get("token")?.trim() ?? "";
  return { token };
}

function resolveTabFromScreen(screen: Screen): Tab {
  if (screen === "explore") return "explore";
  if (screen === "archive") return "archive";
  if (screen === "profile") return "profile";
  return "home";
}

class ScreenErrorBoundary extends React.Component<
  { screen: Screen; onReset: () => void; children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { screen: Screen; onReset: () => void; children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { screen: Screen }) {
    if (prevProps.screen !== this.props.screen && this.state.error) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    Sentry.captureException(error, {
      tags: { screen: this.props.screen },
      extra: {
        componentStack: errorInfo.componentStack,
      },
    });
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-[60dvh] px-6 py-10 text-white bg-[#050505]">
          <p className="font-['Cinzel:Regular',sans-serif] text-[24px] leading-[30px]">ARTÉ</p>
          <p className="mt-8 font-['Noto_Sans_KR:Regular',sans-serif] text-[14px] leading-[22px] text-white/80">
            화면 로딩 중 오류가 발생했습니다.
          </p>
          <button
            type="button"
            onClick={this.props.onReset}
            className="mt-6 px-4 py-2 rounded-sm border border-white/30 text-[12px] text-white"
          >
            홈으로 이동
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function OpeningScreen({
  onComplete,
  reducedMotion,
}: {
  onComplete: () => void;
  reducedMotion: boolean;
}) {
  useEffect(() => {
    const timer = setTimeout(onComplete, reducedMotion ? 600 : 2800);
    return () => clearTimeout(timer);
  }, [onComplete, reducedMotion]);

  const OpeningContent = () => (
    <div className="flex flex-col items-center gap-5">
      <p className="font-['Cinzel:Regular',sans-serif] text-[60px] tracking-[4px] text-center leading-none pl-[4px] text-white">
        ARTÉ
      </p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[18px] leading-[20px] text-center text-white/40">
        예술적 영감을 위한 여정
      </p>
    </div>
  );

  return (
    <motion.div
      className="fixed inset-0 z-[100] bg-[#050505] flex items-center justify-center overflow-hidden"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.8, ease: "easeInOut" }}
    >
      <div className="flex flex-col items-center gap-5">
        <OpeningContent />
      </div>
      <motion.div
        className="absolute inset-0 pointer-events-none"
        style={{ filter: "invert(1)" }}
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{
          delay: reducedMotion ? 0 : 0.5,
          duration: reducedMotion ? 0.15 : 1.5,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <div className="w-full h-full bg-[#050505] flex items-center justify-center">
          <OpeningContent />
        </div>
      </motion.div>
    </motion.div>
  );
}

function formatSubscriptionDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("ko-KR");
}

export default function App() {
  const {
    settings: readingSettings,
    resolved: readingSettingsResolved,
    updateSettings: updateReadingSettings,
    resetSettings: resetReadingSettings,
  } = useReadingSettings();
  const initialScreen = useMemo<NavigableScreen>(() => {
    if (typeof window === "undefined") return "home";
    return resolveScreenFromPath(window.location.pathname);
  }, []);
  const initialPreview = useMemo<PreviewRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolvePreviewRoute(window.location.pathname, window.location.search);
  }, []);
  const initialArticle = useMemo<ArticleRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolveArticleRoute(window.location.pathname);
  }, []);
  const initialMagazine = useMemo<MagazineRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolveMagazineRoute(window.location.pathname);
  }, []);
  const initialMagicAuth = useMemo<MagicAuthRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolveMagicAuthRoute(window.location.pathname, window.location.search);
  }, []);
  const initialDeletionConfirm = useMemo<DeletionConfirmRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolveDeletionConfirmRoute(window.location.pathname, window.location.search);
  }, []);
  const initialResetPassword = useMemo<ResetPasswordRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolveResetPasswordRoute(window.location.pathname, window.location.search);
  }, []);
  const initialVerifyEmail = useMemo<VerifyEmailRouteParams | null>(() => {
    if (typeof window === "undefined") return null;
    return resolveVerifyEmailRoute(window.location.pathname, window.location.search);
  }, []);

  const {
    user,
    login,
    loginWithAppleOAuth,
    loginWithGoogleOAuth,
    signup,
    requestMagicLink,
    loginWithMagicLink,
    logout,
    refreshMe,
  } = useAuth();
  const {
    entitlementState,
    restorePurchases: restoreNativePurchases,
    refreshEntitlementState,
    isConfigured: isIapConfigured,
    isNativeRuntime: isNativeIapRuntime,
    missingKeyName: missingIapKeyName,
  } = useIap();

  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [previewRoute, setPreviewRoute] = useState<PreviewRouteParams | null>(initialPreview);
  const [articleRoute, setArticleRoute] = useState<ArticleRouteParams | null>(initialArticle);
  const [magazineRoute, setMagazineRoute] = useState<MagazineRouteParams | null>(initialMagazine);
  const [magicAuthRoute, setMagicAuthRoute] = useState<MagicAuthRouteParams | null>(initialMagicAuth);
  const [deletionConfirmRoute, setDeletionConfirmRoute] =
    useState<DeletionConfirmRouteParams | null>(initialDeletionConfirm);
  const [resetPasswordRoute, setResetPasswordRoute] =
    useState<ResetPasswordRouteParams | null>(initialResetPassword);
  const [verifyEmailRoute, setVerifyEmailRoute] =
    useState<VerifyEmailRouteParams | null>(initialVerifyEmail);
  const [activeTab, setActiveTab] = useState<Tab>(resolveTabFromScreen(initialScreen));
  const [showOpening, setShowOpening] = useState(initialScreen === "home" && !initialPreview);
  const [previousScreen, setPreviousScreen] = useState<Screen>(resolveTabFromScreen(initialScreen));
  const [analyticsOptOut, setAnalyticsOptOutState] = useState(false);
  const [personalizationOptOut, setPersonalizationOptOutState] = useState(false);
  const [readingHistoryVersion, setReadingHistoryVersion] = useState(0);
  const [pushRuntime, setPushRuntime] = useState<PushRuntimeState>({
    available: false,
    enabled: false,
    permission: "unavailable",
  });
  const [publicAppConfig, setPublicAppConfig] = useState<PublicAppConfigDTO | null>(null);
  const [pushBannerMessage, setPushBannerMessage] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pushBannerTimerRef = useRef<number | null>(null);
  const lastTrackedScreenPathRef = useRef<string | null>(null);
  const subscriptionExpiresAt = formatSubscriptionDate(entitlementState.expiresAt);
  const maintenanceBannerMessage = useMemo(() => {
    if (!publicAppConfig) {
      return null;
    }
    if (publicAppConfig.maintenanceMode) {
      return (
        publicAppConfig.maintenanceMessage.trim() ||
        "현재 점검 중입니다. 일부 기능이 일시적으로 제한될 수 있습니다."
      );
    }
    if (publicAppConfig.purchaseDisabled) {
      return "현재 결제/구독 기능이 점검 중입니다.";
    }
    if (publicAppConfig.signupDisabled) {
      return "현재 회원가입이 일시 중단되었습니다.";
    }
    return null;
  }, [publicAppConfig]);
  const personalizationEnabled =
    !personalizationOptOut && !(publicAppConfig?.personalizationDisabled ?? false);
  const scrollResetKey = useMemo(() => {
    if (screen === "article") return `article:${articleRoute?.slug ?? ""}`;
    if (screen === "magazine") return `magazine:${magazineRoute?.slug ?? ""}`;
    if (screen === "previewArticle") return `preview:${previewRoute?.slug ?? ""}`;
    return screen;
  }, [articleRoute?.slug, magazineRoute?.slug, previewRoute?.slug, screen]);

  useEffect(() => {
    if (typeof window === "undefined" || !("scrollRestoration" in window.history)) {
      return;
    }

    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  const refreshPublicAppConfig = useCallback(async () => {
    try {
      const config = await getPublicAppConfig();
      setPublicAppConfig(config);
    } catch {
      setPublicAppConfig(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void getAnalyticsOptOut().then((value) => {
      if (cancelled) return;
      setAnalyticsOptOutState(value);
    });
    void getPersonalizationOptOut().then((value) => {
      if (cancelled) return;
      setPersonalizationOptOutState(value);
    });
    void syncPersonalizationOptOutFromServer().then((value) => {
      if (cancelled || value === null) return;
      setPersonalizationOptOutState(value);
    });
    void flushPersonalizationTelemetryQueue();

    void trackEvent("app_open", {
      entryScreen: initialScreen,
    });

    return () => {
      cancelled = true;
    };
  }, [initialScreen]);

  useEffect(() => {
    if (screen === "opening") return;

    let path: string | null = null;
    if (screen === "article") {
      path = articleRoute?.slug ? `/articles/${articleRoute.slug}` : "/articles";
    } else if (screen === "magazine") {
      path = magazineRoute?.slug ? `/magazines/${magazineRoute.slug}` : "/magazines";
    } else if (screen === "previewArticle") {
      path = previewRoute?.slug ? `/preview/articles/${previewRoute.slug}` : "/preview/articles";
    } else {
      path = SCREEN_PATHS[screen as NavigableScreen] ?? null;
    }

    if (!path) return;
    if (lastTrackedScreenPathRef.current === path) return;
    lastTrackedScreenPathRef.current = path;

    void trackEvent("screen_view", { path });
  }, [articleRoute?.slug, magazineRoute?.slug, previewRoute?.slug, screen]);

  useEffect(() => {
    let cancelled = false;

    void loadExperiments({ force: true }).catch(() => {
      if (cancelled) return;
    });

    if (!user?.id) {
      return () => {
        cancelled = true;
      };
    }

    void syncAnalyticsOptOutFromServer().then((value) => {
      if (cancelled || value === null) return;
      setAnalyticsOptOutState(value);
    });
    void syncPersonalizationOptOutFromServer().then((value) => {
      if (cancelled || value === null) return;
      setPersonalizationOptOutState(value);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    void refreshPublicAppConfig();

    const timerId = window.setInterval(() => {
      void refreshPublicAppConfig();
    }, 60_000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [refreshPublicAppConfig]);

  useEffect(() => {
    setPersonalizationServerDisabled(Boolean(publicAppConfig?.personalizationDisabled));
  }, [publicAppConfig?.personalizationDisabled]);

  const refreshPushRuntime = useCallback(async () => {
    const runtime = await getPushRuntimeState();
    setPushRuntime(runtime);
    return runtime;
  }, []);

  useEffect(() => {
    void refreshPushRuntime();
  }, [refreshPushRuntime]);

  useEffect(() => {
    return () => {
      if (pushBannerTimerRef.current) {
        window.clearTimeout(pushBannerTimerRef.current);
      }
    };
  }, []);

  const handleAnalyticsOptOutChange = useCallback(
    async (next: boolean) => {
      const previous = analyticsOptOut;
      setAnalyticsOptOutState(next);
      try {
        await setAnalyticsOptOut(next, { syncServer: Boolean(user?.id) });
      } catch (error) {
        setAnalyticsOptOutState(previous);
        throw error;
      }
    },
    [analyticsOptOut, user?.id],
  );

  const handlePersonalizationOptOutChange = useCallback(
    async (next: boolean) => {
      const previous = personalizationOptOut;
      setPersonalizationOptOutState(next);
      try {
        await setPersonalizationOptOut(next, { syncServer: true });
      } catch (error) {
        setPersonalizationOptOutState(previous);
        throw error;
      }
    },
    [personalizationOptOut],
  );

  const handleClearReadingHistory = useCallback(async () => {
    await clearReadingHistory();
    clearLocalResumeProgress();
    setReadingHistoryVersion((value) => value + 1);
  }, []);

  const handleReadingSettingsChange = useCallback(
    (patch: {
      fontScale?: number;
      lineHeight?: number;
      contentWidth?: "narrow" | "normal" | "wide";
      theme?: "system" | "light" | "dark";
      motion?: "system" | "reduce" | "full";
      scenePanSpeed?: number;
    }) => {
      updateReadingSettings(patch);
    },
    [updateReadingSettings],
  );

  const handlePushToggle = useCallback(
    async (next: boolean) => {
      if (next) {
        const runtime = await enablePushNotifications();
        setPushRuntime(runtime);

        if (!runtime.available) {
          throw new Error("현재 환경에서는 푸시 알림을 지원하지 않습니다.");
        }
        if (runtime.permission === "denied") {
          throw new Error("알림 권한이 거부되어 있습니다. OS 설정에서 허용해 주세요.");
        }
        if (!runtime.enabled) {
          throw new Error("푸시 알림을 켜지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
        return;
      }

      const runtime = await disablePushNotifications();
      setPushRuntime(runtime);
    },
    [],
  );

  const setScreenWithHistory = useCallback(
    (
      target: NavigableScreen,
      mode: "push" | "replace" = "push",
      customPath?: string,
    ) => {
      const path = customPath ?? SCREEN_PATHS[target];

      if (typeof window !== "undefined") {
        const currentPath = normalizePath(window.location.pathname);
        if (mode === "replace") {
          window.history.replaceState({}, "", path);
        } else if (currentPath !== path) {
          window.history.pushState({}, "", path);
        }
      }

      setScreen(target);
      if (target !== "previewArticle") {
        setPreviewRoute(null);
      }
      if (target !== "article") {
        setArticleRoute(null);
      }
      if (target !== "magazine") {
        setMagazineRoute(null);
      }
      if (target !== "magicAuth") {
        setMagicAuthRoute(null);
      }
      if (target !== "accountDeletionConfirm") {
        setDeletionConfirmRoute(null);
      }
      if (target !== "resetPassword") {
        setResetPasswordRoute(null);
      }
      if (target !== "verifyEmail") {
        setVerifyEmailRoute(null);
      }
    },
    [],
  );

  const navigateTo = useCallback(
    (target: NavigableScreen, options: { mode?: "push" | "replace" } = {}) => {
      setPreviousScreen(screen);
      setScreenWithHistory(target, options.mode ?? "push");
      if (TAB_SCREENS.has(target)) {
        setActiveTab(resolveTabFromScreen(target));
      }
    },
    [screen, setScreenWithHistory],
  );

  const navigateToArticle = useCallback(
    (rawSlug: string) => {
      const normalizedSlug = rawSlug.trim().toLowerCase();
      if (!/^[a-z0-9-]{1,80}$/.test(normalizedSlug)) {
        return;
      }

      setPreviousScreen(screen);
      setArticleRoute({ slug: normalizedSlug });
      setScreenWithHistory(
        "article",
        "push",
        `/articles/${encodeURIComponent(normalizedSlug)}`,
      );
    },
    [screen, setScreenWithHistory],
  );

  const handleTabChange = useCallback(
    (tab: Tab) => {
      setActiveTab(tab);
      setPreviousScreen(screen);
      setScreenWithHistory(tab, "push");
    },
    [screen, setScreenWithHistory],
  );

  const handleOpeningComplete = useCallback(() => {
    setShowOpening(false);
    setScreenWithHistory("home", "replace");
  }, [setScreenWithHistory]);

  const applyIncomingPath = useCallback((nextPath: string) => {
    if (typeof window === "undefined") return;

    const [nextPathname = "/", nextSearch = ""] = nextPath.split("?");
    const nextSearchWithPrefix = nextSearch ? `?${nextSearch}` : "";
    const targetPath = `${nextPathname}${nextSearchWithPrefix}`;
    const currentPath = `${window.location.pathname}${window.location.search}`;

    if (currentPath !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }

    const nextScreen = resolveScreenFromPath(nextPathname);
    const nextPreview = resolvePreviewRoute(nextPathname, nextSearchWithPrefix);
    const nextArticle = resolveArticleRoute(nextPathname);
    const nextMagazine = resolveMagazineRoute(nextPathname);
    const nextMagicAuth = resolveMagicAuthRoute(nextPathname, nextSearchWithPrefix);
    const nextDeletionConfirm = resolveDeletionConfirmRoute(nextPathname, nextSearchWithPrefix);
    const nextResetPassword = resolveResetPasswordRoute(nextPathname, nextSearchWithPrefix);
    const nextVerifyEmail = resolveVerifyEmailRoute(nextPathname, nextSearchWithPrefix);

    setShowOpening(false);
    setScreen(nextScreen);
    setPreviewRoute(nextPreview);
    setArticleRoute(nextArticle);
    setMagazineRoute(nextMagazine);
    setMagicAuthRoute(nextMagicAuth);
    setDeletionConfirmRoute(nextDeletionConfirm);
    setResetPasswordRoute(nextResetPassword);
    setVerifyEmailRoute(nextVerifyEmail);
    if (TAB_SCREENS.has(nextScreen)) {
      setActiveTab(resolveTabFromScreen(nextScreen));
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const nextScreen = resolveScreenFromPath(window.location.pathname);
      const nextPreview = resolvePreviewRoute(window.location.pathname, window.location.search);
      const nextArticle = resolveArticleRoute(window.location.pathname);
      const nextMagazine = resolveMagazineRoute(window.location.pathname);
      const nextMagicAuth = resolveMagicAuthRoute(window.location.pathname, window.location.search);
      const nextDeletionConfirm = resolveDeletionConfirmRoute(
        window.location.pathname,
        window.location.search,
      );
      const nextResetPassword = resolveResetPasswordRoute(
        window.location.pathname,
        window.location.search,
      );
      const nextVerifyEmail = resolveVerifyEmailRoute(
        window.location.pathname,
        window.location.search,
      );
      setShowOpening(false);
      setScreen(nextScreen);
      setPreviewRoute(nextPreview);
      setArticleRoute(nextArticle);
      setMagazineRoute(nextMagazine);
      setMagicAuthRoute(nextMagicAuth);
      setDeletionConfirmRoute(nextDeletionConfirm);
      setResetPasswordRoute(nextResetPassword);
      setVerifyEmailRoute(nextVerifyEmail);
      if (TAB_SCREENS.has(nextScreen)) {
        setActiveTab(resolveTabFromScreen(nextScreen));
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!Capacitor.isNativePlatform()) return;

    let removeListener: (() => void) | null = null;
    let detached = false;

    void installDeepLinkHandlers((nextPath) => {
      applyIncomingPath(nextPath);
    }).then((cleanup) => {
      if (detached) {
        cleanup();
        return;
      }
      removeListener = cleanup;
    });

    return () => {
      detached = true;
      removeListener?.();
    };
  }, [applyIncomingPath]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removeListener: (() => void) | null = null;
    let detached = false;

    void initPushNotifications({
      onNavigatePath: (nextPath) => {
        applyIncomingPath(nextPath);
      },
      onForegroundNotification: ({ title, body }) => {
        const normalizedTitle = title.trim();
        const normalizedBody = body.trim();
        const nextMessage = normalizedTitle
          ? normalizedBody
            ? `${normalizedTitle} · ${normalizedBody}`
            : normalizedTitle
          : normalizedBody;

        if (!nextMessage) return;

        setPushBannerMessage(nextMessage.slice(0, 140));
        if (pushBannerTimerRef.current) {
          window.clearTimeout(pushBannerTimerRef.current);
        }
        pushBannerTimerRef.current = window.setTimeout(() => {
          setPushBannerMessage(null);
        }, 3500);
      },
    }).then((cleanup) => {
      if (detached) {
        cleanup();
        return;
      }
      removeListener = cleanup;
      void refreshPushRuntime();
    });

    return () => {
      detached = true;
      removeListener?.();
    };
  }, [applyIncomingPath, refreshPushRuntime]);

  useEffect(() => {
    const resetScrollTop = () => {
      contentRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    resetScrollTop();
    const raf1 = window.requestAnimationFrame(() => {
      resetScrollTop();
      window.requestAnimationFrame(resetScrollTop);
    });
    const timeoutId = window.setTimeout(resetScrollTop, 96);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timeoutId);
    };
  }, [scrollResetKey]);

  const handleRestorePurchases = useCallback(async () => {
    await restoreNativePurchases();
    await refreshEntitlementState();
    await refreshMyEntitlementsState();
  }, [refreshEntitlementState, restoreNativePurchases]);

  const handleManageSubscriptions = useCallback(async () => {
    await openSubscriptionManagement();
  }, []);

  const handleRestorePurchasesEntry = useCallback(async () => {
    if (!isNativeIapRuntime) {
      throw new Error("구매 복원은 앱(iOS/Android) 스토어 결제 환경에서 지원됩니다.");
    }

    if (!isIapConfigured) {
      if (missingIapKeyName) {
        throw new Error(`Missing required key: ${missingIapKeyName}`);
      }
      throw new Error("스토어 결제 환경설정이 필요합니다.");
    }

    await handleRestorePurchases();
  }, [
    handleRestorePurchases,
    isIapConfigured,
    isNativeIapRuntime,
    missingIapKeyName,
  ]);

  const isSubScreen =
    screen === "login" ||
    screen === "signup" ||
    screen === "forgotPassword" ||
    screen === "resetPassword" ||
    screen === "magicAuth";
  const showNativeOAuthButtons = Capacitor.isNativePlatform();
  const showHeader = !showOpening && !isSubScreen;
  const showNav = !showOpening && !isSubScreen && !LEGAL_SCREENS.has(screen);
  const showBackHeader = LEGAL_SCREENS.has(screen);
  const contentHeight = showHeader ? "calc(100dvh - 64px)" : "100dvh";
  const disableScreenTransition =
    readingSettingsResolved.reduceMotion || screen === "article" || screen === "previewArticle";
  const screenTransitionDuration = disableScreenTransition ? 0 : 0.25;

  const renderScreen = () => {
    switch (screen) {
      case "home":
        return (
          <HomeScreen
            continueRefreshKey={readingHistoryVersion}
            personalizationEnabled={personalizationEnabled}
            onOpenArticle={navigateToArticle}
            onCategoryClick={() => {
              navigateTo("cinema");
            }}
          />
        );
      case "explore":
        return <ExploreScreen />;
      case "search":
        return (
          <SearchScreen
            onBack={() => {
              navigateTo(activeTab);
            }}
            onOpenArticle={navigateToArticle}
          />
        );
      case "archive":
        return <ArchiveScreen />;
      case "profile":
        return (
          <ProfileScreen
            user={user}
            isSubscriptionActive={entitlementState.active}
            subscriptionExpiresAt={subscriptionExpiresAt}
            subscriptionProductId={entitlementState.productId ?? null}
            onLoginClick={() => navigateTo("login")}
            onLogoutClick={async () => {
              await logout();
              handleTabChange("profile");
            }}
            onSendEmailVerification={async () => {
              await sendEmailVerification();
              await refreshMe();
            }}
            onOpenSubscribe={() => navigateTo("subscribe")}
            onOpenSaved={() => navigateTo("saved")}
            onOpenDeleteAccount={() => navigateTo("deleteAccount")}
            onOpenPrivacy={() => navigateTo("privacy")}
            onOpenTerms={() => navigateTo("terms")}
            onOpenSupport={() => navigateTo("support")}
            onOpenAccountDeletionRequest={() => navigateTo("accountDeletion")}
            onOpenDebug={DEBUG_TOOLS_ENABLED ? () => navigateTo("debug") : undefined}
            analyticsOptOut={analyticsOptOut}
            onAnalyticsOptOutChange={handleAnalyticsOptOutChange}
            personalizationOptOut={personalizationOptOut}
            onPersonalizationOptOutChange={handlePersonalizationOptOutChange}
            onClearReadingHistory={handleClearReadingHistory}
            readingSettings={readingSettings}
            onReadingSettingsChange={handleReadingSettingsChange}
            onResetReadingSettings={resetReadingSettings}
            onManageSubscriptionsClick={handleManageSubscriptions}
            onRestorePurchasesClick={handleRestorePurchasesEntry}
            pushAvailable={pushRuntime.available}
            pushEnabled={pushRuntime.enabled}
            pushPermission={pushRuntime.permission}
            onPushToggle={handlePushToggle}
          />
        );
      case "subscribe":
        return (
          <SubscribeScreen
            onRequestLogin={() => navigateTo("login")}
            onRequestSignup={() => navigateTo("signup")}
            onOpenPrivacy={() => navigateTo("privacy")}
            onOpenTerms={() => navigateTo("terms")}
            purchaseDisabled={publicAppConfig?.purchaseDisabled ?? false}
          />
        );
      case "saved":
        return <SavedScreen onOpenArticle={navigateToArticle} />;
      case "login":
        return (
          <LoginScreen
            onBack={() => {
              navigateTo("profile", { mode: "replace" });
            }}
            onSignup={() => navigateTo("signup")}
            onForgotPassword={() => navigateTo("forgotPassword")}
            onRequestMagicLink={async (email) => {
              await requestMagicLink(email);
            }}
            onSubmit={async (email, password) => {
              await login(email, password);
              navigateTo("profile", { mode: "replace" });
            }}
            showOAuthButtons={showNativeOAuthButtons}
            onSignInWithApple={async () => {
              await loginWithAppleOAuth();
              navigateTo("profile", { mode: "replace" });
            }}
            onSignInWithGoogle={async () => {
              await loginWithGoogleOAuth();
              navigateTo("profile", { mode: "replace" });
            }}
          />
        );
      case "magicAuth":
        return (
          <AuthMagicCallbackScreen
            token={magicAuthRoute?.token ?? ""}
            onVerify={async (token) => {
              await loginWithMagicLink(token);
            }}
            onComplete={() => navigateTo("profile", { mode: "replace" })}
            onBackToLogin={() => navigateTo("login", { mode: "replace" })}
          />
        );
      case "signup":
        return (
          <SignupScreen
            onBack={() => navigateTo("login", { mode: "replace" })}
            onLogin={() => navigateTo("login", { mode: "replace" })}
            signupDisabled={publicAppConfig?.signupDisabled ?? false}
            onSubmit={async (email, password, options) => {
              await signup(email, password, { website: options?.website });
              navigateTo("profile", { mode: "replace" });
            }}
          />
        );
      case "forgotPassword":
        return (
          <ForgotPasswordScreen
            onBack={() => navigateTo("login", { mode: "replace" })}
            onSubmit={async (email) => {
              await requestPasswordReset({ email });
            }}
          />
        );
      case "resetPassword":
        return (
          <ResetPasswordScreen
            token={resetPasswordRoute?.token ?? ""}
            onBackToLogin={() => navigateTo("login", { mode: "replace" })}
            onSubmit={async (token, newPassword) => {
              await resetPassword({ token, newPassword });
            }}
          />
        );
      case "verifyEmail":
        return (
          <VerifyEmailScreen
            token={verifyEmailRoute?.token ?? ""}
            onBackToProfile={() => navigateTo("profile", { mode: "replace" })}
            onVerify={async (token) => {
              await verifyEmail({ token });
              await refreshMe();
            }}
          />
        );
      case "admin":
        if (!ADMIN_UI_ENABLED || !LazyAdminPage) {
          return (
            <HomeScreen
              continueRefreshKey={readingHistoryVersion}
              personalizationEnabled={personalizationEnabled}
            />
          );
        }
        return (
          <React.Suspense fallback={<div className="px-6 py-8 text-white/70">Loading admin...</div>}>
            <LazyAdminPage />
          </React.Suspense>
        );
      case "cinema":
        return (
          <React.Suspense fallback={<div className="px-6 py-8 text-white/70">Loading cinema...</div>}>
            <LazyCinemaScreen
              reducedMotion={readingSettingsResolved.reduceMotion}
              scrollContainerRef={contentRef}
              magazineSlug="cinema"
              onBack={() => {
                handleTabChange("home");
              }}
            />
          </React.Suspense>
        );
      case "magazine":
        return (
          <React.Suspense fallback={<div className="px-6 py-8 text-white/70">Loading magazine...</div>}>
            <LazyMagazineScreen
              slug={magazineRoute?.slug ?? "cinema"}
              onOpenArticle={navigateToArticle}
            />
          </React.Suspense>
        );
      case "privacy":
        return <PrivacyPolicyScreen />;
      case "terms":
        return <TermsScreen />;
      case "support":
        return <SupportScreen initialContactEmail={user?.email ?? ""} />;
      case "accountDeletion":
        return <AccountDeletionRequestScreen />;
      case "accountDeletionConfirm":
        return (
          <AccountDeletionConfirmScreen
            token={deletionConfirmRoute?.token ?? ""}
            onBackHome={() => navigateTo("home", { mode: "replace" })}
          />
        );
      case "deleteAccount":
        return (
          <DeleteAccountScreen
            user={user}
            onLoadStatus={getMyAccountDeletionState}
            onSubmitDelete={async (payload) => {
              const state = await requestMyAccountDeletion(payload);
              await logout();
              return state;
            }}
            onOpenLogin={() => navigateTo("login")}
            onOpenPublicRequest={() => navigateTo("accountDeletion")}
            onBack={() => navigateTo("profile")}
          />
        );
      case "article":
        return (
          <React.Suspense fallback={<div className="px-6 py-8 text-white/70">Loading article...</div>}>
            <LazyArticleDetailScreen slug={articleRoute?.slug ?? ""} />
          </React.Suspense>
        );
      case "debug":
        return DEBUG_TOOLS_ENABLED ? (
          <DebugScreen />
        ) : (
          <HomeScreen
            continueRefreshKey={readingHistoryVersion}
            personalizationEnabled={personalizationEnabled}
          />
        );
      case "previewArticle":
        return (
          <React.Suspense fallback={<div className="px-6 py-8 text-white/70">Loading preview...</div>}>
            <LazyPreviewArticleScreen
              slug={previewRoute?.slug ?? ""}
              token={previewRoute?.token ?? ""}
            />
          </React.Suspense>
        );
      default:
        return (
          <HomeScreen
            continueRefreshKey={readingHistoryVersion}
            personalizationEnabled={personalizationEnabled}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#111] flex justify-center">
      <div className="w-full max-w-[394px] bg-[#050505] min-h-screen relative border-x border-[rgba(255,255,255,0.05)] shadow-2xl">
        <AnimatePresence>
          {showOpening && (
            <OpeningScreen
              onComplete={handleOpeningComplete}
              reducedMotion={readingSettingsResolved.reduceMotion}
            />
          )}
        </AnimatePresence>

        {!showOpening && pushBannerMessage && (
          <div className="absolute left-3 right-3 top-3 z-40 rounded-md border border-white/20 bg-black/80 px-3 py-2 text-[12px] text-white backdrop-blur">
            {pushBannerMessage}
          </div>
        )}

        {!showOpening && maintenanceBannerMessage && (
          <div
            className={`absolute left-3 right-3 z-30 rounded-md border border-amber-300/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-100 backdrop-blur ${
              pushBannerMessage ? "top-16" : "top-3"
            }`}
          >
            {maintenanceBannerMessage}
          </div>
        )}

        {!showOpening && (
          <>
            {showHeader && (
              <Header
                onSearchClick={() => navigateTo("search")}
                showBack={showBackHeader}
                  onBack={() => {
                    if (!showBackHeader) {
                      return;
                    }
                    const fallback = TAB_SCREENS.has(previousScreen) ? previousScreen : "home";
                    navigateTo(fallback as NavigableScreen);
                  }}
                />
            )}

            <div
              ref={contentRef}
              className={`overflow-y-auto overscroll-y-contain scrollbar-none ${showNav ? "pb-0" : ""}`}
              style={{ height: contentHeight, WebkitOverflowScrolling: "touch" }}
            >
              <AnimatePresence mode="sync" initial={false}>
                <ScreenErrorBoundary
                  screen={screen}
                  onReset={() => {
                    handleTabChange("home");
                  }}
                >
                  <motion.div
                    className="screen-transition"
                    key={screen}
                    initial={
                      disableScreenTransition ? { opacity: 1, x: 0 } : { opacity: 0, x: isSubScreen ? 30 : 0 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={
                      disableScreenTransition ? { opacity: 1, x: 0 } : { opacity: 0, x: isSubScreen ? 30 : 0 }
                    }
                    transition={{ duration: screenTransitionDuration, ease: "easeOut" }}
                  >
                    {renderScreen()}
                  </motion.div>
                </ScreenErrorBoundary>
              </AnimatePresence>
            </div>

            {showNav && <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />}
          </>
        )}
      </div>
    </div>
  );
}
