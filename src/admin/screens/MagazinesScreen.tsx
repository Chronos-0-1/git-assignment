import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ADMIN_API_BASE_URL,
  createAdminArticle,
  createAdminMagazine,
  getAdminArticle,
  getAdminMagazine,
  getAdminMagazineCuration,
  listAdminArticles,
  listAdminMagazines,
  publishAdminArticle,
  publishAdminMagazine,
  updateAdminArticle,
  updateAdminMagazine,
  updateAdminMagazineCuration,
} from "../adminApiClient";
import type {
  AdminArticleDetail,
  AdminArticleListItem,
  AdminAssetItem,
  AdminMagazineListItem,
} from "../types";
import { resolveRenderableAssetUrl } from "../../lib/assetUrl";
import {
  interpolatePanX,
  mapPanXToPercent,
  resolveScenePanSegment,
  type ScenePanDirectionMode,
} from "../../lib/scenePan";
import { toErrorText, toKoreanDateTime } from "../utils";
import { AssetPickerModal } from "../components/AssetPickerModal";

/* ── Types ──────────────────────────────────────── */
interface MagazineSection {
  key: string;
  title: string;
  description?: string;
  articleSlugs: string[];
  layout?: "list" | "grid" | "carousel";
}

type StickySceneBlock = Extract<AdminArticleDetail["blocks"][number], { type: "stickyScene" }>;
type AnyBlock = AdminArticleDetail["blocks"][number];
type SceneTransitionMode = "auto" | "smart" | "zoom" | "slide" | "crossfade";
type SceneTriggerMode = "scroll" | "touch";
type SceneSmartLinkMode = "auto" | "manual";
type PlayInteractionMode = "auto" | "scroll" | "touch";
type CoverPlaybackMode = "loop" | "intro_then_hold" | "intro_then_loop";
type CoverTextAlign = "left" | "center" | "right";
type CoverMediaType = "image" | "video";

interface CoverPlacementDraft {
  x: number;
  y: number;
  zoom: number;
  textX: number;
  textY: number;
  textWidth: number;
  textAlign: CoverTextAlign;
  mediaType: CoverMediaType | null;
  playbackMode: CoverPlaybackMode;
  holdAssetId: string | null;
  holdMediaUrl: string | null;
  holdMediaAlt: string;
  holdMediaType: CoverMediaType | null;
  holdX: number;
  holdY: number;
  holdZoom: number;
}

interface ArticlePage {
  slug: string;
  title: string;
  dek: string | null;
  status: string;
  coverPlacement?: CoverPlacementDraft;
  scenes: StickySceneBlock[];
  allBlocks: AnyBlock[];
  firstImageUrl: string | null;
  hasNativeMedia: boolean;
  updatedAt: string;
}

interface SceneEditorDraft {
  id: string;
  indexLabel: string;
  title: string;
  captionLines: string[];
  assetId: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  mediaAlt: string;
  scrim: "weak" | "medium" | "strong";
  align: "left" | "center";
  tone: "neutral" | "film";
  transition: SceneTransitionMode;
  triggerMode: SceneTriggerMode;
  touchSwipeDistance: number;
  smartLinkMode: SceneSmartLinkMode;
  smartGroupId: string;
  panXStart: number;
  panXEnd: number;
  panDirection: ScenePanDirectionMode;
  panDurationMs: number;
}

type PreviewMode = "app" | "magazine";

interface DeviceSpec {
  label: string;
  width: number;
  height: number;
}

/* ── Constants ── */
const DEVICES: DeviceSpec[] = [
  { label: "iPhone 16 Pro Max", width: 430, height: 932 },
  { label: "iPhone SE", width: 375, height: 667 },
  { label: "Galaxy S24", width: 412, height: 915 },
];

const DIM_LEVELS = [
  { label: "0%", opacity: 0.35 },
  { label: "13%", opacity: 0.45 },
  { label: "40%", opacity: 0.58 },
  { label: "55%", opacity: 0.7 },
  { label: "100%", opacity: 0.9 },
];

/* ── Helpers ── */
const DEFAULT_MAX_FRAMES = 20;
const PLAY_STEP_MS_MIN = 2200;
const PLAY_STEP_MS_MAX = 7000;
const PLAY_STEP_MS_STEP = 200;
const PLAY_SCROLL_STEP_JUMP_MIN = 1;
const PLAY_SCROLL_STEP_JUMP_MAX = 5;
const PLAY_PAN_SPEED_MIN = 0.4;
const PLAY_PAN_SPEED_MAX = 1.8;
const PLAY_PAN_SPEED_STEP = 0.1;
const SCENE_PAN_X_MIN = 0;
const SCENE_PAN_X_MAX = 500;
const SCENE_PAN_DURATION_MIN = 400;
const SCENE_PAN_DURATION_MAX = 12000;
const SCENE_TOUCH_SWIPE_MIN = 40;
const SCENE_TOUCH_SWIPE_MAX = 260;
const SLUG_RE = /^[a-z0-9-]{1,120}$/;
const ADMIN_ARTICLE_EDIT_TARGET_KEY = "arte_admin_article_edit_target";
const MAGAZINE_PAGE_GROUPS_STORAGE_KEY_PREFIX = "arte_magazine_page_groups:";
const MAGAZINE_SELECTED_ID_STORAGE_KEY = "arte_magazine_selected_id";
const COVER_PAGE_KEY = "__magazine_cover__";
const FRAMES_SECTION_KEY = "frames";
const FRAMES_GROUP_KEY_PREFIX = "frames-g-";
const DEFAULT_SCENE_CAPTION = "여기에 본문 텍스트를 입력하세요.";
const DEFAULT_COVER_PLACEMENT: CoverPlacementDraft = {
  x: 50,
  y: 50,
  zoom: 1,
  textX: 8,
  textY: 70,
  textWidth: 84,
  textAlign: "left",
  mediaType: null,
  playbackMode: "loop",
  holdAssetId: null,
  holdMediaUrl: null,
  holdMediaAlt: "",
  holdMediaType: null,
  holdX: 50,
  holdY: 50,
  holdZoom: 1,
};
const PROTOTYPE_VIEWPORT_ASPECT = 420 / 912;
const PREVIEW_MEDIA_READY_CACHE = new Set<string>();

function splitCoverCaptionLines(input: string | null | undefined) {
  if (!input) {
    return ["매거진 표지"];
  }
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4);
  return lines.length > 0 ? lines : ["매거진 표지"];
}

function clamp(num: number, min: number, max: number) {
  return Math.min(max, Math.max(min, num));
}

function panXToPercent(panX: number) {
  const normalized = normalizePanX(panX, 0);
  return clamp((normalized / SCENE_PAN_X_MAX) * 100, 0, 100);
}

function percentToPanX(percent: number) {
  const normalizedPercent = clamp(percent, 0, 100);
  return normalizePanX((normalizedPercent / 100) * SCENE_PAN_X_MAX, 0);
}

function focusPercentToCoverObjectPositionX(
  focusPercent: number,
  imageAspectRatio?: number | null,
  viewportAspectRatio = PROTOTYPE_VIEWPORT_ASPECT,
) {
  const safeFocus = clamp(focusPercent, 0, 100);
  const safeImageAspect = Number(imageAspectRatio);
  const safeViewportAspect = Number(viewportAspectRatio);
  if (!Number.isFinite(safeImageAspect) || safeImageAspect <= 0) {
    return safeFocus;
  }
  if (!Number.isFinite(safeViewportAspect) || safeViewportAspect <= 0) {
    return safeFocus;
  }
  const visibleFraction = clamp(safeViewportAspect / safeImageAspect, 0, 1);
  if (visibleFraction >= 0.999) {
    return safeFocus;
  }
  const normalizedFocus = safeFocus / 100;
  const normalizedObjectPosition =
    (normalizedFocus - visibleFraction / 2) / Math.max(0.0001, 1 - visibleFraction);
  return clamp(normalizedObjectPosition * 100, 0, 100);
}

function markPreviewMediaReady(url?: string | null) {
  const normalized = resolvePreviewMediaUrl(url);
  if (!normalized) return;
  PREVIEW_MEDIA_READY_CACHE.add(normalized);
}

function isPreviewMediaReady(url?: string | null) {
  const normalized = resolvePreviewMediaUrl(url);
  if (!normalized) return false;
  return PREVIEW_MEDIA_READY_CACHE.has(normalized);
}

function isTextInputLikeTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.closest("[contenteditable='true']")) return true;
  return false;
}

function canScrollWithinAncestor(target: EventTarget | null, deltaY: number) {
  if (!(target instanceof HTMLElement) || typeof window === "undefined") return false;
  let node: HTMLElement | null = target;
  while (node) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    const isScrollable = (overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight + 1;
    if (isScrollable) {
      if (deltaY < 0 && node.scrollTop > 0) return true;
      if (deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1) return true;
    }
    node = node.parentElement;
  }
  return false;
}

function normalizeCoverPlacement(
  input?: Partial<CoverPlacementDraft> | null,
): CoverPlacementDraft {
  const textWidth = clamp(Number(input?.textWidth ?? DEFAULT_COVER_PLACEMENT.textWidth), 30, 100);
  const maxTextX = Math.max(0, 100 - textWidth);
  const textAlign: CoverTextAlign =
    input?.textAlign === "center"
      ? "center"
      : input?.textAlign === "right"
        ? "right"
        : "left";
  const playbackMode: CoverPlaybackMode =
    input?.playbackMode === "intro_then_hold"
      ? "intro_then_hold"
      : input?.playbackMode === "intro_then_loop"
        ? "intro_then_loop"
        : "loop";
  const rawHoldMediaUrl =
    typeof input?.holdMediaUrl === "string" ? resolvePreviewMediaUrl(input.holdMediaUrl) : null;
  const holdMediaUrl = rawHoldMediaUrl ?? null;
  const holdMediaAlt = typeof input?.holdMediaAlt === "string" ? input.holdMediaAlt.trim() : "";
  const holdAssetId =
    typeof input?.holdAssetId === "string" && input.holdAssetId.trim().length > 0
      ? input.holdAssetId.trim()
      : null;
  const mediaType: CoverMediaType | null =
    input?.mediaType === "video"
      ? "video"
      : input?.mediaType === "image"
        ? "image"
        : playbackMode === "intro_then_loop"
          ? "video"
          : null;
  const holdMediaType: CoverMediaType | null =
    input?.holdMediaType === "video"
      ? "video"
      : input?.holdMediaType === "image"
        ? "image"
        : playbackMode === "intro_then_loop"
          ? "video"
          : null;
  return {
    x: clamp(Number(input?.x ?? DEFAULT_COVER_PLACEMENT.x), 0, 100),
    y: clamp(Number(input?.y ?? DEFAULT_COVER_PLACEMENT.y), 0, 100),
    zoom: clamp(Number(input?.zoom ?? DEFAULT_COVER_PLACEMENT.zoom), 1, 2.5),
    textX: clamp(Number(input?.textX ?? DEFAULT_COVER_PLACEMENT.textX), 0, maxTextX),
    textY: clamp(Number(input?.textY ?? DEFAULT_COVER_PLACEMENT.textY), 0, 100),
    textWidth,
    textAlign,
    mediaType,
    playbackMode,
    holdAssetId,
    holdMediaUrl,
    holdMediaAlt,
    holdMediaType,
    holdX: clamp(Number(input?.holdX ?? DEFAULT_COVER_PLACEMENT.holdX), 0, 100),
    holdY: clamp(Number(input?.holdY ?? DEFAULT_COVER_PLACEMENT.holdY), 0, 100),
    holdZoom: clamp(Number(input?.holdZoom ?? DEFAULT_COVER_PLACEMENT.holdZoom), 1, 2.5),
  };
}

function isSameCoverPlacement(a: CoverPlacementDraft, b: CoverPlacementDraft) {
  return (
    Math.abs(a.x - b.x) < 0.01 &&
    Math.abs(a.y - b.y) < 0.01 &&
    Math.abs(a.zoom - b.zoom) < 0.01 &&
    Math.abs(a.textX - b.textX) < 0.01 &&
    Math.abs(a.textY - b.textY) < 0.01 &&
    Math.abs(a.textWidth - b.textWidth) < 0.01 &&
    a.textAlign === b.textAlign &&
    (a.mediaType ?? "") === (b.mediaType ?? "") &&
    a.playbackMode === b.playbackMode &&
    (a.holdAssetId ?? "") === (b.holdAssetId ?? "") &&
    (a.holdMediaUrl ?? "") === (b.holdMediaUrl ?? "") &&
    (a.holdMediaAlt ?? "") === (b.holdMediaAlt ?? "") &&
    (a.holdMediaType ?? "") === (b.holdMediaType ?? "") &&
    Math.abs(a.holdX - b.holdX) < 0.01 &&
    Math.abs(a.holdY - b.holdY) < 0.01 &&
    Math.abs(a.holdZoom - b.holdZoom) < 0.01
  );
}

function toCoverMediaStyle(
  placement: Pick<CoverPlacementDraft, "x" | "y" | "zoom">,
): React.CSSProperties {
  const normalized = {
    x: clamp(Number(placement.x ?? DEFAULT_COVER_PLACEMENT.x), 0, 100),
    y: clamp(Number(placement.y ?? DEFAULT_COVER_PLACEMENT.y), 0, 100),
    zoom: clamp(Number(placement.zoom ?? DEFAULT_COVER_PLACEMENT.zoom), 1, 2.5),
  };
  const zoom = Number.isFinite(normalized.zoom) ? normalized.zoom : 1;
  return {
    objectPosition: `${normalized.x}% ${normalized.y}%`,
    transform: zoom === 1 ? undefined : `scale(${zoom})`,
    transformOrigin: "center center",
    willChange: "transform, object-position",
  };
}

function normSlug(v: string) { const n = v.trim().toLowerCase(); return SLUG_RE.test(n) ? n : null; }
function sanitize(vals: string[]) {
  const r: string[] = [], s = new Set<string>();
  for (const v of vals) { const n = normSlug(v); if (!n || s.has(n)) continue; s.add(n); r.push(n); }
  return r;
}
function reorder(arr: string[], from: number, to: number) {
  if (from < 0 || to < 0 || from === to) return arr;
  const next = [...arr]; const [v] = next.splice(from, 1); next.splice(to, 0, v); return next;
}

function buildIndexRange(from: number, to: number) {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  const range: number[] = [];
  for (let index = start; index <= end; index += 1) {
    range.push(index);
  }
  return range;
}

function isSameStringArray(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

function hashStringToBase36(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function compactAlphaNum(value: string, fallback: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (normalized) return normalized.slice(0, 30);
  return fallback;
}

function toPrototypePublishState(status: string | null | undefined) {
  const normalized = (status ?? "").trim().toLowerCase();
  if (normalized === "published") return { key: "published", label: "발행" };
  if (normalized === "scheduled") return { key: "scheduled", label: "예약" };
  if (normalized === "archived") return { key: "archived", label: "보관" };
  if (normalized === "draft") return { key: "draft", label: "초안" };
  return { key: "unknown", label: "상태없음" };
}

function isFramesSectionKey(key: string | null | undefined) {
  const normalized = (key ?? "").trim().toLowerCase();
  return normalized === FRAMES_SECTION_KEY || normalized.startsWith(FRAMES_GROUP_KEY_PREFIX);
}

function decodeFramesGroupRangesFromKey(key: string | null | undefined): GroupRange[] {
  const normalized = (key ?? "").trim().toLowerCase();
  if (!normalized.startsWith(FRAMES_GROUP_KEY_PREFIX)) return [];
  const payload = normalized.slice(FRAMES_GROUP_KEY_PREFIX.length);
  if (!payload) return [];
  const parsed: GroupRange[] = [];
  payload.split("x").forEach((token) => {
    const match = token.match(/^s([0-9a-z]+)e([0-9a-z]+)$/i);
    if (!match) return;
    const startStep = Number.parseInt(match[1], 36);
    const endStep = Number.parseInt(match[2], 36);
    if (!Number.isFinite(startStep) || !Number.isFinite(endStep)) return;
    if (startStep < 1 || endStep < startStep) return;
    parsed.push({ startStep, endStep });
  });
  parsed.sort((a, b) => a.startStep - b.startStep || a.endStep - b.endStep);
  const deduped: GroupRange[] = [];
  parsed.forEach((range) => {
    const exists = deduped.some(
      (existing) => existing.startStep === range.startStep && existing.endStep === range.endStep,
    );
    if (!exists) deduped.push(range);
  });
  return deduped;
}

function encodeFramesSectionKeyWithGroupRanges(ranges: GroupRange[]) {
  const normalized = ranges
    .filter((range) => Number.isFinite(range.startStep) && Number.isFinite(range.endStep))
    .map((range) => ({
      startStep: Math.max(1, Math.round(range.startStep)),
      endStep: Math.max(1, Math.round(range.endStep)),
    }))
    .filter((range) => range.endStep >= range.startStep)
    .sort((a, b) => a.startStep - b.startStep || a.endStep - b.endStep);
  if (normalized.length === 0) return FRAMES_SECTION_KEY;
  const payload = normalized
    .map((range) => `s${range.startStep.toString(36)}e${range.endStep.toString(36)}`)
    .join("x");
  const candidate = `${FRAMES_GROUP_KEY_PREFIX}${payload}`;
  return candidate.length <= 80 ? candidate : FRAMES_SECTION_KEY;
}

function collectGroupedRangesFromSlots(slugs: string[], groups: MagazinePageGroup[]) {
  if (slugs.length === 0 || groups.length === 0) return [] as GroupRange[];
  const candidates: GroupRange[] = groups
    .map((group) => {
      const uniqueGroupKeys = group.pageKeys.filter(
        (pageKey, index, source) => Boolean(pageKey) && source.indexOf(pageKey) === index,
      );
      if (uniqueGroupKeys.length < 2) return null;
      const indexes = uniqueGroupKeys
        .map((pageKey) => slugs.indexOf(pageKey))
        .filter((index) => index >= 0)
        .sort((a, b) => a - b);
      if (indexes.length < 2) return null;
      const startIndex = indexes[0] ?? -1;
      const endIndex = indexes[indexes.length - 1] ?? -1;
      if (startIndex < 0 || endIndex < startIndex) return null;
      if (endIndex - startIndex + 1 !== indexes.length) return null;
      const rangeKeys = slugs.slice(startIndex, endIndex + 1);
      const groupKeySet = new Set(uniqueGroupKeys);
      if (!rangeKeys.every((slug) => groupKeySet.has(slug))) return null;
      return { startStep: startIndex + 1, endStep: endIndex + 1 };
    })
    .filter((range): range is GroupRange => Boolean(range));
  const sorted = candidates.sort((a, b) => {
    if (a.startStep !== b.startStep) return a.startStep - b.startStep;
    return (b.endStep - b.startStep) - (a.endStep - a.startStep);
  });
  const selected: GroupRange[] = [];
  sorted.forEach((range) => {
    const last = selected[selected.length - 1];
    if (!last) {
      selected.push(range);
      return;
    }
    if (range.startStep > last.endStep) {
      selected.push(range);
      return;
    }
    const lastSpan = last.endStep - last.startStep;
    const nextSpan = range.endStep - range.startStep;
    if (nextSpan > lastSpan && range.startStep <= last.startStep) {
      selected[selected.length - 1] = range;
    }
  });
  return selected;
}

function upsertMagazinePageGroup(
  groups: MagazinePageGroup[],
  nextGroup: MagazinePageGroup,
) {
  const nextKeySet = new Set(nextGroup.pageKeys);
  const merged: MagazinePageGroup[] = [];
  groups.forEach((group) => {
    if (group.id === nextGroup.id) return;
    const filteredKeys = group.pageKeys.filter((pageKey) => !nextKeySet.has(pageKey));
    if (filteredKeys.length < 2) return;
    if (filteredKeys.length !== group.pageKeys.length) {
      merged.push({
        ...group,
        pageKeys: filteredKeys,
      });
      return;
    }
    merged.push(group);
  });
  merged.push(nextGroup);
  return merged;
}

function buildPageGroupsFromRanges(
  slugs: string[],
  ranges: GroupRange[],
  sourceGroups: MagazinePageGroup[],
) {
  if (slugs.length === 0 || ranges.length === 0) return [] as MagazinePageGroup[];
  const restored: MagazinePageGroup[] = [];
  ranges.forEach((range) => {
    const startIndex = clamp(range.startStep - 1, 0, Math.max(0, slugs.length - 1));
    const endIndex = clamp(range.endStep - 1, startIndex, Math.max(0, slugs.length - 1));
    const pageKeys = slugs.slice(startIndex, endIndex + 1);
    if (pageKeys.length < 2) return;
    const existing =
      sourceGroups.find((group) => isSameStringArray(group.pageKeys, pageKeys))
      ?? null;
    const safeLabel =
      existing?.label
      ?? `${String(startIndex + 1).padStart(2, "0")}→${String(endIndex + 1).padStart(2, "0")}`;
    restored.push({
      id: existing?.id ?? `maggrp-${startIndex + 1}-${endIndex + 1}`,
      label: safeLabel,
      pageKeys,
      transition: existing?.transition ?? "smart",
      triggerMode: existing?.triggerMode ?? "scroll",
      panXStart: normalizePanX(existing?.panXStart, 0),
      panXEnd: normalizePanX(existing?.panXEnd, 500),
      panDirection: existing?.panDirection ?? "forward",
      panDurationMs: normalizePanDuration(existing?.panDurationMs, 3200),
    });
  });
  return restored;
}

function resolveSceneAssetId(
  candidate: string | null | undefined,
  mediaUrl: string,
  fallbackSeed: string,
) {
  const normalized = candidate?.trim();
  if (normalized) return normalized.slice(0, 64);
  const fileName = mediaUrl.split("/").pop()?.split("?")[0]?.split("#")[0] ?? "media";
  const fileSlug = compactAlphaNum(fileName, "media");
  const seedSlug = compactAlphaNum(fallbackSeed, "scene");
  const hash = hashStringToBase36(`${mediaUrl}|${fallbackSeed}`);
  return `legacy-${fileSlug}-${seedSlug}-${hash}`.slice(0, 64);
}

function extractScenes(d: AdminArticleDetail): StickySceneBlock[] {
  return d.blocks.filter((b): b is StickySceneBlock => b.type === "stickyScene");
}
function firstImg(d: AdminArticleDetail): string | null {
  for (const b of d.blocks) {
    if (b.type === "stickyScene" && b.mediaUrl) return resolveRenderableAssetUrl(b.mediaUrl, ADMIN_API_BASE_URL);
    if (b.type === "figure" && b.figure?.url) return resolveRenderableAssetUrl(b.figure.url, ADMIN_API_BASE_URL);
  }
  return null;
}

function resolvePreviewMediaUrl(input?: string | null) {
  if (!input) return null;
  const normalized = resolveRenderableAssetUrl(input, ADMIN_API_BASE_URL).trim();
  return normalized || null;
}

function isLikelyVideoUrl(input?: string | null) {
  if (!input) return false;
  return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(input);
}

function isVideoAssetItem(asset: AdminAssetItem) {
  const mime = (asset.mimeType || "").toLowerCase();
  if (mime.startsWith("video/")) return true;
  return isLikelyVideoUrl(asset.url);
}

function resolveSceneIsVideo(
  scene?: StickySceneBlock,
  resolvedMediaUrl?: string | null,
) {
  if (!scene) return false;
  if (scene.mediaType === "video") return true;
  if (scene.mediaType === "image") return false;
  return isLikelyVideoUrl(resolvedMediaUrl ?? scene.mediaUrl);
}

function pickPreviewScene(page: ArticlePage | null | undefined) {
  if (!page || page.scenes.length === 0) return null;
  const withMedia = page.scenes.find((scene) => !!resolvePreviewMediaUrl(scene.mediaUrl));
  return withMedia ?? page.scenes[0];
}

function collectPreviewMediaCandidates(page: ArticlePage | null | undefined) {
  if (!page) return [];
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const scene of page.scenes) {
    const url = resolvePreviewMediaUrl(scene.mediaUrl);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    candidates.push(url);
  }
  if (page.firstImageUrl && !seen.has(page.firstImageUrl)) {
    candidates.push(page.firstImageUrl);
  }
  return candidates;
}

function primaryPreviewMediaUrl(
  page: ArticlePage | null | undefined,
  fallbackMediaUrl?: string | null,
) {
  const candidates = collectPreviewMediaCandidates(page);
  const fallback = resolvePreviewMediaUrl(fallbackMediaUrl ?? null);
  if (fallback && !candidates.includes(fallback)) {
    candidates.push(fallback);
  }
  return candidates[0] ?? null;
}

function normalizePreviewMediaPath(input?: string | null) {
  const url = resolvePreviewMediaUrl(input);
  if (!url) return "";
  try {
    const runtimeOrigin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const parsed = new URL(url, runtimeOrigin);
    return parsed.pathname || "";
  } catch {
    return url.split("?")[0]?.split("#")[0] ?? url;
  }
}

function normalizeSmartGroupId(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

function resolveSceneSmartLinkMode(
  scene: StickySceneBlock | null | undefined,
): SceneSmartLinkMode {
  return scene?.options?.smartLinkMode ?? "auto";
}

function resolveSceneSmartGroupId(
  scene: StickySceneBlock | null | undefined,
) {
  return normalizeSmartGroupId(scene?.options?.smartGroupId);
}

type PreviewSmartLinkReason =
  | "same_group"
  | "same_asset"
  | "same_media_path"
  | "different_media"
  | "missing_scene"
  | "video_included";

function resolvePreviewSmartLinkReason(
  previousScene: StickySceneBlock | null | undefined,
  nextScene: StickySceneBlock | null | undefined,
  previousMediaUrl?: string | null,
  nextMediaUrl?: string | null,
): PreviewSmartLinkReason {
  if (!previousScene || !nextScene) {
    return "missing_scene";
  }
  if (resolveSceneIsVideo(previousScene, previousMediaUrl) || resolveSceneIsVideo(nextScene, nextMediaUrl)) {
    return "video_included";
  }
  const previousGroupId = resolveSceneSmartGroupId(previousScene);
  const nextGroupId = resolveSceneSmartGroupId(nextScene);
  const previousMode = resolveSceneSmartLinkMode(previousScene);
  const nextMode = resolveSceneSmartLinkMode(nextScene);
  const usesManualMode = previousMode === "manual" || nextMode === "manual";
  if (usesManualMode) {
    if (previousGroupId && previousGroupId === nextGroupId) {
      return "same_group";
    }
    return "different_media";
  }
  if (previousGroupId && previousGroupId === nextGroupId) {
    return "same_group";
  }
  if (previousScene.assetId && nextScene.assetId && previousScene.assetId === nextScene.assetId) {
    return "same_asset";
  }
  const previousPath = normalizePreviewMediaPath(previousMediaUrl ?? previousScene.mediaUrl);
  const nextPath = normalizePreviewMediaPath(nextMediaUrl ?? nextScene.mediaUrl);
  if (previousPath && previousPath === nextPath) {
    return "same_media_path";
  }
  return "different_media";
}

function arePreviewScenesSmartLinked(
  previousScene: StickySceneBlock | null | undefined,
  nextScene: StickySceneBlock | null | undefined,
  previousMediaUrl?: string | null,
  nextMediaUrl?: string | null,
) {
  if (!previousScene || !nextScene) {
    return false;
  }
  if (resolveSceneIsVideo(previousScene, previousMediaUrl) || resolveSceneIsVideo(nextScene, nextMediaUrl)) {
    return false;
  }
  const previousGroupId = resolveSceneSmartGroupId(previousScene);
  const nextGroupId = resolveSceneSmartGroupId(nextScene);
  const previousMode = resolveSceneSmartLinkMode(previousScene);
  const nextMode = resolveSceneSmartLinkMode(nextScene);
  const usesManualMode = previousMode === "manual" || nextMode === "manual";
  if (usesManualMode) {
    return Boolean(previousGroupId) && previousGroupId === nextGroupId;
  }
  if (previousGroupId && previousGroupId === nextGroupId) {
    return true;
  }
  if (previousScene.assetId && nextScene.assetId && previousScene.assetId === nextScene.assetId) {
    return true;
  }
  const previousPath = normalizePreviewMediaPath(previousMediaUrl ?? previousScene.mediaUrl);
  const nextPath = normalizePreviewMediaPath(nextMediaUrl ?? nextScene.mediaUrl);
  return Boolean(previousPath) && previousPath === nextPath;
}

function fallbackPreviewTransition(index: number): SceneTransitionMode {
  if (index % 3 === 0) return "zoom";
  if (index % 3 === 1) return "slide";
  return "crossfade";
}

function resolvePreviewTransition(
  scene: StickySceneBlock | null | undefined,
  previousScene: StickySceneBlock | null | undefined,
  sceneIndex: number,
  sceneMediaUrl?: string | null,
  previousMediaUrl?: string | null,
  autoSmartEnabled = true,
): SceneTransitionMode {
  const requested = scene?.options?.transition ?? "auto";
  const smartLinked = arePreviewScenesSmartLinked(
    previousScene,
    scene,
    previousMediaUrl,
    sceneMediaUrl,
  );

  if (requested === "auto") {
    if (!autoSmartEnabled) {
      return fallbackPreviewTransition(sceneIndex);
    }
    return smartLinked ? "smart" : fallbackPreviewTransition(sceneIndex);
  }
  if (requested === "smart") {
    return smartLinked ? "smart" : "crossfade";
  }
  return requested;
}

function transitionModeLabel(mode: SceneTransitionMode) {
  if (mode === "auto") return "auto";
  if (mode === "smart") return "smart";
  if (mode === "zoom") return "zoom";
  if (mode === "slide") return "slide";
  return "crossfade";
}

function smartReasonLabel(reason: PreviewSmartLinkReason) {
  if (reason === "same_group") return "동일 그룹 ID";
  if (reason === "same_asset") return "동일 assetId";
  if (reason === "same_media_path") return "동일 media path";
  if (reason === "video_included") return "비디오 포함(스마트 제외)";
  if (reason === "missing_scene") return "씬 정보 없음";
  return "다른 미디어";
}

type PlayMediaCssVars = React.CSSProperties & {
  "--mag-play-pan-from-x"?: string;
  "--mag-play-pan-from-y"?: string;
  "--mag-play-pan-to-x"?: string;
  "--mag-play-pan-to-y"?: string;
  "--mag-play-pan-from-shift-x"?: string;
  "--mag-play-pan-from-shift-y"?: string;
  "--mag-play-pan-to-shift-x"?: string;
  "--mag-play-pan-to-shift-y"?: string;
  "--mag-play-pan-from-scale"?: string;
  "--mag-play-pan-to-scale"?: string;
  "--mag-play-pan-from-tilt"?: string;
  "--mag-play-pan-to-tilt"?: string;
};

interface PlayFrameModel {
  scene: StickySceneBlock | null;
  mediaUrl: string | null;
  mediaCandidates: string[];
  mediaType: "image" | "video";
  title: string;
  indexLabel: string;
  bodyText: string;
  dimGradient: string;
  mediaStyle?: React.CSSProperties;
}

interface PlayTransitionRow {
  key: string;
  fromKey: string;
  toKey: string;
  fromLabel: string;
  toLabel: string;
  toSceneId?: string;
  requested: SceneTransitionMode;
  resolved: SceneTransitionMode;
  smartLinked: boolean;
  smartReason: PreviewSmartLinkReason;
  triggerMode: SceneTriggerMode;
  smartLinkMode: SceneSmartLinkMode;
  smartGroupId: string;
  panSummary: string;
}

interface ScenePanScope {
  sceneIndex: number;
  sceneCount: number;
}

interface PlayStepEntry {
  stepKey: string;
  pageKey: string;
  page: ArticlePage | null;
  scene: StickySceneBlock | null;
  sceneIndex: number;
  sceneCount: number;
}

interface SamePhotoGroupCandidate {
  mediaKey: string;
  sceneIndexes: number[];
  labels: string[];
}

interface MagazinePageGroup {
  id: string;
  label: string;
  pageKeys: string[];
  transition: SceneTransitionMode;
  triggerMode: SceneTriggerMode;
  panXStart: number;
  panXEnd: number;
  panDirection: ScenePanDirectionMode;
  panDurationMs: number;
}

interface GroupCanonicalMedia {
  mediaUrl: string | null;
  mediaPath: string;
  isSharedAcrossPages: boolean;
}

interface GroupRange {
  startStep: number;
  endStep: number;
}

interface SpreadRowModel {
  key: string;
  slugs: string[];
  kind: "single" | "group";
}

function buildPlayFrameModel(
  page: ArticlePage | null | undefined,
  fallbackMediaUrl?: string | null,
  preferredScene?: StickySceneBlock | null,
): PlayFrameModel {
  const mediaCandidates = collectPreviewMediaCandidates(page);
  const preferredMediaUrl = resolvePreviewMediaUrl(preferredScene?.mediaUrl);
  if (preferredMediaUrl) {
    const existingIndex = mediaCandidates.indexOf(preferredMediaUrl);
    if (existingIndex >= 0) {
      mediaCandidates.splice(existingIndex, 1);
    }
    mediaCandidates.unshift(preferredMediaUrl);
  }
  const fallback = resolvePreviewMediaUrl(fallbackMediaUrl ?? null);
  if (fallback && !mediaCandidates.includes(fallback)) {
    mediaCandidates.push(fallback);
  }
  const mediaUrl = mediaCandidates[0] ?? null;
  const scene =
    preferredScene ??
    page?.scenes.find((item) => resolvePreviewMediaUrl(item.mediaUrl) === mediaUrl) ??
    pickPreviewScene(page);
  const mediaType: "image" | "video" =
    resolveSceneIsVideo(scene, mediaUrl) ? "video" : "image";
  return {
    scene,
    mediaUrl,
    mediaCandidates,
    mediaType,
    title: scene?.title ?? page?.title ?? "",
    indexLabel: scene?.indexLabel ?? "01",
    bodyText: (scene?.captionLines ?? [page?.dek ?? ""]).filter(Boolean).join("\n"),
    dimGradient: buildDimGradient(scene?.options?.scrim),
    mediaStyle: page?.coverPlacement ? toCoverMediaStyle(page.coverPlacement) : undefined,
  };
}

function resolvePlayMediaPanStyle({
  sceneOptions,
  sceneIndex,
  sceneCount,
  isWideImage,
  imageAspectRatio,
  viewportAspectRatio,
  panSpeed,
  fallbackDurationMs,
  animatePan,
  preferVerticalPan,
  lockedProgress,
  panProgressOverride,
}: {
  sceneOptions?: StickySceneBlock["options"];
  sceneIndex: number;
  sceneCount: number;
  isWideImage: boolean;
  imageAspectRatio?: number;
  viewportAspectRatio?: number;
  panSpeed: number;
  fallbackDurationMs: number;
  animatePan: boolean;
  preferVerticalPan: boolean;
  lockedProgress?: number | null;
  panProgressOverride?: number | null;
}) {
  const safePanSpeed = clamp(
    Number.isFinite(panSpeed) ? panSpeed : 1,
    PLAY_PAN_SPEED_MIN,
    PLAY_PAN_SPEED_MAX,
  );
  const panSegment = resolveScenePanSegment({
    options: sceneOptions,
    sceneIndex,
    sceneCount,
    isWideImage,
  });
  const fromProgress = clamp(0.5 - 0.5 * safePanSpeed, 0, 1);
  const toProgress = clamp(0.5 + 0.5 * safePanSpeed, 0, 1);
  const useCinematicHorizontalPan = sceneCount > 1 && isWideImage;
  const fromRawX = useCinematicHorizontalPan
    ? panSegment.fromX
    : interpolatePanX(panSegment, fromProgress);
  const toRawX = useCinematicHorizontalPan
    ? panSegment.toX
    : interpolatePanX(panSegment, toProgress);
  const fromFocusX = useCinematicHorizontalPan
    ? mapPanXToPercent(fromRawX, panSegment.axisMin, panSegment.axisMax)
    : preferVerticalPan
      ? 50
      : mapPanXToPercent(fromRawX, panSegment.axisMin, panSegment.axisMax);
  const toFocusX = useCinematicHorizontalPan
    ? mapPanXToPercent(toRawX, panSegment.axisMin, panSegment.axisMax)
    : preferVerticalPan
      ? 50
      : mapPanXToPercent(toRawX, panSegment.axisMin, panSegment.axisMax);
  const fromX = focusPercentToCoverObjectPositionX(
    fromFocusX,
    imageAspectRatio,
    viewportAspectRatio,
  );
  const toX = focusPercentToCoverObjectPositionX(
    toFocusX,
    imageAspectRatio,
    viewportAspectRatio,
  );
  const direction = toRawX >= fromRawX ? 1 : -1;
  const useGroupedVerticalPan = preferVerticalPan && sceneCount > 1 && !useCinematicHorizontalPan;
  const sceneStep = 84 / Math.max(1, sceneCount);
  const segmentedFromY = clamp(8 + sceneStep * sceneIndex, 4, 96);
  const segmentedToY = clamp(8 + sceneStep * (sceneIndex + 1), 4, 96);
  const fromY = useCinematicHorizontalPan
    ? 50
    : useGroupedVerticalPan
    ? segmentedFromY
    : clamp(50 + (isWideImage ? 0 : direction * 1.4), 0, 100);
  const toY = useCinematicHorizontalPan
    ? 50
    : useGroupedVerticalPan
    ? segmentedToY
    : clamp(56 + (isWideImage ? 0 : direction * 1.4), 0, 100);
  const fromShiftX = useCinematicHorizontalPan ? 0 : 0;
  const toShiftX = useCinematicHorizontalPan ? 0 : 0;
  const fromShiftY = useCinematicHorizontalPan
    ? 0
    : useGroupedVerticalPan
    ? clamp(-20 + (sceneIndex / Math.max(1, sceneCount)) * 40, -24, 24)
    : preferVerticalPan
      ? -4
      : 0;
  const toShiftY = useCinematicHorizontalPan
    ? 0
    : useGroupedVerticalPan
    ? clamp(-20 + ((sceneIndex + 1) / Math.max(1, sceneCount)) * 40, -24, 24)
    : preferVerticalPan
      ? 8
      : 0;
  const fromScale = useCinematicHorizontalPan
    ? 1.06
    : useGroupedVerticalPan
      ? 1.15
      : isWideImage
        ? 1.04
        : 1.02;
  const toScale = useCinematicHorizontalPan
    ? 1.1
    : useGroupedVerticalPan
      ? 1.19
      : isWideImage
        ? 1.1
        : 1.06;
  const requestedDurationMs = Math.round(sceneOptions?.panDurationMs ?? fallbackDurationMs);
  const speedDurationFactor = 1 / clamp(safePanSpeed, PLAY_PAN_SPEED_MIN, PLAY_PAN_SPEED_MAX);
  const durationMs = useCinematicHorizontalPan
    ? clamp(Math.round(requestedDurationMs * 0.95 * speedDurationFactor), 900, 6000)
    : useGroupedVerticalPan
    ? clamp(Math.round(requestedDurationMs * 0.52 * speedDurationFactor), 520, 2200)
    : Math.max(SCENE_PAN_DURATION_MIN, requestedDurationMs);
  const panEasing = useCinematicHorizontalPan
    ? "cubic-bezier(0.22, 0.61, 0.36, 1)"
    : useGroupedVerticalPan
      ? "ease-out"
      : "linear";
  const forcedProgress = (() => {
    if (typeof panProgressOverride === "number" && Number.isFinite(panProgressOverride)) {
      return clamp(panProgressOverride, 0, 1);
    }
    if (typeof lockedProgress === "number" && Number.isFinite(lockedProgress)) {
      return clamp(lockedProgress, 0, 1);
    }
    return null;
  })();

  if (forcedProgress !== null) {
    const currentFocusX = fromFocusX + (toFocusX - fromFocusX) * forcedProgress;
    const currentX = focusPercentToCoverObjectPositionX(
      currentFocusX,
      imageAspectRatio,
      viewportAspectRatio,
    );
    const currentY = fromY + (toY - fromY) * forcedProgress;
    const currentShiftX = fromShiftX + (toShiftX - fromShiftX) * forcedProgress;
    const currentShiftY = fromShiftY + (toShiftY - fromShiftY) * forcedProgress;
    const currentScale = fromScale + (toScale - fromScale) * forcedProgress;
    return {
      objectPosition: `${currentX.toFixed(2)}% ${currentY.toFixed(2)}%`,
      transform: `translate3d(${currentShiftX.toFixed(2)}%, ${currentShiftY.toFixed(2)}%, 0) scale(${currentScale.toFixed(3)})`,
      transformOrigin: `${currentX.toFixed(2)}% ${currentY.toFixed(2)}%`,
      willChange: "transform, object-position",
    };
  }

  const style: PlayMediaCssVars = {
    "--mag-play-pan-from-x": `${fromX.toFixed(2)}%`,
    "--mag-play-pan-from-y": `${fromY.toFixed(2)}%`,
    "--mag-play-pan-to-x": `${toX.toFixed(2)}%`,
    "--mag-play-pan-to-y": `${toY.toFixed(2)}%`,
    "--mag-play-pan-from-shift-x": `${fromShiftX.toFixed(2)}%`,
    "--mag-play-pan-from-shift-y": `${fromShiftY.toFixed(2)}%`,
    "--mag-play-pan-to-shift-x": `${toShiftX.toFixed(2)}%`,
    "--mag-play-pan-to-shift-y": `${toShiftY.toFixed(2)}%`,
    "--mag-play-pan-from-scale": fromScale.toFixed(3),
    "--mag-play-pan-to-scale": toScale.toFixed(3),
    objectPosition: `${fromX.toFixed(2)}% ${fromY.toFixed(2)}%`,
    transform: `translate3d(${fromShiftX.toFixed(2)}%, ${fromShiftY.toFixed(2)}%, 0) scale(${fromScale.toFixed(3)})`,
    transformOrigin: `${fromX.toFixed(2)}% ${fromY.toFixed(2)}%`,
    willChange: "transform, object-position",
    animation: animatePan ? `magPlayMediaPan ${durationMs}ms ${panEasing} both` : undefined,
  };

  return style;
}

function resolveSceneFocusPercent({
  sceneOptions,
  sceneIndex,
  sceneCount,
}: {
  sceneOptions?: StickySceneBlock["options"];
  sceneIndex: number;
  sceneCount: number;
}) {
  const segment = resolveScenePanSegment({
    options: sceneOptions,
    sceneIndex,
    sceneCount: Math.max(1, sceneCount),
    isWideImage: true,
  });
  const centerRaw = interpolatePanX(segment, 0.5);
  return mapPanXToPercent(centerRaw, SCENE_PAN_X_MIN, SCENE_PAN_X_MAX);
}

function resolvePrototypeTripodFocusPercent(
  sceneIndex: number,
  sceneCount: number,
  startPercent = 14,
  endPercent = 86,
  centerPercent?: number,
) {
  const safeCount = Math.max(1, Math.round(sceneCount));
  const safeIndex = clamp(Math.round(sceneIndex), 0, safeCount - 1);
  const safeStart = clamp(startPercent, 0, 100);
  const safeEnd = clamp(endPercent, 0, 100);
  const safeCenter = Number.isFinite(centerPercent) ? clamp(Number(centerPercent), 0, 100) : (safeStart + safeEnd) / 2;
  if (safeCount === 1) return (safeStart + safeEnd) / 2;
  if (safeCount === 2) return safeIndex === 0 ? safeStart : safeEnd;
  if (safeCount === 3) {
    if (safeIndex === 0) return safeStart;
    if (safeIndex === 1) return safeCenter;
    return safeEnd;
  }
  const ratio = safeCount <= 1 ? 0 : safeIndex / (safeCount - 1);
  return clamp(safeStart + (safeEnd - safeStart) * ratio, 0, 100);
}

function formatScenePanRuleSummary(
  scene: StickySceneBlock | null | undefined,
  sceneIndex: number,
  sceneCount: number,
) {
  const segment = resolveScenePanSegment({
    options: scene?.options,
    sceneIndex,
    sceneCount,
    isWideImage: true,
  });
  const from = segment.fromX.toFixed(0);
  const to = segment.toX.toFixed(0);
  const directionLabel =
    segment.resolvedDirection === "alternate"
      ? "왕복"
      : segment.resolvedDirection === "reverse"
        ? "역방향"
        : "정방향";
  return `x:${from}→${to} · ${directionLabel} · ${segment.durationMs}ms`;
}

function resolvePanScopeForScene(
  scenes: Array<StickySceneBlock | null | undefined>,
  index: number,
): ScenePanScope {
  const safeIndex = clamp(index, 0, Math.max(0, scenes.length - 1));
  if (scenes.length <= 1) {
    return {
      sceneIndex: 0,
      sceneCount: 1,
    };
  }

  let start = safeIndex;
  while (start > 0 && arePreviewScenesSmartLinked(scenes[start - 1], scenes[start])) {
    start -= 1;
  }
  let end = safeIndex;
  while (end + 1 < scenes.length && arePreviewScenesSmartLinked(scenes[end], scenes[end + 1])) {
    end += 1;
  }

  return {
    sceneIndex: safeIndex - start,
    sceneCount: Math.max(1, end - start + 1),
  };
}

interface StickySceneGroupRun {
  groupOrder: number;
  startIndex: number;
  endIndex: number;
  sceneIndexes: number[];
}

function resolveStickySceneGroupRuns(
  scenes: Array<StickySceneBlock | null | undefined>,
): StickySceneGroupRun[] {
  if (scenes.length === 0) return [];
  const runs: StickySceneGroupRun[] = [];
  let start = 0;
  let groupOrder = 1;

  const pushRun = (end: number) => {
    const safeEnd = Math.max(start, end);
    const indexes: number[] = [];
    for (let index = start; index <= safeEnd; index += 1) {
      indexes.push(index);
    }
    runs.push({
      groupOrder,
      startIndex: start,
      endIndex: safeEnd,
      sceneIndexes: indexes,
    });
    groupOrder += 1;
  };

  for (let index = 1; index < scenes.length; index += 1) {
    if (!arePreviewScenesSmartLinked(scenes[index - 1], scenes[index])) {
      pushRun(index - 1);
      start = index;
    }
  }
  pushRun(scenes.length - 1);
  return runs;
}

function resolveStickySceneMediaGroupKey(scene: StickySceneBlock | null | undefined) {
  if (!scene) return "";
  if (scene.mediaType === "video" || isLikelyVideoUrl(scene.mediaUrl)) return "";
  if (scene.assetId?.trim()) return `asset:${scene.assetId.trim()}`;
  const mediaPath = normalizePreviewMediaPath(scene.mediaUrl);
  if (mediaPath) {
    return `path:${mediaPath}`;
  }
  const fileName = (scene.mediaUrl ?? "").split("/").pop()?.split("?")[0]?.split("#")[0]?.trim().toLowerCase() ?? "";
  if (fileName) {
    return `file:${fileName}`;
  }
  return "";
}

function hasPreviewMedia(page: ArticlePage | null | undefined) {
  return collectPreviewMediaCandidates(page).length > 0;
}

function createSceneId() {
  const generated = globalThis.crypto?.randomUUID?.();
  if (generated) return generated;
  return `scene_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeIndexLabel(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "01";
  return trimmed.slice(0, 8);
}

function normalizeCaptionLines(input: string[]) {
  const normalized = input
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4);
  return normalized.length > 0 ? normalized : [DEFAULT_SCENE_CAPTION];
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

function normalizeScrollStepJump(value: unknown, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.round(clamp(value, PLAY_SCROLL_STEP_JUMP_MIN, PLAY_SCROLL_STEP_JUMP_MAX));
}

function parseFiniteNumber(value: string, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return parsed;
}

function buildSceneDraft(
  scene: StickySceneBlock | null | undefined,
  page: ArticlePage,
  fallbackOrder: number,
): SceneEditorDraft {
  const mediaUrl = resolvePreviewMediaUrl(scene?.mediaUrl) ?? page.firstImageUrl ?? "";
  const mediaType: SceneEditorDraft["mediaType"] =
    scene?.mediaType === "video" || isLikelyVideoUrl(mediaUrl) ? "video" : "image";
  const draftLines = scene?.captionLines?.length
    ? scene.captionLines
    : page.dek
      ? [page.dek]
      : [DEFAULT_SCENE_CAPTION];
  return {
    id: scene?.id || createSceneId(),
    indexLabel: normalizeIndexLabel(scene?.indexLabel || `${fallbackOrder + 1}`.padStart(2, "0")),
    title: scene?.title || page.title,
    captionLines: [...draftLines, "", "", ""].slice(0, 4),
    assetId: resolveSceneAssetId(
      scene?.assetId,
      mediaUrl || page.firstImageUrl || "",
      `${page.slug}-${fallbackOrder + 1}`,
    ),
    mediaType,
    mediaUrl,
    mediaAlt: scene?.mediaAlt || page.title,
    scrim: scene?.options?.scrim ?? "medium",
    align: scene?.options?.align ?? "left",
    tone: scene?.options?.tone ?? "neutral",
    transition: scene?.options?.transition ?? "auto",
    triggerMode: scene?.options?.triggerMode ?? "scroll",
    touchSwipeDistance: normalizeTouchSwipeDistance(scene?.options?.touchSwipeDistance, 120),
    smartLinkMode: scene?.options?.smartLinkMode ?? "auto",
    smartGroupId: normalizeSmartGroupId(scene?.options?.smartGroupId),
    panXStart: normalizePanX(scene?.options?.panXStart, 0),
    panXEnd: normalizePanX(scene?.options?.panXEnd, 500),
    panDirection: scene?.options?.panDirection ?? "auto",
    panDurationMs: normalizePanDuration(scene?.options?.panDurationMs, 3200),
  };
}

/** Map scrim label → DIM_LEVELS index for proper gradient */
function scrimToDimIndex(scrim?: string): number {
  if (scrim === "weak") return 0;
  if (scrim === "strong") return 4;
  return 2; // medium → DIM_LEVELS[2]
}

/** Build the exact same gradient as ArticleFramesScreen MobilePreview */
function buildDimGradient(scrim?: string): string {
  const idx = scrimToDimIndex(scrim);
  const bottomOpacity = DIM_LEVELS[idx]?.opacity ?? 0.58;
  const middleOpacity = Math.max(0, bottomOpacity - 0.28);
  return `linear-gradient(to bottom, rgba(5, 5, 5, 0) 0%, rgba(5, 5, 5, 0) 56%, rgba(5, 5, 5, ${middleOpacity}) 74%, rgba(5, 5, 5, ${bottomOpacity}) 100%)`;
}

/** Extract heading text from blocks */
function firstHeadingText(blocks: AnyBlock[]): string | null {
  for (const b of blocks) {
    if (b.type === "heading") return b.text;
  }
  return null;
}

/* ── SVG Icons (reuse from ArticleFramesScreen) ── */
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

function PrototypeFlowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.6" y="1.6" width="3.2" height="3.2" rx="0.8" />
      <rect x="9.2" y="1.6" width="3.2" height="3.2" rx="0.8" />
      <rect x="5.4" y="9.2" width="3.2" height="3.2" rx="0.8" />
      <path d="M4.8 3.2h4.4M7 4.8v4.4" />
    </svg>
  );
}

function SafePreviewMedia({
  src,
  srcCandidates,
  isVideo,
  mediaClassName,
  fallbackClassName,
  mediaStyle,
}: {
  src: string | null;
  srcCandidates?: string[];
  isVideo: boolean;
  mediaClassName: string;
  fallbackClassName: string;
  mediaStyle?: React.CSSProperties;
}) {
  const candidates = (srcCandidates ?? []).filter(Boolean);
  const initialCandidate = candidates[0] ?? src;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(() => isPreviewMediaReady(initialCandidate));
  const [candidateIndex, setCandidateIndex] = useState(0);
  const activeSrc = candidates[candidateIndex] ?? src;
  const baseMediaStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    display: "block",
    objectFit: "cover",
    objectPosition: "50% 50%",
  };

  useEffect(() => {
    setFailed(false);
    setCandidateIndex(0);
    setReady(isPreviewMediaReady(candidates[0] ?? src));
  }, [isVideo, src, candidates.join("|")]);

  const canRenderMedia = Boolean(activeSrc) && !failed;
  const moveToNextCandidate = () => {
    if (candidateIndex + 1 < candidates.length) {
      const nextSrc = candidates[candidateIndex + 1] ?? null;
      setCandidateIndex(candidateIndex + 1);
      setReady(isPreviewMediaReady(nextSrc));
      return;
    }
    setFailed(true);
  };
  const handleMediaReady = () => {
    markPreviewMediaReady(activeSrc);
    setReady(true);
  };

  if (isVideo) {
    return (
      <>
        <div className={fallbackClassName} />
        {canRenderMedia ? (
          <video
            src={activeSrc ?? undefined}
            autoPlay
            loop
            muted
            playsInline
            className={mediaClassName}
            style={{ ...baseMediaStyle, ...mediaStyle, opacity: ready ? 1 : 0 }}
            onLoadedData={handleMediaReady}
            onError={moveToNextCandidate}
          />
        ) : null}
      </>
    );
  }

  return (
    <>
      <div className={fallbackClassName} />
      {canRenderMedia ? (
        <img
          className={mediaClassName}
          src={activeSrc ?? undefined}
          alt=""
          style={{ ...baseMediaStyle, ...mediaStyle, opacity: ready ? 1 : 0 }}
          onLoad={handleMediaReady}
          onError={moveToNextCandidate}
        />
      ) : null}
    </>
  );
}

/* ── Mobile Device Preview (matching ArticleFramesScreen) ── */
function MobileDevicePreview({
  page,
  device,
  scale,
  fallbackMediaUrl,
}: {
  page: ArticlePage | null;
  device: DeviceSpec;
  scale: number;
  fallbackMediaUrl?: string | null;
}) {
  const mediaCandidates = collectPreviewMediaCandidates(page);
  const resolvedFallback = resolvePreviewMediaUrl(fallbackMediaUrl ?? null);
  if (resolvedFallback && !mediaCandidates.includes(resolvedFallback)) {
    mediaCandidates.push(resolvedFallback);
  }
  const bgUrl = mediaCandidates[0] ?? null;
  const sc = page?.scenes.find((scene) => resolvePreviewMediaUrl(scene.mediaUrl) === bgUrl) ?? pickPreviewScene(page);
  const isVideo = resolveSceneIsVideo(sc, bgUrl);
  const dimGradient = buildDimGradient(sc?.options?.scrim);
  const title = sc?.title ?? page?.title ?? "";
  const indexLabel = sc?.indexLabel ?? "01";
  const bodyText = (sc?.captionLines ?? [page?.dek ?? ""]).filter(Boolean).join("\n");
  const mediaStyle = page?.coverPlacement ? toCoverMediaStyle(page.coverPlacement) : undefined;
  const fitScale = Math.min(device.width / 420, device.height / 912);
  const appliedScale = Math.max(0.2, fitScale * scale);
  const viewportWidth = Math.round(420 * appliedScale);
  const viewportHeight = Math.round(912 * appliedScale);

  return (
    <div className="mag-id-device-shell">
      <div className="mag-id-device-viewport" style={{ width: viewportWidth, height: viewportHeight }}>
        <div
          className="admin-magazine-preview-device mag-id-device-preview-device"
          style={{
            width: 420,
            height: 912,
            transform: `scale(${appliedScale})`,
            transformOrigin: "top left",
          }}
        >
          <SafePreviewMedia
            src={bgUrl}
            srcCandidates={mediaCandidates}
            isVideo={isVideo}
            mediaClassName="admin-magazine-bg-media"
            fallbackClassName="admin-magazine-bg-fallback"
            mediaStyle={mediaStyle}
          />
          <div className="admin-magazine-dim-layer" style={{ background: dimGradient }} />
          <div className="admin-magazine-frame-badge">{page?.status ?? "draft"}</div>
          <div className="admin-magazine-header">
            <div className="admin-magazine-header-icon" style={{ left: 24, top: 20 }}><HamburgerIcon /></div>
            <div className="admin-magazine-logo">Art&#233;</div>
            <div className="admin-magazine-header-icon" style={{ right: 68, top: 20 }}><ShareIcon /></div>
            <div className="admin-magazine-header-icon" style={{ right: 24, top: 20 }}><BookmarkIcon /></div>
          </div>
          <div className="admin-magazine-content-frame">
            <div className="admin-magazine-title-row">
              <span className="admin-magazine-title-number">{indexLabel}</span>
              <span className="admin-magazine-title-text">{title || "Title"}</span>
            </div>
            <div className="admin-magazine-divider" />
            <p className="admin-magazine-body-text">{bodyText || "본문 텍스트를 입력하세요."}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileLiveMagazinePreview({
  slug,
  device,
  scale,
}: {
  slug: string;
  device: DeviceSpec;
  scale: number;
}) {
  const fitScale = Math.min(device.width / 420, device.height / 912);
  const appliedScale = Math.max(0.2, fitScale * scale);
  const viewportWidth = Math.round(420 * appliedScale);
  const viewportHeight = Math.round(912 * appliedScale);
  const src = `/magazines/${encodeURIComponent(slug)}`;

  return (
    <div className="mag-id-device-shell">
      <div className="mag-id-device-viewport" style={{ width: viewportWidth, height: viewportHeight }}>
        <div
          className="mag-id-live-device-frame"
          style={{
            width: 420,
            height: 912,
            transform: `scale(${appliedScale})`,
            transformOrigin: "top left",
          }}
        >
          <iframe
            src={src}
            title="완성본 매거진 미리보기"
            className="mag-id-live-device-iframe"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}

type PlayStepCssVars = React.CSSProperties & {
  "--mag-play-step-ms"?: string;
  "--mag-play-ms-frame"?: string;
  "--mag-play-ms-crossfade"?: string;
  "--mag-play-ms-slide"?: string;
  "--mag-play-ms-smart"?: string;
  "--mag-play-ms-dim"?: string;
  "--mag-play-ms-text"?: string;
};

function AnimatedMagazinePlayStep({
  currentPage,
  previousPage,
  currentSceneOverride,
  previousSceneOverride,
  stepIndex,
  panSceneIndex,
  panSceneCount,
  previousPanSceneIndex,
  previousPanSceneCount,
  transitionMode,
  device,
  scale,
  fallbackMediaUrl,
  panSpeed,
  stepDurationMs,
  imageAspectRatioByUrl,
  animatePan,
  preferVerticalPan,
  interactionMode,
  panProgressOverride,
  prototypeCinematicMode,
  prototypeTripodIndex,
  prototypeTripodPrevIndex,
  prototypeTripodCount,
  prototypeTripodStartPercent,
  prototypeTripodCenterPercent,
  prototypeTripodEndPercent,
  prototypeTripodUseCurrentFrame,
}: {
  currentPage: ArticlePage | null;
  previousPage: ArticlePage | null;
  currentSceneOverride?: StickySceneBlock | null;
  previousSceneOverride?: StickySceneBlock | null;
  stepIndex: number;
  panSceneIndex: number;
  panSceneCount: number;
  previousPanSceneIndex?: number;
  previousPanSceneCount?: number;
  transitionMode: SceneTransitionMode;
  device: DeviceSpec;
  scale: number;
  fallbackMediaUrl?: string | null;
  panSpeed: number;
  stepDurationMs: number;
  imageAspectRatioByUrl: Record<string, number>;
  animatePan: boolean;
  preferVerticalPan: boolean;
  interactionMode: PlayInteractionMode;
  panProgressOverride?: number | null;
  prototypeCinematicMode?: boolean;
  prototypeTripodIndex?: number;
  prototypeTripodPrevIndex?: number;
  prototypeTripodCount?: number;
  prototypeTripodStartPercent?: number;
  prototypeTripodCenterPercent?: number;
  prototypeTripodEndPercent?: number;
  prototypeTripodUseCurrentFrame?: boolean;
}) {
  const previousFrame = buildPlayFrameModel(previousPage, fallbackMediaUrl, previousSceneOverride);
  const currentFallbackMediaUrl = previousFrame.mediaUrl ?? fallbackMediaUrl ?? null;
  const currentFrame = buildPlayFrameModel(currentPage, currentFallbackMediaUrl, currentSceneOverride);
  const smartLinked = arePreviewScenesSmartLinked(
    previousFrame.scene,
    currentFrame.scene,
    previousFrame.mediaUrl,
    currentFrame.mediaUrl,
  );
  const currentMediaPath = normalizePreviewMediaPath(
    currentFrame.mediaUrl ?? currentFrame.scene?.mediaUrl,
  );
  const previousMediaPath = normalizePreviewMediaPath(
    previousFrame.mediaUrl ?? previousFrame.scene?.mediaUrl,
  );
  const sameMedia = Boolean(currentMediaPath) && currentMediaPath === previousMediaPath;
  const hasPrototypeTripodFlow = Boolean(
    prototypeCinematicMode
      && (sameMedia || prototypeTripodUseCurrentFrame)
      && currentFrame.mediaType === "image"
      && previousFrame.mediaType === "image"
      && Number.isFinite(prototypeTripodCount)
      && (prototypeTripodCount ?? 0) > 1,
  );
  const hasLinkedPanScope =
    Math.max(
      Math.max(1, panSceneCount),
      Math.max(1, previousPanSceneCount ?? panSceneCount),
    ) > 1;
  const canUseLinkedPanFlow =
    smartLinked
    && currentFrame.mediaType === "image"
    && previousFrame.mediaType === "image"
    && hasLinkedPanScope;
  const sameMediaSmartLinked = transitionMode === "smart" && smartLinked && sameMedia;
  const isScrollStepMode = interactionMode === "scroll";
  const useSingleLayerSmart = hasPrototypeTripodFlow || canUseLinkedPanFlow || sameMediaSmartLinked;
  const currentAspectRatio = currentFrame.mediaUrl
    ? imageAspectRatioByUrl[currentFrame.mediaUrl]
    : undefined;
  const isWideCurrentImage =
    (typeof currentAspectRatio === "number" && currentAspectRatio >= 1.2)
    || (isScrollStepMode && panSceneCount > 1);
  const resolvedPanSceneCount = Math.max(1, panSceneCount);
  const resolvedPanSceneIndex = clamp(panSceneIndex, 0, Math.max(0, resolvedPanSceneCount - 1));
  const resolvedPreviousPanSceneCount = Math.max(1, previousPanSceneCount ?? panSceneCount);
  const fallbackPreviousPanSceneIndex = resolvedPanSceneIndex > 0
    ? resolvedPanSceneIndex - 1
    : 0;
  const resolvedPreviousPanSceneIndex = clamp(
    typeof previousPanSceneIndex === "number" && Number.isFinite(previousPanSceneIndex)
      ? previousPanSceneIndex
      : fallbackPreviousPanSceneIndex,
    0,
    Math.max(0, resolvedPreviousPanSceneCount - 1),
  );
  const linkedCinematicPanStyle = (() => {
    const canUseLinkedPan = (hasPrototypeTripodFlow || canUseLinkedPanFlow)
      && Boolean(currentFrame.mediaUrl)
      && (prototypeCinematicMode ? true : isWideCurrentImage);
    if (!canUseLinkedPan) return undefined;
    const sceneOptions = currentFrame.scene?.options ?? previousFrame.scene?.options;
    const prototypeCount = Math.max(2, Math.round(prototypeTripodCount ?? resolvedPanSceneCount));
    const prototypeIndex = clamp(
      Math.round(
        Number.isFinite(prototypeTripodIndex) ? (prototypeTripodIndex as number) : resolvedPanSceneIndex,
      ),
      0,
      prototypeCount - 1,
    );
    const prototypePrevIndex = clamp(
      Math.round(
        Number.isFinite(prototypeTripodPrevIndex)
          ? (prototypeTripodPrevIndex as number)
          : Math.max(0, prototypeIndex - 1),
      ),
      0,
      prototypeCount - 1,
    );
    const fromFocusX = prototypeCinematicMode
      ? resolvePrototypeTripodFocusPercent(
          prototypePrevIndex,
          prototypeCount,
          prototypeTripodStartPercent,
          prototypeTripodEndPercent,
          prototypeTripodCenterPercent,
        )
      : resolveSceneFocusPercent({
          sceneOptions,
          sceneIndex: resolvedPreviousPanSceneIndex,
          sceneCount: resolvedPreviousPanSceneCount,
        });
    const toFocusX = prototypeCinematicMode
      ? resolvePrototypeTripodFocusPercent(
          prototypeIndex,
          prototypeCount,
          prototypeTripodStartPercent,
          prototypeTripodEndPercent,
          prototypeTripodCenterPercent,
        )
      : resolveSceneFocusPercent({
          sceneOptions,
          sceneIndex: resolvedPanSceneIndex,
          sceneCount: resolvedPanSceneCount,
        });
    const fromX = focusPercentToCoverObjectPositionX(
      fromFocusX,
      currentAspectRatio,
      PROTOTYPE_VIEWPORT_ASPECT,
    );
    const toX = focusPercentToCoverObjectPositionX(
      toFocusX,
      currentAspectRatio,
      PROTOTYPE_VIEWPORT_ASPECT,
    );
    const safePanSpeed = clamp(
      Number.isFinite(panSpeed) ? panSpeed : 1,
      PLAY_PAN_SPEED_MIN,
      PLAY_PAN_SPEED_MAX,
    );
    const requestedDurationMs = Math.round(sceneOptions?.panDurationMs ?? stepDurationMs);
    const durationMs = clamp(
      Math.round(requestedDurationMs * (prototypeCinematicMode ? 1.06 : 0.92) * (1 / safePanSpeed)),
      prototypeCinematicMode ? 1100 : 900,
      prototypeCinematicMode ? 7600 : 6200,
    );
    const fromScale = 1.08;
    const toScale = 1.08;
    const fromTiltDeg = clamp(((fromFocusX - 50) / 50) * 0.9, -1.0, 1.0);
    const toTiltDeg = clamp(((toFocusX - 50) / 50) * 0.9, -1.0, 1.0);
    if (typeof panProgressOverride === "number" && Number.isFinite(panProgressOverride)) {
      const progress = clamp(panProgressOverride, 0, 1);
      const currentFocusX = fromFocusX + (toFocusX - fromFocusX) * progress;
      const currentX = focusPercentToCoverObjectPositionX(
        currentFocusX,
        currentAspectRatio,
        PROTOTYPE_VIEWPORT_ASPECT,
      );
      const currentScale = fromScale + (toScale - fromScale) * progress;
      return {
        objectPosition: `${currentX.toFixed(2)}% 50%`,
        transform: `translate3d(0, 0, 0) scale(${currentScale.toFixed(3)}) rotate(${(fromTiltDeg + (toTiltDeg - fromTiltDeg) * progress).toFixed(3)}deg)`,
        transformOrigin: `${currentX.toFixed(2)}% 50%`,
        willChange: "transform, object-position",
      } as React.CSSProperties;
    }
    const initialX = animatePan ? fromX : toX;
    const initialScale = animatePan ? fromScale : toScale;
    const style: PlayMediaCssVars = {
      "--mag-play-pan-from-x": `${fromX.toFixed(2)}%`,
      "--mag-play-pan-from-y": "50%",
      "--mag-play-pan-to-x": `${toX.toFixed(2)}%`,
      "--mag-play-pan-to-y": "50%",
      "--mag-play-pan-from-shift-x": "0%",
      "--mag-play-pan-from-shift-y": "0%",
      "--mag-play-pan-to-shift-x": "0%",
      "--mag-play-pan-to-shift-y": "0%",
      "--mag-play-pan-from-scale": fromScale.toFixed(3),
      "--mag-play-pan-to-scale": toScale.toFixed(3),
      "--mag-play-pan-from-tilt": `${fromTiltDeg.toFixed(3)}deg`,
      "--mag-play-pan-to-tilt": `${toTiltDeg.toFixed(3)}deg`,
      objectPosition: `${initialX.toFixed(2)}% 50%`,
      transform: `translate3d(0, 0, 0) scale(${initialScale.toFixed(3)}) rotate(${(animatePan ? fromTiltDeg : toTiltDeg).toFixed(3)}deg)`,
      transformOrigin: `${initialX.toFixed(2)}% 50%`,
      willChange: "transform, object-position",
      animation: animatePan
        ? `magPlayMediaPan ${durationMs}ms cubic-bezier(0.22, 0.61, 0.36, 1) both`
        : undefined,
    };
    return style;
  })();
  const currentPanStyle =
    currentFrame.mediaType === "image" && currentFrame.mediaUrl
      ? linkedCinematicPanStyle ?? resolvePlayMediaPanStyle({
          sceneOptions: currentFrame.scene?.options,
          sceneIndex: panSceneIndex,
          sceneCount: Math.max(1, panSceneCount),
          isWideImage: isWideCurrentImage,
          imageAspectRatio: currentAspectRatio,
          viewportAspectRatio: PROTOTYPE_VIEWPORT_ASPECT,
          panSpeed,
          fallbackDurationMs: stepDurationMs,
          animatePan,
          preferVerticalPan,
          lockedProgress: null,
          panProgressOverride,
        })
      : undefined;

  const currentMediaStyle: React.CSSProperties | undefined = {
    ...(currentFrame.mediaStyle ?? {}),
    ...(currentPanStyle ?? {}),
  };
  const previousMediaStyle: React.CSSProperties | undefined = previousFrame.mediaStyle
    ? { ...previousFrame.mediaStyle }
    : undefined;

  const fitScale = Math.min(device.width / 420, device.height / 912);
  const appliedScale = Math.max(0.2, fitScale * scale);
  const viewportWidth = Math.round(420 * appliedScale);
  const viewportHeight = Math.round(912 * appliedScale);
  const isScrollDriven =
    typeof panProgressOverride === "number" && Number.isFinite(panProgressOverride);
  const scrollProgress = isScrollDriven
    ? clamp(Number(panProgressOverride ?? 0), 0, 1)
    : 1;
  const effectiveTransitionMode: SceneTransitionMode =
    prototypeCinematicMode && (hasPrototypeTripodFlow || canUseLinkedPanFlow)
      ? "smart"
      : transitionMode;
  const playStepClassName = `mag-id-play-step is-${effectiveTransitionMode}${useSingleLayerSmart ? " is-same-media" : ""}${isScrollDriven ? " is-scroll-driven" : ""}`;
  const previousLayerStyle: React.CSSProperties | undefined = isScrollDriven
    ? {
        opacity: useSingleLayerSmart ? 0 : clamp(1 - scrollProgress, 0, 1),
        filter: `blur(${(1 - scrollProgress) * 0.3}px)`,
      }
    : undefined;
  const currentLayerStyle: React.CSSProperties | undefined = isScrollDriven
    ? {
        opacity: useSingleLayerSmart ? 1 : clamp(0.2 + scrollProgress * 0.8, 0.2, 1),
        transform: `translate3d(0, ${(1 - scrollProgress) * 1.8}px, 0)`,
      }
    : undefined;
  const previousContentStyle: React.CSSProperties | undefined = isScrollDriven
    ? {
        opacity: useSingleLayerSmart ? 0 : clamp(1 - scrollProgress, 0, 1),
        transform: `translate3d(0, ${-10 * scrollProgress}px, 0)`,
      }
    : undefined;
  const currentContentStyle: React.CSSProperties | undefined = isScrollDriven
    ? {
        opacity: clamp(0.2 + scrollProgress * 0.8, 0.2, 1),
        transform: `translate3d(0, ${10 * (1 - scrollProgress)}px, 0)`,
      }
    : undefined;
  const frameMs = Math.max(280, Math.round(stepDurationMs * 0.24));
  const crossfadeMs = Math.max(560, Math.round(stepDurationMs * 0.52));
  const slideMs = Math.max(520, Math.round(stepDurationMs * 0.5));
  const smartMs = Math.max(620, Math.round(stepDurationMs * 0.56));
  const dimMs = Math.max(280, Math.round(stepDurationMs * 0.24));
  const textMs = Math.max(320, Math.round(stepDurationMs * 0.26));
  const playStepStyle: PlayStepCssVars = {
    "--mag-play-step-ms": `${Math.round(stepDurationMs)}ms`,
    "--mag-play-ms-frame": `${frameMs}ms`,
    "--mag-play-ms-crossfade": `${crossfadeMs}ms`,
    "--mag-play-ms-slide": `${slideMs}ms`,
    "--mag-play-ms-smart": `${smartMs}ms`,
    "--mag-play-ms-dim": `${dimMs}ms`,
    "--mag-play-ms-text": `${textMs}ms`,
  };

  return (
    <div className={playStepClassName} style={playStepStyle}>
      <div className="mag-id-device-shell">
        <div className="mag-id-device-viewport" style={{ width: viewportWidth, height: viewportHeight }}>
          <div
            className="admin-magazine-preview-device mag-id-play-device-stage"
            style={{
              width: 420,
              height: 912,
              transform: `scale(${appliedScale})`,
              transformOrigin: "top left",
            }}
          >
            {!useSingleLayerSmart ? (
              <div className="mag-id-play-layer mag-id-play-layer-prev" style={previousLayerStyle}>
                <SafePreviewMedia
                  src={previousFrame.mediaUrl}
                  srcCandidates={previousFrame.mediaCandidates}
                  isVideo={previousFrame.mediaType === "video"}
                  mediaClassName="admin-magazine-bg-media"
                  fallbackClassName="admin-magazine-bg-fallback"
                  mediaStyle={previousMediaStyle}
                />
              </div>
            ) : null}
            <div className="mag-id-play-layer mag-id-play-layer-current" style={currentLayerStyle}>
              <SafePreviewMedia
                src={currentFrame.mediaUrl}
                srcCandidates={currentFrame.mediaCandidates}
                isVideo={currentFrame.mediaType === "video"}
                mediaClassName="admin-magazine-bg-media"
                fallbackClassName="admin-magazine-bg-fallback"
                mediaStyle={currentMediaStyle}
              />
            </div>
            <div className="admin-magazine-dim-layer mag-id-play-dim-layer" style={{ background: currentFrame.dimGradient }} />
            <div className="admin-magazine-frame-badge">{currentPage?.status ?? "draft"}</div>
            <div className="admin-magazine-header">
              <div className="admin-magazine-header-icon" style={{ left: 24, top: 20 }}><HamburgerIcon /></div>
              <div className="admin-magazine-logo">Art&#233;</div>
              <div className="admin-magazine-header-icon" style={{ right: 68, top: 20 }}><ShareIcon /></div>
              <div className="admin-magazine-header-icon" style={{ right: 24, top: 20 }}><BookmarkIcon /></div>
            </div>
            <div className="admin-magazine-content-frame mag-id-play-content">
              {isScrollDriven ? (
                <div className="mag-id-play-content-scroll">
                  {!useSingleLayerSmart ? (
                    <div className="mag-id-play-content-track is-prev" style={previousContentStyle}>
                      <div className="admin-magazine-title-row">
                        <span className="admin-magazine-title-number">{previousFrame.indexLabel || "01"}</span>
                        <span className="admin-magazine-title-text">{previousFrame.title || "Title"}</span>
                      </div>
                      <div className="admin-magazine-divider" />
                      <p className="admin-magazine-body-text">
                        {previousFrame.bodyText || "본문 텍스트를 입력하세요."}
                      </p>
                    </div>
                  ) : null}
                  <div className="mag-id-play-content-track is-current" style={currentContentStyle}>
                    <div className="admin-magazine-title-row">
                      <span className="admin-magazine-title-number">{currentFrame.indexLabel || "01"}</span>
                      <span className="admin-magazine-title-text">{currentFrame.title || "Title"}</span>
                    </div>
                    <div className="admin-magazine-divider" />
                    <p className="admin-magazine-body-text">
                      {currentFrame.bodyText || "본문 텍스트를 입력하세요."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mag-id-play-content-inner" key={`${currentFrame.indexLabel}:${currentFrame.title}:${stepIndex}`}>
                  <div className="admin-magazine-title-row">
                    <span className="admin-magazine-title-number">{currentFrame.indexLabel || "01"}</span>
                    <span className="admin-magazine-title-text">{currentFrame.title || "Title"}</span>
                  </div>
                  <div className="admin-magazine-divider" />
                  <p className="admin-magazine-body-text">
                    {currentFrame.bodyText || "본문 텍스트를 입력하세요."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Component ──────────────────────────────────── */
export function MagazinesScreen() {
  /* Data */
  const [magazines, setMagazines] = useState<AdminMagazineListItem[]>([]);
  const [selectedMagId, setSelectedMagId] = useState("");
  const [sections, setSections] = useState<MagazineSection[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [maxFrames] = useState(DEFAULT_MAX_FRAMES);
  const [pubArticles, setPubArticles] = useState<AdminArticleListItem[]>([]);
  const [pages, setPages] = useState<Map<string, ArticlePage>>(new Map());

  /* UI */
  const [addSlug, setAddSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("magazine");
  const [workspaceView, setWorkspaceView] = useState<"spread" | "play">("spread");
  const [playIdx, setPlayIdx] = useState(0);
  const [playStepProgress, setPlayStepProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playStepMs, setPlayStepMs] = useState(3200);
  const [playScrollStartStep, setPlayScrollStartStep] = useState(1);
  const [playScrollEndStep, setPlayScrollEndStep] = useState(1);
  const [playScrollStepJump, setPlayScrollStepJump] = useState(1);
  const [playPanSpeed, setPlayPanSpeed] = useState(1);
  const [playInteractionMode, setPlayInteractionMode] = useState<PlayInteractionMode>("auto");
  const [playUseMagazineFullRange, setPlayUseMagazineFullRange] = useState(false);
  const [playAutoSmartEnabled, setPlayAutoSmartEnabled] = useState(true);
  const [differentMediaTransitionDraft, setDifferentMediaTransitionDraft] = useState<SceneTransitionMode>("crossfade");
  const [bulkDifferentMediaApplying, setBulkDifferentMediaApplying] = useState(false);
  const [prototypeVirtualStepIdx, setPrototypeVirtualStepIdx] = useState(0);
  const [prototypePrevDisplayStepIdx, setPrototypePrevDisplayStepIdx] = useState(0);
  const [prototypeActivePoint, setPrototypeActivePoint] = useState<"start" | "center" | "end">("start");
  const [prototypeCameraStops, setPrototypeCameraStops] = useState<2 | 3>(3);
  const [prototypeCameraStartPercent, setPrototypeCameraStartPercent] = useState(14);
  const [prototypeCameraCenterPercent, setPrototypeCameraCenterPercent] = useState(50);
  const [prototypeCameraEndPercent, setPrototypeCameraEndPercent] = useState(86);
  const [prototypeGroupPublishLoading, setPrototypeGroupPublishLoading] = useState(false);
  const [playTransitionSavingKey, setPlayTransitionSavingKey] = useState<string | null>(null);
  const [autoAddStageLoading, setAutoAddStageLoading] = useState(false);
  const [playImageAspectRatioByUrl, setPlayImageAspectRatioByUrl] = useState<Record<string, number>>({});
  const [createTitle, setCreateTitle] = useState("");
  const [createSlug, setCreateSlug] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [selectedPageIdx, setSelectedPageIdx] = useState<number | null>(null);
  const [selectedPageIdxs, setSelectedPageIdxs] = useState<number[]>([]);
  const [pageSelectionAnchorIdx, setPageSelectionAnchorIdx] = useState<number | null>(null);
  const [pageGroups, setPageGroups] = useState<MagazinePageGroup[]>([]);
  const [activePageGroupId, setActivePageGroupId] = useState<string | null>(null);
  const [deviceIdx, setDeviceIdx] = useState(0);
  const [appPreviewVariant, setAppPreviewVariant] = useState<"editor" | "live">("editor");
  const [prototypeDemoOpen, setPrototypeDemoOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [publishConfirmMode, setPublishConfirmMode] = useState<"publish" | "work-preview">("publish");
  const [advancedArticleInspectorOpen, setAdvancedArticleInspectorOpen] = useState(false);
  const [inspectorMode, setInspectorMode] = useState<"cover" | "article">("cover");
  const [publishPreviewIdx, setPublishPreviewIdx] = useState(0);
  const [publishPreviewPlaying, setPublishPreviewPlaying] = useState(false);
  const [publishPreviewInteractionMode, setPublishPreviewInteractionMode] = useState<PlayInteractionMode>("scroll");
  const [coverAssetId, setCoverAssetId] = useState<string | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [coverPreviewAlt, setCoverPreviewAlt] = useState("");
  const [coverTitleDraft, setCoverTitleDraft] = useState("");
  const [coverSubtitleDraft, setCoverSubtitleDraft] = useState("");
  const [coverPlacementDraft, setCoverPlacementDraft] = useState<CoverPlacementDraft>(
    DEFAULT_COVER_PLACEMENT,
  );
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [coverHoldPickerOpen, setCoverHoldPickerOpen] = useState(false);
  const [coverDirty, setCoverDirty] = useState(false);
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverEditorExpanded, setCoverEditorExpanded] = useState(false);
  const [coverStudioOpen, setCoverStudioOpen] = useState(false);
  const [coverStudioIntroEnded, setCoverStudioIntroEnded] = useState(false);
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [sceneDraft, setSceneDraft] = useState<SceneEditorDraft | null>(null);
  const [groupPanStartDraft, setGroupPanStartDraft] = useState(0);
  const [groupPanEndDraft, setGroupPanEndDraft] = useState(500);
  const [groupPanDurationDraft, setGroupPanDurationDraft] = useState(3200);
  const [groupPanDirectionDraft, setGroupPanDirectionDraft] = useState<ScenePanDirectionMode>("forward");
  const [magAnimTransitionDraft, setMagAnimTransitionDraft] = useState<SceneTransitionMode>("smart");
  const [magAnimTriggerDraft, setMagAnimTriggerDraft] = useState<SceneTriggerMode>("scroll");
  const [magAnimPanStartDraft, setMagAnimPanStartDraft] = useState(0);
  const [magAnimPanEndDraft, setMagAnimPanEndDraft] = useState(500);
  const [magAnimPanDurationDraft, setMagAnimPanDurationDraft] = useState(3200);
  const [magAnimPanDirectionDraft, setMagAnimPanDirectionDraft] = useState<ScenePanDirectionMode>("forward");
  const [sceneSaving, setSceneSaving] = useState(false);
  const [pageReloadTick, setPageReloadTick] = useState(0);
  const playTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const publishPreviewTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const publishPreviewLastScrollStepAtRef = useRef(0);
  const publishPreviewScrollLockUntilRef = useRef(0);
  const publishPreviewTouchDragRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
  } | null>(null);
  const playTouchDragRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
  } | null>(null);
  const playLastScrollStepAtRef = useRef(0);
  const playScrollLockUntilRef = useRef(0);
  const prototypeStepLockUntilRef = useRef(0);
  const prototypeSourceDragRef = useRef<{ pointerId: number; point: "start" | "center" | "end" } | null>(null);
  const prototypeSourceFrameRef = useRef<HTMLDivElement | null>(null);
  const [prototypeSourceFrameSize, setPrototypeSourceFrameSize] = useState({ width: 0, height: 0 });
  const prototypeDisplayStepIdxRef = useRef(0);
  const playScrollRangeInitializedRef = useRef(false);
  const spreadRef = useRef<HTMLDivElement>(null);
  const coverPositionRef = useRef<HTMLDivElement>(null);
  const coverHoldPositionRef = useRef<HTMLDivElement>(null);
  const coverCopyPositionRef = useRef<HTMLDivElement>(null);
  const coverInspectorSectionRef = useRef<HTMLDivElement>(null);

  const selectedMag = useMemo(() => magazines.find((m: AdminMagazineListItem) => m.id === selectedMagId) ?? null, [magazines, selectedMagId]);
  const inspectorTargetMode: "cover" | "article" = inspectorMode;
  const inspectorArticleSelectIdx =
    selectedPageIdx !== null
      ? clamp(selectedPageIdx, 0, Math.max(0, slots.length - 1))
      : 0;
  const groupShortcutLabel =
    typeof navigator !== "undefined" && navigator.platform.toLowerCase().includes("mac")
      ? "Cmd+G"
      : "Ctrl+G";
  const normalizedCoverTitle = coverTitleDraft.trim();
  const normalizedCoverSubtitle = coverSubtitleDraft.trim();
  const coverMetaDirty = useMemo(() => {
    if (!selectedMag) return false;
    const currentSubtitle = selectedMag.subtitle ?? "";
    return normalizedCoverTitle !== selectedMag.title || normalizedCoverSubtitle !== currentSubtitle;
  }, [normalizedCoverSubtitle, normalizedCoverTitle, selectedMag]);
  const normalizedCoverPlacement = useMemo(
    () => normalizeCoverPlacement(coverPlacementDraft),
    [coverPlacementDraft],
  );
  const coverHoldPreviewUrl = useMemo(
    () => resolvePreviewMediaUrl(normalizedCoverPlacement.holdMediaUrl),
    [normalizedCoverPlacement.holdMediaUrl],
  );
  const coverMainPreviewUrl = useMemo(
    () => resolvePreviewMediaUrl(coverPreviewUrl),
    [coverPreviewUrl],
  );
  const coverUsesIntroThenHold =
    normalizedCoverPlacement.playbackMode === "intro_then_hold";
  const coverUsesIntroThenLoop =
    normalizedCoverPlacement.playbackMode === "intro_then_loop";
  const coverUsesPhaseMedia = coverUsesIntroThenHold || coverUsesIntroThenLoop;
  const coverPhaseMediaLabel = coverUsesIntroThenLoop ? "인트로 영상" : "유지 화면";
  const coverMainIsVideo =
    normalizedCoverPlacement.mediaType === "video" || isLikelyVideoUrl(coverPreviewUrl);
  const coverHoldIsVideo =
    normalizedCoverPlacement.holdMediaType === "video" || isLikelyVideoUrl(coverHoldPreviewUrl);
  const coverHasHoldMedia = Boolean(coverHoldPreviewUrl);
  const coverLoopVideoReady = Boolean(
    coverMainPreviewUrl && coverMainIsVideo,
  );
  const coverIntroVideoReady = Boolean(
    coverHoldPreviewUrl && coverHoldIsVideo,
  );
  const coverTwoVideoReady = coverIntroVideoReady && coverLoopVideoReady;
  const coverStudioPlaybackUrl =
    coverUsesIntroThenLoop
      ? (coverStudioIntroEnded ? coverMainPreviewUrl : coverHoldPreviewUrl)
      : null;
  const coverStudioPlaybackIsIntro = coverUsesIntroThenLoop && !coverStudioIntroEnded;
  const coverPlacementDirty = useMemo(() => {
    if (!selectedMag) return false;
    return !isSameCoverPlacement(
      normalizeCoverPlacement(selectedMag.coverPlacement),
      normalizedCoverPlacement,
    );
  }, [normalizedCoverPlacement, selectedMag]);
  const coverPage = useMemo<ArticlePage | null>(() => {
    if (!selectedMag) return null;
    const coverTitle = normalizedCoverTitle || selectedMag.title;
    const subtitle = normalizedCoverSubtitle || selectedMag.subtitle?.trim() || "";
    const captionLines = splitCoverCaptionLines(subtitle);
    const coverMediaType: StickySceneBlock["mediaType"] =
      normalizedCoverPlacement.mediaType
      ?? (isLikelyVideoUrl(coverPreviewUrl) ? "video" : "image");
    const coverScene: StickySceneBlock = {
      type: "stickyScene",
      id: `${COVER_PAGE_KEY}:${selectedMag.id}`,
      indexLabel: "COVER",
      title: coverTitle,
      captionLines,
      assetId: coverAssetId ?? COVER_PAGE_KEY,
      mediaType: coverMediaType,
      mediaUrl: coverPreviewUrl ?? undefined,
      mediaAlt: coverPreviewAlt || coverTitle,
      options: {
        scrim: "medium",
        align: normalizedCoverPlacement.textAlign === "left" ? "left" : "center",
        tone: "neutral",
        transition: "auto",
      },
    };
    const holdMediaUrl = resolvePreviewMediaUrl(normalizedCoverPlacement.holdMediaUrl);
    const phaseScene: StickySceneBlock | null =
      coverUsesPhaseMedia && holdMediaUrl
        ? {
            type: "stickyScene",
            id: `${COVER_PAGE_KEY}:${selectedMag.id}:phase`,
            indexLabel: coverUsesIntroThenLoop ? "INTRO" : "HOLD",
            title: `${coverTitle} · ${coverUsesIntroThenLoop ? "인트로 영상" : "유지 화면"}`,
            captionLines,
            assetId: normalizedCoverPlacement.holdAssetId ?? `${COVER_PAGE_KEY}:hold`,
            mediaType:
              normalizedCoverPlacement.holdMediaType
              ?? (isLikelyVideoUrl(holdMediaUrl) ? "video" : "image"),
            mediaUrl: holdMediaUrl,
            mediaAlt: normalizedCoverPlacement.holdMediaAlt || coverTitle,
            options: {
              scrim: "medium",
              align: normalizedCoverPlacement.textAlign === "left" ? "left" : "center",
              tone: "neutral",
              transition: "crossfade",
            },
          }
        : null;
    return {
      slug: COVER_PAGE_KEY,
      title: coverTitle,
      dek: subtitle || null,
      status: selectedMag.status,
      coverPlacement: normalizedCoverPlacement,
      scenes: phaseScene
        ? (coverUsesIntroThenLoop ? [phaseScene, coverScene] : [coverScene, phaseScene])
        : [coverScene],
      allBlocks: [],
      firstImageUrl: coverUsesIntroThenLoop
        ? (holdMediaUrl ?? coverPreviewUrl ?? null)
        : (coverPreviewUrl ?? holdMediaUrl ?? null),
      hasNativeMedia: Boolean(coverPreviewUrl ?? holdMediaUrl),
      updatedAt: selectedMag.updatedAt,
    };
  }, [
    coverUsesIntroThenLoop,
    coverUsesPhaseMedia,
    selectedMag,
    coverAssetId,
    coverPreviewAlt,
    coverPreviewUrl,
    normalizedCoverPlacement,
    normalizedCoverTitle,
    normalizedCoverSubtitle,
  ]);
  const available = useMemo(() => pubArticles.filter((a: AdminArticleListItem) => !slots.includes(a.slug)), [pubArticles, slots]);
  const selectedPage = useMemo(() => {
    if (selectedPageIdx === null || selectedPageIdx >= slots.length) return null;
    const slug = slots[selectedPageIdx];
    return slug ? pages.get(slug) ?? null : null;
  }, [selectedPageIdx, slots, pages]);
  const activePageGroup = useMemo(
    () => pageGroups.find((group) => group.id === activePageGroupId) ?? null,
    [activePageGroupId, pageGroups],
  );
  const pageGroupByPageKey = useMemo(() => {
    const map = new Map<string, MagazinePageGroup>();
    pageGroups.forEach((group) => {
      if (group.pageKeys.length < 2) return;
      group.pageKeys.forEach((pageKey) => {
        if (pageKey === COVER_PAGE_KEY) return;
        map.set(pageKey, group);
      });
    });
    return map;
  }, [pageGroups]);
  const pageGroupCanonicalMediaById = useMemo(() => {
    const map = new Map<string, GroupCanonicalMedia>();
    const coverFallback = resolvePreviewMediaUrl(coverPreviewUrl);
    const collectCandidates = (page: ArticlePage | null | undefined) => collectPreviewMediaCandidates(page);
    pageGroups.forEach((group) => {
      const perPageCandidates = group.pageKeys
        .map((pageKey) => collectCandidates(pages.get(pageKey) ?? null))
        .filter((candidates) => candidates.length > 0);
      if (perPageCandidates.length === 0) {
        map.set(group.id, {
          mediaUrl: null,
          mediaPath: "",
          isSharedAcrossPages: false,
        });
        return;
      }
      let sharedPaths = new Set(
        perPageCandidates[0]
          .map((url) => normalizePreviewMediaPath(url))
          .filter(Boolean),
      );
      for (let index = 1; index < perPageCandidates.length; index += 1) {
        const nextSet = new Set(
          perPageCandidates[index]
            .map((url) => normalizePreviewMediaPath(url))
            .filter(Boolean),
        );
        sharedPaths = new Set([...sharedPaths].filter((path) => nextSet.has(path)));
      }
      const firstPageCandidates = perPageCandidates[0] ?? [];
      let chosenPath = "";
      if (sharedPaths.size > 0) {
        chosenPath =
          firstPageCandidates
            .map((url) => normalizePreviewMediaPath(url))
            .find((path) => Boolean(path) && sharedPaths.has(path))
          ?? "";
      }
      if (!chosenPath) {
        const frequency = new Map<string, number>();
        perPageCandidates.forEach((candidates) => {
          const primaryPath = normalizePreviewMediaPath(candidates[0]);
          if (!primaryPath) return;
          frequency.set(primaryPath, (frequency.get(primaryPath) ?? 0) + 1);
        });
        if (frequency.size > 0) {
          const sorted = [...frequency.entries()].sort((a, b) => b[1] - a[1]);
          chosenPath = sorted[0]?.[0] ?? "";
        }
      }
      if (!chosenPath) {
        for (const candidates of perPageCandidates) {
          for (const url of candidates) {
            const path = normalizePreviewMediaPath(url);
            if (!path) continue;
            chosenPath = path;
            break;
          }
          if (chosenPath) break;
        }
      }
      let chosenUrl: string | null = null;
      if (chosenPath) {
        for (const candidates of perPageCandidates) {
          const found = candidates.find((url) => normalizePreviewMediaPath(url) === chosenPath);
          if (found) {
            chosenUrl = found;
            break;
          }
        }
      }
      if (!chosenUrl) {
        chosenUrl = firstPageCandidates[0] ?? coverFallback ?? null;
      }
      map.set(group.id, {
        mediaUrl: chosenUrl,
        mediaPath: chosenPath || normalizePreviewMediaPath(chosenUrl),
        isSharedAcrossPages: sharedPaths.size > 0,
      });
    });
    return map;
  }, [coverPreviewUrl, pageGroups, pages]);
  const activePageGroupCanonicalMediaUrl = useMemo(() => {
    if (!activePageGroup) return null;
    return pageGroupCanonicalMediaById.get(activePageGroup.id)?.mediaUrl ?? null;
  }, [activePageGroup, pageGroupCanonicalMediaById]);
  const activePageGroupIndexes = useMemo(() => {
    if (!activePageGroup) return [] as number[];
    return activePageGroup.pageKeys
      .map((pageKey) => slots.indexOf(pageKey))
      .filter((index) => index >= 0);
  }, [activePageGroup, slots]);
  const slotIndexBySlug = useMemo(() => {
    const map = new Map<string, number>();
    slots.forEach((slug, index) => {
      map.set(slug, index);
    });
    return map;
  }, [slots]);
  const activeSpreadGroupSlugs = useMemo(() => {
    if (!activePageGroup || activePageGroup.pageKeys.length < 2) return [] as string[];
    const pageKeySet = new Set(activePageGroup.pageKeys);
    return slots.filter((slug) => pageKeySet.has(slug));
  }, [activePageGroup, slots]);
  const spreadRows = useMemo<SpreadRowModel[]>(() => {
    if (slots.length === 0) return [];
    if (activeSpreadGroupSlugs.length < 2) {
      return slots.map((slug) => ({
        key: `single:${slug}`,
        slugs: [slug],
        kind: "single" as const,
      }));
    }

    const groupSet = new Set(activeSpreadGroupSlugs);
    const firstGroupSlug = activeSpreadGroupSlugs[0] ?? null;
    const rows: SpreadRowModel[] = [];
    let insertedGroupRow = false;

    slots.forEach((slug) => {
      if (groupSet.has(slug)) {
        if (!insertedGroupRow && slug === firstGroupSlug) {
          rows.push({
            key: `group:${activePageGroup?.id ?? "active"}:${activeSpreadGroupSlugs.join("|")}`,
            slugs: [...activeSpreadGroupSlugs],
            kind: "group",
          });
          insertedGroupRow = true;
        }
        return;
      }
      rows.push({
        key: `single:${slug}`,
        slugs: [slug],
        kind: "single",
      });
    });

    if (!insertedGroupRow) {
      rows.push({
        key: `group:fallback:${activeSpreadGroupSlugs.join("|")}`,
        slugs: [...activeSpreadGroupSlugs],
        kind: "group",
      });
    }

    return rows;
  }, [slots, activeSpreadGroupSlugs, activePageGroup?.id]);
  const selectedPageIndexesForGroup = useMemo(
    () =>
      Array.from(new Set(selectedPageIdxs))
        .filter((index) => index >= 0 && index < slots.length)
        .sort((a, b) => a - b),
    [selectedPageIdxs, slots.length],
  );
  const selectedPageGroupSlugs = useMemo(
    () =>
      selectedPageIndexesForGroup
        .map((index) => slots[index])
        .filter((slug): slug is string => Boolean(slug)),
    [selectedPageIndexesForGroup, slots],
  );
  const selectedPageNumberLabel = useMemo(
    () => selectedPageIndexesForGroup.map((index) => `${index + 1}`.padStart(2, "0")).join(", "),
    [selectedPageIndexesForGroup],
  );
  const magazineAnimationTargetSlugs = useMemo(() => {
    if (selectedPageGroupSlugs.length >= 2) {
      return Array.from(new Set(selectedPageGroupSlugs));
    }
    if (activePageGroup?.pageKeys.length && activePageGroup.pageKeys.length >= 2) {
      return Array.from(new Set(activePageGroup.pageKeys));
    }
    return [] as string[];
  }, [activePageGroup, selectedPageGroupSlugs]);
  const magazineAnimationTargetIndexes = useMemo(
    () =>
      magazineAnimationTargetSlugs
        .map((slug) => slots.indexOf(slug))
        .filter((index) => index >= 0)
        .sort((a, b) => a - b),
    [magazineAnimationTargetSlugs, slots],
  );
  const magazineAnimationTargetLabel = useMemo(() => {
    if (magazineAnimationTargetIndexes.length === 0) return "대상 없음";
    if (magazineAnimationTargetIndexes.length === 1) {
      return `${magazineAnimationTargetIndexes[0] + 1}`.padStart(2, "0");
    }
    return `${`${magazineAnimationTargetIndexes[0] + 1}`.padStart(2, "0")}→${`${magazineAnimationTargetIndexes[magazineAnimationTargetIndexes.length - 1] + 1}`.padStart(2, "0")}`;
  }, [magazineAnimationTargetIndexes]);
  const magazineAnimationTargetSlugSet = useMemo(
    () => new Set(magazineAnimationTargetSlugs),
    [magazineAnimationTargetSlugs],
  );
  const existingMagazineAnimationGroup = useMemo(() => {
    if (magazineAnimationTargetSlugs.length < 2) return null;
    return pageGroups.find((group) => isSameStringArray(group.pageKeys, magazineAnimationTargetSlugs)) ?? null;
  }, [magazineAnimationTargetSlugs, pageGroups]);
  const activePageGroupNumberLabel = useMemo(
    () => activePageGroupIndexes.map((index) => `${index + 1}`.padStart(2, "0")).join(" → "),
    [activePageGroupIndexes],
  );
  const canQuickGroupPages = selectedPageGroupSlugs.length >= 2;
  const selectedPagesAlreadyGrouped = useMemo(
    () =>
      canQuickGroupPages
        && pageGroups.some((group) => isSameStringArray(group.pageKeys, selectedPageGroupSlugs)),
    [canQuickGroupPages, pageGroups, selectedPageGroupSlugs],
  );
  useEffect(() => {
    setPageGroups((prev) => {
      const slotSet = new Set(slots);
      let changed = false;
      const next: MagazinePageGroup[] = [];
      prev.forEach((group) => {
        const filteredPageKeys = group.pageKeys.filter((pageKey) => slotSet.has(pageKey));
        if (filteredPageKeys.length < 2) {
          changed = true;
          return;
        }
        if (!isSameStringArray(filteredPageKeys, group.pageKeys)) {
          changed = true;
          next.push({
            ...group,
            pageKeys: filteredPageKeys,
          });
          return;
        }
        next.push(group);
      });
      return changed ? next : prev;
    });
  }, [slots]);
  useEffect(() => {
    setActivePageGroupId((prev) => {
      if (prev && pageGroups.some((group) => group.id === prev)) return prev;
      return pageGroups[0]?.id ?? null;
    });
  }, [pageGroups]);
  useEffect(() => {
    if (!selectedMagId) {
      setPageGroups([]);
      setActivePageGroupId(null);
      return;
    }
    try {
      const raw = window.localStorage.getItem(
        `${MAGAZINE_PAGE_GROUPS_STORAGE_KEY_PREFIX}${selectedMagId}`,
      );
      if (!raw) {
        setPageGroups([]);
        setActivePageGroupId(null);
        return;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        setPageGroups([]);
        setActivePageGroupId(null);
        return;
      }
      const restoredGroups = parsed
        .map((item): MagazinePageGroup | null => {
          if (!item || typeof item !== "object") return null;
          const row = item as Partial<MagazinePageGroup>;
          const rawPageKeys = Array.isArray(row.pageKeys) ? row.pageKeys : [];
          const pageKeys = rawPageKeys
            .filter((pageKey): pageKey is string => typeof pageKey === "string")
            .map((pageKey) => pageKey.trim())
            .filter(Boolean)
            .filter((pageKey, index, source) => source.indexOf(pageKey) === index);
          if (pageKeys.length < 2) return null;
          const direction = row.panDirection;
          const transition = row.transition;
          return {
            id: normalizeSmartGroupId(row.id) || `maggrp-${Date.now().toString(36).slice(-6)}`,
            label: (typeof row.label === "string" ? row.label.trim() : "").slice(0, 40) || "그룹",
            pageKeys,
            transition:
              transition === "auto"
              || transition === "smart"
              || transition === "zoom"
              || transition === "slide"
              || transition === "crossfade"
                ? transition
                : "smart",
            triggerMode: row.triggerMode === "touch" ? "touch" : "scroll",
            panXStart: normalizePanX(row.panXStart, 0),
            panXEnd: normalizePanX(row.panXEnd, 500),
            panDirection:
              direction === "auto"
              || direction === "forward"
              || direction === "reverse"
              || direction === "alternate"
                ? direction
                : "forward",
            panDurationMs: normalizePanDuration(row.panDurationMs, 3200),
          };
        })
        .filter((group): group is MagazinePageGroup => Boolean(group));
      const normalizedGroups = restoredGroups.reduce<MagazinePageGroup[]>(
        (acc, group) => upsertMagazinePageGroup(acc, group),
        [],
      );
      setPageGroups(normalizedGroups);
      setActivePageGroupId(normalizedGroups[0]?.id ?? null);
    } catch {
      setPageGroups([]);
      setActivePageGroupId(null);
    }
  }, [selectedMagId]);
  useEffect(() => {
    if (!selectedMagId) return;
    try {
      window.localStorage.setItem(MAGAZINE_SELECTED_ID_STORAGE_KEY, selectedMagId);
    } catch {
      // ignore storage failures
    }
  }, [selectedMagId]);
  useEffect(() => {
    setAdvancedArticleInspectorOpen(false);
  }, [selectedMagId]);
  useEffect(() => {
    setCoverStudioOpen(false);
  }, [selectedMagId]);
  useEffect(() => {
    if (!selectedMagId) return;
    try {
      window.localStorage.setItem(
        `${MAGAZINE_PAGE_GROUPS_STORAGE_KEY_PREFIX}${selectedMagId}`,
        JSON.stringify(pageGroups),
      );
    } catch {
      // ignore storage failures
    }
  }, [pageGroups, selectedMagId]);
  useEffect(() => {
    setSelectedPageIdxs((prev) =>
      prev
        .filter((index) => index >= 0 && index < slots.length)
        .sort((a, b) => a - b),
    );
    setPageSelectionAnchorIdx((prev) => {
      if (prev === null) return null;
      if (prev < 0 || prev >= slots.length) return null;
      return prev;
    });
  }, [slots.length]);
  useEffect(() => {
    if (selectedPageIdx === null) return;
    setSelectedPageIdxs((prev) => {
      if (prev.length > 1 && prev.includes(selectedPageIdx)) return prev;
      return [selectedPageIdx];
    });
    setPageSelectionAnchorIdx((prev) => prev ?? selectedPageIdx);
  }, [selectedPageIdx]);
  useEffect(() => {
    if (coverDirty || coverMetaDirty || coverPlacementDirty) {
      setCoverEditorExpanded(true);
    }
  }, [coverDirty, coverMetaDirty, coverPlacementDirty]);
  const selectedPageSceneRuns = useMemo(
    () => resolveStickySceneGroupRuns(selectedPage?.scenes ?? []),
    [selectedPage],
  );
  const activeSceneGroupRun = useMemo(() => {
    if (!selectedPageSceneRuns.length) return null;
    const safeIndex = clamp(selectedSceneIdx, 0, Math.max(0, (selectedPage?.scenes.length ?? 1) - 1));
    return selectedPageSceneRuns.find((run) => safeIndex >= run.startIndex && safeIndex <= run.endIndex) ?? null;
  }, [selectedPage, selectedPageSceneRuns, selectedSceneIdx]);
  const selectedPageSceneRows = useMemo(() => {
    if (!selectedPage) return [] as Array<{
      index: number;
      label: string;
      groupOrder: number;
      groupIndex: number;
      groupCount: number;
      fromX: number;
      toX: number;
      durationMs: number;
      direction: ScenePanDirectionMode;
    }>;
    const rows: Array<{
      index: number;
      label: string;
      groupOrder: number;
      groupIndex: number;
      groupCount: number;
      fromX: number;
      toX: number;
      durationMs: number;
      direction: ScenePanDirectionMode;
    }> = [];
    for (const run of selectedPageSceneRuns) {
      const groupCount = run.sceneIndexes.length;
      run.sceneIndexes.forEach((sceneIndex, localIndex) => {
        const scene = selectedPage.scenes[sceneIndex];
        const segment = resolveScenePanSegment({
          options: scene?.options,
          sceneIndex: localIndex,
          sceneCount: groupCount,
          isWideImage: true,
        });
        rows.push({
          index: sceneIndex,
          label: scene?.indexLabel || `${sceneIndex + 1}`.padStart(2, "0"),
          groupOrder: run.groupOrder,
          groupIndex: localIndex,
          groupCount,
          fromX: segment.fromX,
          toX: segment.toX,
          durationMs: segment.durationMs,
          direction: segment.resolvedDirection,
        });
      });
    }
    return rows;
  }, [selectedPage, selectedPageSceneRuns]);
  const activeSceneGroupRows = useMemo(() => {
    if (!activeSceneGroupRun) return [];
    return selectedPageSceneRows.filter((row) => row.groupOrder === activeSceneGroupRun.groupOrder);
  }, [activeSceneGroupRun, selectedPageSceneRows]);
  const samePhotoGroupCandidates = useMemo<SamePhotoGroupCandidate[]>(() => {
    if (!selectedPage) return [];
    const map = new Map<string, SamePhotoGroupCandidate>();
    selectedPage.scenes.forEach((scene, sceneIndex) => {
      const mediaKey = resolveStickySceneMediaGroupKey(scene);
      if (!mediaKey) return;
      const existing = map.get(mediaKey) ?? {
        mediaKey,
        sceneIndexes: [],
        labels: [],
      };
      existing.sceneIndexes.push(sceneIndex);
      existing.labels.push(scene.indexLabel || `${sceneIndex + 1}`.padStart(2, "0"));
      map.set(mediaKey, existing);
    });
    return Array.from(map.values())
      .filter((candidate) => candidate.sceneIndexes.length >= 2)
      .sort((a, b) => b.sceneIndexes.length - a.sceneIndexes.length);
  }, [selectedPage]);
  const selectedSceneMediaGroupKey = useMemo(() => {
    if (!selectedPage) return "";
    if (selectedPage.scenes.length === 0) return "";
    const safeIndex = clamp(selectedSceneIdx, 0, selectedPage.scenes.length - 1);
    return resolveStickySceneMediaGroupKey(selectedPage.scenes[safeIndex]);
  }, [selectedPage, selectedSceneIdx]);
  const activeSamePhotoCandidate = useMemo(() => {
    if (!selectedSceneMediaGroupKey) return null;
    return (
      samePhotoGroupCandidates.find((candidate) => candidate.mediaKey === selectedSceneMediaGroupKey) ?? null
    );
  }, [samePhotoGroupCandidates, selectedSceneMediaGroupKey]);
  const coverFallbackMediaUrl = resolvePreviewMediaUrl(coverPreviewUrl);
  const playSequence = useMemo(() => {
    const seq: string[] = [];
    if (coverPage) {
      seq.push(COVER_PAGE_KEY);
    }
    seq.push(...slots);
    return seq;
  }, [coverPage, slots]);
  const groupedPageKeySet = useMemo(
    () => new Set(pageGroupByPageKey.keys()),
    [pageGroupByPageKey],
  );
  const playStepEntries = useMemo<PlayStepEntry[]>(() => {
    const entries: PlayStepEntry[] = [];
    const resolveGroupedScene = (
      pageKey: string,
      page: ArticlePage,
      preferredScene?: StickySceneBlock | null,
    ): StickySceneBlock | null => {
      const pageGroup = pageGroupByPageKey.get(pageKey);
      if (!pageGroup) return preferredScene ?? pickPreviewScene(page);
      const canonicalMedia = pageGroupCanonicalMediaById.get(pageGroup.id);
      const canonicalMediaUrl = resolvePreviewMediaUrl(canonicalMedia?.mediaUrl ?? null);
      const sameMediaGroup = Boolean(canonicalMedia?.isSharedAcrossPages);
      let baseScene = preferredScene ?? pickPreviewScene(page);
      if (!baseScene) {
        const fallbackMediaUrl = primaryPreviewMediaUrl(page, canonicalMediaUrl ?? coverFallbackMediaUrl);
        if (!fallbackMediaUrl) return null;
        baseScene = {
          type: "stickyScene",
          id: `grouped-${pageGroup.id}-${pageKey}`,
          indexLabel: "01",
          title: page.title,
          captionLines: normalizeCaptionLines([page.dek ?? DEFAULT_SCENE_CAPTION]),
          assetId: resolveSceneAssetId("", fallbackMediaUrl, `${pageKey}-grouped`),
          mediaType: isLikelyVideoUrl(fallbackMediaUrl) ? "video" : "image",
          mediaUrl: fallbackMediaUrl,
          mediaAlt: page.title,
          options: {},
        };
      }
      const resolvedMediaUrl =
        canonicalMediaUrl
        ?? resolvePreviewMediaUrl(baseScene.mediaUrl)
        ?? primaryPreviewMediaUrl(page, coverFallbackMediaUrl)
        ?? null;
      const resolvedMediaType: StickySceneBlock["mediaType"] = resolvedMediaUrl && isLikelyVideoUrl(resolvedMediaUrl)
        ? "video"
        : (baseScene.mediaType ?? "image");
      return {
        ...baseScene,
        mediaUrl: resolvedMediaUrl ?? baseScene.mediaUrl,
        mediaType: resolvedMediaType,
        assetId: resolvedMediaUrl
          ? resolveSceneAssetId(baseScene.assetId, resolvedMediaUrl, `${pageGroup.id}:${pageKey}`)
          : baseScene.assetId,
        options: {
          ...(baseScene.options ?? {}),
          transition: pageGroup.transition,
          triggerMode: pageGroup.triggerMode,
          touchSwipeDistance: normalizeTouchSwipeDistance(baseScene.options?.touchSwipeDistance, 120),
          smartLinkMode: sameMediaGroup ? "manual" : "auto",
          smartGroupId: sameMediaGroup ? pageGroup.id : "",
          panXStart: pageGroup.panXStart,
          panXEnd: pageGroup.panXEnd,
          panDirection: pageGroup.panDirection,
          panDurationMs: pageGroup.panDurationMs,
        },
      };
    };
    for (const pageKey of playSequence) {
      const page = pageKey === COVER_PAGE_KEY ? coverPage : pages.get(pageKey) ?? null;
      if (!page) continue;
      if (pageKey !== COVER_PAGE_KEY && groupedPageKeySet.has(pageKey)) {
        const groupedScene = resolveGroupedScene(pageKey, page, pickPreviewScene(page));
        entries.push({
          stepKey: `${pageKey}:${groupedScene?.id ?? "grouped-scene"}:0`,
          pageKey,
          page,
          scene: groupedScene,
          sceneIndex: 0,
          sceneCount: 1,
        });
        continue;
      }
      const scenes = page.scenes.length > 0 ? page.scenes : [null];
      const sceneCount = Math.max(1, scenes.length);
      scenes.forEach((scene, sceneIndex) => {
        entries.push({
          stepKey: `${pageKey}:${scene?.id ?? `scene-${sceneIndex}`}:${sceneIndex}`,
          pageKey,
          page,
          scene,
          sceneIndex,
          sceneCount,
        });
      });
    }
    return entries;
  }, [
    coverFallbackMediaUrl,
    coverPage,
    groupedPageKeySet,
    pageGroupByPageKey,
    pageGroupCanonicalMediaById,
    pages,
    playSequence,
  ]);
  const playStepCount = playStepEntries.length;
  const playScrollRange = useMemo(() => {
    if (playStepCount <= 0) {
      return {
        startIndex: 0,
        endIndex: 0,
        startStep: 1,
        endStep: 1,
      };
    }
    const safeStartInput = Number.isFinite(playScrollStartStep) ? playScrollStartStep : 1;
    const safeEndInput = Number.isFinite(playScrollEndStep) ? playScrollEndStep : playStepCount;
    const rawStart = clamp(safeStartInput, 1, playStepCount);
    const rawEnd = clamp(safeEndInput, 1, playStepCount);
    const startStep = Math.min(rawStart, rawEnd);
    const endStep = Math.max(rawStart, rawEnd);
    return {
      startIndex: startStep - 1,
      endIndex: endStep - 1,
      startStep,
      endStep,
    };
  }, [playScrollEndStep, playScrollStartStep, playStepCount]);
  const normalizedPlayScrollStepJump = normalizeScrollStepJump(playScrollStepJump, 1);
  const playScrollRangeLabel = playStepCount > 0
    ? `${playScrollRange.startStep} → ${playScrollRange.endStep}`
    : "—";
  const prototypeRangePageSlugs = useMemo(() => {
    if (playStepCount <= 0) return [] as string[];
    const collected: string[] = [];
    const seen = new Set<string>();
    for (let stepIndex = playScrollRange.startIndex; stepIndex <= playScrollRange.endIndex; stepIndex += 1) {
      const pageKey = playStepEntries[stepIndex]?.pageKey;
      if (!pageKey || pageKey === COVER_PAGE_KEY) continue;
      if (!slotIndexBySlug.has(pageKey)) continue;
      if (seen.has(pageKey)) continue;
      seen.add(pageKey);
      collected.push(pageKey);
    }
    return collected.sort((a, b) => (slotIndexBySlug.get(a) ?? 0) - (slotIndexBySlug.get(b) ?? 0));
  }, [
    playScrollRange.endIndex,
    playScrollRange.startIndex,
    playStepCount,
    playStepEntries,
    slotIndexBySlug,
  ]);
  const prototypePublishTargetSlugs = useMemo(() => {
    if (prototypeRangePageSlugs.length >= 2) {
      return prototypeRangePageSlugs;
    }
    if (activePageGroup?.pageKeys.length && activePageGroup.pageKeys.length >= 2) {
      return Array.from(new Set(activePageGroup.pageKeys));
    }
    if (selectedPageGroupSlugs.length >= 2) {
      return Array.from(new Set(selectedPageGroupSlugs));
    }
    return [] as string[];
  }, [activePageGroup, prototypeRangePageSlugs, selectedPageGroupSlugs]);
  const prototypePublishTargetLabel = useMemo(() => {
    const indexes = prototypePublishTargetSlugs
      .map((slug) => slots.indexOf(slug))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b);
    if (indexes.length === 0) return "";
    if (indexes.length === 1) return `${indexes[0] + 1}`.padStart(2, "0");
    return `${`${indexes[0] + 1}`.padStart(2, "0")}→${`${indexes[indexes.length - 1] + 1}`.padStart(2, "0")}`;
  }, [prototypePublishTargetSlugs, slots]);
  const playFallbackMediaUrl = useMemo(() => {
    const coverFallback = resolvePreviewMediaUrl(coverFallbackMediaUrl);
    if (coverFallback) return coverFallback;
    for (const entry of playStepEntries) {
      const url = primaryPreviewMediaUrl(entry.page, null);
      if (url) return url;
    }
    return null;
  }, [coverFallbackMediaUrl, playStepEntries]);
  const playImageTargets = useMemo(() => {
    const seen = new Set<string>();
    const targets: string[] = [];
    for (const entry of playStepEntries) {
      const frame = buildPlayFrameModel(entry.page, playFallbackMediaUrl, entry.scene);
      if (!frame.mediaUrl || frame.mediaType !== "image") continue;
      if (seen.has(frame.mediaUrl)) continue;
      seen.add(frame.mediaUrl);
      targets.push(frame.mediaUrl);
    }
    return targets;
  }, [playFallbackMediaUrl, playStepEntries]);
  const playTransitionRows = useMemo<PlayTransitionRow[]>(() => {
    if (playSequence.length === 0) return [];
    const stepSceneByPageKey = new Map<string, StickySceneBlock | null>();
    playStepEntries.forEach((entry) => {
      if (stepSceneByPageKey.has(entry.pageKey)) return;
      stepSceneByPageKey.set(entry.pageKey, entry.scene ?? pickPreviewScene(entry.page));
    });
    const articleKeys = playSequence.filter((key) => key !== COVER_PAGE_KEY);
    const articleScenes = articleKeys.map((key) => {
      const page = pages.get(key) ?? null;
      return stepSceneByPageKey.get(key) ?? pickPreviewScene(page);
    });
    return playSequence.map((toKey, toIndex) => {
      const fromIndex = (toIndex - 1 + playSequence.length) % playSequence.length;
      const fromKey = playSequence[fromIndex] ?? "";
      const fromPage = fromKey === COVER_PAGE_KEY ? coverPage : pages.get(fromKey) ?? null;
      const toPage = toKey === COVER_PAGE_KEY ? coverPage : pages.get(toKey) ?? null;
      const fromScene = stepSceneByPageKey.get(fromKey) ?? pickPreviewScene(fromPage);
      const toScene = stepSceneByPageKey.get(toKey) ?? pickPreviewScene(toPage);
      const fromMediaUrl = primaryPreviewMediaUrl(fromPage, playFallbackMediaUrl);
      const toMediaUrl = primaryPreviewMediaUrl(toPage, playFallbackMediaUrl);
      const requested = toScene?.options?.transition ?? "auto";
      const resolved = resolvePreviewTransition(
        toScene,
        fromScene,
        toIndex,
        toMediaUrl,
        fromMediaUrl,
        playAutoSmartEnabled,
      );
      const smartReason = resolvePreviewSmartLinkReason(
        fromScene,
        toScene,
        fromMediaUrl,
        toMediaUrl,
      );
      const smartLinked =
        smartReason === "same_group" || smartReason === "same_asset" || smartReason === "same_media_path";
      const panScope =
        toKey === COVER_PAGE_KEY
          ? { sceneIndex: 0, sceneCount: 1 }
          : resolvePanScopeForScene(
              articleScenes,
              Math.max(0, articleKeys.indexOf(toKey)),
            );
      const panSummary = formatScenePanRuleSummary(toScene, panScope.sceneIndex, panScope.sceneCount);
      const fromPrefix = fromKey === COVER_PAGE_KEY ? "COVER" : `${fromIndex + 1}`.padStart(2, "0");
      const toPrefix = toKey === COVER_PAGE_KEY ? "COVER" : `${toIndex + 1}`.padStart(2, "0");
      const fromLabel = `${fromPrefix} ${fromPage?.title ?? fromKey ?? "-"}`.trim();
      const toLabel = `${toPrefix} ${toPage?.title ?? toKey ?? "-"}`.trim();
      return {
        key: `${fromKey}->${toKey}:${toIndex}`,
        fromKey,
        toKey,
        fromLabel,
        toLabel,
        toSceneId: toScene?.id,
        requested,
        resolved,
        smartLinked,
        smartReason,
        triggerMode: toScene?.options?.triggerMode ?? "scroll",
        smartLinkMode: toScene?.options?.smartLinkMode ?? "auto",
        smartGroupId: normalizeSmartGroupId(toScene?.options?.smartGroupId),
        panSummary,
      };
    });
  }, [
    playStepEntries,
    playSequence,
    coverPage,
    pages,
    playFallbackMediaUrl,
    playAutoSmartEnabled,
  ]);
  const differentMediaTransitionRows = useMemo(
    () =>
      playTransitionRows.filter(
        (row) => row.smartReason === "different_media" && row.toKey !== COVER_PAGE_KEY,
      ),
    [playTransitionRows],
  );
  const publishPreviewUseFullRange = publishConfirmMode === "work-preview";
  const publishPreviewStepIndexes = useMemo(() => {
    if (playStepCount <= 0) return [] as number[];
    const rangeStart = publishPreviewUseFullRange ? 0 : playScrollRange.startIndex;
    const rangeEnd = publishPreviewUseFullRange
      ? Math.max(0, playStepCount - 1)
      : playScrollRange.endIndex;
    const indexes: number[] = [];
    for (let stepIndex = rangeStart; stepIndex <= rangeEnd; stepIndex += 1) {
      const entry = playStepEntries[stepIndex];
      if (!entry) continue;
      indexes.push(stepIndex);
    }
    if (indexes.length > 0) return indexes;
    return [clamp(rangeStart, 0, Math.max(0, playStepCount - 1))];
  }, [
    playStepCount,
    playStepEntries,
    playScrollRange.endIndex,
    playScrollRange.startIndex,
    publishPreviewUseFullRange,
  ]);
  const publishPreviewStepCount = publishPreviewStepIndexes.length;
  const safePublishPreviewIdx = clamp(
    publishPreviewIdx,
    0,
    Math.max(0, publishPreviewStepCount - 1),
  );
  const publishPreviewCurrentStepIndex =
    publishPreviewStepIndexes[safePublishPreviewIdx]
    ?? clamp(playIdx, 0, Math.max(0, playStepCount - 1));
  const publishPreviewPreviousStepIndex =
    safePublishPreviewIdx > 0
      ? publishPreviewStepIndexes[safePublishPreviewIdx - 1] ?? publishPreviewCurrentStepIndex
      : publishPreviewCurrentStepIndex;
  const publishPreviewState = useMemo(() => {
    if (playStepCount <= 0 || publishPreviewStepCount <= 0) return null;
    const currentEntry = playStepEntries[publishPreviewCurrentStepIndex];
    if (!currentEntry) return null;
    const previousEntry = playStepEntries[publishPreviewPreviousStepIndex] ?? currentEntry;
    const currentScene = currentEntry.scene ?? pickPreviewScene(currentEntry.page);
    const previousScene = previousEntry.scene ?? pickPreviewScene(previousEntry.page);
    const currentMediaUrl =
      resolvePreviewMediaUrl(currentScene?.mediaUrl)
      ?? primaryPreviewMediaUrl(currentEntry.page, playFallbackMediaUrl);
    const previousMediaUrl =
      resolvePreviewMediaUrl(previousScene?.mediaUrl)
      ?? primaryPreviewMediaUrl(previousEntry.page, playFallbackMediaUrl);
    const playbackScenes = playStepEntries.map((entry) => {
      if (entry.pageKey === COVER_PAGE_KEY) return null;
      return entry.scene ?? pickPreviewScene(entry.page);
    });
    const panScope = (() => {
      if (currentEntry.pageKey === COVER_PAGE_KEY) return { sceneIndex: 0, sceneCount: 1 };
      if (currentEntry.sceneCount > 1) {
        return resolvePanScopeForScene(currentEntry.page.scenes, currentEntry.sceneIndex);
      }
      return resolvePanScopeForScene(playbackScenes, publishPreviewCurrentStepIndex);
    })();
    const previousPanScope = (() => {
      if (previousEntry.pageKey === COVER_PAGE_KEY) return { sceneIndex: 0, sceneCount: 1 };
      if (previousEntry.sceneCount > 1) {
        return resolvePanScopeForScene(previousEntry.page.scenes, previousEntry.sceneIndex);
      }
      return resolvePanScopeForScene(playbackScenes, publishPreviewPreviousStepIndex);
    })();
    const transitionMode = resolvePreviewTransition(
      currentScene,
      previousScene,
      publishPreviewCurrentStepIndex,
      currentMediaUrl,
      previousMediaUrl,
      playAutoSmartEnabled,
    );
    const smartReason = resolvePreviewSmartLinkReason(
      previousScene,
      currentScene,
      previousMediaUrl,
      currentMediaUrl,
    );
    const smartLinked =
      smartReason === "same_group" || smartReason === "same_asset" || smartReason === "same_media_path";
    return {
      currentEntry,
      previousEntry,
      currentScene,
      previousScene,
      panScope,
      previousPanScope,
      transitionMode,
      smartReason,
      smartLinked,
      currentMediaUrl,
      previousMediaUrl,
    };
  }, [
    playAutoSmartEnabled,
    playFallbackMediaUrl,
    playStepCount,
    playStepEntries,
    publishPreviewCurrentStepIndex,
    publishPreviewPreviousStepIndex,
    publishPreviewStepCount,
  ]);
  const activePlayState = useMemo(() => {
    const activeStep = playStepEntries[playIdx];
    if (!activeStep) return null;
    const previousStep =
      playStepCount > 1
        ? playStepEntries[
            (playIdx - 1 + playStepCount) % playStepCount
          ]
        : null;
    const currentPage = activeStep.page;
    const previousPage = previousStep?.page ?? null;
    const currentScene = activeStep.scene ?? pickPreviewScene(currentPage);
    const previousScene = previousStep?.scene ?? pickPreviewScene(previousPage);
    const currentMediaUrl =
      resolvePreviewMediaUrl(currentScene?.mediaUrl) ??
      primaryPreviewMediaUrl(currentPage, playFallbackMediaUrl);
    const previousMediaUrl =
      resolvePreviewMediaUrl(previousScene?.mediaUrl) ??
      primaryPreviewMediaUrl(previousPage, playFallbackMediaUrl);
    const panScope = (() => {
      if (activeStep.pageKey === COVER_PAGE_KEY) {
        return { sceneIndex: 0, sceneCount: 1 };
      }
      if (activeStep.sceneCount > 1) {
        const pageScenes = activeStep.page.scenes;
        const pageScoped = resolvePanScopeForScene(pageScenes, activeStep.sceneIndex);
        return pageScoped;
      }
      const playbackScenes = playStepEntries.map((entry) => {
        if (entry.pageKey === COVER_PAGE_KEY) return null;
        return entry.scene ?? pickPreviewScene(entry.page);
      });
      const groupedScope = resolvePanScopeForScene(playbackScenes, playIdx);
      return groupedScope;
    })();
    const previousPanScope = (() => {
      if (!previousStep || previousStep.pageKey === COVER_PAGE_KEY) {
        return { sceneIndex: 0, sceneCount: 1 };
      }
      if (previousStep.sceneCount > 1) {
        return resolvePanScopeForScene(previousStep.page.scenes, previousStep.sceneIndex);
      }
      const playbackScenes = playStepEntries.map((entry) => {
        if (entry.pageKey === COVER_PAGE_KEY) return null;
        return entry.scene ?? pickPreviewScene(entry.page);
      });
      const previousIndex = playStepEntries.length > 1
        ? (playIdx - 1 + playStepEntries.length) % playStepEntries.length
        : 0;
      return resolvePanScopeForScene(playbackScenes, previousIndex);
    })();
    const transitionMode = resolvePreviewTransition(
      currentScene,
      previousScene,
      playIdx,
      currentMediaUrl,
      previousMediaUrl,
      playAutoSmartEnabled,
    );
    const smartReason = resolvePreviewSmartLinkReason(
      previousScene,
      currentScene,
      previousMediaUrl,
      currentMediaUrl,
    );
    const smartLinked =
      smartReason === "same_group" || smartReason === "same_asset" || smartReason === "same_media_path";
    const panSummary = formatScenePanRuleSummary(currentScene, panScope.sceneIndex, panScope.sceneCount);
    const triggerMode = currentScene?.options?.triggerMode ?? "scroll";
    const smartLinkMode = currentScene?.options?.smartLinkMode ?? "auto";
    const smartGroupId = normalizeSmartGroupId(currentScene?.options?.smartGroupId);
    return {
      activeKey: activeStep.stepKey,
      currentPage,
      currentScene,
      previousKey: previousStep?.stepKey ?? null,
      previousPage,
      previousScene,
      panScope,
      previousPanScope,
      transitionMode,
      smartReason,
      smartLinked,
      triggerMode,
      smartLinkMode,
      smartGroupId,
      panSummary,
    };
  }, [
    playStepEntries,
    playStepCount,
    playIdx,
    playFallbackMediaUrl,
    playAutoSmartEnabled,
  ]);
  const shouldAnimatePanInPreview = Boolean(
    activePlayState
    && (
      playInteractionMode === "auto"
      || activePlayState.smartLinked
      || activePlayState.panScope.sceneCount > 1
    ),
  );
  const prototypeRangeCount = Math.max(1, playScrollRange.endIndex - playScrollRange.startIndex + 1);
  const normalizedPrototypeStartPercent = clamp(
    Number.isFinite(prototypeCameraStartPercent) ? prototypeCameraStartPercent : 14,
    0,
    100,
  );
  const normalizedPrototypeEndPercent = clamp(
    Number.isFinite(prototypeCameraEndPercent) ? prototypeCameraEndPercent : 86,
    0,
    100,
  );
  const normalizedPrototypeRangeMinPercent = Math.min(
    normalizedPrototypeStartPercent,
    normalizedPrototypeEndPercent,
  );
  const normalizedPrototypeRangeMaxPercent = Math.max(
    normalizedPrototypeStartPercent,
    normalizedPrototypeEndPercent,
  );
  const normalizedPrototypeCenterPercent = clamp(
    Number.isFinite(prototypeCameraCenterPercent)
      ? prototypeCameraCenterPercent
      : (normalizedPrototypeStartPercent + normalizedPrototypeEndPercent) / 2,
    normalizedPrototypeRangeMinPercent,
    normalizedPrototypeRangeMaxPercent,
  );
  const resolvePrototypeEditablePoint = useCallback(
    (point: "start" | "center" | "end"): "start" | "center" | "end" => {
      if (prototypeCameraStops === 3) return point;
      return point === "end" ? "end" : "start";
    },
    [prototypeCameraStops],
  );
  const setPrototypePointPercent = useCallback(
    (point: "start" | "center" | "end", nextPercent: number) => {
      const safe = clamp(nextPercent, 0, 100);
      if (point === "start") {
        const boundedStart = Math.min(safe, normalizedPrototypeEndPercent);
        setPrototypeCameraStartPercent(boundedStart);
        setPrototypeCameraCenterPercent((prev) => clamp(prev, boundedStart, normalizedPrototypeEndPercent));
        return;
      }
      if (point === "end") {
        const boundedEnd = Math.max(safe, normalizedPrototypeStartPercent);
        setPrototypeCameraEndPercent(boundedEnd);
        setPrototypeCameraCenterPercent((prev) => clamp(prev, normalizedPrototypeStartPercent, boundedEnd));
        return;
      }
      const boundedCenter = clamp(safe, normalizedPrototypeStartPercent, normalizedPrototypeEndPercent);
      setPrototypeCameraCenterPercent(boundedCenter);
    },
    [normalizedPrototypeEndPercent, normalizedPrototypeStartPercent],
  );
  const setPrototypePointPanX = useCallback(
    (point: "start" | "center" | "end", nextPanX: number) => {
      const normalizedPanX = clamp(nextPanX, SCENE_PAN_X_MIN, SCENE_PAN_X_MAX);
      const percent = panXToPercent(normalizedPanX);
      setPrototypePointPercent(point, percent);
    },
    [setPrototypePointPercent],
  );
  const handlePrototypeStopsChange = useCallback(
    (nextStops: 2 | 3) => {
      setPrototypeCameraStops(nextStops);
      if (nextStops === 3) {
        const inferredCenter = clamp(
          (normalizedPrototypeStartPercent + normalizedPrototypeEndPercent) / 2,
          normalizedPrototypeStartPercent,
          normalizedPrototypeEndPercent,
        );
        setPrototypeCameraCenterPercent(inferredCenter);
        setPrototypeActivePoint((prev) => (prev === "start" || prev === "end" ? prev : "center"));
      } else {
        setPrototypeActivePoint((prev) => (prev === "end" ? "end" : "start"));
      }
      setPrototypeVirtualStepIdx(0);
      setPrototypePrevDisplayStepIdx(0);
      setPlayStepProgress(0);
    },
    [normalizedPrototypeEndPercent, normalizedPrototypeStartPercent],
  );
  const workPreviewPageStepIndexes = useMemo(() => {
    if (!playUseMagazineFullRange || playStepCount <= 0) return [] as number[];
    const firstStepByPageKey = new Map<string, number>();
    for (let index = playScrollRange.startIndex; index <= playScrollRange.endIndex; index += 1) {
      const pageKey = playStepEntries[index]?.pageKey;
      if (!pageKey || firstStepByPageKey.has(pageKey)) continue;
      firstStepByPageKey.set(pageKey, index);
    }
    return Array.from(firstStepByPageKey.values());
  }, [
    playScrollRange.endIndex,
    playScrollRange.startIndex,
    playStepCount,
    playStepEntries,
    playUseMagazineFullRange,
  ]);
  const prototypeDisplayStepCount = playUseMagazineFullRange
    ? Math.max(1, workPreviewPageStepIndexes.length)
    : prototypeCameraStops;
  const prototypeDisplayStepIdx = clamp(
    prototypeVirtualStepIdx,
    0,
    Math.max(0, prototypeDisplayStepCount - 1),
  );
  useEffect(() => {
    prototypeDisplayStepIdxRef.current = prototypeDisplayStepIdx;
  }, [prototypeDisplayStepIdx]);
  const prototypeProgressPercent = prototypeDisplayStepCount > 1
    ? Math.round((prototypeDisplayStepIdx / (prototypeDisplayStepCount - 1)) * 100)
    : 0;
  const prototypeScrollProgressLabel = playStepCount > 0
    ? `${prototypeDisplayStepIdx + 1} / ${prototypeDisplayStepCount} (범위 ${playScrollRangeLabel})`
    : "—";
  const prototypeTripodCount = prototypeDisplayStepCount;
  const prototypeTripodIndex = clamp(
    prototypeDisplayStepIdx,
    0,
    Math.max(0, prototypeTripodCount - 1),
  );
  const prototypeTripodPrevIndex = clamp(
    prototypePrevDisplayStepIdx,
    0,
    Math.max(0, prototypeTripodCount - 1),
  );
  const playRenderableStepIndexesInRange = useMemo(() => {
    if (playStepCount <= 0) return [] as number[];
    const indexes: number[] = [];
    for (let index = playScrollRange.startIndex; index <= playScrollRange.endIndex; index += 1) {
      const entry = playStepEntries[index];
      if (!entry) continue;
      const frame = buildPlayFrameModel(entry.page, playFallbackMediaUrl, entry.scene);
      if (!frame.mediaUrl) continue;
      indexes.push(index);
    }
    return indexes;
  }, [
    playFallbackMediaUrl,
    playScrollRange.endIndex,
    playScrollRange.startIndex,
    playStepCount,
    playStepEntries,
  ]);
  const prototypeDisplayPlayIndexes = useMemo(() => {
    if (playStepCount <= 0) return [] as number[];
    const rangeIndexes: number[] = [];
    for (let index = playScrollRange.startIndex; index <= playScrollRange.endIndex; index += 1) {
      rangeIndexes.push(index);
    }
    const usableRangeIndexes = playRenderableStepIndexesInRange.length > 0
      ? playRenderableStepIndexesInRange
      : rangeIndexes;
    const groupedIndexes = (() => {
      if (!activePageGroup || activePageGroup.pageKeys.length === 0) return [] as number[];
      const pageKeyToFirstStepIndex = new Map<string, number>();
      usableRangeIndexes.forEach((stepIndex) => {
        const pageKey = playStepEntries[stepIndex]?.pageKey;
        if (!pageKey || pageKeyToFirstStepIndex.has(pageKey)) return;
        pageKeyToFirstStepIndex.set(pageKey, stepIndex);
      });
      return activePageGroup.pageKeys
        .map((pageKey) => pageKeyToFirstStepIndex.get(pageKey))
        .filter((value): value is number => typeof value === "number");
    })();
    const sourceIndexes = playUseMagazineFullRange
      ? (workPreviewPageStepIndexes.length > 0 ? workPreviewPageStepIndexes : usableRangeIndexes)
      : (groupedIndexes.length > 0 ? groupedIndexes : usableRangeIndexes);
    const candidates = Array.from(new Set(sourceIndexes)).sort((a, b) => a - b);
    if (candidates.length === 0) {
      return [clamp(playScrollRange.startIndex, 0, Math.max(0, playStepCount - 1))];
    }
    if (playUseMagazineFullRange) {
      return candidates.map((index) => clamp(index, playScrollRange.startIndex, playScrollRange.endIndex));
    }
    const targetCount = Math.max(1, prototypeDisplayStepCount);
    if (targetCount === 1) {
      return [candidates[0]];
    }
    const mapped: number[] = [];
    for (let displayIndex = 0; displayIndex < targetCount; displayIndex += 1) {
      const ratio = displayIndex / Math.max(1, targetCount - 1);
      const rawPos = ratio * Math.max(0, candidates.length - 1);
      let chosenPos = clamp(Math.round(rawPos), 0, Math.max(0, candidates.length - 1));
      if (candidates.length > mapped.length && mapped.includes(candidates[chosenPos])) {
        for (let offset = 1; offset < candidates.length; offset += 1) {
          const left = chosenPos - offset;
          const right = chosenPos + offset;
          if (left >= 0 && !mapped.includes(candidates[left])) {
            chosenPos = left;
            break;
          }
          if (right < candidates.length && !mapped.includes(candidates[right])) {
            chosenPos = right;
            break;
          }
        }
      }
      mapped.push(candidates[chosenPos]);
    }
    return mapped.map((index) => clamp(index, playScrollRange.startIndex, playScrollRange.endIndex));
  }, [
    activePageGroup,
    playRenderableStepIndexesInRange,
    playScrollRange.endIndex,
    playScrollRange.startIndex,
    playStepCount,
    playStepEntries,
    playUseMagazineFullRange,
    prototypeDisplayStepCount,
    workPreviewPageStepIndexes,
  ]);
  const prototypeDisplayToPlayIndex = useCallback((displayIndex: number) => {
    if (playStepCount <= 0) return 0;
    const safeDisplay = clamp(displayIndex, 0, Math.max(0, prototypeDisplayStepCount - 1));
    const mapped = prototypeDisplayPlayIndexes[safeDisplay];
    if (typeof mapped === "number" && Number.isFinite(mapped)) {
      return clamp(
        Math.round(mapped),
        playScrollRange.startIndex,
        playScrollRange.endIndex,
      );
    }
    const fallback = prototypeDisplayPlayIndexes[prototypeDisplayPlayIndexes.length - 1];
    if (typeof fallback === "number" && Number.isFinite(fallback)) {
      return clamp(
        Math.round(fallback),
        playScrollRange.startIndex,
        playScrollRange.endIndex,
      );
    }
    return clamp(playScrollRange.startIndex, 0, Math.max(0, playStepCount - 1));
  }, [
    playStepCount,
    playScrollRange.endIndex,
    playScrollRange.startIndex,
    prototypeDisplayPlayIndexes,
    prototypeDisplayStepCount,
  ]);
  const prototypeCurrentPlayIdx = prototypeDisplayToPlayIndex(prototypeDisplayStepIdx);
  const prototypePrevPlayIdx = prototypeDisplayToPlayIndex(prototypePrevDisplayStepIdx);
  const prototypeTripodUseCurrentFrame = prototypeCurrentPlayIdx === prototypePrevPlayIdx;
  const prototypeStripItems = useMemo(() => {
    if (playStepCount <= 0) return [] as Array<{
      key: string;
      displayIndex: number;
      chipLabel: string;
      title: string;
      mappedPlayIdx: number;
      publishStateKey: string;
      publishStateLabel: string;
      groupLabel: string;
    }>;
    return Array.from({ length: prototypeDisplayStepCount }, (_, displayIndex) => {
      const mappedPlayIdx = prototypeDisplayToPlayIndex(displayIndex);
      const mappedEntry = playStepEntries[mappedPlayIdx];
      const chipLabel =
        prototypeDisplayStepCount === 3
          ? displayIndex === 0
            ? "좌"
            : displayIndex === 1
              ? "중앙"
              : "우"
          : prototypeDisplayStepCount === 2
            ? displayIndex === 0
              ? "좌"
              : "우"
          : `${displayIndex + 1}`;
      const sceneLabel = mappedEntry?.scene?.indexLabel ?? `${mappedPlayIdx + 1}`.padStart(2, "0");
      const sceneTitle = mappedEntry?.scene?.title || mappedEntry?.page?.title || mappedEntry?.pageKey || "Scene";
      const pageKey = mappedEntry?.pageKey ?? "";
      const publishState =
        pageKey === COVER_PAGE_KEY
          ? { key: "cover", label: "표지" }
          : toPrototypePublishState(mappedEntry?.page?.status);
      const pageGroup = pageKey && pageKey !== COVER_PAGE_KEY ? pageGroupByPageKey.get(pageKey) ?? null : null;
      const groupLabel = (() => {
        if (pageKey === COVER_PAGE_KEY) return "COVER";
        if (!pageGroup) return "미그룹";
        const pageOrderLabels = pageGroup.pageKeys
          .map((groupPageKey) => slots.indexOf(groupPageKey))
          .filter((index) => index >= 0)
          .map((index) => `${index + 1}`.padStart(2, "0"));
        if (pageOrderLabels.length > 0) {
          return pageOrderLabels.join("→");
        }
        return pageGroup.label || "그룹";
      })();
      return {
        key: `proto-display-${displayIndex}-${mappedEntry?.stepKey ?? "none"}`,
        displayIndex,
        chipLabel,
        title: `${sceneLabel} ${sceneTitle}`,
        mappedPlayIdx,
        publishStateKey: publishState.key,
        publishStateLabel: publishState.label,
        groupLabel,
      };
    });
  }, [
    pageGroupByPageKey,
    playStepCount,
    prototypeDisplayStepCount,
    playStepEntries,
    prototypeDisplayToPlayIndex,
    slots,
  ]);
  const prototypeSourceMediaUrl = useMemo(() => {
    const activeCanonicalMediaUrl = resolvePreviewMediaUrl(activePageGroupCanonicalMediaUrl);
    const activeCurrentSceneUrl = resolvePreviewMediaUrl(activePlayState?.currentScene?.mediaUrl ?? null);
    const activePreviousSceneUrl = resolvePreviewMediaUrl(activePlayState?.previousScene?.mediaUrl ?? null);
    const activeCurrentPageUrl = primaryPreviewMediaUrl(activePlayState?.currentPage ?? null, playFallbackMediaUrl);
    const activePreviousPageUrl = primaryPreviewMediaUrl(activePlayState?.previousPage ?? null, playFallbackMediaUrl);
    const activeCurrentSceneVideo = resolveSceneIsVideo(
      activePlayState?.currentScene ?? undefined,
      activeCurrentSceneUrl,
    );
    const activePreviousSceneVideo = resolveSceneIsVideo(
      activePlayState?.previousScene ?? undefined,
      activePreviousSceneUrl,
    );
    const tryResolveFromIndex = (index: number) => {
      const entry = playStepEntries[index];
      if (!entry) return null;
      const preferred = resolvePreviewMediaUrl(entry.scene?.mediaUrl);
      if (preferred && !resolveSceneIsVideo(entry.scene ?? undefined, preferred)) {
        return preferred;
      }
      const fallback = primaryPreviewMediaUrl(entry.page, playFallbackMediaUrl);
      if (!fallback) return null;
      if (resolveSceneIsVideo(entry.scene ?? undefined, fallback)) return null;
      return fallback;
    };
    const candidates = [
      activeCanonicalMediaUrl,
      activeCurrentSceneVideo ? null : activeCurrentSceneUrl,
      activePreviousSceneVideo ? null : activePreviousSceneUrl,
      activeCurrentPageUrl,
      activePreviousPageUrl,
      tryResolveFromIndex(prototypeCurrentPlayIdx),
      tryResolveFromIndex(prototypePrevPlayIdx),
      ...prototypeDisplayPlayIndexes.map((index) => tryResolveFromIndex(index)),
      tryResolveFromIndex(playIdx),
      resolvePreviewMediaUrl(playFallbackMediaUrl),
    ];
    for (const candidate of candidates) {
      if (candidate) return candidate;
    }
    return null;
  }, [
    activePageGroupCanonicalMediaUrl,
    activePlayState?.currentPage,
    activePlayState?.currentScene,
    activePlayState?.previousPage,
    activePlayState?.previousScene,
    playFallbackMediaUrl,
    playIdx,
    playStepEntries,
    prototypeDisplayPlayIndexes,
    prototypeCurrentPlayIdx,
    prototypePrevPlayIdx,
  ]);
  const prototypeSourceMediaAspect = useMemo(() => {
    const sourceMediaUrl = resolvePreviewMediaUrl(prototypeSourceMediaUrl);
    if (!sourceMediaUrl) return null;
    const knownAspect = playImageAspectRatioByUrl[sourceMediaUrl];
    if (typeof knownAspect === "number" && Number.isFinite(knownAspect) && knownAspect > 0.05) {
      return knownAspect;
    }
    return null;
  }, [playImageAspectRatioByUrl, prototypeSourceMediaUrl]);
  const prototypeSourceLayout = useMemo(() => {
    const frameWidth = prototypeSourceFrameSize.width;
    const frameHeight = prototypeSourceFrameSize.height;
    if (!(frameWidth > 0) || !(frameHeight > 0)) {
      return {
        frameWidth,
        frameHeight,
        mediaLeftPx: 0,
        mediaTopPx: 0,
        mediaWidthPx: Math.max(0, frameWidth),
        mediaHeightPx: Math.max(0, frameHeight),
        mediaLeftPercent: 0,
        mediaTopPercent: 0,
        mediaWidthPercent: 100,
        mediaHeightPercent: 100,
        viewfinderWidthPx: 0,
        viewfinderWidthPercent: 26,
      };
    }
    const frameAspect = frameWidth / frameHeight;
    const mediaAspect = prototypeSourceMediaAspect ?? frameAspect;
    let mediaWidthPx = frameWidth;
    let mediaHeightPx = frameHeight;
    let mediaLeftPx = 0;
    let mediaTopPx = 0;
    if (Number.isFinite(mediaAspect) && mediaAspect > 0) {
      if (mediaAspect >= frameAspect) {
        mediaWidthPx = frameWidth;
        mediaHeightPx = frameWidth / mediaAspect;
        mediaTopPx = (frameHeight - mediaHeightPx) / 2;
      } else {
        mediaHeightPx = frameHeight;
        mediaWidthPx = frameHeight * mediaAspect;
        mediaLeftPx = (frameWidth - mediaWidthPx) / 2;
      }
    }
    const mediaLeftPercent = (mediaLeftPx / frameWidth) * 100;
    const mediaTopPercent = (mediaTopPx / frameHeight) * 100;
    const mediaWidthPercent = (mediaWidthPx / frameWidth) * 100;
    const mediaHeightPercent = (mediaHeightPx / frameHeight) * 100;
    const viewfinderWidthPx = clamp(
      mediaHeightPx * PROTOTYPE_VIEWPORT_ASPECT,
      36,
      mediaWidthPx,
    );
    const viewfinderWidthPercent = (viewfinderWidthPx / frameWidth) * 100;
    return {
      frameWidth,
      frameHeight,
      mediaLeftPx,
      mediaTopPx,
      mediaWidthPx,
      mediaHeightPx,
      mediaLeftPercent,
      mediaTopPercent,
      mediaWidthPercent,
      mediaHeightPercent,
      viewfinderWidthPx,
      viewfinderWidthPercent,
    };
  }, [prototypeSourceFrameSize.height, prototypeSourceFrameSize.width, prototypeSourceMediaAspect]);
  const prototypePercentToFramePercent = useCallback((percent: number) => {
    const safePercent = clamp(percent, 0, 100);
    const frameWidth = prototypeSourceLayout.frameWidth;
    const mediaWidth = prototypeSourceLayout.mediaWidthPx;
    if (!(frameWidth > 0) || !(mediaWidth > 0)) {
      return safePercent;
    }
    const xPx = prototypeSourceLayout.mediaLeftPx + (safePercent / 100) * mediaWidth;
    return clamp((xPx / frameWidth) * 100, 0, 100);
  }, [prototypeSourceLayout.frameWidth, prototypeSourceLayout.mediaLeftPx, prototypeSourceLayout.mediaWidthPx]);
  const prototypeRangeStyle = useMemo(() => {
    const fromPercent = Math.min(normalizedPrototypeStartPercent, normalizedPrototypeEndPercent);
    const toPercent = Math.max(normalizedPrototypeStartPercent, normalizedPrototypeEndPercent);
    const fromFramePercent = prototypePercentToFramePercent(fromPercent);
    const toFramePercent = prototypePercentToFramePercent(toPercent);
    return {
      left: `${fromFramePercent}%`,
      width: `${Math.max(1, toFramePercent - fromFramePercent)}%`,
      top: `${prototypeSourceLayout.mediaTopPercent}%`,
      height: `${prototypeSourceLayout.mediaHeightPercent}%`,
      bottom: "auto",
    } as React.CSSProperties;
  }, [
    normalizedPrototypeEndPercent,
    normalizedPrototypeStartPercent,
    prototypePercentToFramePercent,
    prototypeSourceLayout.mediaHeightPercent,
    prototypeSourceLayout.mediaTopPercent,
  ]);
  const prototypeSourcePoints = useMemo(() => {
    const points: Array<{ key: "start" | "center" | "end"; label: string; percent: number }> = [
      { key: "start", label: "좌", percent: normalizedPrototypeStartPercent },
    ];
    if (prototypeCameraStops === 3) {
      points.push({ key: "center", label: "중앙", percent: normalizedPrototypeCenterPercent });
    }
    points.push({ key: "end", label: "우", percent: normalizedPrototypeEndPercent });
    return points;
  }, [
    normalizedPrototypeCenterPercent,
    normalizedPrototypeEndPercent,
    normalizedPrototypeStartPercent,
    prototypeCameraStops,
  ]);
  const readPrototypeSourcePercent = useCallback((clientX: number) => {
    const frame = prototypeSourceFrameRef.current;
    if (!frame) return null;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const fallbackWidth = rect.width;
    const mediaLeftPx = prototypeSourceLayout.frameWidth > 0
      ? (prototypeSourceLayout.mediaLeftPx / prototypeSourceLayout.frameWidth) * rect.width
      : 0;
    const mediaWidthPx = prototypeSourceLayout.frameWidth > 0
      ? (prototypeSourceLayout.mediaWidthPx / prototypeSourceLayout.frameWidth) * rect.width
      : fallbackWidth;
    if (!(mediaWidthPx > 0)) return null;
    return clamp(((clientX - rect.left - mediaLeftPx) / mediaWidthPx) * 100, 0, 100);
  }, [
    prototypeSourceLayout.frameWidth,
    prototypeSourceLayout.mediaLeftPx,
    prototypeSourceLayout.mediaWidthPx,
  ]);
  const handlePrototypeSourcePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!prototypeSourceMediaUrl) return;
    const point = resolvePrototypeEditablePoint(prototypeActivePoint);
    const percent = readPrototypeSourcePercent(event.clientX);
    if (percent == null) return;
    setPrototypePointPercent(point, percent);
    setPlayStepProgress(0);
    prototypeSourceDragRef.current = { pointerId: event.pointerId, point };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const handlePrototypeSourcePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = prototypeSourceDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const percent = readPrototypeSourcePercent(event.clientX);
    if (percent == null) return;
    setPrototypePointPercent(drag.point, percent);
    setPlayStepProgress(0);
    event.preventDefault();
  };
  const handlePrototypeSourcePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = prototypeSourceDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    prototypeSourceDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };
  const handlePrototypeViewfinderPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>, point: "start" | "center" | "end") => {
      if (!prototypeSourceMediaUrl) return;
      event.stopPropagation();
      const editablePoint = resolvePrototypeEditablePoint(point);
      setPrototypeActivePoint(editablePoint);
      const percent = readPrototypeSourcePercent(event.clientX);
      if (percent != null) {
        setPrototypePointPercent(editablePoint, percent);
        setPlayStepProgress(0);
      }
      prototypeSourceDragRef.current = { pointerId: event.pointerId, point: editablePoint };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
    },
    [
      prototypeSourceMediaUrl,
      readPrototypeSourcePercent,
      resolvePrototypeEditablePoint,
      setPrototypePointPercent,
      setPrototypeActivePoint,
    ],
  );
  const handlePrototypeViewfinderPointerMove = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = prototypeSourceDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const percent = readPrototypeSourcePercent(event.clientX);
      if (percent == null) return;
      setPrototypePointPercent(drag.point, percent);
      setPlayStepProgress(0);
      event.preventDefault();
    },
    [readPrototypeSourcePercent, setPrototypePointPercent],
  );
  const handlePrototypeViewfinderPointerEnd = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      const drag = prototypeSourceDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      prototypeSourceDragRef.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [],
  );
  const hasGroupedRun = Boolean(
    (activeSceneGroupRun && activeSceneGroupRun.sceneIndexes.length > 1)
    || pageGroups.length > 0,
  );
  const hasGroupCandidates = samePhotoGroupCandidates.length > 0;
  const activeSceneGroupPreviewItems = useMemo(() => {
    if (!selectedPage || activeSceneGroupRows.length === 0) return [] as Array<{
      key: string;
      label: string;
      index: number;
      mediaUrl: string | null;
      mediaType: "image" | "video";
      previewStyle: React.CSSProperties | undefined;
      fromX: number;
      toX: number;
    }>;
    return activeSceneGroupRows.map((row) => {
      const scene = selectedPage.scenes[row.index];
      const mediaUrl =
        resolvePreviewMediaUrl(scene?.mediaUrl) ??
        resolvePreviewMediaUrl(selectedPage.firstImageUrl) ??
        null;
      const mediaType: "image" | "video" = resolveSceneIsVideo(scene, mediaUrl)
        ? "video"
        : "image";
      const segment = resolveScenePanSegment({
        options: scene?.options,
        sceneIndex: row.groupIndex,
        sceneCount: row.groupCount,
        isWideImage: true,
      });
      const midX = interpolatePanX(segment, 0.5);
      const centerX = mapPanXToPercent(midX, segment.axisMin, segment.axisMax);
      const centerY = clamp(14 + (72 / Math.max(1, row.groupCount)) * row.groupIndex, 8, 92);
      const previewStyle: React.CSSProperties | undefined =
        mediaType === "image"
          ? {
              objectPosition: `${centerX.toFixed(2)}% ${centerY.toFixed(2)}%`,
              transform: "scale(1.12)",
              transformOrigin: `${centerX.toFixed(2)}% ${centerY.toFixed(2)}%`,
            }
          : undefined;
      return {
        key: `${row.index}:${scene?.id ?? row.label}`,
        label: row.label,
        index: row.index,
        mediaUrl,
        mediaType,
        previewStyle,
        fromX: row.fromX,
        toX: row.toX,
      };
    });
  }, [activeSceneGroupRows, selectedPage]);
  const groupPanStartPercent = useMemo(
    () => Math.round(panXToPercent(groupPanStartDraft)),
    [groupPanStartDraft],
  );
  const groupPanEndPercent = useMemo(
    () => Math.round(panXToPercent(groupPanEndDraft)),
    [groupPanEndDraft],
  );
  const groupPanRangeLeftPercent = Math.min(groupPanStartPercent, groupPanEndPercent);
  const groupPanRangeWidthPercent = Math.max(1, Math.abs(groupPanEndPercent - groupPanStartPercent));
  const groupPanSourceMediaUrl = useMemo(
    () =>
      activeSceneGroupPreviewItems.find((item) => item.mediaType === "image" && item.mediaUrl)?.mediaUrl
      ?? activeSceneGroupPreviewItems[0]?.mediaUrl
      ?? null,
    [activeSceneGroupPreviewItems],
  );
  const totalPageCount = slots.length + (coverPage ? 1 : 0);
  const appPreviewPage = useMemo(() => {
    if (coverPage && hasPreviewMedia(coverPage)) return coverPage;
    if (selectedPage && hasPreviewMedia(selectedPage)) return selectedPage;
    for (const slug of slots) {
      const page = pages.get(slug);
      if (!page) continue;
      if (hasPreviewMedia(page)) return page;
    }
    if (slots.length === 0) return null;
    return pages.get(slots[0]) ?? null;
  }, [coverPage, selectedPage, slots, pages]);
  const publishChecks = useMemo(() => {
    const hasCoverTitle = normalizedCoverTitle.length > 0;
    const hasCoverMedia = !!coverAssetId;
    const hasAtLeastOneArticle = slots.length > 0;
    const hasPendingChanges = coverDirty || coverMetaDirty || coverPlacementDirty;
    return [
      {
        key: "cover-title",
        label: "표지 제목 입력",
        ok: hasCoverTitle,
        help: hasCoverTitle ? "완료" : "표지 제목이 비어있습니다.",
      },
      {
        key: "cover-media",
        label: "표지 미디어 선택",
        ok: hasCoverMedia,
        help: hasCoverMedia ? "완료" : "표지 이미지/비디오를 선택하세요.",
      },
      {
        key: "article-count",
        label: "매거진 본문 페이지",
        ok: hasAtLeastOneArticle,
        help: hasAtLeastOneArticle ? `${slots.length}개 페이지 연결됨` : "최소 1개 아티클이 필요합니다.",
      },
      {
        key: "pending",
        label: "저장 상태",
        ok: !hasPendingChanges,
        help: hasPendingChanges ? "저장되지 않은 표지 변경사항이 있습니다." : "저장 완료 상태",
      },
    ];
  }, [coverAssetId, coverDirty, coverMetaDirty, coverPlacementDirty, normalizedCoverTitle, slots.length]);
  const publishBlockingCount = publishChecks.filter((check) => !check.ok && check.key !== "pending").length;
  const publishWarningOnly = publishChecks.some((check) => !check.ok && check.key === "pending");
  const flash = (msg: string) => { setOk(msg); setErr(null); };
  const toArticlePage = (detail: AdminArticleDetail): ArticlePage => {
    const nativeImageUrl = firstImg(detail) ?? resolvePreviewMediaUrl(detail.cover?.url ?? null);
    const coverFallback = resolvePreviewMediaUrl(coverPreviewUrl);
    return {
      slug: detail.slug,
      title: detail.title,
      dek: detail.dek,
      status: detail.status,
      scenes: extractScenes(detail),
      allBlocks: detail.blocks,
      firstImageUrl: nativeImageUrl ?? coverFallback ?? null,
      hasNativeMedia: Boolean(nativeImageUrl),
      updatedAt: detail.updatedAt,
    };
  };

  /* ── Load data ── */
  useEffect(() => {
    let c = false;
    (async () => {
      setLoading(true);
      try {
        const [mRes, aRes] = await Promise.all([
          listAdminMagazines({ page: 1, pageSize: 100 }),
          listAdminArticles({ status: "published", page: 1, pageSize: 100 }),
        ]);
        if (c) return;
        setMagazines(mRes.items); setPubArticles(aRes.items);
        if (mRes.items.length > 0) {
          const storedSelectedId =
            typeof window !== "undefined"
              ? window.localStorage.getItem(MAGAZINE_SELECTED_ID_STORAGE_KEY)?.trim()
              : null;
          const nextSelectedId =
            (storedSelectedId && mRes.items.some((item) => item.id === storedSelectedId))
              ? storedSelectedId
              : mRes.items[0].id;
          setSelectedMagId(nextSelectedId);
        }
      } catch (e) { if (!c) setErr(toErrorText(e)); }
      finally { if (!c) setLoading(false); }
    })();
    return () => { c = true; };
  }, []);

  useEffect(() => {
    if (!selectedMagId) { setSections([]); setSlots([]); return; }
    let c = false;
    (async () => {
      setErr(null);
      try {
        const cur = await getAdminMagazineCuration(selectedMagId);
        if (c) return;
        const secs = (cur.sections ?? [])
          .map((s: MagazineSection) => ({ ...s, articleSlugs: sanitize(s.articleSlugs ?? []) }))
          .filter((s: MagazineSection) => s.articleSlugs.length > 0);
        setSections(secs);
        const orderedSlugs = sanitize(
          secs.flatMap((section: MagazineSection) => section.articleSlugs ?? []),
        );
        setSlots(orderedSlugs);
        const framesSection = secs.find((section: MagazineSection) => isFramesSectionKey(section.key)) ?? null;
        const framesSectionSlugs = sanitize(framesSection?.articleSlugs ?? []);
        const canRestoreByRanges =
          Boolean(framesSection)
          && orderedSlugs.length > 0
          && isSameStringArray(framesSectionSlugs, orderedSlugs);
        const restoredRanges = canRestoreByRanges
          ? decodeFramesGroupRangesFromKey(framesSection?.key)
          : [];
        if (restoredRanges.length > 0 && orderedSlugs.length > 0) {
          setPageGroups((prev) => {
            const restoredGroups = buildPageGroupsFromRanges(orderedSlugs, restoredRanges, prev);
            if (restoredGroups.length === 0) return prev;
            let changed = false;
            const next = [...prev];
            restoredGroups.forEach((group) => {
              const matchedIndex = next.findIndex((row) => isSameStringArray(row.pageKeys, group.pageKeys));
              if (matchedIndex >= 0) {
                const matched = next[matchedIndex];
                if (
                  matched.label === group.label
                  && matched.pageKeys.length === group.pageKeys.length
                  && matched.pageKeys.every((pageKey, index) => pageKey === group.pageKeys[index])
                ) {
                  return;
                }
                next[matchedIndex] = {
                  ...matched,
                  pageKeys: group.pageKeys,
                  label: matched.label || group.label,
                };
                changed = true;
                return;
              }
              next.push(group);
              changed = true;
            });
            return changed ? next : prev;
	          });
	        }
	        setInspectorMode("cover");
	        setAdvancedArticleInspectorOpen(false);
	        setSelectedPageIdx(null);
	      } catch (e) { if (!c) { setErr(toErrorText(e)); setSections([]); setSlots([]); } }
	    })();
    return () => { c = true; };
  }, [selectedMagId]);

  useEffect(() => {
    if (!selectedMagId) {
      setCoverAssetId(null);
      setCoverPreviewUrl(null);
      setCoverPreviewAlt("");
      setCoverTitleDraft("");
      setCoverSubtitleDraft("");
      setCoverPlacementDraft(DEFAULT_COVER_PLACEMENT);
      setCoverPickerOpen(false);
      setCoverHoldPickerOpen(false);
      setCoverDirty(false);
      setCoverLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setCoverLoading(true);
      try {
        const detail = await getAdminMagazine(selectedMagId);
        if (cancelled) return;
        setCoverAssetId(detail.coverAssetId ?? null);
        setCoverPreviewUrl(detail.cover?.url ? resolveRenderableAssetUrl(detail.cover.url, ADMIN_API_BASE_URL) : null);
        setCoverPreviewAlt(detail.cover?.alt ?? "");
        setCoverTitleDraft(detail.title);
        setCoverSubtitleDraft(detail.subtitle ?? "");
        setCoverPlacementDraft(normalizeCoverPlacement(detail.coverPlacement));
        setCoverDirty(false);
      } catch (error) {
        if (cancelled) return;
        setErr(toErrorText(error));
      } finally {
        if (!cancelled) {
          setCoverLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedMagId]);

  /* Load article details */
  useEffect(() => {
    if (slots.length === 0) {
      setPages(new Map());
      return;
    }
    let c = false;
    (async () => {
      const results = await Promise.allSettled(slots.map((s: string) => getAdminArticle(s)));
      if (c) return;
      const next = new Map<string, ArticlePage>();
      results.forEach((r: PromiseSettledResult<AdminArticleDetail>, i: number) => {
        if (r.status === "fulfilled") {
          next.set(slots[i], toArticlePage(r.value));
        }
      });
      setPages(next);
    })();
    return () => { c = true; };
  }, [slots, pageReloadTick]);

  useEffect(() => {
    setPages((prev) => {
      if (prev.size === 0) return prev;
      const fallback = resolvePreviewMediaUrl(coverPreviewUrl);
      let changed = false;
      const next = new Map<string, ArticlePage>();
      prev.forEach((page, slug) => {
        if (page.hasNativeMedia) {
          next.set(slug, page);
          return;
        }
        const nextImage = fallback ?? null;
        if (page.firstImageUrl === nextImage) {
          next.set(slug, page);
          return;
        }
        changed = true;
        next.set(slug, { ...page, firstImageUrl: nextImage });
      });
      return changed ? next : prev;
    });
  }, [coverPreviewUrl]);

  useEffect(() => {
    const handleFocus = () => {
      setPageReloadTick((prev) => prev + 1);
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        setPageReloadTick((prev) => prev + 1);
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (slots.length === 0) {
      setSelectedPageIdx(null);
      return;
    }
    if (inspectorMode === "cover") {
      setSelectedPageIdx(null);
      return;
    }
    setSelectedPageIdx((prev) => {
      if (prev !== null && prev >= 0 && prev < slots.length) {
        const current = pages.get(slots[prev]);
        if (hasPreviewMedia(current)) return prev;
      }
      const withMediaIndex = slots.findIndex((slug: string) => {
        const page = pages.get(slug);
        return hasPreviewMedia(page);
      });
      return withMediaIndex >= 0 ? withMediaIndex : 0;
    });
  }, [inspectorMode, slots, pages]);

  useEffect(() => {
    if (selectedPageIdx !== null) {
      setInspectorMode("article");
    }
  }, [selectedPageIdx]);

  useEffect(() => {
    if (inspectorMode !== "cover") return;
    setSelectedPageIdx((prev) => (prev === null ? prev : null));
    setSelectedPageIdxs((prev) => (prev.length === 0 ? prev : []));
    setPageSelectionAnchorIdx((prev) => (prev === null ? prev : null));
    if (advancedArticleInspectorOpen) {
      setAdvancedArticleInspectorOpen(false);
    }
  }, [advancedArticleInspectorOpen, inspectorMode]);

  useEffect(() => {
    setSelectedSceneIdx(0);
  }, [selectedPage?.slug]);

  useEffect(() => {
    if (!selectedPage) {
      setSceneDraft(null);
      return;
    }
    const safeSceneIdx = Math.max(0, Math.min(selectedSceneIdx, Math.max(0, selectedPage.scenes.length - 1)));
    const targetScene = selectedPage.scenes[safeSceneIdx];
    setSceneDraft(buildSceneDraft(targetScene, selectedPage, safeSceneIdx));
  }, [selectedPage, selectedSceneIdx]);

  useEffect(() => {
    if (!sceneDraft) return;
    setGroupPanStartDraft(normalizePanX(sceneDraft.panXStart, 0));
    setGroupPanEndDraft(normalizePanX(sceneDraft.panXEnd, 500));
    setGroupPanDurationDraft(normalizePanDuration(sceneDraft.panDurationMs, 3200));
    setGroupPanDirectionDraft(sceneDraft.panDirection ?? "forward");
  }, [sceneDraft?.id, activeSceneGroupRun?.groupOrder]);

  useEffect(() => {
    if (existingMagazineAnimationGroup) {
      setMagAnimTransitionDraft(existingMagazineAnimationGroup.transition);
      setMagAnimTriggerDraft(existingMagazineAnimationGroup.triggerMode);
      setMagAnimPanStartDraft(existingMagazineAnimationGroup.panXStart);
      setMagAnimPanEndDraft(existingMagazineAnimationGroup.panXEnd);
      setMagAnimPanDurationDraft(existingMagazineAnimationGroup.panDurationMs);
      setMagAnimPanDirectionDraft(existingMagazineAnimationGroup.panDirection);
      return;
    }
    setMagAnimTransitionDraft("smart");
    setMagAnimTriggerDraft("scroll");
    setMagAnimPanStartDraft(0);
    setMagAnimPanEndDraft(500);
    setMagAnimPanDurationDraft(3200);
    setMagAnimPanDirectionDraft("forward");
  }, [existingMagazineAnimationGroup?.id, magazineAnimationTargetSlugs.join("|")]);

  useEffect(() => {
    if (playImageTargets.length === 0) return;
    let cancelled = false;
    for (const mediaUrl of playImageTargets) {
      if (!mediaUrl) continue;
      if (playImageAspectRatioByUrl[mediaUrl]) continue;
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        if (cancelled) return;
        if (!image.naturalWidth || !image.naturalHeight) return;
        markPreviewMediaReady(mediaUrl);
        setPlayImageAspectRatioByUrl((prev) => {
          if (prev[mediaUrl]) return prev;
          return {
            ...prev,
            [mediaUrl]: image.naturalWidth / image.naturalHeight,
          };
        });
      };
      image.src = mediaUrl;
    }
    return () => {
      cancelled = true;
    };
  }, [playImageAspectRatioByUrl, playImageTargets]);

  useEffect(() => {
    if (!prototypeDemoOpen) return;
    const frame = prototypeSourceFrameRef.current;
    if (!frame) return;
    const updateSize = () => {
      const nextWidth = frame.clientWidth;
      const nextHeight = frame.clientHeight;
      setPrototypeSourceFrameSize((prev) => {
        if (Math.abs(prev.width - nextWidth) < 0.5 && Math.abs(prev.height - nextHeight) < 0.5) {
          return prev;
        }
        return { width: nextWidth, height: nextHeight };
      });
    };
    updateSize();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateSize);
      return () => {
        window.removeEventListener("resize", updateSize);
      };
    }
    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(frame);
    return () => {
      observer.disconnect();
    };
  }, [prototypeDemoOpen, prototypeSourceMediaUrl]);

  /* ── Play mode (Figma Play) ── */
  useEffect(() => {
    if (playInteractionMode !== "auto") return;
    if (!isPlaying || playStepCount === 0) return;
    playTimer.current = setInterval(() => {
      setPlayIdx((prev) => {
        const min = playScrollRange.startIndex;
        const max = playScrollRange.endIndex;
        const safePrev = clamp(prev, min, max);
        const next = safePrev + 1;
        if (next > max) return min;
        return next;
      });
    }, playStepMs);
    return () => { if (playTimer.current) clearInterval(playTimer.current); };
  }, [isPlaying, playInteractionMode, playScrollRange.endIndex, playScrollRange.startIndex, playStepCount, playStepMs]);

  useEffect(() => {
    if (playStepCount === 0) {
      setPlayIdx(0);
      setPlayStepProgress(0);
      setPlayScrollStartStep(1);
      setPlayScrollEndStep(1);
      playScrollRangeInitializedRef.current = false;
      return;
    }
    if (!playScrollRangeInitializedRef.current) {
      setPlayScrollStartStep(1);
      setPlayScrollEndStep(playStepCount);
      playScrollRangeInitializedRef.current = true;
    } else {
      setPlayScrollStartStep((prev) => clamp(Number.isFinite(prev) ? prev : 1, 1, playStepCount));
      setPlayScrollEndStep((prev) => clamp(Number.isFinite(prev) ? prev : playStepCount, 1, playStepCount));
    }
    setPlayIdx((prev) => Math.min(prev, playStepCount - 1));
  }, [playStepCount]);

  useEffect(() => {
    if (playStepCount <= 0) return;
    setPlayIdx((prev) => clamp(prev, playScrollRange.startIndex, playScrollRange.endIndex));
  }, [playScrollRange.endIndex, playScrollRange.startIndex, playStepCount]);

  useEffect(() => {
    if (playUseMagazineFullRange) return;
    if (!activePageGroup || playStepCount <= 0) return;
    const hitIndexes = playStepEntries
      .map((entry, index) => (activePageGroup.pageKeys.includes(entry.pageKey) ? index : -1))
      .filter((index) => index >= 0);
    if (hitIndexes.length === 0) return;
    const nextStart = (hitIndexes[0] ?? 0) + 1;
    const nextEnd = (hitIndexes[hitIndexes.length - 1] ?? 0) + 1;
    setPlayScrollStartStep((prev) => (prev === nextStart ? prev : nextStart));
    setPlayScrollEndStep((prev) => (prev === nextEnd ? prev : nextEnd));
    setPlayIdx((prev) => clamp(prev, nextStart - 1, nextEnd - 1));
  }, [activePageGroup, playStepCount, playStepEntries, playUseMagazineFullRange]);

  useEffect(() => {
    if (playInteractionMode === "auto") {
      return;
    }
    setIsPlaying(false);
    setPlayStepProgress(0);
    playLastScrollStepAtRef.current = 0;
    playScrollLockUntilRef.current = 0;
  }, [playInteractionMode]);

  useEffect(() => {
    if (previewMode !== "app") return;
    if (selectedMag?.status === "published") {
      setAppPreviewVariant("live");
      return;
    }
    setAppPreviewVariant("editor");
  }, [previewMode, selectedMag?.status]);

  useEffect(() => {
    if (publishPreviewStepCount <= 0) {
      setPublishPreviewIdx(0);
      return;
    }
    setPublishPreviewIdx((prev) =>
      clamp(prev, 0, Math.max(0, publishPreviewStepCount - 1)),
    );
  }, [publishPreviewStepCount]);

  useEffect(() => {
    if (!publishConfirmOpen) {
      setPublishPreviewPlaying(false);
      publishPreviewLastScrollStepAtRef.current = 0;
      publishPreviewScrollLockUntilRef.current = 0;
      publishPreviewTouchDragRef.current = null;
      if (publishPreviewTimerRef.current) {
        clearInterval(publishPreviewTimerRef.current);
        publishPreviewTimerRef.current = null;
      }
      return;
    }
    if (!publishPreviewPlaying || publishPreviewStepCount <= 1) {
      if (publishPreviewTimerRef.current) {
        clearInterval(publishPreviewTimerRef.current);
        publishPreviewTimerRef.current = null;
      }
      return;
    }
    publishPreviewTimerRef.current = setInterval(() => {
      setPublishPreviewIdx((prev) => (prev + 1) % publishPreviewStepCount);
    }, Math.max(900, playStepMs));
    return () => {
      if (publishPreviewTimerRef.current) {
        clearInterval(publishPreviewTimerRef.current);
        publishPreviewTimerRef.current = null;
      }
    };
  }, [playStepMs, publishConfirmOpen, publishPreviewPlaying, publishPreviewStepCount]);

  useEffect(() => {
    if (!prototypeDemoOpen) return;
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePrototypeDemo();
        return;
      }
      if (playStepCount <= 1) return;
      if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        const nextDisplayIndex = clamp(
          prototypeDisplayStepIdx + 1,
          0,
          Math.max(0, prototypeDisplayStepCount - 1),
        );
        handlePrototypeStepJump(nextDisplayIndex, { force: true });
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        const nextDisplayIndex = clamp(
          prototypeDisplayStepIdx - 1,
          0,
          Math.max(0, prototypeDisplayStepCount - 1),
        );
        handlePrototypeStepJump(nextDisplayIndex, { force: true });
      }
    };
    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("keydown", handleKeydown);
    };
  }, [
    playStepCount,
    prototypeDemoOpen,
    prototypeDisplayStepCount,
    prototypeDisplayStepIdx,
  ]);

  useEffect(() => {
    if (!coverStudioOpen) return;
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setCoverStudioOpen(false);
    };
    window.addEventListener("keydown", handleKeydown);
    return () => {
      window.removeEventListener("keydown", handleKeydown);
    };
  }, [coverStudioOpen]);

  useEffect(() => {
    setCoverStudioIntroEnded(false);
  }, [coverStudioOpen, coverMainPreviewUrl, coverHoldPreviewUrl, normalizedCoverPlacement.playbackMode]);

  useEffect(() => {
    if (!prototypeDemoOpen) return;
    if (playStepCount <= 0) return;
    const targetPlayIdx = prototypeDisplayToPlayIndex(prototypeDisplayStepIdx);
    if (targetPlayIdx === playIdx) return;
    setPlayIdx(targetPlayIdx);
  }, [
    playIdx,
    playStepCount,
    prototypeDemoOpen,
    prototypeDisplayStepIdx,
    prototypeDisplayToPlayIndex,
  ]);

  /* ── Handlers ── */
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createTitle.trim()) return;
    setCreateLoading(true); setErr(null);
    try {
      const mag = await createAdminMagazine({
        title: createTitle.trim(),
        slug: createSlug.trim() || createTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/, ""),
        templateKey: "default", themeKey: "dark",
      });
      setMagazines((p: AdminMagazineListItem[]) => [mag as unknown as AdminMagazineListItem, ...p]);
      setSelectedMagId(mag.id);
      setCreateTitle(""); setCreateSlug("");
      flash("매거진 생성됨");
    } catch (e) { setErr(toErrorText(e)); }
    finally { setCreateLoading(false); }
  };

  const openArticleEditorBySlug = (slug: string) => {
    try {
      window.sessionStorage.setItem(ADMIN_ARTICLE_EDIT_TARGET_KEY, slug);
    } catch {
      // ignore storage failures
    }
    const targetHash = `#/articles?article=${encodeURIComponent(slug)}`;
    window.location.hash = targetHash;
    window.setTimeout(() => {
      if (window.location.hash === targetHash) return;
      if (window.location.pathname.endsWith("/admin.html")) {
        window.location.assign(`${window.location.pathname}${targetHash}`);
        return;
      }
      window.location.assign(`/admin.html${targetHash}`);
    }, 120);
  };

  const enableCoverIntroLoopMode = () => {
    if (coverLoading) return;
    setCoverPlacementDraft((prev) => ({ ...prev, playbackMode: "intro_then_loop" }));
  };

  const openCoverLoopVideoPicker = () => {
    if (coverLoading) return;
    enableCoverIntroLoopMode();
    setCoverPickerOpen(true);
  };

  const openCoverIntroVideoPicker = () => {
    if (coverLoading) return;
    enableCoverIntroLoopMode();
    setCoverHoldPickerOpen(true);
  };

  const openCoverPhaseMediaPicker = () => {
    if (coverLoading) return;
    setCoverHoldPickerOpen(true);
  };

  const handleCoverSelected = (asset: AdminAssetItem) => {
    if (coverLoading) return;
    const isVideo = isVideoAssetItem(asset);
    if (normalizedCoverPlacement.playbackMode === "intro_then_loop" && !isVideo) {
      setErr("2단계 표지 모드에서는 반복 화면도 비디오 자산이어야 합니다.");
      return;
    }
    setCoverAssetId(asset.id);
    setCoverPreviewUrl(resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL));
    setCoverPreviewAlt(asset.alt ?? "");
    setCoverPlacementDraft((prev) => ({
      ...prev,
      mediaType: isVideo ? "video" : "image",
    }));
    setCoverDirty(true);
    flash(
      isVideo
        ? "표지 비디오가 선택되었습니다. 저장을 눌러 반영하세요."
        : "표지 이미지가 선택되었습니다. 저장을 눌러 반영하세요.",
    );
  };

  const handleCoverHoldSelected = (asset: AdminAssetItem) => {
    if (coverLoading) return;
    const isVideo = isVideoAssetItem(asset);
    if (normalizedCoverPlacement.playbackMode === "intro_then_loop" && !isVideo) {
      setErr("2단계 표지 모드에서는 인트로도 비디오 자산이어야 합니다.");
      return;
    }
    const holdPreviewUrl = resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL);
    setCoverPlacementDraft((prev) => ({
      ...prev,
      playbackMode: prev.playbackMode === "loop" ? "intro_then_hold" : prev.playbackMode,
      holdAssetId: asset.id,
      holdMediaUrl: holdPreviewUrl,
      holdMediaAlt: asset.alt ?? "",
      holdMediaType: isVideo ? "video" : "image",
    }));
    const isIntroMode = normalizedCoverPlacement.playbackMode === "intro_then_loop";
    flash(
      isIntroMode
        ? "표지 이전 인트로 영상이 선택되었습니다. 저장을 눌러 반영하세요."
        : isVideo
          ? "표지 종료 후 유지 비디오가 선택되었습니다. 저장을 눌러 반영하세요."
          : "표지 종료 후 유지 화면이 선택되었습니다. 저장을 눌러 반영하세요.",
    );
  };

  const handleCoverCleared = () => {
    if (coverLoading) return;
    setCoverAssetId(null);
    setCoverPreviewUrl(null);
    setCoverPreviewAlt("");
    setCoverPlacementDraft(DEFAULT_COVER_PLACEMENT);
    setCoverDirty(true);
    flash("표지가 제거되었습니다. 저장을 눌러 반영하세요.");
  };

  const handleCoverHoldCleared = () => {
    if (coverLoading) return;
    setCoverPlacementDraft((prev) => ({
      ...prev,
      holdAssetId: null,
      holdMediaUrl: null,
      holdMediaAlt: "",
      holdMediaType: null,
      holdX: DEFAULT_COVER_PLACEMENT.holdX,
      holdY: DEFAULT_COVER_PLACEMENT.holdY,
      holdZoom: DEFAULT_COVER_PLACEMENT.holdZoom,
    }));
    flash(
      normalizedCoverPlacement.playbackMode === "intro_then_loop"
        ? "표지 이전 인트로 영상이 제거되었습니다."
        : "표지 종료 후 유지 화면이 제거되었습니다.",
    );
  };

  const updateCoverPlacementFromPointer = (
    mode: "intro" | "hold",
    clientX: number,
    clientY: number,
    rect?: DOMRect | null,
  ) => {
    const targetRect =
      rect
      ?? (mode === "hold"
        ? coverHoldPositionRef.current?.getBoundingClientRect()
        : coverPositionRef.current?.getBoundingClientRect());
    if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) return;
    const x = clamp(((clientX - targetRect.left) / targetRect.width) * 100, 0, 100);
    const y = clamp(((clientY - targetRect.top) / targetRect.height) * 100, 0, 100);
    setCoverPlacementDraft((prev) =>
      mode === "hold"
        ? { ...prev, holdX: x, holdY: y }
        : { ...prev, x, y },
    );
  };

  const bindCoverPlacementDrag = (
    mode: "intro" | "hold",
    initialRect: DOMRect | null,
    clientX: number,
    clientY: number,
  ) => {
    const resolveRect = () =>
      initialRect
      ?? (mode === "hold"
        ? coverHoldPositionRef.current?.getBoundingClientRect()
        : coverPositionRef.current?.getBoundingClientRect())
      ?? null;
    updateCoverPlacementFromPointer(mode, clientX, clientY, resolveRect());
    const onMove = (moveEvent: PointerEvent) => {
      updateCoverPlacementFromPointer(mode, moveEvent.clientX, moveEvent.clientY, resolveRect());
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleCoverPlacementPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    event.preventDefault();
    bindCoverPlacementDrag(
      "intro",
      coverPositionRef.current?.getBoundingClientRect() ?? null,
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverPreviewPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    event.preventDefault();
    bindCoverPlacementDrag(
      "intro",
      event.currentTarget.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverHoldPlacementPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    event.preventDefault();
    bindCoverPlacementDrag(
      "hold",
      coverHoldPositionRef.current?.getBoundingClientRect() ?? null,
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverPlacementMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    event.preventDefault();
    bindCoverPlacementDrag(
      "intro",
      coverPositionRef.current?.getBoundingClientRect() ?? null,
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverPreviewMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    event.preventDefault();
    bindCoverPlacementDrag(
      "intro",
      event.currentTarget.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverHoldPlacementMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    event.preventDefault();
    bindCoverPlacementDrag(
      "hold",
      coverHoldPositionRef.current?.getBoundingClientRect() ?? null,
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverPlacementClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    updateCoverPlacementFromPointer(
      "intro",
      event.clientX,
      event.clientY,
      coverPositionRef.current?.getBoundingClientRect() ?? null,
    );
  };

  const handleCoverPreviewClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    updateCoverPlacementFromPointer(
      "intro",
      event.clientX,
      event.clientY,
      event.currentTarget.getBoundingClientRect(),
    );
  };

  const handleCoverHoldPlacementClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    updateCoverPlacementFromPointer(
      "hold",
      event.clientX,
      event.clientY,
      coverHoldPositionRef.current?.getBoundingClientRect() ?? null,
    );
  };

  const updateCoverCopyPlacementFromPointer = (
    clientX: number,
    clientY: number,
    rect?: DOMRect | null,
    offsetXPct = 0,
    offsetYPct = 0,
  ) => {
    const targetRect = rect ?? coverCopyPositionRef.current?.getBoundingClientRect();
    if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) return;
    setCoverPlacementDraft((prev) => {
      const normalized = normalizeCoverPlacement(prev);
      const maxX = Math.max(0, 100 - normalized.textWidth);
      const rawX = ((clientX - targetRect.left) / targetRect.width) * 100 - offsetXPct;
      const rawY = ((clientY - targetRect.top) / targetRect.height) * 100 - offsetYPct;
      const x = clamp(rawX, 0, maxX);
      const y = clamp(rawY, 0, 100);
      return {
        ...prev,
        textX: x,
        textY: y,
      };
    });
  };

  const bindCoverCopyPlacementDrag = (
    initialRect: DOMRect | null,
    clientX: number,
    clientY: number,
  ) => {
    const resolveRect = () => initialRect ?? coverCopyPositionRef.current?.getBoundingClientRect() ?? null;
    const baseRect = resolveRect();
    const normalized = normalizeCoverPlacement(coverPlacementDraft);
    const pointerXPct = baseRect ? ((clientX - baseRect.left) / baseRect.width) * 100 : normalized.textX;
    const pointerYPct = baseRect ? ((clientY - baseRect.top) / baseRect.height) * 100 : normalized.textY;
    const offsetXPct = pointerXPct - normalized.textX;
    const offsetYPct = pointerYPct - normalized.textY;
    updateCoverCopyPlacementFromPointer(clientX, clientY, baseRect, offsetXPct, offsetYPct);
    const onMove = (moveEvent: PointerEvent) => {
      updateCoverCopyPlacementFromPointer(
        moveEvent.clientX,
        moveEvent.clientY,
        resolveRect(),
        offsetXPct,
        offsetYPct,
      );
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleCoverCopyPlacementPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    if (isTextInputLikeTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    bindCoverCopyPlacementDrag(
      coverCopyPositionRef.current?.getBoundingClientRect() ?? null,
      event.clientX,
      event.clientY,
    );
  };

  const handleCoverCopyPlacementMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (coverLoading) return;
    if (isTextInputLikeTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    bindCoverCopyPlacementDrag(
      coverCopyPositionRef.current?.getBoundingClientRect() ?? null,
      event.clientX,
      event.clientY,
    );
  };

  const handleSceneAssetSelected = (asset: AdminAssetItem) => {
    const resolvedUrl = resolveRenderableAssetUrl(asset.url, ADMIN_API_BASE_URL);
    setSceneDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        assetId: asset.id,
        mediaUrl: resolvedUrl,
        mediaType: isVideoAssetItem(asset) ? "video" : "image",
        mediaAlt: asset.alt?.trim() || prev.title || selectedPage?.title || "scene",
      };
    });
    flash("씬 미디어가 선택되었습니다. 저장을 눌러 반영하세요.");
  };

  const updateSceneCaptionLine = (lineIndex: number, value: string) => {
    setSceneDraft((prev) => {
      if (!prev) return prev;
      const nextLines = [...prev.captionLines];
      nextLines[lineIndex] = value;
      return { ...prev, captionLines: nextLines };
    });
  };

  const applyUpdatedPageToEditor = (
    updated: AdminArticleDetail,
    preferredSceneIdx: number,
  ) => {
    const nextPage = toArticlePage(updated);
    const safeSceneIdx = Math.min(
      Math.max(0, preferredSceneIdx),
      Math.max(0, nextPage.scenes.length - 1),
    );
    setPages((prev) => {
      const next = new Map(prev);
      next.set(updated.slug, nextPage);
      return next;
    });
    setSelectedSceneIdx(safeSceneIdx);
    const refreshedScene = nextPage.scenes[safeSceneIdx] ?? null;
    setSceneDraft(buildSceneDraft(refreshedScene, nextPage, safeSceneIdx));
  };

  const handleAutoGroupSameImageScenes = async (): Promise<boolean> => {
    if (!selectedPage) return false;
    if (selectedPage.status === "published") {
      setErr("발행 아티클은 원본 씬 편집이 불가합니다. Shift 다중선택 + Cmd/Ctrl+G 그룹 워크스페이스를 사용하세요.");
      return false;
    }
    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });
      if (stickyIndices.length < 2) {
        throw new Error("그룹화하려면 씬이 2개 이상 필요합니다.");
      }

      const mediaGroupIds = new Map<string, string>();
      let groupSeq = 1;
      const nextBlocks = [...detail.blocks];
      stickyIndices.forEach((blockIndex, sceneIndex) => {
        const scene = detail.blocks[blockIndex] as StickySceneBlock;
        const mediaKey = resolveStickySceneMediaGroupKey(scene) || `scene-${sceneIndex + 1}`;
        if (!mediaGroupIds.has(mediaKey)) {
          mediaGroupIds.set(mediaKey, `grp-${String(groupSeq).padStart(2, "0")}`);
          groupSeq += 1;
        }
        const requestedTransition = scene.options?.transition ?? "auto";
        const sceneTransition = requestedTransition === "auto" ? "smart" : requestedTransition;
        nextBlocks[blockIndex] = {
          ...scene,
          options: {
            ...(scene.options ?? {}),
            transition: sceneTransition,
            triggerMode: "scroll",
            touchSwipeDistance: normalizeTouchSwipeDistance(scene.options?.touchSwipeDistance, 120),
            smartLinkMode: "manual",
            smartGroupId: mediaGroupIds.get(mediaKey) ?? "",
            panXStart: 0,
            panXEnd: 500,
            panDirection: "forward",
            panDurationMs: normalizePanDuration(scene.options?.panDurationMs, 3200),
          },
        };
      });

      const updated = await updateAdminArticle(detail.id, { blocks: nextBlocks });
      applyUpdatedPageToEditor(updated, selectedSceneIdx);
      setPreviewMode("magazine");
      setPlayInteractionMode("auto");
      setIsPlaying(false);
      flash("같은 이미지 씬을 자동 그룹화했습니다. Smart + x 분할 이동 시연이 활성화됩니다.");
      return true;
    } catch (error) {
      setErr(toErrorText(error));
      return false;
    } finally {
      setSceneSaving(false);
    }
  };

  const handleGroupSelectedPhotoScenes = async (mediaGroupKey?: string): Promise<boolean> => {
    if (!selectedPage) return false;
    if (selectedPage.status === "published") {
      setErr("발행 아티클은 원본 씬 편집이 불가합니다. Shift 다중선택 + Cmd/Ctrl+G 그룹 워크스페이스를 사용하세요.");
      return false;
    }
    const targetMediaGroupKey = mediaGroupKey ?? selectedSceneMediaGroupKey;
    if (!targetMediaGroupKey) {
      setErr("현재 씬에 그룹핑 가능한 이미지가 없습니다.");
      return false;
    }
    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });
      const matchingIndices = stickyIndices.filter((blockIndex) => {
        const scene = detail.blocks[blockIndex] as StickySceneBlock;
        return resolveStickySceneMediaGroupKey(scene) === targetMediaGroupKey;
      });
      if (matchingIndices.length < 2) {
        throw new Error("같은 사진 그룹핑은 동일 이미지 씬이 2개 이상일 때 가능합니다.");
      }
      const existingGroupId = matchingIndices
        .map((blockIndex) => {
          const scene = detail.blocks[blockIndex] as StickySceneBlock;
          return normalizeSmartGroupId(scene.options?.smartGroupId);
        })
        .find(Boolean);
      const groupId = existingGroupId || `grp-photo-${Date.now().toString(36).slice(-5)}`;
      const nextBlocks = [...detail.blocks];
      matchingIndices.forEach((blockIndex) => {
        const scene = detail.blocks[blockIndex] as StickySceneBlock;
        const requestedTransition = scene.options?.transition ?? "auto";
        const sceneTransition = requestedTransition === "auto" ? "smart" : requestedTransition;
        const rawPanStart = normalizePanX(scene.options?.panXStart, 0);
        const rawPanEnd = normalizePanX(scene.options?.panXEnd, 500);
        const hasPanRange = Math.abs(rawPanEnd - rawPanStart) >= 1;
        nextBlocks[blockIndex] = {
          ...scene,
          options: {
            ...(scene.options ?? {}),
            transition: sceneTransition,
            triggerMode: "scroll",
            touchSwipeDistance: normalizeTouchSwipeDistance(scene.options?.touchSwipeDistance, 120),
            smartLinkMode: "manual",
            smartGroupId: groupId,
            panXStart: hasPanRange ? rawPanStart : 0,
            panXEnd: hasPanRange ? rawPanEnd : 500,
            panDirection: scene.options?.panDirection ?? "forward",
            panDurationMs: normalizePanDuration(scene.options?.panDurationMs, 3200),
          },
        };
      });
      const updated = await updateAdminArticle(detail.id, { blocks: nextBlocks });
      applyUpdatedPageToEditor(updated, selectedSceneIdx);
      activateScrollDemoMode(false);
      flash(`선택 사진 그룹핑 완료: ${matchingIndices.length}개 씬`);
      return true;
    } catch (error) {
      setErr(toErrorText(error));
      return false;
    } finally {
      setSceneSaving(false);
    }
  };

  const handleGroupSelectedPages = async (): Promise<boolean> => {
    const selectedIndexes = selectedPageIdxs
      .filter((index) => index >= 0 && index < slots.length)
      .sort((a, b) => a - b);
    if (selectedIndexes.length < 2) {
      setErr("Shift+클릭으로 아티클 2개 이상을 선택한 뒤 Cmd/Ctrl+G를 누르세요.");
      return false;
    }
    const targetSlugs = selectedIndexes
      .map((index) => slots[index])
      .filter((slug): slug is string => Boolean(slug));
    if (targetSlugs.length < 2) {
      setErr("그룹화할 아티클 선택이 올바르지 않습니다. 다시 선택해주세요.");
      return false;
    }

    setSceneSaving(true);
    setErr(null);
    try {
      const missingMediaSlugs = targetSlugs.filter((slug) => {
        const page = pages.get(slug) ?? null;
        return !primaryPreviewMediaUrl(page, coverFallbackMediaUrl);
      });
      if (missingMediaSlugs.length > 0) {
        throw new Error(`그룹화할 수 없는 페이지(미디어 없음): ${missingMediaSlugs.join(", ")}`);
      }
      const existingGroup = pageGroups.find((group) => isSameStringArray(group.pageKeys, targetSlugs));
      const groupId = existingGroup?.id ?? `maggrp-${Date.now().toString(36).slice(-6)}`;
      const nextPanStart = normalizePanX(groupPanStartDraft, 0);
      const nextPanEnd = normalizePanX(groupPanEndDraft, 500);
      const nextPanDuration = normalizePanDuration(groupPanDurationDraft, 3200);
      const groupLabel =
        existingGroup?.label
        ?? `${selectedIndexes[0] + 1}`.padStart(2, "0")
          + `→${`${selectedIndexes[selectedIndexes.length - 1] + 1}`.padStart(2, "0")}`;
      const nextGroup: MagazinePageGroup = {
        id: groupId,
        label: groupLabel,
        pageKeys: targetSlugs,
        transition: existingGroup?.transition ?? "smart",
        triggerMode: existingGroup?.triggerMode ?? "scroll",
        panXStart: existingGroup?.panXStart ?? nextPanStart,
        panXEnd: existingGroup?.panXEnd ?? nextPanEnd,
        panDirection: existingGroup?.panDirection ?? groupPanDirectionDraft,
        panDurationMs: existingGroup?.panDurationMs ?? nextPanDuration,
      };
      setPageGroups((prev) => upsertMagazinePageGroup(prev, nextGroup));
      setActivePageGroupId(groupId);

      const focusIdx =
        selectedPageIdx !== null && selectedIndexes.includes(selectedPageIdx)
          ? selectedPageIdx
          : selectedIndexes[selectedIndexes.length - 1] ?? selectedIndexes[0] ?? null;
      setSelectedPageIdx(focusIdx);
      setSelectedPageIdxs(selectedIndexes);
      setPageSelectionAnchorIdx(selectedIndexes[0] ?? null);
      setSelectedSceneIdx(0);
      setPreviewMode("magazine");
      setPlayInteractionMode("auto");
      setIsPlaying(false);
      setPlayScrollStartStep(1);
      setPlayScrollEndStep(Math.max(1, playStepCount));
      if (focusIdx !== null) {
        focusPlayOnPage(focusIdx);
      }
      activateScrollDemoMode(false);
      openPrototypeDemo();
      flash(
        `선택 아티클 ${selectedIndexes.length}개 그룹화 완료 · 그룹 워크스페이스에서 x/속도를 조정하세요.`,
      );
      return true;
    } catch (error) {
      setErr(toErrorText(error));
      return false;
    } finally {
      setSceneSaving(false);
    }
  };

  const handleUpdateActivePageGroup = (
    patch: Partial<Omit<MagazinePageGroup, "id" | "label" | "pageKeys">>,
  ) => {
    if (!activePageGroupId) return;
    setPageGroups((prev) =>
      prev.map((group) =>
        group.id === activePageGroupId
          ? { ...group, ...patch }
          : group,
      ),
    );
  };

  const handleUngroupActivePageGroup = () => {
    if (!activePageGroupId) return;
    setPageGroups((prev) => prev.filter((group) => group.id !== activePageGroupId));
    setActivePageGroupId(null);
    flash("선택 그룹을 해제했습니다.");
  };

  const handleFocusPageGroup = (groupId: string) => {
    const targetGroup = pageGroups.find((group) => group.id === groupId);
    if (!targetGroup) return;
    const indexes = targetGroup.pageKeys
      .map((pageKey) => slots.indexOf(pageKey))
      .filter((index) => index >= 0);
    if (indexes.length === 0) return;
    const hitIndexes = playStepEntries
      .map((entry, index) => (targetGroup.pageKeys.includes(entry.pageKey) ? index : -1))
      .filter((index) => index >= 0);
    if (hitIndexes.length > 0) {
      const nextStart = (hitIndexes[0] ?? 0) + 1;
      const nextEnd = (hitIndexes[hitIndexes.length - 1] ?? 0) + 1;
      setPlayScrollStartStep(nextStart);
      setPlayScrollEndStep(nextEnd);
    }
    setActivePageGroupId(groupId);
    setSelectedPageIdxs(indexes);
    setSelectedPageIdx(indexes[indexes.length - 1] ?? indexes[0] ?? null);
    setPageSelectionAnchorIdx(indexes[0] ?? null);
    setPreviewMode("magazine");
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    focusPlayOnPage(indexes[indexes.length - 1] ?? indexes[0] ?? null);
  };

  const handleSelectPageGroupChip = (groupId: string, extendSelection: boolean) => {
    const targetGroup = pageGroups.find((group) => group.id === groupId);
    if (!targetGroup) return;
    const indexes = targetGroup.pageKeys
      .map((pageKey) => slots.indexOf(pageKey))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b);
    if (indexes.length === 0) return;

    if (extendSelection) {
      const merged = Array.from(
        new Set(
          [
            ...selectedPageIdxs.filter((index) => index >= 0 && index < slots.length),
            ...indexes,
          ],
        ),
      ).sort((a, b) => a - b);
      setSelectedPageIdxs(merged);
      setSelectedPageIdx(indexes[indexes.length - 1] ?? merged[merged.length - 1] ?? null);
      setPageSelectionAnchorIdx((prev) => prev ?? merged[0] ?? null);
    } else {
      setSelectedPageIdxs(indexes);
      setSelectedPageIdx(indexes[indexes.length - 1] ?? indexes[0] ?? null);
      setPageSelectionAnchorIdx(indexes[0] ?? null);
    }
    setActivePageGroupId(groupId);
    setPreviewMode("magazine");
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    focusPlayOnPage(indexes[indexes.length - 1] ?? indexes[0] ?? null);
  };

  const handleApplyMagazineAnimationToSelection = () => {
    const targetSlugs = magazineAnimationTargetSlugs;
    if (targetSlugs.length < 2) {
      setErr("Shift+클릭으로 아티클 또는 그룹 2개 이상을 선택한 뒤 애니메이션을 저장하세요.");
      return;
    }
    const targetIndexes = targetSlugs
      .map((slug) => slots.indexOf(slug))
      .filter((index) => index >= 0)
      .sort((a, b) => a - b);
    if (targetIndexes.length < 2) {
      setErr("애니메이션 대상이 매거진 순서와 맞지 않습니다. 다시 선택해주세요.");
      return;
    }
    const normalizedSlugs = targetIndexes
      .map((index) => slots[index])
      .filter((slug): slug is string => Boolean(slug));
    if (normalizedSlugs.length < 2) {
      setErr("애니메이션 저장 대상이 비어 있습니다.");
      return;
    }
    const targetLabel =
      `${`${targetIndexes[0] + 1}`.padStart(2, "0")}→${`${targetIndexes[targetIndexes.length - 1] + 1}`.padStart(2, "0")}`;
    let ensuredGroupId = "";
    setPageGroups((prev) => {
      const existing = prev.find((group) => isSameStringArray(group.pageKeys, normalizedSlugs)) ?? null;
      const nextGroup: MagazinePageGroup = {
        id: existing?.id ?? `maggrp-${Date.now().toString(36).slice(-6)}`,
        label: existing?.label ?? targetLabel,
        pageKeys: normalizedSlugs,
        transition: magAnimTransitionDraft,
        triggerMode: magAnimTriggerDraft,
        panXStart: normalizePanX(magAnimPanStartDraft, existing?.panXStart ?? 0),
        panXEnd: normalizePanX(magAnimPanEndDraft, existing?.panXEnd ?? 500),
        panDirection: magAnimPanDirectionDraft,
        panDurationMs: normalizePanDuration(magAnimPanDurationDraft, existing?.panDurationMs ?? 3200),
      };
      ensuredGroupId = nextGroup.id;
      return upsertMagazinePageGroup(prev, nextGroup);
    });
    if (!ensuredGroupId) return;
    setActivePageGroupId(ensuredGroupId);
    setSelectedPageIdxs(targetIndexes);
    setSelectedPageIdx(targetIndexes[targetIndexes.length - 1] ?? targetIndexes[0] ?? null);
    setPageSelectionAnchorIdx(targetIndexes[0] ?? null);
    setPreviewMode("magazine");
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    focusPlayOnPage(targetIndexes[targetIndexes.length - 1] ?? targetIndexes[0] ?? null);
    flash(`매거진 애니메이션 저장 완료 · ${targetLabel} · ${transitionModeLabel(magAnimTransitionDraft)} / ${magAnimPanDurationDraft}ms`);
  };

  const handleFocusGroupedPage = (pageKey: string) => {
    const pageIdx = slots.indexOf(pageKey);
    if (pageIdx < 0) return;
    const selectedIndexes = activePageGroupIndexes.length > 0
      ? activePageGroupIndexes
      : [pageIdx];
    setSelectedPageIdxs(selectedIndexes);
    setSelectedPageIdx(pageIdx);
    setPageSelectionAnchorIdx(selectedIndexes[0] ?? pageIdx);
    setPreviewMode("magazine");
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    focusPlayOnPage(pageIdx);
  };

  const handleApplyGroupPanSettings = async (): Promise<boolean> => {
    if (!selectedPage) return false;
    if (selectedPage.status === "published") {
      setErr("발행 아티클은 원본 씬 편집이 불가합니다. 그룹 워크스페이스에서 X/속도를 조정하세요.");
      return false;
    }
    if (!activeSceneGroupRun || activeSceneGroupRun.sceneIndexes.length < 2) {
      setErr("적용할 그룹이 없습니다. 먼저 같은 사진 그룹화를 완료하세요.");
      return false;
    }
    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });
      const sceneIndexes = activeSceneGroupRun.sceneIndexes.filter(
        (sceneIndex) => sceneIndex >= 0 && sceneIndex < stickyIndices.length,
      );
      if (sceneIndexes.length < 2) {
        throw new Error("그룹 씬을 찾지 못했습니다. 다시 그룹화해주세요.");
      }

      const existingGroupId = sceneIndexes
        .map((sceneIndex) => {
          const blockIndex = stickyIndices[sceneIndex];
          const scene = detail.blocks[blockIndex] as StickySceneBlock;
          return normalizeSmartGroupId(scene.options?.smartGroupId);
        })
        .find(Boolean);
      const groupId = existingGroupId || `grp-${Date.now().toString(36).slice(-6)}`;
      const nextBlocks = [...detail.blocks];
      const nextPanStart = normalizePanX(groupPanStartDraft, 0);
      const nextPanEnd = normalizePanX(groupPanEndDraft, 500);
      const nextPanDuration = normalizePanDuration(groupPanDurationDraft, 3200);

      sceneIndexes.forEach((sceneIndex) => {
        const blockIndex = stickyIndices[sceneIndex];
        const scene = detail.blocks[blockIndex] as StickySceneBlock;
        const requestedTransition = scene.options?.transition ?? "auto";
        const sceneTransition = requestedTransition === "auto" ? "smart" : requestedTransition;
        nextBlocks[blockIndex] = {
          ...scene,
          options: {
            ...(scene.options ?? {}),
            transition: sceneTransition,
            triggerMode: "scroll",
            smartLinkMode: "manual",
            smartGroupId: groupId,
            panXStart: nextPanStart,
            panXEnd: nextPanEnd,
            panDirection: groupPanDirectionDraft,
            panDurationMs: nextPanDuration,
          },
        };
      });

      const updated = await updateAdminArticle(detail.id, { blocks: nextBlocks });
      applyUpdatedPageToEditor(updated, selectedSceneIdx);
      flash(
        `그룹 설정 적용 완료: ${sceneIndexes.length}컷 · x:${nextPanStart}→${nextPanEnd} · ${nextPanDuration}ms`,
      );
      return true;
    } catch (error) {
      setErr(toErrorText(error));
      return false;
    } finally {
      setSceneSaving(false);
    }
  };

  const handleCreateSmartDemoScenes = async (): Promise<boolean> => {
    if (!selectedPage) return false;
    if (selectedPage.status === "published") {
      setErr("발행 아티클에는 시연 3컷을 직접 생성할 수 없습니다. 그룹 워크스페이스를 사용하세요.");
      return false;
    }
    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });
      const baseScene =
        stickyIndices.length > 0
          ? (detail.blocks[stickyIndices[Math.min(selectedSceneIdx, stickyIndices.length - 1)] ?? stickyIndices[0]] as StickySceneBlock)
          : null;
      const sourceMediaUrl = baseScene?.mediaUrl || sceneDraft?.mediaUrl || "";
      if (!sourceMediaUrl) {
        throw new Error("시연을 만들려면 먼저 씬 미디어를 지정해주세요.");
      }

      const groupId = `demo-${Date.now().toString(36).slice(-6)}`;
      const startOrder = stickyIndices.length + 1;
      const sourceTitle = (baseScene?.title || sceneDraft?.title || detail.title).trim() || "Demo";
      const sourceMediaType: StickySceneBlock["mediaType"] =
        baseScene?.mediaType || sceneDraft?.mediaType || (isLikelyVideoUrl(sourceMediaUrl) ? "video" : "image");
      const sourceAssetId = resolveSceneAssetId(
        baseScene?.assetId || sceneDraft?.assetId,
        sourceMediaUrl,
        `${detail.slug}-${startOrder}`,
      );
      const sourceMediaAlt = (baseScene?.mediaAlt || sceneDraft?.mediaAlt || sourceTitle).trim() || sourceTitle;
      const demoScenes: StickySceneBlock[] = [0, 1, 2].map((index) => ({
        type: "stickyScene",
        id: createSceneId(),
        indexLabel: normalizeIndexLabel(String(startOrder + index).padStart(2, "0")),
        title: `${sourceTitle} ${index + 1}`,
        captionLines: normalizeCaptionLines([
          `같은 이미지 그룹 시연 컷 ${index + 1}`,
          `스크롤 전환 시 x 구간이 자동 분할 이동합니다.`,
        ]),
        assetId: sourceAssetId,
        mediaType: sourceMediaType,
        mediaUrl: sourceMediaUrl,
        mediaAlt: sourceMediaAlt,
        options: {
          scrim: baseScene?.options?.scrim ?? sceneDraft?.scrim ?? "medium",
          align: baseScene?.options?.align ?? sceneDraft?.align ?? "left",
          tone: baseScene?.options?.tone ?? sceneDraft?.tone ?? "neutral",
          transition: "smart",
          triggerMode: "scroll",
          touchSwipeDistance: 120,
          smartLinkMode: "manual",
          smartGroupId: groupId,
          panXStart: 0,
          panXEnd: 500,
          panDirection: "forward",
          panDurationMs: 3200,
        },
      }));

      const nextBlocks = [...detail.blocks];
      let nextSceneIdx = 0;
      if (stickyIndices.length === 0) {
        nextBlocks.unshift(...demoScenes);
        nextSceneIdx = 0;
      } else {
        const insertAfter = stickyIndices[Math.min(selectedSceneIdx, stickyIndices.length - 1)] ?? stickyIndices[0];
        nextBlocks.splice(insertAfter + 1, 0, ...demoScenes);
        nextSceneIdx = Math.min(selectedSceneIdx + 1, stickyIndices.length);
      }
      const updated = await updateAdminArticle(detail.id, { blocks: nextBlocks });
      applyUpdatedPageToEditor(updated, nextSceneIdx);
      setPreviewMode("magazine");
      setPlayInteractionMode("auto");
      setIsPlaying(false);
      flash("시연용 3컷을 생성했습니다. 같은 이미지 Smart 그룹 전환을 바로 확인하세요.");
      return true;
    } catch (error) {
      setErr(toErrorText(error));
      return false;
    } finally {
      setSceneSaving(false);
    }
  };

  const handleQuickPrototypeSetup = async () => {
    if (!selectedPage) return;
    const grouped = hasGroupCandidates
      ? await handleAutoGroupSameImageScenes()
      : await handleCreateSmartDemoScenes();
    if (!grouped) return;
    activateScrollDemoMode(false);
    openPrototypeDemo();
    flash(
      hasGroupCandidates
        ? "원클릭 완료: 같은 사진 자동 그룹화 후 시연화를 열었습니다. 스크롤해 전환을 확인하세요."
        : "원클릭 완료: 시연용 3컷 생성 후 시연화를 열었습니다. 스크롤해 전환을 확인하세요.",
    );
  };

  useEffect(() => {
    const handleGroupShortcut = (event: KeyboardEvent) => {
      const commandPressed = event.metaKey || event.ctrlKey;
      if (!commandPressed || event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "g") return;
      if (isTextInputLikeTarget(event.target)) return;
      event.preventDefault();
      if (sceneSaving) return;
      const selectedIndexes = selectedPageIdxs
        .filter((index) => index >= 0 && index < slots.length)
        .sort((a, b) => a - b);
      if (selectedIndexes.length >= 2) {
        void handleGroupSelectedPages();
        return;
      }
      if (!selectedPage) {
        setErr("그룹화할 아티클을 먼저 선택해주세요.");
        return;
      }
      const candidate = activeSamePhotoCandidate ?? samePhotoGroupCandidates[0] ?? null;
      if (!candidate) {
        setErr("Cmd/Ctrl+G: 그룹화 가능한 같은 사진 후보가 없습니다.");
        return;
      }
      setSelectedSceneIdx(candidate.sceneIndexes[0] ?? 0);
      void handleGroupSelectedPhotoScenes(candidate.mediaKey);
    };
    window.addEventListener("keydown", handleGroupShortcut);
    return () => {
      window.removeEventListener("keydown", handleGroupShortcut);
    };
  }, [
    selectedPage?.slug,
    selectedPageIdxs,
    slots.length,
    sceneSaving,
    activeSamePhotoCandidate,
    samePhotoGroupCandidates,
    handleGroupSelectedPages,
    handleGroupSelectedPhotoScenes,
  ]);

  const handleDuplicateScene = async () => {
    if (!selectedPage) return;
    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });

      const fallbackScene = sceneDraft;
      if (stickyIndices.length === 0 && (!fallbackScene || !fallbackScene.mediaUrl)) {
        throw new Error("복제할 씬이 없습니다. 먼저 씬 미디어를 선택한 뒤 저장하세요.");
      }

      const sourceScene =
        stickyIndices.length > 0
          ? (detail.blocks[stickyIndices[Math.min(selectedSceneIdx, stickyIndices.length - 1)] ?? stickyIndices[0]] as StickySceneBlock)
          : null;
      const baseMediaUrl = sourceScene?.mediaUrl || fallbackScene?.mediaUrl || "";
      if (!baseMediaUrl) {
        throw new Error("복제할 씬 미디어 URL이 비어 있습니다.");
      }
      const nextSceneOrder = stickyIndices.length + 1;
      const nextAssetId = resolveSceneAssetId(
        sourceScene?.assetId || fallbackScene?.assetId,
        baseMediaUrl,
        `${detail.slug}-${nextSceneOrder}`,
      );
      const nextScene: StickySceneBlock = {
        type: "stickyScene",
        id: createSceneId(),
        indexLabel: normalizeIndexLabel(
          sourceScene?.indexLabel || fallbackScene?.indexLabel || `${nextSceneOrder}`.padStart(2, "0"),
        ),
        title: sourceScene?.title || fallbackScene?.title || detail.title,
        captionLines: normalizeCaptionLines(
          sourceScene?.captionLines || fallbackScene?.captionLines || [DEFAULT_SCENE_CAPTION],
        ),
        assetId: nextAssetId,
        mediaType: sourceScene?.mediaType || fallbackScene?.mediaType || "image",
        mediaUrl: baseMediaUrl || undefined,
        mediaAlt: sourceScene?.mediaAlt || fallbackScene?.mediaAlt || detail.title,
        options: {
          ...(sourceScene?.options ?? {}),
          ...(fallbackScene
            ? {
                scrim: fallbackScene.scrim,
                align: fallbackScene.align,
                tone: fallbackScene.tone,
                transition: fallbackScene.transition,
                triggerMode: fallbackScene.triggerMode,
                touchSwipeDistance: normalizeTouchSwipeDistance(fallbackScene.touchSwipeDistance, 120),
                smartLinkMode: fallbackScene.smartLinkMode,
                smartGroupId: normalizeSmartGroupId(fallbackScene.smartGroupId) || undefined,
                panXStart: normalizePanX(fallbackScene.panXStart, 0),
                panXEnd: normalizePanX(fallbackScene.panXEnd, 500),
                panDirection: fallbackScene.panDirection,
                panDurationMs: normalizePanDuration(fallbackScene.panDurationMs, 3200),
              }
            : {}),
        },
      };

      const nextBlocks = [...detail.blocks];
      if (stickyIndices.length === 0) {
        nextBlocks.unshift(nextScene);
      } else {
        const sourceBlockIndex = stickyIndices[Math.min(selectedSceneIdx, stickyIndices.length - 1)] ?? stickyIndices[0];
        nextBlocks.splice(sourceBlockIndex + 1, 0, nextScene);
      }

      const updated = await updateAdminArticle(detail.id, {
        blocks: nextBlocks,
        dek: nextScene.captionLines[0] ?? detail.dek ?? undefined,
      });
      const nextPage = toArticlePage(updated);
      setPages((prev) => {
        const next = new Map(prev);
        next.set(updated.slug, nextPage);
        return next;
      });
      setSelectedSceneIdx((prev) => {
        const nextIndex = Math.min(prev + 1, Math.max(0, nextPage.scenes.length - 1));
        return nextIndex;
      });
      flash("현재 씬을 복제해 다음 씬으로 추가했습니다.");
    } catch (error) {
      setErr(toErrorText(error));
    } finally {
      setSceneSaving(false);
    }
  };

  const handleDeleteCurrentScene = async () => {
    if (!selectedPage) return;
    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });

      if (stickyIndices.length <= 1) {
        throw new Error("씬은 최소 1개 필요합니다.");
      }

      const targetStickyIndex = Math.min(selectedSceneIdx, stickyIndices.length - 1);
      const targetBlockIndex = stickyIndices[targetStickyIndex] ?? stickyIndices[0];
      const nextBlocks = detail.blocks.filter((_, blockIndex) => blockIndex !== targetBlockIndex);

      const updated = await updateAdminArticle(detail.id, {
        blocks: nextBlocks,
      });
      const nextPage = toArticlePage(updated);
      setPages((prev) => {
        const next = new Map(prev);
        next.set(updated.slug, nextPage);
        return next;
      });
      setSelectedSceneIdx((prev) => Math.min(prev, Math.max(0, nextPage.scenes.length - 1)));
      flash("현재 씬을 삭제했습니다.");
    } catch (error) {
      setErr(toErrorText(error));
    } finally {
      setSceneSaving(false);
    }
  };

  const handleSaveScene = async () => {
    if (!selectedPage || !sceneDraft) return;
    if (!sceneDraft.mediaUrl) {
      setErr("씬 미디어를 먼저 선택해주세요.");
      return;
    }

    setSceneSaving(true);
    setErr(null);
    try {
      const detail = await getAdminArticle(selectedPage.slug);
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });

      const normalizedCaption = normalizeCaptionLines(sceneDraft.captionLines);
      const nextScene: StickySceneBlock = {
        type: "stickyScene",
        id: sceneDraft.id || createSceneId(),
        indexLabel: normalizeIndexLabel(sceneDraft.indexLabel),
        title: sceneDraft.title.trim() || detail.title,
        captionLines: normalizedCaption,
        assetId: resolveSceneAssetId(
          sceneDraft.assetId,
          sceneDraft.mediaUrl,
          `${detail.slug}-${selectedSceneIdx + 1}`,
        ),
        mediaType: sceneDraft.mediaType,
        mediaUrl: sceneDraft.mediaUrl,
        mediaAlt: sceneDraft.mediaAlt.trim() || sceneDraft.title.trim() || detail.title,
        options: {
          scrim: sceneDraft.scrim,
          align: sceneDraft.align,
          tone: sceneDraft.tone,
          transition: sceneDraft.transition,
          triggerMode: sceneDraft.triggerMode,
          touchSwipeDistance: normalizeTouchSwipeDistance(sceneDraft.touchSwipeDistance, 120),
          smartLinkMode: sceneDraft.smartLinkMode,
          smartGroupId: normalizeSmartGroupId(sceneDraft.smartGroupId) || undefined,
          panXStart: normalizePanX(sceneDraft.panXStart, 0),
          panXEnd: normalizePanX(sceneDraft.panXEnd, 500),
          panDirection: sceneDraft.panDirection,
          panDurationMs: normalizePanDuration(sceneDraft.panDurationMs, 3200),
        },
      };

      let nextBlocks = [...detail.blocks];
      if (stickyIndices.length === 0) {
        nextBlocks = [nextScene, ...nextBlocks];
      } else {
        const sceneIndex = stickyIndices[Math.min(selectedSceneIdx, stickyIndices.length - 1)] ?? stickyIndices[0];
        nextBlocks[sceneIndex] = nextScene;
      }

      const updated = await updateAdminArticle(detail.id, {
        blocks: nextBlocks,
        dek: normalizedCaption[0] ?? detail.dek ?? undefined,
      });
      const nextPage = toArticlePage(updated);
      setPages((prev) => {
        const next = new Map(prev);
        next.set(updated.slug, nextPage);
        return next;
      });
      const refreshedScene = nextPage.scenes[Math.min(selectedSceneIdx, Math.max(0, nextPage.scenes.length - 1))] ?? null;
      setSceneDraft(buildSceneDraft(refreshedScene, nextPage, selectedSceneIdx));
      flash("선택한 페이지 씬이 저장되었습니다.");
    } catch (error) {
      setErr(toErrorText(error));
    } finally {
      setSceneSaving(false);
    }
  };

  const handleQuickApplyTransition = async (
    targetKey: string,
    sceneId: string | undefined,
    transition: SceneTransitionMode,
    options?: { silent?: boolean },
  ): Promise<boolean> => {
    const silent = options?.silent ?? false;
    if (!targetKey || targetKey === COVER_PAGE_KEY) {
      if (!silent) {
        setErr("표지 페이지 전환은 다음 페이지 설정으로 제어됩니다.");
      }
      return false;
    }

    const savingKey = `${targetKey}:${transition}`;
    setPlayTransitionSavingKey(savingKey);
    if (!silent) {
      setErr(null);
    }
    try {
      const detail = await getAdminArticle(targetKey);
      if (detail.status === "published") {
        throw new Error("발행된 아티클은 원본 전환을 직접 변경할 수 없습니다. 그룹 워크스페이스를 사용하세요.");
      }
      const stickyIndices: number[] = [];
      detail.blocks.forEach((block, blockIndex) => {
        if (block.type === "stickyScene") stickyIndices.push(blockIndex);
      });

      if (stickyIndices.length === 0) {
        const fallbackMediaUrl = firstImg(detail);
        if (!fallbackMediaUrl) {
          throw new Error("이미지가 없어 전환 설정을 적용할 수 없습니다.");
        }
        const seedScene: StickySceneBlock = {
          type: "stickyScene",
          id: createSceneId(),
          indexLabel: "01",
          title: detail.title,
          captionLines: normalizeCaptionLines([detail.dek ?? DEFAULT_SCENE_CAPTION]),
          assetId: resolveSceneAssetId("", fallbackMediaUrl, `${detail.slug}-1`),
          mediaType: isLikelyVideoUrl(fallbackMediaUrl) ? "video" : "image",
          mediaUrl: fallbackMediaUrl,
          mediaAlt: detail.title,
          options: {
            transition,
            scrim: "medium",
            align: "left",
            tone: "neutral",
            triggerMode: "scroll",
            touchSwipeDistance: 120,
            smartLinkMode: "auto",
            panXStart: 0,
            panXEnd: 500,
            panDirection: "auto",
            panDurationMs: 3200,
          },
        };
        const createdBlocks = [seedScene, ...detail.blocks];
        const created = await updateAdminArticle(detail.id, { blocks: createdBlocks });
        const nextPage = toArticlePage(created);
        setPages((prev) => {
          const next = new Map(prev);
          next.set(created.slug, nextPage);
          return next;
        });
        if (!silent) {
          flash(`전환 설정 적용: ${created.slug} → ${transitionModeLabel(transition)} (씬 자동 생성)`);
        }
        return true;
      }

      let targetBlockIndex = stickyIndices[0];
      if (sceneId) {
        const matched = stickyIndices.find((blockIndex) => {
          const block = detail.blocks[blockIndex];
          return block.type === "stickyScene" && block.id === sceneId;
        });
        if (typeof matched === "number") {
          targetBlockIndex = matched;
        }
      }

      const targetBlock = detail.blocks[targetBlockIndex];
      if (!targetBlock || targetBlock.type !== "stickyScene") {
        throw new Error("전환 설정 대상 씬을 찾지 못했습니다.");
      }

      const nextBlocks = [...detail.blocks];
      nextBlocks[targetBlockIndex] = {
        ...targetBlock,
        options: {
          ...(targetBlock.options ?? {}),
          transition,
        },
      };

      const updated = await updateAdminArticle(detail.id, { blocks: nextBlocks });
      const nextPage = toArticlePage(updated);
      setPages((prev) => {
        const next = new Map(prev);
        next.set(updated.slug, nextPage);
        return next;
      });
      if (selectedPageIdx !== null && slots[selectedPageIdx] === updated.slug) {
        const refreshed = nextPage.scenes[Math.min(selectedSceneIdx, Math.max(0, nextPage.scenes.length - 1))] ?? null;
        setSceneDraft(buildSceneDraft(refreshed, nextPage, selectedSceneIdx));
      }
      if (!silent) {
        flash(`전환 설정 적용: ${updated.slug} → ${transitionModeLabel(transition)}`);
      }
      return true;
    } catch (error) {
      if (!silent) {
        setErr(toErrorText(error));
      }
      return false;
    } finally {
      setPlayTransitionSavingKey((prev) => (prev === savingKey ? null : prev));
    }
  };

  const handleApplyDifferentMediaTransitions = async () => {
    const targets = Array.from(
      new Map(
        differentMediaTransitionRows.map((row) => [
          `${row.toKey}:${row.toSceneId ?? ""}`,
          row,
        ]),
      ).values(),
    );
    if (targets.length === 0) {
      flash("다른 사진 전환 대상이 없습니다.");
      return;
    }

    setBulkDifferentMediaApplying(true);
    setErr(null);
    try {
      let appliedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;

      for (const row of targets) {
        const page = pages.get(row.toKey);
        if (!page) {
          failedCount += 1;
          continue;
        }
        if (page.status === "published") {
          skippedCount += 1;
          continue;
        }
        const ok = await handleQuickApplyTransition(
          row.toKey,
          row.toSceneId,
          differentMediaTransitionDraft,
          { silent: true },
        );
        if (ok) {
          appliedCount += 1;
        } else {
          failedCount += 1;
        }
      }

      const summary = [
        `다른 사진 전환 ${transitionModeLabel(differentMediaTransitionDraft)} 적용 ${appliedCount}건`,
      ];
      if (skippedCount > 0) {
        summary.push(`발행 상태 건너뜀 ${skippedCount}건`);
      }
      if (failedCount > 0) {
        summary.push(`실패 ${failedCount}건`);
      }
      flash(summary.join(" · "));
    } finally {
      setBulkDifferentMediaApplying(false);
    }
  };

  const handleAdd = () => {
    if (!addSlug) return;
    const n = normSlug(addSlug);
    if (!n) { setErr("유효하지 않은 슬러그"); return; }
    if (slots.includes(n)) { setErr("이미 등록됨"); return; }
    if (slots.length >= maxFrames) { setErr(`슬롯 상한(${maxFrames})`); return; }
    setSlots((p: string[]) => [...p, n]); setAddSlug(""); flash("아티클 추가됨");
  };

  const handleAutoAddThirdStageArticle = async () => {
    if (slots.length >= maxFrames) {
      setErr(`슬롯 상한(${maxFrames})`);
      return;
    }
    const sourceSlug = selectedPage?.slug ?? slots[slots.length - 1] ?? slots[0] ?? null;
    if (!sourceSlug) {
      setErr("복제할 원본 아티클이 없습니다.");
      return;
    }
    setAutoAddStageLoading(true);
    setErr(null);
    try {
      const sourceDetail = await getAdminArticle(sourceSlug);
      const normalizedSourceSlug = normSlug(sourceDetail.slug) ?? "article";
      const slugHead = normalizedSourceSlug.slice(0, 96).replace(/-+$/g, "") || "article";
      const slug = `${slugHead}-${Date.now().toString(36)}`.slice(0, 120).replace(/-+$/g, "");
      const created = await createAdminArticle({
        title: `${sourceDetail.title} · 확장 컷`,
        slug,
        dek: sourceDetail.dek ?? undefined,
        blocks: sourceDetail.blocks,
      });
      let published = created;
      try {
        published = await publishAdminArticle(created.id);
      } catch (error) {
        const message = toErrorText(error);
        if (!/already published/i.test(message)) {
          throw error;
        }
        published = await getAdminArticle(created.id);
      }
      const refreshed = await listAdminArticles({ status: "published", page: 1, pageSize: 100 });
      const nextSlotIndex = slots.includes(published.slug) ? slots.indexOf(published.slug) : slots.length;
      setPubArticles(refreshed.items);
      setPages((prev) => {
        const next = new Map(prev);
        next.set(published.slug, toArticlePage(published));
        return next;
      });
      setSlots((prev) => (prev.includes(published.slug) ? prev : [...prev, published.slug]));
      setSelectedPageIdx(nextSlotIndex);
      setSelectedPageIdxs([nextSlotIndex]);
      setPageSelectionAnchorIdx(nextSlotIndex);
      setPrototypeCameraStops(3);
      flash(`3단용 아티클 추가 완료: ${published.slug}`);
    } catch (error) {
      setErr(toErrorText(error));
    } finally {
      setAutoAddStageLoading(false);
    }
  };

  const handleRemove = (slug: string) => {
    setSlots((p: string[]) => p.filter((v: string) => v !== slug));
    setSelectedPageIdx(null);
    setSelectedPageIdxs([]);
    setPageSelectionAnchorIdx(null);
    flash("제거됨");
  };

  const handleOrderInput = (idx: number, val: string) => {
    const to = parseInt(val, 10) - 1;
    if (isNaN(to) || to < 0 || to >= slots.length || to === idx) return;
    setSlots((p: string[]) => reorder(p, idx, to));
    if (selectedPageIdx === idx) setSelectedPageIdx(to);
    flash(`${idx + 1} → ${to + 1}`);
  };

  const handleSelectPageForEdit = (idx: number) => {
    selectPage(idx);
    setAdvancedArticleInspectorOpen(false);
    setPreviewMode("magazine");
  };

  const validateCoverForSave = () => {
    if (!normalizedCoverTitle) {
      return "표지 제목을 입력해주세요.";
    }
    if (normalizedCoverPlacement.playbackMode !== "intro_then_loop") {
      return null;
    }
    if (!coverAssetId || !coverMainPreviewUrl || !coverLoopVideoReady || !coverIntroVideoReady) {
      return "2단계 표지 모드에서는 인트로/반복 모두 비디오를 선택해야 합니다.";
    }
    return null;
  };

  const handleSave = async () => {
    if (!selectedMagId) return;
    const ns = sanitize(slots);
    const coverValidationError = validateCoverForSave();
    if (coverValidationError) { setErr(coverValidationError); return; }
    if (!ns.length && !coverDirty && !coverMetaDirty && !coverPlacementDirty) { setErr("최소 1개 아티클 필요"); return; }
    const magazinePatch = {
      coverAssetId,
      coverPlacement: normalizedCoverPlacement,
      title: normalizedCoverTitle,
      subtitle: normalizedCoverSubtitle || null,
    };
    setSaving(true); setErr(null); setOk(null);
    try {
      if (!ns.length && (coverDirty || coverMetaDirty || coverPlacementDirty)) {
        await updateAdminMagazine(selectedMagId, magazinePatch);
        setCoverDirty(false);
        setMagazines((prev) =>
          prev.map((magazine) =>
            magazine.id === selectedMagId
              ? {
                ...magazine,
                coverAssetId: coverAssetId ?? null,
                coverPlacement: normalizedCoverPlacement,
                title: normalizedCoverTitle,
                subtitle: normalizedCoverSubtitle || null,
              }
              : magazine,
          ),
        );
        flash("표지 저장 완료");
        return;
      }
      const groupedRanges = collectGroupedRangesFromSlots(ns, pageGroups);
      const framesSectionKey = encodeFramesSectionKeyWithGroupRanges(groupedRanges);
      const ti = sections.findIndex((s: MagazineSection) => isFramesSectionKey(s.key));
      const ei = ti >= 0 ? ti : sections.length > 0 ? 0 : -1;
      const nset = new Set(ns);
      const next: MagazineSection[] = ei >= 0
        ? sections.map((s: MagazineSection, i: number) => {
          const base = sanitize(s.articleSlugs ?? []);
          return i !== ei
            ? { ...s, articleSlugs: base.filter((sl: string) => !nset.has(sl)) }
            : { ...s, key: framesSectionKey, articleSlugs: ns, layout: s.layout ?? "list" };
        })
        : [{ key: framesSectionKey, title: "Frames", articleSlugs: ns, layout: "list" as const }];

      const deduped: MagazineSection[] = [];
      const seen = new Set<string>();
      for (const sec of next) {
        const unique = sec.articleSlugs.filter((sl: string) => { if (seen.has(sl)) return false; seen.add(sl); return true; });
        if (unique.length > 0) deduped.push({ ...sec, articleSlugs: unique });
      }
      if (!deduped.length) throw new Error("저장 불가");
      await updateAdminMagazine(selectedMagId, magazinePatch);
      await updateAdminMagazineCuration(selectedMagId, { sections: deduped });
      setSections(deduped);
      setSlots(ns);
      setCoverDirty(false);
      setMagazines((prev) =>
        prev.map((magazine) =>
          magazine.id === selectedMagId
            ? {
                ...magazine,
                coverAssetId: coverAssetId ?? null,
                coverPlacement: normalizedCoverPlacement,
                title: normalizedCoverTitle,
                subtitle: normalizedCoverSubtitle || null,
              }
            : magazine,
        ),
      );
      flash(groupedRanges.length > 0 ? `저장 완료 · 그룹 ${groupedRanges.length}개 순서 포함` : "저장 완료");
    } catch (e) { setErr(toErrorText(e)); }
    finally { setSaving(false); }
  };

  const handleOpenPublishConfirm = (options?: { fromCover?: boolean; mode?: "publish" | "work-preview" }) => {
    if (!selectedMagId) return;
    const nextMode = options?.mode ?? "publish";
    const fromCover = Boolean(options?.fromCover);
    const activeIndex = fromCover
      ? (() => {
          const coverIndex = playStepEntries.findIndex((entry) => entry.pageKey === COVER_PAGE_KEY);
          return coverIndex >= 0 ? coverIndex : 0;
        })()
      : clamp(playIdx, 0, Math.max(0, playStepCount - 1));
    const initialPreviewIdx = (() => {
      if (publishPreviewStepCount <= 0) return 0;
      const found = publishPreviewStepIndexes.findIndex((stepIndex) => stepIndex === activeIndex);
      return found >= 0 ? found : 0;
    })();
    setPublishConfirmMode(nextMode);
    setPublishPreviewIdx(initialPreviewIdx);
    setPublishPreviewPlaying(false);
    if (nextMode === "work-preview") {
      setPublishPreviewInteractionMode("scroll");
    } else {
      setPublishPreviewInteractionMode(playInteractionMode === "auto" ? "scroll" : playInteractionMode);
    }
    publishPreviewLastScrollStepAtRef.current = 0;
    publishPreviewScrollLockUntilRef.current = 0;
    publishPreviewTouchDragRef.current = null;
    setPublishConfirmOpen(true);
  };

  const handleApplyPrototypeGroupToMagazine = () => {
    const targetSlugs = prototypePublishTargetSlugs;
    if (targetSlugs.length < 2) {
      setErr("매거진에 반영할 그룹이 없습니다. Shift+클릭으로 2개 이상 선택 후 그룹을 지정해주세요.");
      return;
    }
    setPrototypeGroupPublishLoading(true);
    setErr(null);
    setOk(null);
    try {
      const targetIndexes = targetSlugs
        .map((slug) => slots.indexOf(slug))
        .filter((index) => index >= 0)
        .sort((a, b) => a - b);
      if (targetIndexes.length < 2) {
        throw new Error("선택한 그룹이 현재 매거진 순서와 맞지 않습니다. 다시 그룹을 선택해주세요.");
      }

      const targetLabel =
        `${`${targetIndexes[0] + 1}`.padStart(2, "0")}→${`${targetIndexes[targetIndexes.length - 1] + 1}`.padStart(2, "0")}`;
      const existingGroup = pageGroups.find((group) => isSameStringArray(group.pageKeys, targetSlugs));
      const ensuredGroup: MagazinePageGroup = {
        id: existingGroup?.id ?? `maggrp-${Date.now().toString(36).slice(-6)}`,
        label: existingGroup?.label ?? targetLabel,
        pageKeys: targetSlugs,
        transition: existingGroup?.transition ?? activePageGroup?.transition ?? "smart",
        triggerMode: existingGroup?.triggerMode ?? activePageGroup?.triggerMode ?? "scroll",
        panXStart: existingGroup?.panXStart ?? activePageGroup?.panXStart ?? normalizePanX(groupPanStartDraft, 0),
        panXEnd: existingGroup?.panXEnd ?? activePageGroup?.panXEnd ?? normalizePanX(groupPanEndDraft, 500),
        panDirection: existingGroup?.panDirection ?? activePageGroup?.panDirection ?? groupPanDirectionDraft,
        panDurationMs:
          existingGroup?.panDurationMs
          ?? activePageGroup?.panDurationMs
          ?? normalizePanDuration(groupPanDurationDraft, 3200),
      };
      setPageGroups((prev) => upsertMagazinePageGroup(prev, ensuredGroup));
      setActivePageGroupId(ensuredGroup.id);
      setSelectedPageIdxs(targetIndexes);
      setPageSelectionAnchorIdx(targetIndexes[0] ?? null);
      const focusIdx = targetIndexes[targetIndexes.length - 1] ?? targetIndexes[0] ?? null;
      setSelectedPageIdx(focusIdx);
      const hitIndexes = playStepEntries
        .map((entry, index) => (targetSlugs.includes(entry.pageKey) ? index : -1))
        .filter((index) => index >= 0);
      if (hitIndexes.length > 0) {
        setPlayScrollStartStep((hitIndexes[0] ?? 0) + 1);
        setPlayScrollEndStep((hitIndexes[hitIndexes.length - 1] ?? 0) + 1);
      }
      setPreviewMode("magazine");
      setPlayInteractionMode("auto");
      setIsPlaying(false);
      setPlayStepProgress(0);
      resetScrollStepInput();
      if (focusIdx !== null) {
        focusPlayOnPage(focusIdx);
      }
      setPublishConfirmOpen(false);
      setPrototypeDemoOpen(false);
      prototypeSourceDragRef.current = null;
      flash(`그룹 ${targetLabel}이(가) 매거진 작업영역에 반영되었습니다. 그룹 페이지는 같은 Y값 가로 정렬로 표시됩니다.`);
    } catch (error) {
      setErr(toErrorText(error));
    } finally {
      setPrototypeGroupPublishLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedMagId) return;
    const coverValidationError = validateCoverForSave();
    if (coverValidationError) { setErr(coverValidationError); return; }
    setSaving(true); setErr(null);
    try {
      const magazinePatch = {
        coverAssetId,
        coverPlacement: normalizedCoverPlacement,
        title: normalizedCoverTitle,
        subtitle: normalizedCoverSubtitle || null,
      };
      if (coverDirty || coverMetaDirty || coverPlacementDirty) {
        await updateAdminMagazine(selectedMagId, magazinePatch);
        setCoverDirty(false);
        setMagazines((prev) =>
          prev.map((magazine) =>
            magazine.id === selectedMagId
              ? {
                  ...magazine,
                  coverAssetId: coverAssetId ?? null,
                  coverPlacement: normalizedCoverPlacement,
                  title: normalizedCoverTitle,
                  subtitle: normalizedCoverSubtitle || null,
                }
              : magazine,
          ),
        );
      }
      await publishAdminMagazine(selectedMagId);
      setMagazines((p: AdminMagazineListItem[]) => p.map((m: AdminMagazineListItem) => m.id === selectedMagId ? { ...m, status: "published" as const } : m));
      setPreviewMode("app");
      setAppPreviewVariant("live");
      flash("발행 완료");
    } catch (e) { setErr(toErrorText(e)); }
    finally {
      setSaving(false);
      setPublishConfirmOpen(false);
      setPublishConfirmMode("publish");
    }
  };

  const handleSaveCoverOnly = async () => {
    if (!selectedMagId) return;
    const coverValidationError = validateCoverForSave();
    if (coverValidationError) { setErr(coverValidationError); return; }
    if (!coverDirty && !coverMetaDirty && !coverPlacementDirty) {
      flash("표지 변경사항이 없습니다.");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      await updateAdminMagazine(selectedMagId, {
        coverAssetId,
        coverPlacement: normalizedCoverPlacement,
        title: normalizedCoverTitle,
        subtitle: normalizedCoverSubtitle || null,
      });
      setCoverDirty(false);
      setMagazines((prev) =>
        prev.map((magazine) =>
          magazine.id === selectedMagId
            ? {
                ...magazine,
                coverAssetId: coverAssetId ?? null,
                coverPlacement: normalizedCoverPlacement,
                title: normalizedCoverTitle,
                subtitle: normalizedCoverSubtitle || null,
              }
            : magazine,
        ),
      );
      flash("표지 정보가 저장되었습니다.");
    } catch (error) {
      setErr(toErrorText(error));
    } finally {
      setSaving(false);
    }
  };

  const resetScrollStepInput = () => {
    playLastScrollStepAtRef.current = 0;
    playScrollLockUntilRef.current = 0;
  };

  const shiftPlayIdx = (delta: number, options?: { wrap?: boolean; min?: number; max?: number }) => {
    if (playStepCount <= 1) return;
    const wrap = Boolean(options?.wrap);
    const lower = clamp(Math.round(options?.min ?? 0), 0, Math.max(0, playStepCount - 1));
    const upper = clamp(
      Math.round(options?.max ?? Math.max(0, playStepCount - 1)),
      lower,
      Math.max(0, playStepCount - 1),
    );
    setPlayStepProgress(0);
    setPlayIdx((prev) => {
      const length = Math.max(1, upper - lower + 1);
      const base = clamp(prev, lower, upper);
      const next = base + delta;
      if (wrap) {
        const normalized = ((base - lower + delta) % length + length) % length;
        return lower + normalized;
      }
      return clamp(next, lower, upper);
    });
  };

  const focusPlayOnPage = (pageIdx: number | null) => {
    if (playStepCount === 0) {
      setPlayIdx(0);
      setPlayStepProgress(0);
      return;
    }
    const targetPageKey =
      pageIdx === null
        ? COVER_PAGE_KEY
        : slots[clamp(pageIdx, 0, Math.max(0, slots.length - 1))] ?? "";
    const targetIndex = playStepEntries.findIndex((entry) => entry.pageKey === targetPageKey);
    if (targetIndex >= 0) {
      setPlayIdx(targetIndex);
      setPlayStepProgress(0);
      return;
    }
    setPlayIdx(0);
    setPlayStepProgress(0);
  };

  const focusPlayOnCoverFirst = () => {
    if (playStepCount <= 0) {
      setPlayIdx(0);
      setPlayStepProgress(0);
      return;
    }
    const coverIndex = playStepEntries.findIndex((entry) => entry.pageKey === COVER_PAGE_KEY);
    const nextIndex = coverIndex >= 0 ? coverIndex : 0;
    setPlayIdx(nextIndex);
    setPlayStepProgress(0);
  };

  const activateScrollDemoMode = (withFlash = true) => {
    setPreviewMode("magazine");
    setWorkspaceView("play");
    setPlayInteractionMode("scroll");
    setPlayUseMagazineFullRange(false);
    setIsPlaying(false);
    setPlayStepProgress(0);
    setPrototypeVirtualStepIdx(0);
    setPrototypePrevDisplayStepIdx(0);
    const minRangeSpanForStops = Math.max(1, prototypeCameraStops - 1);
    if (
      playStepCount > minRangeSpanForStops
      && (playScrollRange.endIndex - playScrollRange.startIndex) < minRangeSpanForStops
    ) {
      setPlayScrollStartStep(1);
      setPlayScrollEndStep(playStepCount);
    }
    resetScrollStepInput();
    focusPlayOnPage(selectedPageIdx);
    if (withFlash) {
      flash("시연모드 활성화: 중앙 프리뷰에서 휠 스크롤로 장면 전환");
    }
  };

  const activateWorkPreviewMode = (withFlash = false) => {
    setPreviewMode("magazine");
    setWorkspaceView("spread");
    setPlayUseMagazineFullRange(false);
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    setPlayStepProgress(0);
    resetScrollStepInput();
    focusPlayOnCoverFirst();
    handleOpenPublishConfirm({ fromCover: true, mode: "work-preview" });
    if (withFlash) {
      flash("작업 프리뷰 열림: 표지부터 휴대폰 스크롤로 전환 리허설 후 발행하세요.");
    }
  };

  const activateArticleSpreadMode = (withFlash = true) => {
    setPreviewMode("magazine");
    setWorkspaceView("spread");
    setPlayUseMagazineFullRange(false);
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    setPlayStepProgress(0);
    resetScrollStepInput();
    focusPlayOnPage(selectedPageIdx);
    if (withFlash) {
      flash("전체 아티클 보기 모드로 전환되었습니다.");
    }
  };

  const closePrototypeDemo = (withFlash = false) => {
    setPrototypeDemoOpen(false);
    prototypeSourceDragRef.current = null;
    activateArticleSpreadMode(false);
    if (withFlash) {
      flash("프로토타입 닫힘: 아티클 편집 화면으로 복귀했습니다.");
    }
  };

  const openPrototypeDemo = (withFlash = true) => {
    setPreviewMode("magazine");
    setWorkspaceView("play");
    setPlayUseMagazineFullRange(false);
    setPlayInteractionMode("scroll");
    setIsPlaying(false);
    setPlayStepProgress(0);
    setPrototypeVirtualStepIdx(0);
    setPrototypePrevDisplayStepIdx(0);
    const minRangeSpanForStops = Math.max(1, prototypeCameraStops - 1);
    if (
      playStepCount > minRangeSpanForStops
      && (playScrollRange.endIndex - playScrollRange.startIndex) < minRangeSpanForStops
    ) {
      setPlayScrollStartStep(1);
      setPlayScrollEndStep(playStepCount);
    }
    resetScrollStepInput();
    prototypeStepLockUntilRef.current = 0;
    focusPlayOnPage(selectedPageIdx);
    setPrototypeDemoOpen(true);
    if (withFlash) {
      flash("프로토타입 재생 열림: 휴대폰 프리뷰에서 스크롤로 장면 전환");
    }
  };

  const normalizeWheelDelta = (deltaX: number, deltaY: number, deltaMode: number) => {
    const modeScale = deltaMode === 1 ? 18 : deltaMode === 2 ? 280 : 1;
    const primaryDelta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
    return primaryDelta * modeScale;
  };

  const resolveScrollStepLockMs = () => {
    const base = playStepMs;
    return clamp(Math.round(base * 0.12), 140, 520);
  };

  const resolvePrototypeStepLockMs = () => {
    const base = playStepMs;
    return clamp(Math.round(base * 0.92), 620, 5200);
  };

  const stepPlayByScrollDelta = (rawDelta: number) => {
    if (playInteractionMode !== "scroll") return;
    if (playStepCount <= 1) return;
    if (!Number.isFinite(rawDelta)) return;
    const delta = rawDelta;
    const magnitude = Math.abs(delta);
    if (magnitude < 0.02) return;
    const now = Date.now();
    if (now < playScrollLockUntilRef.current) {
      return;
    }
    const minRangeIndex = playScrollRange.startIndex;
    const maxRangeIndex = playScrollRange.endIndex;
    const collapsedRange = maxRangeIndex <= minRangeIndex;
    const minBound = collapsedRange ? 0 : minRangeIndex;
    const maxBound = collapsedRange ? Math.max(0, playStepCount - 1) : maxRangeIndex;
    const lockMs = resolveScrollStepLockMs();
    if (now - playLastScrollStepAtRef.current < lockMs) return;
    playLastScrollStepAtRef.current = now;
    playScrollLockUntilRef.current = now + lockMs;
    const direction: 1 | -1 = delta >= 0 ? 1 : -1;
    setPlayStepProgress(0);
    const stepDelta = direction > 0 ? normalizedPlayScrollStepJump : -normalizedPlayScrollStepJump;
    shiftPlayIdx(stepDelta, {
      min: minBound,
      max: maxBound,
    });
  };

  const handlePrototypeStepJump = useCallback((index: number, options?: { force?: boolean; snap?: boolean }) => {
    const force = Boolean(options?.force);
    const snap = Boolean(options?.snap);
    const now = Date.now();
    if (!force && now < prototypeStepLockUntilRef.current) {
      return;
    }
    const currentDisplayIndex = clamp(
      prototypeDisplayStepIdxRef.current,
      0,
      Math.max(0, prototypeDisplayStepCount - 1),
    );
    const safeDisplayIndex = clamp(index, 0, Math.max(0, prototypeDisplayStepCount - 1));
    const targetPoint: "start" | "center" | "end" =
      safeDisplayIndex <= 0
        ? "start"
        : prototypeDisplayStepCount === 3 && safeDisplayIndex === 1
          ? "center"
          : "end";
    if (safeDisplayIndex === currentDisplayIndex) {
      setPrototypeActivePoint(targetPoint);
      setPrototypeVirtualStepIdx(safeDisplayIndex);
      return;
    }
    const targetPlayIdx = prototypeDisplayToPlayIndex(safeDisplayIndex);
    prototypeDisplayStepIdxRef.current = safeDisplayIndex;
    prototypeStepLockUntilRef.current = snap ? now : now + resolvePrototypeStepLockMs();
    setPlayStepProgress(0);
    resetScrollStepInput();
    setPrototypePrevDisplayStepIdx(snap ? safeDisplayIndex : currentDisplayIndex);
    setPrototypeActivePoint(targetPoint);
    setPrototypeVirtualStepIdx(safeDisplayIndex);
    setPlayIdx(targetPlayIdx);
  }, [prototypeDisplayStepCount, prototypeDisplayToPlayIndex]);
  const prototypePointToDisplayIndex = useCallback(
    (point: "start" | "center" | "end") => {
      if (point === "start") return 0;
      if (point === "end") return Math.max(0, prototypeDisplayStepCount - 1);
      return prototypeDisplayStepCount === 3 ? 1 : 0;
    },
    [prototypeDisplayStepCount],
  );
  const handlePrototypePointSelect = useCallback(
    (point: "start" | "center" | "end", options?: { syncView?: boolean }) => {
      const editablePoint = resolvePrototypeEditablePoint(point);
      setPrototypeActivePoint(editablePoint);
      if (options?.syncView === false) return;
      if (playStepCount <= 0) return;
      const targetDisplayIndex = prototypePointToDisplayIndex(editablePoint);
      handlePrototypeStepJump(targetDisplayIndex, { force: true, snap: true });
    },
    [handlePrototypeStepJump, playStepCount, prototypePointToDisplayIndex, resolvePrototypeEditablePoint],
  );

  const togglePlay = () => {
    if (playInteractionMode !== "auto") {
      setPlayInteractionMode("auto");
      setWorkspaceView("play");
      setIsPlaying(true);
      setPlayStepProgress(0);
      setPlayIdx((prev) => clamp(prev, playScrollRange.startIndex, playScrollRange.endIndex));
      return;
    }
    setIsPlaying((p: boolean) => {
      if (!p) setPlayIdx(playScrollRange.startIndex);
      setWorkspaceView(p ? "spread" : "play");
      return !p;
    });
  };

  const handlePlayViewWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (playInteractionMode !== "scroll") return;
    if (playStepCount <= 1) return;
    if (event.cancelable) {
      event.preventDefault();
    }
    stepPlayByScrollDelta(normalizeWheelDelta(event.deltaX, event.deltaY, event.deltaMode));
  };

  const handlePlayScrollAreaWheelCapture = (event: React.WheelEvent<HTMLDivElement>) => {
    if (workspaceView !== "spread") return;
    const container = event.currentTarget;
    if (!container) return;
    if (container.scrollHeight <= container.clientHeight + 1) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest(".mag-id-spread-row-track")) {
      return;
    }
    if (target.closest("input, select, textarea")) {
      return;
    }
    const atTop = container.scrollTop <= 0;
    const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 1;
    if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
      return;
    }
    if (event.cancelable) {
      event.preventDefault();
    }
    container.scrollTop += event.deltaY;
  };

  const handlePrototypeWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (playInteractionMode !== "scroll") return;
    if (playStepCount <= 1) return;
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopPropagation();
    const now = Date.now();
    if (now < prototypeStepLockUntilRef.current) {
      return;
    }
    const delta = normalizeWheelDelta(event.deltaX, event.deltaY, event.deltaMode);
    if (Math.abs(delta) < 0.01) return;
    const atRangeStart = prototypeDisplayStepIdx <= 0;
    const atRangeEnd = prototypeDisplayStepIdx >= prototypeDisplayStepCount - 1;
    if ((delta < 0 && atRangeStart) || (delta > 0 && atRangeEnd)) {
      return;
    }
    const direction: 1 | -1 = delta >= 0 ? 1 : -1;
    const stepDelta = direction > 0 ? normalizedPlayScrollStepJump : -normalizedPlayScrollStepJump;
    const nextDisplayIndex = clamp(
      prototypeDisplayStepIdx + stepDelta,
      0,
      Math.max(0, prototypeDisplayStepCount - 1),
    );
    handlePrototypeStepJump(nextDisplayIndex);
  };

  const handlePrototypeWorkPreviewWheelCapture = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!playUseMagazineFullRange) return;
    if (!prototypeDemoOpen) return;
    if (playInteractionMode !== "scroll") return;
    if (playStepCount <= 1) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, select, textarea")) return;
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopPropagation();
    const now = Date.now();
    if (now < prototypeStepLockUntilRef.current) {
      return;
    }
    const delta = normalizeWheelDelta(event.deltaX, event.deltaY, event.deltaMode);
    if (Math.abs(delta) < 0.01) return;
    const direction: 1 | -1 = delta >= 0 ? 1 : -1;
    const stepDelta = direction > 0 ? normalizedPlayScrollStepJump : -normalizedPlayScrollStepJump;
    const nextDisplayIndex = clamp(
      prototypeDisplayStepIdx + stepDelta,
      0,
      Math.max(0, prototypeDisplayStepCount - 1),
    );
    if (nextDisplayIndex === prototypeDisplayStepIdx) return;
    handlePrototypeStepJump(nextDisplayIndex);
  };

  const shiftPublishPreviewIndex = (
    delta: number,
    options?: { wrap?: boolean; source?: "scroll" | "touch" | "button" },
  ) => {
    if (publishPreviewStepCount <= 1) return;
    const source = options?.source ?? "button";
    const wrap = Boolean(options?.wrap) && source === "button";
    setPublishPreviewPlaying(false);
    setPublishPreviewIdx((prev) => {
      const safePrev = clamp(prev, 0, Math.max(0, publishPreviewStepCount - 1));
      const next = safePrev + delta;
      if (wrap) {
        const length = Math.max(1, publishPreviewStepCount);
        const normalized = ((safePrev + delta) % length + length) % length;
        return normalized;
      }
      return clamp(next, 0, Math.max(0, publishPreviewStepCount - 1));
    });
  };

  const handlePublishPreviewWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (publishPreviewInteractionMode !== "scroll") return;
    if (publishPreviewStepCount <= 1) return;
    if (event.cancelable) {
      event.preventDefault();
    }
    event.stopPropagation();
    const delta = normalizeWheelDelta(event.deltaX, event.deltaY, event.deltaMode);
    if (Math.abs(delta) < 0.01) return;
    const now = Date.now();
    const lockMs = clamp(Math.round(playStepMs * 0.12), 140, 520);
    if (now < publishPreviewScrollLockUntilRef.current) {
      return;
    }
    if (now - publishPreviewLastScrollStepAtRef.current < lockMs) {
      return;
    }
    publishPreviewLastScrollStepAtRef.current = now;
    publishPreviewScrollLockUntilRef.current = now + lockMs;
    const direction: 1 | -1 = delta >= 0 ? 1 : -1;
    const stepDelta = direction > 0 ? normalizedPlayScrollStepJump : -normalizedPlayScrollStepJump;
    shiftPublishPreviewIndex(stepDelta, { source: "scroll" });
  };

  const handlePublishPreviewPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (publishPreviewInteractionMode !== "touch") return;
    if (publishPreviewStepCount <= 1) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    setPublishPreviewPlaying(false);
    publishPreviewTouchDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePublishPreviewPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = publishPreviewTouchDragRef.current;
    if (publishPreviewInteractionMode !== "touch" || !drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    if (Math.abs(deltaX) < 28) return;
    event.preventDefault();
    shiftPublishPreviewIndex(deltaX < 0 ? normalizedPlayScrollStepJump : -normalizedPlayScrollStepJump, { source: "touch" });
    drag.startX = event.clientX;
    drag.moved = true;
  };

  const finalizePublishPreviewPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = publishPreviewTouchDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    publishPreviewTouchDragRef.current = null;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const handlePropsPanelWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const panel = event.currentTarget;
    const target = event.target as HTMLElement | null;
    if (!panel) return;
    const formControl = target?.closest("input, select") as HTMLInputElement | HTMLSelectElement | null;
    if (formControl instanceof HTMLInputElement || formControl instanceof HTMLSelectElement) {
      formControl.blur();
    }
    const canScroll = panel.scrollHeight > panel.clientHeight + 1;
    if (!canScroll) return;
    const atTop = panel.scrollTop <= 0;
    const atBottom = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 1;
    if ((event.deltaY < 0 && atTop) || (event.deltaY > 0 && atBottom)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    panel.scrollTop += event.deltaY;
  };

  const handlePlayViewPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (playInteractionMode !== "touch") return;
    if (playStepCount <= 1) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    playTouchDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePlayViewPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = playTouchDragRef.current;
    if (playInteractionMode !== "touch" || !drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    if (Math.abs(deltaX) < 28) return;
    event.preventDefault();
    shiftPlayIdx(deltaX < 0 ? 1 : -1);
    drag.startX = event.clientX;
    drag.moved = true;
  };

  const finalizePlayViewPointer = (
    event: React.PointerEvent<HTMLDivElement>,
    cancelled: boolean,
  ) => {
    const drag = playTouchDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!cancelled && !drag.moved && playStepCount > 1) {
      const rect = event.currentTarget.getBoundingClientRect();
      const relativeX = clamp(event.clientX - rect.left, 0, rect.width || 1);
      if (relativeX <= rect.width * 0.34) shiftPlayIdx(-1);
      if (relativeX >= rect.width * 0.66) shiftPlayIdx(1);
    }
    playTouchDragRef.current = null;
  };

  const selectPage = (idx: number, options?: { preserveMulti?: boolean }) => {
    setInspectorMode("article");
    setSelectedPageIdx(idx);
    if (!options?.preserveMulti) {
      setSelectedPageIdxs([idx]);
      setPageSelectionAnchorIdx(idx);
    } else {
      setPageSelectionAnchorIdx((prev) => prev ?? idx);
    }
    setPreviewMode("magazine");
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    focusPlayOnPage(idx);
    const el = spreadRef.current?.querySelector(`[data-page-idx="${idx}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const openCoverStudio = () => {
    setCoverEditorExpanded(true);
    openCoverInspector();
    setCoverStudioOpen(true);
  };

  const openCoverInspector = () => {
    const switched = inspectorMode !== "cover";
    setInspectorMode("cover");
    setAdvancedArticleInspectorOpen(false);
    setSelectedPageIdx(null);
    setSelectedPageIdxs([]);
    setPageSelectionAnchorIdx(null);
    setCoverEditorExpanded(true);
    setPreviewMode("magazine");
    setIsPlaying(false);
    window.setTimeout(() => {
      coverInspectorSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    if (switched) {
      flash("커버 편집 모드로 전환되었습니다. 오른쪽 패널에서 표지를 수정하세요.");
    }
  };

  const openArticleInspector = (preferredIdx?: number | null) => {
    if (slots.length === 0) {
      setErr("먼저 아티클을 1개 이상 추가해주세요.");
      return;
    }
    setInspectorMode("article");
    const fallback = selectedPageIdx ?? 0;
    const nextIdx = clamp(
      preferredIdx ?? fallback,
      0,
      Math.max(0, slots.length - 1),
    );
    setAdvancedArticleInspectorOpen(false);
    selectPage(nextIdx);
  };

  const clearPageSelection = () => {
    if (selectedPageIdx !== null) {
      setSelectedPageIdxs([selectedPageIdx]);
      setPageSelectionAnchorIdx(selectedPageIdx);
      return;
    }
    setSelectedPageIdxs([]);
    setPageSelectionAnchorIdx(null);
  };

  const handlePageMultiSelect = (idx: number, shiftPressed: boolean) => {
    if (!shiftPressed) {
      selectPage(idx);
      return;
    }
    const merged = Array.from(
      new Set(
        [
          ...selectedPageIdxs.filter((index) => index >= 0 && index < slots.length),
          idx,
        ],
      ),
    ).sort((a, b) => a - b);
    if (merged.length === 0) {
      selectPage(idx);
      return;
    }
    setSelectedPageIdxs(merged);
    setSelectedPageIdx(idx);
    setPageSelectionAnchorIdx((prev) => prev ?? merged[0] ?? idx);
    setPreviewMode("magazine");
    setPlayInteractionMode("auto");
    setIsPlaying(false);
    focusPlayOnPage(idx);
  };

  const renderCoverCard = () => {
    if (!coverPage) return null;
    const mediaCandidates = collectPreviewMediaCandidates(coverPage);
    const slotFallbackMedia = slots
      .map((slug) => pages.get(slug))
      .find((page) => page && hasPreviewMedia(page))?.firstImageUrl ?? null;
    const bgUrl = mediaCandidates[0] ?? slotFallbackMedia ?? null;
    const sc = coverPage.scenes[0];
    const isVideo = resolveSceneIsVideo(sc, bgUrl);
    const dimGradient = buildDimGradient(sc?.options?.scrim);
    const cardScale = 0.86;
    const cardHeight = Math.round(912 * cardScale);

    return (
      <div key={COVER_PAGE_KEY} className="mag-id-page-wrapper is-cover" data-page-idx={-1}>
        <div className="mag-id-page-num">COVER</div>
        <div
          className="mag-id-page-render is-cover"
          style={{ height: `${cardHeight}px` }}
          onClick={openCoverInspector}
        >
          <div
            className="mag-id-page-render-inner"
            style={{
              width: 420,
              height: 912,
              transform: `scale(${cardScale})`,
              transformOrigin: "top left",
            }}
          >
            <div
              className="admin-magazine-preview-device mag-id-page-preview-device mag-id-cover-live-editor"
              style={{ width: 420, height: 912 }}
              onPointerDown={handleCoverPreviewPointerDown}
              onMouseDown={handleCoverPreviewMouseDown}
              onClick={handleCoverPreviewClick}
              role="presentation"
            >
              <SafePreviewMedia
                src={bgUrl}
                srcCandidates={mediaCandidates}
                isVideo={isVideo}
                mediaClassName="admin-magazine-bg-media"
                fallbackClassName="admin-magazine-bg-fallback"
                mediaStyle={toCoverMediaStyle(normalizedCoverPlacement)}
              />
              <div
                className="mag-id-cover-live-crosshair"
                style={{
                  left: `${normalizedCoverPlacement.x}%`,
                  top: `${normalizedCoverPlacement.y}%`,
                }}
              />
              <div className="admin-magazine-dim-layer" style={{ background: dimGradient }} />
              <div className="admin-magazine-frame-badge">{coverPage.status ?? "draft"}</div>
              <div className="admin-magazine-header">
                <div className="admin-magazine-header-icon" style={{ left: 24, top: 20 }}><HamburgerIcon /></div>
                <div className="admin-magazine-logo">Art&#233;</div>
                <div className="admin-magazine-header-icon" style={{ right: 68, top: 20 }}><ShareIcon /></div>
                <div className="admin-magazine-header-icon" style={{ right: 24, top: 20 }}><BookmarkIcon /></div>
              </div>
              <div className="admin-magazine-content-frame">
                <div className="admin-magazine-title-row">
                  <span className="admin-magazine-title-number">COVER</span>
                  <span className="admin-magazine-title-text">{coverPage.title}</span>
                </div>
                <div className="admin-magazine-divider" />
                <p className="admin-magazine-body-text">
                  {(sc?.captionLines ?? []).filter(Boolean).join("\n")}
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="mag-id-page-meta">
          <span className="mag-id-page-meta-fixed">드래그로 표지 포커스 조정</span>
          <span className="mag-id-page-meta-fixed">고정 표지 페이지</span>
          <button
            type="button"
            className="mag-id-meta-edit"
            onClick={(event) => {
              event.stopPropagation();
              setCoverEditorExpanded(true);
              openCoverStudio();
            }}
            title="표지 수정"
          >
            수정
          </button>
        </div>
      </div>
    );
  };

  /* ── Render helper: page card in spread ── */
  const renderPageCard = (slug: string, idx: number) => {
    const pg = pages.get(slug);
    const mediaCandidates = collectPreviewMediaCandidates(pg);
    if (coverFallbackMediaUrl && !mediaCandidates.includes(coverFallbackMediaUrl)) {
      mediaCandidates.push(coverFallbackMediaUrl);
    }
    const bgUrl = mediaCandidates[0] ?? null;
    const sc = pg?.scenes.find((scene) => resolvePreviewMediaUrl(scene.mediaUrl) === bgUrl) ?? pickPreviewScene(pg);
    const isVideo = resolveSceneIsVideo(sc, bgUrl);
    const dimGradient = buildDimGradient(sc?.options?.scrim);
    const isSelected = selectedPageIdx === idx;
    const isMultiSelected = selectedPageIdxs.length > 1 && selectedPageIdxs.includes(idx);
    const cardScale = 0.86;
    const cardHeight = Math.round(912 * cardScale);

    return (
      <div
        key={slug}
        className={`mag-id-page-wrapper${isSelected ? " is-selected" : ""}${isMultiSelected ? " is-multi-selected" : ""}`}
        data-page-idx={idx}
      >
        <div className="mag-id-page-num">{idx + 1}</div>
        <div
          className={`mag-id-page-render${draggingIdx === idx ? " is-dragging" : ""}${dragOverIdx === idx ? " is-dragover" : ""}${isSelected ? " is-selected" : ""}${isMultiSelected ? " is-multi-selected" : ""}`}
          style={{ height: `${cardHeight}px` }}
          draggable
          onClick={(event) => handlePageMultiSelect(idx, event.shiftKey)}
          onDragStart={() => setDraggingIdx(idx)}
          onDragEnd={() => { setDraggingIdx(null); setDragOverIdx(null); }}
          onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }}
          onDragLeave={() => setDragOverIdx(null)}
          onDrop={() => {
            if (draggingIdx !== null && draggingIdx !== idx) {
              setSlots((p: string[]) => reorder(p, draggingIdx, idx));
              flash("순서 변경됨");
              }
              setDraggingIdx(null); setDragOverIdx(null);
            }}
          >
          <div
            className="mag-id-page-render-inner"
            style={{
              width: 420,
              height: 912,
              transform: `scale(${cardScale})`,
              transformOrigin: "top left",
            }}
          >
            <div className="admin-magazine-preview-device mag-id-page-preview-device" style={{ width: 420, height: 912 }}>
              <SafePreviewMedia
                src={bgUrl}
                srcCandidates={mediaCandidates}
                isVideo={isVideo}
                mediaClassName="admin-magazine-bg-media"
                fallbackClassName="admin-magazine-bg-fallback"
              />
              <div className="admin-magazine-dim-layer" style={{ background: dimGradient }} />
              <div className="admin-magazine-frame-badge">{pg?.status ?? "draft"}</div>
              <div className="admin-magazine-header">
                <div className="admin-magazine-header-icon" style={{ left: 24, top: 20 }}><HamburgerIcon /></div>
                <div className="admin-magazine-logo">Art&#233;</div>
                <div className="admin-magazine-header-icon" style={{ right: 68, top: 20 }}><ShareIcon /></div>
                <div className="admin-magazine-header-icon" style={{ right: 24, top: 20 }}><BookmarkIcon /></div>
              </div>
              <div className="admin-magazine-content-frame">
                <div className="admin-magazine-title-row">
                  <span className="admin-magazine-title-number">
                    {sc?.indexLabel ?? (idx + 1).toString().padStart(2, "0")}
                  </span>
                  <span className="admin-magazine-title-text">{sc?.title ?? pg?.title ?? slug}</span>
                </div>
                <div className="admin-magazine-divider" />
                <p className="admin-magazine-body-text">
                  {(sc?.captionLines ?? [pg?.dek ?? ""]).filter(Boolean).join("\n")}
                </p>
              </div>
            </div>
          </div>
        </div>
        {/* Meta bar */}
        <div className="mag-id-page-meta">
          <input
            type="number"
            className="mag-id-order-input mag-id-order-input-lg"
            value={idx + 1}
            min={1}
            max={slots.length}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleOrderInput(idx, e.target.value)}
            title="순서 직접 입력"
          />
          <span>{pg?.title ?? slug}</span>
          <button
            type="button"
            className="mag-id-meta-edit"
            onClick={() => handleSelectPageForEdit(idx)}
            title="현재 페이지 선택"
          >
            <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M7.5 1.5l2 2M1 10l.5-2L8.3 1.2a.7.7 0 0 1 1 0l1 1a.7.7 0 0 1 0 1L3.5 9.5z" /></svg>
            페이지 선택
          </button>
          <button type="button" className="mag-id-meta-del" onClick={() => handleRemove(slug)} title="삭제">
            <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M2 3h7M4 3V2h3v1M3 3v6.5a.5.5 0 0 0 .5.5h4a.5.5 0 0 0 .5-.5V3" /></svg>
          </button>
        </div>
      </div>
    );
  };

  /* ── Render ── */
  return (
    <section className="admin-screen mag-indesign">
      {/* ── Top bar ── */}
      <div className="mag-id-toolbar">
        <div className="mag-id-toolbar-left">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 4a2 2 0 0 1 2-2h4v14H5a2 2 0 0 0-2 2z" /><path d="M15 4a2 2 0 0 0-2-2H9v14h4a2 2 0 0 1 2 2z" />
          </svg>
          <span className="mag-id-toolbar-title">매거진 스튜디오</span>
          {selectedMag ? <span className="mag-id-badge" data-status={selectedMag.status}>{selectedMag.status}</span> : null}
        </div>
        <div className="mag-id-toolbar-center">
          <select value={selectedMagId} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedMagId(e.target.value)} className="mag-id-select">
            {magazines.map((m: AdminMagazineListItem) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </div>
        <div className="mag-id-toolbar-right">
          <button type="button" className="mag-id-tbtn" onClick={() => void handleSave()} disabled={saving} title="저장 (⌘S)">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M11 13H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h6l3 3v8a1 1 0 0 1-1 1z" /><path d="M9 13V8H5v5" /><path d="M5 1v3h3" /></svg>
          </button>
          <button type="button" className="mag-id-tbtn" onClick={() => handleOpenPublishConfirm()} disabled={saving} title="발행">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M7 2v8M4 5l3-3 3 3" /><path d="M2 10v2a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2" /></svg>
          </button>
          <div className="mag-id-sep" />
          <button
            type="button"
            className={`mag-id-tbtn has-label${prototypeDemoOpen ? " is-active" : ""}`}
            onClick={() => openPrototypeDemo(true)}
            title="프로토타입"
          >
            <PrototypeFlowIcon />
            <span className="mag-id-tbtn-label">프로토타입</span>
          </button>
          <button
            type="button"
            className={`mag-id-tbtn has-label${publishConfirmOpen && publishConfirmMode === "work-preview" ? " is-active" : ""}`}
            onClick={() => activateWorkPreviewMode(true)}
            title="작업 프리뷰"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3"><rect x="2" y="1" width="10" height="12" rx="1.5" /><path d="M4.5 4h5M4.5 6.5h3" /></svg>
            <span className="mag-id-tbtn-label">작업 프리뷰</span>
          </button>
          <button type="button" className={`mag-id-tbtn has-label${previewMode === "app" ? " is-active" : ""}`} onClick={() => setPreviewMode("app")} title="앱 프리뷰 (기종별)">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3"><rect x="3.5" y="1" width="7" height="12" rx="1.5" /><path d="M5.5 11h3" /></svg>
            <span className="mag-id-tbtn-label">앱</span>
          </button>
          <div className="mag-id-sep" />
          {selectedMag?.slug ? (
            <a className="mag-id-tbtn" href={`/magazines/${encodeURIComponent(selectedMag.slug)}`} target="_blank" rel="noreferrer" title="새 탭에서 열기">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M10 1h3v3" /><path d="M13 1L7 7" /><path d="M11 8v4a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4" /></svg>
            </a>
          ) : null}
        </div>
      </div>

      <div className="mag-id-quickbar">
        <div className="mag-id-quickbar-steps">
          <span className={selectedPageIndexesForGroup.length >= 2 ? "is-ready" : ""}>
            1) 페이지 선택 {selectedPageIndexesForGroup.length}개
            {selectedPageNumberLabel ? ` (${selectedPageNumberLabel})` : ""}
          </span>
          <span className={selectedPagesAlreadyGrouped || hasGroupedRun ? "is-ready" : ""}>
            2) {groupShortcutLabel} 또는 버튼으로 그룹화
          </span>
          <span className={playStepCount > 1 ? "is-ready" : ""}>
            3) 프로토타입 열고 스크롤 전환 확인
          </span>
        </div>
        <div className="mag-id-quickbar-actions">
          <button
            type="button"
            className={`admin-btn admin-btn-sm mag-id-quickbar-mode-btn${inspectorTargetMode === "cover" ? " is-active" : ""}`}
            onClick={openCoverStudio}
          >
            커버 편집
          </button>
          <button
            type="button"
            className={`admin-btn admin-btn-sm mag-id-quickbar-mode-btn${inspectorTargetMode === "article" ? " is-active" : ""}`}
            onClick={() => openArticleInspector()}
            disabled={slots.length === 0}
          >
            아티클 편집
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-sm admin-btn-primary"
            onClick={() => void handleGroupSelectedPages()}
            disabled={!canQuickGroupPages || sceneSaving}
          >
            그룹 만들기
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-sm"
            onClick={() => openPrototypeDemo(true)}
            disabled={playStepCount <= 1}
          >
            프로토타입 열기
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-sm"
            onClick={clearPageSelection}
            disabled={selectedPageIdxs.length <= 1}
          >
            선택 초기화
          </button>
        </div>
      </div>

      {err ? <div className="mag-id-toast mag-id-toast-err">{err}</div> : null}
      {ok ? <div className="mag-id-toast mag-id-toast-ok">{ok}</div> : null}

      {loading ? <p className="admin-muted" style={{ padding: 24 }}>로딩 중...</p> : null}

      {!loading && magazines.length === 0 && !err ? (
        <div className="mag-id-empty">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.25"><rect x="8" y="6" width="32" height="36" rx="4" /><path d="M16 18h16M16 24h10M16 30h12" /></svg>
          <p>매거진이 없습니다</p>
          <form className="mag-id-create" onSubmit={(e: React.FormEvent) => void handleCreate(e)}>
            <input value={createTitle} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCreateTitle(e.target.value)} placeholder="매거진 제목" />
            <input value={createSlug} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCreateSlug(e.target.value)} placeholder="슬러그" style={{ width: 90 }} />
            <button type="submit" disabled={createLoading}>{createLoading ? "..." : "+ 생성"}</button>
          </form>
        </div>
      ) : null}

      {!loading && magazines.length > 0 ? (
        <div className="mag-id-workspace">
          {/* ── Left: Page list ── */}
          <div className="mag-id-pages-panel">
            <div className="mag-id-pages-header">
              <span>페이지</span>
              <span className="mag-id-pages-count">{totalPageCount}</span>
            </div>
            <div className="mag-id-pages-target-row">
              <button
                type="button"
                className={`mag-id-pages-target-btn${inspectorTargetMode === "cover" ? " is-active" : ""}`}
                onClick={openCoverStudio}
              >
                커버 편집
              </button>
              <button
                type="button"
                className={`mag-id-pages-target-btn${inspectorTargetMode === "article" ? " is-active" : ""}`}
                onClick={() => openArticleInspector()}
                disabled={slots.length === 0}
              >
                아티클 편집
              </button>
            </div>
            <div
              className={`mag-id-cover-card${inspectorTargetMode === "cover" ? " is-selected" : ""}`}
              onClick={openCoverStudio}
            >
              <div className="mag-id-cover-thumb">
                <SafePreviewMedia
                  src={coverPreviewUrl}
                  isVideo={coverMainIsVideo}
                  mediaClassName="mag-id-cover-thumb-media"
                  fallbackClassName="mag-id-cover-thumb-empty"
                  mediaStyle={toCoverMediaStyle(normalizedCoverPlacement)}
                />
                <div className="mag-id-cover-thumb-label">COVER</div>
              </div>
              <div className="mag-id-cover-meta">
                <div className="mag-id-cover-meta-head">
                  <span>표지 (고정 첫 페이지)</span>
                  <button
                    type="button"
                    className="mag-id-meta-edit"
                    onClick={(event) => {
                      event.stopPropagation();
                      setCoverEditorExpanded(true);
                      openCoverStudio();
                    }}
                    title="표지 수정"
                  >
                    수정
                  </button>
                </div>
                <div className="mag-id-cover-inline-summary">
                  <span>{normalizedCoverTitle || "표지 제목 미입력"}</span>
                  <span>
                    {coverUsesIntroThenLoop
                      ? "인트로 1회 후 표지 루프"
                      : coverUsesIntroThenHold
                        ? "영상 1회 후 유지 화면"
                        : "기본 반복"} ·
                    {" "}X {Math.round(normalizedCoverPlacement.x)} · Y {Math.round(normalizedCoverPlacement.y)} · {normalizedCoverPlacement.zoom.toFixed(2)}x
                  </span>
                </div>
                <details
                  className="mag-id-cover-inline-details"
                  open={coverEditorExpanded}
                  onToggle={(event) => {
                    setCoverEditorExpanded((event.currentTarget as HTMLDetailsElement).open);
                  }}
                  onClick={(event) => event.stopPropagation()}
                >
                  <summary>{coverEditorExpanded ? "표지 상세 편집 접기" : "표지 상세 편집 열기"}</summary>
                  <div className="mag-id-cover-inline-edit">
                    <input
                      value={coverTitleDraft}
                      onChange={(event) => setCoverTitleDraft(event.target.value)}
                      placeholder="표지 제목"
                      aria-label="표지 제목"
                      disabled={coverLoading}
                    />
                    <textarea
                      value={coverSubtitleDraft}
                      onChange={(event) => setCoverSubtitleDraft(event.target.value)}
                      placeholder="표지 설명 (최대 4줄)"
                      rows={3}
                      aria-label="표지 설명"
                      disabled={coverLoading}
                    />
                    <label>
                      표지 재생 모드
                      <select
                        value={normalizedCoverPlacement.playbackMode}
                        onChange={(event) =>
                          setCoverPlacementDraft((prev) => ({
                            ...prev,
                            playbackMode:
                              event.target.value === "intro_then_hold"
                                ? "intro_then_hold"
                                : event.target.value === "intro_then_loop"
                                  ? "intro_then_loop"
                                : "loop",
                          }))
                        }
                        disabled={coverLoading}
                      >
                        <option value="loop">기본 반복</option>
                        <option value="intro_then_hold">영상 1회 재생 후 유지 화면</option>
                        <option value="intro_then_loop">인트로 영상 1회 후 표지 루프</option>
                      </select>
                    </label>
                    <div className="mag-id-cover-position-meta">
                      <span>배치 {Math.round(normalizedCoverPlacement.x)}% · {Math.round(normalizedCoverPlacement.y)}%</span>
                      <span>줌 {normalizedCoverPlacement.zoom.toFixed(2)}x</span>
                    </div>
                    <div
                      className="mag-id-cover-position-editor"
                      ref={coverPositionRef}
                      onPointerDown={handleCoverPlacementPointerDown}
                      onMouseDown={handleCoverPlacementMouseDown}
                      onClick={handleCoverPlacementClick}
                      role="presentation"
                      aria-disabled={coverLoading}
                    >
                      <SafePreviewMedia
                        src={coverPreviewUrl}
                        isVideo={coverMainIsVideo}
                        mediaClassName="mag-id-cover-position-media"
                        fallbackClassName="mag-id-cover-thumb-empty"
                        mediaStyle={toCoverMediaStyle(normalizedCoverPlacement)}
                      />
                      <div
                        className="mag-id-cover-position-crosshair"
                        style={{
                          left: `${normalizedCoverPlacement.x}%`,
                          top: `${normalizedCoverPlacement.y}%`,
                        }}
                      />
                    </div>
                    <div className="mag-id-cover-slider-grid">
                      <label>
                        X
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={normalizedCoverPlacement.x}
                          disabled={coverLoading}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({ ...prev, x: Number(event.target.value) }))
                          }
                        />
                      </label>
                      <label>
                        Y
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={normalizedCoverPlacement.y}
                          disabled={coverLoading}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({ ...prev, y: Number(event.target.value) }))
                          }
                        />
                      </label>
                      <label>
                        Zoom
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.01}
                          value={normalizedCoverPlacement.zoom}
                          disabled={coverLoading}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({ ...prev, zoom: Number(event.target.value) }))
                          }
                        />
                      </label>
                    </div>

                    {coverUsesPhaseMedia ? (
                      <div className="mag-id-cover-hold-edit">
                        <div className="mag-id-cover-position-meta">
                          <span>{coverPhaseMediaLabel} 배치 {Math.round(normalizedCoverPlacement.holdX)}% · {Math.round(normalizedCoverPlacement.holdY)}%</span>
                          <span>줌 {normalizedCoverPlacement.holdZoom.toFixed(2)}x</span>
                        </div>
                        <div className="mag-id-cover-actions">
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (coverUsesIntroThenLoop) {
                                openCoverIntroVideoPicker();
                                return;
                              }
                              openCoverPhaseMediaPicker();
                            }}
                            disabled={coverLoading}
                          >
                            {coverUsesIntroThenLoop ? "초기 1회 영상 선택" : `${coverPhaseMediaLabel} 선택`}
                          </button>
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            disabled={coverLoading || !coverHasHoldMedia}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleCoverHoldCleared();
                            }}
                          >
                            {coverUsesIntroThenLoop ? "초기 1회 영상 제거" : `${coverPhaseMediaLabel} 제거`}
                          </button>
                        </div>
                        {coverHasHoldMedia ? (
                          <>
                            <div
                              className="mag-id-cover-position-editor"
                              ref={coverHoldPositionRef}
                              onPointerDown={handleCoverHoldPlacementPointerDown}
                              onMouseDown={handleCoverHoldPlacementMouseDown}
                              onClick={handleCoverHoldPlacementClick}
                              role="presentation"
                              aria-disabled={coverLoading}
                            >
                              <SafePreviewMedia
                                src={coverHoldPreviewUrl}
                                isVideo={coverHoldIsVideo}
                                mediaClassName="mag-id-cover-position-media"
                                fallbackClassName="mag-id-cover-thumb-empty"
                                mediaStyle={toCoverMediaStyle({
                                  x: normalizedCoverPlacement.holdX,
                                  y: normalizedCoverPlacement.holdY,
                                  zoom: normalizedCoverPlacement.holdZoom,
                                })}
                              />
                              <div
                                className="mag-id-cover-position-crosshair"
                                style={{
                                  left: `${normalizedCoverPlacement.holdX}%`,
                                  top: `${normalizedCoverPlacement.holdY}%`,
                                }}
                              />
                            </div>
                            <div className="mag-id-cover-slider-grid">
                              <label>
                                {coverUsesIntroThenLoop ? "인트로 X" : "유지 X"}
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={normalizedCoverPlacement.holdX}
                                  disabled={coverLoading}
                                  onChange={(event) =>
                                    setCoverPlacementDraft((prev) => ({
                                      ...prev,
                                      holdX: Number(event.target.value),
                                    }))
                                  }
                                />
                              </label>
                              <label>
                                {coverUsesIntroThenLoop ? "인트로 Y" : "유지 Y"}
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={normalizedCoverPlacement.holdY}
                                  disabled={coverLoading}
                                  onChange={(event) =>
                                    setCoverPlacementDraft((prev) => ({
                                      ...prev,
                                      holdY: Number(event.target.value),
                                    }))
                                  }
                                />
                              </label>
                              <label>
                                {coverUsesIntroThenLoop ? "인트로 Zoom" : "유지 Zoom"}
                                <input
                                  type="range"
                                  min={1}
                                  max={2.5}
                                  step={0.01}
                                  value={normalizedCoverPlacement.holdZoom}
                                  disabled={coverLoading}
                                  onChange={(event) =>
                                    setCoverPlacementDraft((prev) => ({
                                      ...prev,
                                      holdZoom: Number(event.target.value),
                                    }))
                                  }
                                />
                              </label>
                            </div>
                          </>
                        ) : (
                          <p className="mag-id-cover-dirty">
                            {coverUsesIntroThenLoop
                              ? "인트로 영상을 선택하면 먼저 1회 재생한 뒤 표지 영상이 계속 루프됩니다."
                              : "유지 화면을 선택하면 영상 종료 후 고정 화면을 별도 배치할 수 있습니다."}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                </details>
                <div className="mag-id-cover-actions">
                  <button
                    type="button"
                    className="mag-id-cover-btn"
                    onClick={(event) => {
                      event.stopPropagation();
                      setCoverEditorExpanded(true);
                      openCoverStudio();
                    }}
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    className="mag-id-cover-btn"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (coverUsesIntroThenLoop) {
                        openCoverLoopVideoPicker();
                        return;
                      }
                      setCoverPickerOpen(true);
                    }}
                    disabled={coverLoading}
                  >
                    {coverUsesIntroThenLoop ? "반복 영상 선택" : "선택"}
                  </button>
                  <button
                    type="button"
                    className="mag-id-cover-btn"
                    disabled={coverLoading || !coverAssetId}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleCoverCleared();
                    }}
                  >
                    제거
                  </button>
                  <button
                    type="button"
                    className="mag-id-cover-btn mag-id-cover-btn-primary"
                    onClick={(event) => {
                      event.stopPropagation();
                      void handleSaveCoverOnly();
                    }}
                    disabled={saving || coverLoading}
                  >
                    {coverLoading ? "로딩..." : saving ? "..." : "저장"}
                  </button>
                </div>
                {coverLoading ? <p className="mag-id-cover-dirty">표지 데이터를 불러오는 중입니다...</p> : null}
                {!coverLoading && (coverDirty || coverMetaDirty || coverPlacementDirty) ? <p className="mag-id-cover-dirty">저장되지 않은 표지 변경사항</p> : null}
              </div>
            </div>
            <div className="mag-id-add-row">
              <select value={addSlug} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAddSlug(e.target.value)} className="mag-id-add-sel">
                <option value="">+ 아티클 추가</option>
                {available.map((a: AdminArticleListItem) => <option key={a.id} value={a.slug}>{a.title}</option>)}
              </select>
              <button type="button" className="mag-id-add-btn" onClick={handleAdd} disabled={!addSlug}>추가</button>
              <button
                type="button"
                className="mag-id-add-btn"
                onClick={() => {
                  window.location.hash = "#/articles";
                }}
              >
                아티클 발행 화면 이동
              </button>
            </div>
            <div className="mag-id-pages-hint">
              <span>Shift+클릭으로 2개 이상 선택 후 {groupShortcutLabel}</span>
              <button
                type="button"
                className="mag-id-pages-hint-btn"
                onClick={() => void handleGroupSelectedPages()}
                disabled={!canQuickGroupPages || sceneSaving}
              >
                지금 그룹화
              </button>
            </div>
            <div className="mag-id-pages-group-status">
              <strong>그룹 워크스페이스</strong>
              <span>
                선택: {selectedPageNumberLabel ? selectedPageNumberLabel : "없음"}
              </span>
              <span>
                활성 그룹: {activePageGroupNumberLabel || "없음"}
              </span>
              <div className="mag-id-pages-group-actions">
                <button
                  type="button"
                  className="mag-id-pages-hint-btn"
                  onClick={() => void handleGroupSelectedPages()}
                  disabled={!canQuickGroupPages || sceneSaving}
                >
                  선택 그룹 만들기
                </button>
                <button
                  type="button"
                  className="mag-id-pages-hint-btn"
                  onClick={() => {
                    if (!activePageGroup) return;
                    handleFocusPageGroup(activePageGroup.id);
                  }}
                  disabled={!activePageGroup}
                >
                  그룹 보기
                </button>
                <button
                  type="button"
                  className="mag-id-pages-hint-btn"
                  onClick={() => openPrototypeDemo(true)}
                  disabled={playStepCount <= 1}
                >
                  시연 확인
                </button>
              </div>
            </div>
            <div className="mag-id-pages-list">
              {slots.map((slug: string, idx: number) => {
                const pg = pages.get(slug);
                const sc = pg?.scenes[0];
                const bgUrl = resolvePreviewMediaUrl(sc?.mediaUrl) ?? pg?.firstImageUrl ?? coverFallbackMediaUrl ?? null;
                const isVideo = resolveSceneIsVideo(sc, bgUrl);
                const isSelected = selectedPageIdx === idx;
                const isMultiSelected = selectedPageIdxs.length > 1 && selectedPageIdxs.includes(idx);
                const hasMedia = pg?.hasNativeMedia ?? Boolean(bgUrl);
                return (
                  <div
                    key={slug}
                    className={`mag-id-page-thumb${draggingIdx === idx ? " is-dragging" : ""}${dragOverIdx === idx ? " is-dragover" : ""}${isSelected ? " is-selected" : ""}${isMultiSelected ? " is-multi-selected" : ""}`}
                    draggable
                    onDragStart={() => setDraggingIdx(idx)}
                    onDragEnd={() => { setDraggingIdx(null); setDragOverIdx(null); }}
                    onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }}
                    onDragLeave={() => setDragOverIdx(null)}
                    onDrop={() => {
                      if (draggingIdx !== null && draggingIdx !== idx) {
                        setSlots((p: string[]) => reorder(p, draggingIdx, idx));
                        flash("순서 변경됨");
                      }
                      setDraggingIdx(null); setDragOverIdx(null);
                    }}
                    onClick={(event) => handlePageMultiSelect(idx, event.shiftKey)}
                  >
                    <div className="mag-id-page-thumb-img">
                      <SafePreviewMedia
                        src={bgUrl}
                        isVideo={isVideo}
                        mediaClassName="mag-id-page-thumb-media"
                        fallbackClassName="mag-id-page-thumb-empty"
                      />
                      {sc ? <div className="mag-id-page-thumb-scrim" style={{ background: buildDimGradient(sc.options?.scrim) }} /> : null}
                      {isMultiSelected ? <div className="mag-id-page-thumb-selected-mark">✓</div> : null}
                      <div className="mag-id-page-thumb-label">{sc?.indexLabel ?? (idx + 1).toString().padStart(2, "0")}</div>
                    </div>
                    <div className="mag-id-page-thumb-info">
                      <input type="number" className="mag-id-order-input" value={idx + 1} min={1} max={slots.length}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleOrderInput(idx, e.target.value)}
                        onClick={(e: React.MouseEvent) => e.stopPropagation()} title="순서 변경" />
                      <span className="mag-id-page-thumb-title">{pg?.title ?? slug}</span>
                      {!hasMedia ? <span className="mag-id-page-thumb-warning">미디어 없음</span> : null}
                      <button
                        type="button"
                        className="mag-id-page-edit"
                        onClick={(e: React.MouseEvent) => {
                          e.stopPropagation();
                          openArticleEditorBySlug(slug);
                        }}
                        title="아티클 수정"
                      >
                        수정
                      </button>
                      <button type="button" className="mag-id-page-del" onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleRemove(slug); }} title="삭제">×</button>
                    </div>
                  </div>
                );
              })}
            </div>
            <details className="mag-id-create-fold">
              <summary>새 매거진</summary>
              <form className="mag-id-create" onSubmit={(e: React.FormEvent) => void handleCreate(e)}>
                <input value={createTitle} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCreateTitle(e.target.value)} placeholder="제목" />
                <input value={createSlug} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCreateSlug(e.target.value)} placeholder="슬러그" style={{ width: 70 }} />
                <button type="submit" disabled={createLoading}>+</button>
              </form>
            </details>
          </div>

          {/* ── Center: Pasteboard / Spread ── */}
          <div className="mag-id-pasteboard">
            {previewMode === "magazine" ? (
              <div className="mag-id-play-scroll-area" ref={spreadRef} onWheelCapture={handlePlayScrollAreaWheelCapture}>
                <div className="mag-id-play-fixed-chrome">
                  <div className="mag-id-play-bar">
                    <div className="mag-id-play-primary">
                    <span className="mag-id-play-info-badge">
                      컷 {playStepCount > 0 ? `${playIdx + 1}/${playStepCount}` : "—"}
                    </span>
                    <span className="mag-id-play-info-badge">
                      {workspaceView === "spread" ? "아티클 보기" : "작업 프리뷰"}
                    </span>
                    <div className="mag-id-play-trigger-tabs" role="tablist" aria-label="프로토타입 입력 방식">
                      <button
                        type="button"
                        className={`mag-id-play-trigger-tab${playInteractionMode === "scroll" ? " is-active" : ""}`}
                        onClick={() => {
                          const nextMode: PlayInteractionMode = "scroll";
                          setWorkspaceView("play");
                          setPlayInteractionMode(nextMode);
                          setPlayStepProgress(0);
                          resetScrollStepInput();
                        }}
                      >
                        스크롤
                      </button>
                      <button
                        type="button"
                        className={`mag-id-play-trigger-tab${playInteractionMode === "touch" ? " is-active" : ""}`}
                        onClick={() => {
                          const nextMode: PlayInteractionMode = "touch";
                          setWorkspaceView("play");
                          setPlayInteractionMode(nextMode);
                          setPlayStepProgress(0);
                        }}
                      >
                        터치
                      </button>
                      <button
                        type="button"
                        className={`mag-id-play-trigger-tab${playInteractionMode === "auto" ? " is-active" : ""}`}
                        onClick={() => {
                          const nextMode: PlayInteractionMode = "auto";
                          setWorkspaceView("spread");
                          setPlayInteractionMode(nextMode);
                          setPlayStepProgress(0);
                        }}
                      >
                        자동
                      </button>
                    </div>
                    <button
                      type="button"
                      className="mag-id-play-action"
                      onClick={() => activateArticleSpreadMode()}
                      disabled={workspaceView === "spread"}
                    >
                      전체 아티클 보기
                    </button>
                    {playInteractionMode === "auto" ? (
                      <button
                        type="button"
                        className={`mag-id-play-btn${isPlaying ? " is-playing" : ""}`}
                        onClick={togglePlay}
                      >
                        {isPlaying ? (
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="3" y="2" width="3" height="10" rx="1" /><rect x="8" y="2" width="3" height="10" rx="1" /></svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5v11l9-5.5z" /></svg>
                        )}
                        {isPlaying ? "정지" : "재생"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="mag-id-play-action mag-id-play-action-primary"
                      onClick={openPrototypeDemo}
                      disabled={playStepCount <= 1}
                    >
                      시연화 열기
                    </button>
                  </div>
                  <div className="mag-id-play-secondary">
                    {playStepCount <= 1 ? (
                      <span className="mag-id-play-hint">전환 미리보기는 장면 2개 이상일 때 동작합니다.</span>
                    ) : playInteractionMode === "scroll" ? (
                      <span className="mag-id-play-hint">
                        스크롤 1회마다 {normalizedPlayScrollStepJump}컷 이동 · 범위 {playScrollRangeLabel}
                      </span>
                    ) : playInteractionMode === "touch" ? (
                      <span className="mag-id-play-hint">좌우 스와이프 또는 좌/우 탭으로 장면 전환됩니다.</span>
                    ) : (
                      <span className="mag-id-play-hint">자동 재생 모드입니다. 컷 길이를 조정해 리듬을 확인하세요.</span>
                    )}
                    <details className="mag-id-play-advanced">
                      <summary>고급 설정 (속도/팬/Smart)</summary>
                      <div className="mag-id-play-controls">
                        <label className="mag-id-play-control">
                          전환 시간
                          <input
                            type="range"
                            min={PLAY_STEP_MS_MIN}
                            max={PLAY_STEP_MS_MAX}
                            step={PLAY_STEP_MS_STEP}
                            value={playStepMs}
                            onChange={(event) => setPlayStepMs(Number(event.target.value))}
                          />
                          <span>{playStepMs}ms</span>
                        </label>
                        <label className="mag-id-play-control">
                          스크롤 시작 컷
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, playStepCount)}
                            step={1}
                            value={playScrollRange.startStep}
                            onChange={(event) =>
                              setPlayScrollStartStep(parseFiniteNumber(event.target.value, playScrollRange.startStep))
                            }
                          />
                          <span>{playScrollRange.startStep}</span>
                        </label>
                        <label className="mag-id-play-control">
                          스크롤 종료 컷
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, playStepCount)}
                            step={1}
                            value={playScrollRange.endStep}
                            onChange={(event) =>
                              setPlayScrollEndStep(parseFiniteNumber(event.target.value, playScrollRange.endStep))
                            }
                          />
                          <span>{playScrollRange.endStep}</span>
                        </label>
                        <label className="mag-id-play-control">
                          스크롤 1회 이동
                          <input
                            type="number"
                            min={PLAY_SCROLL_STEP_JUMP_MIN}
                            max={PLAY_SCROLL_STEP_JUMP_MAX}
                            step={1}
                            value={normalizedPlayScrollStepJump}
                            onChange={(event) =>
                              setPlayScrollStepJump(
                                normalizeScrollStepJump(
                                  parseFiniteNumber(event.target.value, normalizedPlayScrollStepJump),
                                  normalizedPlayScrollStepJump,
                                ),
                              )
                            }
                          />
                          <span>{normalizedPlayScrollStepJump}컷</span>
                        </label>
                        <label className="mag-id-play-control">
                          가로 팬
                          <input
                            type="range"
                            min={PLAY_PAN_SPEED_MIN}
                            max={PLAY_PAN_SPEED_MAX}
                            step={PLAY_PAN_SPEED_STEP}
                            value={playPanSpeed}
                            onChange={(event) => setPlayPanSpeed(Number(event.target.value))}
                          />
                          <span>{playPanSpeed.toFixed(1)}x</span>
                        </label>
                        <label className="mag-id-play-control mag-id-play-control-check">
                          Smart 자동 연동
                          <input
                            type="checkbox"
                            checked={playAutoSmartEnabled}
                            onChange={(event) => setPlayAutoSmartEnabled(event.target.checked)}
                          />
                          <span>{playAutoSmartEnabled ? "ON" : "OFF"}</span>
                        </label>
                      </div>
                      <span className="mag-id-play-hint">
                        스크롤 범위 {playScrollRangeLabel} · 1회 이동 {normalizedPlayScrollStepJump}컷 · 전환 {playStepMs}ms
                      </span>
                    </details>
                    </div>
                  </div>
                  <details className="mag-id-play-mapping">
                    <summary className="mag-id-play-mapping-summary">고급 설정: 전환 매핑/연동 편집</summary>
                    <div className="mag-id-play-mapping-head">
                      <strong>전환 설정/연동</strong>
                      <span className="mag-id-play-auto-smart-state">
                        Smart 자동연동 {playAutoSmartEnabled ? "ON" : "OFF"}
                      </span>
                    </div>
                    <div className="mag-id-diff-media-panel">
                      <div className="mag-id-diff-media-head">
                        <strong>다른 사진 전환 설정</strong>
                        <span>
                          대상 {differentMediaTransitionRows.length}건
                        </span>
                      </div>
                      <div className="mag-id-diff-media-controls">
                        <label>
                          전환 타입
                          <select
                            value={differentMediaTransitionDraft}
                            onChange={(event) =>
                              setDifferentMediaTransitionDraft(event.target.value as SceneTransitionMode)
                            }
                          >
                            <option value="crossfade">crossfade</option>
                            <option value="slide">slide</option>
                            <option value="zoom">zoom</option>
                          </select>
                        </label>
                        <label>
                          전환 시간(ms)
                          <input
                            type="number"
                            min={PLAY_STEP_MS_MIN}
                            max={PLAY_STEP_MS_MAX}
                            step={PLAY_STEP_MS_STEP}
                            value={playStepMs}
                            onChange={(event) =>
                              setPlayStepMs(
                                clamp(
                                  parseFiniteNumber(event.target.value, playStepMs),
                                  PLAY_STEP_MS_MIN,
                                  PLAY_STEP_MS_MAX,
                                ),
                              )
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="mag-id-play-action mag-id-play-action-primary"
                          onClick={() => void handleApplyDifferentMediaTransitions()}
                          disabled={bulkDifferentMediaApplying || differentMediaTransitionRows.length === 0}
                        >
                          {bulkDifferentMediaApplying ? "적용 중..." : "다른 사진 전환 일괄 적용"}
                        </button>
                      </div>
                      <span className="mag-id-play-hint">
                        서로 다른 사진(연동: 다른 미디어) 구간에 선택 전환을 적용합니다.
                      </span>
                    </div>
                    {playTransitionRows.length === 0 ? (
                      <p className="mag-id-play-mapping-empty">페이지가 없어서 전환을 계산할 수 없습니다.</p>
                    ) : (
                      <div className="mag-id-play-mapping-list">
                        {playTransitionRows.map((row) => {
                          const rowSaving = playTransitionSavingKey?.startsWith(`${row.toKey}:`) ?? false;
                          const canQuickApply = row.toKey !== COVER_PAGE_KEY;
                          return (
                            <article key={row.key} className="mag-id-play-mapping-row">
                              <div className="mag-id-play-mapping-route">
                                <span>{row.fromLabel}</span>
                                <span>→</span>
                                <span>{row.toLabel}</span>
                              </div>
                              <div className="mag-id-play-mapping-meta">
                                <span>요청: {transitionModeLabel(row.requested)}</span>
                                <span>실제: {transitionModeLabel(row.resolved)}</span>
                                <span>트리거: {row.triggerMode}</span>
                                <span>팬: {row.panSummary}</span>
                                <span>
                                  그룹: {row.smartLinkMode === "manual"
                                    ? row.smartGroupId || "(manual, 그룹ID 없음)"
                                    : row.smartGroupId || "auto"}
                                </span>
                                <span className={row.smartLinked ? "is-linked" : ""}>
                                  연동: {smartReasonLabel(row.smartReason)}
                                </span>
                              </div>
                              <div className="mag-id-play-mapping-actions">
                                <button
                                  type="button"
                                  className="mag-id-play-action"
                                  onClick={() => {
                                    if (row.toKey === COVER_PAGE_KEY) {
                                      openCoverInspector();
                                      return;
                                    }
                                    const targetIdx = slots.indexOf(row.toKey);
                                    if (targetIdx >= 0) {
                                      handleSelectPageForEdit(targetIdx);
                                    }
                                  }}
                                >
                                  페이지 포커스
                                </button>
                                <button
                                  type="button"
                                  className="mag-id-play-action"
                                  disabled={!canQuickApply || rowSaving}
                                  onClick={() => void handleQuickApplyTransition(row.toKey, row.toSceneId, "auto")}
                                >
                                  auto
                                </button>
                                <button
                                  type="button"
                                  className="mag-id-play-action"
                                  disabled={!canQuickApply || rowSaving}
                                  onClick={() => void handleQuickApplyTransition(row.toKey, row.toSceneId, "smart")}
                                >
                                  smart
                                </button>
                                <button
                                  type="button"
                                  className="mag-id-play-action"
                                  disabled={!canQuickApply || rowSaving}
                                  onClick={() => void handleQuickApplyTransition(row.toKey, row.toSceneId, "zoom")}
                                >
                                  zoom
                                </button>
                                <button
                                  type="button"
                                  className="mag-id-play-action"
                                  disabled={!canQuickApply || rowSaving}
                                  onClick={() => void handleQuickApplyTransition(row.toKey, row.toSceneId, "slide")}
                                >
                                  slide
                                </button>
                                <button
                                  type="button"
                                  className="mag-id-play-action"
                                  disabled={!canQuickApply || rowSaving}
                                  onClick={() => void handleQuickApplyTransition(row.toKey, row.toSceneId, "crossfade")}
                                >
                                  crossfade
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </details>
                </div>

                {workspaceView === "play" ? (
                  <div
                    className="mag-id-play-view"
                    onWheel={handlePlayViewWheel}
                    onPointerDown={handlePlayViewPointerDown}
                    onPointerMove={handlePlayViewPointerMove}
                    onPointerUp={(event) => finalizePlayViewPointer(event, false)}
                    onPointerCancel={(event) => finalizePlayViewPointer(event, true)}
                    style={{
                      touchAction: playInteractionMode === "touch" ? "pan-y" : undefined,
                    }}
                  >
                    {activePlayState ? (
                    <AnimatedMagazinePlayStep
                        key={`${activePlayState.activeKey}:${activePlayState.previousKey ?? "none"}:${playIdx}:${activePlayState.transitionMode}:${playStepMs}:${playPanSpeed}`}
                        currentPage={activePlayState.currentPage}
                        previousPage={activePlayState.previousPage}
                        currentSceneOverride={activePlayState.currentScene}
                        previousSceneOverride={activePlayState.previousScene}
                        stepIndex={playIdx}
                        panSceneIndex={activePlayState.panScope.sceneIndex}
                        panSceneCount={activePlayState.panScope.sceneCount}
                        previousPanSceneIndex={activePlayState.previousPanScope.sceneIndex}
                        previousPanSceneCount={activePlayState.previousPanScope.sceneCount}
                        transitionMode={activePlayState.transitionMode}
                        device={DEVICES[0]}
                        scale={0.65}
                        fallbackMediaUrl={playFallbackMediaUrl}
                        panSpeed={playPanSpeed}
                        stepDurationMs={playStepMs}
                        imageAspectRatioByUrl={playImageAspectRatioByUrl}
                        animatePan={shouldAnimatePanInPreview}
                        preferVerticalPan={playInteractionMode === "scroll"}
                        interactionMode={playInteractionMode}
                        panProgressOverride={null}
                      />
                    ) : (
                      <div className="mag-id-play-empty">페이지 없음</div>
                    )}
                  </div>
                ) : (
                  <div className="mag-id-spread-shell">
                    <div className="mag-id-spread">
                      {slots.length === 0 && !coverPage ? (
                        <div className="mag-id-spread-empty">
                          <svg width="56" height="56" viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.2">
                            <rect x="10" y="6" width="36" height="44" rx="4" /><path d="M18 20h20M18 28h14M18 36h18" />
                          </svg>
                          <p>왼쪽 패널에서 아티클 페이지를 추가하세요</p>
                        </div>
                      ) : (
                        <>
                          {renderCoverCard()}
                          {spreadRows.map((row) => (
                            <div
                              key={row.key}
                              className={`mag-id-spread-row${row.kind === "group" ? " is-group" : ""}`}
                            >
                              {row.kind === "group" ? (
                                <div className="mag-id-spread-row-label">
                                  그룹 정렬 · 동일 Y ({row.slugs.length}개 아티클)
                                </div>
                              ) : null}
                              <div className="mag-id-spread-row-track">
                                {row.slugs.map((slug) => {
                                  const idx = slotIndexBySlug.get(slug);
                                  if (idx === undefined) return null;
                                  return renderPageCard(slug, idx);
                                })}
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
	            ) : (
	              /* App preview — Mobile device with Arté UI */
	              <div className="mag-id-app-preview">
	                <div
	                  style={{
	                    marginBottom: 10,
	                    border: "1px solid rgba(120, 131, 156, 0.32)",
	                    borderRadius: 10,
	                    padding: "9px 10px",
	                    background: "rgba(8, 12, 20, 0.35)",
	                    display: "flex",
	                    justifyContent: "space-between",
	                    alignItems: "center",
	                    gap: 8,
	                    flexWrap: "wrap",
	                  }}
	                >
	                  <span style={{ color: "#9fb2d3", fontSize: 11 }}>
	                    시연모드가 꺼져 있습니다. 스크롤 전환을 보려면 시연모드로 전환하세요.
	                  </span>
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm admin-btn-primary"
                    onClick={() => activateScrollDemoMode()}
                    disabled={playStepCount <= 1}
                  >
                    시연모드 열기
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-sm"
                    onClick={openPrototypeDemo}
                    disabled={playStepCount <= 1}
                  >
                    시연화 열기
                  </button>
                </div>
	                {/* Device selector */}
	                <div className="mag-id-device-selector">
                  <button
                    type="button"
                    className={`mag-id-device-opt${appPreviewVariant === "editor" ? " is-active" : ""}`}
                    onClick={() => setAppPreviewVariant("editor")}
                  >
                    편집 프리뷰
                    <span className="mag-id-device-size">표지+첫 페이지</span>
                  </button>
                  <button
                    type="button"
                    className={`mag-id-device-opt${appPreviewVariant === "live" ? " is-active" : ""}`}
                    onClick={() => setAppPreviewVariant("live")}
                    disabled={!selectedMag?.slug}
                  >
                    완성본 프리뷰
                    <span className="mag-id-device-size">/magazines/{selectedMag?.slug ?? "-"}</span>
                  </button>
                  {DEVICES.map((d: DeviceSpec, i: number) => (
                    <button key={d.label} type="button"
                      className={`mag-id-device-opt${deviceIdx === i ? " is-active" : ""}`}
                      onClick={() => setDeviceIdx(i)}
                    >
                      {d.label}
                      <span className="mag-id-device-size">{d.width}×{d.height}</span>
                    </button>
                  ))}
                </div>
                <div className="mag-id-app-device-wrap">
                  {appPreviewVariant === "live" && selectedMag?.slug ? (
                    <MobileLiveMagazinePreview
                      slug={selectedMag.slug}
                      device={DEVICES[deviceIdx]}
                      scale={0.55}
                    />
                  ) : (
                    <MobileDevicePreview
                      page={appPreviewPage}
                      device={DEVICES[deviceIdx]}
                      scale={0.55}
                      fallbackMediaUrl={coverFallbackMediaUrl}
                    />
                  )}
                </div>
              </div>
            )}
          </div>

	          {/* ── Right: Page Inspector / Properties ── */}
	          <div className="mag-id-props">
	            <div
	              style={{
	                margin: "0 0 10px",
	                border: "1px solid rgba(120, 131, 156, 0.32)",
	                borderRadius: 10,
	                padding: "9px 10px",
	                background: "rgba(8, 12, 20, 0.35)",
	                display: "grid",
	                gap: 6,
	              }}
	            >
              <strong style={{ color: "#e2e8f0", fontSize: 12 }}>시연모드 바로가기</strong>
              <span style={{ color: "#9fb2d3", fontSize: 11 }}>
                현재 모드: {previewMode === "magazine" ? "시연모드" : "앱 프리뷰"}
              </span>
              <button
                type="button"
                className="admin-btn admin-btn-sm admin-btn-primary"
                onClick={() => activateScrollDemoMode()}
                disabled={playStepCount <= 1}
              >
                시연모드 열기 (스크롤 전환)
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                onClick={openPrototypeDemo}
                disabled={playStepCount <= 1}
              >
                시연화 열기 (휴대폰)
              </button>
	              <span style={{ color: "#9fb2d3", fontSize: 11 }}>
	                순서: 아티클 등록 → 매거진 순서 조율 → 애니메이션 설정 → 시연/발행
	              </span>
	            </div>
              <div className="mag-id-target-switch">
                <strong>편집 대상 선택</strong>
                <div className="mag-id-target-switch-row">
                  <button
                    type="button"
                    className={`mag-id-target-btn${inspectorTargetMode === "cover" ? " is-active" : ""}`}
                    onClick={openCoverStudio}
                  >
                    커버
                  </button>
                  <button
                    type="button"
                    className={`mag-id-target-btn${inspectorTargetMode === "article" ? " is-active" : ""}`}
                    onClick={() => openArticleInspector()}
                    disabled={slots.length === 0}
                  >
                    아티클
                  </button>
                  {slots.length > 0 ? (
                    <select
                      className="mag-id-target-select"
                      value={inspectorArticleSelectIdx}
                      onChange={(event) => {
                        const nextIdx = Number(event.target.value);
                        openArticleInspector(Number.isFinite(nextIdx) ? nextIdx : 0);
                      }}
                    >
                      {slots.map((slug, idx) => {
                        const page = pages.get(slug);
                        const label = page?.title?.trim() || slug;
                        return (
                          <option key={`inspector-target-${slug}`} value={idx}>
                            {`${String(idx + 1).padStart(2, "0")} · ${label}`}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <span className="mag-id-target-empty">등록된 아티클 없음</span>
                  )}
                </div>
                <span className="mag-id-target-hint">
                  현재 모드: {inspectorTargetMode === "cover" ? "커버 편집" : "아티클 편집"}
                </span>
                {inspectorTargetMode === "cover" ? (
                  <div className="mag-id-target-actions">
                    <button
                      type="button"
                      className="mag-id-cover-btn"
                      onClick={coverUsesIntroThenLoop ? openCoverLoopVideoPicker : () => setCoverPickerOpen(true)}
                      disabled={coverLoading}
                    >
                      {coverUsesIntroThenLoop ? "반복 영상 선택" : "커버 미디어 선택"}
                    </button>
                    <button
                      type="button"
                      className="mag-id-cover-btn"
                      onClick={openCoverStudio}
                    >
                      커버 편집창
                    </button>
                    <button
                      type="button"
                      className="mag-id-cover-btn mag-id-cover-btn-primary"
                      onClick={() => void handleSaveCoverOnly()}
                      disabled={saving || coverLoading}
                    >
                      커버 저장
                    </button>
                  </div>
                ) : null}
              </div>
	            {inspectorTargetMode === "article" && selectedPage && selectedPageIdx !== null && advancedArticleInspectorOpen ? (
              <>
                {/* Page inspector header */}
                <div className="mag-id-props-header">
                  <span>페이지 {selectedPageIdx + 1} 상세</span>
                  <button
                    type="button"
                    className="mag-id-props-close"
                    onClick={() => {
                      openCoverInspector();
                    }}
                  >
                    ×
                  </button>
                </div>
                <div className="mag-id-props-body" onWheelCapture={handlePropsPanelWheel}>
                  {/* Thumbnail preview */}
                  {(() => {
                    const sc = selectedPage.scenes[selectedSceneIdx] ?? pickPreviewScene(selectedPage);
                    const bgUrl = resolvePreviewMediaUrl(sc?.mediaUrl) ?? selectedPage.firstImageUrl ?? coverFallbackMediaUrl ?? null;
                    const mediaCandidates = bgUrl ? [bgUrl] : [];
                    const isVideo = resolveSceneIsVideo(sc, bgUrl);
                    return bgUrl ? (
                      <div className="mag-id-insp-thumb">
                        <SafePreviewMedia
                          src={bgUrl}
                          srcCandidates={mediaCandidates}
                          isVideo={isVideo}
                          mediaClassName="mag-id-insp-thumb-media"
                          fallbackClassName="mag-id-insp-thumb-empty"
                        />
                        <div className="mag-id-insp-thumb-scrim" style={{ background: buildDimGradient(sc?.options?.scrim) }} />
                        <div className="mag-id-insp-thumb-title">{sc?.title ?? selectedPage.title}</div>
                      </div>
                    ) : null;
                  })()}

                  {/* Properties */}
                  <div className="mag-id-prop-row"><span>제목</span><strong>{selectedPage.title}</strong></div>
                  <div className="mag-id-prop-row"><span>슬러그</span><strong>{selectedPage.slug}</strong></div>
                  <div className="mag-id-prop-row"><span>상태</span><strong><span className="mag-id-badge" data-status={selectedPage.status}>{selectedPage.status}</span></strong></div>
                  <div className="mag-id-prop-row"><span>수정일</span><strong>{toKoreanDateTime(selectedPage.updatedAt)}</strong></div>

                  {/* Scene detail / edit */}
                  <div className="mag-id-insp-section">씬 편집</div>
                  {selectedPage.scenes.length > 1 ? (
                    <div className="mag-id-insp-scene-tabs">
                      {selectedPage.scenes.map((scene, sceneIndex) => (
                        <button
                          key={scene.id || `${selectedPage.slug}:${sceneIndex}`}
                          type="button"
                          className={`mag-id-insp-scene-tab${selectedSceneIdx === sceneIndex ? " is-active" : ""}`}
                          onClick={() => setSelectedSceneIdx(sceneIndex)}
                        >
                          {scene.indexLabel || `${sceneIndex + 1}`.padStart(2, "0")}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <div className="mag-id-insp-media-row">
                    <button
                      type="button"
                      className="mag-id-cover-btn"
                      onClick={() => void handleDuplicateScene()}
                      disabled={sceneSaving}
                    >
                      씬 복제 추가
                    </button>
                    <button
                      type="button"
                      className="mag-id-cover-btn"
                      onClick={() => void handleDeleteCurrentScene()}
                      disabled={sceneSaving || selectedPage.scenes.length <= 1}
                    >
                      현재 씬 삭제
                    </button>
                    <span className="mag-id-insp-media-chip">
                      씬 {Math.min(selectedSceneIdx + 1, Math.max(1, selectedPage.scenes.length))} / {Math.max(1, selectedPage.scenes.length)}
                    </span>
                  </div>
                  <div className="mag-id-insp-scene-editor mag-id-insp-flow" style={{ marginTop: 8 }}>
                    <div className="mag-id-insp-flow-head">
                      <strong>프로토타입 워크플로우</strong>
                      <span className={`mag-id-insp-flow-status${hasGroupedRun ? " is-ready" : ""}`}>
                        {hasGroupedRun ? "그룹 연결됨" : "그룹 연결 필요"}
                      </span>
                    </div>
                    <div className="mag-id-insp-flow-quick">
                      <strong>헷갈리면 원클릭으로 시작</strong>
                      <p>
                        1) 같은 사진이 있으면 자동 그룹화, 2) 없으면 시연용 3컷 생성, 3) 시연화 자동 오픈까지 한 번에 실행합니다.
                      </p>
                      <button
                        type="button"
                        className="mag-id-insp-flow-quick-btn"
                        onClick={() => void handleQuickPrototypeSetup()}
                        disabled={sceneSaving}
                      >
                        원클릭: 그룹화 + 시연화 열기
                      </button>
                      <span>
                        현재 상태: 씬 {selectedPage.scenes.length}개 · 같은 사진 후보 {samePhotoGroupCandidates.length}개
                      </span>
                    </div>
                    <div className="mag-id-insp-flow-steps">
                      <section className="mag-id-insp-flow-step">
                        <div className="mag-id-insp-flow-step-top">
                          <span className="mag-id-insp-flow-step-no">1</span>
                          <div>
                            <strong>같은 사진 그룹화</strong>
                            <p>같은 이미지를 Smart 그룹으로 묶어서 씬 간 연동을 만듭니다.</p>
                          </div>
                        </div>
                        <div className="mag-id-insp-media-row">
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={() => void handleGroupSelectedPages()}
                            disabled={sceneSaving || selectedPageIdxs.length < 2}
                          >
                            선택 아티클 그룹핑 ({groupShortcutLabel})
                          </button>
                        </div>
                        {selectedPage.status === "published" ? (
                          <span className="mag-id-insp-help">
                            이 페이지는 발행 상태라 원본 씬 그룹핑이 비활성화됩니다. 위의 `선택 아티클 그룹핑`(매거진 전용)을 사용하세요.
                          </span>
                        ) : null}
                        <span className="mag-id-insp-help">
                          단축키: {groupShortcutLabel} (Shift 다중 선택이 있으면 선택 아티클 우선 그룹화, 없으면 같은 사진 후보 그룹핑)
                        </span>
                        <span className="mag-id-insp-help">
                          현재 선택: {selectedPageIdxs.length}개 아티클
                        </span>
                        <details className="mag-id-insp-advanced">
                          <summary>고급: 같은 사진(씬 단위) 자동 그룹핑</summary>
                          <div className="mag-id-insp-media-row" style={{ marginTop: 8 }}>
                            <button
                              type="button"
                              className="mag-id-cover-btn"
                              onClick={() => void handleAutoGroupSameImageScenes()}
                              disabled={sceneSaving || selectedPage.scenes.length < 2 || selectedPage.status === "published"}
                            >
                              같은 사진 전체 그룹핑
                            </button>
                            <button
                              type="button"
                              className="mag-id-cover-btn"
                              onClick={() => void handleGroupSelectedPhotoScenes()}
                              disabled={sceneSaving || !activeSamePhotoCandidate || selectedPage.status === "published"}
                            >
                              현재 사진만 그룹핑
                            </button>
                          </div>
                          {hasGroupCandidates ? (
                            <div className="mag-id-insp-flow-list" style={{ marginTop: 8 }}>
                              {samePhotoGroupCandidates.map((candidate, candidateIndex) => (
                                <div
                                  key={`same-photo-${candidate.mediaKey}`}
                                  className={`mag-id-insp-flow-item${candidate.mediaKey === selectedSceneMediaGroupKey ? " is-active" : ""}`}
                                >
                                  <button
                                    type="button"
                                    className="mag-id-insp-flow-item-main"
                                    onClick={() => setSelectedSceneIdx(candidate.sceneIndexes[0] ?? 0)}
                                  >
                                    <span>후보 {candidateIndex + 1}</span>
                                    <strong>{candidate.labels.join(" / ")}</strong>
                                  </button>
                                  <button
                                    type="button"
                                    className="mag-id-insp-flow-item-apply"
                                    onClick={() => void handleGroupSelectedPhotoScenes(candidate.mediaKey)}
                                    disabled={sceneSaving}
                                  >
                                    이 후보 바로 그룹핑
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="mag-id-insp-help">
                              같은 사진 후보가 없습니다. 동일 이미지를 가진 씬을 2개 이상 만든 뒤 그룹화하세요.
                            </span>
                          )}
                          {activeSamePhotoCandidate ? (
                            <span className="mag-id-insp-help">
                              현재 씬 기준 연결 후보: {activeSamePhotoCandidate.sceneIndexes.length}컷
                            </span>
                          ) : null}
                        </details>
                      </section>

                      <section className="mag-id-insp-flow-step">
                        <div className="mag-id-insp-flow-step-top">
                          <span className="mag-id-insp-flow-step-no">G</span>
                          <div>
                            <strong>그룹 워크스페이스</strong>
                            <p>선택 아티클 그룹을 별도 공간에서 조정합니다. 발행 아티클도 원본 수정 없이 시연에 반영됩니다.</p>
                          </div>
                        </div>
                        {pageGroups.length === 0 ? (
                          <span className="mag-id-insp-help">
                            아직 그룹이 없습니다. 아티클 2개 이상을 Shift+클릭 후 {groupShortcutLabel}를 눌러 그룹을 만드세요.
                          </span>
                        ) : (
                          <>
                            <div className="mag-id-insp-flow-list">
                              {pageGroups.map((group, groupIndex) => {
                                const pageNumbers = group.pageKeys
                                  .map((pageKey) => slots.indexOf(pageKey))
                                  .filter((index) => index >= 0)
                                  .map((index) => `${index + 1}`.padStart(2, "0"));
                                return (
                                  <button
                                    key={group.id}
                                    type="button"
                                    className={`mag-id-insp-flow-item-main${activePageGroupId === group.id ? " is-active" : ""}`}
                                    onClick={() => handleFocusPageGroup(group.id)}
                                  >
                                    <span>그룹 {groupIndex + 1}</span>
                                    <strong>{pageNumbers.join(" → ") || group.label}</strong>
                                  </button>
                                );
                              })}
                            </div>
                            {activePageGroup ? (
                              <div className="mag-id-group-panel-scroll-v2">
                                <div className="mag-id-group-pan-panel">
                                <strong>활성 그룹 상세</strong>
                                <span className="mag-id-insp-help">
                                  포함 페이지: {activePageGroupIndexes.map((index) => `${index + 1}`.padStart(2, "0")).join(" → ")}
                                </span>
                                <div className="mag-id-group-frame-grid">
                                  <label>
                                    시작 프레임
                                    <input
                                      type="number"
                                      min={1}
                                      max={Math.max(1, playStepCount)}
                                      step={1}
                                      value={playScrollRange.startStep}
                                      onChange={(event) =>
                                        setPlayScrollStartStep(
                                          parseFiniteNumber(event.target.value, playScrollRange.startStep),
                                        )
                                      }
                                    />
                                  </label>
                                  <label>
                                    종료 프레임
                                    <input
                                      type="number"
                                      min={1}
                                      max={Math.max(1, playStepCount)}
                                      step={1}
                                      value={playScrollRange.endStep}
                                      onChange={(event) =>
                                        setPlayScrollEndStep(
                                          parseFiniteNumber(event.target.value, playScrollRange.endStep),
                                        )
                                      }
                                    />
                                  </label>
                                  <label>
                                    전환 시간(ms)
                                    <input
                                      type="number"
                                      min={PLAY_STEP_MS_MIN}
                                      max={PLAY_STEP_MS_MAX}
                                      step={PLAY_STEP_MS_STEP}
                                      value={playStepMs}
                                      onChange={(event) =>
                                        setPlayStepMs(
                                          clamp(
                                            parseFiniteNumber(event.target.value, playStepMs),
                                            PLAY_STEP_MS_MIN,
                                            PLAY_STEP_MS_MAX,
                                          ),
                                        )
                                      }
                                    />
                                  </label>
                                  <label>
                                    스크롤 1회 이동 컷
                                    <input
                                      type="number"
                                      min={PLAY_SCROLL_STEP_JUMP_MIN}
                                      max={PLAY_SCROLL_STEP_JUMP_MAX}
                                      step={1}
                                      value={normalizedPlayScrollStepJump}
                                      onChange={(event) =>
                                        setPlayScrollStepJump(
                                          normalizeScrollStepJump(
                                            parseFiniteNumber(event.target.value, normalizedPlayScrollStepJump),
                                            normalizedPlayScrollStepJump,
                                          ),
                                        )
                                      }
                                    />
                                  </label>
                                  <label>
                                    카메라 포인트
                                    <select
                                      value={prototypeCameraStops}
                                      onChange={(event) => {
                                        const nextStops = event.target.value === "2" ? 2 : 3;
                                        handlePrototypeStopsChange(nextStops);
                                      }}
                                    >
                                      <option value={2}>2포인트 (좌 → 우)</option>
                                      <option value={3}>3포인트 (좌 → 중앙 → 우)</option>
                                    </select>
                                  </label>
                                  <label>
                                    카메라 시작 X
                                    <input
                                      type="number"
                                      min={SCENE_PAN_X_MIN}
                                      max={SCENE_PAN_X_MAX}
                                      step={1}
                                      value={Math.round(percentToPanX(normalizedPrototypeStartPercent))}
                                      onChange={(event) =>
                                        setPrototypePointPanX(
                                          "start",
                                          clamp(
                                            parseFiniteNumber(
                                              event.target.value,
                                              percentToPanX(normalizedPrototypeStartPercent),
                                            ),
                                            SCENE_PAN_X_MIN,
                                            SCENE_PAN_X_MAX,
                                          ),
                                        )
                                      }
                                    />
                                  </label>
                                  {prototypeCameraStops === 3 ? (
                                    <label>
                                      카메라 중앙 X
                                      <input
                                        type="number"
                                        min={SCENE_PAN_X_MIN}
                                        max={SCENE_PAN_X_MAX}
                                        step={1}
                                        value={Math.round(percentToPanX(normalizedPrototypeCenterPercent))}
                                        onChange={(event) =>
                                          setPrototypePointPanX(
                                            "center",
                                            clamp(
                                              parseFiniteNumber(
                                                event.target.value,
                                                percentToPanX(normalizedPrototypeCenterPercent),
                                              ),
                                              SCENE_PAN_X_MIN,
                                              SCENE_PAN_X_MAX,
                                            ),
                                          )
                                        }
                                      />
                                    </label>
                                  ) : null}
                                  <label>
                                    카메라 종료 X
                                    <input
                                      type="number"
                                      min={SCENE_PAN_X_MIN}
                                      max={SCENE_PAN_X_MAX}
                                      step={1}
                                      value={Math.round(percentToPanX(normalizedPrototypeEndPercent))}
                                      onChange={(event) =>
                                        setPrototypePointPanX(
                                          "end",
                                          clamp(
                                            parseFiniteNumber(
                                              event.target.value,
                                              percentToPanX(normalizedPrototypeEndPercent),
                                            ),
                                            SCENE_PAN_X_MIN,
                                            SCENE_PAN_X_MAX,
                                          ),
                                        )
                                      }
                                    />
                                  </label>
                                </div>
                                <span className="mag-id-insp-help">
                                  현재 시연 범위 {playScrollRangeLabel} · 1회 이동 {normalizedPlayScrollStepJump}컷 · 전환 {playStepMs}ms · 카메라 {prototypeCameraStops}포인트 ·
                                  {prototypeCameraStops === 3
                                    ? ` 좌 ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} / 중앙 ${Math.round(percentToPanX(normalizedPrototypeCenterPercent))} / 우 ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`
                                    : ` 좌 ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} / 우 ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`}
                                </span>
                                <div className="mag-id-insp-flow-list">
                                  {activePageGroup.pageKeys.map((pageKey) => {
                                    const pageIdx = slots.indexOf(pageKey);
                                    if (pageIdx < 0) return null;
                                    const page = pages.get(pageKey);
                                    const isFocused = selectedPageIdx === pageIdx;
                                    return (
                                      <div
                                        key={`group-page-${activePageGroup.id}-${pageKey}`}
                                        className={`mag-id-insp-flow-item${isFocused ? " is-active" : ""}`}
                                      >
                                        <button
                                          type="button"
                                          className="mag-id-insp-flow-item-main"
                                          onClick={() => handleFocusGroupedPage(pageKey)}
                                        >
                                          <span>페이지 {String(pageIdx + 1).padStart(2, "0")}</span>
                                          <strong>{page?.title ?? pageKey}</strong>
                                        </button>
                                        <button
                                          type="button"
                                          className="mag-id-insp-flow-item-apply"
                                          onClick={() => openArticleEditorBySlug(pageKey)}
                                        >
                                          이 페이지 본문 수정
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                                <div className="mag-id-insp-media-row">
                                  <label>
                                    전환
                                    <select
                                      value={activePageGroup.transition}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          transition: event.target.value as SceneTransitionMode,
                                        })
                                      }
                                    >
                                      <option value="auto">auto</option>
                                      <option value="smart">smart</option>
                                      <option value="zoom">zoom</option>
                                      <option value="slide">slide</option>
                                      <option value="crossfade">crossfade</option>
                                    </select>
                                  </label>
                                  <label>
                                    트리거
                                    <select
                                      value={activePageGroup.triggerMode}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          triggerMode: event.target.value as SceneTriggerMode,
                                        })
                                      }
                                    >
                                      <option value="scroll">scroll</option>
                                      <option value="touch">touch</option>
                                    </select>
                                  </label>
                                </div>
                                <div className="mag-id-group-pan-grid">
                                  <label>
                                    시작 위치 X
                                    <input
                                      type="range"
                                      min={SCENE_PAN_X_MIN}
                                      max={SCENE_PAN_X_MAX}
                                      step={5}
                                      value={activePageGroup.panXStart}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panXStart: normalizePanX(Number(event.target.value), activePageGroup.panXStart),
                                        })
                                      }
                                    />
                                    <input
                                      type="number"
                                      min={SCENE_PAN_X_MIN}
                                      max={SCENE_PAN_X_MAX}
                                      step={5}
                                      value={activePageGroup.panXStart}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panXStart: normalizePanX(Number(event.target.value), activePageGroup.panXStart),
                                        })
                                      }
                                    />
                                  </label>
                                  <label>
                                    종료 위치 X
                                    <input
                                      type="range"
                                      min={SCENE_PAN_X_MIN}
                                      max={SCENE_PAN_X_MAX}
                                      step={5}
                                      value={activePageGroup.panXEnd}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panXEnd: normalizePanX(Number(event.target.value), activePageGroup.panXEnd),
                                        })
                                      }
                                    />
                                    <input
                                      type="number"
                                      min={SCENE_PAN_X_MIN}
                                      max={SCENE_PAN_X_MAX}
                                      step={5}
                                      value={activePageGroup.panXEnd}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panXEnd: normalizePanX(Number(event.target.value), activePageGroup.panXEnd),
                                        })
                                      }
                                    />
                                  </label>
                                  <label>
                                    이동 시간 (ms)
                                    <input
                                      type="range"
                                      min={SCENE_PAN_DURATION_MIN}
                                      max={SCENE_PAN_DURATION_MAX}
                                      step={100}
                                      value={activePageGroup.panDurationMs}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panDurationMs: normalizePanDuration(Number(event.target.value), activePageGroup.panDurationMs),
                                        })
                                      }
                                    />
                                    <input
                                      type="number"
                                      min={SCENE_PAN_DURATION_MIN}
                                      max={SCENE_PAN_DURATION_MAX}
                                      step={100}
                                      value={activePageGroup.panDurationMs}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panDurationMs: normalizePanDuration(Number(event.target.value), activePageGroup.panDurationMs),
                                        })
                                      }
                                    />
                                  </label>
                                  <label>
                                    방향
                                    <select
                                      value={activePageGroup.panDirection}
                                      onChange={(event) =>
                                        handleUpdateActivePageGroup({
                                          panDirection: event.target.value as ScenePanDirectionMode,
                                        })
                                      }
                                    >
                                      <option value="forward">forward</option>
                                      <option value="reverse">reverse</option>
                                      <option value="alternate">alternate</option>
                                      <option value="auto">auto</option>
                                    </select>
                                  </label>
                                </div>
                                <div className="mag-id-insp-media-row">
                                  <button type="button" className="mag-id-cover-btn" onClick={openPrototypeDemo}>
                                    시연화로 확인
                                  </button>
                                  <button type="button" className="mag-id-cover-btn" onClick={handleUngroupActivePageGroup}>
                                    그룹 해제
                                  </button>
                                </div>
                              </div>
                              </div>
                            ) : null}
                          </>
                        )}
                      </section>

                      <section className="mag-id-insp-flow-step">
                        <div className="mag-id-insp-flow-step-top">
                          <span className="mag-id-insp-flow-step-no">2</span>
                          <div>
                            <strong>애니메이션 세팅</strong>
                            <p>스크롤은 장면 단위(1→2→3)로 전환되고, 같은 이미지 그룹은 x 프레임이 순서대로 이동합니다.</p>
                          </div>
                        </div>
                        <details className="mag-id-insp-advanced">
                          <summary>고급: 시연용 3컷 자동 생성</summary>
                          <div className="mag-id-insp-media-row" style={{ marginTop: 4 }}>
                            <button
                              type="button"
                              className="mag-id-cover-btn"
                              onClick={() => void handleCreateSmartDemoScenes()}
                              disabled={sceneSaving || selectedPage.status === "published"}
                            >
                              시연 3컷 생성
                            </button>
                          </div>
                        </details>
                        <div className="mag-id-group-pan-panel">
                          <strong>그룹 팬 설정 (Figma 스타일)</strong>
                          <div className="mag-id-group-pan-source">
                            <span className="mag-id-insp-help">
                              원본 긴 사진에서 시작/종료 지점을 직접 지정하면 x 값으로 자동 변환됩니다.
                            </span>
                            {groupPanSourceMediaUrl ? (
                              <div className="mag-id-group-pan-source-frame">
                                <SafePreviewMedia
                                  src={groupPanSourceMediaUrl}
                                  isVideo={false}
                                  mediaClassName="mag-id-group-pan-source-media"
                                  fallbackClassName="mag-id-group-pan-source-fallback"
                                />
                                <div
                                  className="mag-id-group-pan-source-range"
                                  style={{
                                    left: `${groupPanRangeLeftPercent}%`,
                                    width: `${groupPanRangeWidthPercent}%`,
                                  }}
                                />
                                <div
                                  className="mag-id-group-pan-source-marker is-start"
                                  style={{ left: `${groupPanStartPercent}%` }}
                                >
                                  <span>{groupPanStartPercent}%</span>
                                </div>
                                <div
                                  className="mag-id-group-pan-source-marker is-end"
                                  style={{ left: `${groupPanEndPercent}%` }}
                                >
                                  <span>{groupPanEndPercent}%</span>
                                </div>
                              </div>
                            ) : (
                              <span className="mag-id-insp-help">원본 이미지가 없어 위치 미리보기를 표시할 수 없습니다.</span>
                            )}
                            <div className="mag-id-group-pan-source-inputs">
                              <label>
                                시작 지점 (%)
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={groupPanStartPercent}
                                  onChange={(event) =>
                                    setGroupPanStartDraft(
                                      percentToPanX(parseFiniteNumber(event.target.value, groupPanStartPercent)),
                                    )
                                  }
                                />
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={groupPanStartPercent}
                                  onChange={(event) =>
                                    setGroupPanStartDraft(
                                      percentToPanX(parseFiniteNumber(event.target.value, groupPanStartPercent)),
                                    )
                                  }
                                />
                              </label>
                              <label>
                                종료 지점 (%)
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={groupPanEndPercent}
                                  onChange={(event) =>
                                    setGroupPanEndDraft(
                                      percentToPanX(parseFiniteNumber(event.target.value, groupPanEndPercent)),
                                    )
                                  }
                                />
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  step={1}
                                  value={groupPanEndPercent}
                                  onChange={(event) =>
                                    setGroupPanEndDraft(
                                      percentToPanX(parseFiniteNumber(event.target.value, groupPanEndPercent)),
                                    )
                                  }
                                />
                              </label>
                            </div>
                          </div>
                          <div className="mag-id-group-pan-grid">
                            <label>
                              시작 위치 X
                              <input
                                type="range"
                                min={SCENE_PAN_X_MIN}
                                max={SCENE_PAN_X_MAX}
                                step={5}
                                value={groupPanStartDraft}
                                onChange={(event) =>
                                  setGroupPanStartDraft(
                                    normalizePanX(Number(event.target.value), groupPanStartDraft),
                                  )
                                }
                              />
                              <input
                                type="number"
                                min={SCENE_PAN_X_MIN}
                                max={SCENE_PAN_X_MAX}
                                step={5}
                                value={groupPanStartDraft}
                                onChange={(event) =>
                                  setGroupPanStartDraft(
                                    normalizePanX(Number(event.target.value), groupPanStartDraft),
                                  )
                                }
                              />
                            </label>
                            <label>
                              종료 위치 X
                              <input
                                type="range"
                                min={SCENE_PAN_X_MIN}
                                max={SCENE_PAN_X_MAX}
                                step={5}
                                value={groupPanEndDraft}
                                onChange={(event) =>
                                  setGroupPanEndDraft(
                                    normalizePanX(Number(event.target.value), groupPanEndDraft),
                                  )
                                }
                              />
                              <input
                                type="number"
                                min={SCENE_PAN_X_MIN}
                                max={SCENE_PAN_X_MAX}
                                step={5}
                                value={groupPanEndDraft}
                                onChange={(event) =>
                                  setGroupPanEndDraft(
                                    normalizePanX(Number(event.target.value), groupPanEndDraft),
                                  )
                                }
                              />
                            </label>
                            <label>
                              이동 시간(ms)
                              <input
                                type="range"
                                min={SCENE_PAN_DURATION_MIN}
                                max={SCENE_PAN_DURATION_MAX}
                                step={100}
                                value={groupPanDurationDraft}
                                onChange={(event) =>
                                  setGroupPanDurationDraft(
                                    normalizePanDuration(Number(event.target.value), groupPanDurationDraft),
                                  )
                                }
                              />
                              <input
                                type="number"
                                min={SCENE_PAN_DURATION_MIN}
                                max={SCENE_PAN_DURATION_MAX}
                                step={100}
                                value={groupPanDurationDraft}
                                onChange={(event) =>
                                  setGroupPanDurationDraft(
                                    normalizePanDuration(Number(event.target.value), groupPanDurationDraft),
                                  )
                                }
                              />
                            </label>
                            <label>
                              방향
                              <select
                                value={groupPanDirectionDraft}
                                onChange={(event) =>
                                  setGroupPanDirectionDraft(event.target.value as ScenePanDirectionMode)
                                }
                              >
                                <option value="forward">forward (1→2→3)</option>
                                <option value="reverse">reverse (3→2→1)</option>
                                <option value="alternate">alternate (왕복)</option>
                              </select>
                            </label>
                          </div>
                          <button
                            type="button"
                            className="mag-id-group-pan-apply"
                            onClick={() => void handleApplyGroupPanSettings()}
                            disabled={sceneSaving || !activeSceneGroupRun || activeSceneGroupRun.sceneIndexes.length < 2}
                          >
                            현재 그룹에 설정 적용
                          </button>
                          <span>
                            예: 3컷 파노라마는 `x 0→500`, `forward`, `3200ms`로 두면 1→2→3 자연스러운 이동이 됩니다.
                          </span>
                        </div>
                        {activeSceneGroupRun ? (
                          <span className="mag-id-insp-help">
                            현재 그룹: G{String(activeSceneGroupRun.groupOrder).padStart(2, "0")} · {activeSceneGroupRun.sceneIndexes.length}컷
                          </span>
                        ) : null}
                        {activeSceneGroupRows.length > 0 ? (
                          <div className="mag-id-insp-flow-list">
                            {activeSceneGroupRows.map((row) => (
                              <button
                                key={`group-row-${row.index}`}
                                type="button"
                                className={`mag-id-insp-flow-item${row.index === selectedSceneIdx ? " is-active" : ""}`}
                                onClick={() => setSelectedSceneIdx(row.index)}
                              >
                                <span>{row.label} · {row.groupIndex + 1}/{row.groupCount}</span>
                                <strong>x:{row.fromX.toFixed(0)}→{row.toX.toFixed(0)} · {row.durationMs}ms</strong>
                              </button>
                            ))}
                          </div>
                        ) : null}
                        {activeSceneGroupPreviewItems.length > 0 ? (
                          <div className="mag-id-group-demo">
                            <div className="mag-id-group-demo-head">
                              <strong>그룹 시연 미리보기</strong>
                              <span>같은 이미지를 컷별 프레임 위치로 분할해 보여줍니다.</span>
                            </div>
                            <div className="mag-id-group-demo-track">
                              {activeSceneGroupPreviewItems.map((item, itemIndex) => (
                                <button
                                  key={`group-preview-${item.key}`}
                                  type="button"
                                  className={`mag-id-group-demo-card${item.index === selectedSceneIdx ? " is-active" : ""}`}
                                  onClick={() => setSelectedSceneIdx(item.index)}
                                >
                                  <div className="mag-id-group-demo-frame">
                                    <SafePreviewMedia
                                      src={item.mediaUrl}
                                      isVideo={item.mediaType === "video"}
                                      mediaClassName="mag-id-group-demo-media"
                                      fallbackClassName="mag-id-group-demo-fallback"
                                      mediaStyle={item.previewStyle}
                                    />
                                  </div>
                                  <div className="mag-id-group-demo-meta">
                                    <strong>{item.label}</strong>
                                    <span>x:{item.fromX.toFixed(0)}→{item.toX.toFixed(0)}</span>
                                  </div>
                                  {itemIndex < activeSceneGroupPreviewItems.length - 1 ? (
                                    <div className="mag-id-group-demo-arrow">→</div>
                                  ) : null}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </section>

                      <section className="mag-id-insp-flow-step">
                        <div className="mag-id-insp-flow-step-top">
                          <span className="mag-id-insp-flow-step-no">3</span>
                          <div>
                            <strong>시연 실행</strong>
                            <p>폰 시연 화면에서 스크롤로 장면 전환과 이미지 이동을 최종 확인합니다.</p>
                          </div>
                        </div>
                        <div className="mag-id-insp-media-row">
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={() => activateScrollDemoMode()}
                            disabled={playStepCount <= 1}
                          >
                            스크롤 시연 시작
                          </button>
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={openPrototypeDemo}
                            disabled={playStepCount <= 1}
                          >
                            시연화(폰) 열기
                          </button>
                        </div>
                        <span className="mag-id-insp-help">
                          현재 장면: {playStepCount > 0 ? `${playIdx + 1} / ${playStepCount}` : "—"} · 진행률 {prototypeProgressPercent}%
                        </span>
                      </section>
                    </div>
                  </div>
                  {sceneDraft ? (
                    <div className="mag-id-insp-scene-editor">
                      <div className="mag-id-insp-grid-two">
                        <label>
                          인덱스
                          <input
                            value={sceneDraft.indexLabel}
                            onChange={(event) => setSceneDraft((prev) => prev ? { ...prev, indexLabel: event.target.value } : prev)}
                            placeholder="01"
                          />
                        </label>
                        <label>
                          미디어 유형
                          <select
                            value={sceneDraft.mediaType}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev ? { ...prev, mediaType: event.target.value as SceneEditorDraft["mediaType"] } : prev,
                              )
                            }
                          >
                            <option value="image">이미지</option>
                            <option value="video">영상</option>
                          </select>
                        </label>
                      </div>
                      <label>
                        씬 제목
                        <input
                          value={sceneDraft.title}
                          onChange={(event) => setSceneDraft((prev) => prev ? { ...prev, title: event.target.value } : prev)}
                          placeholder="씬 제목"
                        />
                      </label>
                      <div className="mag-id-insp-grid-two">
                        <label>
                          스크림
                          <select
                            value={sceneDraft.scrim}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev ? { ...prev, scrim: event.target.value as SceneEditorDraft["scrim"] } : prev,
                              )
                            }
                          >
                            <option value="weak">weak</option>
                            <option value="medium">medium</option>
                            <option value="strong">strong</option>
                          </select>
                        </label>
                        <label>
                          텍스트 정렬
                          <select
                            value={sceneDraft.align}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev ? { ...prev, align: event.target.value as SceneEditorDraft["align"] } : prev,
                              )
                            }
                          >
                            <option value="left">left</option>
                            <option value="center">center</option>
                          </select>
                        </label>
                      </div>
                      <label>
                        톤
                        <select
                          value={sceneDraft.tone}
                          onChange={(event) =>
                            setSceneDraft((prev) =>
                              prev ? { ...prev, tone: event.target.value as SceneEditorDraft["tone"] } : prev,
                            )
                          }
                        >
                          <option value="neutral">neutral</option>
                          <option value="film">film</option>
                        </select>
                      </label>
                      <label>
                        전환
                        <select
                          value={sceneDraft.transition}
                          onChange={(event) =>
                            setSceneDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    transition: event.target.value as SceneEditorDraft["transition"],
                                  }
                                : prev,
                            )
                          }
                        >
                          <option value="auto">auto (자동)</option>
                          <option value="smart">smart (동일 이미지)</option>
                          <option value="zoom">zoom</option>
                          <option value="slide">slide</option>
                          <option value="crossfade">crossfade</option>
                        </select>
                        <span className="mag-id-insp-help">
                          `auto`는 같은 이미지(동일 asset/path)면 Smart 전환을 자동 연결하고, 필요하면 `smart`를 직접 선택해 강제할 수 있습니다.
                        </span>
                      </label>
                      <div className="mag-id-insp-grid-two">
                        <label>
                          트리거
                          <select
                            value={sceneDraft.triggerMode}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      triggerMode: event.target.value as SceneEditorDraft["triggerMode"],
                                    }
                                  : prev,
                              )
                            }
                          >
                            <option value="scroll">scroll (스크롤)</option>
                            <option value="touch">touch (터치/스와이프)</option>
                          </select>
                        </label>
                        <label>
                          터치 이동거리(px)
                          <input
                            type="number"
                            min={SCENE_TOUCH_SWIPE_MIN}
                            max={SCENE_TOUCH_SWIPE_MAX}
                            step={5}
                            value={sceneDraft.touchSwipeDistance}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      touchSwipeDistance: normalizeTouchSwipeDistance(
                                        Number(event.target.value),
                                        prev.touchSwipeDistance,
                                      ),
                                    }
                                  : prev,
                              )
                            }
                            disabled={sceneDraft.triggerMode !== "touch"}
                          />
                        </label>
                      </div>
                      <div className="mag-id-insp-grid-two">
                        <label>
                          Smart 연동 기준
                          <select
                            value={sceneDraft.smartLinkMode}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      smartLinkMode: event.target.value as SceneEditorDraft["smartLinkMode"],
                                    }
                                  : prev,
                              )
                            }
                          >
                            <option value="auto">auto (같은 이미지)</option>
                            <option value="manual">manual (그룹 ID)</option>
                          </select>
                        </label>
                        <label>
                          Smart 그룹 ID
                          <input
                            value={sceneDraft.smartGroupId}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      smartGroupId: normalizeSmartGroupId(event.target.value),
                                    }
                                  : prev,
                              )
                            }
                            placeholder="ex) hero-wide-1"
                          />
                        </label>
                      </div>
                      <span className="mag-id-insp-help">
                        manual 모드에서는 같은 그룹 ID끼리 Smart Animate가 연결됩니다.
                      </span>
                      <div className="mag-id-insp-grid-two">
                        <label>
                          팬 X 시작
                          <input
                            type="number"
                            min={SCENE_PAN_X_MIN}
                            max={SCENE_PAN_X_MAX}
                            step={10}
                            value={sceneDraft.panXStart}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      panXStart: normalizePanX(Number(event.target.value), prev.panXStart),
                                    }
                                  : prev,
                              )
                            }
                          />
                        </label>
                        <label>
                          팬 X 종료
                          <input
                            type="number"
                            min={SCENE_PAN_X_MIN}
                            max={SCENE_PAN_X_MAX}
                            step={10}
                            value={sceneDraft.panXEnd}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      panXEnd: normalizePanX(Number(event.target.value), prev.panXEnd),
                                    }
                                  : prev,
                              )
                            }
                          />
                        </label>
                      </div>
                      <div className="mag-id-insp-grid-two">
                        <label>
                          팬 방향
                          <select
                            value={sceneDraft.panDirection}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      panDirection: event.target.value as SceneEditorDraft["panDirection"],
                                    }
                                  : prev,
                              )
                            }
                          >
                            <option value="auto">auto (2개=분할 정방향, 3개+=왕복)</option>
                            <option value="forward">forward (분할 정방향)</option>
                            <option value="reverse">reverse (분할 역방향)</option>
                            <option value="alternate">alternate (씬마다 왕복)</option>
                          </select>
                        </label>
                        <label>
                          팬 시간(ms)
                          <input
                            type="number"
                            min={SCENE_PAN_DURATION_MIN}
                            max={SCENE_PAN_DURATION_MAX}
                            step={100}
                            value={sceneDraft.panDurationMs}
                            onChange={(event) =>
                              setSceneDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      panDurationMs: normalizePanDuration(
                                        Number(event.target.value),
                                        prev.panDurationMs,
                                      ),
                                    }
                                  : prev,
                              )
                            }
                          />
                        </label>
                      </div>
                      <span className="mag-id-insp-help">
                        {(() => {
                          const panScope = resolvePanScopeForScene(
                            selectedPage.scenes,
                            selectedSceneIdx,
                          );
                          const segment = resolveScenePanSegment({
                            options: {
                              panXStart: sceneDraft.panXStart,
                              panXEnd: sceneDraft.panXEnd,
                              panDirection: sceneDraft.panDirection,
                              panDurationMs: sceneDraft.panDurationMs,
                            },
                            sceneIndex: panScope.sceneIndex,
                            sceneCount: panScope.sceneCount,
                            isWideImage: true,
                          });
                          const triggerLabel =
                            sceneDraft.triggerMode === "touch"
                              ? `touch(${sceneDraft.touchSwipeDistance}px)`
                              : "scroll";
                          const smartLabel =
                            sceneDraft.smartLinkMode === "manual"
                              ? `manual:${normalizeSmartGroupId(sceneDraft.smartGroupId) || "(그룹ID 필요)"}`
                              : "auto";
                          return `트리거:${triggerLabel} · 연동:${smartLabel} · x:${segment.fromX.toFixed(0)}→${segment.toX.toFixed(0)} / ${segment.durationMs}ms (${segment.resolvedDirection})`;
                        })()}
                      </span>
                      <span className="mag-id-insp-help">
                        예: 3컷 그룹에 x 0→500을 주면 scroll 시연에서 1컷(좌) → 2컷(중앙) → 3컷(우)로 장면 단위 이동합니다.
                      </span>
                      <div className="mag-id-insp-media-row">
                        <button type="button" className="mag-id-cover-btn" onClick={() => setScenePickerOpen(true)}>
                          씬 미디어 선택
                        </button>
                        <span className="mag-id-insp-media-chip">
                          {sceneDraft.assetId ? `${sceneDraft.mediaType.toUpperCase()} · ${sceneDraft.assetId.slice(0, 8)}` : "미디어 미선택"}
                        </span>
                      </div>
                      <div className="mag-id-insp-caption-edit">
                        {[0, 1, 2, 3].map((lineIdx) => (
                          <input
                            key={lineIdx}
                            value={sceneDraft.captionLines[lineIdx] ?? ""}
                            onChange={(event) => updateSceneCaptionLine(lineIdx, event.target.value)}
                            placeholder={`본문 ${lineIdx + 1}`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        className="mag-id-insp-save-btn"
                        onClick={() => void handleSaveScene()}
                        disabled={sceneSaving}
                      >
                        {sceneSaving ? "저장 중..." : "현재 씬 저장"}
                      </button>
                    </div>
                  ) : (
                    <p className="admin-muted">씬 데이터가 없습니다.</p>
                  )}

                  {/* Text blocks */}
                  {(() => {
                    const heading = firstHeadingText(selectedPage.allBlocks);
                    return heading ? (
                      <div className="mag-id-prop-row"><span>헤딩</span><strong>{heading}</strong></div>
                    ) : null;
                  })()}

                  {/* Navigate to article editor */}
                  <a
                    className="mag-id-insp-edit-btn"
                    href={`#/articles?article=${encodeURIComponent(selectedPage.slug)}`}
                    onClick={(event) => {
                      event.preventDefault();
                      openArticleEditorBySlug(selectedPage.slug);
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M8.5 1.5l2 2M1 11l.5-2L9 1.5a.8.8 0 0 1 1.1 0l.9.9a.8.8 0 0 1 0 1.1L3.5 11z" /></svg>
                    아티클 편집기로 이동
                  </a>
                  <button
                    type="button"
                    className="mag-id-insp-save-btn"
                    onClick={() => handleOpenPublishConfirm()}
                    disabled={saving}
                  >
                    발행 전 점검
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Magazine properties */}
                <div className="mag-id-props-header">
                  {inspectorTargetMode === "cover" ? "속성 · 커버 편집" : "속성 · 아티클 편집"}
                </div>
                {selectedMag ? (
                  <div className="mag-id-props-body" onWheelCapture={handlePropsPanelWheel}>
                    {inspectorTargetMode === "article" && selectedPage && selectedPageIdx !== null ? (
                      <>
                        <div className="mag-id-insp-section">매거진 작업 모드</div>
                        <div className="mag-id-prop-row">
                          <span>선택 페이지</span>
                          <strong>
                            {`${selectedPageIdx + 1}`.padStart(2, "0")} · {selectedPage.title}
                          </strong>
                        </div>
                        <span className="mag-id-insp-help">
                          기본 흐름: 아티클을 매거진에 등록 → 순서 조율 → 애니메이션 설정 → 발행 전 프리뷰 확인
                        </span>
                        <div className="mag-id-insp-media-row">
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={openCoverInspector}
                          >
                            페이지 선택 해제
                          </button>
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={() => setAdvancedArticleInspectorOpen(true)}
                          >
                            고급: 아티클 원본 편집 열기
                          </button>
                        </div>
                      </>
                    ) : null}
                    {inspectorTargetMode === "cover" ? (
                      <span className="mag-id-insp-help">
                        현재 커버 편집 모드입니다. 우측의 표지 설정에서 미디어/재생 모드/제목을 수정한 뒤 저장하세요.
                      </span>
                    ) : null}
                    {inspectorTargetMode === "article" ? (
                      <>
                        <div className="mag-id-insp-section">매거진 애니메이션 설정</div>
                        <span className="mag-id-insp-help">
                          발행된 아티클/그룹 포함, 아티클 또는 그룹을 Shift+클릭으로 누적 선택한 뒤 오른쪽에서 애니메이션을 저장하세요.
                        </span>
                        <div className="mag-id-prop-row">
                          <span>설정 대상</span>
                          <strong>{magazineAnimationTargetLabel}</strong>
                        </div>
                        <div className="mag-id-mag-anim-panel">
                          <strong>아티클 선택</strong>
                          <div className="mag-id-mag-anim-chip-row">
                            {slots.length === 0 ? (
                              <span className="mag-id-insp-help">등록된 아티클이 없습니다.</span>
                            ) : (
                              slots.map((slug, idx) => {
                                const page = pages.get(slug);
                                const isActive = magazineAnimationTargetSlugSet.has(slug);
                                const status = page?.status ?? "draft";
                                return (
                                  <button
                                    key={`mag-anim-page-chip-${slug}`}
                                    type="button"
                                    className={`mag-id-mag-anim-chip${isActive ? " is-active" : ""}`}
                                    onClick={(event) => handlePageMultiSelect(idx, event.shiftKey)}
                                    title={`페이지 ${String(idx + 1).padStart(2, "0")} · ${page?.title ?? slug}`}
                                  >
                                    <span>{String(idx + 1).padStart(2, "0")}</span>
                                    <strong>{page?.title ?? slug}</strong>
                                    <em data-status={status}>{status}</em>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                        {pageGroups.length > 0 ? (
                          <div className="mag-id-mag-anim-panel">
                            <strong>아티클 그룹 선택</strong>
                            <div className="mag-id-mag-anim-chip-row">
                              {pageGroups.map((group, groupIndex) => {
                                const indexes = group.pageKeys
                                  .map((pageKey) => slots.indexOf(pageKey))
                                  .filter((index) => index >= 0)
                                  .sort((a, b) => a - b);
                                const label = indexes.length >= 2
                                  ? `${String((indexes[0] ?? 0) + 1).padStart(2, "0")}→${String((indexes[indexes.length - 1] ?? 0) + 1).padStart(2, "0")}`
                                  : group.label;
                                const isActive = isSameStringArray(group.pageKeys, magazineAnimationTargetSlugs);
                                return (
                                  <button
                                    key={`mag-anim-group-chip-${group.id}`}
                                    type="button"
                                    className={`mag-id-mag-anim-chip is-group${isActive ? " is-active" : ""}`}
                                    onClick={(event) => handleSelectPageGroupChip(group.id, event.shiftKey)}
                                    title={`그룹 ${groupIndex + 1} · ${label}`}
                                  >
                                    <span>G{String(groupIndex + 1).padStart(2, "0")}</span>
                                    <strong>{label}</strong>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                        <div className="mag-id-group-pan-grid">
                          <label>
                            전환
                            <select
                              value={magAnimTransitionDraft}
                              onChange={(event) => setMagAnimTransitionDraft(event.target.value as SceneTransitionMode)}
                            >
                              <option value="auto">auto</option>
                              <option value="smart">smart</option>
                              <option value="zoom">zoom</option>
                              <option value="slide">slide</option>
                              <option value="crossfade">crossfade</option>
                            </select>
                          </label>
                          <label>
                            트리거
                            <select
                              value={magAnimTriggerDraft}
                              onChange={(event) => setMagAnimTriggerDraft(event.target.value as SceneTriggerMode)}
                            >
                              <option value="scroll">scroll</option>
                              <option value="touch">touch</option>
                            </select>
                          </label>
                          <label>
                            시작 X
                            <input
                              type="number"
                              min={SCENE_PAN_X_MIN}
                              max={SCENE_PAN_X_MAX}
                              step={5}
                              value={magAnimPanStartDraft}
                              onChange={(event) =>
                                setMagAnimPanStartDraft(
                                  normalizePanX(parseFiniteNumber(event.target.value, magAnimPanStartDraft), magAnimPanStartDraft),
                                )
                              }
                            />
                          </label>
                          <label>
                            종료 X
                            <input
                              type="number"
                              min={SCENE_PAN_X_MIN}
                              max={SCENE_PAN_X_MAX}
                              step={5}
                              value={magAnimPanEndDraft}
                              onChange={(event) =>
                                setMagAnimPanEndDraft(
                                  normalizePanX(parseFiniteNumber(event.target.value, magAnimPanEndDraft), magAnimPanEndDraft),
                                )
                              }
                            />
                          </label>
                          <label>
                            이동 시간(ms)
                            <input
                              type="number"
                              min={SCENE_PAN_DURATION_MIN}
                              max={SCENE_PAN_DURATION_MAX}
                              step={100}
                              value={magAnimPanDurationDraft}
                              onChange={(event) =>
                                setMagAnimPanDurationDraft(
                                  normalizePanDuration(
                                    parseFiniteNumber(event.target.value, magAnimPanDurationDraft),
                                    magAnimPanDurationDraft,
                                  ),
                                )
                              }
                            />
                          </label>
                          <label>
                            팬 방향
                            <select
                              value={magAnimPanDirectionDraft}
                              onChange={(event) => setMagAnimPanDirectionDraft(event.target.value as ScenePanDirectionMode)}
                            >
                              <option value="forward">forward (1→2→3)</option>
                              <option value="reverse">reverse (3→2→1)</option>
                              <option value="alternate">alternate (왕복)</option>
                              <option value="auto">auto</option>
                            </select>
                          </label>
                        </div>
                        <button
                          type="button"
                          className="mag-id-insp-save-btn"
                          onClick={handleApplyMagazineAnimationToSelection}
                          disabled={magazineAnimationTargetSlugs.length < 2}
                        >
                          선택 대상 애니메이션 저장
                        </button>
                        <span className="mag-id-insp-help">
                          저장 후 시연모드/시연화에서 즉시 확인할 수 있습니다.
                        </span>
                      </>
                    ) : null}
                    <div className="mag-id-prop-row"><span>제목</span><strong>{selectedMag.title}</strong></div>
                    <div className="mag-id-prop-row"><span>슬러그</span><strong>{selectedMag.slug}</strong></div>
                    <div className="mag-id-prop-row"><span>상태</span><strong>{selectedMag.status}</strong></div>
                    <div className="mag-id-prop-row"><span>수정일</span><strong>{toKoreanDateTime(selectedMag.updatedAt)}</strong></div>
                    <div className="mag-id-prop-row"><span>페이지</span><strong>{totalPageCount} / {maxFrames + 1}</strong></div>
                    <button
                      type="button"
                      className="mag-id-insp-save-btn"
                      onClick={() => handleOpenPublishConfirm()}
                      disabled={saving}
                    >
                      발행 전 점검 열기
                    </button>
                    <div ref={coverInspectorSectionRef} className="mag-id-insp-section">표지 설정</div>
                    {inspectorTargetMode === "cover" ? (
                      <div className="mag-id-insp-media-row">
                        <span className="mag-id-insp-help">
                          커버 편집 중입니다. 표지 미디어/재생 모드/제목을 수정 후 저장하세요.
                        </span>
                        <button
                          type="button"
                          className="mag-id-cover-btn"
                          onClick={() => openArticleInspector()}
                          disabled={slots.length === 0}
                        >
                          아티클 편집으로 전환
                        </button>
                      </div>
                    ) : null}
                    <div className="mag-id-insp-thumb">
                      <SafePreviewMedia
                        src={coverPreviewUrl}
                        isVideo={coverMainIsVideo}
                        mediaClassName="mag-id-insp-thumb-media"
                        fallbackClassName="mag-id-insp-thumb-empty"
                        mediaStyle={toCoverMediaStyle(normalizedCoverPlacement)}
                      />
                      <div className="mag-id-insp-thumb-title">COVER</div>
                    </div>
                    <div className="mag-id-cover-actions mag-id-cover-actions-panel">
                      <button
                        type="button"
                        className="mag-id-cover-btn"
                        onClick={coverUsesIntroThenLoop ? openCoverLoopVideoPicker : () => setCoverPickerOpen(true)}
                        disabled={coverLoading}
                      >
                        {coverUsesIntroThenLoop ? "반복 영상 선택" : "표지 선택"}
                      </button>
                      <button type="button" className="mag-id-cover-btn" disabled={coverLoading || !coverAssetId} onClick={handleCoverCleared}>
                        {coverUsesIntroThenLoop ? "반복 영상 제거" : "표지 제거"}
                      </button>
                    </div>
                    <div className="mag-id-insp-scene-editor">
                      <label>
                        표지 재생 모드
                        <select
                          value={normalizedCoverPlacement.playbackMode}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({
                              ...prev,
                              playbackMode:
                                event.target.value === "intro_then_hold"
                                  ? "intro_then_hold"
                                  : event.target.value === "intro_then_loop"
                                    ? "intro_then_loop"
                                  : "loop",
                            }))
                          }
                          disabled={coverLoading}
                        >
                          <option value="loop">기본 반복</option>
                          <option value="intro_then_hold">영상 1회 후 유지 화면</option>
                          <option value="intro_then_loop">인트로 영상 1회 후 표지 루프</option>
                        </select>
                      </label>
                      <label>
                        표지 제목
                        <input
                          value={coverTitleDraft}
                          onChange={(event) => setCoverTitleDraft(event.target.value)}
                          placeholder="표지 제목"
                          disabled={coverLoading}
                        />
                      </label>
                      <label>
                        표지 부제
                        <input
                          value={coverSubtitleDraft}
                          onChange={(event) => setCoverSubtitleDraft(event.target.value)}
                          placeholder="표지 부제"
                          disabled={coverLoading}
                        />
                      </label>
                      {coverUsesPhaseMedia ? (
                        <div className="mag-id-cover-actions">
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={coverUsesIntroThenLoop ? openCoverIntroVideoPicker : openCoverPhaseMediaPicker}
                            disabled={coverLoading}
                          >
                            {coverUsesIntroThenLoop ? "초기 1회 영상 선택" : `${coverPhaseMediaLabel} 선택`}
                          </button>
                          <button
                            type="button"
                            className="mag-id-cover-btn"
                            onClick={handleCoverHoldCleared}
                            disabled={coverLoading || !coverHasHoldMedia}
                          >
                            {coverUsesIntroThenLoop ? "초기 1회 영상 제거" : `${coverPhaseMediaLabel} 제거`}
                          </button>
                        </div>
                      ) : null}
                      <button
                        type="button"
                        className="mag-id-insp-save-btn"
                        onClick={() => void handleSaveCoverOnly()}
                        disabled={saving || coverLoading}
                      >
                        {coverLoading ? "표지 로딩 중..." : saving ? "저장 중..." : "표지 저장"}
                      </button>
                    </div>
                    <div className="mag-id-prop-row"><span>표지 Asset</span><strong>{coverAssetId ?? "없음"}</strong></div>
                    <div className="mag-id-prop-row">
                      <span>표지 모드</span>
                      <strong>
                        {coverUsesIntroThenLoop
                          ? "인트로 1회 + 표지 루프"
                          : coverUsesIntroThenHold
                            ? "영상 1회 + 유지"
                            : "반복"}
                      </strong>
                    </div>
                    <div className="mag-id-prop-row"><span>{coverPhaseMediaLabel}</span><strong>{coverHasHoldMedia ? (normalizedCoverPlacement.holdAssetId ?? "직접 URL") : "없음"}</strong></div>
                    {coverUsesIntroThenLoop ? (
                      <div className="mag-id-prop-row">
                        <span>2단계 영상 상태</span>
                        <strong>{coverIntroVideoReady && coverLoopVideoReady ? "완료" : "인트로/반복 영상 선택 필요"}</strong>
                      </div>
                    ) : null}
                    {!coverLoading && (coverDirty || coverMetaDirty || coverPlacementDirty) ? <p className="mag-id-cover-dirty">표지 변경사항이 저장되지 않았습니다.</p> : null}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : null}
      {coverStudioOpen ? (
        <div
          className="admin-modal-backdrop mag-id-cover-studio-backdrop"
          onClick={() => setCoverStudioOpen(false)}
        >
          <div
            className="admin-modal mag-id-cover-studio-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="커버 편집 작업창"
          >
            <div className="mag-id-cover-studio-head">
              <div>
                <h3>커버 편집 작업창</h3>
                <p className="mag-id-prototype-subtitle">
                  프로토타입 작업창처럼 크게 배치한 편집 화면입니다. 배경/텍스트 박스를 직접 드래그하고 바로 입력해 저장하세요.
                </p>
              </div>
              <div className="mag-id-cover-studio-head-actions">
                <button
                  type="button"
                  className="mag-id-cover-btn"
                  onClick={coverUsesIntroThenLoop ? openCoverLoopVideoPicker : () => setCoverPickerOpen(true)}
                  disabled={coverLoading}
                >
                  {coverUsesIntroThenLoop ? "반복 영상 선택" : "표지 미디어 선택"}
                </button>
                {coverUsesPhaseMedia ? (
                  <button
                    type="button"
                    className="mag-id-cover-btn"
                    onClick={coverUsesIntroThenLoop ? openCoverIntroVideoPicker : openCoverPhaseMediaPicker}
                    disabled={coverLoading}
                  >
                    {coverUsesIntroThenLoop ? "초기 1회 영상 선택" : `${coverPhaseMediaLabel} 선택`}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="mag-id-cover-btn mag-id-cover-btn-primary"
                  onClick={() => void handleSaveCoverOnly()}
                  disabled={saving || coverLoading}
                >
                  {coverLoading ? "표지 로딩 중..." : saving ? "저장 중..." : "표지 저장"}
                </button>
                <button
                  type="button"
                  className="mag-id-cover-btn"
                  onClick={() => setCoverStudioOpen(false)}
                >
                  닫기
                </button>
              </div>
            </div>
            <div className="mag-id-cover-studio-grid">
              <div className="mag-id-cover-studio-preview-panel">
                <div className="mag-id-cover-position-meta">
                  <span>인트로 배치 {Math.round(normalizedCoverPlacement.x)}% · {Math.round(normalizedCoverPlacement.y)}%</span>
                  <span>줌 {normalizedCoverPlacement.zoom.toFixed(2)}x</span>
                </div>
                <div
                  className="mag-id-cover-position-editor mag-id-cover-position-editor-lg"
                  ref={(node) => {
                    coverPositionRef.current = node;
                    coverCopyPositionRef.current = node;
                  }}
                  onPointerDown={handleCoverPlacementPointerDown}
                  onMouseDown={handleCoverPlacementMouseDown}
                  onClick={handleCoverPlacementClick}
                  role="presentation"
                  aria-disabled={coverLoading}
                >
                  <SafePreviewMedia
                    src={coverPreviewUrl}
                    isVideo={coverMainIsVideo}
                    mediaClassName="mag-id-cover-position-media"
                    fallbackClassName="mag-id-cover-thumb-empty"
                    mediaStyle={toCoverMediaStyle(normalizedCoverPlacement)}
                  />
                  <div
                    className="mag-id-cover-position-crosshair"
                    style={{
                      left: `${normalizedCoverPlacement.x}%`,
                      top: `${normalizedCoverPlacement.y}%`,
                    }}
                  />
                  <div
                    className={`mag-id-cover-copy-preview is-${normalizedCoverPlacement.textAlign}${coverLoading ? " is-disabled" : ""}`}
                    style={{
                      left: `${normalizedCoverPlacement.textX}%`,
                      top: `${normalizedCoverPlacement.textY}%`,
                      width: `${normalizedCoverPlacement.textWidth}%`,
                    }}
                    onPointerDown={handleCoverCopyPlacementPointerDown}
                    onMouseDown={handleCoverCopyPlacementMouseDown}
                    role="button"
                    aria-label="표지 텍스트 위치 이동"
                    tabIndex={0}
                  >
                    <h4
                      contentEditable={!coverLoading}
                      suppressContentEditableWarning
                      data-placeholder="표지 제목"
                      onInput={(event) =>
                        setCoverTitleDraft((event.currentTarget.textContent ?? "").replace(/\n+/g, " "))
                      }
                      onBlur={(event) => setCoverTitleDraft(event.currentTarget.textContent ?? "")}
                    >
                      {coverTitleDraft}
                    </h4>
                    <p
                      contentEditable={!coverLoading}
                      suppressContentEditableWarning
                      data-placeholder="표지 설명"
                      onInput={(event) => setCoverSubtitleDraft(event.currentTarget.textContent ?? "")}
                      onBlur={(event) => setCoverSubtitleDraft(event.currentTarget.textContent ?? "")}
                    >
                      {coverSubtitleDraft}
                    </p>
                  </div>
                </div>
                <div className="mag-id-cover-slider-grid">
                  <label>
                    X
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={normalizedCoverPlacement.x}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({ ...prev, x: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    Y
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={normalizedCoverPlacement.y}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({ ...prev, y: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    Zoom
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.01}
                      value={normalizedCoverPlacement.zoom}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({ ...prev, zoom: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    텍스트 X
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, 100 - normalizedCoverPlacement.textWidth)}
                      step={1}
                      value={normalizedCoverPlacement.textX}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({ ...prev, textX: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    텍스트 Y
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={normalizedCoverPlacement.textY}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({ ...prev, textY: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    텍스트 폭
                    <input
                      type="range"
                      min={30}
                      max={100}
                      step={1}
                      value={normalizedCoverPlacement.textWidth}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({ ...prev, textWidth: Number(event.target.value) }))
                      }
                    />
                  </label>
                  <label>
                    텍스트 정렬
                    <select
                      value={normalizedCoverPlacement.textAlign}
                      disabled={coverLoading}
                      onChange={(event) =>
                        setCoverPlacementDraft((prev) => ({
                          ...prev,
                          textAlign:
                            event.target.value === "center"
                              ? "center"
                              : event.target.value === "right"
                                ? "right"
                                : "left",
                        }))
                      }
                    >
                      <option value="left">왼쪽</option>
                      <option value="center">가운데</option>
                      <option value="right">오른쪽</option>
                    </select>
                  </label>
                </div>
                {coverUsesPhaseMedia ? (
                  <div className="mag-id-cover-studio-hold">
                    <div className="mag-id-cover-position-meta">
                      <span>{coverPhaseMediaLabel} 배치 {Math.round(normalizedCoverPlacement.holdX)}% · {Math.round(normalizedCoverPlacement.holdY)}%</span>
                      <span>줌 {normalizedCoverPlacement.holdZoom.toFixed(2)}x</span>
                    </div>
                    {coverHasHoldMedia ? (
                      <div
                        className="mag-id-cover-position-editor mag-id-cover-position-editor-lg is-hold"
                        ref={coverHoldPositionRef}
                        onPointerDown={handleCoverHoldPlacementPointerDown}
                        onMouseDown={handleCoverHoldPlacementMouseDown}
                        onClick={handleCoverHoldPlacementClick}
                        role="presentation"
                        aria-disabled={coverLoading}
                      >
                        <SafePreviewMedia
                          src={coverHoldPreviewUrl}
                          isVideo={coverHoldIsVideo}
                          mediaClassName="mag-id-cover-position-media"
                          fallbackClassName="mag-id-cover-thumb-empty"
                          mediaStyle={toCoverMediaStyle({
                            x: normalizedCoverPlacement.holdX,
                            y: normalizedCoverPlacement.holdY,
                            zoom: normalizedCoverPlacement.holdZoom,
                          })}
                        />
                        <div
                          className="mag-id-cover-position-crosshair"
                          style={{
                            left: `${normalizedCoverPlacement.holdX}%`,
                            top: `${normalizedCoverPlacement.holdY}%`,
                          }}
                        />
                      </div>
                    ) : (
                      <p className="mag-id-cover-dirty">
                        {coverPhaseMediaLabel} 미디어를 먼저 선택하면 위치를 조정할 수 있습니다.
                      </p>
                    )}
                    <div className="mag-id-cover-slider-grid">
                      <label>
                        {coverUsesIntroThenLoop ? "인트로 X" : "유지 X"}
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={normalizedCoverPlacement.holdX}
                          disabled={coverLoading}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({ ...prev, holdX: Number(event.target.value) }))
                          }
                        />
                      </label>
                      <label>
                        {coverUsesIntroThenLoop ? "인트로 Y" : "유지 Y"}
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={normalizedCoverPlacement.holdY}
                          disabled={coverLoading}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({ ...prev, holdY: Number(event.target.value) }))
                          }
                        />
                      </label>
                      <label>
                        {coverUsesIntroThenLoop ? "인트로 Zoom" : "유지 Zoom"}
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.01}
                          value={normalizedCoverPlacement.holdZoom}
                          disabled={coverLoading}
                          onChange={(event) =>
                            setCoverPlacementDraft((prev) => ({ ...prev, holdZoom: Number(event.target.value) }))
                          }
                        />
                      </label>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="mag-id-cover-studio-form">
                <label>
                  표지 재생 모드
                  <select
                    value={normalizedCoverPlacement.playbackMode}
                    onChange={(event) =>
                      setCoverPlacementDraft((prev) => ({
                        ...prev,
                        playbackMode:
                          event.target.value === "intro_then_hold"
                            ? "intro_then_hold"
                            : event.target.value === "intro_then_loop"
                              ? "intro_then_loop"
                            : "loop",
                      }))
                    }
                    disabled={coverLoading}
                  >
                    <option value="loop">기본 반복</option>
                    <option value="intro_then_hold">영상 1회 후 유지 화면</option>
                    <option value="intro_then_loop">인트로 영상 1회 후 표지 루프</option>
                  </select>
                </label>
                {coverUsesIntroThenLoop ? (
                  <div className="mag-id-cover-studio-two-video">
                    <strong>2단계 영상 설정</strong>
                    <span>1단계(처음 1회): 인트로 영상 · 2단계(이후 반복): 표지 영상</span>
                    <div className="mag-id-cover-actions">
                      <button
                        type="button"
                        className="mag-id-cover-btn"
                        onClick={openCoverIntroVideoPicker}
                        disabled={coverLoading}
                      >
                        1단계 영상 선택
                      </button>
                      <button
                        type="button"
                        className="mag-id-cover-btn"
                        onClick={openCoverLoopVideoPicker}
                        disabled={coverLoading}
                      >
                        2단계 반복 영상 선택
                      </button>
                    </div>
                    <span>
                      상태: {coverIntroVideoReady ? "인트로 영상 준비됨" : "인트로 영상 미선택"} / {coverLoopVideoReady ? "반복 영상 준비됨" : "반복 영상 미선택"}
                    </span>
                    <div className="mag-id-cover-two-video-preview">
                      {coverTwoVideoReady && coverStudioPlaybackUrl ? (
                        <video
                          key={`cover-two-video-preview:${coverStudioPlaybackUrl}:${coverStudioPlaybackIsIntro ? "intro" : "loop"}`}
                          src={coverStudioPlaybackUrl}
                          className="mag-id-cover-two-video-preview-media"
                          muted
                          playsInline
                          autoPlay
                          loop={!coverStudioPlaybackIsIntro}
                          onEnded={
                            coverStudioPlaybackIsIntro
                              ? () => {
                                  setCoverStudioIntroEnded(true);
                                }
                              : undefined
                          }
                        />
                      ) : (
                        <div className="mag-id-cover-two-video-preview-empty">
                          인트로/반복 영상을 모두 선택하면 여기서 1회→루프 전환이 재생됩니다.
                        </div>
                      )}
                      <div className="mag-id-cover-two-video-preview-meta">
                        <strong>{coverStudioPlaybackIsIntro ? "현재: 1단계 인트로(1회)" : "현재: 2단계 반복 루프"}</strong>
                        <button
                          type="button"
                          className="mag-id-cover-btn"
                          onClick={() => setCoverStudioIntroEnded(false)}
                          disabled={!coverTwoVideoReady}
                        >
                          1단계부터 다시 보기
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
                {!coverUsesIntroThenLoop ? (
                  <div className="mag-id-cover-actions">
                    <button
                      type="button"
                      className="mag-id-cover-btn"
                      onClick={() =>
                        setCoverPlacementDraft((prev) => ({ ...prev, playbackMode: "intro_then_loop" }))
                      }
                      disabled={coverLoading}
                    >
                      2단계 영상 모드로 전환
                    </button>
                  </div>
                ) : null}
                <label>
                  표지 제목
                  <input
                    value={coverTitleDraft}
                    onChange={(event) => setCoverTitleDraft(event.target.value)}
                    placeholder="표지 제목"
                    disabled={coverLoading}
                  />
                </label>
                <label>
                  표지 설명
                  <textarea
                    value={coverSubtitleDraft}
                    onChange={(event) => setCoverSubtitleDraft(event.target.value)}
                    rows={4}
                    placeholder="표지 설명"
                    disabled={coverLoading}
                  />
                </label>
                <div className="mag-id-cover-studio-status">
                  <span>모드: {coverUsesIntroThenLoop ? "인트로 1회 + 표지 루프" : coverUsesIntroThenHold ? "영상 1회 + 유지" : "반복"}</span>
                  <span>표지 Asset: {coverAssetId ?? "없음"}</span>
                  <span>{coverPhaseMediaLabel}: {coverHasHoldMedia ? (normalizedCoverPlacement.holdAssetId ?? "직접 URL") : "없음"}</span>
                  <span>텍스트 박스: x {Math.round(normalizedCoverPlacement.textX)} · y {Math.round(normalizedCoverPlacement.textY)} · 폭 {Math.round(normalizedCoverPlacement.textWidth)}% · {normalizedCoverPlacement.textAlign}</span>
                </div>
                <button
                  type="button"
                  className="mag-id-insp-save-btn"
                  onClick={() => void handleSaveCoverOnly()}
                  disabled={saving || coverLoading}
                >
                  {coverLoading ? "표지 로딩 중..." : saving ? "저장 중..." : "표지 저장"}
                </button>
                {!coverLoading && (coverDirty || coverMetaDirty || coverPlacementDirty) ? (
                  <p className="mag-id-cover-dirty">저장되지 않은 표지 변경사항이 있습니다.</p>
                ) : (
                  <p className="mag-id-insp-help">저장 후 작업 프리뷰에서 바로 확인할 수 있습니다.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {prototypeDemoOpen ? (
        <div className="admin-modal-backdrop mag-id-prototype-backdrop" onClick={() => closePrototypeDemo()}>
          <div
            className="admin-modal mag-id-prototype-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="시연화 프로토타입"
          >
            <div className="mag-id-prototype-head">
              <div>
                <h3>프로토타입 재생 모드</h3>
                <p className="mag-id-prototype-subtitle">
                  {playUseMagazineFullRange
                    ? "피그마 재생처럼 휴대폰 화면에서 스크롤로 컷 전환을 리허설합니다."
                    : "피그마 프로토타입처럼, 재생 화면에서 스크롤/터치로 장면 전환을 검증합니다."}
                </p>
              </div>
              <div className="mag-id-prototype-head-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn-sm admin-btn-primary"
                  onClick={handleApplyPrototypeGroupToMagazine}
                  disabled={prototypeGroupPublishLoading || prototypePublishTargetSlugs.length < 2}
                >
                  {prototypeGroupPublishLoading
                    ? "매거진 반영 중..."
                    : `그룹을 매거진에 반영${prototypePublishTargetLabel ? ` (${prototypePublishTargetLabel})` : ""}`}
                </button>
                <button
                  type="button"
                  className="mag-id-cover-btn"
                  onClick={() => closePrototypeDemo()}
                >
                  닫기
                </button>
              </div>
            </div>
            {!playUseMagazineFullRange ? (
              <>
                <div className="mag-id-prototype-guide">
                  <span><strong>STEP 1</strong>같은 이미지 그룹화</span>
                  <span><strong>STEP 2</strong>팬/Smart 옵션 조정</span>
                  <span><strong>STEP 3</strong>휴대폰 프레임에서 실제 전환 확인</span>
                </div>
                <div className="mag-id-prototype-source">
              <div className="mag-id-prototype-source-head">
                <strong>원본 사진 연동 미리보기</strong>
                <span>
                  {prototypeCameraStops === 3
                    ? `좌 ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} / 중앙 ${Math.round(percentToPanX(normalizedPrototypeCenterPercent))} / 우 ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`
                    : `좌 ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} / 우 ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`}
                </span>
              </div>
              {prototypeSourceMediaUrl ? (
                <div
                  ref={prototypeSourceFrameRef}
                  className="mag-id-prototype-source-frame"
                  onPointerDown={handlePrototypeSourcePointerDown}
                  onPointerMove={handlePrototypeSourcePointerMove}
                  onPointerUp={handlePrototypeSourcePointerEnd}
                  onPointerCancel={handlePrototypeSourcePointerEnd}
                  role="button"
                  aria-label="원본 이미지에서 카메라 포인트 위치 선택"
                  tabIndex={0}
                >
                  <SafePreviewMedia
                    src={prototypeSourceMediaUrl}
                    isVideo={false}
                    mediaClassName="mag-id-prototype-source-media"
                    fallbackClassName="mag-id-prototype-source-fallback"
                    mediaStyle={{ objectFit: "contain", objectPosition: "50% 50%", transform: "none" }}
                  />
                  <div
                    className="mag-id-prototype-source-range"
                    style={prototypeRangeStyle}
                  />
                  {prototypeSourcePoints.map((point, pointIndex) => {
                    const isCurrentView =
                      point.key === "start"
                        ? prototypeDisplayStepIdx === 0
                        : point.key === "center"
                          ? prototypeDisplayStepIdx === 1
                          : prototypeDisplayStepIdx === prototypeDisplayStepCount - 1;
                    return (
                      <button
                        key={`source-view-${point.key}-${pointIndex}`}
                        type="button"
                        className={`mag-id-prototype-source-viewfinder is-${point.key}${isCurrentView ? " is-active" : ""}${prototypeActivePoint === point.key ? " is-target" : ""}`}
                        style={{
                          left: `${prototypePercentToFramePercent(point.percent)}%`,
                          top: `${prototypeSourceLayout.mediaTopPercent}%`,
                          height: `${prototypeSourceLayout.mediaHeightPercent}%`,
                          width: `${prototypeSourceLayout.viewfinderWidthPercent}%`,
                        }}
                        onClick={() => handlePrototypePointSelect(point.key, { syncView: true })}
                        onPointerDown={(event) => handlePrototypeViewfinderPointerDown(event, point.key)}
                        onPointerMove={handlePrototypeViewfinderPointerMove}
                        onPointerUp={handlePrototypeViewfinderPointerEnd}
                        onPointerCancel={handlePrototypeViewfinderPointerEnd}
                        aria-label={`${point.label} 위치로 전환`}
                      >
                        <span>{point.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="mag-id-insp-help">원본 이미지가 없어 위치 오버레이를 표시할 수 없습니다.</span>
              )}
              <div className="mag-id-prototype-source-point-tabs">
                {prototypeSourcePoints.map((point, pointIndex) => {
                  return (
                    <button
                      key={`source-point-tab-${point.key}-${pointIndex}`}
                      type="button"
                      className={`mag-id-prototype-source-point-tab${prototypeActivePoint === point.key ? " is-active" : ""}`}
                      onClick={() => handlePrototypePointSelect(point.key, { syncView: true })}
                    >
                      {point.label} 선택 · x {Math.round(percentToPanX(point.percent))}
                    </button>
                  );
                })}
                <span className="mag-id-insp-help">아래 포인트 선택 후 이미지에서 클릭/드래그하면 위치가 바뀝니다.</span>
              </div>
                </div>
              </>
            ) : null}
            <div className="mag-id-prototype-progress">
              <div className="mag-id-prototype-progress-bar">
                <span style={{ width: `${prototypeProgressPercent}%` }} />
              </div>
              <strong>{prototypeProgressPercent}%</strong>
            </div>
            <div className="mag-id-prototype-strip">
              {prototypeStripItems.map((entry) => {
                return (
                  <button
                    key={entry.key}
                    type="button"
                    className={`mag-id-prototype-strip-item${entry.displayIndex === prototypeDisplayStepIdx ? " is-active" : ""}`}
                    onClick={() => handlePrototypeStepJump(entry.displayIndex, { force: true, snap: true })}
                    title={entry.title}
                  >
                    <span>{entry.chipLabel}</span>
                    <strong>{entry.title}</strong>
                    <div className="mag-id-prototype-strip-meta">
                      <span className={`mag-id-prototype-strip-badge is-${entry.publishStateKey}`}>
                        {entry.publishStateLabel}
                      </span>
                      <span className="mag-id-prototype-strip-badge is-group">
                        그룹 {entry.groupLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            {playInteractionMode === "scroll" ? (
              <div
                className="mag-id-prototype-scroll-shell"
                onWheelCapture={handlePrototypeWorkPreviewWheelCapture}
                onWheel={handlePrototypeWheel}
                role="region"
                aria-label="프로토타입 스크롤 전환 영역"
              >
                <div className="mag-id-prototype-stage">
                  {activePlayState ? (
                    <AnimatedMagazinePlayStep
                      key={`prototype:${activePlayState.activeKey}:${activePlayState.previousKey ?? "none"}:${playIdx}:${prototypeDisplayStepIdx}:${prototypePrevDisplayStepIdx}:${activePlayState.transitionMode}:${playStepMs}:${playPanSpeed}`}
                      currentPage={activePlayState.currentPage}
                      previousPage={activePlayState.previousPage}
                      currentSceneOverride={activePlayState.currentScene}
                      previousSceneOverride={activePlayState.previousScene}
                      stepIndex={playIdx}
                      panSceneIndex={activePlayState.panScope.sceneIndex}
                      panSceneCount={activePlayState.panScope.sceneCount}
                      previousPanSceneIndex={activePlayState.previousPanScope.sceneIndex}
                      previousPanSceneCount={activePlayState.previousPanScope.sceneCount}
                      prototypeTripodIndex={prototypeTripodIndex}
                      prototypeTripodPrevIndex={prototypeTripodPrevIndex}
                      prototypeTripodCount={prototypeTripodCount}
                      prototypeTripodStartPercent={normalizedPrototypeStartPercent}
                      prototypeTripodCenterPercent={normalizedPrototypeCenterPercent}
                      prototypeTripodEndPercent={normalizedPrototypeEndPercent}
                      prototypeTripodUseCurrentFrame={prototypeTripodUseCurrentFrame}
                      transitionMode={activePlayState.transitionMode}
                      device={DEVICES[0]}
                      scale={0.8}
                      fallbackMediaUrl={prototypeSourceMediaUrl ?? playFallbackMediaUrl}
                      panSpeed={playPanSpeed}
                      stepDurationMs={playStepMs}
                      imageAspectRatioByUrl={playImageAspectRatioByUrl}
                      animatePan
                      preferVerticalPan={playInteractionMode === "scroll"}
                      interactionMode={playInteractionMode}
                      panProgressOverride={null}
                      prototypeCinematicMode
                    />
                  ) : (
                    <div className="mag-id-play-empty">페이지 없음</div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className="mag-id-prototype-stage"
                onPointerDown={handlePlayViewPointerDown}
                onPointerMove={handlePlayViewPointerMove}
                onPointerUp={(event) => finalizePlayViewPointer(event, false)}
                onPointerCancel={(event) => finalizePlayViewPointer(event, true)}
                style={{
                  touchAction: "pan-y",
                }}
              >
                {activePlayState ? (
                  <AnimatedMagazinePlayStep
                    key={`prototype:${activePlayState.activeKey}:${activePlayState.previousKey ?? "none"}:${playIdx}:${prototypeDisplayStepIdx}:${prototypePrevDisplayStepIdx}:${activePlayState.transitionMode}:${playStepMs}:${playPanSpeed}`}
                    currentPage={activePlayState.currentPage}
                    previousPage={activePlayState.previousPage}
                    currentSceneOverride={activePlayState.currentScene}
                    previousSceneOverride={activePlayState.previousScene}
                    stepIndex={playIdx}
                    panSceneIndex={activePlayState.panScope.sceneIndex}
                    panSceneCount={activePlayState.panScope.sceneCount}
                    previousPanSceneIndex={activePlayState.previousPanScope.sceneIndex}
                    previousPanSceneCount={activePlayState.previousPanScope.sceneCount}
                    prototypeTripodIndex={prototypeTripodIndex}
                    prototypeTripodPrevIndex={prototypeTripodPrevIndex}
                    prototypeTripodCount={prototypeTripodCount}
                    prototypeTripodStartPercent={normalizedPrototypeStartPercent}
                    prototypeTripodCenterPercent={normalizedPrototypeCenterPercent}
                    prototypeTripodEndPercent={normalizedPrototypeEndPercent}
                    prototypeTripodUseCurrentFrame={prototypeTripodUseCurrentFrame}
                    transitionMode={activePlayState.transitionMode}
                    device={DEVICES[0]}
                    scale={0.8}
                    fallbackMediaUrl={prototypeSourceMediaUrl ?? playFallbackMediaUrl}
                    panSpeed={playPanSpeed}
                    stepDurationMs={playStepMs}
                    imageAspectRatioByUrl={playImageAspectRatioByUrl}
                    animatePan
                    preferVerticalPan={playInteractionMode === "scroll"}
                    interactionMode={playInteractionMode}
                    panProgressOverride={null}
                    prototypeCinematicMode
                  />
                ) : (
                  <div className="mag-id-play-empty">페이지 없음</div>
                )}
              </div>
            )}
            <div className="mag-id-prototype-actions">
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                onClick={() => handlePrototypeStepJump(prototypeDisplayStepIdx - 1, { force: true, snap: true })}
                disabled={playStepCount <= 1 || prototypeDisplayStepIdx <= 0}
              >
                이전
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-sm"
                onClick={() => handlePrototypeStepJump(prototypeDisplayStepIdx + 1, { force: true, snap: true })}
                disabled={playStepCount <= 1 || prototypeDisplayStepIdx >= prototypeDisplayStepCount - 1}
              >
                다음
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-sm admin-btn-primary"
                onClick={handleApplyPrototypeGroupToMagazine}
                disabled={prototypeGroupPublishLoading || prototypePublishTargetSlugs.length < 2}
              >
                {prototypeGroupPublishLoading ? "매거진 반영 중..." : "매거진 반영"}
              </button>
              <span className="mag-id-prototype-actions-hint">
                {playUseMagazineFullRange
                  ? "휴대폰 위에서 스크롤하면 표지→아티클 순서대로 전환됩니다. ESC로 닫기."
                  : `스크롤↓/↑ 전환 · 범위 ${playScrollRangeLabel} · 1회 ${normalizedPlayScrollStepJump}컷 ·${prototypePublishTargetSlugs.length >= 2
                    ? ` 매거진 반영 대상 ${prototypePublishTargetLabel || `${prototypePublishTargetSlugs.length}개`}`
                    : " 매거진 반영 대상 없음"} · 상단 장면칩 클릭 이동 · ESC 닫기`}
              </span>
            </div>
            {!playUseMagazineFullRange ? (
              <div className="mag-id-prototype-controls">
              <label>
                입력 방식
                <select
                  value={playInteractionMode}
                  onChange={(event) => {
                    const nextMode = event.target.value as PlayInteractionMode;
                    setPlayInteractionMode(nextMode);
                    setPlayStepProgress(0);
                    if (nextMode === "scroll") {
                      resetScrollStepInput();
                    }
                  }}
                >
                  <option value="scroll">scroll (스크롤)</option>
                  <option value="touch">touch (스와이프)</option>
                </select>
              </label>
              <label>
                현재 동작
                <span>
                  {playInteractionMode === "scroll"
                    ? "스크롤/휠 1회마다 설정한 컷 수만큼 이동합니다. (중간 1.2 단계 없음)"
                    : "스와이프/탭으로 장면이 전환되고 가로 팬(x) 이동이 재생됩니다."}
                </span>
              </label>
              <label>
                그룹 상태
                <span>
                  {hasGroupedRun
                    ? activePageGroup
                      ? `매거진 그룹 ${activePageGroup.pageKeys.length}페이지`
                      : `씬 그룹 ${activeSceneGroupRun?.sceneIndexes.length ?? 0}컷`
                    : "아직 그룹 연결 없음"}
                </span>
              </label>
              <label>
                카메라 포인트
                <select
                  value={prototypeCameraStops}
                  onChange={(event) => {
                    const nextStops = event.target.value === "2" ? 2 : 3;
                    handlePrototypeStopsChange(nextStops);
                  }}
                >
                  <option value={2}>2포인트 (좌 → 우)</option>
                  <option value={3}>3포인트 (좌 → 중앙 → 우)</option>
                </select>
              </label>
              <label>
                카메라 이동 범위(%)
                <div className="mag-id-prototype-inline-inputs">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={normalizedPrototypeStartPercent}
                    onChange={(event) =>
                      setPrototypePointPercent(
                        "start",
                        clamp(parseFiniteNumber(event.target.value, normalizedPrototypeStartPercent), 0, 100),
                      )
                    }
                  />
                  <span>→</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={normalizedPrototypeEndPercent}
                    onChange={(event) =>
                      setPrototypePointPercent(
                        "end",
                        clamp(parseFiniteNumber(event.target.value, normalizedPrototypeEndPercent), 0, 100),
                      )
                    }
                  />
                </div>
                {prototypeCameraStops === 3 ? (
                  <div className="mag-id-prototype-inline-inputs" style={{ marginTop: 6 }}>
                    <span>중앙</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={normalizedPrototypeCenterPercent}
                      onChange={(event) =>
                        setPrototypePointPercent(
                          "center",
                          clamp(parseFiniteNumber(event.target.value, normalizedPrototypeCenterPercent), 0, 100),
                        )
                      }
                    />
                  </div>
                ) : null}
                <div className="mag-id-prototype-inline-inputs" style={{ marginTop: 6 }}>
                  <input
                    type="number"
                    min={SCENE_PAN_X_MIN}
                    max={SCENE_PAN_X_MAX}
                    step={1}
                    value={Math.round(percentToPanX(normalizedPrototypeStartPercent))}
                    onChange={(event) =>
                      setPrototypePointPanX(
                        "start",
                        clamp(
                          parseFiniteNumber(
                            event.target.value,
                            percentToPanX(normalizedPrototypeStartPercent),
                          ),
                          SCENE_PAN_X_MIN,
                          SCENE_PAN_X_MAX,
                        ),
                      )
                    }
                  />
                  {prototypeCameraStops === 3 ? (
                    <>
                      <span>중앙</span>
                      <input
                        type="number"
                        min={SCENE_PAN_X_MIN}
                        max={SCENE_PAN_X_MAX}
                        step={1}
                        value={Math.round(percentToPanX(normalizedPrototypeCenterPercent))}
                        onChange={(event) =>
                          setPrototypePointPanX(
                            "center",
                            clamp(
                              parseFiniteNumber(
                                event.target.value,
                                percentToPanX(normalizedPrototypeCenterPercent),
                              ),
                              SCENE_PAN_X_MIN,
                              SCENE_PAN_X_MAX,
                            ),
                          )
                        }
                      />
                    </>
                  ) : null}
                  <span>→</span>
                  <input
                    type="number"
                    min={SCENE_PAN_X_MIN}
                    max={SCENE_PAN_X_MAX}
                    step={1}
                    value={Math.round(percentToPanX(normalizedPrototypeEndPercent))}
                    onChange={(event) =>
                      setPrototypePointPanX(
                        "end",
                        clamp(
                          parseFiniteNumber(
                            event.target.value,
                            percentToPanX(normalizedPrototypeEndPercent),
                          ),
                          SCENE_PAN_X_MIN,
                          SCENE_PAN_X_MAX,
                        ),
                      )
                    }
                  />
                </div>
                <span>
                  {prototypeCameraStops === 3
                    ? `좌 x ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} / 중앙 x ${Math.round(percentToPanX(normalizedPrototypeCenterPercent))} / 우 x ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`
                    : `x ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} → ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`}
                </span>
              </label>
              <label>
                스크롤 진행
                <span>
                  {playInteractionMode === "scroll"
                    ? prototypeScrollProgressLabel
                    : "touch 모드에서는 스와이프 기준으로 전환됩니다."}
                </span>
              </label>
              <label>
                스크롤 범위(시작→종료)
                <div className="mag-id-prototype-inline-inputs">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, playStepCount)}
                    step={1}
                    value={playScrollRange.startStep}
                    onChange={(event) =>
                      setPlayScrollStartStep(parseFiniteNumber(event.target.value, playScrollRange.startStep))
                    }
                  />
                  <span>→</span>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, playStepCount)}
                    step={1}
                    value={playScrollRange.endStep}
                    onChange={(event) =>
                      setPlayScrollEndStep(parseFiniteNumber(event.target.value, playScrollRange.endStep))
                    }
                  />
                </div>
              </label>
              <label>
                스크롤 1회 이동 컷
                <input
                  type="number"
                  min={PLAY_SCROLL_STEP_JUMP_MIN}
                  max={PLAY_SCROLL_STEP_JUMP_MAX}
                  step={1}
                  value={normalizedPlayScrollStepJump}
                  onChange={(event) =>
                    setPlayScrollStepJump(
                      normalizeScrollStepJump(
                        parseFiniteNumber(event.target.value, normalizedPlayScrollStepJump),
                        normalizedPlayScrollStepJump,
                      ),
                    )
                  }
                />
              </label>
              <label>
                전환 시간(ms)
                <input
                  type="number"
                  min={PLAY_STEP_MS_MIN}
                  max={PLAY_STEP_MS_MAX}
                  step={PLAY_STEP_MS_STEP}
                  value={playStepMs}
                  onChange={(event) =>
                    setPlayStepMs(
                      clamp(
                        parseFiniteNumber(event.target.value, playStepMs),
                        PLAY_STEP_MS_MIN,
                        PLAY_STEP_MS_MAX,
                      ),
                    )
                  }
                />
              </label>
              </div>
            ) : null}
            <div className="mag-id-prototype-meta">
              <span>
                현재: {playStepCount > 0 ? `${prototypeDisplayStepIdx + 1} / ${prototypeDisplayStepCount}` : "—"}
              </span>
              {activePlayState ? (
                <>
                  <span>
                    발행: {toPrototypePublishState(activePlayState.currentPage.status).label}
                  </span>
                  <span>트리거: {activePlayState.triggerMode}</span>
                  <span>전환: {transitionModeLabel(activePlayState.transitionMode)}</span>
                  <span>
                    그룹: {activePlayState.smartLinkMode === "manual"
                      ? activePlayState.smartGroupId || "(manual, 그룹ID 없음)"
                      : activePlayState.smartGroupId || "auto"}
                  </span>
                  <span className={activePlayState.smartLinked ? "is-linked" : undefined}>
                    연동: {smartReasonLabel(activePlayState.smartReason)}
                  </span>
                  <span>
                    {prototypeCameraStops === 3
                      ? `카메라 x: 좌 ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} / 중앙 ${Math.round(percentToPanX(normalizedPrototypeCenterPercent))} / 우 ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`
                      : `카메라 x: ${Math.round(percentToPanX(normalizedPrototypeStartPercent))} → ${Math.round(percentToPanX(normalizedPrototypeEndPercent))}`}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      {publishConfirmOpen ? (
        <div
          className="admin-modal-backdrop"
          onClick={() => {
            setPublishConfirmOpen(false);
            setPublishConfirmMode("publish");
          }}
        >
          <div
            className={`admin-modal mag-id-publish-modal${publishConfirmMode === "work-preview" ? " is-work-preview" : ""}`}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={publishConfirmMode === "work-preview" ? "작업 프리뷰" : "발행 전 점검"}
          >
            <h3>{publishConfirmMode === "work-preview" ? "작업 프리뷰 (발행 전 마지막 단계)" : "발행 전 점검"}</h3>
            <p className="mag-id-publish-subtitle">
              {publishConfirmMode === "work-preview"
                ? "표지부터 휴대폰 화면으로 스크롤/터치 리허설을 완료한 뒤 발행을 진행하세요."
                : "발행 전에 체크리스트를 확인하고 진행하세요."}
            </p>
            <ul className="mag-id-publish-checks">
              {publishChecks.map((check) => (
                <li
                  key={check.key}
                  className={`mag-id-publish-check${check.ok ? " is-ok" : " is-fail"}`}
                >
                  <span>{check.ok ? "✓" : "!"}</span>
                  <div>
                    <strong>{check.label}</strong>
                    <p>{check.help}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mag-id-publish-preview">
              {publishConfirmMode !== "work-preview" ? (
                <>
                  <div className="mag-id-publish-preview-item">
                    <span>표지 프리뷰</span>
                    <MobileDevicePreview
                      page={coverPage}
                      device={DEVICES[0]}
                      scale={0.44}
                      fallbackMediaUrl={coverFallbackMediaUrl}
                    />
                  </div>
                  <div className="mag-id-publish-preview-item">
                    <span>첫 페이지 프리뷰</span>
                    <MobileDevicePreview
                      page={slots.length > 0 ? pages.get(slots[0]) ?? null : null}
                      device={DEVICES[0]}
                      scale={0.44}
                      fallbackMediaUrl={coverFallbackMediaUrl}
                    />
                  </div>
                </>
              ) : null}
              <div className={`mag-id-publish-preview-item is-flow-preview${publishConfirmMode === "work-preview" ? " is-work-preview" : ""}`}>
                <span>
                  {publishConfirmMode === "work-preview"
                    ? "작업 프리뷰: 표지부터 순서대로 휴대폰 스크롤 리허설"
                    : "발행 동작 프리뷰 (출판 전 동작 확인)"}
                </span>
                {publishPreviewState ? (
                  <>
                    <div className="mag-id-publish-flow-toolbar">
                      <div className="mag-id-publish-mode-tabs" role="tablist" aria-label="발행 프리뷰 입력 방식">
                        <button
                          type="button"
                          className={`mag-id-play-trigger-tab${publishPreviewInteractionMode === "scroll" ? " is-active" : ""}`}
                          onClick={() => {
                            setPublishPreviewPlaying(false);
                            setPublishPreviewInteractionMode("scroll");
                          }}
                        >
                          스크롤
                        </button>
                        <button
                          type="button"
                          className={`mag-id-play-trigger-tab${publishPreviewInteractionMode === "touch" ? " is-active" : ""}`}
                          onClick={() => {
                            setPublishPreviewPlaying(false);
                            setPublishPreviewInteractionMode("touch");
                          }}
                        >
                          터치
                        </button>
                        <button
                          type="button"
                          className={`mag-id-play-trigger-tab${publishPreviewInteractionMode === "auto" ? " is-active" : ""}`}
                          onClick={() => setPublishPreviewInteractionMode("auto")}
                        >
                          자동
                        </button>
                      </div>
                      <div className="mag-id-publish-flow-toolbar-actions">
                        <button
                          type="button"
                          className="mag-id-play-action"
                          onClick={() => {
                            setPublishPreviewPlaying(false);
                            setPublishPreviewIdx(0);
                          }}
                          disabled={publishPreviewStepCount <= 1}
                        >
                          표지부터
                        </button>
                        <button
                          type="button"
                          className={`mag-id-play-btn${publishPreviewPlaying ? " is-playing" : ""}`}
                          onClick={() => setPublishPreviewPlaying((prev) => !prev)}
                          disabled={publishPreviewStepCount <= 1}
                        >
                          {publishPreviewPlaying ? "정지" : "재생"}
                        </button>
                      </div>
                    </div>
                    <div
                      className="mag-id-publish-flow-stage"
                      onWheel={handlePublishPreviewWheel}
                      onPointerDown={handlePublishPreviewPointerDown}
                      onPointerMove={handlePublishPreviewPointerMove}
                      onPointerUp={finalizePublishPreviewPointer}
                      onPointerCancel={finalizePublishPreviewPointer}
                      style={{
                        touchAction: publishPreviewInteractionMode === "touch" ? "pan-y" : "none",
                      }}
                    >
                      <AnimatedMagazinePlayStep
                        key={`publish-preview:${publishPreviewCurrentStepIndex}:${publishPreviewPreviousStepIndex}:${publishPreviewInteractionMode}:${playStepMs}:${playPanSpeed}`}
                        currentPage={publishPreviewState.currentEntry.page}
                        previousPage={publishPreviewState.previousEntry.page}
                        currentSceneOverride={publishPreviewState.currentScene}
                        previousSceneOverride={publishPreviewState.previousScene}
                        stepIndex={publishPreviewCurrentStepIndex}
                        panSceneIndex={publishPreviewState.panScope.sceneIndex}
                        panSceneCount={publishPreviewState.panScope.sceneCount}
                        previousPanSceneIndex={publishPreviewState.previousPanScope.sceneIndex}
                        previousPanSceneCount={publishPreviewState.previousPanScope.sceneCount}
                        transitionMode={publishPreviewState.transitionMode}
                        device={DEVICES[0]}
                        scale={publishConfirmMode === "work-preview" ? 0.76 : 0.5}
                        fallbackMediaUrl={playFallbackMediaUrl ?? coverFallbackMediaUrl}
                        panSpeed={playPanSpeed}
                        stepDurationMs={playStepMs}
                        imageAspectRatioByUrl={playImageAspectRatioByUrl}
                        animatePan={true}
                        preferVerticalPan={publishPreviewInteractionMode === "scroll"}
                        interactionMode={publishPreviewInteractionMode}
                        panProgressOverride={null}
                      />
                    </div>
                    <div className="mag-id-publish-flow-scrub">
                      <button
                        type="button"
                        className="mag-id-play-action"
                        onClick={() => shiftPublishPreviewIndex(-1, { wrap: true, source: "button" })}
                        disabled={publishPreviewStepCount <= 1}
                      >
                        이전
                      </button>
                      <input
                        type="range"
                        min={1}
                        max={Math.max(1, publishPreviewStepCount)}
                        step={1}
                        value={Math.max(1, safePublishPreviewIdx + 1)}
                        onChange={(event) =>
                          setPublishPreviewIdx(
                            clamp(
                              parseFiniteNumber(event.target.value, safePublishPreviewIdx + 1) - 1,
                              0,
                              Math.max(0, publishPreviewStepCount - 1),
                            ),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="mag-id-play-action"
                        onClick={() => shiftPublishPreviewIndex(1, { wrap: true, source: "button" })}
                        disabled={publishPreviewStepCount <= 1}
                      >
                        다음
                      </button>
                    </div>
                    <div className="mag-id-publish-flow-meta">
                      <span>
                        컷 {safePublishPreviewIdx + 1}/{publishPreviewStepCount}
                      </span>
                      <span>
                        전환: {transitionModeLabel(publishPreviewState.transitionMode)}
                      </span>
                      <span>
                        입력: {publishPreviewInteractionMode}
                      </span>
                      <span>
                        범위: {publishPreviewUseFullRange ? "표지→마지막 컷" : playScrollRangeLabel}
                      </span>
                      <span className={publishPreviewState.smartLinked ? "is-linked" : undefined}>
                        연동: {smartReasonLabel(publishPreviewState.smartReason)}
                      </span>
                      <span>
                        페이지: {publishPreviewState.currentEntry.page?.title ?? publishPreviewState.currentEntry.pageKey}
                      </span>
                    </div>
                    {publishConfirmMode === "work-preview" ? (
                      <p className="mag-id-publish-flow-hint">
                        휴대폰 프레임 위에서 스크롤하면 다음 컷으로 이동합니다. 시작점은 항상 표지입니다.
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="mag-id-publish-flow-empty">
                    발행 프리뷰를 만들 수 있는 장면이 없습니다.
                  </p>
                )}
              </div>
            </div>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn"
                onClick={() => {
                  setPublishConfirmOpen(false);
                  setPublishConfirmMode("publish");
                }}
              >
                취소
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                onClick={() => void handlePublish()}
                disabled={saving || publishBlockingCount > 0}
              >
                {saving ? "발행 중..." : "발행 진행"}
              </button>
            </div>
            {publishBlockingCount > 0 ? (
              <p className="mag-id-publish-footnote">
                필수 항목({publishBlockingCount}개)을 먼저 완료해야 발행할 수 있습니다.
              </p>
            ) : publishWarningOnly ? (
              <p className="mag-id-publish-footnote">
                저장되지 않은 표지 변경사항이 있습니다. 발행 시 자동 저장 후 진행됩니다.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      <AssetPickerModal
        open={coverPickerOpen}
        onClose={() => setCoverPickerOpen(false)}
        onSelect={handleCoverSelected}
      />
      <AssetPickerModal
        open={coverHoldPickerOpen}
        onClose={() => setCoverHoldPickerOpen(false)}
        onSelect={handleCoverHoldSelected}
      />
      <AssetPickerModal
        open={scenePickerOpen}
        onClose={() => setScenePickerOpen(false)}
        onSelect={handleSceneAssetSelected}
      />
    </section>
  );
}
