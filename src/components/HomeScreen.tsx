import React, { useEffect, useState } from "react";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import {
  getContinueReading,
  getArticles,
  getMagazineCuration,
  getMagazines,
  getRecommendations,
  type ArticleCardDTO,
  type ContinueReadingItemDTO,
  type MagazineCurationSectionDTO,
} from "../lib/api";
import { prefetchArticle } from "../lib/prefetch";

const heroSlides = [
  {
    image: "https://images.unsplash.com/photo-1675794211124-44532df8c3ee?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    label: "Current Issue",
    title: "VOL. 05",
    subtitle: "The Silence of Perspective",
  },
  {
    image: "https://images.unsplash.com/photo-1767066972646-840213f874e3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    label: "Featured",
    title: "NOIR",
    subtitle: "느와르의 언어",
  },
  {
    image: "https://images.unsplash.com/photo-1603207757545-de4fffdb404c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    label: "Special",
    title: "VOL. 04",
    subtitle: "Beyond the Frame",
  },
];

const categories = [
  { name: "Cinema", image: "https://images.unsplash.com/photo-1634826833404-b51e7ddcc3b0?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=400" },
  { name: "Art", image: "https://images.unsplash.com/photo-1765706836044-c8159f89ef3e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=400" },
  { name: "Music", image: "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=400" },
  { name: "Arch", image: "https://images.unsplash.com/photo-1695067440629-b5e513976100?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=400" },
];

interface HomeScreenProps {
  onCategoryClick?: (cat: string) => void;
  onOpenArticle?: (slug: string) => void;
  personalizationEnabled?: boolean;
  continueRefreshKey?: number;
}

