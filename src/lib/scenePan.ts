export type ScenePanDirectionMode = "auto" | "forward" | "reverse" | "alternate";

export interface ScenePanOptionsInput {
  panXStart?: number;
  panXEnd?: number;
  panDirection?: ScenePanDirectionMode;
  panDurationMs?: number;
}

export interface ResolvedScenePanSegment {
  sceneIndex: number;
  sceneCount: number;
  startX: number;
  endX: number;
  fromX: number;
  toX: number;
  axisMin: number;
  axisMax: number;
  requestedDirection: ScenePanDirectionMode;
  resolvedDirection: Exclude<ScenePanDirectionMode, "auto">;
  durationMs: number;
}

const PAN_X_MIN = 0;
const PAN_X_MAX = 500;
const PAN_DURATION_MS_MIN = 400;
const PAN_DURATION_MS_MAX = 12000;
const DEFAULT_PAN_START_X = 0;
const DEFAULT_PAN_END_X_WIDE = 500;
const DEFAULT_PAN_END_X_NARROW = 500;
const DEFAULT_PAN_DURATION_MS = 3200;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function readNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return clamp(value, min, max);
}

function resolveDirection(
  requested: ScenePanDirectionMode,
  sceneCount: number,
): Exclude<ScenePanDirectionMode, "auto"> {
  if (requested === "forward" || requested === "reverse" || requested === "alternate") {
    return requested;
  }
  return sceneCount >= 3 ? "alternate" : "forward";
}

export function resolveScenePanSegment(input: {
  options?: ScenePanOptionsInput | null;
  sceneIndex: number;
  sceneCount: number;
  isWideImage?: boolean;
}): ResolvedScenePanSegment {
  const sceneCount = Math.max(1, Math.round(input.sceneCount));
  const sceneIndex = clamp(Math.round(input.sceneIndex), 0, sceneCount - 1);
  const defaultEndX = input.isWideImage ? DEFAULT_PAN_END_X_WIDE : DEFAULT_PAN_END_X_NARROW;
  const startX = readNumber(
    input.options?.panXStart,
    DEFAULT_PAN_START_X,
    PAN_X_MIN,
    PAN_X_MAX,
  );
  const endX = readNumber(
    input.options?.panXEnd,
    defaultEndX,
    PAN_X_MIN,
    PAN_X_MAX,
  );
  const requestedDirection = input.options?.panDirection ?? "auto";
  const resolvedDirection = resolveDirection(requestedDirection, sceneCount);
  const durationMs = Math.round(
    readNumber(
      input.options?.panDurationMs,
      DEFAULT_PAN_DURATION_MS,
      PAN_DURATION_MS_MIN,
      PAN_DURATION_MS_MAX,
    ),
  );

  let fromX = startX;
  let toX = endX;

  if (resolvedDirection === "alternate") {
    const reverse = sceneIndex % 2 === 1;
    fromX = reverse ? endX : startX;
    toX = reverse ? startX : endX;
  } else {
    const step = (endX - startX) / sceneCount;
    const segmentStart = startX + step * sceneIndex;
    const segmentEnd = startX + step * (sceneIndex + 1);
    if (resolvedDirection === "forward") {
      fromX = segmentStart;
      toX = segmentEnd;
    } else {
      fromX = segmentEnd;
      toX = segmentStart;
    }
  }

  return {
    sceneIndex,
    sceneCount,
    startX,
    endX,
    fromX,
    toX,
    axisMin: Math.min(startX, endX),
    axisMax: Math.max(startX, endX),
    requestedDirection,
    resolvedDirection,
    durationMs,
  };
}

export function interpolatePanX(segment: ResolvedScenePanSegment, progress: number) {
  const safeProgress = clamp(progress, 0, 1);
  return segment.fromX + (segment.toX - segment.fromX) * safeProgress;
}

export function mapPanXToPercent(
  x: number,
  axisMin: number,
  axisMax: number,
) {
  const span = axisMax - axisMin;
  if (span <= 0.0001) {
    return 50;
  }
  const ratio = (x - axisMin) / span;
  return clamp(ratio * 100, 0, 100);
}
