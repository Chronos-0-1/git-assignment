import {
  ApiClientError,
  requestJson,
  type ApiClientRequestOptions,
} from "./apiClient";
import { getToken } from "./auth/tokenStorage";
import { cachedQuery } from "./queryCache";

export interface FigureDTO {
  url: string;
  alt: string;
  caption?: string;
  credit?: string;
}

export type BlockDTO =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: number; text: string }
  | { type: "figure"; figure: FigureDTO }
  | { type: "pullQuote"; quote: string; attribution?: string }
  | { type: "note"; text: string; tone?: "info" | "warning" | "success" }
  | {
      type: "threeEmbed";
      provider: string;
      embedId: string;
      url?: string;
      title?: string;
    }
  | {
      type: "stickyScene";
      id: string;
      indexLabel: string;
      title: string;
      captionLines: string[];
      assetId: string;
      mediaType?: "image" | "video";
      mediaUrl?: string;
      mediaAlt?: string;
      options?: {
        scrim?: "weak" | "medium" | "strong";
        align?: "left" | "center";
        tone?: "neutral" | "film";
        transition?: "auto" | "smart" | "zoom" | "slide" | "crossfade";
        triggerMode?: "scroll" | "touch";
        touchSwipeDistance?: number;
        smartLinkMode?: "auto" | "manual";
        smartGroupId?: string;
        panXStart?: number;
        panXEnd?: number;
        panDirection?: "auto" | "forward" | "reverse" | "alternate";
        panDurationMs?: number;
      };
    };

export interface ArticleCardDTO {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  cover?: FigureDTO;
  tags: string[];
  author: {
    slug: string;
    name: string;
  };
  magazineSlug?: string;
}

export interface ArticleDetailDTO {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  updatedAt?: string;
  cover?: FigureDTO;
  tags: string[];
  author: {
    slug: string;
    name: string;
    bio?: string;
  };
  magazine?: {
    slug: string;
    title: string;
  };
  blocks: BlockDTO[];
}

export interface MagazineDTO {
  slug: string;
  title: string;
  subtitle?: string;
  templateKey: string;
  themeKey: string;
  cover?: FigureDTO;
  coverPlacement?: {
    x: number;
    y: number;
    zoom: number;
    textX?: number;
    textY?: number;
    textWidth?: number;
    textAlign?: "left" | "center" | "right";
    mediaType?: "image" | "video" | null;
    playbackMode?: "loop" | "intro_then_hold" | "intro_then_loop";
    holdAssetId?: string | null;
    holdMediaUrl?: string | null;
    holdMediaAlt?: string;
    holdMediaType?: "image" | "video" | null;
    holdX?: number;
    holdY?: number;
    holdZoom?: number;
  };
  featured?: boolean;
  sections?: Array<{
    key: string;
    title: string;
    description?: string;
  }>;
}

export type MagazineSectionLayout = "list" | "grid" | "carousel";

export interface MagazineCurationSectionDTO {
  section: {
    key: string;
    title: string;
    description?: string;
    articleSlugs?: string[];
  };
  layout?: MagazineSectionLayout;
  items: ArticleCardDTO[];
}

export interface MagazineCurationDTO {
  slug: string;
  title?: string;
  sections: MagazineCurationSectionDTO[];
}

export interface AuthUserDTO {
  id: string;
  email: string;
  emailVerified?: boolean;
}

export interface AuthResponseDTO {
  token: string;
  refreshToken?: string;
  expiresIn?: number;
  user: AuthUserDTO;
}

export interface OAuthNameDTO {
  givenName?: string;
  familyName?: string;
}

export interface OAuthLoginRequestDTO {
  idToken: string;
  email?: string;
  fullName?: OAuthNameDTO;
}

export interface SessionUserDTO {
  id: string;
  email: string;
  emailVerified?: boolean;
  createdAt: string;
}

export interface VerifyMagicLinkResponseDTO {
  sessionToken: string;
  refreshToken?: string;
  expiresIn?: number;
  user: AuthUserDTO;
}

export interface AuthSessionItemDTO {
  id: string;
  createdAt: string;
  lastSeenAt: string | null;
  userAgent: string | null;
  isCurrent: boolean;
}

export interface HealthResponseDTO {
  ok: boolean;
  checks?: Record<string, string>;
  dbLatencyMs?: number;
  now?: string;
}

export type EntitlementStatus = "ACTIVE" | "EXPIRED" | "REVOKED";

export interface EntitlementItemDTO {
  key: string;
  status: EntitlementStatus;
  startedAt: string;
  expiresAt?: string | null;
}

export type IapPlatform = "APPLE" | "GOOGLE";

export interface IapVerifyInput {
  platform: IapPlatform;
  storeProductId: string;
  transactionId?: string;
  purchaseToken?: string;
  packageName?: string;
}

export interface IapVerifyResponseDTO {
  ok: true;
  entitlements: EntitlementItemDTO[];
  transaction: {
    id: string;
    platform: IapPlatform;
    storeProductId: string;
    status: string;
    transactionId?: string;
    originalTransactionId?: string;
    purchaseDate?: string | null;
    expiresAt?: string | null;
    isActive: boolean;
  };
}

