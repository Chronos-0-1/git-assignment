import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdminApiError,
  ADMIN_API_BASE_URL,
  createAdminArticle,
  getAdminArticle,
  getAdminMagazineCuration,
  listAdminArticles,
  listAdminMagazines,
  publishAdminArticle,
  updateAdminArticle,
  updateAdminMagazineCuration,
  uploadAdminAsset,
} from "../adminApiClient";
import type { AdminArticleDetail, AdminArticleListItem, AdminMagazineListItem } from "../types";
import { resolveRenderableAssetUrl } from "../../lib/assetUrl";
import { resolveScenePanSegment, type ScenePanDirectionMode } from "../../lib/scenePan";
import { toErrorText } from "../utils";

type MediaType = "image" | "video" | "none";
type SceneTransitionMode = "auto" | "smart" | "zoom" | "slide" | "crossfade";
type SceneTriggerMode = "scroll" | "touch";
type SceneSmartLinkMode = "auto" | "manual";

interface MediaData {
  type: MediaType;
  url: string;
  fileName: string;
  file: File | null;
  assetId: string | null;
}

interface ContentData {
  titleNumber: string;
  titleText: string;
  bodyText: string;
}

interface ScenePanInput {
  triggerMode: SceneTriggerMode;
  touchSwipeDistance: number;
  smartLinkMode: SceneSmartLinkMode;
  smartGroupId: string;
  panXStart: number;
  panXEnd: number;
  panDirection: ScenePanDirectionMode;
  panDurationMs: number;
}

interface SceneDraft {
  id: string;
  media: MediaData;
  content: ContentData;
  dimLevel: number;
  transition: SceneTransitionMode;
  pan: ScenePanInput;
}

interface DimLevel {
  label: string;
  opacity: number;
}

const DIM_LEVELS: DimLevel[] = [
  { label: "0%", opacity: 0.35 },
  { label: "13%", opacity: 0.45 },
  { label: "40%", opacity: 0.58 },
  { label: "55%", opacity: 0.7 },
  { label: "100%", opacity: 0.9 },
];

const INITIAL_CONTENT: ContentData = {
  titleNumber: "01",
  titleText: "오늘의 이야기",
  bodyText:
    "여기에 본문 텍스트를 입력하세요.\n\n배경에 이미지나 영상을 업로드하고, 딤드 레벨을 조절하여 최적의 가독성을 찾아보세요.",
};

const ARTICLE_SLUG_PATTERN = /^[a-z0-9-]{1,120}$/;
const ADMIN_ARTICLE_EDIT_TARGET_KEY = "arte_admin_article_edit_target";
const SCENE_PAN_X_MIN = 0;
const SCENE_PAN_X_MAX = 500;
const SCENE_PAN_DURATION_MIN = 400;
const SCENE_PAN_DURATION_MAX = 12000;
const SCENE_TOUCH_SWIPE_MIN = 40;
const SCENE_TOUCH_SWIPE_MAX = 260;
const FRAMES_SECTION_KEY = "frames";
type AnimationUxPreset =
  | "split-forward"
  | "split-reverse"
  | "alternate-story"
  | "touch-story"
  | "smart-manual";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function isFramesSectionKey(key: string | null | undefined) {
  const normalized = (key ?? "").trim().toLowerCase();
  return normalized === FRAMES_SECTION_KEY || normalized.startsWith(`${FRAMES_SECTION_KEY}-g-`);
}

function normalizePanX(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return clamp(value, SCENE_PAN_X_MIN, SCENE_PAN_X_MAX);
}

function normalizePanDuration(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.round(clamp(value, SCENE_PAN_DURATION_MIN, SCENE_PAN_DURATION_MAX));
}

function normalizeTouchSwipeDistance(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.round(clamp(value, SCENE_TOUCH_SWIPE_MIN, SCENE_TOUCH_SWIPE_MAX));
}

function normalizeSmartGroupId(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

function normalizeMediaPath(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed, typeof window !== "undefined" ? window.location.origin : "http://localhost");
    return parsed.pathname || "";
  } catch {
    return trimmed.split("?")[0]?.split("#")[0] ?? trimmed;
  }
}

function resolveMediaFileName(pathOrUrl: string) {
  const normalized = normalizeMediaPath(pathOrUrl);
  if (!normalized) return "";
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

function normalizeMediaFileName(value: string | null | undefined) {
  return (value ?? "").trim().toLowerCase();
}

function resolveDraftMediaGroupKey(scene: SceneDraft) {
  if (scene.media.assetId?.trim()) {
    return `asset:${scene.media.assetId.trim()}`;
  }

  if (scene.media.url.startsWith("blob:")) {
    const fileName = normalizeMediaFileName(scene.media.fileName);
    if (fileName) {
      return `file:${fileName}`;
    }
  }

  const mediaPath = normalizeMediaPath(scene.media.url);
  if (mediaPath) {
    return `path:${mediaPath}`;
  }

  const fileName = normalizeMediaFileName(scene.media.fileName);
  if (fileName) {
    return `file:${fileName}`;
  }

  return "";
}

function fallbackTransitionForPair(index: number): Exclude<SceneTransitionMode, "auto"> {
  if (index % 3 === 0) return "zoom";
  if (index % 3 === 1) return "slide";
  return "crossfade";
}

function areDraftScenesSmartLinked(previousScene: SceneDraft, nextScene: SceneDraft) {
  if (previousScene.media.type !== "image" || nextScene.media.type !== "image") return false;

  const previousMode = previousScene.pan.smartLinkMode;
  const nextMode = nextScene.pan.smartLinkMode;
  const previousGroupId = normalizeSmartGroupId(previousScene.pan.smartGroupId);
  const nextGroupId = normalizeSmartGroupId(nextScene.pan.smartGroupId);

  const usesManual = previousMode === "manual" || nextMode === "manual";
  if (usesManual) {
    return Boolean(previousGroupId) && previousGroupId === nextGroupId;
  }

  if (previousGroupId && previousGroupId === nextGroupId) return true;
  if (previousScene.media.assetId && nextScene.media.assetId && previousScene.media.assetId === nextScene.media.assetId) {
    return true;
  }

  const previousPath = normalizeMediaPath(previousScene.media.url);
  const nextPath = normalizeMediaPath(nextScene.media.url);
  if (previousPath && previousPath === nextPath) return true;

  const previousFile = resolveMediaFileName(previousScene.media.url);
  const nextFile = resolveMediaFileName(nextScene.media.url);
  if (previousFile.length > 0 && previousFile === nextFile) return true;

  const previousDraftFile = normalizeMediaFileName(previousScene.media.fileName);
  const nextDraftFile = normalizeMediaFileName(nextScene.media.fileName);
  return previousDraftFile.length > 0 && previousDraftFile === nextDraftFile;
}

function resolveDraftPairTransition(
  previousScene: SceneDraft,
  nextScene: SceneDraft,
  pairIndex: number,
) {
  const smartLinked = areDraftScenesSmartLinked(previousScene, nextScene);
  const requested = nextScene.transition;
  if (requested === "auto") {
    return smartLinked ? "smart" : fallbackTransitionForPair(pairIndex);
  }
  if (requested === "smart") {
    return smartLinked ? "smart" : "crossfade";
  }
  return requested;
}

interface DraftPanScope {
  sceneIndex: number;
  sceneCount: number;
  groupOrder: number;
}

function resolveDraftPanScopes(scenes: SceneDraft[]): DraftPanScope[] {
  if (scenes.length === 0) return [];

  const scopes = new Array<DraftPanScope>(scenes.length);
  let runStart = 0;
  let groupOrder = 1;

  const applyRun = (start: number, end: number) => {
    const sceneCount = Math.max(1, end - start + 1);
    for (let index = start; index <= end; index += 1) {
      scopes[index] = {
        sceneIndex: index - start,
        sceneCount,
        groupOrder,
      };
    }
    groupOrder += 1;
  };

  for (let index = 1; index < scenes.length; index += 1) {
    if (!areDraftScenesSmartLinked(scenes[index - 1], scenes[index])) {
      applyRun(runStart, index - 1);
      runStart = index;
    }
  }
  applyRun(runStart, scenes.length - 1);

  return scopes;
}

function normalizeIndexLabel(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "01";
  return trimmed.slice(0, 8);
}

function normalizeArticleSlug(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!ARTICLE_SLUG_PATTERN.test(normalized)) return null;
  return normalized;
}

