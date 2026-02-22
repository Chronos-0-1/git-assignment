import { useMemo, useState } from "react";
import * as Sentry from "@sentry/react";
import {
  API_BASE_URL,
  ApiClientError,
} from "../../lib/apiClient";
import {
  getHealth,
  getMe,
  getMyEntitlements,
  type EntitlementItemDTO,
  type HealthResponseDTO,
  type SessionUserDTO,
} from "../../lib/api";
import { APP_ENV } from "../../config/runtime";

type ActionState = "idle" | "loading" | "success" | "error";

function toMessage(error: unknown) {
  if (error instanceof ApiClientError) {
    return `${error.status} ${error.code ?? "API_ERROR"}: ${error.message}`;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "요청 처리 중 오류가 발생했습니다.";
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString();
}

function isSentryRuntimeEnabled() {
  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  const flag = import.meta.env.VITE_SENTRY_ENABLED?.trim();
  const enabledByFlag = flag ? flag === "1" : Boolean(dsn);
  return Boolean(dsn) && enabledByFlag;
}

export function DebugScreen() {
  const [healthState, setHealthState] = useState<ActionState>("idle");
  const [meState, setMeState] = useState<ActionState>("idle");
  const [entitlementsState, setEntitlementsState] = useState<ActionState>("idle");
  const [sentryState, setSentryState] = useState<ActionState>("idle");
  const [copyState, setCopyState] = useState<ActionState>("idle");

  const [health, setHealth] = useState<HealthResponseDTO | null>(null);
  const [me, setMe] = useState<SessionUserDTO | null>(null);
  const [entitlements, setEntitlements] = useState<EntitlementItemDTO[]>([]);
  const [statusText, setStatusText] = useState<string>("진단 준비 완료");
  const sentryEnabled = useMemo(() => isSentryRuntimeEnabled(), []);

  const runHealth = async () => {
    setHealthState("loading");
    setStatusText("백엔드 health 확인 중...");
    try {
      const response = await getHealth();
      setHealth(response);
      setHealthState("success");
      setStatusText("health 체크 완료");
    } catch (error) {
      setHealthState("error");
      setStatusText(toMessage(error));
    }
  };

  const runMe = async () => {
    setMeState("loading");
    setStatusText("로그인 사용자 정보 조회 중...");
    try {
      const response = await getMe();
      setMe(response);
      setMeState("success");
      setStatusText("사용자 정보 조회 완료");
    } catch (error) {
      setMe(null);
      setMeState("error");
      setStatusText(toMessage(error));
    }
  };

  const runEntitlements = async () => {
    setEntitlementsState("loading");
    setStatusText("entitlements sync 호출 중...");
    try {
      const response = await getMyEntitlements({ sync: true });
      setEntitlements(response);
      setEntitlementsState("success");
      setStatusText("entitlements 조회 완료");
    } catch (error) {
      setEntitlements([]);
      setEntitlementsState("error");
      setStatusText(toMessage(error));
    }
  };

  const runSentryCapture = () => {
    if (!sentryEnabled) {
      setSentryState("error");
      setStatusText("Sentry DSN이 설정되지 않아 테스트를 건너뜁니다.");
      return;
    }

    try {
      Sentry.captureMessage("Debug diagnostics: manual capture message", "info");
      Sentry.captureException(new Error("Debug diagnostics: handled test error"));
      setSentryState("success");
      setStatusText("Sentry 테스트 이벤트를 전송했습니다.");
    } catch (error) {
      setSentryState("error");
      setStatusText(toMessage(error));
    }
  };

  const copyDiagnostics = async () => {
    setCopyState("loading");

    const entitlementSummary = entitlements.length
      ? entitlements
          .map((item) => `${item.key}:${item.status}${item.expiresAt ? `(${formatDate(item.expiresAt)})` : ""}`)
          .join(", ")
      : "none";

    const lines = [
      `mode=${import.meta.env.MODE}`,
      `appEnv=${APP_ENV}`,
      `apiBaseUrl=${API_BASE_URL}`,
      `sentryEnvironment=${import.meta.env.VITE_SENTRY_ENVIRONMENT || "-"}`,
      `sentryRelease=${import.meta.env.VITE_SENTRY_RELEASE || "-"}`,
      `health=${health?.ok ? "ok" : "unknown"}`,
      `healthDb=${health?.checks?.db ?? "-"}`,
      `healthLatencyMs=${typeof health?.dbLatencyMs === "number" ? String(health.dbLatencyMs) : "-"}`,
      `userId=${me?.id ?? "-"}`,
      `userEmail=${me?.email ?? "-"}`,
      `entitlements=${entitlementSummary}`,
      `status=${statusText}`,
      `capturedAt=${new Date().toISOString()}`,
    ];

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("클립보드 기능을 사용할 수 없습니다.");
      }

      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyState("success");
      setStatusText("민감정보를 제외한 진단 정보를 클립보드에 복사했습니다.");
    } catch (error) {
      setCopyState("error");
      setStatusText(toMessage(error));
    }
  };

  return (
    <section className="min-h-[calc(100dvh-64px)] px-6 py-7 text-white">
      <h1 className="font-['Cinzel:Regular',sans-serif] text-[28px] leading-[34px]">
        Debug / Diagnostics
      </h1>
      <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/70">
        DEV/스테이징 전용 점검 화면입니다. 세션 토큰/구매토큰/영수증/서명 값은 표시하지 않습니다.
      </p>

      <div className="mt-6 rounded-sm border border-white/15 bg-white/[0.03] px-4 py-4">
        <p className="font-['Inter:SemiBold',sans-serif] text-[12px] tracking-[0.04em] text-white/85 uppercase">
          Build Info
        </p>
        <div className="mt-3 grid gap-2 text-[12px] font-['Inter:Regular',sans-serif] text-white/75">
          <p>MODE: {import.meta.env.MODE}</p>
          <p>APP ENV: {APP_ENV}</p>
          <p>API BASE: {API_BASE_URL}</p>
          <p>SENTRY ENV: {import.meta.env.VITE_SENTRY_ENVIRONMENT || "-"}</p>
          <p>SENTRY RELEASE: {import.meta.env.VITE_SENTRY_RELEASE || "-"}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => void runHealth()}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
          aria-label="Ping backend health"
        >
          Ping backend health ({healthState})
        </button>
        <button
          type="button"
          onClick={() => void runMe()}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
          aria-label="Who am I"
        >
          Who am I ({meState})
        </button>
        <button
          type="button"
          onClick={() => void runEntitlements()}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
          aria-label="Entitlements sync"
        >
          Entitlements (sync=1) ({entitlementsState})
        </button>
        <button
          type="button"
          onClick={runSentryCapture}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
          aria-label="Sentry test"
        >
          Sentry test ({sentryEnabled ? sentryState : "disabled"})
        </button>
        <button
          type="button"
          onClick={() => void copyDiagnostics()}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
          aria-label="Copy diagnostics"
        >
          Copy diagnostics ({copyState})
        </button>
      </div>

      <div className="mt-6 rounded-sm border border-white/10 bg-black/20 px-4 py-4">
        <p className="font-['Inter:SemiBold',sans-serif] text-[12px] uppercase tracking-[0.04em] text-white/80">
          Status
        </p>
        <p className="mt-2 text-[12px] leading-[20px] text-white/75">{statusText}</p>
        <p className="mt-3 text-[12px] text-white/65">User: {me ? `${me.id} / ${me.email}` : "-"}</p>
        <p className="mt-2 text-[12px] text-white/65">
          Entitlements:{" "}
          {entitlements.length > 0
            ? entitlements
                .map((item) => `${item.key}:${item.status}`)
                .join(", ")
            : "none"}
        </p>
      </div>
    </section>
  );
}
