import { context, trace, SpanStatusCode, type Attributes, type Span } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { ConsoleSpanExporter, TraceIdRatioBasedSampler } from "@opentelemetry/sdk-trace-node";
import {
  SEMRESATTRS_DEPLOYMENT_ENVIRONMENT,
  SEMRESATTRS_SERVICE_NAME,
} from "@opentelemetry/semantic-conventions";

const OTEL_INIT_FLAG = "__arte_otel_initialized__";
const OTEL_READY_FLAG = "__arte_otel_ready__";
const OTEL_SERVICE_NAME_FLAG = "__arte_otel_service_name__";

type GlobalOtelState = typeof globalThis & {
  [OTEL_INIT_FLAG]?: boolean;
  [OTEL_READY_FLAG]?: boolean;
  [OTEL_SERVICE_NAME_FLAG]?: string;
};

function getGlobalState() {
  return globalThis as GlobalOtelState;
}

function isTruthy(value: string | undefined, fallback = false) {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
}

function resolveOtelEnabled() {
  return isTruthy(process.env.OTEL_ENABLED, false);
}

function resolveServiceName() {
  const configured = process.env.OTEL_SERVICE_NAME?.trim();
  if (configured) return configured;
  return "arte-backend";
}

function resolveEnvironment() {
  return (
    process.env.OTEL_ENVIRONMENT?.trim() ||
    process.env.APP_ENV?.trim() ||
    process.env.NODE_ENV?.trim() ||
    "local"
  );
}

function resolveSampleRatio() {
  const raw = process.env.OTEL_SAMPLE_RATIO?.trim();
  if (!raw) return 0.1;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return 0.1;
  }
  return parsed;
}

function parseOtelHeaders(raw: string | undefined) {
  if (!raw) return undefined;
  const headers: Record<string, string> = {};
  for (const segment of raw.split(",")) {
    const entry = segment.trim();
    if (!entry) continue;
    const separator = entry.indexOf("=");
    if (separator <= 0) continue;
    const key = entry.slice(0, separator).trim();
    const value = entry.slice(separator + 1).trim();
    if (!key || !value) continue;
    headers[key] = value;
  }
  return Object.keys(headers).length > 0 ? headers : undefined;
}

function resolveTraceExporter() {
  if (isTruthy(process.env.OTEL_EXPORTER_CONSOLE, false)) {
    return new ConsoleSpanExporter();
  }

  const endpoint =
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim() || "http://localhost:4318/v1/traces";
  const headers = parseOtelHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS);

  return new OTLPTraceExporter({
    url: endpoint,
    headers,
  });
}

export function initOtel() {
  const globalState = getGlobalState();
  if (globalState[OTEL_INIT_FLAG]) return;
  globalState[OTEL_INIT_FLAG] = true;

  if (!resolveOtelEnabled()) {
    globalState[OTEL_READY_FLAG] = false;
    return;
  }

  const serviceName = resolveServiceName();
  globalState[OTEL_SERVICE_NAME_FLAG] = serviceName;

  try {
    const sdk = new NodeSDK({
      contextManager: new AsyncLocalStorageContextManager(),
      resource: resourceFromAttributes({
        [SEMRESATTRS_SERVICE_NAME]: serviceName,
        [SEMRESATTRS_DEPLOYMENT_ENVIRONMENT]: resolveEnvironment(),
      }),
      sampler: new TraceIdRatioBasedSampler(resolveSampleRatio()),
      traceExporter: resolveTraceExporter(),
      instrumentations: [],
    });
    sdk.start();
    globalState[OTEL_READY_FLAG] = true;
  } catch {
    globalState[OTEL_READY_FLAG] = false;
    if ((process.env.OTEL_LOG_LEVEL?.trim() ?? "warn") !== "error") {
      console.warn("[otel] initialization failed; tracing disabled");
    }
  }
}

export function isOtelReady() {
  const globalState = getGlobalState();
  return globalState[OTEL_READY_FLAG] === true;
}

export function getOtelTracer() {
  const globalState = getGlobalState();
  const serviceName = globalState[OTEL_SERVICE_NAME_FLAG] ?? resolveServiceName();
  return trace.getTracer(serviceName);
}

export function getTraceId() {
  const span = trace.getActiveSpan();
  if (!span) return null;
  const traceId = span.spanContext().traceId?.trim();
  if (!traceId || /^0+$/.test(traceId)) {
    return null;
  }
  return traceId;
}

export async function runWithSpan<T>({
  name,
  attributes,
  fn,
}: {
  name: string;
  attributes?: Attributes;
  fn: (span: Span | null) => Promise<T>;
}) {
  initOtel();

  if (!isOtelReady()) {
    return fn(null);
  }

  const tracer = getOtelTracer();
  const span = tracer.startSpan(name, { attributes });
  const spanContext = trace.setSpan(context.active(), span);

  return context.with(spanContext, async () => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.recordException(error instanceof Error ? error : new Error("Unknown span error"));
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      span.end();
    }
  });
}