function sanitizeArticleSlugList(values: string[]) {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const normalized = normalizeArticleSlug(value);
    if (!normalized) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toCompactSlug(value: string, fallback = "scene") {
  const normalized = slugify(value);
  if (normalized) return normalized.slice(0, 40);
  return fallback;
}

function hashStringToBase36(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function buildFallbackSceneAssetId(
  mediaUrl: string,
  fallbackSeed: string,
) {
  const rawFileName = mediaUrl.split("/").pop()?.split("?")[0]?.split("#")[0] ?? "";
  const fileSlug = toCompactSlug(rawFileName, "media");
  const seedSlug = toCompactSlug(fallbackSeed, "scene");
  const hash = hashStringToBase36(`${mediaUrl}|${fallbackSeed}`);
  const id = `legacy-${fileSlug}-${seedSlug}-${hash}`;
  return id.slice(0, 64);
}

function resolveSceneAssetId(
  assetId: string | null | undefined,
  mediaUrl: string,
  fallbackSeed: string,
) {
  const normalized = assetId?.trim();
  if (normalized) return normalized.slice(0, 64);
  return buildFallbackSceneAssetId(mediaUrl, fallbackSeed);
}

function isLikelyVideoUrl(input?: string | null) {
  if (!input) return false;
  return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(input);
}

function createSceneId() {
  const generated = globalThis.crypto?.randomUUID?.();
  if (generated) return generated;
  return `scene_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isAlreadyPublishedError(error: unknown) {
  if (!(error instanceof AdminApiError)) return false;
  if (error.status !== 400) return false;
  if (error.code !== "BAD_REQUEST") return false;
  return /already published/i.test(error.message);
}

function resolveSceneScrim(dimLevel: number): "weak" | "medium" | "strong" {
  if (dimLevel <= 1) return "weak";
  if (dimLevel <= 2) return "medium";
  return "strong";
}

function toCaptionLines(value: string) {
  const lines = value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4);
  return lines.length > 0 ? lines : ["본문 텍스트를 입력하세요."];
}

function parseArticleTargetFromHash() {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  const [path, search = ""] = raw.split("?");
  let candidate: string | null = null;

  if (path === "articles" && search) {
    const params = new URLSearchParams(search);
    candidate = params.get("article") ?? params.get("slug") ?? params.get("id");
  }
  if (!candidate) {
    try {
      candidate = window.sessionStorage.getItem(ADMIN_ARTICLE_EDIT_TARGET_KEY);
    } catch {
      candidate = null;
    }
  }
  if (!candidate) return null;
  const trimmed = candidate.trim();
  return trimmed ? trimmed : null;
}

function buildDefaultScene(order: number): SceneDraft {
  return {
    id: createSceneId(),
    media: {
      type: "none",
      url: "",
      fileName: "",
      file: null,
      assetId: null,
    },
    content: {
      ...INITIAL_CONTENT,
      titleNumber: String(Math.max(1, order)).padStart(2, "0"),
    },
    dimLevel: 2,
    transition: "auto",
    pan: {
      triggerMode: "scroll",
      touchSwipeDistance: 120,
      smartLinkMode: "auto",
      smartGroupId: "",
      panXStart: 0,
      panXEnd: 500,
      panDirection: "auto",
      panDurationMs: 3200,
    },
  };
}

function parseHeadingTitle(headingText?: string) {
  const raw = (headingText ?? "").trim();
  if (!raw) {
    return { titleNumber: "01", titleText: "오늘의 이야기" };
  }
  const match = raw.match(/^(\d{1,3})\s+(.+)$/);
  if (!match) {
    return { titleNumber: "01", titleText: raw };
  }
  return {
    titleNumber: normalizeIndexLabel(match[1]),
    titleText: match[2].trim() || "오늘의 이야기",
  };
}

function firstImg(detail: AdminArticleDetail): string | null {
  for (const block of detail.blocks) {
    if (block.type === "stickyScene" && block.mediaUrl) {
      const resolved = resolveRenderableAssetUrl(block.mediaUrl, ADMIN_API_BASE_URL).trim();
      if (resolved) return resolved;
    }
    if (block.type === "figure" && block.figure?.url) {
      const resolved = resolveRenderableAssetUrl(block.figure.url, ADMIN_API_BASE_URL).trim();
      if (resolved) return resolved;
    }
  }
  return null;
}

function getEditorPrefillFromArticle(detail: AdminArticleDetail): SceneDraft[] {
  const stickyScenes = detail.blocks.filter(
    (block): block is Extract<AdminArticleDetail["blocks"][number], { type: "stickyScene" }> =>
      block.type === "stickyScene",
  );
  if (stickyScenes.length > 0) {
    return stickyScenes.map((scene, index) => {
      const sceneUrl = resolveRenderableAssetUrl(scene.mediaUrl ?? "", ADMIN_API_BASE_URL) || "";
      const mediaType: MediaType =
        scene.mediaType === "video"
          ? "video"
          : scene.mediaType === "image"
            ? "image"
            : isLikelyVideoUrl(sceneUrl)
              ? "video"
              : "image";
      return {
        id: scene.id || createSceneId(),
        media: sceneUrl
          ? {
              type: mediaType,
              url: sceneUrl,
              fileName: sceneUrl.split("/").pop()?.split("?")[0] ?? "",
              file: null,
              assetId: scene.assetId ?? null,
            }
          : {
              type: "none",
              url: "",
              fileName: "",
              file: null,
              assetId: scene.assetId ?? null,
            },
        content: {
          titleNumber: normalizeIndexLabel(scene.indexLabel || `${index + 1}`.padStart(2, "0")),
          titleText: scene.title?.trim() || detail.title || "오늘의 이야기",
          bodyText: scene.captionLines.length > 0
            ? scene.captionLines.join("\n")
            : detail.dek?.trim() || "본문 텍스트를 입력하세요.",
        },
        dimLevel: scene.options?.scrim === "weak" ? 0 : scene.options?.scrim === "strong" ? 4 : 2,
        transition: (scene.options?.transition ?? "auto") as SceneTransitionMode,
        pan: {
          triggerMode: scene.options?.triggerMode ?? "scroll",
          touchSwipeDistance: normalizeTouchSwipeDistance(scene.options?.touchSwipeDistance, 120),
          smartLinkMode: scene.options?.smartLinkMode ?? "auto",
          smartGroupId: scene.options?.smartGroupId?.trim() ?? "",
          panXStart: normalizePanX(scene.options?.panXStart, 0),
          panXEnd: normalizePanX(scene.options?.panXEnd, 500),
          panDirection: scene.options?.panDirection ?? "auto",
          panDurationMs: normalizePanDuration(scene.options?.panDurationMs, 3200),
        },
      };
    });
  }

  const headingText = detail.blocks.find((block) => block.type === "heading")?.text ?? detail.title;
  const heading = parseHeadingTitle(headingText);
  const paragraphs = detail.blocks
    .filter((block): block is Extract<AdminArticleDetail["blocks"][number], { type: "paragraph" }> => block.type === "paragraph")
    .map((block) => block.text.trim())
    .filter(Boolean);
  const fallbackMediaUrl = firstImg(detail);

  return [
    {
      ...buildDefaultScene(1),
      media: fallbackMediaUrl
        ? {
            type: isLikelyVideoUrl(fallbackMediaUrl) ? "video" : "image",
            url: fallbackMediaUrl,
            fileName: fallbackMediaUrl.split("/").pop()?.split("?")[0] ?? "",
            file: null,
            assetId: resolveSceneAssetId(
              null,
              fallbackMediaUrl,
              `prefill-${detail.slug}-1`,
            ),
          }
        : {
            type: "none",
            url: "",
            fileName: "",
            file: null,
            assetId: null,
          },
      content: {
        titleNumber: heading.titleNumber,
        titleText: heading.titleText,
        bodyText: paragraphs.length > 0 ? paragraphs.join("\n\n") : detail.dek?.trim() || INITIAL_CONTENT.bodyText,
      },
    },
  ];
}

function buildArticleBlocks(scenes: SceneDraft[]): AdminArticleDetail["blocks"] {
  const stickyBlocks: Array<Extract<AdminArticleDetail["blocks"][number], { type: "stickyScene" }>> = [];
  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    const normalizedMediaUrl = scene.media.url
      ? resolveRenderableAssetUrl(scene.media.url, ADMIN_API_BASE_URL)
      : "";
    if (scene.media.type === "none" || !normalizedMediaUrl) {
      continue;
    }
    const sceneAssetId = resolveSceneAssetId(
      scene.media.assetId,
      normalizedMediaUrl,
      scene.id || `scene-${index + 1}`,
    );
    stickyBlocks.push({
      type: "stickyScene",
      id: scene.id || createSceneId(),
      indexLabel: normalizeIndexLabel(scene.content.titleNumber || `${index + 1}`.padStart(2, "0")),
      title: scene.content.titleText.trim() || "오늘의 이야기",
      captionLines: toCaptionLines(scene.content.bodyText),
      assetId: sceneAssetId,
      mediaType: scene.media.type,
      mediaUrl: normalizedMediaUrl,
      mediaAlt: scene.content.titleText.trim() || "scene",
      options: {
        scrim: resolveSceneScrim(scene.dimLevel),
        align: "left",
        tone: "film",
        transition: scene.transition,
        triggerMode: scene.pan.triggerMode,
        touchSwipeDistance: normalizeTouchSwipeDistance(scene.pan.touchSwipeDistance, 120),
        smartLinkMode: scene.pan.smartLinkMode,
        smartGroupId: normalizeSmartGroupId(scene.pan.smartGroupId) || undefined,
        panXStart: normalizePanX(scene.pan.panXStart, 0),
        panXEnd: normalizePanX(scene.pan.panXEnd, 500),
        panDirection: scene.pan.panDirection,
        panDurationMs: normalizePanDuration(scene.pan.panDurationMs, 3200),
      },
    });
  }
  if (stickyBlocks.length > 0) {
    return stickyBlocks;
  }

  const fallback = scenes[0] ?? buildDefaultScene(1);
  const normalizedMediaUrl = fallback.media.url
    ? resolveRenderableAssetUrl(fallback.media.url, ADMIN_API_BASE_URL)
    : "";
  const blocks: AdminArticleDetail["blocks"] = [];
  if (fallback.media.type !== "none" && normalizedMediaUrl) {
    blocks.push({
      type: "figure",
      figure: {
        url: normalizedMediaUrl,
        alt: fallback.content.titleText || "cover",
        caption: `${fallback.content.titleNumber} ${fallback.content.titleText}`.trim(),
      },
    });
  }
  blocks.push({
    type: "heading",
    level: 2,
    text: `${fallback.content.titleNumber} ${fallback.content.titleText}`.trim() || "제목",
  });
  const paragraphs = fallback.content.bodyText
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) {
    blocks.push({ type: "paragraph", text: "본문 텍스트를 입력하세요." });
  } else {
    for (const paragraph of paragraphs) {
      blocks.push({ type: "paragraph", text: paragraph });
    }
  }
  return blocks;
}

function HamburgerIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <line x1="4" y1="5" x2="20" y2="5" stroke="#F5F1E8" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="4" y1="12" x2="20" y2="12" stroke="#F5F1E8" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="4" y1="19" x2="20" y2="19" stroke="#F5F1E8" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="18" cy="5" r="3" stroke="#F5F1E8" strokeWidth="1.33" fill="none" />
      <circle cx="6" cy="12" r="3" stroke="#F5F1E8" strokeWidth="1.33" fill="none" />
      <circle cx="18" cy="19" r="3" stroke="#F5F1E8" strokeWidth="1.33" fill="none" />
      <line x1="8.59" y1="10.51" x2="15.41" y2="6.51" stroke="#F5F1E8" strokeWidth="1.33" />
      <line x1="8.59" y1="13.49" x2="15.41" y2="17.49" stroke="#F5F1E8" strokeWidth="1.33" />
    </svg>
  );
}

function BookmarkIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M5 3 H19 V21 L12 16 L5 21 Z" stroke="#F5F1E8" strokeWidth="1.33" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function MobilePreview({
  media,
  content,
  dimLevel,
}: {
  media: MediaData;
  content: ContentData;
  dimLevel: number;
}) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const dimInfo = DIM_LEVELS[dimLevel];
  const bottomOpacity = dimInfo?.opacity ?? 0.6;
  const middleOpacity = Math.max(0, bottomOpacity - 0.28);
  const dimGradient = `linear-gradient(to bottom, rgba(5, 5, 5, 0) 0%, rgba(5, 5, 5, 0) 56%, rgba(5, 5, 5, ${middleOpacity}) 74%, rgba(5, 5, 5, ${bottomOpacity}) 100%)`;
  const previewMediaUrl = media.url
    ? resolveRenderableAssetUrl(media.url, ADMIN_API_BASE_URL)
    : "";

  useEffect(() => {
    setMediaFailed(false);
  }, [media.type, media.url, previewMediaUrl]);

  return (
    <div className="admin-magazine-preview-shell">
      <div
        className="admin-magazine-preview-device"
        style={{
          width: 420,
          height: 912,
        }}
      >
        {media.type === "image" && previewMediaUrl && !mediaFailed ? (
          <img
            src={previewMediaUrl}
            alt="background"
            className="admin-magazine-bg-media"
            onError={() => setMediaFailed(true)}
          />
        ) : null}
        {media.type === "video" && previewMediaUrl && !mediaFailed ? (
          <video
            src={previewMediaUrl}
            autoPlay
            loop
            muted
            playsInline
            className="admin-magazine-bg-media"
            onError={() => setMediaFailed(true)}
          />
        ) : null}
        {media.type === "none" || mediaFailed ? <div className="admin-magazine-bg-fallback" /> : null}

        <div className="admin-magazine-dim-layer" style={{ background: dimGradient }} />
        <div className="admin-magazine-frame-badge">Draft</div>

        <div className="admin-magazine-header">
          <div className="admin-magazine-header-icon" style={{ left: 24, top: 20 }}>
            <HamburgerIcon />
          </div>
          <div className="admin-magazine-logo">Art&#233;</div>
          <div className="admin-magazine-header-icon" style={{ right: 68, top: 20 }}>
            <ShareIcon />
          </div>
          <div className="admin-magazine-header-icon" style={{ right: 24, top: 20 }}>
            <BookmarkIcon />
          </div>
        </div>

        <div className="admin-magazine-content-frame">
          <div className="admin-magazine-title-row">
            <span className="admin-magazine-title-number">{content.titleNumber || "01"}</span>
            <span className="admin-magazine-title-text">{content.titleText || "Title"}</span>
          </div>
          <div className="admin-magazine-divider" />
          <p className="admin-magazine-body-text">{content.bodyText || "본문 텍스트를 입력하세요..."}</p>
        </div>
      </div>
    </div>
  );
}

function MotionPreview({
  scenes,
  pairIndex,
  progress,
  isPlaying,
  onTogglePlaying,
  onPairIndexChange,
  onProgressChange,
}: {
  scenes: SceneDraft[];
  pairIndex: number;
  progress: number;
  isPlaying: boolean;
  onTogglePlaying: () => void;
  onPairIndexChange: (index: number) => void;
  onProgressChange: (next: number) => void;
}) {
  if (scenes.length < 2) {
    return (
      <div
        style={{
          border: "1px solid #1f2b3d",
          borderRadius: 14,
          background: "#0b1220",
          color: "#9ca3af",
          padding: 12,
          fontSize: 12,
        }}
      >
        씬을 2개 이상 만들면 전환을 실시간으로 미리볼 수 있습니다.
      </div>
    );
  }

  const safePairIndex = clamp(pairIndex, 0, scenes.length - 2);
  const fromScene = scenes[safePairIndex] ?? scenes[0];
  const toScene = scenes[safePairIndex + 1] ?? scenes[safePairIndex];
  const panScopes = resolveDraftPanScopes(scenes);
  const fromScope = panScopes[safePairIndex] ?? { sceneIndex: 0, sceneCount: 1, groupOrder: 1 };
  const toScope = panScopes[safePairIndex + 1] ?? { sceneIndex: 0, sceneCount: 1, groupOrder: fromScope.groupOrder };
  const t = clamp(progress / 100, 0, 1);
  const resolvedTransition = resolveDraftPairTransition(fromScene, toScene, safePairIndex);
  const smartLinked = areDraftScenesSmartLinked(fromScene, toScene);
  const fromGroupKey = resolveDraftMediaGroupKey(fromScene);
  const toGroupKey = resolveDraftMediaGroupKey(toScene);
  const sameMediaGroup = Boolean(fromGroupKey) && fromGroupKey === toGroupKey;

  const fromUrl = fromScene.media.url
    ? resolveRenderableAssetUrl(fromScene.media.url, ADMIN_API_BASE_URL)
    : "";
  const toUrl = toScene.media.url
    ? resolveRenderableAssetUrl(toScene.media.url, ADMIN_API_BASE_URL)
    : "";
  const fromIsVideo = fromScene.media.type === "video" || isLikelyVideoUrl(fromUrl);
  const toIsVideo = toScene.media.type === "video" || isLikelyVideoUrl(toUrl);

  const fromSegment = resolveScenePanSegment({
    options: {
      panXStart: fromScene.pan.panXStart,
      panXEnd: fromScene.pan.panXEnd,
      panDirection: fromScene.pan.panDirection,
      panDurationMs: fromScene.pan.panDurationMs,
    },
    sceneIndex: fromScope.sceneIndex,
    sceneCount: fromScope.sceneCount,
    isWideImage: true,
  });
  const toSegment = resolveScenePanSegment({
    options: {
      panXStart: toScene.pan.panXStart,
      panXEnd: toScene.pan.panXEnd,
      panDirection: toScene.pan.panDirection,
      panDurationMs: toScene.pan.panDurationMs,
    },
    sceneIndex: toScope.sceneIndex,
    sceneCount: toScope.sceneCount,
    isWideImage: true,
  });

  const mapSceneXToPercent = (x: number, min: number, max: number) => {
    const span = max - min;
    if (span <= 0.0001) return 50;
    return clamp(((x - min) / span) * 100, 0, 100);
  };
  const interpolate = (from: number, to: number, ratio: number) => from + (to - from) * ratio;
  const fromPanRaw = interpolate(fromSegment.fromX, fromSegment.toX, t);
  const toPanRaw = interpolate(toSegment.fromX, toSegment.toX, t);
  const fromPanPercent = mapSceneXToPercent(fromPanRaw, fromSegment.axisMin, fromSegment.axisMax);
  const toPanPercent = mapSceneXToPercent(toPanRaw, toSegment.axisMin, toSegment.axisMax);
  const smartPanRaw = interpolate(fromPanRaw, toPanRaw, t);
  const smartAxisMin = Math.min(fromSegment.axisMin, toSegment.axisMin);
  const smartAxisMax = Math.max(fromSegment.axisMax, toSegment.axisMax);
  const smartPanPercent = mapSceneXToPercent(smartPanRaw, smartAxisMin, smartAxisMax);

  let fromOpacity = 1 - t;
  let toOpacity = t;
  let fromTransform = "translate3d(0,0,0) scale(1)";
  let toTransform = "translate3d(0,0,0) scale(1)";

  if (resolvedTransition === "slide") {
    fromTransform = `translate3d(${(-6 * t).toFixed(2)}%,0,0) scale(1.02)`;
    toTransform = `translate3d(${((1 - t) * 6).toFixed(2)}%,0,0) scale(1.02)`;
  } else if (resolvedTransition === "zoom") {
    fromTransform = `translate3d(0,0,0) scale(${(1 + 0.06 * t).toFixed(3)})`;
    toTransform = `translate3d(0,0,0) scale(${(1.08 - 0.08 * t).toFixed(3)})`;
  } else if (resolvedTransition === "smart" && smartLinked && sameMediaGroup) {
    fromOpacity = 0;
    toOpacity = 1;
    toTransform = `translate3d(${(-3 + 3 * t).toFixed(2)}%,0,0) scale(${(1.02 + 0.08 * t).toFixed(3)})`;
  }
  const toLayerObjectPosition =
    resolvedTransition === "smart" && smartLinked && sameMediaGroup
      ? `${smartPanPercent.toFixed(2)}% 50%`
      : `${toPanPercent.toFixed(2)}% 50%`;

  return (
    <div
      style={{
        border: "1px solid #1f2b3d",
        borderRadius: 14,
        background: "#0b1220",
        padding: 12,
        display: "grid",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <strong style={{ color: "#e2e8f0", fontSize: 12 }}>실시간 전환 미리보기</strong>
        <button type="button" className="admin-btn admin-btn-sm" onClick={onTogglePlaying}>
          {isPlaying ? "정지" : "재생"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
        <select
          value={safePairIndex}
          onChange={(event) => onPairIndexChange(clamp(Number(event.target.value), 0, scenes.length - 2))}
          style={{ borderRadius: 8, padding: "8px 10px", border: "1px solid #334155", background: "#0f172a", color: "#e2e8f0", fontSize: 12 }}
        >
          {scenes.slice(0, -1).map((scene, index) => {
            const next = scenes[index + 1];
            return (
              <option key={`${scene.id}:${next?.id ?? index}`} value={index}>
                {(scene.content.titleNumber || String(index + 1).padStart(2, "0"))}
                {" → "}
                {(next?.content.titleNumber || String(index + 2).padStart(2, "0"))}
              </option>
            );
          })}
        </select>
        <span style={{ color: "#a5b4fc", fontSize: 11, fontWeight: 700 }}>
          {resolvedTransition}{smartLinked ? ` · G${String(toScope.groupOrder).padStart(2, "0")}` : ""}
        </span>
      </div>

      <div style={{ position: "relative", width: "100%", borderRadius: 12, overflow: "hidden", background: "#020617", border: "1px solid #334155", aspectRatio: "420 / 912" }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: fromOpacity,
            transform: fromTransform,
            transition: "none",
            zIndex: 1,
          }}
        >
          {fromUrl ? (
            fromIsVideo ? (
              <video src={fromUrl} muted loop autoPlay playsInline style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${fromPanPercent.toFixed(2)}% 50%` }} />
            ) : (
              <img src={fromUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${fromPanPercent.toFixed(2)}% 50%` }} />
            )
          ) : (
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #374151, #0f172a)" }} />
          )}
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: toOpacity,
            transform: toTransform,
            transition: "none",
            zIndex: 2,
          }}
        >
          {toUrl ? (
            toIsVideo ? (
              <video src={toUrl} muted loop autoPlay playsInline style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: toLayerObjectPosition }} />
            ) : (
              <img src={toUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: toLayerObjectPosition }} />
            )
          ) : (
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #1e293b, #020617)" }} />
          )}
        </div>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(5, 5, 5, 0) 0%, rgba(5, 5, 5, 0) 56%, rgba(5, 5, 5, 0.4) 74%, rgba(5, 5, 5, 0.9) 100%)", zIndex: 3 }} />
        <div style={{ position: "absolute", left: 14, right: 14, bottom: 18, zIndex: 4, color: "#f5f1e8", display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}>
            <span>{fromScene.content.titleNumber || "01"} {fromScene.content.titleText}</span>
            <span style={{ opacity: 0.75 }}>{toScene.content.titleNumber || "02"} {toScene.content.titleText}</span>
          </div>
          <div style={{ height: 3, borderRadius: 999, background: "rgba(148, 163, 184, 0.35)", overflow: "hidden" }}>
            <div style={{ width: `${(t * 100).toFixed(0)}%`, height: "100%", background: "#c4b5fd" }} />
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(clamp(progress, 0, 100))}
          onChange={(event) => onProgressChange(clamp(Number(event.target.value), 0, 100))}
        />
        <div style={{ display: "flex", justifyContent: "space-between", color: "#94a3b8", fontSize: 10 }}>
          <span>x {fromSegment.fromX.toFixed(0)}→{fromSegment.toX.toFixed(0)}</span>
          <span>{Math.round(clamp(progress, 0, 100))}%</span>
          <span>x {toSegment.fromX.toFixed(0)}→{toSegment.toX.toFixed(0)}</span>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            color: "#8da2c3",
            fontSize: 10,
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span>트리거 {toScene.pan.triggerMode === "touch" ? `touch(${toScene.pan.touchSwipeDistance}px)` : "scroll"}</span>
          <span>Smart {smartLinked ? "연동됨" : "연동안됨"}</span>
          <span>{toSegment.durationMs}ms · {toSegment.resolvedDirection}</span>
        </div>
      </div>
    </div>
  );
}

export function ArticleFramesScreen() {
  type ArticleCatalogStatusFilter = "all" | "draft" | "scheduled" | "published" | "archived";
  const [sceneDrafts, setSceneDrafts] = useState<SceneDraft[]>([buildDefaultScene(1)]);
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [previewPairIndex, setPreviewPairIndex] = useState(0);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [catalogArticles, setCatalogArticles] = useState<AdminArticleListItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<ArticleCatalogStatusFilter>("all");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogLoadingSlug, setCatalogLoadingSlug] = useState<string | null>(null);
  const [catalogReloadTick, setCatalogReloadTick] = useState(0);
  const [magazines, setMagazines] = useState<AdminMagazineListItem[]>([]);
  const [targetMagazineId, setTargetMagazineId] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [uxGuideMessage, setUxGuideMessage] = useState<string | null>(null);
  const [manualGroupIdInput, setManualGroupIdInput] = useState("");
  const [manualGroupSelection, setManualGroupSelection] = useState<Record<string, boolean>>({});
  const [editTarget, setEditTarget] = useState<string | null>(() => parseArticleTargetFromHash());
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [editingArticleSlug, setEditingArticleSlug] = useState<string | null>(null);

  const sceneDraftsRef = useRef(sceneDrafts);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const revokeBlobUrl = (url: string) => {
    if (!url.startsWith("blob:")) return;
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    sceneDraftsRef.current = sceneDrafts;
  }, [sceneDrafts]);

  useEffect(() => {
    return () => {
      for (const scene of sceneDraftsRef.current) {
        revokeBlobUrl(scene.media.url);
      }
    };
  }, []);

  const setSceneDraftsSafe = (updater: SceneDraft[] | ((prev: SceneDraft[]) => SceneDraft[])) => {
    setSceneDrafts((prev) => {
      const nextRaw = typeof updater === "function"
        ? (updater as (prevState: SceneDraft[]) => SceneDraft[])(prev)
        : updater;
      const next = nextRaw.length > 0 ? nextRaw : [buildDefaultScene(1)];
      const nextUrls = new Set(next.map((scene) => scene.media.url).filter(Boolean));
      for (const prevScene of prev) {
        const previousUrl = prevScene.media.url;
        if (previousUrl && previousUrl.startsWith("blob:") && !nextUrls.has(previousUrl)) {
          revokeBlobUrl(previousUrl);
        }
      }
      return next;
    });
  };

  useEffect(() => {
    setSelectedSceneIndex((prev) => Math.min(prev, Math.max(0, sceneDrafts.length - 1)));
  }, [sceneDrafts.length]);

  useEffect(() => {
    setManualGroupSelection((prev) => {
      const liveIds = new Set(sceneDrafts.map((scene) => scene.id));
      const nextEntries = Object.entries(prev).filter(([sceneId, checked]) => liveIds.has(sceneId) && checked);
      if (nextEntries.length === Object.keys(prev).length) {
        return prev;
      }
      return Object.fromEntries(nextEntries);
    });
  }, [sceneDrafts]);

  useEffect(() => {
    setPreviewPairIndex((prev) => clamp(prev, 0, Math.max(0, sceneDrafts.length - 2)));
    setPreviewProgress(0);
  }, [sceneDrafts.length]);

  useEffect(() => {
    if (!previewPlaying || sceneDrafts.length < 2) return;
    const maxPair = Math.max(1, sceneDrafts.length - 1);
    const timer = window.setInterval(() => {
      setPreviewProgress((prev) => {
        const next = prev + 2.6;
        if (next >= 100) {
          setPreviewPairIndex((prevPair) => (prevPair + 1) % maxPair);
          return 0;
        }
        return next;
      });
    }, 42);
    return () => {
      window.clearInterval(timer);
    };
  }, [previewPlaying, sceneDrafts.length]);

  useEffect(() => {
    let cancelled = false;
    const loadCatalog = async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const response = await listAdminArticles({
          status: catalogStatusFilter === "all" ? undefined : catalogStatusFilter,
          page: 1,
          pageSize: 100,
        });
        if (cancelled) return;
        setCatalogArticles(response.items);
      } catch (error) {
        if (!cancelled) {
          setCatalogError(toErrorText(error));
        }
      } finally {
        if (!cancelled) {
          setCatalogLoading(false);
        }
      }
    };
    void loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [catalogReloadTick, catalogStatusFilter]);

  useEffect(() => {
    let cancelled = false;
    const loadMagazines = async () => {
      try {
        const response = await listAdminMagazines({
          page: 1,
          pageSize: 100,
        });
        if (cancelled) return;
        setMagazines(response.items);
        if (response.items.length > 0) {
          setTargetMagazineId((prev) => prev || response.items[0].id);
        }
      } catch (error) {
        if (!cancelled) {
          setActionError(toErrorText(error));
        }
      }
    };
    void loadMagazines();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => setEditTarget(parseArticleTargetFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!editTarget) return;
    let cancelled = false;
    const loadTargetArticle = async () => {
      setActionError(null);
      setActionStatus("아티클 데이터를 불러오는 중...");
      try {
        const detail = await getAdminArticle(editTarget);
        if (cancelled) return;
        const prefillScenes = getEditorPrefillFromArticle(detail);
        setSceneDraftsSafe(prefillScenes.length > 0 ? prefillScenes : [buildDefaultScene(1)]);
        setSelectedSceneIndex(0);
        setEditingArticleId(detail.id);
        setEditingArticleSlug(detail.slug);
        try {
          window.sessionStorage.removeItem(ADMIN_ARTICLE_EDIT_TARGET_KEY);
        } catch {
          // ignore storage failures
        }
        setActionStatus(`편집 모드 · ${detail.slug}`);
      } catch (error) {
        if (!cancelled) {
          setActionError(toErrorText(error));
        }
      }
    };
    void loadTargetArticle();
    return () => {
      cancelled = true;
    };
  }, [editTarget]);

  const activeScene = sceneDrafts[Math.min(selectedSceneIndex, Math.max(0, sceneDrafts.length - 1))]
    ?? buildDefaultScene(1);
  const filteredCatalogArticles = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return catalogArticles;
    return catalogArticles.filter((article) => {
      const title = article.title.toLowerCase();
      const slug = article.slug.toLowerCase();
      return title.includes(q) || slug.includes(q);
    });
  }, [catalogArticles, catalogQuery]);

  const updateActiveScene = (updater: (scene: SceneDraft) => SceneDraft) => {
    setSceneDraftsSafe((prev) => {
      const idx = Math.min(selectedSceneIndex, Math.max(0, prev.length - 1));
      const next = [...prev];
      next[idx] = updater(next[idx] ?? buildDefaultScene(idx + 1));
      return next;
    });
  };

  const gradientPreview = useMemo(() => {
    return "linear-gradient(to right, rgba(5, 5, 5, 0) 0%, rgba(5, 5, 5, 0) 56%, rgba(5, 5, 5, 0.4) 74%, rgba(5, 5, 5, 0.9) 100%)";
  }, []);

  const panScopes = useMemo(() => resolveDraftPanScopes(sceneDrafts), [sceneDrafts]);
  const activeScope = useMemo(
    () =>
      panScopes[Math.min(selectedSceneIndex, Math.max(0, panScopes.length - 1))]
      ?? { sceneIndex: 0, sceneCount: 1, groupOrder: 1 },
    [panScopes, selectedSceneIndex],
  );

  const scenePanSummary = useMemo(() => {
    const segment = resolveScenePanSegment({
      options: {
        panXStart: activeScene.pan.panXStart,
        panXEnd: activeScene.pan.panXEnd,
        panDirection: activeScene.pan.panDirection,
        panDurationMs: activeScene.pan.panDurationMs,
      },
      sceneIndex: activeScope.sceneIndex,
      sceneCount: activeScope.sceneCount,
      isWideImage: true,
    });
    const triggerSummary =
      activeScene.pan.triggerMode === "touch"
        ? `touch(${activeScene.pan.touchSwipeDistance}px)`
        : "scroll";
    const linkSummary =
      activeScene.pan.smartLinkMode === "manual"
        ? `manual:${normalizeSmartGroupId(activeScene.pan.smartGroupId) || "(그룹ID 필요)"}`
        : "auto";
    return `G${String(activeScope.groupOrder).padStart(2, "0")} · ${activeScope.sceneIndex + 1}/${activeScope.sceneCount} · 트리거:${triggerSummary} · 연동:${linkSummary} · x:${segment.fromX.toFixed(0)}→${segment.toX.toFixed(0)} · ${segment.durationMs}ms (${segment.resolvedDirection})`;
  }, [activeScene.pan, activeScope]);

  const scenePanRows = useMemo(() => {
    return sceneDrafts.map((scene, index) => {
      const scope = panScopes[index] ?? { sceneIndex: 0, sceneCount: 1, groupOrder: 1 };
      const segment = resolveScenePanSegment({
        options: {
          panXStart: scene.pan.panXStart,
          panXEnd: scene.pan.panXEnd,
          panDirection: scene.pan.panDirection,
          panDurationMs: scene.pan.panDurationMs,
        },
        sceneIndex: scope.sceneIndex,
        sceneCount: scope.sceneCount,
        isWideImage: true,
      });
      return {
        id: scene.id,
        index,
        groupOrder: scope.groupOrder,
        groupSceneIndex: scope.sceneIndex,
        groupSceneCount: scope.sceneCount,
        label: scene.content.titleNumber || String(index + 1).padStart(2, "0"),
        fromX: segment.fromX,
        toX: segment.toX,
        direction: segment.resolvedDirection,
        durationMs: segment.durationMs,
        triggerMode: scene.pan.triggerMode,
        smartMode: scene.pan.smartLinkMode,
        smartGroupId: normalizeSmartGroupId(scene.pan.smartGroupId),
      };
    });
  }, [panScopes, sceneDrafts]);

  const activeGroupRows = useMemo(
    () => scenePanRows.filter((row) => row.groupOrder === activeScope.groupOrder),
    [activeScope.groupOrder, scenePanRows],
  );
  const selectedManualSceneRows = useMemo(
    () => scenePanRows.filter((row) => Boolean(manualGroupSelection[row.id])),
    [manualGroupSelection, scenePanRows],
  );

  const sceneTransitionRows = useMemo(() => {
    const rows: Array<{
      key: string;
      fromLabel: string;
      toLabel: string;
      smartLinked: boolean;
      requested: SceneTransitionMode;
      resolved: Exclude<SceneTransitionMode, "auto">;
    }> = [];
    for (let index = 0; index < sceneDrafts.length - 1; index += 1) {
      const fromScene = sceneDrafts[index];
      const toScene = sceneDrafts[index + 1];
      const smartLinked = areDraftScenesSmartLinked(fromScene, toScene);
      const resolved = resolveDraftPairTransition(fromScene, toScene, index);
      rows.push({
        key: `${fromScene.id}->${toScene.id}`,
        fromLabel: fromScene.content.titleNumber || String(index + 1).padStart(2, "0"),
        toLabel: toScene.content.titleNumber || String(index + 2).padStart(2, "0"),
        smartLinked,
        requested: toScene.transition,
        resolved,
      });
    }
    return rows;
  }, [sceneDrafts]);

  const sceneGroupRows = useMemo(() => {
    const rows: Array<{
      key: string;
      groupOrder: number;
      count: number;
      labels: string;
      mediaHint: string;
      mode: "linked" | "single";
    }> = [];
    let cursor = 0;
    while (cursor < scenePanRows.length) {
      const head = scenePanRows[cursor];
      const groupOrder = head.groupOrder;
      const groupedRows: typeof scenePanRows = [];
      while (cursor < scenePanRows.length && scenePanRows[cursor].groupOrder === groupOrder) {
        groupedRows.push(scenePanRows[cursor]);
        cursor += 1;
      }

      const firstScene = sceneDrafts[groupedRows[0]?.index ?? 0];
      const mediaHint =
        normalizeMediaFileName(firstScene?.media.fileName)
        || resolveMediaFileName(firstScene?.media.url ?? "")
        || (firstScene ? resolveDraftMediaGroupKey(firstScene) : "")
        || "(미디어 미지정)";
      rows.push({
        key: `group-${groupOrder}`,
        groupOrder,
        count: groupedRows.length,
        labels: groupedRows.map((row) => row.label).join(" → "),
        mediaHint,
        mode: groupedRows.length >= 2 ? "linked" : "single",
      });
    }
    return rows;
  }, [sceneDrafts, scenePanRows]);

  const plannerScriptRows = useMemo(() => {
    return sceneTransitionRows.map((row, index) => {
      const fromPan = scenePanRows[index];
      const toPan = scenePanRows[index + 1];
      const toGroupLabel = toPan ? `G${String(toPan.groupOrder).padStart(2, "0")}` : "G01";
      const fromGroupLabel = fromPan ? `G${String(fromPan.groupOrder).padStart(2, "0")}` : "G01";
      const groupPhrase = toPan?.groupSceneCount && toPan.groupSceneCount > 1
        ? `${toGroupLabel} 내부 ${toPan.groupSceneIndex + 1}/${toPan.groupSceneCount} 구간`
        : `${toGroupLabel} 단일 씬`;
      const xPhrase = toPan
        ? `x ${toPan.fromX.toFixed(0)}→${toPan.toX.toFixed(0)} (${toPan.durationMs}ms)`
        : "x 규칙 없음";
      return {
        key: row.key,
        step: index + 1,
        summary: `스크롤 ${index + 1}회차: ${row.fromLabel}(${fromGroupLabel}) → ${row.toLabel}(${toGroupLabel})`,
        detail: `${groupPhrase} · 전환 ${row.resolved}${row.smartLinked ? " (Smart linked)" : ""} · ${xPhrase}`,
      };
    });
  }, [scenePanRows, sceneTransitionRows]);

  const plannerPromptText = useMemo(() => {
    const lines: string[] = [];
    const triggerText =
      activeScene.pan.triggerMode === "touch"
        ? `touch(${activeScene.pan.touchSwipeDistance}px)`
        : "scroll";
    const smartText =
      activeScene.pan.smartLinkMode === "manual"
        ? `manual:${normalizeSmartGroupId(activeScene.pan.smartGroupId) || "(그룹ID 없음)"}`
        : "auto";
    lines.push("[모바일 매거진 애니메이션 스펙]");
    lines.push(`트리거: ${triggerText}`);
    lines.push(`활성 그룹: G${String(activeScope.groupOrder).padStart(2, "0")} (${activeGroupRows.length}컷)`);
    lines.push(`현재 씬 기준: x ${activeScene.pan.panXStart}→${activeScene.pan.panXEnd} · ${activeScene.pan.panDurationMs}ms · ${activeScene.pan.panDirection}`);
    lines.push(`Smart 연동: ${smartText}`);
    lines.push("");
    lines.push("[같은 이미지 그룹 내부 이동]");
    if (activeGroupRows.length === 0) {
      lines.push("- (그룹 데이터 없음)");
    } else {
      for (const row of activeGroupRows) {
        lines.push(`- ${row.label} (${row.groupSceneIndex + 1}/${row.groupSceneCount}) : x ${row.fromX.toFixed(0)}→${row.toX.toFixed(0)} · ${row.durationMs}ms`);
      }
    }
    lines.push("");
    lines.push("[스크롤/터치 전환 단계]");
    if (plannerScriptRows.length === 0) {
      lines.push("- 씬 2개 이상 필요");
    } else {
      for (const row of plannerScriptRows) {
        lines.push(`${row.step}. ${row.summary} / ${row.detail}`);
      }
    }
    return lines.join("\n");
  }, [activeGroupRows, activeScene.pan, activeScope.groupOrder, plannerScriptRows]);

  const previewSequenceMax = useMemo(() => Math.max(100, Math.max(1, sceneDrafts.length - 1) * 100), [sceneDrafts.length]);
  const previewSequenceValue = useMemo(
    () => Math.round(clamp(previewPairIndex * 100 + previewProgress, 0, previewSequenceMax)),
    [previewPairIndex, previewProgress, previewSequenceMax],
  );
  const activePlannerRow = useMemo(
    () => plannerScriptRows[Math.min(previewPairIndex, Math.max(0, plannerScriptRows.length - 1))] ?? null,
    [plannerScriptRows, previewPairIndex],
  );

  const setPreviewFromSequence = (value: number) => {
    if (sceneDrafts.length < 2) {
      setPreviewPairIndex(0);
      setPreviewProgress(0);
      return;
    }
    const clamped = clamp(value, 0, previewSequenceMax);
    const rawPair = Math.floor(clamped / 100);
    const pair = clamp(rawPair, 0, sceneDrafts.length - 2);
    const progress = rawPair > pair ? 100 : clamped - pair * 100;
    setPreviewPairIndex(pair);
    setPreviewProgress(clamp(progress, 0, 100));
  };

  const applySameImageGrouping = () => {
    setSceneDraftsSafe((prev) => {
      const mediaGroupIds = new Map<string, string>();
      let seq = 1;
      return prev.map((scene, index) => {
        const mediaKey = resolveDraftMediaGroupKey(scene);
        if (!mediaKey) {
          return {
            ...scene,
            pan: {
              ...scene.pan,
              smartLinkMode: "auto",
              smartGroupId: "",
            },
          };
        }
        if (!mediaGroupIds.has(mediaKey)) {
          mediaGroupIds.set(mediaKey, `grp-${String(seq).padStart(2, "0")}`);
          seq += 1;
        }
        return {
          ...scene,
          transition: scene.transition === "auto" ? "smart" : scene.transition,
          pan: {
            ...scene.pan,
            triggerMode: "scroll",
            smartLinkMode: "manual",
            smartGroupId: mediaGroupIds.get(mediaKey) ?? "",
            panXStart: 0,
            panXEnd: 500,
            panDirection: "forward",
          },
        };
      });
    });
    setUxGuideMessage("같은 이미지를 자동 그룹화했습니다. 각 그룹 내부에서 x 구간이 분할 이동합니다.");
  };

  const createStoryboardDemo = () => {
    const seed =
      sceneDrafts.find((scene) => scene.media.type !== "none" && scene.media.url.trim().length > 0)
      ?? null;
    if (!seed) {
      setActionError("시연을 만들려면 먼저 씬에 이미지/영상 1개를 넣어주세요.");
      return;
    }

    const groupId = `demo-${Date.now().toString(36)}`;
    const baseTitle = (seed.content.titleText || "스토리").trim();
    const demoScenes: SceneDraft[] = [0, 1, 2].map((index) => ({
      ...seed,
      id: createSceneId(),
      content: {
        ...seed.content,
        titleNumber: String(index + 1).padStart(2, "0"),
        titleText: `${baseTitle} ${index + 1}`,
        bodyText: [
          "같은 이미지의 다른 구간을 보여주는 데모입니다.",
          `컷 ${index + 1}: 스크롤 시 x 구간이 자동 분할되어 이동합니다.`,
        ].join("\n"),
      },
      transition: "smart",
      pan: {
        ...seed.pan,
        triggerMode: "scroll",
        smartLinkMode: "manual",
        smartGroupId: groupId,
        panXStart: 0,
        panXEnd: 500,
        panDirection: "forward",
        panDurationMs: 3200,
      },
    }));

    setSceneDraftsSafe(demoScenes);
    setSelectedSceneIndex(0);
    setPreviewPairIndex(0);
    setPreviewProgress(0);
    setPreviewPlaying(true);
    setActionError(null);
    setUxGuideMessage("시연 예시를 만들었습니다. 01→02→03 순서로 같은 이미지 그룹 이동을 확인하세요.");
  };

  const applyActiveGroupTemplate = () => {
    const targetGroupOrder = activeScope.groupOrder;
    setSceneDraftsSafe((prev) => {
      if (prev.length === 0) return prev;
      const safeSceneIndex = clamp(selectedSceneIndex, 0, prev.length - 1);
      const baseScene = prev[safeSceneIndex] ?? prev[0];
      const nextScopes = resolveDraftPanScopes(prev);
      const groupId = normalizeSmartGroupId(baseScene.pan.smartGroupId) || `grp-${String(targetGroupOrder).padStart(2, "0")}`;
      return prev.map((scene, index) => {
        const scope = nextScopes[index];
        if (!scope || scope.groupOrder !== targetGroupOrder) {
          return scene;
        }
        return {
          ...scene,
          transition: baseScene.transition === "auto" ? "smart" : baseScene.transition,
          pan: {
            ...scene.pan,
            triggerMode: baseScene.pan.triggerMode,
            touchSwipeDistance: baseScene.pan.touchSwipeDistance,
            smartLinkMode: "manual",
            smartGroupId: groupId,
            panXStart: baseScene.pan.panXStart,
            panXEnd: baseScene.pan.panXEnd,
            panDirection: baseScene.pan.panDirection,
            panDurationMs: baseScene.pan.panDurationMs,
          },
        };
      });
    });
    setActionError(null);
    setUxGuideMessage(`현재 씬 설정을 G${String(targetGroupOrder).padStart(2, "0")} 전체에 적용했습니다.`);
  };

  const applySelectedScenesManualGroup = () => {
    const selectedIds = sceneDrafts
      .filter((scene) => Boolean(manualGroupSelection[scene.id]))
      .map((scene) => scene.id);
    if (selectedIds.length < 2) {
      setActionError("직접 그룹화를 하려면 씬을 2개 이상 선택하세요.");
      return;
    }
    const groupId = normalizeSmartGroupId(manualGroupIdInput) || `manual-${Date.now().toString(36).slice(-6)}`;
    const selectedSet = new Set(selectedIds);
    setSceneDraftsSafe((prev) =>
      prev.map((scene) => {
        if (!selectedSet.has(scene.id)) return scene;
        return {
          ...scene,
          transition: scene.transition === "auto" ? "smart" : scene.transition,
          pan: {
            ...scene.pan,
            smartLinkMode: "manual",
            smartGroupId: groupId,
          },
        };
      }),
    );
    setManualGroupIdInput(groupId);
    setActionError(null);
    setUxGuideMessage(`선택한 ${selectedIds.length}개 씬을 Smart 그룹(${groupId})으로 연결했습니다.`);
  };

  const clearSelectedScenesForManualGroup = () => {
    setManualGroupSelection({});
    setUxGuideMessage("직접 그룹 선택을 해제했습니다.");
  };

  const copyPlannerPrompt = async () => {
    if (!navigator?.clipboard?.writeText) {
      setActionError("클립보드를 지원하지 않는 환경입니다.");
      return;
    }
    try {
      await navigator.clipboard.writeText(plannerPromptText);
      setActionError(null);
      setUxGuideMessage("기획/개발 전달용 프롬프트를 클립보드에 복사했습니다.");
    } catch {
      setActionError("클립보드 복사에 실패했습니다.");
    }
  };

  const handleLoadArticleFromCatalog = async (slug: string) => {
    const normalizedSlug = slug.trim();
    if (!normalizedSlug) return;
    setCatalogLoadingSlug(normalizedSlug);
    setActionError(null);
    setActionStatus(`아티클(${normalizedSlug})을 불러오는 중...`);
    try {
      const detail = await getAdminArticle(normalizedSlug);
      const prefillScenes = getEditorPrefillFromArticle(detail);
      setSceneDraftsSafe(prefillScenes.length > 0 ? prefillScenes : [buildDefaultScene(1)]);
      setSelectedSceneIndex(0);
      setPreviewPairIndex(0);
      setPreviewProgress(0);
      setPreviewPlaying(false);
      setEditingArticleId(detail.id);
      setEditingArticleSlug(detail.slug);
      try {
        window.sessionStorage.removeItem(ADMIN_ARTICLE_EDIT_TARGET_KEY);
      } catch {
        // ignore storage failures
      }
      setActionStatus(`우측 편집기에 로드됨 · ${detail.slug}`);
    } catch (error) {
      setActionError(toErrorText(error));
    } finally {
      setCatalogLoadingSlug((prev) => (prev === normalizedSlug ? null : prev));
    }
  };

  const applyAnimationPreset = (preset: AnimationUxPreset) => {
    setSceneDraftsSafe((prev) => {
      const sceneCount = Math.max(1, prev.length);
      const mediaGroupIds = new Map<string, string>();
      let groupSeq = 1;
      return prev.map((scene, index) => {
        const mediaKey = resolveDraftMediaGroupKey(scene) || `scene-${index + 1}`;
        if (!mediaGroupIds.has(mediaKey)) {
          mediaGroupIds.set(mediaKey, `grp-${String(groupSeq).padStart(2, "0")}`);
          groupSeq += 1;
        }

        if (preset === "touch-story") {
          return {
            ...scene,
            transition: "auto",
            pan: {
              ...scene.pan,
              triggerMode: "touch",
              touchSwipeDistance: 120,
              panXStart: 0,
              panXEnd: 500,
              panDirection: sceneCount >= 3 ? "alternate" : "forward",
              panDurationMs: 3200,
            },
          };
        }

        if (preset === "smart-manual") {
          return {
            ...scene,
            transition: "smart",
            pan: {
              ...scene.pan,
              triggerMode: "scroll",
              smartLinkMode: "manual",
              smartGroupId: mediaGroupIds.get(mediaKey) ?? "",
            },
          };
        }

        if (preset === "split-reverse") {
          return {
            ...scene,
            transition: "auto",
            pan: {
              ...scene.pan,
              triggerMode: "scroll",
              smartLinkMode: "auto",
              smartGroupId: "",
              panXStart: 0,
              panXEnd: 500,
              panDirection: "reverse",
              panDurationMs: 3200,
            },
          };
        }

        if (preset === "alternate-story") {
          return {
            ...scene,
            transition: "auto",
            pan: {
              ...scene.pan,
              triggerMode: "scroll",
              smartLinkMode: "auto",
              smartGroupId: "",
              panXStart: 0,
              panXEnd: 500,
              panDirection: "alternate",
              panDurationMs: 3600,
            },
          };
        }

        return {
          ...scene,
          transition: "auto",
          pan: {
            ...scene.pan,
            triggerMode: "scroll",
            smartLinkMode: "auto",
            smartGroupId: "",
            panXStart: 0,
            panXEnd: 500,
            panDirection: "forward",
            panDurationMs: 3200,
          },
        };
      });
    });

    if (preset === "split-forward") {
      setUxGuideMessage("프리셋 적용: 스크롤 + 정방향 분할(0→500) + auto Smart");
      return;
    }
    if (preset === "split-reverse") {
      setUxGuideMessage("프리셋 적용: 스크롤 + 역방향 분할(500→0) + auto Smart");
      return;
    }
    if (preset === "alternate-story") {
      setUxGuideMessage("프리셋 적용: 3컷 이상에서 씬마다 왕복 방향으로 전개");
      return;
    }
    if (preset === "touch-story") {
      setUxGuideMessage("프리셋 적용: 터치/스와이프 기반 전환 + 민감도 120px");
      return;
    }
    setUxGuideMessage("프리셋 적용: manual Smart 그룹(같은 미디어끼리 그룹화)");
  };

  const selectScene = (index: number) => {
    const clamped = clamp(index, 0, Math.max(0, sceneDrafts.length - 1));
    setSelectedSceneIndex(clamped);
    if (sceneDrafts.length > 1) {
      setPreviewPairIndex(clamp(clamped, 0, Math.max(0, sceneDrafts.length - 2)));
      setPreviewProgress(0);
    }
  };

  const addScene = () => {
    const next = buildDefaultScene(sceneDrafts.length + 1);
    setSceneDraftsSafe((prev) => [...prev, next]);
    setSelectedSceneIndex(sceneDrafts.length);
  };

  const duplicateScene = () => {
    const duplicated: SceneDraft = {
      ...activeScene,
      id: createSceneId(),
      content: {
        ...activeScene.content,
        titleNumber: String(sceneDrafts.length + 1).padStart(2, "0"),
      },
    };
    setSceneDraftsSafe((prev) => {
      const idx = Math.min(selectedSceneIndex, Math.max(0, prev.length - 1));
      const next = [...prev];
      next.splice(idx + 1, 0, duplicated);
      return next;
    });
    setSelectedSceneIndex((prev) => prev + 1);
  };

  const removeScene = () => {
    if (sceneDrafts.length <= 1) {
      setActionError("씬은 최소 1개 필요합니다.");
      return;
    }
    setSceneDraftsSafe((prev) => {
      const idx = Math.min(selectedSceneIndex, Math.max(0, prev.length - 1));
      return prev.filter((_, sceneIndex) => sceneIndex !== idx);
    });
    setSelectedSceneIndex((prev) => Math.max(0, prev - 1));
  };

  const setMediaFromFile = (file?: File) => {
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) return;

    const nextUrl = URL.createObjectURL(file);
    updateActiveScene((scene) => ({
      ...scene,
      media: {
        type: isVideo ? "video" : "image",
        url: nextUrl,
        fileName: file.name,
        file,
        assetId: null,
      },
    }));
    setActionError(null);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMediaFromFile(event.target.files?.[0]);
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setMediaFromFile(event.dataTransfer.files?.[0]);
  };

  const handleRemoveMedia = () => {
    updateActiveScene((scene) => ({
      ...scene,
      media: {
        type: "none",
        url: "",
        fileName: "",
        file: null,
        assetId: null,
      },
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const ensureAssetsUploaded = async () => {
    const prepared = [...sceneDrafts];
    let changed = false;
    for (let index = 0; index < prepared.length; index += 1) {
      const scene = prepared[index];
      if (scene.media.type === "none" || !scene.media.file) continue;
      const uploaded = await uploadAdminAsset({
        file: scene.media.file,
        alt: scene.content.titleText.trim() || `Scene ${index + 1}`,
        caption: `${scene.content.titleNumber} ${scene.content.titleText}`.trim(),
      });
      prepared[index] = {
        ...scene,
        media: {
          ...scene.media,
          url: resolveRenderableAssetUrl(uploaded.url, ADMIN_API_BASE_URL),
          file: null,
          assetId: uploaded.id,
        },
      };
      changed = true;
    }
    if (changed) {
      setSceneDraftsSafe(prepared);
    }
    return changed ? prepared : sceneDrafts;
  };

  const registerArticleToMagazine = async (magazineId: string, articleSlug: string) => {
    const normalizedTargetSlug = normalizeArticleSlug(articleSlug);
    if (!normalizedTargetSlug) {
      throw new Error(`유효하지 않은 아티클 슬러그입니다: ${articleSlug}`);
    }

    const curation = await getAdminMagazineCuration(magazineId);
    const sourceSections = curation.sections ?? [];

    if (sourceSections.length === 0) {
      await updateAdminMagazineCuration(magazineId, {
        sections: [
          {
            key: FRAMES_SECTION_KEY,
            title: "Frames",
            articleSlugs: [normalizedTargetSlug],
            layout: "list",
          },
        ],
      });
      return;
    }

    const targetIndex = sourceSections.findIndex((section) => isFramesSectionKey(section.key));
    const effectiveTargetIndex = targetIndex >= 0 ? targetIndex : 0;

    const nextSections = sourceSections
      .map((section, index) => {
        const slugs = sanitizeArticleSlugList(section.articleSlugs ?? []);
        const slugsWithoutTarget = slugs.filter((slug) => slug !== normalizedTargetSlug);
        if (index !== effectiveTargetIndex) {
          return {
            key: section.key,
            title: section.title,
            description: section.description,
            articleSlugs: slugsWithoutTarget,
            layout: section.layout,
          };
        }
        if (slugs.includes(normalizedTargetSlug)) {
          return {
            key: section.key,
            title: section.title,
            description: section.description,
            articleSlugs: slugs,
            layout: section.layout,
          };
        }
        return {
          key: section.key,
          title: section.title,
          description: section.description,
          articleSlugs: [...slugs, normalizedTargetSlug],
          layout: section.layout,
        };
      })
      .filter((section) => section.articleSlugs.length > 0);

    const dedupedAcrossSections: typeof nextSections = [];
    const globalSeen = new Set<string>();
    for (const section of nextSections) {
      const uniqueSlugs = section.articleSlugs.filter((slug) => {
        if (globalSeen.has(slug)) return false;
        globalSeen.add(slug);
        return true;
      });
      if (uniqueSlugs.length === 0) continue;
      dedupedAcrossSections.push({
        ...section,
        articleSlugs: uniqueSlugs,
      });
    }

    const effectiveSections =
      dedupedAcrossSections.length > 0
        ? dedupedAcrossSections
        : [
            {
              key: FRAMES_SECTION_KEY,
              title: "Frames",
              articleSlugs: [normalizedTargetSlug],
              layout: "list" as const,
            },
          ];

    await updateAdminMagazineCuration(magazineId, { sections: effectiveSections });
  };

  const handlePublishArticle = async () => {
    setActionLoading(true);
    setActionError(null);
    setActionStatus(null);

    try {
      const preparedScenes = await ensureAssetsUploaded();
      const primary = preparedScenes[0] ?? buildDefaultScene(1);
      const title = `${primary.content.titleNumber} ${primary.content.titleText}`.trim() || "아티클";
      const dek = primary.content.bodyText.split("\n")[0]?.trim() || undefined;
      const blocks = buildArticleBlocks(preparedScenes);
      let published;

      if (editingArticleId) {
        const updated = await updateAdminArticle(editingArticleId, {
          title,
          dek,
          blocks,
        });
        if (updated.status === "published") {
          published = updated;
        } else {
          try {
            published = await publishAdminArticle(updated.id);
          } catch (error) {
            if (!isAlreadyPublishedError(error)) throw error;
            published = await getAdminArticle(updated.id);
          }
        }
      } else {
        const slugBase = slugify(title) || "article";
        const slug = `${slugBase}-${Date.now().toString(36)}`;
        const created = await createAdminArticle({
          title,
          slug,
          dek,
          blocks,
        });
        try {
          published = await publishAdminArticle(created.id);
        } catch (error) {
          if (!isAlreadyPublishedError(error)) throw error;
          published = await getAdminArticle(created.id);
        }
      }

      setEditingArticleId(published.id);
      setEditingArticleSlug(published.slug);
      setCatalogReloadTick((prev) => prev + 1);

      if (targetMagazineId) {
        await registerArticleToMagazine(targetMagazineId, published.slug);
        setActionStatus(`아티클 반영 + 매거진 등록 완료 · ${published.slug} · 매거진 화면으로 이동합니다.`);
      } else {
        setActionStatus(`아티클 반영 완료 · ${published.slug} · 매거진 화면으로 이동합니다.`);
      }
      window.setTimeout(() => {
        window.location.hash = "#/magazines";
      }, 520);
    } catch (error) {
      setActionError(toErrorText(error));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <section className="admin-screen">
      <h2>아티클</h2>
      <p className="admin-muted">프레임형 아티클 편집 후 발행하면 선택한 매거진에 자동 등록됩니다.</p>

      <div className="admin-magazine-layout">
        <div style={{ display: "grid", gap: 12 }}>
          <MobilePreview media={activeScene.media} content={activeScene.content} dimLevel={activeScene.dimLevel} />
          <MotionPreview
            scenes={sceneDrafts}
            pairIndex={previewPairIndex}
            progress={previewProgress}
            isPlaying={previewPlaying}
            onTogglePlaying={() => setPreviewPlaying((prev) => !prev)}
            onPairIndexChange={(index) => {
              setPreviewPairIndex(index);
              setPreviewProgress(0);
            }}
            onProgressChange={(next) => {
              setPreviewPlaying(false);
              setPreviewProgress(next);
            }}
          />
        </div>

        <div className="admin-magazine-panel">
          <div className="admin-magazine-panel-header">
            <h3>아티클 편집기</h3>
            <p>여기서 씬을 2개 이상 만들면 실제로 전환 애니메이션이 동작합니다.</p>
            {editingArticleSlug ? (
              <p className="admin-muted" style={{ marginTop: 6 }}>현재 편집 대상: {editingArticleSlug}</p>
            ) : null}
          </div>

          <div className="admin-magazine-panel-body">
            <section>
              <label className="admin-magazine-label">아티클 목록 (클릭하면 우측 편집기 로드)</label>
              <div
                style={{
                  border: "1px solid rgba(120, 131, 156, 0.35)",
                  borderRadius: 10,
                  background: "rgba(8, 12, 20, 0.35)",
                  padding: "10px 12px",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "120px minmax(0, 1fr) auto", gap: 8 }}>
                  <select
                    value={catalogStatusFilter}
                    onChange={(event) => setCatalogStatusFilter(event.target.value as typeof catalogStatusFilter)}
                  >
                    <option value="all">전체</option>
                    <option value="draft">draft</option>
                    <option value="scheduled">scheduled</option>
                    <option value="published">published</option>
                    <option value="archived">archived</option>
                  </select>
                  <input
                    value={catalogQuery}
                    onChange={(event) => setCatalogQuery(event.target.value)}
                    placeholder="제목/슬러그 검색"
                  />
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm"
                    onClick={() => setCatalogReloadTick((prev) => prev + 1)}
                  >
                    새로고침
                  </button>
                </div>
                {catalogError ? (
                  <p className="admin-error" style={{ margin: 0 }}>{catalogError}</p>
                ) : null}
                {catalogLoading ? (
                  <p className="admin-muted" style={{ margin: 0, fontSize: 11 }}>아티클 목록 로딩 중...</p>
                ) : null}
                {!catalogLoading && filteredCatalogArticles.length === 0 ? (
                  <p className="admin-muted" style={{ margin: 0, fontSize: 11 }}>표시할 아티클이 없습니다.</p>
                ) : null}
                {!catalogLoading ? (
                  <div
                    style={{
                      display: "grid",
                      gap: 6,
                      maxHeight: 240,
                      overflowY: "auto",
                    }}
                  >
                    {filteredCatalogArticles.map((article) => {
                      const isEditing = editingArticleSlug === article.slug;
                      const isLoadingRow = catalogLoadingSlug === article.slug;
                      return (
                        <button
                          key={article.id}
                          type="button"
                          className="admin-btn admin-btn-sm"
                          onClick={() => void handleLoadArticleFromCatalog(article.slug)}
                          disabled={isLoadingRow}
                          style={{
                            justifyContent: "space-between",
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                            width: "100%",
                            borderColor: isEditing ? "rgba(129, 140, 248, 0.95)" : undefined,
                          }}
                        >
                          <span style={{ textAlign: "left", display: "grid", gap: 1 }}>
                            <strong style={{ fontSize: 11 }}>{article.title || "(제목 없음)"}</strong>
                            <span style={{ fontSize: 10, opacity: 0.8 }}>{article.slug}</span>
                          </span>
                          <span style={{ fontSize: 10, color: "#a5b4fc" }}>
                            {isLoadingRow ? "불러오는 중..." : isEditing ? "편집 중" : article.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                아티클을 클릭하면 우측 편집 패널의 씬/애니메이션 설정이 해당 아티클로 즉시 바뀝니다.
              </p>
            </section>

            <section>
              <label className="admin-magazine-label">씬 구성</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                {sceneDrafts.map((scene, index) => (
                  <div key={scene.id} style={{ display: "grid", gap: 4 }}>
                    <button
                      type="button"
                      className={`admin-btn admin-btn-sm ${index === selectedSceneIndex ? "admin-btn-primary" : ""}`}
                      onClick={() => selectScene(index)}
                      style={{
                        display: "grid",
                        gap: 2,
                        minWidth: 88,
                        textAlign: "left",
                        padding: "7px 9px",
                      }}
                    >
                      <span style={{ fontWeight: 800 }}>
                        {scene.content.titleNumber || `${index + 1}`.padStart(2, "0")}
                      </span>
                      <span style={{ fontSize: 10, opacity: 0.8 }}>
                        {scene.transition} · {scene.pan.triggerMode}
                      </span>
                    </button>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: 10,
                        color: "#93a4bf",
                        paddingLeft: 3,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(manualGroupSelection[scene.id])}
                        onChange={(event) =>
                          setManualGroupSelection((prev) => ({
                            ...prev,
                            [scene.id]: event.target.checked,
                          }))
                        }
                      />
                      그룹 선택
                    </label>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="admin-btn admin-btn-sm" onClick={addScene}>씬 추가</button>
                <button type="button" className="admin-btn admin-btn-sm" onClick={duplicateScene}>현재 씬 복제</button>
                <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={removeScene} disabled={sceneDrafts.length <= 1}>
                  현재 씬 삭제
                </button>
                <span className="admin-muted" style={{ fontSize: 11, alignSelf: "center" }}>
                  {selectedSceneIndex + 1} / {sceneDrafts.length}
                </span>
              </div>
              <div
                style={{
                  marginTop: 9,
                  border: "1px solid rgba(120, 131, 156, 0.3)",
                  borderRadius: 10,
                  background: "rgba(8, 12, 20, 0.35)",
                  padding: "10px 12px",
                  display: "grid",
                  gap: 8,
                }}
              >
                <strong style={{ color: "#e2e8f0", fontSize: 11 }}>
                  직접 Smart 그룹화 (옵션 2: 씬 수동 선택)
                </strong>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    value={manualGroupIdInput}
                    onChange={(event) => setManualGroupIdInput(normalizeSmartGroupId(event.target.value))}
                    placeholder="그룹 ID (비우면 자동 생성)"
                    style={{ minWidth: 220 }}
                  />
                  <button type="button" className="admin-btn admin-btn-sm" onClick={applySelectedScenesManualGroup}>
                    선택 씬 그룹화
                  </button>
                  <button type="button" className="admin-btn admin-btn-sm" onClick={clearSelectedScenesForManualGroup}>
                    선택 해제
                  </button>
                </div>
                <span style={{ color: "#9fb2d3", fontSize: 11 }}>
                  선택된 씬: {selectedManualSceneRows.length > 0 ? selectedManualSceneRows.map((row) => row.label).join(", ") : "(없음)"}
                </span>
              </div>
            </section>

            <section>
              <label className="admin-magazine-label">전체 스크롤 시연</label>
              <div
                style={{
                  border: "1px solid rgba(120, 131, 156, 0.35)",
                  borderRadius: 10,
                  background: "rgba(8, 12, 20, 0.35)",
                  padding: "10px 12px",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm"
                    onClick={() => setPreviewPlaying((prev) => !prev)}
                    disabled={sceneDrafts.length < 2}
                  >
                    {previewPlaying ? "시연 정지" : "시연 재생"}
                  </button>
                  <span style={{ color: "#a5b4fc", fontSize: 11, fontWeight: 700 }}>
                    스크롤 단계 {Math.min(sceneDrafts.length - 1, previewPairIndex + 1)} / {Math.max(1, sceneDrafts.length - 1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={previewSequenceMax}
                  step={1}
                  value={previewSequenceValue}
                  onChange={(event) => {
                    setPreviewPlaying(false);
                    setPreviewFromSequence(Number(event.target.value));
                  }}
                  disabled={sceneDrafts.length < 2}
                />
                <div style={{ display: "flex", justifyContent: "space-between", color: "#94a3b8", fontSize: 10 }}>
                  <span>시작</span>
                  <span>{previewSequenceValue}/{previewSequenceMax}</span>
                  <span>끝</span>
                </div>
                {activePlannerRow ? (
                  <div
                    style={{
                      border: "1px solid rgba(120, 131, 156, 0.25)",
                      borderRadius: 8,
                      background: "rgba(10, 14, 22, 0.45)",
                      padding: "7px 8px",
                      display: "grid",
                      gap: 3,
                    }}
                  >
                    <strong style={{ color: "#e2e8f0", fontSize: 11 }}>{activePlannerRow.summary}</strong>
                    <span style={{ color: "#9fb2d3", fontSize: 11 }}>{activePlannerRow.detail}</span>
                  </div>
                ) : (
                  <p className="admin-muted" style={{ margin: 0, fontSize: 11 }}>
                    씬 2개 이상이면 자동 시연 문장이 표시됩니다.
                  </p>
                )}
                {plannerScriptRows.length > 0 ? (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {plannerScriptRows.map((row, index) => (
                      <button
                        key={row.key}
                        type="button"
                        className="admin-btn admin-btn-sm"
                        onClick={() => {
                          setPreviewPlaying(false);
                          setPreviewPairIndex(index);
                          setPreviewProgress(0);
                          selectScene(index);
                        }}
                      >
                        단계 {row.step} 보기
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </section>

            <section>
              <label className="admin-magazine-label">UX 빠른 설정</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="admin-btn admin-btn-sm" onClick={() => applyAnimationPreset("split-forward")}>
                  분할 정방향
                </button>
                <button type="button" className="admin-btn admin-btn-sm" onClick={() => applyAnimationPreset("split-reverse")}>
                  분할 역방향
                </button>
                <button type="button" className="admin-btn admin-btn-sm" onClick={() => applyAnimationPreset("alternate-story")}>
                  왕복 스토리
                </button>
                <button type="button" className="admin-btn admin-btn-sm" onClick={() => applyAnimationPreset("touch-story")}>
                  터치 스토리
                </button>
                <button type="button" className="admin-btn admin-btn-sm" onClick={() => applyAnimationPreset("smart-manual")}>
                  Smart 그룹 자동
                </button>
                <button type="button" className="admin-btn admin-btn-sm" onClick={applySameImageGrouping}>
                  같은 이미지 그룹화
                </button>
                <button type="button" className="admin-btn admin-btn-sm admin-btn-primary" onClick={createStoryboardDemo}>
                  시연 예시 만들기
                </button>
              </div>
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                복잡한 숫자 입력 없이, 매거진 문법에 맞는 애니메이션 설정을 한 번에 적용합니다.
              </p>
              {uxGuideMessage ? (
                <p className="admin-ok" style={{ marginTop: 6 }}>{uxGuideMessage}</p>
              ) : null}
            </section>

            <section>
              <label className="admin-magazine-label">배경 미디어</label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFileUpload}
                className="admin-magazine-hidden-input"
                id="article-media-upload"
              />
              <label
                htmlFor="article-media-upload"
                className="admin-magazine-upload-zone"
                onDrop={handleDrop}
                onDragOver={(event) => event.preventDefault()}
              >
                <div className="admin-magazine-upload-title">이미지 또는 영상을 드래그하거나 클릭하여 업로드</div>
                <div className="admin-magazine-upload-subtitle">JPG, PNG, GIF, MP4, WebM 지원</div>
              </label>
              {activeScene.media.type !== "none" ? (
                <div className="admin-magazine-media-chip">
                  <span className={`admin-magazine-media-dot ${activeScene.media.type === "video" ? "is-video" : "is-image"}`} />
                  <span className="admin-magazine-media-name">{activeScene.media.fileName}</span>
                  <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={handleRemoveMedia}>
                    제거
                  </button>
                </div>
              ) : null}
            </section>

            <section>
              <label className="admin-magazine-label">딤드 레벨</label>
              <div className="admin-magazine-dim-grid">
                {DIM_LEVELS.map((level, index) => {
                  const swatchOpacity = Math.max(0.12, level.opacity - 0.2);
                  return (
                    <button
                      type="button"
                      key={level.label}
                      onClick={() =>
                        updateActiveScene((scene) => ({
                          ...scene,
                          dimLevel: index,
                        }))
                      }
                      className={activeScene.dimLevel === index ? "is-active" : ""}
                    >
                      <div className="admin-magazine-dim-swatch">
                        <div className="admin-magazine-dim-swatch-bg" />
                        <div className="admin-magazine-dim-swatch-overlay" style={{ backgroundColor: `rgba(5, 5, 5, ${swatchOpacity})` }} />
                      </div>
                      <strong>{level.label}</strong>
                      <span>op {Math.round(level.opacity * 100)}%</span>
                    </button>
                  );
                })}
              </div>
              <div className="admin-magazine-gradient-bar" style={{ background: gradientPreview }} />
            </section>

            <section>
              <label className="admin-magazine-label">전환 애니메이션</label>
              <select
                value={activeScene.transition}
                onChange={(event) =>
                  updateActiveScene((scene) => ({
                    ...scene,
                    transition: event.target.value as SceneTransitionMode,
                  }))
                }
              >
                <option value="auto">auto (같은 이미지면 smart 자동 연동)</option>
                <option value="smart">smart (같은 이미지 간 연결 강조)</option>
                <option value="zoom">zoom</option>
                <option value="slide">slide</option>
                <option value="crossfade">crossfade</option>
              </select>
            </section>

            <section>
              <label className="admin-magazine-label">전환 흐름 요약</label>
              {sceneTransitionRows.length === 0 ? (
                <p className="admin-muted" style={{ marginTop: 2, fontSize: 11 }}>
                  씬을 2개 이상 만들면 `씬→씬` 전환 결과가 표시됩니다.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gap: 6,
                    border: "1px solid rgba(120, 131, 156, 0.3)",
                    borderRadius: 8,
                    padding: "8px 10px",
                    background: "rgba(8, 12, 20, 0.35)",
                  }}
                >
                  {sceneTransitionRows.map((row) => (
                    <div
                      key={row.key}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 11,
                        color: "var(--admin-text-muted)",
                      }}
                    >
                      <span>{row.fromLabel} → {row.toLabel}</span>
                      <span style={{ color: "var(--admin-text-label)" }}>
                        {row.requested} → {row.resolved}{row.smartLinked ? " (smart linked)" : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <label className="admin-magazine-label">선택 그룹 상세 시연</label>
              <div
                style={{
                  border: "1px solid rgba(120, 131, 156, 0.3)",
                  borderRadius: 10,
                  padding: "10px 12px",
                  background: "rgba(8, 12, 20, 0.35)",
                  display: "grid",
                  gap: 9,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 11 }}>
                  <strong style={{ color: "#e2e8f0" }}>
                    G{String(activeScope.groupOrder).padStart(2, "0")} · {activeScope.sceneCount}컷
                  </strong>
                  <span style={{ color: "#9fb2d3" }}>
                    현재 씬 {activeScope.sceneIndex + 1}/{activeScope.sceneCount}
                  </span>
                </div>
                <div
                  style={{
                    position: "relative",
                    height: 20,
                    borderRadius: 999,
                    background: "rgba(129, 148, 184, 0.15)",
                    overflow: "hidden",
                  }}
                >
                  {activeGroupRows.map((row, index) => {
                    const left = (Math.min(row.fromX, row.toX) / SCENE_PAN_X_MAX) * 100;
                    const width = Math.max(6, (Math.abs(row.toX - row.fromX) / SCENE_PAN_X_MAX) * 100);
                    const isActive = row.index === selectedSceneIndex;
                    return (
                      <button
                        key={`${row.id}:groupbar`}
                        type="button"
                        title={`${row.label} · x ${row.fromX.toFixed(0)}→${row.toX.toFixed(0)} · ${row.durationMs}ms`}
                        onClick={() => selectScene(row.index)}
                        style={{
                          position: "absolute",
                          top: 2,
                          bottom: 2,
                          left: `${left}%`,
                          width: `${width}%`,
                          borderRadius: 999,
                          border: isActive ? "1px solid rgba(244, 241, 225, 0.85)" : "1px solid rgba(170, 208, 255, 0.7)",
                          background: isActive ? "rgba(129, 140, 248, 0.86)" : "rgba(59, 130, 246, 0.58)",
                          color: "#e2e8f0",
                          fontSize: 10,
                          cursor: "pointer",
                        }}
                      >
                        {row.label}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: "grid", gap: 6 }}>
                  {activeGroupRows.map((row) => (
                    <button
                      key={`${row.id}:groupcard`}
                      type="button"
                      className="admin-btn admin-btn-sm"
                      onClick={() => selectScene(row.index)}
                      style={{
                        justifyContent: "space-between",
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        width: "100%",
                        borderColor: row.index === selectedSceneIndex ? "rgba(129, 140, 248, 0.9)" : undefined,
                      }}
                    >
                      <span>
                        {row.label} · {row.groupSceneIndex + 1}/{row.groupSceneCount}
                      </span>
                      <span style={{ fontSize: 11, opacity: 0.88 }}>
                        x {row.fromX.toFixed(0)}→{row.toX.toFixed(0)} · {row.durationMs}ms
                      </span>
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="admin-btn admin-btn-sm" onClick={applyActiveGroupTemplate}>
                    현재 씬 설정을 그룹 전체 적용
                  </button>
                </div>
              </div>
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                이 섹션만 보면 “몇 컷을 어떤 x 구간/속도로 이동하는지”를 바로 파악할 수 있습니다.
              </p>
            </section>

            <section>
              <label className="admin-magazine-label">기획자 읽기 가이드 (스크롤 시연)</label>
              {plannerScriptRows.length === 0 ? (
                <p className="admin-muted" style={{ marginTop: 2, fontSize: 11 }}>
                  씬을 2개 이상 만들면, 스크롤 회차별 시나리오가 자동 생성됩니다.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gap: 8,
                    border: "1px solid rgba(120, 131, 156, 0.3)",
                    borderRadius: 10,
                    padding: 10,
                    background: "rgba(8, 12, 20, 0.35)",
                  }}
                >
                  {plannerScriptRows.map((row) => (
                    <article
                      key={row.key}
                      style={{
                        border: "1px solid rgba(120, 131, 156, 0.25)",
                        borderRadius: 8,
                        background: "rgba(10, 14, 22, 0.42)",
                        padding: "8px 9px",
                        display: "grid",
                        gap: 4,
                      }}
                    >
                      <strong style={{ color: "#e2e8f0", fontSize: 11 }}>{row.summary}</strong>
                      <span style={{ color: "#94a3b8", fontSize: 11 }}>{row.detail}</span>
                    </article>
                  ))}
                </div>
              )}
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                문장을 그대로 발표/기획 문서에 붙이면, 스크롤 전환 흐름 설명에 바로 쓸 수 있습니다.
              </p>
              <div
                style={{
                  marginTop: 6,
                  border: "1px dashed rgba(120, 131, 156, 0.45)",
                  borderRadius: 8,
                  padding: "7px 9px",
                  display: "grid",
                  gap: 3,
                  fontSize: 11,
                  color: "#9fb2d3",
                }}
              >
                <span>시연 순서 1: 좌측 `실시간 전환 미리보기`에서 01→02 pair 선택</span>
                <span>시연 순서 2: 진행 슬라이더를 0→100으로 이동하며 전환/팬 확인</span>
                <span>시연 순서 3: `같은 이미지 그룹화` 버튼으로 그룹 내부 분할 이동 확인</span>
              </div>
            </section>

            <section>
              <label className="admin-magazine-label">기획/개발 전달용 프롬프트</label>
              <textarea
                readOnly
                value={plannerPromptText}
                rows={10}
                style={{
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: 11,
                  lineHeight: 1.5,
                }}
              />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <button type="button" className="admin-btn admin-btn-sm" onClick={() => void copyPlannerPrompt()}>
                  프롬프트 복사
                </button>
              </div>
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                PM/디자이너/개발자에게 동일한 실행 문장을 전달할 때 그대로 사용할 수 있습니다.
              </p>
            </section>

            <section>
              <label className="admin-magazine-label">같은 이미지 그룹 맵</label>
              {sceneGroupRows.length === 0 ? (
                <p className="admin-muted" style={{ marginTop: 2, fontSize: 11 }}>
                  씬이 없습니다.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gap: 6,
                    border: "1px solid rgba(120, 131, 156, 0.3)",
                    borderRadius: 8,
                    padding: "8px 10px",
                    background: "rgba(8, 12, 20, 0.35)",
                  }}
                >
                  {sceneGroupRows.map((group) => (
                    <div
                      key={group.key}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 11,
                        color: "#cbd5e1",
                      }}
                    >
                      <span>
                        G{String(group.groupOrder).padStart(2, "0")} · {group.labels}
                      </span>
                      <span style={{ color: group.mode === "linked" ? "#86efac" : "#94a3b8" }}>
                        {group.mode === "linked" ? `같은 이미지 ${group.count}컷 연동` : "단일 컷"}
                        {" · "}
                        {group.mediaHint}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                같은 이미지 그룹(G) 내부에서는 x 이동이 장면 수만큼 자동 분할됩니다.
              </p>
            </section>

            <section>
              <label className="admin-magazine-label">트리거 & Smart 그룹</label>
              <div className="admin-magazine-input-row" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>트리거 방식</span>
                  <select
                    value={activeScene.pan.triggerMode}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          triggerMode: event.target.value as SceneTriggerMode,
                        },
                      }))
                    }
                  >
                    <option value="scroll">scroll (스크롤)</option>
                    <option value="touch">touch (터치/스와이프)</option>
                  </select>
                </div>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>터치 민감도(px)</span>
                  <input
                    type="number"
                    min={SCENE_TOUCH_SWIPE_MIN}
                    max={SCENE_TOUCH_SWIPE_MAX}
                    step={5}
                    value={activeScene.pan.touchSwipeDistance}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          touchSwipeDistance: normalizeTouchSwipeDistance(
                            Number(event.target.value),
                            scene.pan.touchSwipeDistance,
                          ),
                        },
                      }))
                    }
                    disabled={activeScene.pan.triggerMode !== "touch"}
                  />
                </div>
              </div>
              <div className="admin-magazine-input-row" style={{ marginTop: 8, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>Smart 연동 기준</span>
                  <select
                    value={activeScene.pan.smartLinkMode}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          smartLinkMode: event.target.value as SceneSmartLinkMode,
                        },
                      }))
                    }
                  >
                    <option value="auto">auto (같은 이미지 자동)</option>
                    <option value="manual">manual (그룹 ID 직접 지정)</option>
                  </select>
                </div>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>Smart 그룹 ID</span>
                  <input
                    value={activeScene.pan.smartGroupId}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          smartGroupId: normalizeSmartGroupId(event.target.value),
                        },
                      }))
                    }
                    placeholder="Smart 그룹 ID"
                  />
                </div>
              </div>
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                `manual`은 그룹 ID가 같은 씬끼리 Smart Animate로 연결되고, `auto`는 같은 이미지를 자동 연결합니다.
              </p>
            </section>

            <section>
              <label className="admin-magazine-label">가로 팬(스크롤) 규칙</label>
              <div className="admin-magazine-input-row" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>x 시작</span>
                  <input
                    type="number"
                    min={SCENE_PAN_X_MIN}
                    max={SCENE_PAN_X_MAX}
                    step={10}
                    value={activeScene.pan.panXStart}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          panXStart: normalizePanX(Number(event.target.value), scene.pan.panXStart),
                        },
                      }))
                    }
                  />
                </div>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>x 끝</span>
                  <input
                    type="number"
                    min={SCENE_PAN_X_MIN}
                    max={SCENE_PAN_X_MAX}
                    step={10}
                    value={activeScene.pan.panXEnd}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          panXEnd: normalizePanX(Number(event.target.value), scene.pan.panXEnd),
                        },
                      }))
                    }
                  />
                </div>
              </div>
              <div className="admin-magazine-input-row" style={{ marginTop: 8, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>이동 방향 규칙</span>
                  <select
                    value={activeScene.pan.panDirection}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          panDirection: event.target.value as ScenePanDirectionMode,
                        },
                      }))
                    }
                  >
                    <option value="auto">auto (2개=분할 정방향, 3개+=왕복)</option>
                    <option value="forward">forward (분할 정방향)</option>
                    <option value="reverse">reverse (분할 역방향)</option>
                    <option value="alternate">alternate (씬마다 왕복)</option>
                  </select>
                </div>
                <div style={{ display: "grid", gap: 4, flex: 1 }}>
                  <span className="admin-muted" style={{ fontSize: 10 }}>이동 시간(ms)</span>
                  <input
                    type="number"
                    min={SCENE_PAN_DURATION_MIN}
                    max={SCENE_PAN_DURATION_MAX}
                    step={100}
                    value={activeScene.pan.panDurationMs}
                    onChange={(event) =>
                      updateActiveScene((scene) => ({
                        ...scene,
                        pan: {
                          ...scene.pan,
                          panDurationMs: normalizePanDuration(Number(event.target.value), scene.pan.panDurationMs),
                        },
                      }))
                    }
                  />
                </div>
              </div>
              <p className="admin-muted" style={{ marginTop: 6, fontSize: 11 }}>
                {scenePanSummary}
              </p>
              <div
                style={{
                  marginTop: 8,
                  border: "1px solid rgba(120, 131, 156, 0.35)",
                  borderRadius: 8,
                  padding: "8px 10px",
                  background: "rgba(8, 12, 20, 0.35)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--admin-text-muted)" }}>
                  <span>x:0</span>
                  <span>x:500</span>
                </div>
                <div
                  style={{
                    marginTop: 6,
                    height: 18,
                    borderRadius: 999,
                    background: "rgba(129, 148, 184, 0.15)",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {scenePanRows.map((row) => {
                    const left = (Math.min(row.fromX, row.toX) / SCENE_PAN_X_MAX) * 100;
                    const width = Math.max(
                      4,
                      (Math.abs(row.toX - row.fromX) / SCENE_PAN_X_MAX) * 100,
                    );
                    const isActive = row.index === selectedSceneIndex;
                    return (
                      <div
                        key={row.id}
                        title={`${row.label} · x:${row.fromX.toFixed(0)}→${row.toX.toFixed(0)} · ${row.durationMs}ms`}
                        style={{
                          position: "absolute",
                          top: 2,
                          bottom: 2,
                          left: `${left}%`,
                          width: `${width}%`,
                          borderRadius: 999,
                          background: isActive ? "rgba(124, 108, 255, 0.86)" : "rgba(86, 166, 255, 0.58)",
                          border: isActive ? "1px solid rgba(224, 218, 255, 0.85)" : "1px solid rgba(170, 208, 255, 0.7)",
                        }}
                      />
                    );
                  })}
                </div>
                <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
                  {scenePanRows.map((row) => (
                    <div
                      key={`${row.id}:meta`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: 11,
                        color: row.index === selectedSceneIndex ? "var(--admin-text)" : "var(--admin-text-muted)",
                      }}
                    >
                      <span>
                        {row.label} · G{String(row.groupOrder).padStart(2, "0")}
                        {" · "}
                        {row.groupSceneIndex + 1}/{row.groupSceneCount}
                        {" · "}
                        {row.direction}
                        {" · "}
                        {row.triggerMode}
                      </span>
                      <span>x:{row.fromX.toFixed(0)}→{row.toX.toFixed(0)} · {row.durationMs}ms</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="admin-muted" style={{ marginTop: 4, fontSize: 11 }}>
                예: x 0→500, 같은 이미지 그룹이 2개면 `0→250 / 250→500`, 3개 이상 auto면 방향이 번갈아 적용됩니다.
              </p>
            </section>

            <section>
              <label className="admin-magazine-label">콘텐츠 편집</label>
              <div className="admin-magazine-input-row">
                <input
                  value={activeScene.content.titleNumber}
                  onChange={(event) =>
                    updateActiveScene((scene) => ({
                      ...scene,
                      content: {
                        ...scene.content,
                        titleNumber: event.target.value,
                      },
                    }))
                  }
                  placeholder="01"
                />
                <input
                  value={activeScene.content.titleText}
                  onChange={(event) =>
                    updateActiveScene((scene) => ({
                      ...scene,
                      content: {
                        ...scene.content,
                        titleText: event.target.value,
                      },
                    }))
                  }
                  placeholder="제목 텍스트"
                />
              </div>
              <textarea
                value={activeScene.content.bodyText}
                onChange={(event) =>
                  updateActiveScene((scene) => ({
                    ...scene,
                    content: {
                      ...scene.content,
                      bodyText: event.target.value,
                    },
                  }))
                }
                rows={8}
                placeholder="본문 텍스트를 입력하세요..."
              />
            </section>

            <section>
              <label className="admin-magazine-label">등록 대상 매거진</label>
              <select
                value={targetMagazineId}
                onChange={(event) => setTargetMagazineId(event.target.value)}
              >
                <option value="">매거진 선택 안 함</option>
                {magazines.map((magazine) => (
                  <option key={magazine.id} value={magazine.id}>
                    {magazine.title} ({magazine.slug})
                  </option>
                ))}
              </select>
            </section>

            <section>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  onClick={() => void handlePublishArticle()}
                  disabled={actionLoading}
                >
                  {actionLoading ? "처리 중..." : editingArticleId ? "수정 저장 + 매거진 등록" : "발행 + 매거진 등록"}
                </button>
              </div>
              {actionError ? <p className="admin-error">{actionError}</p> : null}
              {actionStatus ? <p className="admin-ok">{actionStatus}</p> : null}
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
