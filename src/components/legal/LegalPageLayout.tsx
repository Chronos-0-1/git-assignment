import React from "react";

interface LegalPageLayoutProps {
  title: string;
  subtitle?: string;
  lastUpdated?: string;
  children: React.ReactNode;
}

export function LegalPageLayout({
  title,
  subtitle,
  lastUpdated,
  children,
}: LegalPageLayoutProps) {
  return (
    <section className="min-h-[calc(100dvh-64px)] px-6 pb-24 pt-8 text-white">
      <header className="mb-6 border-b border-white/10 pb-4">
        <h1 className="font-['Cinzel:Regular',sans-serif] text-[30px] tracking-[0.02em]">{title}</h1>
        {subtitle ? (
          <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[12px] leading-[20px] text-white/70">
            {subtitle}
          </p>
        ) : null}
        {lastUpdated ? (
          <p className="mt-2 font-['Inter:Regular',sans-serif] text-[10px] uppercase tracking-[0.12em] text-white/45">
            Last updated: {lastUpdated}
          </p>
        ) : null}
      </header>
      <div className="space-y-6">{children}</div>
    </section>
  );
}
