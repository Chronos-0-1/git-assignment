export interface PageInfo {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ListResponse<T> {
  items: T[];
  pageInfo: PageInfo;
}

export interface DataResponse<T> {
  data: T;
}

export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface AdminUserItem {
  id: string;
  email: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EntitlementItem {
  key: string;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
  startedAt: string;
  expiresAt?: string | null;
}

export interface AdminIapTransactionItem {
  id: string;
  userId: string | null;
  platform: "APPLE" | "GOOGLE";
  storeProductId: string;
  status: string;
  purchaseDate: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  referenceHash: string | null;
}

export interface AdminWebhookEventItem {
  id: string;
  provider: string;
  eventId: string;
  status: "RECEIVED" | "PROCESSING" | "PROCESSED" | "FAILED";
  receivedAt: string;
  processedAt: string | null;
  error: string | null;
  payloadSummary: Record<string, unknown> | null;
}

export interface AuditLogItem {
  id: string;
  action:
  | "AUTH_LOGIN"
  | "AUTH_LOGOUT"
  | "ACCOUNT_DELETE"
  | "IAP_VERIFY_ATTEMPT"
  | "IAP_VERIFY_SUCCESS"
  | "IAP_VERIFY_FAILURE"
  | "ENTITLEMENT_UPDATE"
  | "WEBHOOK_RECEIVED"
  | "WEBHOOK_PROCESSED"
  | "WEBHOOK_FAILED"
  | "ADMIN_ACTION"
  | "SECURITY_RATE_LIMIT_BLOCK";
  actorUserId: string | null;
  actorRole: string | null;
  targetType: string | null;
  targetId: string | null;
  message: string | null;
  ip: string | null;
  requestId: string | null;
  createdAt: string;
}

export type CronJobName =
  | "cleanup_rate_limits"
  | "cleanup_audit_logs"
  | "cleanup_webhook_events"
  | "reconcile_entitlements_batch"
  | "publish_scheduled_articles";

export type CronRunStatus = "RUNNING" | "SUCCESS" | "FAILED" | "SKIPPED";

export interface CronRunItem {
  id: string;
  jobName: CronJobName;
  windowKey: string;
  status: CronRunStatus;
  startedAt: string;
  finishedAt: string | null;
  requestId: string | null;
  stats: unknown;
  error: string | null;
}

export interface ReconcileResult {
  state: "performed" | "attempted" | "skipped";
  reason: string;
  externalCalls: number;
  lastSyncedAt: string | null;
}

export interface ReconcileResponse {
  ok: true;
  result: ReconcileResult;
}

export interface CronRunTriggerResponse {
  ok: true;
  jobName: CronJobName;
  status: "performed" | "deduped" | "skipped";
  stats: Record<string, unknown> | null;
  windowKey: string;
  effectiveWindowKey: string;
  runId: string | null;
  forced?: boolean;
}

export type AdminArticleStatus = "draft" | "scheduled" | "published" | "archived";

export interface AdminArticleListItem {
  id: string;
  slug: string;
  title: string;
  dek: string | null;
  status: AdminArticleStatus;
  publishedAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminArticleDetail extends AdminArticleListItem {
  coverAssetId: string | null;
  cover?: {
    id?: string;
    url: string;
    alt: string;
    caption?: string;
    credit?: string;
    width?: number;
    height?: number;
  } | null;
  blocks: Array<
    | { type: "paragraph"; text: string }
    | { type: "heading"; level: number; text: string }
    | { type: "figure"; figure: { url: string; alt: string; caption?: string; credit?: string } }
    | { type: "pullQuote"; quote: string; attribution?: string }
    | { type: "note"; text: string; tone?: "info" | "warning" | "success" }
    | { type: "threeEmbed"; provider: string; embedId: string; url?: string; title?: string }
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
    }
  >;
  tags: Array<{ slug: string; name: string }>;
  authors: Array<{ slug: string; name: string; bio?: string; role?: string; order: number }>;
}

export interface AdminAssetItem {
  id: string;
  url: string;
  alt: string;
  caption?: string;
  credit?: string;
  width?: number;
  height?: number;
  mimeType?: string;
  sizeBytes?: number;
  createdAt: string;
  deletedAt?: string;
}

export interface AdminArticleRevisionItem {
  id: string;
  revision: number;
  reason: string | null;
  actorRole: string | null;
  actorUserId: string | null;
  createdAt: string;
}

export interface AdminArticleRevisionDetail extends AdminArticleRevisionItem {
  snapshot: unknown;
}

export interface AdminArticlePreviewTokenResult {
  token: string;
  expiresAt: string;
  previewUrl: string;
  slug: string;
}

export interface AdminContentLintIssue {
  severity: "WARN" | "ERROR";
  code: string;
  message: string;
  order?: number;
}

export interface AdminContentLintResult {
  slug: string;
  issues: AdminContentLintIssue[];
}

export interface AdminRebuildDerivedResult {
  ok: true;
  slug: string;
  updated: boolean;
  figuresCount: number;
  blocksHash: string;
}

export type AdminMagazineStatus = "draft" | "published" | "archived";

export interface AdminMagazineSection {
  key: string;
  title: string;
  description?: string;
  articleSlugs: string[];
  layout?: "list" | "grid" | "carousel";
}

export interface AdminMagazineListItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  templateKey: string;
  themeKey: string;
  status: AdminMagazineStatus;
  featured: boolean;
  coverAssetId: string | null;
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
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMagazineDetail extends AdminMagazineListItem {
  sections: AdminMagazineSection[];
  featuredArticleSlugs: string[];
  cover: {
    id: string;
    url: string;
    alt: string;
    caption?: string;
    credit?: string;
  } | null;
}

export type AdminView =
  | "dashboard"
  | "articles"
  | "magazines"
  | "assets"
  | "users"
  | "transactions"
  | "webhooks"
  | "audit"
  | "cron"
  | "settings";
