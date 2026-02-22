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
import { getMagazineShareMetaBySlug } from "@/repositories/magazines";

export const runtime = "nodejs";

const routeParamsSchema = z
  .object({
    slug: z.string().min(1),
  })
  .strict();

interface ShareMagazineRouteContext {
  params: Promise<{ slug: string }>;
}

export const GET = async (_request: Request, context: ShareMagazineRouteContext) => {
  const paramsResult = routeParamsSchema.safeParse(await context.params);
  const requestedSlug = paramsResult.success ? paramsResult.data.slug : "";
  const slug = sanitizeSlug(requestedSlug);
  const origins = resolveShareOrigins();
  const fallbackImage = origins.defaultOgImageUrl;

  if (!slug) {
    const html = buildNotFoundShareHtml({
      pageUrl: `${origins.shareOrigin}/share/magazines/${requestedSlug || ""}`,
      canonicalUrl: `${origins.webOrigin}/magazines`,
      imageUrl: fallbackImage,
      appOpenUrl: buildDeepLink("magazine", "home"),
      webOpenUrl: `${origins.webOrigin}/magazines`,
    });
    return shareHtmlResponse(html, {
      status: 404,
      cacheControl: "public, max-age=60, stale-while-revalidate=120",
    });
  }

  const magazine = await getMagazineShareMetaBySlug(slug);
  if (!magazine) {
    const html = buildNotFoundShareHtml({
      pageUrl: `${origins.shareOrigin}/share/magazines/${slug}`,
      canonicalUrl: `${origins.webOrigin}/magazines/${slug}`,
      imageUrl: fallbackImage,
      appOpenUrl: buildDeepLink("magazine", slug),
      webOpenUrl: `${origins.webOrigin}/magazines`,
    });
    return shareHtmlResponse(html, {
      status: 404,
      cacheControl: "public, max-age=60, stale-while-revalidate=120",
    });
  }

  const html = buildOgHtml({
    title: magazine.title,
    description: magazine.description,
    imageUrl: resolveAbsoluteUrl(magazine.imageUrl, origins.webOrigin, origins.defaultOgImageUrl),
    pageUrl: `${origins.shareOrigin}/share/magazines/${magazine.slug}`,
    canonicalUrl: `${origins.webOrigin}/magazines/${magazine.slug}`,
    appOpenUrl: buildDeepLink("magazine", magazine.slug),
    webOpenUrl: `${origins.webOrigin}/magazines/${magazine.slug}`,
    type: "website",
  });

  return shareHtmlResponse(html);
};