export interface MySubscriptionDTO {
  isPro: boolean;
  expiresAt?: string | null;
  source: "revenuecat" | "manual" | "none";
}

export interface EntitlementsStateDTO {
  isActive: boolean;
  entitlementId: string;
  productId: string | null;
  expiresAt: string | null;
  lastSyncedAt: string | null;
  source:
    | "unknown"
    | "webhook"
    | "refresh"
    | "reconcile"
    | "manual"
    | "admin_override"
    | "seed";
  stale: boolean;
  throttled?: boolean;
}

export interface MyPreferencesDTO {
  analyticsOptOut: boolean;
}

export type PushProvider = "fcm" | "apns";
export type PushPlatform = "android" | "ios";

export interface PushRegisterInput {
  provider: PushProvider;
  platform: PushPlatform;
  token: string;
  appVersion?: string;
  locale?: string;
}

export interface PushUnregisterInput {
  provider: PushProvider;
  token: string;
}

export interface AnalyticsTrackEventInput {
  name: string;
  properties?: Record<string, unknown>;
  context?: Record<string, unknown>;
}

export interface AccountDeletionRequestInput {
  email: string;
  reason?: string;
  message?: string;
  via?: "WEB" | "IN_APP";
  website?: string;
}

export type MyAccountDeletionStatus =
  | "NONE"
  | "REQUESTED"
  | "PROCESSING"
  | "DELETED"
  | "CANCELED";

export interface MyAccountDeletionStateDTO {
  status: MyAccountDeletionStatus;
  requestedAt: string | null;
  scheduledAt: string | null;
  processedAt: string | null;
  reason: string | null;
}

export interface RequestMyAccountDeletionInput {
  confirmText: string;
  reason?: string;
}

export type SupportTicketCategory =
  | "bug"
  | "billing"
  | "content"
  | "feedback"
  | "other";

export type SupportTicketStatus = "open" | "triaged" | "resolved" | "spam";

export interface SupportTicketDiagnosticsDTO {
  appVersion?: string;
  buildNumber?: string;
  platform?: string;
  osVersion?: string;
  locale?: string;
  timezone?: string;
  apiBaseHost?: string;
  lastErrorCode?: string;
  lastRequestId?: string;
}

export interface CreateSupportTicketInput {
  category: SupportTicketCategory;
  message: string;
  contactEmail?: string;
  includeDiagnostics: boolean;
  diagnostics?: Record<string, unknown>;
}

export interface AdminSupportTicketListItemDTO {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: SupportTicketStatus;
  category: SupportTicketCategory;
  messagePreview: string;
  contactEmail: string | null;
  includeDiagnostics: boolean;
  lastErrorCode: string | null;
  lastRequestId: string | null;
  subjectType: "user" | "client" | "unknown";
}

export interface AdminSupportTicketDetailDTO {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: SupportTicketStatus;
  category: SupportTicketCategory;
  message: string;
  contactEmail: string | null;
  includeDiagnostics: boolean;
  diagnostics: SupportTicketDiagnosticsDTO | null;
  lastErrorCode: string | null;
  lastRequestId: string | null;
  subjectType: "user" | "client" | "unknown";
  userId: string | null;
  adminNote: string | null;
}

export interface AdminUserSearchItemDTO {
  id: string;
  email: string | null;
  status: string;
  mergedIntoUserId: string | null;
  createdAt: string;
}

export interface AdminUserDetailDTO {
  user: {
    id: string;
    email: string | null;
    status: string;
    mergedIntoUserId: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
  };
  oauthAccounts: Array<{
    id: string;
    provider: string;
    providerUserIdMasked: string;
    email: string | null;
    createdAt: string;
  }>;
  entitlements: Array<{
    id: string;
    entitlementId: string;
    status: string;
    startedAt: string;
    expiresAt: string | null;
    sourcePlatform: string | null;
    sourceRef: string | null;
    updatedAt: string;
  }>;
  sessions: Array<{
    id: string;
    createdAt: string;
    lastSeenAt: string | null;
    revokedAt: string | null;
    userAgent: string | null;
  }>;
  recentAudit: Array<{
    action: string;
    message: string;
    targetType: string | null;
    requestId: string | null;
    createdAt: string;
  }>;
}

export interface AdminSubscriptionOverviewDTO {
  jobs: {
    pending: number;
    error: number;
    processing: number;
  };
  webhooks24h: {
    total: number;
    unauthorized: number;
    error: number;
  };
  lastErrors: Array<{
    kind: "job" | "webhook";
    id: string;
    at: string;
    message: string;
  }>;
}

export interface AdminSubscriptionJobDTO {
  id: string;
  provider: string;
  appUserId: string;
  userId: string | null;
  status: string;
  attempts: number;
  nextRunAt: string;
  lastError: string | null;
  updatedAt: string;
}

