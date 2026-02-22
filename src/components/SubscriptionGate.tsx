import type { ReactNode } from "react";
import { useAuth } from "../features/auth/AuthProvider";
import { useSubscription } from "../state/subscription";
import { Paywall } from "./Paywall";

interface SubscriptionGateProps {
  children: ReactNode;
  fallback?: ReactNode;
  loadingFallback?: ReactNode;
  mode?: "rc" | "server" | "either";
}

export function SubscriptionGate({
  children,
  fallback,
  loadingFallback,
  mode = "rc",
}: SubscriptionGateProps) {
  const { user } = useAuth();
  const { loading, isPro, serverIsPro } = useSubscription({
    appUserId: user?.id,
  });

  const hasAccess =
    mode === "server" ? serverIsPro : mode === "either" ? isPro || serverIsPro : isPro;

  if (loading) {
    return (
      <>{loadingFallback ?? <p className="text-center text-[12px] text-white/60">구독 상태를 확인하는 중입니다...</p>}</>
    );
  }

  if (hasAccess) {
    return <>{children}</>;
  }

  return <>{fallback ?? <Paywall />}</>;
}
