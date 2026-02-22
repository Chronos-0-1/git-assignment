import type { Attributes } from "@opentelemetry/api";
import { getTraceId, runWithSpan } from "@/observability/otel";

function sanitizeRoutePath(path: string) {
  const trimmed = path.trim();
  if (!trimmed) return "/";
  return trimmed.slice(0, 200);
}

function buildSpanAttributes(input: {
  method: string;
  routePath: string;
  requestId: string;
}): Attributes {
  return {
    "http.request.method": input.method.toUpperCase(),
    "http.route": sanitizeRoutePath(input.routePath),
    "app.request_id": input.requestId,
  };
}

export async function withRouteSpan(input: {
  request: Request;
  requestId: string;
  routePath: string;
  handler: () => Promise<Response>;
}) {
  const method = input.request.method.toUpperCase();
  const routePath = sanitizeRoutePath(input.routePath);
  const spanName = `${method} ${routePath}`;

  return runWithSpan({
    name: spanName,
    attributes: buildSpanAttributes({
      method,
      routePath,
      requestId: input.requestId,
    }),
    fn: async (span) => {
      const response = await input.handler();

      if (span) {
        span.setAttribute("http.response.status_code", response.status);
      }

      if (!response.headers.has("x-request-id")) {
        response.headers.set("x-request-id", input.requestId);
      }

      const traceIdFromSpan = span?.spanContext().traceId?.trim();
      const traceId =
        traceIdFromSpan && !/^0+$/.test(traceIdFromSpan)
          ? traceIdFromSpan
          : getTraceId() ?? "not-traced";
      response.headers.set("x-trace-id", traceId);

      return response;
    },
  });
}
