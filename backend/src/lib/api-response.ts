import { NextResponse } from "next/server";
import { AuditAction } from "@prisma/client";
import { assertAdminIpAllowed } from "@/auth/adminGuard";
import {
  API_ERROR_CODE,
  API_ERROR_STATUS_BY_CODE,
  ApiError,
  type ApiErrorCode,
} from "@/lib/api-error";
import { writeAuditLog } from "@/lib/audit";
import { applyHttpPolicyHeaders } from "@/lib/http-policy";
import { buildRequestLogContext, logError, logInfo, logWarn } from "@/lib/logger";
import { applyRateLimitHeaders, evaluateRateLimit } from "@/lib/rate-limit";
import { withRouteSpan } from "@/observability/withRouteSpan";
import { attachRequestIdHeader, resolveRequestId } from "@/lib/request-id";
import { getRequestContext } from "@/lib/requestContext";
import { captureException } from "@/lib/sentry";

export type ApiDataResponse<T> = { data: T };
export type ApiItemsResponse<T> = { items: T[] };

export interface ApiPageInfo {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}

export function dataResponse<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiDataResponse<T>>({ data }, init);
}

export function listResponse<T>(
  items: T[],
  pageInfo: ApiPageInfo,
  init?: ResponseInit,
) {
  return NextResponse.json({ items, pageInfo }, init);
}

export function itemsResponse<T>(items: T[], init?: ResponseInit) {
  return NextResponse.json<ApiItemsResponse<T>>({ items }, init);
}

export function errorResponse(
  code: ApiErrorCode,
  message: string,
  init?: ResponseInit,
) {
  const status = init?.status ?? API_ERROR_STATUS_BY_CODE[code];
  return NextResponse.json<ApiErrorResponse>(
    { error: { code, message } },
    { ...init, status },
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return errorResponse(error.code, error.message, { status: error.status });
  }
  return errorResponse(API_ERROR_CODE.INTERNAL, "Internal server error");
}

function ensureDefaultApiCachePolicy(response: Response) {
  if (!response.headers.has("cache-control")) {
    response.headers.set("cache-control", "no-store");
  }
}

type RouteContext = object;
type RouteHandler<TContext extends RouteContext = RouteContext> = (
  request: Request,
  context: TContext,
) => Promise<Response>;

export function withApiHandler<TContext extends RouteContext = RouteContext>(
  handler: RouteHandler<TContext>,
): RouteHandler<TContext> {
  return async (request, context) => {
    const startedAt = Date.now();
    const requestId = resolveRequestId(request);
    const requestContext = getRequestContext(request, requestId);
    const requestLogContext = buildRequestLogContext(request);

    return withRouteSpan({
      request,
      requestId,
      routePath: requestLogContext.path,
      handler: async () => {
        const isProductionEnvironment =
          process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
        if (isProductionEnvironment && requestLogContext.path.startsWith("/api/admin/dev/")) {
          const blockedResponse = errorResponse(API_ERROR_CODE.NOT_FOUND, "Not found.", {
            status: 404,
          });
          ensureDefaultApiCachePolicy(blockedResponse);
          attachRequestIdHeader(blockedResponse, requestId);
          applyHttpPolicyHeaders(blockedResponse, request);
          logWarn("api.request.blocked.dev_endpoint", {
            ...requestLogContext,
            status: blockedResponse.status,
            durationMs: Date.now() - startedAt,
          });
          return blockedResponse;
        }

        try {
          assertAdminIpAllowed(request);
        } catch (error) {
          const blockedResponse = handleApiError(error);
          ensureDefaultApiCachePolicy(blockedResponse);
          attachRequestIdHeader(blockedResponse, requestId);
          applyHttpPolicyHeaders(blockedResponse, request);
          logWarn("api.request.blocked.admin_ip", {
            ...requestLogContext,
            status: blockedResponse.status,
            durationMs: Date.now() - startedAt,
          });
          return blockedResponse;
        }

        const rateLimitDecision = await evaluateRateLimit(request);

        if (rateLimitDecision && !rateLimitDecision.allowed) {
          await writeAuditLog({
            action: AuditAction.SECURITY_RATE_LIMIT_BLOCK,
            actorRole: "reader",
            targetType: "RateLimit",
            targetId: rateLimitDecision.scope,
            message: "Rate limit blocked request.",
            meta: {
              scope: rateLimitDecision.scope,
              limit: rateLimitDecision.limit,
              count: rateLimitDecision.count,
              method: request.method,
              path: requestLogContext.path,
            },
            requestContext,
          });

          const limitedResponse = errorResponse(
            API_ERROR_CODE.TOO_MANY_REQUESTS,
            "Rate limit exceeded. Please retry later.",
            { status: 429 },
          );
          ensureDefaultApiCachePolicy(limitedResponse);
          attachRequestIdHeader(limitedResponse, requestId);
          applyRateLimitHeaders(limitedResponse, rateLimitDecision);
          limitedResponse.headers.set("retry-after", String(rateLimitDecision.retryAfterSeconds));
          applyHttpPolicyHeaders(limitedResponse, request);

          logWarn("api.request.rate_limited", {
            ...requestLogContext,
            status: limitedResponse.status,
            durationMs: Date.now() - startedAt,
            rateLimitBucket: rateLimitDecision.scope,
          });

          return limitedResponse;
        }

        try {
          const response = await handler(request, context);
          ensureDefaultApiCachePolicy(response);
          attachRequestIdHeader(response, requestId);
          if (rateLimitDecision) {
            applyRateLimitHeaders(response, rateLimitDecision);
          }
          applyHttpPolicyHeaders(response, request);

          logInfo("api.request.success", {
            ...requestLogContext,
            status: response.status,
            durationMs: Date.now() - startedAt,
            rateLimitBucket: rateLimitDecision?.scope,
          });

          return response;
        } catch (error) {
          const response = handleApiError(error);
          ensureDefaultApiCachePolicy(response);
          attachRequestIdHeader(response, requestId);
          if (rateLimitDecision) {
            applyRateLimitHeaders(response, rateLimitDecision);
          }
          applyHttpPolicyHeaders(response, request);

          const apiErrorCode = error instanceof ApiError ? error.code : API_ERROR_CODE.INTERNAL;
          const apiErrorMessage =
            error instanceof ApiError ? error.message : "Internal server error";

          const errorLogMeta = {
            ...requestLogContext,
            status: response.status,
            errorCode: apiErrorCode,
            errorMessage: apiErrorMessage,
            errorName: error instanceof Error ? error.name : "UnknownError",
            durationMs: Date.now() - startedAt,
            rateLimitBucket: rateLimitDecision?.scope,
          };

          if (response.status >= 500) {
            captureException(error, {
              requestId,
              route: requestLogContext.path,
              method: requestLogContext.method,
              extra: {
                errorCode: apiErrorCode,
              },
            });
            logError("api.request.error", errorLogMeta);
          } else {
            logWarn("api.request.error", errorLogMeta);
          }

          return response;
        }
      },
    });
  };
}
