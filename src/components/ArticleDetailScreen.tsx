import { useEffect, useMemo, useRef, useState } from "react";
import {
  getArticle,
  getArticles,
  getRelatedArticles,
  type ArticleDetailDTO,
  type ArticleCardDTO,
} from "../lib/api";
import { trackEvent } from "../lib/analytics";
import { useOnlineStatus, isLikelyNetworkError } from "../lib/network";
import { mark, measure } from "../lib/perf";
import { prefetchArticle } from "../lib/prefetch";
import {
  getLocalResumeProgress,
  resetReadingTelemetrySession,
  trackReadingComplete,
  trackReadingOpen,
  trackReadingProgress,
} from "../lib/personalization";
import { buildArticleShareUrl, shareUrl } from "../lib/share";
import {
  getSavedArticle,
  isSaved,
  removeSavedArticle,
  saveArticle,
} from "../offline/offlineStore";
import { useReadingSettings } from "../state/ReadingSettingsContext";
import { SmartImage } from "./SmartImage";
import { StickyScenesBlock, groupStickySceneBlocks } from "./StickyScenesBlock";

interface ArticleDetailScreenProps {
  slug: string;
}

function BlockView({
  block,
  preferOffline,
}: {
  block: ArticleDetailDTO["blocks"][number];
  preferOffline?: boolean;
}) {
  if (block.type === "heading") {
    const HeadingTag = `h${Math.max(1, Math.min(6, block.level))}` as const;
    return (
      <HeadingTag className="reading-heading mt-6 font-['Playfair_Display',serif] text-[24px] leading-[30px] text-white">
        {block.text}
      </HeadingTag>
    );
  }

  if (block.type === "paragraph") {
    return (
      <p className="reading-paragraph mt-4 font-['Noto_Sans_KR:Regular',sans-serif] text-[15px] leading-[1.9] text-white/86">
        {block.text}
      </p>
    );
  }

  if (block.type === "pullQuote") {
    return (
      <blockquote className="mt-8 border-l-2 border-white/30 pl-4">
        <p className="reading-pullquote font-['Tinos:Italic','Noto_Sans_KR:Regular',serif] italic text-[18px] leading-[1.65] text-white/92">
          {block.quote}
        </p>
        {block.attribution ? (
          <footer className="mt-3 font-['Inter:Regular',sans-serif] text-[12px] text-white/55">
            {block.attribution}
          </footer>
        ) : null}
      </blockquote>
    );
  }

  if (block.type === "note") {
    return (
      <aside className="mt-6 rounded-[10px] border border-white/15 bg-white/[0.04] px-4 py-3">
        <p className="reading-note font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[1.8] text-white/78">
          {block.text}
        </p>
      </aside>
    );
  }

  if (block.type === "figure") {
    return (
      <figure className="mt-8">
        <SmartImage
          src={block.figure.url}
          alt={block.figure.alt}
          className="w-full rounded-[8px] object-cover"
          width={1280}
          height={960}
          aspectRatio="4 / 3"
          sizes="(max-width: 420px) 100vw, 420px"
          preferOffline={preferOffline}
        />
        {(block.figure.caption || block.figure.credit) && (
          <figcaption className="reading-caption mt-2 font-['Inter:Regular',sans-serif] text-[11px] leading-[1.6] text-white/55">
            {block.figure.caption ? <span>{block.figure.caption}</span> : null}
            {block.figure.caption && block.figure.credit ? <span> · </span> : null}
            {block.figure.credit ? <span>{block.figure.credit}</span> : null}
          </figcaption>
        )}
      </figure>
    );
  }

  if (block.type === "threeEmbed") {
    return (
      <div className="mt-6 rounded-[10px] border border-white/15 bg-white/[0.03] px-4 py-3">
        <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70">
          3D Embed: {block.title ?? block.embedId}
        </p>
      </div>
    );
  }

  if (block.type === "stickyScene") {
    return null;
  }

  return (
    <div className="mt-6 rounded-[10px] border border-white/15 bg-white/[0.03] px-4 py-3">
      <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/70">
        Unsupported block
      </p>
    </div>
  );
}

