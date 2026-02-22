import { z } from "zod";
import { getAuthContext } from "@/auth";
import { getArticleAccessMetaBySlug, getArticleBySlug } from "@/repositories/articles";
import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { dataResponse, errorResponse, withApiHandler } from "@/lib/api-response";
import {
  buildEtagFromValue,
  noStoreHeaders,
  notModifiedResponse,
  publicCacheHeaders,
  withEtagHeaders,
} from "@/lib/cacheHeaders";
import { validateAsyncParams } from "@/lib/validate";
import { getEntitlementForUser } from "@/services/entitlements";

export const runtime = "nodejs";

const articleSlugParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface ArticleRouteContext {
  params: Promise<{ slug: string }>;
}

function resolvePremiumTagSlug() {
  const value = process.env.PREMIUM_TAG_SLUG?.trim().toLowerCase();
  if (value) return value;
  return "premium";
}

function resolvePaywallHttpStatus() {
  const parsed = Number(process.env.PAYWALL_HTTP_STATUS);
  if (Number.isFinite(parsed) && parsed >= 400 && parsed < 600) {
    return Math.floor(parsed);
  }
  return 403;
}

function resolvePaywallErrorCode() {
  const value = process.env.PAYWALL_ERROR_CODE?.trim();
  if (value) return value;
  return API_ERROR_CODE.SUBSCRIPTION_REQUIRED;
}

export const GET = withApiHandler<ArticleRouteContext>(async (request, context) => {
  const { slug } = await validateAsyncParams(context.params, articleSlugParamsSchema);
  const accessMeta = await getArticleAccessMetaBySlug(slug, resolvePremiumTagSlug());

  if (!accessMeta) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${slug}`);
  }

  if (accessMeta.isPremium) {
    const auth = await getAuthContext(request);
    if (auth.authType !== "session" || !auth.user) {
      return errorResponse(
        resolvePaywallErrorCode() as typeof API_ERROR_CODE.SUBSCRIPTION_REQUIRED,
        "Subscription required to view this article.",
        {
          status: resolvePaywallHttpStatus(),
          headers: noStoreHeaders(),
        },
      );
    }

    const entitlement = await getEntitlementForUser(auth.user.id);
    if (!entitlement.active) {
      return errorResponse(
        resolvePaywallErrorCode() as typeof API_ERROR_CODE.SUBSCRIPTION_REQUIRED,
        "Subscription required to view this article.",
        {
          status: resolvePaywallHttpStatus(),
          headers: noStoreHeaders(),
        },
      );
    }
  }

  const article = await getArticleBySlug(slug);
  if (!article) {
    throw new ApiError(API_ERROR_CODE.NOT_FOUND, `Article not found: ${slug}`);
  }

  if (accessMeta.isPremium) {
    return dataResponse(article, {
      headers: noStoreHeaders(),
    });
  }

  const cacheHeaders = publicCacheHeaders({
    maxAgeSeconds: 300,
    staleWhileRevalidateSeconds: 600,
  });
  const etag = buildEtagFromValue({
    slug: article.slug,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt ?? null,
    blockCount: article.blocks.length,
  });

  const notModified = notModifiedResponse(request, cacheHeaders, etag);
  if (notModified) {
    return notModified;
  }

  return dataResponse(article, {
    headers: withEtagHeaders(cacheHeaders, etag),
  });
});
