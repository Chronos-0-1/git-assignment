const CORE_EVENT_NAMES = [
  "app_open",
  "screen_view",
  "article_open",
  "paywall_view",
  "purchase_start",
  "purchase_success",
  "purchase_fail",
  "restore_start",
  "restore_success",
  "restore_fail",
  "support_ticket_created",
] as const;

const LEGACY_EVENT_NAMES = [
  "article_view",
  "magazine_view",
  "article_read_25",
  "article_read_50",
  "article_read_90",
  "article_open_to_first_render_ms",
  "magazine_open_to_first_render_ms",
  "purchase_paywall_view",
  "paywall_purchase_click",
  "paywall_purchase_success",
  "paywall_restore_success",
  "login_success",
  "signup_success",
] as const;

export const ALLOWED_EVENT_NAMES = new Set<string>([
  ...CORE_EVENT_NAMES,
  ...LEGACY_EVENT_NAMES,
]);

const ALLOWED_PROPS_BY_EVENT: Record<string, readonly string[]> = {
  app_open: ["entryScreen", "source"],
  screen_view: ["path", "screen", "source"],
  article_open: ["slug", "magazineSlug"],
  article_view: ["slug", "magazineSlug"],
  magazine_view: ["magazineSlug", "source"],
  article_read_25: ["slug"],
  article_read_50: ["slug"],
  article_read_90: ["slug"],
  article_open_to_first_render_ms: ["slug", "valueMs"],
  magazine_open_to_first_render_ms: ["magazineSlug", "valueMs"],
  paywall_view: ["source", "experimentKey", "variant"],
  purchase_paywall_view: ["source", "experimentKey", "variant", "isAuthenticated"],
  purchase_start: ["source", "packageId", "experimentKey", "variant"],
  paywall_purchase_click: ["source", "packageId", "experimentKey", "variant"],
  purchase_success: ["source", "packageId", "experimentKey", "variant"],
  paywall_purchase_success: ["source", "packageId", "experimentKey", "variant"],
  purchase_fail: ["source", "packageId", "errorCode", "experimentKey", "variant"],
  restore_start: ["source", "experimentKey", "variant"],
  restore_success: ["source", "experimentKey", "variant"],
  paywall_restore_success: ["source", "experimentKey", "variant"],
  restore_fail: ["source", "errorCode", "experimentKey", "variant"],
  support_ticket_created: ["category", "via"],
  login_success: ["method"],
  signup_success: ["method"],
};

export const ALLOWED_CONTEXT_KEYS = new Set<string>([
  "platform",
  "osVersion",
  "appVersion",
  "locale",
  "timezone",
]);

export function isAllowedAnalyticsEventName(name: string) {
  return ALLOWED_EVENT_NAMES.has(name);
}

export function getAllowedAnalyticsPropKeys(name: string) {
  return ALLOWED_PROPS_BY_EVENT[name] ?? [];
}

