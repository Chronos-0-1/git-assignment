import { z } from "zod";
import {
  buildDeepLink,
  buildNotFoundShareHtml,
  buildOgHtml,
  resolveAbsoluteUrl,
  resolveShareOrigins,
  sanitizeSlug,
  shareHtmlResponse,
} from "@/lib/shareHtml";
import { getArticleShareMetaBySlug } from "@/repositories/articles";

export const runtime = "nodejs";

const routeParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface ShareArticleRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = async (_request: Request, context: ShareArticleRouteContext) => {
  const paramsResult = routeParamsSchema.safeParse(await context.params);
  const requestedSlug = paramsResult.success ? paramsResult.data.slug : "";
  const slug = sanitizeSlug(requestedSlug);
  const origins = resolveShareOrigins();

  const shareUrl = `${origins.shareOrigin}/share/articles/${requestedSlug || ""}`;
  const canonicalUrl = slug
    ? `${origins.webOrigin}/articles/${slug}`
    : `${origins.webOrigin}/articles`;
  const fallbackImage = origins.defaultOgImageUrl;

  if (!slug) {
    const html = buildNotFoundShareHtml({
      pageUrl: shareUrl,
      canonicalUrl,
      imageUrl: fallbackImage,
      appOpenUrl: buildDeepLink("article", "home"),
      webOpenUrl: `${origins.webOrigin}/articles`,
    });
    return shareHtmlResponse(html, {
      status: 404,
      cacheControl: "public, max-age=60, stale-while-revalidate=120",
    });
  }

  const article = await getArticleShareMetaBySlug(slug);
  if (!article) {
    const html = buildNotFoundShareHtml({
      pageUrl: `${origins.shareOrigin}/share/articles/${slug}`,
      canonicalUrl: `${origins.webOrigin}/articles/${slug}`,
      imageUrl: fallbackImage,
      appOpenUrl: buildDeepLink("article", slug),
      webOpenUrl: `${origins.webOrigin}/articles`,
    });
    return shareHtmlResponse(html, {
      status: 404,
      cacheControl: "public, max-age=60, stale-while-revalidate=120",
    });
  }

  const html = buildOgHtml({
    title: article.title,
    description: article.description,
    imageUrl: resolveAbsoluteUrl(article.imageUrl, origins.webOrigin, origins.defaultOgImageUrl),
    pageUrl: `${origins.shareOrigin}/share/articles/${article.slug}`,
    canonicalUrl: `${origins.webOrigin}/articles/${article.slug}`,
    appOpenUrl: buildDeepLink("article", article.slug),
    webOpenUrl: `${origins.webOrigin}/articles/${article.slug}`,
    type: "article",
  });

  return shareHtmlResponse(html);
};
