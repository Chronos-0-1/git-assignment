import { useEffect, useMemo, useState } from "react";
import {
  ADMIN_AUTH_EXPIRED_EVENT,
  ADMIN_API_BASE_URL,
  AdminApiError,
  exchangeAdminSession,
  logoutAdminSession,
  validateAdminToken,
} from "./adminApiClient";
import {
  clearAdminToken,
  getAdminToken,
  normalizeAdminTokenInput,
  setAdminToken,
} from "./auth/adminTokenStorage";
import { DashboardScreen } from "./screens/DashboardScreen";
import { ArticleFramesScreen } from "./screens/ArticleFramesScreen";
import { MagazinesScreen } from "./screens/MagazinesScreen";
import { AssetLibraryScreen } from "./screens/AssetLibraryScreen";
import { UsersScreen } from "./screens/UsersScreen";
import { TransactionsScreen } from "./screens/TransactionsScreen";
import { WebhooksScreen } from "./screens/WebhooksScreen";
import { AuditLogsScreen } from "./screens/AuditLogsScreen";
import { CronScreen } from "./screens/CronScreen";
import { AdminLoginScreen } from "./screens/AdminLoginScreen";
import { ToastContainer } from "./components/Toast";
import type { AdminView } from "./types";
import { toErrorText } from "./utils";

/* ── Routing ────────────────────────────────────── */

function parseViewFromHash(): AdminView {
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  const value = hash.replace(/^#\/?/, "").trim();
  const viewValue = value.split("?")[0] ?? value;
  if (viewValue === "articles") return "articles";
  if (viewValue === "magazines") return "magazines";
  if (viewValue === "assets") return "assets";
  if (viewValue === "users") return "users";
  if (viewValue === "transactions") return "transactions";
  if (viewValue === "webhooks") return "webhooks";
  if (viewValue === "audit") return "audit";
  if (viewValue === "cron") return "cron";
  if (viewValue === "settings") return "settings";
  return "dashboard";
}

function navigateTo(view: AdminView) {
  const hash = view === "dashboard" ? "#/" : `#/${view}`;
  window.location.hash = hash;
}

/* ── SVG Icons ──────────────────────────────────── */

const ICONS = {
  dashboard: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.5" y="1.5" width="5" height="5" rx="1" />
      <rect x="9.5" y="1.5" width="5" height="5" rx="1" />
      <rect x="1.5" y="9.5" width="5" height="5" rx="1" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
    </svg>
  ),
  articles: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 2h8l2.5 2.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" />
      <path d="M5 7h6M5 9.5h4" />
    </svg>
  ),
  magazines: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 3.5a1.5 1.5 0 0 1 1.5-1.5h4v12H4a1.5 1.5 0 0 0-1.5 1.5z" />
      <path d="M13.5 3.5a1.5 1.5 0 0 0-1.5-1.5H8v12h4a1.5 1.5 0 0 1 1.5 1.5z" />
      <path d="M4.5 5.5h2M9.5 5.5h2" />
    </svg>
  ),
  assets: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <circle cx="5" cy="6" r="1.5" />
      <path d="M1.5 11 5 8l2.5 2.5L10 8l4.5 3.5" />
    </svg>
  ),
  users: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="5" r="2.5" />
      <path d="M3 14c0-2.76 2.24-5 5-5s5 2.24 5 5" />
    </svg>
  ),
  transactions: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1" y="3.5" width="14" height="9" rx="1.5" />
      <path d="M1 7h14" />
      <path d="M4 10h3" />
    </svg>
  ),
  webhooks: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1v4M4.5 3.5 3 5m9-1.5L13.5 5" />
      <circle cx="8" cy="8" r="2" />
      <path d="M8 10v5M3 11l1.5 1.5M13 11l-1.5 1.5" />
    </svg>
  ),
  audit: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="1.5" width="12" height="13" rx="1.5" />
      <path d="M5 5h6M5 7.5h6M5 10h3" />
    </svg>
  ),
  cron: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4v4l2.5 2.5" />
    </svg>
  ),
  settings: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="2" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41" />
    </svg>
  ),
} as const;

/* ── Sidebar Config ─────────────────────────────── */

interface SidebarItem {
  view: AdminView;
  label: string;
  desc: string;
  icon: keyof typeof ICONS;
}

const MAIN_NAV: SidebarItem[] = [
  { view: "dashboard", label: "대시보드", desc: "운영 현황 요약", icon: "dashboard" },
  { view: "articles", label: "아티클", desc: "매거진 글 편집 · 발행", icon: "articles" },
  { view: "magazines", label: "매거진", desc: "매거진 생성 · 상태 관리", icon: "magazines" },
  { view: "assets", label: "에셋", desc: "이미지 · 영상 에셋 관리", icon: "assets" },
  { view: "users", label: "사용자", desc: "회원 조회 · 관리", icon: "users" },
];

