import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { searchArticles, type ArticleCardDTO } from "../lib/api";
import { useOnlineStatus } from "../lib/network";
import { prefetchArticle } from "../lib/prefetch";
import { listSavedArticles } from "../offline/offlineStore";
import { SmartImage } from "./SmartImage";

interface SearchScreenProps {
  onBack: () => void;
  onOpenArticle?: (slug: string) => void;
}

interface SavedSearchItem {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  tags: string[];
  author: {
    slug: string;
    name: string;
  };
  cover?: {
    url: string;
    alt?: string;
  };
  savedAt: number;
}

function summarize(text: string, limit = 92) {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).trim()}...`;
}

function formatPublishedAt(iso: string) {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }

  return parsed.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function mapSavedItemsToSearch(items: Awaited<ReturnType<typeof listSavedArticles>>) {
  return items.map<SavedSearchItem>((item) => ({
    slug: item.slug,
    title: item.title,
    summary: item.dek ?? "",
    publishedAt: new Date(item.savedAt).toISOString(),
    tags: [],
    author: {
      slug: "offline",
      name: "Saved",
    },
    cover: item.cover,
    savedAt: item.savedAt,
  }));
}

function filterSaved(items: SavedSearchItem[], q: string) {
  const normalized = q.trim().toLowerCase();
  if (!normalized) {
    return items.slice(0, 40);
  }

  return items
    .filter((item) => {
      const title = item.title.toLowerCase();
      const summary = item.summary.toLowerCase();
      return title.includes(normalized) || summary.includes(normalized);
    })
    .slice(0, 40);
}

export function SearchScreen({ onBack, onOpenArticle }: SearchScreenProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [items, setItems] = useState<ArticleCardDTO[]>([]);
  const [offlineItems, setOfflineItems] = useState<SavedSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOnline = useOnlineStatus();
  const prefetchObserverRef = useRef<IntersectionObserver | null>(null);
  const observedCardRef = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    if (isOnline) {
      setOfflineItems([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void listSavedArticles()
      .then((saved) => {
        if (cancelled) return;
        setOfflineItems(mapSavedItemsToSearch(saved));
      })
      .catch(() => {
        if (cancelled) return;
        setError("오프라인 저장 글을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery]);

  useEffect(() => {
    if (!isOnline) {
      return;
    }

    if (debouncedQuery.length === 0) {
      setItems([]);
      setTotalPages(1);
      setError(null);
      setLoading(false);
      return;
    }

    if (debouncedQuery.length < 2) {
      setItems([]);
      setTotalPages(1);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void searchArticles({
      q: debouncedQuery,
      page,
      pageSize: 20,
      sort: "latest",
    })
      .then((response) => {
        if (cancelled) return;
        setItems(response.items);
        setTotalPages(Math.max(1, response.pageInfo.totalPages));
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        const message =
          caught instanceof Error ? caught.message : "검색 결과를 불러오지 못했습니다.";
        setError(message);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, isOnline, page]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const slug = entry.target.getAttribute("data-prefetch-slug");
          if (!slug) return;
          void prefetchArticle(slug);
          observer.unobserve(entry.target);
        });
      },
      {
        rootMargin: "120px 0px",
        threshold: 0.1,
      },
    );

    prefetchObserverRef.current = observer;
    observedCardRef.current.forEach((node) => {
      observer.observe(node);
    });

    return () => {
      observer.disconnect();
      prefetchObserverRef.current = null;
    };
  }, []);

  const bindCardRef = useCallback(
    (slug: string) => (node: HTMLElement | null) => {
      const previous = observedCardRef.current.get(slug);
      if (previous && prefetchObserverRef.current) {
        prefetchObserverRef.current.unobserve(previous);
      }

      if (!node) {
        observedCardRef.current.delete(slug);
        return;
      }

      observedCardRef.current.set(slug, node);
      if (isOnline) {
        prefetchObserverRef.current?.observe(node);
      }
    },
    [isOnline],
  );

  const renderedItems = useMemo(() => {
    if (isOnline) {
      return items.map((item) => ({
        ...item,
        offlineSource: false,
      }));
    }

    return filterSaved(offlineItems, debouncedQuery).map((item) => ({
      ...item,
      offlineSource: true,
    }));
  }, [debouncedQuery, isOnline, items, offlineItems]);

  const emptyMessage = useMemo(() => {
    if (loading || error) {
      return null;
    }

    if (!isOnline) {
      if (offlineItems.length === 0) {
        return "오프라인 저장 글이 없습니다.";
      }
      if (debouncedQuery.length > 0 && renderedItems.length === 0) {
        return "저장된 글에서 검색 결과가 없습니다.";
      }
      return null;
    }

    if (debouncedQuery.length === 0) {
      return "검색어를 입력해 주세요.";
    }
    if (debouncedQuery.length < 2) {
      return "2글자 이상 입력해 주세요.";
    }
    if (renderedItems.length === 0) {
      return "검색 결과가 없습니다.";
    }
    return null;
  }, [debouncedQuery, error, isOnline, loading, offlineItems.length, renderedItems.length]);

  return (
    <div className="px-5 pb-24">
      <div className="sticky top-0 z-10 -mx-5 bg-[#131313]/95 px-5 pb-3 pt-4 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-[rgba(255,255,255,0.2)]"
            aria-label="뒤로 가기"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 12.66L3.33 8L8 3.33"
                stroke="white"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.33"
              />
              <path
                d="M12.66 8H3.33"
                stroke="white"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.33"
              />
            </svg>
          </button>
          <p className="font-['Cinzel:Regular',sans-serif] text-[24px] tracking-[2px] text-white">
            SEARCH
          </p>
          <span
            className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${
              isOnline
                ? "border-emerald-400/40 text-emerald-300/80"
                : "border-amber-400/40 text-amber-300/80"
            }`}
          >
            {isOnline ? "online" : "offline"}
          </span>
        </div>

        <div className="mt-4 flex h-[46px] items-center gap-2 rounded-[10px] bg-white/5 px-3">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M21 21L16.66 16.66"
              stroke="white"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.25"
            />
            <path
              d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z"
              stroke="white"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.25"
            />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={isOnline ? "검색어를 입력하세요" : "저장된 글 검색"}
            className="w-full bg-transparent font-['Noto_Sans_KR:Regular',sans-serif] text-[14px] text-white/80 placeholder:text-white/35 outline-none"
            aria-label="검색어"
            autoCapitalize="none"
            autoCorrect="off"
          />
          {searchQuery.length > 0 ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="rounded px-1 text-[11px] text-white/60"
              aria-label="검색어 지우기"
            >
              지우기
            </button>
          ) : null}
        </div>
        {!isOnline ? (
          <p className="mt-2 text-[11px] text-amber-200/75">
            오프라인 상태입니다. 저장된 글만 검색할 수 있습니다.
          </p>
        ) : null}
      </div>

      <div className="mt-6 space-y-3">
        {loading ? (
          <div className="space-y-3" aria-label="검색 로딩">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-[110px] animate-pulse rounded-[10px] border border-white/10 bg-white/[0.03]"
              />
            ))}
          </div>
        ) : null}
        {!loading && error ? (
          <p className="text-[12px] text-red-300/90">{error}</p>
        ) : null}
        {!loading && !error && emptyMessage ? (
          <p className="text-[12px] text-white/45">{emptyMessage}</p>
        ) : null}

        {!loading &&
          !error &&
          renderedItems.map((article) => (
            <article
              key={article.slug}
              data-prefetch-slug={article.slug}
              ref={bindCardRef(article.slug)}
              className="flex gap-3 rounded-[10px] border border-white/10 bg-white/[0.02] p-3"
              role="button"
              tabIndex={0}
              onClick={() => onOpenArticle?.(article.slug)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpenArticle?.(article.slug);
                }
              }}
              onMouseEnter={() => {
                if (isOnline) {
                  void prefetchArticle(article.slug);
                }
              }}
            >
              {article.cover ? (
                <SmartImage
                  src={article.cover.url}
                  alt={article.cover.alt ?? article.title}
                  width={84}
                  height={84}
                  className="h-[84px] w-[84px] flex-shrink-0 rounded-[6px] bg-black/30 object-cover"
                  sizes="84px"
                  preferOffline={!isOnline}
                />
              ) : (
                <div className="h-[84px] w-[84px] flex-shrink-0 rounded-[6px] bg-white/5" />
              )}
              <div className="min-w-0">
                <p className="font-['Cinzel:Regular',sans-serif] text-[18px] leading-[22px] text-white">
                  {article.title}
                </p>
                <p className="mt-1 text-[11px] text-white/45">
                  {article.author.name} · {formatPublishedAt(article.publishedAt)}
                </p>
                <p className="mt-2 text-[12px] leading-[18px] text-white/70">
                  {summarize(article.summary)}
                </p>
                {"offlineSource" in article && article.offlineSource ? (
                  <p className="mt-2 text-[10px] uppercase tracking-[0.12em] text-amber-200/70">
                    saved offline
                  </p>
                ) : null}
              </div>
            </article>
          ))}

        {!loading && !error && isOnline && debouncedQuery.length >= 2 && totalPages > 1 ? (
          <div className="mt-3 flex items-center justify-between rounded-[10px] border border-white/10 bg-white/[0.02] px-3 py-2">
            <button
              type="button"
              className="rounded border border-white/15 px-2 py-1 text-[11px] text-white/75 disabled:opacity-40"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
              aria-label="이전 페이지"
            >
              이전
            </button>
            <p className="text-[11px] text-white/55">
              {page} / {totalPages}
            </p>
            <button
              type="button"
              className="rounded border border-white/15 px-2 py-1 text-[11px] text-white/75 disabled:opacity-40"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={page >= totalPages}
              aria-label="다음 페이지"
            >
              다음
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