export function HomeScreen({
  onCategoryClick,
  onOpenArticle,
  personalizationEnabled = true,
  continueRefreshKey = 0,
}: HomeScreenProps) {
  const [currentSlide, setCurrentSlide] = useState(1);
  const [trendingArticles, setTrendingArticles] = useState<ArticleCardDTO[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [trendingError, setTrendingError] = useState<string | null>(null);
  const [curationSections, setCurationSections] = useState<MagazineCurationSectionDTO[]>([]);
  const [curationLoading, setCurationLoading] = useState(true);
  const [curationError, setCurationError] = useState<string | null>(null);
  const [curationMagazineTitle, setCurationMagazineTitle] = useState<string>("");
  const [forYouItems, setForYouItems] = useState<ArticleCardDTO[]>([]);
  const [forYouLoading, setForYouLoading] = useState(false);
  const [continueItems, setContinueItems] = useState<ContinueReadingItemDTO[]>([]);
  const [continueLoading, setContinueLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setTrendingLoading(true);
    setTrendingError(null);

    void getArticles({ sort: "newest", page: 1, pageSize: 3 })
      .then((response) => {
        if (cancelled) return;
        setTrendingArticles(response.items);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Failed to load trending.";
        setTrendingError(message);
      })
      .finally(() => {
        if (cancelled) return;
        setTrendingLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (trendingArticles.length === 0) return;
    const slugs = trendingArticles.slice(0, 3).map((article) => article.slug);
    slugs.forEach((slug) => {
      void prefetchArticle(slug);
    });
  }, [trendingArticles]);

  useEffect(() => {
    let cancelled = false;

    setCurationLoading(true);
    setCurationError(null);

    void getMagazines()
      .then(async (response) => {
        if (cancelled) return;
        const targetMagazine =
          response.items.find((magazine) => magazine.featured) ?? response.items[0];
        if (!targetMagazine) {
          setCurationMagazineTitle("");
          setCurationSections([]);
          return;
        }

        const curation = await getMagazineCuration(targetMagazine.slug);
        if (cancelled) return;
        setCurationMagazineTitle(curation.title ?? targetMagazine.title);
        setCurationSections(curation.sections ?? []);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setCurationSections([]);
        const message = error instanceof Error ? error.message : "큐레이션을 불러오지 못했습니다.";
        setCurationError(message);
      })
      .finally(() => {
        if (cancelled) return;
        setCurationLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (curationSections.length === 0) return;
    const slugs = curationSections
      .flatMap((section) => section.items)
      .slice(0, 8)
      .map((item) => item.slug);

    slugs.forEach((slug) => {
      void prefetchArticle(slug);
    });
  }, [curationSections]);

  useEffect(() => {
    if (!personalizationEnabled) {
      setContinueItems([]);
      setContinueLoading(false);
      return;
    }

    let cancelled = false;
    setContinueLoading(true);

    void getContinueReading(10)
      .then((items) => {
        if (cancelled) return;
        setContinueItems(items);
      })
      .catch(() => {
        if (cancelled) return;
        setContinueItems([]);
      })
      .finally(() => {
        if (cancelled) return;
        setContinueLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [continueRefreshKey, personalizationEnabled]);

  useEffect(() => {
    if (continueItems.length === 0) return;
    continueItems.slice(0, 6).forEach((item) => {
      void prefetchArticle(item.article.slug);
    });
  }, [continueItems]);

  useEffect(() => {
    if (!personalizationEnabled) {
      setForYouItems([]);
      setForYouLoading(false);
      return;
    }

    let cancelled = false;
    setForYouLoading(true);

    void getRecommendations(10)
      .then((items) => {
        if (cancelled) return;
        setForYouItems(items);
      })
      .catch(() => {
        if (cancelled) return;
        setForYouItems([]);
      })
      .finally(() => {
        if (cancelled) return;
        setForYouLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [personalizationEnabled]);

  useEffect(() => {
    if (forYouItems.length === 0) return;
    forYouItems.slice(0, 6).forEach((article) => {
      void prefetchArticle(article.slug);
    });
  }, [forYouItems]);

  return (
    <div className="pb-24">
      {/* Hero Carousel */}
      <div className="relative h-[320px] overflow-hidden">
        <div className="flex items-center justify-center h-full relative">
          {heroSlides.map((slide, i) => {
            const isActive = i === currentSlide;
            const offset = i - currentSlide;
            return (
              <div
                key={i}
                className="absolute transition-all duration-500 ease-out rounded-md overflow-hidden cursor-pointer"
                style={{
                  width: isActive ? 200 : 172,
                  height: isActive ? 267 : 233,
                  transform: `translateX(${offset * 145}px) scale(${isActive ? 1 : 0.85})`,
                  opacity: isActive ? 1 : 0.5,
                  zIndex: isActive ? 10 : 5,
                }}
                onClick={() => setCurrentSlide(i)}
              >
                <ImageWithFallback
                  src={slide.image}
                  alt={slide.title}
                  className="w-full h-full object-cover"
                  loading={isActive ? "eager" : "lazy"}
                  fetchPriority={isActive ? "high" : "auto"}
                />
                {isActive && (
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 to-transparent">
                    <p className="font-['Montserrat:Regular',sans-serif] text-[6px] text-white/60 tracking-[0.6px] uppercase">{slide.label}</p>
                    <p className="font-['Cinzel:Regular',sans-serif] text-[17px] text-white leading-[19px]">{slide.title}</p>
                    <p className="font-['Montserrat:Regular',sans-serif] text-[7px] text-white/80 tracking-[0.17px]">{slide.subtitle}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* Dots */}
        <div className="flex items-center justify-center gap-1 mt-2">
          {heroSlides.map((_, i) => (
            <div
              key={i}
              className={`w-1 h-1 rounded-full ${i === currentSlide ? "bg-white" : "bg-white/40"}`}
              onClick={() => setCurrentSlide(i)}
            />
          ))}
        </div>
      </div>

      {/* Category Section */}
      <div className="px-5 mt-8">
        <div className="border-b border-[rgba(255,255,255,0.1)] pb-3">
          <p className="font-['Cinzel:Regular',sans-serif] text-[24px] text-white tracking-[-1px] leading-[32px]">Category</p>
          <div className="flex items-center gap-1 mt-1">
            {["영화", "미술", "문학", "건축"].map((cat, i) => (
              <React.Fragment key={cat}>
                <span className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/80">{cat}</span>
                {i < 3 && <span className="font-['Tinos:Bold_Italic',sans-serif] text-[16px] text-white/60">/</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="flex gap-4 mt-5 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.name}
              className="flex-shrink-0 w-[128px] h-[168px] relative rounded-[5px] overflow-hidden"
              onClick={() => onCategoryClick?.(cat.name)}
            >
              <ImageWithFallback src={cat.image} alt={cat.name} className="w-full h-full object-cover opacity-60" />
              <div className="absolute inset-0 flex items-end justify-center pb-8">
                <p className="font-['Cinzel:Regular',sans-serif] text-[18px] text-white tracking-[1.4px] uppercase text-center">{cat.name}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Trending Section */}
      <div className="mt-8 bg-[#0a0a0a] py-8">
        <div className="px-5">
          <p className="font-['Cinzel:Regular',sans-serif] text-[24px] text-white tracking-[-1px]">TRENDING</p>
          <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/40 mt-1">이번주의 인기글을 엄선하였습니다.</p>
        </div>
        <div className="px-5 mt-6 relative">
          <div className="w-[300px] h-[395px] mx-auto rounded-sm overflow-hidden relative">
            <ImageWithFallback
              src="https://images.unsplash.com/photo-1737041676942-d288302b9bcd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
              alt="Cinema & Photo"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-10 left-3 shadow-md">
              <p className="font-['Cinzel:Regular',sans-serif] text-[20px] text-[#050505] tracking-[-0.95px]">Cinema & Photo</p>
              <p className="font-['Tinos:Italic',sans-serif] italic text-[12px] text-[#050505]/50">By Juno Frost</p>
            </div>
          </div>
        </div>
        <div className="px-5 mt-6 flex gap-10">
          <div>
            <p className="font-['Cinzel:Regular',sans-serif] text-[24px] text-white tracking-[0.35px]">2026 Feb</p>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex items-center justify-center w-[78px] h-[48px] rounded-full border border-[rgba(255,255,255,0.2)]">
                <svg width="29" height="15" viewBox="0 0 29 15" fill="none">
                  <path d="M8 14L1 7.4L8 0.8" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
                  <path d="M28 8L2 8" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
                </svg>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            {trendingLoading && (
              <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/50">Loading...</p>
            )}
            {trendingError && !trendingLoading && (
              <p className="font-['Inter:Regular',sans-serif] text-[12px] text-red-300/90">{trendingError}</p>
            )}
            {!trendingLoading &&
              !trendingError &&
              trendingArticles.map((article, index) => (
                <div key={article.slug} className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    className="text-left"
                    onClick={() => onOpenArticle?.(article.slug)}
                    onMouseEnter={() => {
                      void prefetchArticle(article.slug);
                    }}
                    aria-label={`${article.title} 열기`}
                  >
                    <p className="font-['Tinos:Regular',sans-serif] text-[16px] text-white">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                    <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[14px] text-white/70">
                      {article.title}
                    </p>
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Curation Section */}
      <div className="mt-10 bg-[#090909] py-8">
        <div className="px-5">
          <p className="font-['Cinzel:Regular',sans-serif] text-[22px] text-white tracking-[-0.8px]">
            Curation
          </p>
          <p className="mt-1 font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/45">
            {curationMagazineTitle ? `${curationMagazineTitle} 에디터 픽` : "에디터 픽 섹션"}
          </p>
        </div>

        {curationLoading ? (
          <div className="px-5 mt-4 space-y-3">
            <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
            <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
          </div>
        ) : null}

        {!curationLoading && curationError ? (
          <p className="px-5 mt-4 font-['Inter:Regular',sans-serif] text-[12px] text-red-300/90">
            {curationError}
          </p>
        ) : null}

        {!curationLoading &&
          !curationError &&
          curationSections
            .filter((section) => section.items.length > 0)
            .map((section) => {
              const layout = section.layout ?? "list";
              return (
                <section key={section.section.key} className="px-5 mt-7">
                  <h3 className="font-['Playfair_Display',serif] text-[20px] text-white">
                    {section.section.title}
                  </h3>
                  {section.section.description ? (
                    <p className="mt-1 text-[12px] text-white/50">{section.section.description}</p>
                  ) : null}

                  {layout === "grid" ? (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {section.items.map((item) => (
                        <button
                          key={item.slug}
                          type="button"
                          className="text-left"
                          onClick={() => onOpenArticle?.(item.slug)}
                          onMouseEnter={() => {
                            void prefetchArticle(item.slug);
                          }}
                          aria-label={`${item.title} 열기`}
                        >
                          <div className="h-[120px] overflow-hidden rounded-[6px] bg-white/5">
                            {item.cover ? (
                              <ImageWithFallback
                                src={item.cover.url}
                                alt={item.cover.alt}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/85">
                            {item.title}
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : layout === "carousel" ? (
                    <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
                      {section.items.map((item) => (
                        <button
                          key={item.slug}
                          type="button"
                          className="w-[220px] flex-shrink-0 text-left"
                          onClick={() => onOpenArticle?.(item.slug)}
                          onMouseEnter={() => {
                            void prefetchArticle(item.slug);
                          }}
                          aria-label={`${item.title} 열기`}
                        >
                          <div className="h-[130px] overflow-hidden rounded-[6px] bg-white/5">
                            {item.cover ? (
                              <ImageWithFallback
                                src={item.cover.url}
                                alt={item.cover.alt}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/85">
                            {item.title}
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {section.items.map((item) => (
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
                  )}
                </section>
              );
            })}
      </div>

      {personalizationEnabled && (continueLoading || continueItems.length > 0) ? (
        <section className="mt-10 px-5">
          <p className="font-['Cinzel:Regular',sans-serif] text-[22px] tracking-[1px] text-white">
            CONTINUE READING
          </p>
          <p className="mt-1 text-[12px] text-white/45">
            마지막으로 읽던 지점에서 다시 시작하세요.
          </p>

          {continueLoading ? (
            <div className="mt-4 space-y-3">
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {continueItems.map((item) => {
                const progressPercent = Math.max(
                  1,
                  Math.min(99, Math.round(item.progress * 100)),
                );
                return (
                  <button
                    key={item.article.slug}
                    type="button"
                    className="flex w-full items-center gap-3 rounded-[8px] border border-white/10 bg-white/[0.02] p-2 text-left"
                    onClick={() => onOpenArticle?.(item.article.slug)}
                    onMouseEnter={() => {
                      void prefetchArticle(item.article.slug);
                    }}
                    aria-label={`${item.article.title} 이어읽기`}
                  >
                    <div className="h-[56px] w-[56px] flex-shrink-0 overflow-hidden rounded-[5px] bg-white/5">
                      {item.article.cover ? (
                        <ImageWithFallback
                          src={item.article.cover.url}
                          alt={item.article.cover.alt}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/85">
                        {item.article.title}
                      </p>
                      <p className="mt-1 line-clamp-1 text-[11px] text-white/45">
                        {item.article.summary}
                      </p>
                    </div>
                    <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px] text-white/70">
                      {progressPercent}%
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {personalizationEnabled && (forYouLoading || forYouItems.length > 0) ? (
        <section className="mt-10 px-5">
          <p className="font-['Cinzel:Regular',sans-serif] text-[22px] tracking-[1px] text-white">
            FOR YOU
          </p>
          <p className="mt-1 text-[12px] text-white/45">
            읽기 이력을 바탕으로 추천한 아티클입니다.
          </p>

          {forYouLoading ? (
            <div className="mt-4 space-y-3">
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
              <div className="h-[92px] rounded-[10px] border border-white/10 bg-white/[0.03]" />
            </div>
          ) : (
            <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
              {forYouItems.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  className="w-[220px] flex-shrink-0 text-left"
                  onClick={() => onOpenArticle?.(item.slug)}
                  onMouseEnter={() => {
                    void prefetchArticle(item.slug);
                  }}
                  aria-label={`${item.title} 열기`}
                >
                  <div className="h-[130px] overflow-hidden rounded-[6px] bg-white/5">
                    {item.cover ? (
                      <ImageWithFallback
                        src={item.cover.url}
                        alt={item.cover.alt}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <p className="mt-2 font-['Noto_Sans_KR:Regular',sans-serif] text-[13px] text-white/85">
                    {item.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-white/45">{item.summary}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* Footer */}
      <div className="px-5 mt-12 pb-8">
        <p className="font-['Cinzel:Regular',sans-serif] text-[30px] text-white">ARTÉ</p>
        <div className="mt-10">
          <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[14px] text-white/60 uppercase">사업 문의</p>
          <div className="mt-4 flex items-center border-b border-[rgba(255,255,255,0.2)] pb-2">
            <p className="font-['Inter:Regular',sans-serif] text-[14px] text-white/60">Email</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-[rgba(255,255,255,0.05)] pt-4">
          <p className="font-['Inter:Regular',sans-serif] text-[10px] text-[#44403b] tracking-[1.1px] uppercase">2026 ARTÉ</p>
        </div>
      </div>
    </div>
  );
}