const SETTINGS_NAV: SidebarItem[] = [
  { view: "transactions", label: "결제 내역", desc: "IAP 결제 내역", icon: "transactions" },
  { view: "webhooks", label: "웹훅", desc: "외부 이벤트 수신 로그", icon: "webhooks" },
  { view: "audit", label: "감사 로그", desc: "관리자 활동 기록", icon: "audit" },
  { view: "cron", label: "예약 작업", desc: "예약 작업 실행 현황", icon: "cron" },
];

/* ── App ────────────────────────────────────────── */

export function AdminApp() {
  const [token, setToken] = useState<string | null>(() => getAdminToken());
  const [view, setView] = useState<AdminView>(() => parseViewFromHash());
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => setView(parseViewFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onAuthExpired = () => {
      clearAdminToken();
      setToken(null);
      setAuthError("세션이 만료되었습니다. ADMIN_API_KEY 또는 EDITOR_API_KEY로 다시 로그인하세요.");
    };
    window.addEventListener(ADMIN_AUTH_EXPIRED_EVENT, onAuthExpired);
    return () => window.removeEventListener(ADMIN_AUTH_EXPIRED_EVENT, onAuthExpired);
  }, []);

  const appEnvironment = useMemo(
    () => (import.meta.env.VITE_APP_ENV || import.meta.env.MODE || "development").trim(),
    [],
  );

  const handleLogin = async (inputToken: string) => {
    const normalized = normalizeAdminTokenInput(inputToken);
    if (!normalized) {
      setAuthError("Admin API Key를 올바른 형식으로 입력하세요.");
      return;
    }

    setAuthLoading(true);
    setAuthError(null);
    try {
      const session = await exchangeAdminSession(normalized);
      setAdminToken(session.token);
      await validateAdminToken();
      setToken(session.token);
      navigateTo("dashboard");
    } catch (error) {
      clearAdminToken();
      setToken(null);
      if (error instanceof AdminApiError && error.status === 401) {
        setAuthError("401: 토큰이 올바르지 않거나 만료되었습니다.");
      } else {
        setAuthError(toErrorText(error));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAdminSession();
    } catch {
      // best-effort logout
    }
    clearAdminToken();
    setToken(null);
    setAuthError(null);
  };

  const renderScreen = () => {
    switch (view) {
      case "articles":
        return <ArticleFramesScreen />;
      case "magazines":
        return <MagazinesScreen />;
      case "assets":
        return <AssetLibraryScreen />;
      case "users":
        return <UsersScreen />;
      case "transactions":
        return <TransactionsScreen />;
      case "webhooks":
        return <WebhooksScreen />;
      case "audit":
        return <AuditLogsScreen />;
      case "cron":
        return <CronScreen />;
      case "settings":
        return (
          <section className="admin-screen">
            <h2>Settings</h2>
            <p className="admin-muted">추후 설정 화면이 추가될 예정입니다.</p>
          </section>
        );
      default:
        return <DashboardScreen onNavigate={(next) => navigateTo(next)} />;
    }
  };

  /* ── Login ── */
  if (!token) {
    return <AdminLoginScreen loading={authLoading} error={authError} onSubmitToken={handleLogin} />;
  }

  /* ── Shell ── */
  return (
    <main className="admin-root">
      {/* Header */}
      <header className="admin-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <h1>ARTÉ Admin</h1>
          <span className="admin-header-env">{appEnvironment}</span>
        </div>
        <div className="admin-header-meta">
          <span className="admin-muted" style={{ margin: 0, fontSize: 11 }}>
            {ADMIN_API_BASE_URL}
          </span>
          <button
            type="button"
            className="admin-btn admin-btn-sm"
            onClick={() => { void handleLogout(); }}
            aria-label="Logout admin session"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <nav className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-sidebar-section">
          <div className="admin-sidebar-label">메인</div>
          {MAIN_NAV.map((item) => (
            <button
              key={item.view}
              type="button"
              className={view === item.view ? "is-active" : ""}
              onClick={() => navigateTo(item.view)}
              aria-label={`Go to ${item.label}`}
              aria-current={view === item.view ? "page" : undefined}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">{ICONS[item.icon]}</span>
              <span className="admin-sidebar-text">
                <span className="admin-sidebar-item-label">{item.label}</span>
                <span className="admin-sidebar-item-desc">{item.desc}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="admin-sidebar-section">
          <div className="admin-sidebar-label">운영</div>
          {SETTINGS_NAV.map((item) => (
            <button
              key={item.view}
              type="button"
              className={view === item.view ? "is-active" : ""}
              onClick={() => navigateTo(item.view)}
              aria-label={`Go to ${item.label}`}
              aria-current={view === item.view ? "page" : undefined}
            >
              <span className="admin-sidebar-icon" aria-hidden="true">{ICONS[item.icon]}</span>
              <span className="admin-sidebar-text">
                <span className="admin-sidebar-item-label">{item.label}</span>
                <span className="admin-sidebar-item-desc">{item.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Content */}
      <div className="admin-content">
        {renderScreen()}
      </div>

      {/* Toast */}
      <ToastContainer />
    </main>
  );
}
