export type PaywallPlanPreference = "monthly" | "yearly";

export interface PaywallVariantConfig {
  headline: string;
  subhead: string;
  cta: string;
  defaultPlan: PaywallPlanPreference;
  layout: "minimal" | "editorial";
  triggerType: "onPremiumOpen" | "afterReads";
}

export const DEFAULT_PAYWALL_VARIANT_CONFIG: PaywallVariantConfig = {
  headline: "Premium Access",
  subhead: "구독 시 프리미엄 콘텐츠를 열람할 수 있습니다.",
  cta: "구독 시작하기",
  defaultPlan: "yearly",
  layout: "minimal",
  triggerType: "onPremiumOpen",
};

function toSafeText(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim();
  if (!normalized) return fallback;
  return normalized.slice(0, maxLength);
}

function toPlanPreference(value: unknown, fallback: PaywallPlanPreference): PaywallPlanPreference {
  if (value === "monthly" || value === "yearly") {
    return value;
  }
  return fallback;
}

function toLayout(value: unknown, fallback: PaywallVariantConfig["layout"]): PaywallVariantConfig["layout"] {
  if (value === "minimal" || value === "editorial") {
    return value;
  }
  return fallback;
}

function toTriggerType(
  value: unknown,
  fallback: PaywallVariantConfig["triggerType"],
): PaywallVariantConfig["triggerType"] {
  if (value === "onPremiumOpen" || value === "afterReads") {
    return value;
  }
  return fallback;
}

export function normalizePaywallVariantConfig(
  value: Record<string, unknown> | null | undefined,
): PaywallVariantConfig {
  if (!value) {
    return DEFAULT_PAYWALL_VARIANT_CONFIG;
  }

  return {
    headline: toSafeText(value.headline, DEFAULT_PAYWALL_VARIANT_CONFIG.headline, 120),
    subhead: toSafeText(value.subhead, DEFAULT_PAYWALL_VARIANT_CONFIG.subhead, 300),
    cta: toSafeText(value.cta, DEFAULT_PAYWALL_VARIANT_CONFIG.cta, 40),
    defaultPlan: toPlanPreference(value.defaultPlan, DEFAULT_PAYWALL_VARIANT_CONFIG.defaultPlan),
    layout: toLayout(value.layout, DEFAULT_PAYWALL_VARIANT_CONFIG.layout),
    triggerType: toTriggerType(value.triggerType, DEFAULT_PAYWALL_VARIANT_CONFIG.triggerType),
  };
}

function inferPlanHint(text: string): PaywallPlanPreference | null {
  const normalized = text.toLowerCase();

  if (
    normalized.includes("year") ||
    normalized.includes("annual") ||
    normalized.includes("yearly") ||
    normalized.includes("yr") ||
    normalized.includes("연간") ||
    normalized.includes("1년")
  ) {
    return "yearly";
  }

  if (
    normalized.includes("month") ||
    normalized.includes("monthly") ||
    normalized.includes("mo") ||
    normalized.includes("월간") ||
    normalized.includes("1달")
  ) {
    return "monthly";
  }

  return null;
}

function planScore(plan: PaywallPlanPreference | null, preferred: PaywallPlanPreference) {
  if (!plan) return 2;
  if (plan === preferred) return 0;
  return 1;
}

export function sortByPreferredPlan<T>(
  items: T[],
  preferredPlan: PaywallPlanPreference,
  toSearchText: (item: T) => string,
): T[] {
  return [...items].sort((left, right) => {
    const leftScore = planScore(inferPlanHint(toSearchText(left)), preferredPlan);
    const rightScore = planScore(inferPlanHint(toSearchText(right)), preferredPlan);

    if (leftScore !== rightScore) {
      return leftScore - rightScore;
    }

    return 0;
  });
}
