import { useEffect, useMemo, useRef, useState } from "react";
import type { ArticleDetailDTO } from "../lib/api";
import { resolveRenderableAssetUrl } from "../lib/assetUrl";
import {
  interpolatePanX,
  mapPanXToPercent,
  resolveScenePanSegment,
} from "../lib/scenePan";
import { SmartImage } from "./SmartImage";

export type StickySceneBlockDTO = Extract<
  ArticleDetailDTO["blocks"][number],
  { type: "stickyScene" }
>;

type NonStickyBlockDTO = Exclude<
  ArticleDetailDTO["blocks"][number],
  { type: "stickyScene" }
>;

export type ArticleBlockRenderSegment =
  | { kind: "block"; block: NonStickyBlockDTO }
  | { kind: "stickyScenes"; scenes: StickySceneBlockDTO[] };

interface StickyScenesBlockProps {
  scenes: StickySceneBlockDTO[];
  preferOffline?: boolean;
  reducedMotion?: boolean;
  panSpeedMultiplier?: number;
}

type SceneTransitionMode = "auto" | "smart" | "zoom" | "slide" | "crossfade";
type ScenePairMotionVariant = Exclude<SceneTransitionMode, "auto">;
type SceneTriggerMode = "scroll" | "touch";
type SceneSmartLinkMode = "auto" | "manual";

interface ResolvedPanScope {
  sceneIndex: number;
  sceneCount: number;
}

const TOUCH_SWIPE_DISTANCE_MIN = 40;
const TOUCH_SWIPE_DISTANCE_MAX = 260;
const DEFAULT_TOUCH_SWIPE_DISTANCE = 120;

const SCRIM_CLASS_MAP: Record<"weak" | "medium" | "strong", string> = {
  weak: "sticky-scenes-scrim-weak",
  medium: "sticky-scenes-scrim-medium",
  strong: "sticky-scenes-scrim-strong",
};

function sanitizeCaptionLines(lines: string[]) {
  return lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 4);
}

function getSceneScrimClass(scene: StickySceneBlockDTO) {
  const key = scene.options?.scrim ?? "medium";
  return SCRIM_CLASS_MAP[key] ?? SCRIM_CLASS_MAP.medium;
}

function resolveSceneMediaType(scene: StickySceneBlockDTO): "image" | "video" {
  if (scene.mediaType) {
    return scene.mediaType;
  }
  return scene.mediaUrl?.match(/\.(mp4|mov|webm|m4v)(\?.*)?$/i) ? "video" : "image";
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function normalizeSmartGroupId(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, 40);
}

function resolveSceneSmartLinkMode(
  scene: StickySceneBlockDTO | null | undefined,
): SceneSmartLinkMode {
  return scene?.options?.smartLinkMode ?? "auto";
}

function resolveSceneTriggerMode(
  scene: StickySceneBlockDTO | null | undefined,
): SceneTriggerMode {
  return scene?.options?.triggerMode ?? "scroll";
}

function resolveTouchSwipeDistance(
  scene: StickySceneBlockDTO | null | undefined,
) {
  const raw = scene?.options?.touchSwipeDistance;
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_TOUCH_SWIPE_DISTANCE;
  }
  return Math.round(
    clamp(raw, TOUCH_SWIPE_DISTANCE_MIN, TOUCH_SWIPE_DISTANCE_MAX),
  );
}

