import * as Sentry from "@sentry/react";

export function SentryDebugScreen() {
  const throwJsError = () => {
    setTimeout(() => {
      throw new Error("Sentry debug: JS error trigger");
    }, 0);
  };

  const captureMessage = () => {
    Sentry.captureMessage("Sentry debug: manual capture message", "info");
  };

  const triggerUnhandledRejection = () => {
    Promise.reject(new Error("Sentry debug: unhandled promise rejection"));
  };

  return (
    <section className="min-h-[calc(100dvh-64px)] px-6 py-7 text-white">
      <h1 className="font-['Cinzel:Regular',sans-serif] text-[28px] leading-[34px]">Sentry Debug</h1>
      <p className="mt-3 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[22px] text-white/70">
        개발 환경에서만 노출되는 Sentry 테스트 화면입니다.
      </p>

      <div className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          onClick={throwJsError}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
        >
          Throw JS Error
        </button>
        <button
          type="button"
          onClick={captureMessage}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
        >
          Capture Message
        </button>
        <button
          type="button"
          onClick={triggerUnhandledRejection}
          className="rounded-sm border border-white/35 px-4 py-3 text-left text-[13px] text-white"
        >
          Unhandled Promise Rejection
        </button>
      </div>
    </section>
  );
}