function normalizeSlug(value: string) {
  return value.trim().toLowerCase();
}

function resolveScrollContainer(rootElement: HTMLElement | null) {
  let current = rootElement?.parentElement ?? null;
  while (current) {
    const overflowY = window.getComputedStyle(current).overflowY;
    if (overflowY === "auto" || overflowY === "scroll") {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

export function ArticleDetailScreen({ slug }: ArticleDetailScreenProps) {
  const { settings: readingSettings, resolved: readingSettingsResolved } = useReadingSettings();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [article, setArticle] = useState<ArticleDetailDTO | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [isOfflineContent, setIsOfflineContent] = useState(false);
  const [relatedItems, setRelatedItems] = useState<ArticleCardDTO[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [resumeProgress, setResumeProgress] = useState<number | null>(null);
  const [resumeConsumed, setResumeConsumed] = useState(false);
  const isOnline = useOnlineStatus();
  const articleRef = useRef<HTMLElement | null>(null);
  const openStartedAtRef = useRef<number>(performance.now());
  const hasTrackedViewRef = useRef(false);
  const reachedMilestonesRef = useRef<Set<number>>(new Set());
  const prefetchedNextRef = useRef<string | null>(null);
  const perfKeyRef = useRef<string>(`article:${slug}`);
  const lastProgressSentRef = useRef<number>(0);
  const lastProgressSentAtRef = useRef<number>(0);

  useEffect(() => {
    perfKeyRef.current = `article:${slug}`;
    openStartedAtRef.current = performance.now();
    hasTrackedViewRef.current = false;
    reachedMilestonesRef.current = new Set<number>();
    prefetchedNextRef.current = null;
    lastProgressSentRef.current = 0;
    lastProgressSentAtRef.current = 0;
    resetReadingTelemetrySession(slug);
    mark(`${perfKeyRef.current}:start`);
    setResumeConsumed(false);
    setResumeProgress(getLocalResumeProgress(slug));
  }, [slug]);

  useEffect(() => {
    if (!slug) {
      setSaved(false);
      return;
    }

    let cancelled = false;

    void isSaved(slug)
      .then((value) => {
        if (cancelled) return;
        setSaved(value);
      })
      .catch(() => {
        if (cancelled) return;
        setSaved(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!slug) {
      setArticle(null);
      setError("유효한 글 경로가 아닙니다.");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadSaved = async (targetSlug: string) => {
      const savedArticle = await getSavedArticle(targetSlug);
      if (cancelled) return;

      if (savedArticle) {
        setArticle(savedArticle);
        setIsOfflineContent(true);
        setError(null);
      } else {
        setArticle(null);
        setIsOfflineContent(false);
        setError("오프라인 상태에서는 저장된 글만 열 수 있어요.");
      }
    };

    const run = async () => {
      setLoading(true);
      setError(null);
      setShareFeedback(null);
      setSaveFeedback(null);

      if (!isOnline) {
        await loadSaved(slug);
        if (!cancelled) {
          setLoading(false);
        }
        return;
      }

      try {
        const data = await getArticle(slug);
        if (cancelled) return;
        setArticle(data);
        setIsOfflineContent(false);
      } catch (err: unknown) {
        if (cancelled) return;

        if (isLikelyNetworkError(err)) {
          await loadSaved(slug);
          return;
        }

        const message = err instanceof Error ? err.message : "Article load failed.";
        setError(message);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!slug || !isOnline) {
      return;
    }

    const currentSlug = article?.slug ? normalizeSlug(article.slug) : null;
    const targetSlug = normalizeSlug(slug);

    if (currentSlug !== targetSlug) {
      return;
    }

    if (!isOfflineContent && !error) {
      return;
    }

    let cancelled = false;

    void getArticle(slug)
      .then((data) => {
        if (cancelled) return;
        setArticle(data);
        setIsOfflineContent(false);
        setError(null);
      })
      .catch(() => {
        // Keep current content and avoid flashing while network is unstable.
      });

    return () => {
      cancelled = true;
    };
  }, [article?.slug, error, isOfflineContent, isOnline, slug]);

  useEffect(() => {
    if (loading || error || !article || hasTrackedViewRef.current) {
      return;
    }

    hasTrackedViewRef.current = true;
    mark(`${perfKeyRef.current}:render`);
    const measuredMs = measure(
      `${perfKeyRef.current}:open_to_first_render`,
      `${perfKeyRef.current}:start`,
      `${perfKeyRef.current}:render`,
    );
    const firstRenderMs =
      measuredMs ?? Math.max(0, Math.round(performance.now() - openStartedAtRef.current));
    void trackEvent("article_open", { slug: article.slug });
    void trackEvent("article_view", { slug: article.slug });
    void trackEvent("article_open_to_first_render_ms", {
      slug: article.slug,
      valueMs: firstRenderMs,
    });
    void trackReadingOpen(article.slug);
  }, [article, error, isOfflineContent, loading]);

  useEffect(() => {
    if (!article || isOfflineContent) {
      setRelatedItems([]);
      return;
    }

    const currentSlug = normalizeSlug(article.slug);
    if (prefetchedNextRef.current === currentSlug) {
      return;
    }

    prefetchedNextRef.current = currentSlug;

    let cancelled = false;
    const magazineSlug = article.magazine?.slug;

    if (!magazineSlug) {
      return;
    }

    void getArticles({
      magazine: magazineSlug,
      page: 1,
      pageSize: 8,
      sort: "newest",
    })
      .then((response) => {
        if (cancelled) return;

        const next = response.items.find(
          (item) => normalizeSlug(item.slug) !== currentSlug,
        );

        if (next) {
          void prefetchArticle(next.slug);
        }
      })
      .catch(() => {
        // Prefetch is best-effort and must never interrupt article reading.
      });

    return () => {
      cancelled = true;
    };
  }, [article, isOfflineContent]);

  useEffect(() => {
    if (!article || isOfflineContent) {
      setRelatedItems([]);
      setRelatedLoading(false);
      return;
    }

    let cancelled = false;
    setRelatedLoading(true);

    void getRelatedArticles(article.slug, 6)
      .then((items) => {
        if (cancelled) return;
        setRelatedItems(items);
      })
      .catch(() => {
        if (cancelled) return;
        setRelatedItems([]);
      })
      .finally(() => {
        if (cancelled) return;
        setRelatedLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [article, isOfflineContent]);

  useEffect(() => {
    if (loading || error || !article) {
      return;
    }

    const milestones = [25, 50, 90] as const;
    const rootElement = articleRef.current;
    const scrollContainer = resolveScrollContainer(rootElement);
    let frame = 0;

    const readProgress = () => {
      const maxScroll = scrollContainer
        ? scrollContainer.scrollHeight - scrollContainer.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;
      const currentScroll = scrollContainer
        ? scrollContainer.scrollTop
        : window.scrollY || document.documentElement.scrollTop || 0;
      const progressPercent =
        maxScroll > 0 ? Math.max(0, Math.min(100, (currentScroll / maxScroll) * 100)) : 100;
      const normalizedProgress = Math.max(0, Math.min(1, progressPercent / 100));
      const nowMs = Date.now();

      if (
        normalizedProgress > 0 &&
        normalizedProgress < 0.98 &&
        !isOfflineContent &&
        (normalizedProgress - lastProgressSentRef.current >= 0.05 ||
          nowMs - lastProgressSentAtRef.current >= 15_000)
      ) {
        lastProgressSentRef.current = normalizedProgress;
        lastProgressSentAtRef.current = nowMs;
        void trackReadingProgress(
          article.slug,
          normalizedProgress,
          Math.max(0, Math.round(performance.now() - openStartedAtRef.current)),
        );
      }

      milestones.forEach((milestone) => {
        if (progressPercent < milestone || reachedMilestonesRef.current.has(milestone)) {
          return;
        }
        reachedMilestonesRef.current.add(milestone);
        void trackEvent(`article_read_${milestone}`, {
          slug: article.slug,
          progress: milestone / 100,
        });
        if (milestone === 90) {
          void trackReadingComplete(
            article.slug,
            Math.max(0, Math.round(performance.now() - openStartedAtRef.current)),
          );
        }
      });
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        readProgress();
      });
    };

    const target: HTMLElement | Window = scrollContainer ?? window;
    target.addEventListener("scroll", onScroll, { passive: true });
    readProgress();

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
      target.removeEventListener("scroll", onScroll);
    };
  }, [article, error, loading]);

  const publishedLabel = useMemo(() => {
    if (!article) return "";
    const value = new Date(article.publishedAt);
    if (Number.isNaN(value.getTime())) return "";
    return value.toLocaleDateString("ko-KR");
  }, [article]);

  const articleRenderSegments = useMemo(
    () => (article ? groupStickySceneBlocks(article.blocks) : []),
    [article],
  );
  const hasOnlyStickyScenes = useMemo(() => {
    if (!article || article.blocks.length === 0) return false;
    return article.blocks.every((block) => block.type === "stickyScene");
  }, [article]);

  const handleShare = async () => {
    if (!article) return;

    try {
      const result = await shareUrl({
        title: article.title,
        text: article.summary,
        url: buildArticleShareUrl(article.slug),
      });

      if (result === "copied") {
        setShareFeedback("링크가 복사되었습니다.");
      } else if (result === "unsupported") {
        setShareFeedback("공유를 지원하지 않는 환경입니다.");
      } else {
        setShareFeedback(null);
      }
    } catch {
      setShareFeedback("공유를 완료하지 못했습니다.");
    }
  };

  const handleSaveToggle = async () => {
    if (!article || savePending) {
      return;
    }

    setSavePending(true);
    setSaveFeedback(null);

    try {
      if (saved) {
        await removeSavedArticle(article.slug);
        setSaved(false);
        setSaveFeedback("저장 해제되었습니다.");
      } else {
        await saveArticle(article, { cacheAssets: true });
        setSaved(true);
        setSaveFeedback("오프라인 저장 완료");
      }
    } catch {
      setSaveFeedback("저장 처리에 실패했습니다.");
    } finally {
      setSavePending(false);
    }
  };

  const handleResumeReading = () => {
    if (typeof resumeProgress !== "number" || resumeProgress <= 0) {
      return;
    }
    const container = resolveScrollContainer(articleRef.current);
    const maxScroll = container
      ? container.scrollHeight - container.clientHeight
      : document.documentElement.scrollHeight - window.innerHeight;
    const targetTop = Math.max(0, Math.min(maxScroll, Math.floor(maxScroll * resumeProgress)));

    if (container) {
      container.scrollTo({
        top: targetTop,
        behavior: readingSettingsResolved.reduceMotion ? "auto" : "smooth",
      });
    } else {
      window.scrollTo({
        top: targetTop,
        behavior: readingSettingsResolved.reduceMotion ? "auto" : "smooth",
      });
    }
    setResumeConsumed(true);
  };

  if (loading) {
    return (
      <div className="px-6 py-10 text-white/70">
        <p className="font-['Inter:Regular',sans-serif] text-[13px]">Article loading...</p>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="px-6 py-10">
        <p className="font-['Playfair_Display',serif] text-[28px] leading-[34px] text-white">
          글을 불러올 수 없습니다.
        </p>
        <p className="mt-4 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[13px] leading-[1.8] text-white/60">
          {error ?? "링크를 확인한 뒤 다시 시도해주세요."}
        </p>
      </div>
    );
  }

  if (hasOnlyStickyScenes) {
    return (
      <article ref={articleRef} className="reading-article pb-28">
        <section className="reading-body">
          {articleRenderSegments.map((segment, index) => {
            if (segment.kind === "stickyScenes") {
              return (
                <StickyScenesBlock
                  key={`sticky-scenes:${index}`}
                  scenes={segment.scenes}
                  preferOffline={isOfflineContent}
                  reducedMotion={readingSettingsResolved.reduceMotion}
                  panSpeedMultiplier={readingSettings.scenePanSpeed}
                />
              );
            }
            return (
              <BlockView
                key={`${segment.block.type}:${index}`}
                block={segment.block}
                preferOffline={isOfflineContent}
              />
            );
          })}
        </section>
        <div className="reading-content px-6 pt-5">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                void handleSaveToggle();
              }}
              className="rounded-[8px] border border-white/20 px-3 py-1.5 text-[11px] text-white/80 disabled:opacity-60"
              aria-label={saved ? "저장 해제" : "오프라인 저장"}
              disabled={savePending}
            >
              {savePending ? "처리 중" : saved ? "저장됨" : "저장"}
            </button>
            <button
              type="button"
              onClick={() => {
                void handleShare();
              }}
              className="rounded-[8px] border border-white/20 px-3 py-1.5 text-[11px] text-white/80"
              aria-label="아티클 공유"
            >
              공유
            </button>
          </div>
          {shareFeedback ? (
            <p className="reading-feedback mt-2 text-[11px] text-white/55">{shareFeedback}</p>
          ) : null}
          {saveFeedback ? (
            <p className="reading-feedback mt-1 text-[11px] text-white/55">{saveFeedback}</p>
          ) : null}
          <p className="reading-meta mt-3 font-['Inter:Regular',sans-serif] text-[11px] text-white/45">
            {article.author.name}
            {publishedLabel ? ` · ${publishedLabel}` : ""}
          </p>
          {!resumeConsumed &&
          typeof resumeProgress === "number" &&
          resumeProgress >= 0.15 &&
          resumeProgress < 0.98 ? (
            <button
              type="button"
              className="mt-4 rounded-[8px] border border-white/20 px-3 py-2 text-[12px] text-white/80"
              onClick={handleResumeReading}
            >
              이어서 읽기 ({Math.round(resumeProgress * 100)}%)
            </button>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <article ref={articleRef} className="reading-article px-6 pb-28 pt-8">
      <div className="flex items-center justify-between">
        <p className="font-['Inter:Regular',sans-serif] text-[11px] uppercase tracking-[0.16em] text-white/45">
          Article
        </p>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${
            isOfflineContent
              ? "border-amber-400/40 text-amber-300/85"
              : "border-emerald-400/40 text-emerald-300/85"
          }`}
        >
          {isOfflineContent ? "offline content" : "online"}
        </span>
      </div>
      <h1 className="mt-3 font-['Playfair_Display',serif] text-[34px] leading-[38px] text-white">
        {article.title}
      </h1>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            void handleSaveToggle();
          }}
          className="rounded-[8px] border border-white/20 px-3 py-1.5 text-[11px] text-white/80 disabled:opacity-60"
          aria-label={saved ? "저장 해제" : "오프라인 저장"}
          disabled={savePending}
        >
          {savePending ? "처리 중" : saved ? "저장됨" : "저장"}
        </button>
        <button
          type="button"
          onClick={() => {
            void handleShare();
          }}
          className="rounded-[8px] border border-white/20 px-3 py-1.5 text-[11px] text-white/80"
          aria-label="아티클 공유"
        >
          공유
        </button>
      </div>
      <div className="reading-content">
        {shareFeedback ? (
          <p className="reading-feedback mt-2 text-[11px] text-white/55">{shareFeedback}</p>
        ) : null}
        {saveFeedback ? (
          <p className="reading-feedback mt-1 text-[11px] text-white/55">{saveFeedback}</p>
        ) : null}
        <p className="reading-summary mt-3 font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[14px] leading-[1.8] text-white/72">
          {article.summary}
        </p>
        <p className="reading-meta mt-4 font-['Inter:Regular',sans-serif] text-[11px] text-white/45">
          {article.author.name}
          {publishedLabel ? ` · ${publishedLabel}` : ""}
        </p>
        {!resumeConsumed &&
        typeof resumeProgress === "number" &&
        resumeProgress >= 0.15 &&
        resumeProgress < 0.98 ? (
          <button
            type="button"
            className="mt-4 rounded-[8px] border border-white/20 px-3 py-2 text-[12px] text-white/80"
            onClick={handleResumeReading}
          >
            이어서 읽기 ({Math.round(resumeProgress * 100)}%)
          </button>
        ) : null}

        {article.cover ? (
          <figure className="mt-8">
            <SmartImage
              src={article.cover.url}
              alt={article.cover.alt}
              className="w-full rounded-[10px] object-cover"
              width={1280}
              height={800}
              priority
              aspectRatio="16 / 10"
              sizes="(max-width: 420px) 100vw, 420px"
              preferOffline={isOfflineContent}
            />
          </figure>
        ) : null}

        <section className="reading-body mt-8">
          {articleRenderSegments.map((segment, index) => {
            if (segment.kind === "stickyScenes") {
              return (
                <StickyScenesBlock
                  key={`sticky-scenes:${index}`}
                  scenes={segment.scenes}
                  preferOffline={isOfflineContent}
                  reducedMotion={readingSettingsResolved.reduceMotion}
                  panSpeedMultiplier={readingSettings.scenePanSpeed}
                />
              );
            }

            return (
              <BlockView
                key={`${segment.block.type}:${index}`}
                block={segment.block}
                preferOffline={isOfflineContent}
              />
            );
          })}
        </section>
      </div>

      {!isOfflineContent ? (
        <section className="mt-14 border-t border-white/10 pt-7">
          <h2 className="font-['Cinzel:Regular',sans-serif] text-[20px] tracking-[1px] text-white">
            Related
          </h2>
          {relatedLoading ? (
            <div className="mt-4 space-y-3">
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.02]" />
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.02]" />
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.02]" />
            </div>
          ) : null}

          {!relatedLoading && relatedItems.length > 0 ? (
            <div className="mt-4 space-y-3">
              {relatedItems.map((item) => (
                <article
                  key={item.slug}
                  className="flex gap-3 rounded-[10px] border border-white/10 bg-white/[0.02] p-3"
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    window.history.pushState(null, "", `/articles/${item.slug}`);
                    window.dispatchEvent(new PopStateEvent("popstate"));
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      window.history.pushState(null, "", `/articles/${item.slug}`);
                      window.dispatchEvent(new PopStateEvent("popstate"));
                    }
                  }}
                  onMouseEnter={() => {
                    void prefetchArticle(item.slug);
                  }}
                >
                  {item.cover ? (
                    <SmartImage
                      src={item.cover.url}
                      alt={item.cover.alt}
                      width={84}
                      height={84}
                      className="h-[84px] w-[84px] flex-shrink-0 rounded-[6px] bg-black/25 object-cover"
                      sizes="84px"
                    />
                  ) : (
                    <div className="h-[84px] w-[84px] flex-shrink-0 rounded-[6px] bg-white/5" />
                  )}
                  <div className="min-w-0">
                    <p className="font-['Playfair_Display',serif] text-[18px] leading-[22px] text-white">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[11px] text-white/45">{item.author.name}</p>
                    <p className="mt-2 text-[12px] leading-[18px] text-white/70">
                      {item.summary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </article>
  );
}