function normalizeMediaUrl(value: string | undefined) {
  if (!value) {
    return "";
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  try {
    const parsed = new URL(trimmed, typeof window !== "undefined" ? window.location.origin : "http://localhost");
    return parsed.pathname || "";
  } catch {
    const fallback = trimmed.split("?")[0]?.split("#")[0] ?? trimmed;
    return fallback.startsWith("/") ? fallback : `/${fallback}`;
  }
}

function resolveSceneMediaIdentity(scene: StickySceneBlockDTO | null | undefined) {
  if (!scene) return "";
  const mediaType = resolveSceneMediaType(scene);
  if (mediaType !== "image") {
    return "";
  }

  const normalizedPath = normalizeMediaUrl(scene.mediaUrl);
  if (scene.assetId && normalizedPath) {
    return `${scene.assetId}::${normalizedPath}`;
  }
  return scene.assetId || normalizedPath;
}

function resolveMediaFilename(scene: StickySceneBlockDTO | null | undefined) {
  const normalizedPath = normalizeMediaUrl(scene?.mediaUrl);
  if (!normalizedPath) return "";
  const segments = normalizedPath.split("/").filter(Boolean);
  return segments[segments.length - 1] ?? "";
}

function areScenesSmartLinked(
  previousScene: StickySceneBlockDTO | null | undefined,
  nextScene: StickySceneBlockDTO | null | undefined,
) {
  if (!previousScene || !nextScene) {
    return false;
  }
  if (resolveSceneMediaType(previousScene) !== "image") {
    return false;
  }
  if (resolveSceneMediaType(nextScene) !== "image") {
    return false;
  }
  const previousGroupId = normalizeSmartGroupId(previousScene.options?.smartGroupId);
  const nextGroupId = normalizeSmartGroupId(nextScene.options?.smartGroupId);
  const previousLinkMode = resolveSceneSmartLinkMode(previousScene);
  const nextLinkMode = resolveSceneSmartLinkMode(nextScene);
  const usesManualMode = previousLinkMode === "manual" || nextLinkMode === "manual";
  if (usesManualMode) {
    return Boolean(previousGroupId) && previousGroupId === nextGroupId;
  }
  if (previousGroupId && previousGroupId === nextGroupId) {
    return true;
  }

  if (previousScene.assetId && nextScene.assetId && previousScene.assetId === nextScene.assetId) {
    return true;
  }

  const previousIdentity = resolveSceneMediaIdentity(previousScene);
  const nextIdentity = resolveSceneMediaIdentity(nextScene);
  if (previousIdentity && nextIdentity) {
    return previousIdentity === nextIdentity;
  }

  const previousPath = normalizeMediaUrl(previousScene.mediaUrl);
  const nextPath = normalizeMediaUrl(nextScene.mediaUrl);
  if (previousPath.length > 0 && previousPath === nextPath) {
    return true;
  }

  const previousFile = resolveMediaFilename(previousScene);
  const nextFile = resolveMediaFilename(nextScene);
  return previousFile.length > 0 && previousFile === nextFile;
}

function fallbackMotionVariant(index: number): ScenePairMotionVariant {
  if (index % 3 === 0) return "zoom";
  if (index % 3 === 1) return "slide";
  return "crossfade";
}

function resolvePairMotionVariant(
  activeScene: StickySceneBlockDTO,
  nextScene: StickySceneBlockDTO | null,
  activeIndex: number,
  reducedMotion: boolean,
): ScenePairMotionVariant {
  const autoSmart = !reducedMotion && areScenesSmartLinked(activeScene, nextScene);
  const requested = (nextScene?.options?.transition ?? activeScene.options?.transition ?? "auto") as SceneTransitionMode;

  if (requested === "auto") {
    return autoSmart ? "smart" : fallbackMotionVariant(activeIndex);
  }

  if (requested === "smart") {
    return autoSmart ? "smart" : "crossfade";
  }

  return requested;
}

function resolvePanScopeForScene(
  scenes: StickySceneBlockDTO[],
  index: number,
): ResolvedPanScope {
  if (scenes.length <= 1) {
    return {
      sceneIndex: 0,
      sceneCount: 1,
    };
  }

  const safeIndex = clamp(index, 0, scenes.length - 1);
  let start = safeIndex;
  while (start > 0 && areScenesSmartLinked(scenes[start - 1], scenes[start])) {
    start -= 1;
  }
  let end = safeIndex;
  while (end + 1 < scenes.length && areScenesSmartLinked(scenes[end], scenes[end + 1])) {
    end += 1;
  }

  return {
    sceneIndex: safeIndex - start,
    sceneCount: Math.max(1, end - start + 1),
  };
}

export function groupStickySceneBlocks(
  blocks: ArticleDetailDTO["blocks"],
): ArticleBlockRenderSegment[] {
  const segments: ArticleBlockRenderSegment[] = [];
  let sceneBuffer: StickySceneBlockDTO[] = [];

  const flushScenes = () => {
    if (sceneBuffer.length === 0) return;
    segments.push({ kind: "stickyScenes", scenes: sceneBuffer });
    sceneBuffer = [];
  };

  blocks.forEach((block) => {
    if (block.type === "stickyScene") {
      sceneBuffer.push(block);
      return;
    }
    flushScenes();
    segments.push({ kind: "block", block });
  });

  flushScenes();
  return segments;
}

export function StickyScenesBlock({
  scenes,
  preferOffline = false,
  reducedMotion = false,
  panSpeedMultiplier = 1,
}: StickyScenesBlockProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const touchDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTravel: number;
    moved: boolean;
    isHorizontal: boolean;
  } | null>(null);
  const touchSceneTravelRef = useRef(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [touchSceneTravel, setTouchSceneTravel] = useState(0);
  const [imageAspectRatioByUrl, setImageAspectRatioByUrl] = useState<Record<string, number>>({});
  const safePanSpeedMultiplier = clamp(
    Number.isFinite(panSpeedMultiplier) ? panSpeedMultiplier : 1,
    0.4,
    1.8,
  );

  const normalizedScenes = useMemo(
    () =>
      scenes.map((scene) => ({
        ...scene,
        mediaUrl: scene.mediaUrl
          ? resolveRenderableAssetUrl(scene.mediaUrl)
          : scene.mediaUrl,
        captionLines: sanitizeCaptionLines(scene.captionLines),
      })),
    [scenes],
  );
  const interactionMode = useMemo(
    () => resolveSceneTriggerMode(normalizedScenes[0]),
    [normalizedScenes],
  );
  const touchSwipeDistance = useMemo(
    () => resolveTouchSwipeDistance(normalizedScenes[0]),
    [normalizedScenes],
  );
  const transitionStepCount = Math.max(0, normalizedScenes.length - 1);
  const rawSceneTravel =
    interactionMode === "touch"
      ? touchSceneTravel
      : scrollProgress * transitionStepCount;
  const sceneTravel = clamp(rawSceneTravel, 0, transitionStepCount);
  const activeIndex = clamp(
    Math.floor(sceneTravel),
    0,
    Math.max(0, normalizedScenes.length - 1),
  );

  useEffect(() => {
    setScrollProgress(0);
    setTouchSceneTravel(0);
    touchSceneTravelRef.current = 0;
    touchDragRef.current = null;
  }, [normalizedScenes.length, interactionMode]);

  useEffect(() => {
    touchSceneTravelRef.current = touchSceneTravel;
  }, [touchSceneTravel]);

  useEffect(() => {
    if (interactionMode !== "scroll") {
      return;
    }
    if (normalizedScenes.length === 0) {
      return;
    }

    const rootElement = rootRef.current;
    if (!rootElement) {
      return;
    }

    let frame = 0;
    const updateByScroll = () => {
      const rect = rootElement.getBoundingClientRect();
      const viewportHeight = Math.max(window.innerHeight, 1);
      const maxTravel = Math.max(1, rootElement.offsetHeight - viewportHeight);
      const traveled = clamp(-rect.top, 0, maxTravel);
      const progress = traveled / maxTravel;
      setScrollProgress(progress);
    };

    const onScrollOrResize = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        updateByScroll();
      });
    };

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    updateByScroll();

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [interactionMode, normalizedScenes.length, transitionStepCount]);

  useEffect(() => {
    const nextScene = normalizedScenes[activeIndex + 1];
    if (!nextScene?.mediaUrl) {
      return;
    }

    if (resolveSceneMediaType(nextScene) === "video") {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.src = nextScene.mediaUrl;
      return;
    }

    const image = new Image();
    image.decoding = "async";
    image.src = nextScene.mediaUrl;
  }, [activeIndex, normalizedScenes]);

  useEffect(() => {
    if (normalizedScenes.length === 0) {
      return;
    }

    let cancelled = false;
    const targets = normalizedScenes.filter(
      (scene) => scene.mediaUrl && resolveSceneMediaType(scene) === "image",
    );

    targets.forEach((scene) => {
      const mediaUrl = scene.mediaUrl ?? "";
      if (!mediaUrl) {
        return;
      }
      if (imageAspectRatioByUrl[mediaUrl]) {
        return;
      }

      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        if (cancelled) {
          return;
        }
        if (!image.naturalWidth || !image.naturalHeight) {
          return;
        }

        setImageAspectRatioByUrl((prev) => {
          if (prev[mediaUrl]) {
            return prev;
          }
          return {
            ...prev,
            [mediaUrl]: image.naturalWidth / image.naturalHeight,
          };
        });
      };
      image.src = mediaUrl;
    });

    return () => {
      cancelled = true;
    };
  }, [imageAspectRatioByUrl, normalizedScenes]);

  if (normalizedScenes.length === 0) {
    return null;
  }

  const nextSceneIndex = activeIndex < normalizedScenes.length - 1 ? activeIndex + 1 : -1;
  const transitionProgress = nextSceneIndex >= 0 ? clamp(sceneTravel - activeIndex, 0, 1) : 0;
  const activeScene = normalizedScenes[activeIndex] ?? normalizedScenes[0];
  const nextScene = nextSceneIndex >= 0 ? normalizedScenes[nextSceneIndex] : null;
  const textSceneIndex =
    nextSceneIndex >= 0 && transitionProgress >= 0.52
      ? nextSceneIndex
      : activeIndex;
  const textScene = normalizedScenes[textSceneIndex] ?? activeScene;
  const previousTextScene = textSceneIndex > 0 ? normalizedScenes[textSceneIndex - 1] : null;
  const panScopeByScene = normalizedScenes.map((_, index) =>
    resolvePanScopeForScene(normalizedScenes, index),
  );
  const trackHeightVh =
    interactionMode === "touch"
      ? Math.max(130, 120 + normalizedScenes.length * 24)
      : Math.max(140, normalizedScenes.length * 105);
  const showTouchHint =
    interactionMode === "touch" && normalizedScenes.length > 1;
  const activeAlign = textScene.options?.align ?? "left";
  const activeTone = textScene.options?.tone ?? "neutral";
  const smartLinkedFromPrevious = !reducedMotion && areScenesSmartLinked(previousTextScene, textScene);
  const pairMotionVariant = resolvePairMotionVariant(
    activeScene,
    nextScene,
    activeIndex,
    reducedMotion,
  );
  const textAnimation = reducedMotion
    ? "none"
    : smartLinkedFromPrevious
      ? "stickySceneTextMorph 360ms cubic-bezier(0.22,0.61,0.36,1) both"
      : activeIndex % 3 === 0
        ? "stickySceneTextEnter 340ms cubic-bezier(0.22,0.61,0.36,1) both"
        : activeIndex % 3 === 1
          ? "stickySceneTextSlideLeft 340ms cubic-bezier(0.22,0.61,0.36,1) both"
          : "stickySceneTextRise 340ms cubic-bezier(0.22,0.61,0.36,1) both";

  const resolveLayerPresentation = (index: number) => {
    const hidden = {
      opacity: 0,
      transform: "translate3d(0, 0, 0) scale(1.02)",
      filter: "brightness(0.95)",
    };

    if (index !== activeIndex && index !== nextSceneIndex) {
      return hidden;
    }

    if (nextSceneIndex < 0 || reducedMotion) {
      return index === activeIndex
        ? { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", filter: "none" }
        : hidden;
    }

    if (pairMotionVariant === "smart") {
      return index === activeIndex
        ? { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", filter: "none" }
        : hidden;
    }

    if (index === activeIndex) {
      if (pairMotionVariant === "zoom") {
        return {
          opacity: 1 - transitionProgress,
          transform: `translate3d(0, 0, 0) scale(${(1 + transitionProgress * 0.06).toFixed(3)})`,
          filter: `brightness(${(0.96 + transitionProgress * 0.04).toFixed(3)})`,
        };
      }
      if (pairMotionVariant === "slide") {
        return {
          opacity: 1 - transitionProgress,
          transform: `translate3d(${(-transitionProgress * 3.5).toFixed(3)}%, 0, 0) scale(1.02)`,
          filter: "none",
        };
      }
      return {
        opacity: 1 - transitionProgress,
        transform: "translate3d(0, 0, 0) scale(1)",
        filter: "none",
      };
    }

    if (index === nextSceneIndex) {
      if (pairMotionVariant === "zoom") {
        return {
          opacity: transitionProgress,
          transform: `translate3d(0, 0, 0) scale(${(1.08 - transitionProgress * 0.08).toFixed(3)})`,
          filter: `brightness(${(0.92 + transitionProgress * 0.08).toFixed(3)})`,
        };
      }
      if (pairMotionVariant === "slide") {
        return {
          opacity: transitionProgress,
          transform: `translate3d(${((1 - transitionProgress) * 3.5).toFixed(3)}%, 0, 0) scale(1.02)`,
          filter: "none",
        };
      }
      return {
        opacity: transitionProgress,
        transform: "translate3d(0, 0, 0) scale(1)",
        filter: "none",
      };
    }

    return hidden;
  };

  const resolveSceneMediaStyle = (scene: StickySceneBlockDTO, index: number) => {
    const mediaUrl = scene.mediaUrl ?? "";
    const aspectRatio = mediaUrl ? imageAspectRatioByUrl[mediaUrl] : undefined;
    const isWideImage = typeof aspectRatio === "number" && aspectRatio >= 1.2;
    const panScope = panScopeByScene[index] ?? { sceneIndex: 0, sceneCount: 1 };
    const localProgress =
      transitionStepCount > 0
        ? clamp(sceneTravel - index, 0, 1)
        : scrollProgress;
    const panSegment = resolveScenePanSegment({
      options: scene.options,
      sceneIndex: panScope.sceneIndex,
      sceneCount: panScope.sceneCount,
      isWideImage,
    });
    const panProgress = clamp(
      0.5 + (localProgress - 0.5) * safePanSpeedMultiplier,
      0,
      1,
    );

    let focusX = 50;
    let focusY = 50;
    let zoom = isWideImage ? 1.06 : 1.03;

    if (!reducedMotion) {
      if (pairMotionVariant === "smart" && index === activeIndex && nextScene) {
        const nextAspect = nextScene.mediaUrl
          ? imageAspectRatioByUrl[nextScene.mediaUrl]
          : undefined;
        const isWidePair = isWideImage || (typeof nextAspect === "number" && nextAspect >= 1.2);
        const nextScope = panScopeByScene[Math.max(0, nextSceneIndex)] ?? { sceneIndex: 0, sceneCount: 1 };
        const nextSegment = resolveScenePanSegment({
          options: nextScene.options,
          sceneIndex: nextScope.sceneIndex,
          sceneCount: nextScope.sceneCount,
          isWideImage: typeof nextAspect === "number" && nextAspect >= 1.2,
        });
        const currentPanX = interpolatePanX(panSegment, panProgress);
        const nextPanX = interpolatePanX(
          nextSegment,
          clamp(transitionProgress, 0, 1),
        );
        const smartPanX = lerp(currentPanX, nextPanX, transitionProgress);
        const smartAxisMin = Math.min(panSegment.axisMin, nextSegment.axisMin);
        const smartAxisMax = Math.max(panSegment.axisMax, nextSegment.axisMax);

        focusX = mapPanXToPercent(smartPanX, smartAxisMin, smartAxisMax);
        focusY = clamp(50 + lerp(-2, 2, transitionProgress), 0, 100);
        zoom = lerp(isWidePair ? 1.06 : 1.03, isWidePair ? 1.12 : 1.08, transitionProgress);
      } else {
        const currentPanX = interpolatePanX(panSegment, panProgress);
        const direction = panSegment.toX >= panSegment.fromX ? 1 : -1;
        focusX = mapPanXToPercent(currentPanX, panSegment.axisMin, panSegment.axisMax);
        focusY = clamp(50 + (isWideImage ? 0 : direction * 1.5), 0, 100);
      }
    }

    return {
      objectPosition: `${focusX.toFixed(2)}% ${focusY.toFixed(2)}%`,
      transform: `scale(${zoom.toFixed(3)})`,
      transformOrigin: `${focusX.toFixed(2)}% ${focusY.toFixed(2)}%`,
      transition: reducedMotion ? "none" : "transform 120ms linear, object-position 120ms linear",
    };
  };

  const touchInteractionEnabled =
    interactionMode === "touch" && normalizedScenes.length > 1;

  const commitTouchScene = (index: number) => {
    const clamped = clamp(index, 0, transitionStepCount);
    touchSceneTravelRef.current = clamped;
    setTouchSceneTravel(clamped);
  };

  const handleTouchPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (!touchInteractionEnabled) {
      return;
    }
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    const anchorTravel = clamp(
      Math.round(touchSceneTravelRef.current),
      0,
      transitionStepCount,
    );
    touchSceneTravelRef.current = anchorTravel;
    setTouchSceneTravel(anchorTravel);
    touchDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTravel: anchorTravel,
      moved: false,
      isHorizontal: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleTouchPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = touchDragRef.current;
    if (!touchInteractionEnabled || !drag || drag.pointerId !== event.pointerId) {
      return;
    }
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (!drag.moved) {
      if (absX < 4 && absY < 4) {
        return;
      }
      drag.moved = true;
      drag.isHorizontal = absX >= absY;
    }
    if (!drag.isHorizontal) {
      return;
    }

    event.preventDefault();
    const deltaScene = -deltaX / Math.max(1, touchSwipeDistance);
    const nextTravel = clamp(
      drag.startTravel + deltaScene,
      0,
      transitionStepCount,
    );
    touchSceneTravelRef.current = nextTravel;
    setTouchSceneTravel(nextTravel);
  };

  const finalizeTouchPointer = (
    event: React.PointerEvent<HTMLElement>,
    cancelled: boolean,
  ) => {
    const drag = touchDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (cancelled) {
      commitTouchScene(Math.round(drag.startTravel));
      touchDragRef.current = null;
      return;
    }

    if (!drag.moved || !drag.isHorizontal) {
      const rect = event.currentTarget.getBoundingClientRect();
      const relativeX = clamp(event.clientX - rect.left, 0, rect.width || 1);
      const ratio = rect.width > 1 ? relativeX / rect.width : 0.5;
      const anchorIndex = Math.round(drag.startTravel);
      if (ratio <= 0.34) {
        commitTouchScene(anchorIndex - 1);
      } else if (ratio >= 0.66) {
        commitTouchScene(anchorIndex + 1);
      } else {
        commitTouchScene(anchorIndex);
      }
      touchDragRef.current = null;
      return;
    }

    const delta = touchSceneTravelRef.current - drag.startTravel;
    let targetIndex = Math.round(drag.startTravel);
    if (Math.abs(delta) >= 0.22) {
      targetIndex += delta > 0 ? 1 : -1;
    }
    commitTouchScene(targetIndex);
    touchDragRef.current = null;
  };

  return (
    <section
      ref={rootRef}
      className="sticky-scenes-block mt-8"
      style={{
        height: `${trackHeightVh}vh`,
        touchAction: touchInteractionEnabled ? "pan-y" : undefined,
      }}
      onPointerDown={handleTouchPointerDown}
      onPointerMove={handleTouchPointerMove}
      onPointerUp={(event) => finalizeTouchPointer(event, false)}
      onPointerCancel={(event) => finalizeTouchPointer(event, true)}
    >
      <div className="sticky-scenes-frame">
        <div className="sticky-scenes-media-stack">
          {normalizedScenes.map((scene, index) => {
            const layerPresentation = resolveLayerPresentation(index);
            const mediaType = resolveSceneMediaType(scene);
            const mediaKey = `${scene.id}:${scene.assetId}:${index}`;
            const mediaStyle = resolveSceneMediaStyle(scene, index);
            return (
              <div
                key={mediaKey}
                className={`sticky-scenes-media-layer ${
                  index === activeIndex ? "is-active" : "is-inactive"
                } ${getSceneScrimClass(scene)}`}
                style={{
                  opacity: layerPresentation.opacity,
                  transform: layerPresentation.transform,
                  filter: layerPresentation.filter,
                  transition: reducedMotion
                    ? "none"
                    : "opacity 140ms linear, transform 140ms linear, filter 140ms linear",
                }}
                aria-hidden={index !== activeIndex}
              >
                {scene.mediaUrl ? (
                  mediaType === "video" ? (
                    <video
                      className="sticky-scenes-media"
                      src={scene.mediaUrl}
                      muted
                      playsInline
                      loop
                      autoPlay={!reducedMotion}
                      preload="metadata"
                      style={mediaStyle}
                    />
                  ) : (
                    <SmartImage
                      src={scene.mediaUrl}
                      alt={scene.mediaAlt ?? scene.title}
                      className="sticky-scenes-media"
                      width={1440}
                      height={1920}
                      aspectRatio="3 / 4"
                      sizes="100vw"
                      priority={index === 0}
                      preferOffline={preferOffline}
                      style={mediaStyle}
                    />
                  )
                ) : (
                  <div className="sticky-scenes-media sticky-scenes-media-fallback" />
                )}
                <div className="sticky-scenes-scrim" />
              </div>
            );
          })}
        </div>

        <div
          className={`sticky-scenes-overlay sticky-scenes-align-${activeAlign} sticky-scenes-tone-${activeTone}`}
          aria-live="polite"
          aria-atomic="true"
        >
          {showTouchHint ? (
            <p className="sticky-scenes-touch-hint">
              터치 모드: 왼쪽 탭 이전 · 오른쪽 탭 다음 · 스와이프로 미세 전환
            </p>
          ) : null}
          <div
            key={textSceneIndex}
            className="sticky-scenes-text-enter"
            style={{
              animation: textAnimation,
            }}
          >
            <p className="sticky-scenes-index">{textScene.indexLabel}</p>
            <h3 className="sticky-scenes-title">{textScene.title}</h3>
            <div className="sticky-scenes-captions">
              {textScene.captionLines.map((line, index) => (
                <p key={`${textScene.id}:caption:${index}`}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