export interface AdminSubscriptionWebhookDTO {
  id: string;
  provider: string;
  eventId: string;
  status: string;
  eventType: string | null;
  appUserId: string | null;
  userId: string | null;
  summary: string | null;
  receivedAt: string;
}

export interface AdminSubscriptionWebhookDetailDTO extends AdminSubscriptionWebhookDTO {
  error: string | null;
  processedAt: string | null;
  payload?: unknown;
}

export interface AdminAnalyticsOverviewDTO {
  periodDays: number;
  daily: Array<{
    date: string;
    eventCount: number;
    dau: number;
  }>;
  topArticles: Array<{
    slug: string;
    views: number;
  }>;
}

export interface AdminAnalyticsEventListItemDTO {
  id: string;
  occurredAt: string;
  subjectType: "user" | "client" | "unknown";
  subjectIdHash: string | null;
  name: string;
  properties: Record<string, unknown> | null;
  context: Record<string, unknown> | null;
  route: string | null;
  requestId: string | null;
}

export interface AdminAnalyticsSummaryDTO {
  total: number;
  byName: Array<{
    name: string;
    count: number;
  }>;
  byDay: Array<{
    day: string;
    count: number;
  }>;
}

export interface AdminOpsConfigSwitchesDTO {
  pushSend: boolean;
  purchase: boolean;
  signup: boolean;
  analytics: boolean;
  personalization: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export interface AdminOpsSummaryDTO {
  failedWebhooks: number;
  pendingDeletionRequests: number;
  activeUsers: number;
  activeSessions: number;
  recentErrors: {
    webhookFailed24h: number;
    iapVerifyFailure24h: number;
  };
  updatedAt: string;
}

export interface AdminAccountDeletionRequestDTO {
  id: string;
  email: string;
  via: "WEB" | "IN_APP";
  reason: string | null;
  status: "REQUESTED" | "PROCESSING" | "DONE" | "REJECTED";
  requestedAt: string;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  notes: string | null;
}

export interface AdminPushCampaignDTO {
  id: string;
  status: "scheduled" | "sending" | "sent" | "failed";
  title: string;
  body: string;
  audience: "all" | "signedIn" | "premium";
  platform: "all" | "ios" | "android";
  scheduledAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  sentCount: number;
  failCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCronRunDTO {
  id: string;
  jobName:
    | "cleanup_rate_limits"
    | "cleanup_audit_logs"
    | "cleanup_webhook_events"
    | "reconcile_entitlements_batch"
    | "publish_scheduled_articles";
  windowKey: string;
  status: "RUNNING" | "SUCCESS" | "FAILED" | "SKIPPED";
  startedAt: string;
  finishedAt: string | null;
  requestId: string | null;
  stats: unknown;
  error: string | null;
}

export interface AdminMagazineListItemDTO {
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  status: "draft" | "published" | "archived";
  updatedAt: string;
}

export interface AdminMagazineCurationSectionDTO {
  key: string;
  title: string;
  description?: string;
  articleSlugs?: string[];
  layout?: MagazineSectionLayout;
}

export interface AdminMagazineCurationDTO {
  slug: string;
  title: string;
  sections: AdminMagazineCurationSectionDTO[];
}

export type ExperimentEnv = "staging" | "production";
export type ExperimentStatus = "draft" | "running" | "paused" | "ended";

export interface ExperimentVariantDTO {
  id: string;
  weight: number;
  config: Record<string, unknown>;
}

export interface PublicExperimentEntryDTO {
  variant: string;
  config: Record<string, unknown>;
}

export interface PublicExperimentsDTO {
  experiments: Record<string, PublicExperimentEntryDTO>;
}

export interface AdminExperimentDTO {
  id: string;
  env: ExperimentEnv;
  key: string;
  status: ExperimentStatus;
  description: string | null;
  variants: ExperimentVariantDTO[];
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAppConfigDTO {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  purchaseDisabled: boolean;
  signupDisabled: boolean;
  personalizationDisabled: boolean;
}

export interface ReadingTelemetryInput {
  slug: string;
  event: "open" | "progress" | "complete";
  progress?: number;
  durationMs?: number;
}

export interface PersonalizationPreferenceDTO {
  optOut: boolean;
}

export interface ContinueReadingItemDTO {
  article: ArticleCardDTO;
  progress: number;
  lastSeenAt: string;
}

interface AdminMergeResponseDTO {
  ok: true;
  dryRun: boolean;
  merged: boolean;
  summary: {
    sourceUserId: string;
    targetUserId: string;
    alreadyMerged: boolean;
    oauthAccountsToMove: number;
    oauthConflictCount: number;
    entitlementsToMerge: number;
    sessionsToRevoke: number;
  };
}

type ApiDataResponse<T> = { data: T };
type ApiItemsResponse<T> = { items: T[] };
type ApiListResponse<T> = {
  items: T[];
  pageInfo: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

const LIST_CACHE_TTL_MS = 45_000;
const DETAIL_CACHE_TTL_MS = 120_000;

export interface GetArticlesParams {
  tag?: string;
  tags?: string;
  author?: string;
  authors?: string;
  magazine?: string;
  q?: string;
  sort?: "latest" | "oldest" | "newest" | "new" | "old" | "title_asc" | "title_desc";
  page?: number;
  pageSize?: number;
}

export interface SearchArticlesParams {
  q: string;
  tags?: string;
  authors?: string;
  magazine?: string;
  sort?: "latest" | "oldest";
  page?: number;
  pageSize?: number;
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    query.set(key, String(value));
  });

