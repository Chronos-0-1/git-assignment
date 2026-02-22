import { useEffect, useMemo, useState } from "react";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import {
  getMagazine,
  getMagazineCuration,
  type MagazineCurationSectionDTO,
} from "../lib/api";
import { prefetchArticle } from "../lib/prefetch";

interface MagazineScreenProps {
  slug: string;
  onOpenArticle?: (slug: string) => void;
}

interface CoverPlacement {
  x: number;
  y: number;
  zoom: number;
  textX?: number;
  textY?: number;
  textWidth?: number;
  textAlign?: "left" | "center" | "right";
  mediaType?: "image" | "video" | null;
  playbackMode?: "loop" | "intro_then_hold" | "intro_then_loop";
  holdMediaUrl?: string | null;
  holdMediaAlt?: string;
  holdMediaType?: "image" | "video" | null;
  holdX?: number;
  holdY?: number;
  holdZoom?: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizeCoverPlacement(input?: Partial<CoverPlacement> | null): CoverPlacement {
  const textWidth = clamp(Number(input?.textWidth ?? 84), 30, 100);
  const textAlign =
    input?.textAlign === "center"
      ? "center"
      : input?.textAlign === "right"
        ? "right"
        : "left";
  return {
    x: clamp(Number(input?.x ?? 50), 0, 100),
    y: clamp(Number(input?.y ?? 50), 0, 100),
    zoom: clamp(Number(input?.zoom ?? 1), 1, 2.5),
    textX: clamp(Number(input?.textX ?? 8), 0, Math.max(0, 100 - textWidth)),
    textY: clamp(Number(input?.textY ?? 70), 0, 100),
    textWidth,
    textAlign,
    mediaType:
      input?.mediaType === "video"
        ? "video"
        : input?.mediaType === "image"
          ? "image"
          : null,
    playbackMode:
      input?.playbackMode === "intro_then_hold"
        ? "intro_then_hold"
        : input?.playbackMode === "intro_then_loop"
          ? "intro_then_loop"
          : "loop",
    holdMediaUrl: input?.holdMediaUrl?.trim() || null,
    holdMediaAlt: input?.holdMediaAlt?.trim() || "",
    holdMediaType:
      input?.holdMediaType === "video"
        ? "video"
        : input?.holdMediaType === "image"
          ? "image"
          : null,
    holdX: clamp(Number(input?.holdX ?? 50), 0, 100),
    holdY: clamp(Number(input?.holdY ?? 50), 0, 100),
    holdZoom: clamp(Number(input?.holdZoom ?? 1), 1, 2.5),
  };
}

function isLikelyVideoUrl(input?: string | null) {
  if (!input) return false;
  return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(input);
}

export function MagazineScreen({ slug, onOpenArticle }: MagazineScreenProps) {
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [cover, setCover] = useState<{ url: string; alt: string; caption?: string; credit?: string } | null>(null);
  const [coverPlacement, setCoverPlacement] = useState<CoverPlacement | null>(null);
  const [coverIntroEnded, setCoverIntroEnded] = useState(false);
  const [sections, setSections] = useState<MagazineCurationSectionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    setLoading(true);
    setError(null);

    void Promise.all([
      getMagazine(slug).catch(() => null),
      getMagazineCuration(slug),
    ])
      .then(([magazine, curation]) => {
        if (cancelled) return;
        setTitle(curation.title ?? magazine?.title ?? slug);
        setSubtitle(magazine?.subtitle ?? null);
        setCover(magazine?.cover ?? null);
        setCoverPlacement(magazine?.coverPlacement ? normalizeCoverPlacement(magazine.coverPlacement) : null);
        setSections((curation.sections ?? []).filter((section) => section.items.length > 0));
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        const message =
          loadError instanceof Error ? loadError.message : "매거진을 불러오지 못했습니다.";
        setError(message);
        setCover(null);
        setSubtitle(null);
        setCoverPlacement(null);
        setSections([]);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    setCoverIntroEnded(false);
  }, [
    slug,
    cover?.url,
    coverPlacement?.playbackMode,
    coverPlacement?.holdMediaUrl,
  ]);

  const articleSlugsToPrefetch = useMemo(() => {
    return sections.flatMap((section) => section.items.map((item) => item.slug)).slice(0, 12);
  }, [sections]);

  useEffect(() => {
    articleSlugsToPrefetch.forEach((articleSlug) => {
      void prefetchArticle(articleSlug);
    });
  }, [articleSlugsToPrefetch]);

  const coverMode =
    coverPlacement?.playbackMode === "intro_then_hold"
      ? "intro_then_hold"
      : coverPlacement?.playbackMode === "intro_then_loop"
        ? "intro_then_loop"
        : "loop";
  const mainCoverUrl = cover?.url ?? null;
  const mainCoverIsVideo =
    coverPlacement?.mediaType === "video" || isLikelyVideoUrl(mainCoverUrl);
  const phaseMediaUrl = coverPlacement?.holdMediaUrl?.trim() || null;
  const phaseMediaIsVideo =
    coverPlacement?.holdMediaType === "video" || isLikelyVideoUrl(phaseMediaUrl);

  const introEnabled =
    coverMode === "intro_then_hold"
      ? Boolean(mainCoverUrl && mainCoverIsVideo && phaseMediaUrl)
      : coverMode === "intro_then_loop"
        ? Boolean(mainCoverUrl && mainCoverIsVideo && phaseMediaUrl && phaseMediaIsVideo)
        : false;
  const introActive = introEnabled && !coverIntroEnded;

  const activeMedia = (() => {
    if (introActive) {
      if (coverMode === "intro_then_hold") {
        return {
          url: mainCoverUrl,
          isVideo: mainCoverIsVideo,
          alt: cover?.alt || `${title || slug} cover`,
          x: coverPlacement?.x ?? 50,
          y: coverPlacement?.y ?? 50,
          zoom: coverPlacement?.zoom ?? 1,
          isIntro: true,
        };
      }
      return {
        url: phaseMediaUrl,
        isVideo: phaseMediaIsVideo,
        alt: coverPlacement?.holdMediaAlt || cover?.alt || `${title || slug} cover`,
        x: coverPlacement?.holdX ?? 50,
        y: coverPlacement?.holdY ?? 50,
        zoom: coverPlacement?.holdZoom ?? 1,
        isIntro: true,
      };
    }
    if (coverMode === "intro_then_hold") {
      return {
        url: phaseMediaUrl || mainCoverUrl,
        isVideo: isLikelyVideoUrl(phaseMediaUrl || mainCoverUrl),
        alt: coverPlacement?.holdMediaAlt || cover?.alt || `${title || slug} cover`,
        x: coverPlacement?.holdX ?? 50,
        y: coverPlacement?.holdY ?? 50,
        zoom: coverPlacement?.holdZoom ?? 1,
        isIntro: false,
      };
    }
    return {
      url: mainCoverUrl,
      isVideo: mainCoverIsVideo,
      alt: cover?.alt || `${title || slug} cover`,
      x: coverPlacement?.x ?? 50,
      y: coverPlacement?.y ?? 50,
      zoom: coverPlacement?.zoom ?? 1,
      isIntro: false,
    };
  })();
  const coverMediaStyle = {
    objectPosition: `${activeMedia.x}% ${activeMedia.y}%`,
    transform: `scale(${activeMedia.zoom})`,
    transformOrigin: `${activeMedia.x}% ${activeMedia.y}%`,
  } as const;
  const coverTextStyle = {
    left: `${coverPlacement?.textX ?? 8}%`,
    top: `${coverPlacement?.textY ?? 70}%`,
    width: `${coverPlacement?.textWidth ?? 84}%`,
    textAlign: coverPlacement?.textAlign ?? "left",
    transform: "translateY(-50%)",
  } as const;

  return (
    <div className="pb-28">
      {cover ? (
        <section className="px-5 pt-6">
          <div className="relative overflow-hidden rounded-[14px] border border-white/10 bg-black">
            {activeMedia.url ? (
              activeMedia.isVideo ? (
                <video
                  key={`cover:${slug}:${activeMedia.url}:${coverMode}:${activeMedia.isIntro ? "intro" : "main"}`}
                  src={activeMedia.url}
                  className="h-[54vh] min-h-[320px] w-full object-cover"
                  muted
                  playsInline
                  autoPlay
                  loop={!activeMedia.isIntro}
                  onEnded={
                    activeMedia.isIntro
                      ? () => {
                          setCoverIntroEnded(true);
                        }
                      : undefined
                  }
                  style={coverMediaStyle}
                />
              ) : (
                <ImageWithFallback
                  src={activeMedia.url}
                  alt={activeMedia.alt}
                  className="h-[54vh] min-h-[320px] w-full object-cover"
                  style={coverMediaStyle}
                />
              )
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/25 to-black/85" />
            <div className="absolute pointer-events-none px-1 py-1" style={coverTextStyle}>
              <p className="font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.24em] text-white/65">
                Cover
              </p>
              <h1 className="mt-2 font-['Playfair_Display',serif] text-[30px] leading-[34px] text-white">
                {title || slug}
              </h1>
              {subtitle ? (
                <p className="mt-2 text-[12px] leading-[18px] text-white/70">{subtitle}</p>
              ) : null}
            </div>
          </div>
        </section>
      ) : (
        <div className="px-5 pt-6">
          <p className="font-['Cinzel:Regular',sans-serif] text-[28px] leading-[30px] text-white">
            {title || slug}
          </p>
        </div>
      )}

      {loading ? (
        <div className="px-5 mt-5 space-y-3">
          <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
          <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
          <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
        </div>
      ) : null}

      {!loading && error ? (
        <p className="px-5 mt-4 font-['Inter:Regular',sans-serif] text-[12px] text-red-300/90">
          {error}
        </p>
      ) : null}

      {!loading && !error && sections.length === 0 ? (
        <p className="px-5 mt-4 font-['Inter:Regular',sans-serif] text-[12px] text-white/55">
          등록된 아티클이 없습니다.
        </p>
      ) : null}

      {!loading &&
        !error &&
        sections.map((section) => (
          <section key={section.section.key} className="px-5 mt-7">
            <h2 className="font-['Playfair_Display',serif] text-[20px] text-white">
              {section.section.title}
            </h2>
            {section.section.description ? (
              <p className="mt-1 text-[12px] text-white/50">{section.section.description}</p>
            ) : null}

            <div className="mt-3 space-y-2">
              {section.items.map((item, index) => (
                <button
                  key={item.slug}
                  type="button"
                  className="flex w-full items-center gap-3 rounded-[8px] border border-white/10 bg-white/[0.02] p-2 text-left"
                  onClick={() => onOpenArticle?.(item.slug)}
                  onMouseEnter={() => {
                    void prefetchArticle(item.slug);
                  }}
                  aria-label={`${item.title} 열기`}
                >
                  <div className="w-[34px] shrink-0 text-center">
                    <p className="font-['Playfair_Display',serif] text-[16px] text-white/75">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                  </div>
                  <div className="h-[56px] w-[56px] flex-shrink-0 overflow-hidden rounded-[5px] bg-white/5">
                    {item.cover ? (
                      <ImageWithFallback
                        src={item.cover.url}
                        alt={item.cover.alt}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/85">
                      {item.title}
                    </p>
                    <p className="mt-1 line-clamp-1 text-[11px] text-white/45">{item.summary}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
