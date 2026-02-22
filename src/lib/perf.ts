const PERF_PREFIX = "arte:perf";

function prefixed(name: string) {
  return `${PERF_PREFIX}:${name}`;
}

function isPerformanceAvailable() {
  return typeof performance !== "undefined";
}

export function mark(name: string) {
  if (!isPerformanceAvailable() || typeof performance.mark !== "function") {
    return;
  }
  performance.mark(prefixed(name));
}

export function measure(name: string, startMark: string, endMark: string) {
  if (!isPerformanceAvailable() || typeof performance.measure !== "function") {
    return null;
  }

  const start = prefixed(startMark);
  const end = prefixed(endMark);
  const label = prefixed(name);

  try {
    performance.measure(label, start, end);
    const entries = performance.getEntriesByName(label);
    const latest = entries[entries.length - 1];
    performance.clearMeasures(label);
    performance.clearMarks(start);
    performance.clearMarks(end);
    if (!latest) return null;
    return Math.max(0, Math.round(latest.duration));
  } catch {
    return null;
  }
}