  return query.toString();
}

function jsonOptions<T>(method: "POST" | "PATCH" | "PUT" | "DELETE", body?: T) {
  const options: ApiClientRequestOptions = {
    method,
    headers: {
      "content-type": "application/json",
    },
  };

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  return options;
}

export async function getArticles(params: GetArticlesParams = {}) {
  const query = buildQuery(params);
  const path = query ? `/api/articles?${query}` : "/api/articles";
  return cachedQuery(
    `GET:${path}`,
    () => requestJson<ApiListResponse<ArticleCardDTO>>(path),
    { ttlMs: LIST_CACHE_TTL_MS, swr: true },
  );
}

export async function searchArticles(params: SearchArticlesParams) {
  const query = buildQuery({
    q: params.q,
    tags: params.tags,
    authors: params.authors,
    magazine: params.magazine,
    sort: params.sort ?? "latest",
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 20,
  });
  const path = `/api/articles?${query}`;
  return cachedQuery(
    `GET:${path}`,
    () => requestJson<ApiListResponse<ArticleCardDTO>>(path),
    { ttlMs: 20_000, swr: true },
  );
}

export async function getArticle(slug: string) {
  const path = `/api/articles/${encodeURIComponent(slug)}`;
  const hasAuthToken = Boolean(await getToken());
  const fetcher = () =>
    requestJson<ApiDataResponse<ArticleDetailDTO>>(path);

  const response = hasAuthToken
    ? await fetcher()
    : await cachedQuery(`GET:${path}`, fetcher, {
        ttlMs: DETAIL_CACHE_TTL_MS,
        swr: true,
      });
  return response.data;
}

export async function getRelatedArticles(slug: string, limit = 6) {
  const query = buildQuery({ limit });
  const path = `/api/articles/${encodeURIComponent(slug)}/related?${query}`;
  const response = await requestJson<ApiItemsResponse<ArticleCardDTO>>(path);
  return response.items;
}

export async function prefetchArticleDetail(slug: string) {
  const path = `/api/articles/${encodeURIComponent(slug)}`;
  await cachedQuery(
    `GET:${path}`,
    () => requestJson<ApiDataResponse<ArticleDetailDTO>>(path).then((response) => response.data),
    { ttlMs: DETAIL_CACHE_TTL_MS, swr: true },
  );
}

export async function getPreviewArticle(slug: string, token: string) {
  const query = buildQuery({ token });
  const response = await requestJson<ApiDataResponse<ArticleDetailDTO>>(
    `/api/preview/articles/${encodeURIComponent(slug)}?${query}`,
  );
  return response.data;
}

export async function getMagazines() {
  const path = "/api/magazines";
  return cachedQuery(
    `GET:${path}`,
    () => requestJson<ApiItemsResponse<MagazineDTO>>(path),
    { ttlMs: LIST_CACHE_TTL_MS, swr: true },
  );
}

export async function getMagazine(slug: string) {
  const path = `/api/magazines/${encodeURIComponent(slug)}`;
  const response = await cachedQuery(
    `GET:${path}`,
    () => requestJson<ApiDataResponse<MagazineDTO>>(path),
    { ttlMs: DETAIL_CACHE_TTL_MS, swr: true },
  );
  return response.data;
}

export async function getMagazineCuration(slug: string) {
  const path = `/api/magazines/${encodeURIComponent(slug)}/curation`;
  const response = await cachedQuery(
    `GET:${path}`,
    () => requestJson<ApiDataResponse<MagazineCurationDTO>>(path),
    { ttlMs: DETAIL_CACHE_TTL_MS, swr: true },
  );
  return response.data;
}

export async function signup(payload: { email: string; password: string; website?: string }) {
  const response = await requestJson<ApiDataResponse<AuthResponseDTO>>(
    "/api/auth/signup",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function login(payload: { email: string; password: string }) {
  const response = await requestJson<ApiDataResponse<AuthResponseDTO>>(
    "/api/auth/login",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function loginWithAppleOAuth(payload: OAuthLoginRequestDTO) {
  const response = await requestJson<ApiDataResponse<AuthResponseDTO>>(
    "/api/auth/oauth/apple",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function loginWithGoogleOAuth(payload: OAuthLoginRequestDTO) {
  const response = await requestJson<ApiDataResponse<AuthResponseDTO>>(
    "/api/auth/oauth/google",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function linkAppleOAuth(payload: { idToken: string; email?: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/oauth/link/apple",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function linkGoogleOAuth(payload: { idToken: string; email?: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/oauth/link/google",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function logout() {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/logout",
    jsonOptions("POST"),
  );
  return response.data;
}

export async function refreshAuthSession(payload: { refreshToken: string }) {
  const response = await requestJson<ApiDataResponse<AuthResponseDTO>>(
    "/api/auth/refresh",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function listAuthSessions() {
  const response = await requestJson<ApiItemsResponse<AuthSessionItemDTO>>(
    "/api/auth/sessions",
  );
  return response.items;
}

export async function revokeAuthSession(sessionId: string) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/sessions/revoke",
    jsonOptions("POST", { sessionId }),
  );
  return response.data;
}

export async function revokeAllAuthSessions(payload?: { keepCurrent?: boolean }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/sessions/revoke-all",
    jsonOptions("POST", payload ?? {}),
  );
  return response.data;
}

export async function getMe() {
  const response = await requestJson<ApiDataResponse<{ user: SessionUserDTO }>>(
    "/api/auth/me",
  );
  return response.data.user ?? null;
}

export async function sendEmailVerification() {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/email/send-verification",
    jsonOptions("POST"),
  );
  return response.data;
}

export async function verifyEmail(payload: { token: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/email/verify",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function requestMagicLink(payload: { email: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/request-magic-link",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function requestPasswordReset(payload: { email: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/password/forgot",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function resetPassword(payload: { token: string; newPassword: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/password/reset",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/auth/password/change",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function verifyMagicLink(payload: { token: string }) {
  const response = await requestJson<ApiDataResponse<VerifyMagicLinkResponseDTO>>(
    "/api/auth/verify-magic-link",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function deleteMe() {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/me",
    jsonOptions("DELETE"),
  );
  return response.data;
}

export async function startAccountDelete() {
  try {
    const response = await requestJson<ApiDataResponse<{ ok: true }>>(
      "/api/account",
      jsonOptions("DELETE"),
    );
    return response.data;
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      const legacyResponse = await requestJson<ApiDataResponse<{ ok: true }>>(
        "/api/account/delete",
        jsonOptions("POST"),
      );
      return legacyResponse.data;
    }
    throw error;
  }
}

export async function getMyAccountDeletionState() {
  const response = await requestJson<ApiDataResponse<MyAccountDeletionStateDTO>>(
    "/api/me/account-deletion",
  );
  return response.data;
}

export async function requestMyAccountDeletion(payload: RequestMyAccountDeletionInput) {
  const response = await requestJson<ApiDataResponse<MyAccountDeletionStateDTO>>(
    "/api/me/account-deletion/request",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function getHealth() {
  const response = await requestJson<ApiDataResponse<HealthResponseDTO>>(
    "/api/health",
  );
  return response.data;
}

export async function getMyEntitlements(options: { sync?: boolean } = {}) {
  const query = buildQuery({ legacy: "1", sync: options.sync ? "1" : undefined });
  const path = query ? `/api/me/entitlements?${query}` : "/api/me/entitlements";
  const response = await requestJson<ApiItemsResponse<EntitlementItemDTO>>(path);
  return response.items;
}

export async function getMyEntitlementsState() {
  const response = await requestJson<ApiDataResponse<EntitlementsStateDTO>>(
    "/api/me/entitlements",
  );
  return response.data;
}

export async function refreshMyEntitlementsState() {
  const response = await requestJson<ApiDataResponse<EntitlementsStateDTO>>(
    "/api/me/entitlements/refresh",
    jsonOptions("POST"),
  );
  return response.data;
}

export async function getMySubscriptionStatus() {
  const response = await requestJson<ApiDataResponse<MySubscriptionDTO>>(
    "/api/me/subscription",
  );
  return response.data;
}

export async function getPublicAppConfig() {
  const response = await requestJson<ApiDataResponse<PublicAppConfigDTO>>(
    "/api/public/app-config",
  );
  return response.data;
}

export async function getPublicExperiments() {
  const response = await requestJson<ApiDataResponse<PublicExperimentsDTO>>(
    "/api/public/experiments",
  );
  return response.data;
}

export async function getRecommendations(limit = 10) {
  const query = buildQuery({ limit });
  const path = `/api/recommendations?${query}`;
  const response = await requestJson<ApiItemsResponse<ArticleCardDTO>>(path);
  return response.items;
}

export async function getContinueReading(limit = 10) {
  const query = buildQuery({ limit });
  const path = `/api/reading/continue?${query}`;
  const response = await requestJson<ApiItemsResponse<ContinueReadingItemDTO>>(path);
  return response.items;
}

export async function clearReadingHistory() {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/reading/clear",
    jsonOptions("POST"),
  );
  return response.data;
}

export async function trackReadingTelemetry(payload: ReadingTelemetryInput) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/telemetry/reading",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function getPersonalizationPreference() {
  const response = await requestJson<ApiDataResponse<PersonalizationPreferenceDTO>>(
    "/api/preferences/personalization",
  );
  return response.data;
}

export async function updatePersonalizationPreference(payload: { optOut: boolean }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/preferences/personalization",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function trackAnalyticsEvent(payload: AnalyticsTrackEventInput) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/telemetry/event",
    jsonOptions("POST", {
      name: payload.name,
      properties: payload.properties,
      context: payload.context,
    }),
  );
  return response.data;
}

export async function getMyPreferences() {
  const response = await requestJson<ApiDataResponse<MyPreferencesDTO>>(
    "/api/me/preferences",
  );
  return response.data;
}

export async function updateMyPreferences(payload: { analyticsOptOut: boolean }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/me/preferences",
    jsonOptions("PUT", payload),
  );
  return response.data;
}

export async function registerPushDevice(payload: PushRegisterInput) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/push/register",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function unregisterPushDevice(payload: PushUnregisterInput) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/push/unregister",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function verifyIapPurchase(payload: IapVerifyInput) {
  const response = await requestJson<ApiDataResponse<IapVerifyResponseDTO>>(
    "/api/iap/verify",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function requestAccountDeletion(
  payload: AccountDeletionRequestInput,
) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/public/account-deletion-request",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function createSupportTicket(payload: CreateSupportTicketInput) {
  const response = await requestJson<ApiDataResponse<{ ok: true; ticketId: string }>>(
    "/api/support/tickets",
    jsonOptions("POST", payload),
  );
  return response.data;
}

export async function confirmAccountDeletion(payload: { token: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/public/account-deletion-confirm",
    jsonOptions("POST", payload),
  );
  return response.data;
}

function buildAdminHeaders(adminToken: string, includeJsonContentType = false) {
  const headers: Record<string, string> = {
    authorization: `Bearer ${adminToken}`,
  };
  if (includeJsonContentType) {
    headers["content-type"] = "application/json";
  }
  return headers;
}

export async function adminExchangeSession(input: { adminApiKey: string }) {
  const response = await requestJson<
    ApiDataResponse<{ token: string; expiresIn: number; role: "admin" | "editor" }>
  >("/api/admin/auth/exchange", {
    method: "POST",
    headers: buildAdminHeaders(input.adminApiKey),
  });
  return response.data;
}

export async function adminLogoutSession(input: { adminSessionToken: string }) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>("/api/admin/auth/logout", {
    method: "POST",
    headers: buildAdminHeaders(input.adminSessionToken),
  });
  return response.data;
}

export async function adminSearchUsers(input: {
  adminApiKey: string;
  q: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    q: input.q,
    page: input.page,
    pageSize: input.pageSize,
  });
  const path = query ? `/api/admin/users/search?${query}` : "/api/admin/users/search";
  return requestJson<ApiListResponse<AdminUserSearchItemDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminGetUserDetail(input: { adminApiKey: string; userId: string }) {
  const response = await requestJson<ApiDataResponse<AdminUserDetailDTO>>(
    `/api/admin/users/${encodeURIComponent(input.userId)}`,
    {
      headers: buildAdminHeaders(input.adminApiKey),
    },
  );
  return response.data;
}

export async function adminGrantEntitlement(input: {
  adminApiKey: string;
  email: string;
  entitlementId: string;
  expiresAt?: string;
}) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/admin/entitlements/grant",
    {
      method: "POST",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify({
        email: input.email,
        entitlementId: input.entitlementId,
        expiresAt: input.expiresAt,
      }),
    },
  );
  return response.data;
}

export async function adminRevokeEntitlement(input: {
  adminApiKey: string;
  email: string;
  entitlementId: string;
}) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    "/api/admin/entitlements/revoke",
    {
      method: "POST",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify({
        email: input.email,
        entitlementId: input.entitlementId,
      }),
    },
  );
  return response.data;
}

export async function adminMergeUsers(input: {
  adminApiKey: string;
  sourceUserId: string;
  targetUserId: string;
  dryRun?: boolean;
}) {
  const response = await requestJson<ApiDataResponse<AdminMergeResponseDTO>>(
    "/api/admin/users/merge",
    {
      method: "POST",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify({
        sourceUserId: input.sourceUserId,
        targetUserId: input.targetUserId,
        dryRun: input.dryRun ?? false,
      }),
    },
  );
  return response.data;
}

export async function adminGetSubscriptionOverview(input: { adminApiKey: string }) {
  const response = await requestJson<ApiDataResponse<AdminSubscriptionOverviewDTO>>(
    "/api/admin/subscriptions/overview",
    {
      headers: buildAdminHeaders(input.adminApiKey),
    },
  );
  return response.data;
}

export async function adminGetAnalyticsOverview(input: { adminApiKey: string }) {
  const response = await requestJson<ApiDataResponse<AdminAnalyticsOverviewDTO>>(
    "/api/admin/analytics/overview",
    {
      headers: buildAdminHeaders(input.adminApiKey),
    },
  );
  return response.data;
}

export async function adminListAnalyticsEvents(input: {
  adminApiKey: string;
  name?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    name: input.name,
    from: input.from,
    to: input.to,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  const path = `/api/admin/analytics/events?${query}`;
  return requestJson<ApiListResponse<AdminAnalyticsEventListItemDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminGetAnalyticsSummary(input: {
  adminApiKey: string;
  from?: string;
  to?: string;
}) {
  const query = buildQuery({
    from: input.from,
    to: input.to,
  });
  const path = query ? `/api/admin/analytics/summary?${query}` : "/api/admin/analytics/summary";
  const response = await requestJson<ApiDataResponse<AdminAnalyticsSummaryDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
  return response.data;
}

export async function adminListExperiments(input: {
  adminApiKey: string;
  env?: ExperimentEnv;
  status?: ExperimentStatus;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    env: input.env,
    status: input.status,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  const path = `/api/admin/experiments?${query}`;
  return requestJson<ApiListResponse<AdminExperimentDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminCreateExperiment(input: {
  adminApiKey: string;
  payload: {
    env: ExperimentEnv;
    key: string;
    status: ExperimentStatus;
    description?: string;
    variants: ExperimentVariantDTO[];
  };
}) {
  const response = await requestJson<ApiDataResponse<AdminExperimentDTO>>(
    "/api/admin/experiments",
    {
      method: "POST",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify(input.payload),
    },
  );
  return response.data;
}

export async function adminUpdateExperiment(input: {
  adminApiKey: string;
  id: string;
  payload: Partial<{
    status: ExperimentStatus;
    description: string | null;
    variants: ExperimentVariantDTO[];
  }>;
}) {
  const response = await requestJson<ApiDataResponse<AdminExperimentDTO>>(
    `/api/admin/experiments/${encodeURIComponent(input.id)}`,
    {
      method: "PUT",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify(input.payload),
    },
  );
  return response.data;
}

export async function adminGetOpsConfig(input: { adminApiKey: string }) {
  const response = await requestJson<
    ApiDataResponse<{ switches: AdminOpsConfigSwitchesDTO }>
  >("/api/admin/ops/config", {
    headers: buildAdminHeaders(input.adminApiKey),
  });
  return response.data.switches;
}

export async function adminUpdateOpsConfig(input: {
  adminApiKey: string;
  payload: Partial<{
    KILL_PUSH_SEND: boolean;
    KILL_PURCHASE: boolean;
    KILL_SIGNUP: boolean;
    KILL_ANALYTICS: boolean;
    KILL_PERSONALIZATION: boolean;
    MAINTENANCE_MODE: boolean;
    MAINTENANCE_MESSAGE: string;
  }>;
}) {
  const response = await requestJson<
    ApiDataResponse<{ ok: true; switches: AdminOpsConfigSwitchesDTO }>
  >("/api/admin/ops/config", {
    method: "PUT",
    headers: buildAdminHeaders(input.adminApiKey, true),
    body: JSON.stringify(input.payload),
  });
  return response.data;
}

export async function adminGetOpsSummary(input: { adminApiKey: string }) {
  const response = await requestJson<ApiDataResponse<AdminOpsSummaryDTO>>(
    "/api/admin/ops/summary",
    {
      headers: buildAdminHeaders(input.adminApiKey),
    },
  );
  return response.data;
}

export async function adminListAccountDeletionRequests(input: {
  adminApiKey: string;
  status?: "REQUESTED" | "PROCESSING" | "DONE" | "REJECTED";
  limit?: number;
}) {
  const query = buildQuery({
    status: input.status,
    limit: input.limit,
  });
  const path = query
    ? `/api/admin/account-deletion-requests?${query}`
    : "/api/admin/account-deletion-requests";
  const response = await requestJson<ApiItemsResponse<AdminAccountDeletionRequestDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
  return response.items;
}

export async function adminListSupportTickets(input: {
  adminApiKey: string;
  status?: SupportTicketStatus;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    status: input.status,
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
  });
  const path = `/api/admin/support/tickets?${query}`;
  return requestJson<ApiListResponse<AdminSupportTicketListItemDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminGetSupportTicketDetail(input: {
  adminApiKey: string;
  id: string;
}) {
  const response = await requestJson<ApiDataResponse<AdminSupportTicketDetailDTO>>(
    `/api/admin/support/tickets/${encodeURIComponent(input.id)}`,
    {
      headers: buildAdminHeaders(input.adminApiKey),
    },
  );
  return response.data;
}

export async function adminUpdateSupportTicket(input: {
  adminApiKey: string;
  id: string;
  status?: SupportTicketStatus;
  adminNote?: string;
}) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    `/api/admin/support/tickets/${encodeURIComponent(input.id)}`,
    {
      method: "PUT",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify({
        status: input.status,
        adminNote: input.adminNote,
      }),
    },
  );
  return response.data;
}

export async function adminListPushCampaigns(input: {
  adminApiKey: string;
  status?: "scheduled" | "sending" | "sent" | "failed";
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    status: input.status,
    page: input.page,
    pageSize: input.pageSize,
  });
  const path = query ? `/api/admin/push/campaigns?${query}` : "/api/admin/push/campaigns";
  return requestJson<ApiListResponse<AdminPushCampaignDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminListCronRuns(input: {
  adminApiKey: string;
  jobName?: AdminCronRunDTO["jobName"];
  status?: AdminCronRunDTO["status"];
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    jobName: input.jobName,
    status: input.status,
    page: input.page,
    pageSize: input.pageSize,
  });
  const path = query ? `/api/admin/cron/runs?${query}` : "/api/admin/cron/runs";
  return requestJson<ApiListResponse<AdminCronRunDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminListSubscriptionJobs(input: {
  adminApiKey: string;
  status?: "pending" | "processing" | "done" | "error";
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    status: input.status,
    q: input.q,
    page: input.page,
    pageSize: input.pageSize,
  });
  const path = query ? `/api/admin/subscriptions/jobs?${query}` : "/api/admin/subscriptions/jobs";
  return requestJson<ApiListResponse<AdminSubscriptionJobDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminRequeueSubscriptionJob(input: {
  adminApiKey: string;
  jobId?: string;
  appUserId?: string;
}) {
  const response = await requestJson<
    ApiDataResponse<{
      ok: true;
      jobId: string;
      appUserId: string;
      status: string;
      nextRunAt: string;
    }>
  >("/api/admin/subscriptions/jobs/requeue", {
    method: "POST",
    headers: buildAdminHeaders(input.adminApiKey, true),
    body: JSON.stringify({
      jobId: input.jobId,
      appUserId: input.appUserId,
    }),
  });
  return response.data;
}

export async function adminListSubscriptionWebhooks(input: {
  adminApiKey: string;
  q?: string;
  since?: string;
  page?: number;
  pageSize?: number;
}) {
  const query = buildQuery({
    q: input.q,
    since: input.since,
    page: input.page,
    pageSize: input.pageSize,
  });
  const path = query
    ? `/api/admin/subscriptions/webhooks?${query}`
    : "/api/admin/subscriptions/webhooks";
  return requestJson<ApiListResponse<AdminSubscriptionWebhookDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminGetSubscriptionWebhookDetail(input: {
  adminApiKey: string;
  id: string;
  includePayload?: boolean;
}) {
  const query = buildQuery({
    includePayload: input.includePayload ? "1" : undefined,
  });
  const path = query
    ? `/api/admin/subscriptions/webhooks/${encodeURIComponent(input.id)}?${query}`
    : `/api/admin/subscriptions/webhooks/${encodeURIComponent(input.id)}`;
  const response = await requestJson<ApiDataResponse<AdminSubscriptionWebhookDetailDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
  return response.data;
}

export async function adminEnqueueRevenueCatSync(input: {
  adminApiKey: string;
  userId?: string;
  email?: string;
  appUserId?: string;
}) {
  const response = await requestJson<
    ApiDataResponse<{
      ok: true;
      appUserId: string;
      userId: string | null;
      status: string;
      nextRunAt: string;
    }>
  >("/api/admin/revenuecat/enqueue-sync", {
    method: "POST",
    headers: buildAdminHeaders(input.adminApiKey, true),
    body: JSON.stringify({
      userId: input.userId,
      email: input.email,
      appUserId: input.appUserId,
    }),
  });
  return response.data;
}

export async function adminSyncRevenueCatNow(input: {
  adminApiKey: string;
  userId?: string;
  email?: string;
  appUserId?: string;
}) {
  const response = await requestJson<
    ApiDataResponse<{
      ok: true;
      appUserId: string;
      userId: string | null;
      entitlementId: string;
      isPro: boolean;
      expiresAt: string | null;
      source: string;
      userMapped: boolean;
    }>
  >("/api/admin/revenuecat/sync-now", {
    method: "POST",
    headers: buildAdminHeaders(input.adminApiKey, true),
    body: JSON.stringify({
      userId: input.userId,
      email: input.email,
      appUserId: input.appUserId,
    }),
  });
  return response.data;
}

export async function adminListMagazines(input: {
  adminApiKey: string;
  page?: number;
  pageSize?: number;
  q?: string;
  status?: "draft" | "published" | "archived";
}) {
  const query = buildQuery({
    page: input.page ?? 1,
    pageSize: input.pageSize ?? 20,
    q: input.q,
    status: input.status,
  });
  const path = `/api/admin/magazines?${query}`;
  return requestJson<ApiListResponse<AdminMagazineListItemDTO>>(path, {
    headers: buildAdminHeaders(input.adminApiKey),
  });
}

export async function adminGetMagazineCuration(input: {
  adminApiKey: string;
  slugOrId: string;
}) {
  const response = await requestJson<ApiDataResponse<AdminMagazineCurationDTO>>(
    `/api/admin/magazines/${encodeURIComponent(input.slugOrId)}/curation`,
    {
      headers: buildAdminHeaders(input.adminApiKey),
    },
  );
  return response.data;
}

export async function adminUpdateMagazineCuration(input: {
  adminApiKey: string;
  slugOrId: string;
  sections: AdminMagazineCurationSectionDTO[];
}) {
  const response = await requestJson<ApiDataResponse<{ ok: true }>>(
    `/api/admin/magazines/${encodeURIComponent(input.slugOrId)}/curation`,
    {
      method: "PUT",
      headers: buildAdminHeaders(input.adminApiKey, true),
      body: JSON.stringify({
        sections: input.sections,
      }),
    },
  );
  return response.data;
}
