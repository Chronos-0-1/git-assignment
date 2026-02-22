import {
  buildArticleDeepLink,
  buildArticleShareUrl,
  buildMagazineDeepLink,
  buildMagazineShareUrl,
} from "./share";

export function getArticleShareUrl(slug: string): string {
  return buildArticleShareUrl(slug);
}

export function getArticleDeepLink(slug: string): string {
  return buildArticleDeepLink(slug);
}

export function getMagazineShareUrl(slug: string): string {
  return buildMagazineShareUrl(slug);
}

export function getMagazineDeepLink(slug: string): string {
  return buildMagazineDeepLink(slug);
}
