import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import {
  Fade, T, FullBleedImg, InsetImg, ImagePair, SectionHead,
  PullQuote, Divider, HGallery, MoodWrap, DialogLine,
} from "./cinema/Primitives";
import {
  getArticle,
  type ArticleDetailDTO,
} from "../lib/api";
import { trackEvent } from "../lib/analytics";
import { mark, measure } from "../lib/perf";
import { buildMagazineShareUrl, shareUrl } from "../lib/share";
import { useReadingSettings } from "../state/ReadingSettingsContext";

// ── Figma assets ──
import imgImage8 from "figma:asset/9137f0e5f65d9aa66f2067c88eacfa005bffe872.png";
import imgImage9 from "figma:asset/7c4d3f9b0435e467260e9bcfa3088a6f5cbe57fb.png";
import imgImage10 from "figma:asset/2302a0c996631faaaa303dcd4ec65b1a555902f8.png";
import imgImage11 from "figma:asset/a999f1901b6fa4bba8f2f2e4f8cc95e4b3a19f87.png";
import img20260209418591 from "figma:asset/cfbfd2c90cc091b8f24bf012776ea39f74c541e9.png";
import img20260209433242 from "figma:asset/125169328cc8b3d628865bccaff10bc054d94725.png";
import img20260209422332 from "figma:asset/5709ff58569fe3b45a62cc069ef102f537b1cc77.png";
import imgImage17 from "figma:asset/560f940f5e3791a53b923d4eb6b554aa4c9345c0.png";
import img20260209417482 from "figma:asset/fa6f638083ecbc3b899e8f75cd474c29a3356b64.png";
import img20260209425361 from "figma:asset/40cc716acb2c9b445ba3be29f6f12ce0d9934eb6.png";
import img20260209432581 from "figma:asset/cfddfbaf92ea0f8460d1c3d3750b995a992a932b.png";
import imgImage19 from "figma:asset/f82b2aa2803421698f44891dddae0025b71d424d.png";
import img20260209434051 from "figma:asset/eaa312ad5489f6e53f12d0ca315a4987249147b1.png";
import imgImage21 from "figma:asset/cfc9f3eaa85bc41b24036c774453eb84c9c900e0.png";
import img20260209434241 from "figma:asset/7736cf29cbf36d66e142fa680e90b530f0d114eb.png";
import imgImage22 from "figma:asset/263798f5a2ba8b4b0431043d3dbf6f9a80059246.png";
import imgImage1 from "figma:asset/46b1dfb8d5a5141f5f68ff94962ea88b84235205.png";
import img20260210408031 from "figma:asset/097d7e6b841131a15fcf8f37d05d6afe9a5b900f.png";
import img20260210409221 from "figma:asset/d3e9c330294947f4648044bec4ff06f19486968b.png";
import img20260210410381 from "figma:asset/0204dd050a4fc5b199207f40c5c77782d574d133.png";
import imgImage24 from "figma:asset/8e79040854a0cee33432d13b76091d2974f4c651.png";
import img20260209420201 from "figma:asset/efb5432a0cef033dba33cc8f1d142e5c0c6c710a.png";
import img20260209423191 from "figma:asset/4ad06dd9a36478ed39e3a93f3e93d7a661f5b4e0.png";
import img20260209430461 from "figma:asset/937f25b088a93975ede0cba31979415f1e9b0890.png";
import img20260209421521 from "figma:asset/1af9d0e5cb7deeeecd2856ae154c0b5974cadcb4.png";
import img20260209438121 from "figma:asset/8e97070b15e6f524365dbf60452c26193258ab4a.png";
import img20260209421031 from "figma:asset/de9934f77142224fce64de457dfbd284cd2a1517.png";
import imgImage23 from "figma:asset/fd48d9a2949dee442ce1d405acfc30bcde120a8e.png";
import img20260209423501 from "figma:asset/b5620a7ee9566b27223158ae7f8d0b6c4d3651af.png";
import img20260209423581 from "figma:asset/d1c91ff1d70803ad1edd11ee7e17aa3394447ce0.png";
import img20260209433091 from "figma:asset/e6553e067f42b335ec43aba846dce7f0827c732b.png";
import imgImage18 from "figma:asset/0c309a8bdf20e659481013211ead53fb59ecf648.png";
import imgImage25 from "figma:asset/c27416bd378a4bac7ebe906a4f3de36f9923884a.png";
import imgImage26 from "figma:asset/62c9389d1598e7c5ff0e486caa2d1f2581f3fb26.png";
import imgImage27 from "figma:asset/a79dfda72d074510e7e88d08debb32e27c900ad2.png";
import img20260209435461 from "figma:asset/60ef1fc79cc1718c12e6cb5b6ac076fa34005e17.png";
import img20260209440251 from "figma:asset/fa1405a520b0b888345277347320665448afaf88.png";
import img20260209429321 from "figma:asset/a99b3c151f5e46f54ea1b1cd1eb7bc7c4322059b.png";
import img20260209436091 from "figma:asset/1f46bf853a1eca507bc8244ccc7e8fb4680bb12a.png";
import imgImage28 from "figma:asset/187b8b4a8802a9e6789fc5632412e57f2fee18ce.png";
import img20260209437231 from "figma:asset/d951b0225783a52d66c3f95fb6aa5f322133b751.png";
import imgImage29 from "figma:asset/4f734bf7f1cef8ce87fdfba8bf8bd7aa1ff65ac0.png";
import img20260209436371 from "figma:asset/ed899e42b890759e21ad5078beb1bc9aefbfa7f6.png";
import imgImage31 from "figma:asset/f12d42fe7c53b812f7fdc68471aca71be8128ecd.png";
import img20260209431251 from "figma:asset/a9c96f34eb84d528a9703bf3fb86010d6c46a24c.png";
import img20260209438351 from "figma:asset/683772ca11728b0403bc1d54b9d0fcea0eecc964.png";
import imgImage30 from "figma:asset/167d45d77a08366b15a41b1cf19783f122f810a1.png";
import imgImage32 from "figma:asset/8746c0d8471ec8c08debb7a6b621cad3dc6ce433.png";
import imgImage33 from "figma:asset/d47687eb660561734976fb9ad789f8b44ef509c4.png";
import imgImage34 from "figma:asset/0741bbc2cc59ad10d6ef0df06aa61b4809e5e4e9.png";
import imgImage35 from "figma:asset/5e704d48f1fafc743472fcd1eaf9dab8fcc52984.png";
import imgImage20 from "figma:asset/2615d2eb7cff31250eee1cfa74d17ae688359590.png";

const LAYER_TRANSITIONS = [0.42, 0.72, 1] as const;
const DEFAULT_INTRO_PRIMARY =
  "영화 ‘애스터로이드 시티’는 1955년을 배경으로 한 가상의 사막 마을에서 시작된다. 수천 년 전 운석이 떨어져 커다란 구덩이가 생긴 이 마을은 그 운석을 기념해 매년 ‘소행성의 날’ 행사를 여는 곳이다. 종군 사진기자인 주인공 오기 스틴벡(제이슨 슈왈츠먼)은 그 행사에 참가하는 아들 우드로와 함께 이곳을 찾아온다.";
const DEFAULT_INTRO_SECONDARY =
  "영화의 도입부에서 오기는 마을 인근에서 진행되는 핵폭발 실험 장면을 카메라에 담는데, 이때부터 ‘사진’이라는 예술의 본질에 대한 화두가 제시된다. 사진은 특정 순간을 기록하는 도구로서, 그 자체만으로는 특별한 의미를 지니지 않는다. 그러나 거기에 맥락과 해석이 더해지는 순간, 사진은 의미를 획득한다.";
const LAYER_UI = [
  {
    label: "LAYER 03 · DOCUMENTARY",
    title: "Television",
    keyLine: "텔레비전 방송의 세계",
    description: "텔레비전 방송의 세계 – 1950년대 TV 쇼 형태의 흑백 화면으로, 한 사회자(브라이언 크랜스턴)가 시청자들에게 연극 “애스터로이드 시티”의 제작 과정을 소개하는 다큐멘터리 스타일 층위다.\n마치 연극 제작 과정을 취재하여 보여주는 교육방송 같은 설정이다.",
  },
  {
    label: "LAYER 02 · BLACK & WHITE",
    title: "Backstage",
    keyLine: "연극 제작의 무대 뒤 세계",
    description: "연극 제작의 무대 뒤 세계 – 극중 극작가(콘래드 어프, 에드워드 노튼)와 연출가(슈버트 그린, 애드리언 브로디), 그리고 배우들이 등장하는 흑백 장면들이다.\n연극 “애스터로이드 시티”가 어떻게 창작되고 리허설되는지가 그려진다.\n(배우 오기의 독백 연습 장면, 극작가와의 대화 등이 이 층위다.)",
  },
  {
    label: "LAYER 01 · FULL COLOR",
    title: "The Play",
    keyLine: "연극 ‘애스터로이드 시티’의 무대 세계",
    description: "연극 “애스터로이드 시티”의 무대 세계 – 풀 컬러 시네마스코프로 펼쳐지는 본편 이야기다.\n1955년 운석 소도시 애스터로이드 시티에서 오기와 밋지 등 인물들이 겪는 사건들이 이 층위에 해당한다.\n(영화 안에서 연극 본막 장면들이다.)",
  },
  {
    label: "LAYER 04 · META",
    title: "The Film Itself",
    keyLine: "관객이 보고 있는 영화 자체의 세계",
    description: "관객이 보고 있는 영화 자체의 세계 – 위의 세 층위를 모두 아우르는, 즉 웨스 앤더슨 감독의 영화 <애스터로이드 시티>라는 메타 서사 층위다.\n실제 현실의 관객은 이 모든 이야기를 한데 포괄하여 보고 있는 셈이다.",
  },
];

/* ─── Paragraph wrapper ─── */
const P = ({ children }: { children: React.ReactNode }) => (
  <div className="px-6 mt-6"><Fade><T>{children}</T></Fade></div>
);

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(v: number) {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

function easedSegmentProgress(v: number, holdRatio: number) {
  const t = clamp01(v);
  const hold = clamp01(holdRatio);
  if (t <= hold) return 0;
  if (t >= 1 - hold) return 1;
  const inner = (t - hold) / Math.max(0.0001, 1 - hold * 2);
  return easeInOutCubic(inner);
}

function useDocumentVisible() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const update = () => {
      setVisible(document.visibilityState !== "hidden");
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return visible;
}

function mapFocusIndexBySegments(p: number, isNarrow: boolean) {
  const v = clamp01(p);
  const s1 = LAYER_TRANSITIONS[0];
  const s2 = LAYER_TRANSITIONS[1];
  const s3 = LAYER_TRANSITIONS[2];
  const hold = isNarrow ? 0.2 : 0.16;
  if (v <= s1) {
    const t = v / Math.max(0.0001, s1);
    return easedSegmentProgress(t, hold + 0.05);
  }
  if (v <= s2) {
    const t = (v - s1) / Math.max(0.0001, s2 - s1);
    return 1 + easedSegmentProgress(t, hold);
  }
  const t = (v - s2) / Math.max(0.0001, s3 - s2);
  return 2 + easedSegmentProgress(t, hold);
}

function LayerDiagram({
  layers,
  scrollContainerRef,
  reducedMotion,
}: {
  layers: { label: string; sublabel: string; img: string; color: string }[];
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isNarrow, setIsNarrow] = useState(true);
  const [progress, setProgress] = useState(0);
  const [smoothedProgress, setSmoothedProgress] = useState(0);
  const progressTargetRef = useRef(0);
  const smoothedProgressRef = useRef(0);
  const panelBodyRef = useRef<HTMLDivElement>(null);
  const [isInViewport, setIsInViewport] = useState(true);
  const prefersReducedMotion = reducedMotion;
  const isDocumentVisible = useDocumentVisible();
  const shouldAnimate = isDocumentVisible && isInViewport && !prefersReducedMotion;

  useEffect(() => {
    progressTargetRef.current = progress;
  }, [progress]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        setIsInViewport(Boolean(entry?.isIntersecting));
      },
      {
        root: scrollContainerRef?.current ?? null,
        threshold: 0.01,
      },
    );
    observer.observe(track);
    return () => observer.disconnect();
  }, [scrollContainerRef]);

  useEffect(() => {
    if (!shouldAnimate) {
      smoothedProgressRef.current = progressTargetRef.current;
      setSmoothedProgress(progressTargetRef.current);
      return;
    }

    let frame = 0;
    const tick = () => {
      const current = smoothedProgressRef.current;
      const target = progressTargetRef.current;
      const next = current + (target - current) * (isNarrow ? 0.04 : 0.035);
      const settled = Math.abs(target - next) < 0.0006 ? target : next;
      smoothedProgressRef.current = settled;
      setSmoothedProgress(settled);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isNarrow, shouldAnimate]);

  const getOffsetTopWithin = (container: HTMLElement, el: HTMLElement) => {
    let top = 0;
    let node: HTMLElement | null = el;
    while (node && node !== container) {
      top += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    if (node === container) return top;
    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    return elRect.top - containerRect.top + container.scrollTop;
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const updateWidth = () => setIsNarrow(track.clientWidth <= 450);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(track);

    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    let attachedContainer: HTMLElement | null = null;
    let latestProgress = 0;

    const readProgress = () => {
      const scrollParent = getScrollableContainer(track);

      if (scrollParent) {
        const trackTopInParent = getOffsetTopWithin(scrollParent, track);
        const maxInsideTrack = Math.max(1, track.offsetHeight - scrollParent.clientHeight);
        const next = clamp01((scrollParent.scrollTop - trackTopInParent) / maxInsideTrack);
        latestProgress = next;
        setProgress(next);
        return;
      }

      const maxInsideTrack = Math.max(1, track.offsetHeight - window.innerHeight);
      const next = clamp01((-track.getBoundingClientRect().top) / maxInsideTrack);
      latestProgress = next;
      setProgress(next);
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(readProgress);
    };

    const bindScrollableParent = () => {
      const nextContainer = getScrollableContainer(track);
      if (nextContainer === attachedContainer) return;

      if (attachedContainer) {
        attachedContainer.removeEventListener("scroll", onScroll);
      }

      attachedContainer = nextContainer;

      if (attachedContainer) {
        attachedContainer.addEventListener("scroll", onScroll, { passive: true });
      }
    };

    bindScrollableParent();
    readProgress();
    setProgress(latestProgress);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    const ro = new ResizeObserver(() => {
      bindScrollableParent();
      onScroll();
    });
    ro.observe(track);
    const explicitContainer = scrollContainerRef?.current;
    if (explicitContainer) ro.observe(explicitContainer);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (attachedContainer) {
        attachedContainer.removeEventListener("scroll", onScroll);
      }
      ro.disconnect();
    };
  }, [scrollContainerRef]);

  const cardHeight = isNarrow ? 198 : 238;
  const topAreaHeight = isNarrow ? "62%" : "66%";
  const stickyHeight = isNarrow ? "calc(100dvh - 64px - 72px)" : "calc(100dvh - 64px - 72px)";
  const effectiveProgress = prefersReducedMotion ? 0 : smoothedProgress;
  const layerProgress = clamp01(effectiveProgress);
  const focusIndex = mapFocusIndexBySegments(effectiveProgress, isNarrow);
  const depthRange = isNarrow ? 1.58 : 1.78;
  const panelIndex = layers.reduce((bestIdx, _, idx) => {
    const bestDepth = clamp01(1 - Math.abs(bestIdx - focusIndex) / depthRange);
    const currentDepth = clamp01(1 - Math.abs(idx - focusIndex) / depthRange);
    const bestScore = bestDepth * 120 - bestIdx;
    const currentScore = currentDepth * 120 - idx;
    return currentScore > bestScore ? idx : bestIdx;
  }, 0);
  const panel = LAYER_UI[panelIndex];

  const getScrollableContainer = (track: HTMLElement) => {
    const fallbackScrollParent = track.closest(".overflow-y-auto");
    const preferred = scrollContainerRef?.current ?? null;
    const candidate = preferred ?? (fallbackScrollParent instanceof HTMLElement ? fallbackScrollParent : null);
    if (!candidate) return null;
    return candidate;
  };

  useEffect(() => {
    panelBodyRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [panelIndex]);

  return (
    <section ref={trackRef} className="relative z-10 mb-8" style={{ height: isNarrow ? "760vh" : "660vh" }}>
      <div className="sticky top-0 overflow-hidden rounded-sm border border-white/10 bg-[#050505]/70 flex flex-col" style={{ height: stickyHeight }}>
        <div className="relative shrink-0 overflow-hidden" style={{ height: topAreaHeight }}>
          <div className="absolute inset-0 pointer-events-none" style={{ perspective: isNarrow ? "760px" : "1120px", perspectiveOrigin: isNarrow ? "50% 48%" : "50% 50%" }}>
            {layers.map((layer, i) => {
              const slot = i - focusIndex;
              const absSlot = Math.abs(slot);
              const depth = clamp01(1 - absSlot / depthRange);
              const passedDrop = Math.max(0, focusIndex - i) * (isNarrow ? 34 : 52);
              const globalDrop = layerProgress * (isNarrow ? 10 : 16);
              const stackSpreadY = slot * (isNarrow ? 12 : 16);
              const stackSpreadX = slot * (isNarrow ? 24 : 34);
              const centerOffset = -cardHeight / 2;
              const baseShift = isNarrow ? 20 : 18;
              const ty = centerOffset + baseShift + i * (isNarrow ? 2 : 3) + stackSpreadY + passedDrop + globalDrop;
              const tz = -absSlot * (isNarrow ? 300 : 380) + depth * (isNarrow ? 230 : 290) - i * 30;
              const rx = 12 + absSlot * (isNarrow ? 7.2 : 6.4);
              const ry = -slot * (isNarrow ? 12.8 : 11.2);
              const rz = slot * (isNarrow ? 1.2 : 1.0);
              const scale = Math.max(isNarrow ? 0.54 : 0.6, 0.62 + depth * 0.42);
              const blur = (1 - depth) * (isNarrow ? 2.8 : 2.2);
              const opacity = clamp01(0.16 + depth * 0.84);
              const shade = clamp01((1 - depth) * 0.65);
              const layerZ = 30 + Math.round(depth * 120) - i;

              return (
                <div
                  key={i}
                  className="absolute left-1/2 overflow-hidden rounded-sm border border-white/15"
                  style={{
                    top: isNarrow ? "52%" : "51%",
                    width: `${(isNarrow ? 92 : 89) - i * (isNarrow ? 4.3 : 4.9)}%`,
                    height: `${cardHeight}px`,
                    transform: `translate3d(-50%, ${ty}px, ${tz}px) translateX(${stackSpreadX}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${scale})`,
                    transformStyle: "preserve-3d",
                    filter: `blur(${blur}px)`,
                    opacity,
                    boxShadow: `0 ${28 + depth * 42}px ${80 + depth * 90}px rgba(0,0,0,${0.42 + depth * 0.24})`,
                    zIndex: layerZ,
                    willChange: "transform, opacity, filter",
                    transition: "none",
                  }}
                >
                  <ImageWithFallback src={layer.img} alt="" className="absolute inset-0 w-full h-full object-contain bg-black" />
                  <div className="absolute inset-0" style={{ background: `linear-gradient(to bottom, rgba(0,0,0,${0.08 + shade * 0.4}) 0%, rgba(0,0,0,${0.04 + shade * 0.25}) 40%, rgba(0,0,0,${0.18 + shade * 0.55}) 100%)` }} />
                  <div className="absolute left-3 top-3 border border-white/25 bg-black/45 px-2 py-0.5 rounded-[2px]">
                    <span className="font-['Inter:Regular',sans-serif] text-[11px] tracking-[0.16em] text-white/90">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="relative grow z-[320] border-t border-white/10 bg-[#050505]/94 px-3 pt-2"
          style={isNarrow ? { paddingBottom: "calc(env(safe-area-inset-bottom) + 10px)" } : { paddingBottom: "16px" }}
        >
          <div
            className="rounded-sm border border-white/20 bg-black/52 px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-[2px] pointer-events-auto h-full"
            style={{ maxWidth: isNarrow ? "none" : "338px", minHeight: isNarrow ? "142px" : "152px" }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={panelIndex}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.32, ease: "easeOut" }}
                className="flex flex-col"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="font-['Playfair_Display:Regular',sans-serif] text-[10px] tracking-[0.34em] text-[#e8c547] uppercase inline-block">
                    {panel.label}
                  </p>
                  <span className="font-['Inter:Regular',sans-serif] text-[10px] tracking-[0.18em] text-white/55">
                    {`${String(panelIndex + 1).padStart(2, "0")} / 04`}
                  </span>
                </div>
                <h3 className="font-['Playfair_Display:Regular',sans-serif] text-white" style={{ fontSize: isNarrow ? "26px" : "34px", lineHeight: isNarrow ? "28px" : "36px" }}>
                  {panel.title}
                </h3>
                <p
                  className="mt-2 border-l-2 border-[#e8c547] pl-3 font-['Noto_Sans_KR:Regular',sans-serif]"
                  style={{ fontSize: isNarrow ? "12px" : "13px", lineHeight: isNarrow ? "18px" : "20px", color: "rgba(255,255,255,0.96)" }}
                >
                  {panel.keyLine}
                </p>
                <div
                  className="mt-1 font-['Noto_Serif_KR:Regular',sans-serif] text-white/90"
                  style={{
                    fontSize: isNarrow ? "11px" : "12px",
                    lineHeight: isNarrow ? "17px" : "19px",
                  }}
                >
                  <div
                    ref={panelBodyRef}
                    className="block max-h-[18dvh] overflow-y-auto scrollbar-none whitespace-pre-line pr-1"
                  >
                    {panel.description}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 4-layer visualization ─── */
function FourLayersViz({
  scrollContainerRef,
  reducedMotion,
}: {
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
}) {
  const layers = [
    { label: "Television", sublabel: "DOCUMENTARY", img: img20260210408031, color: "#606060" },
    { label: "Backstage", sublabel: "BLACK & WHITE", img: img20260210409221, color: "#b8b8b8" },
    { label: "The Play", sublabel: "FULL COLOR", img: img20260210410381, color: "#e8c547" },
    { label: "The Film", sublabel: "META", img: imgImage1, color: "#c2703e" },
  ];
  return (
    <LayerDiagram
      layers={layers}
      scrollContainerRef={scrollContainerRef}
      reducedMotion={reducedMotion}
    />
  );
}

/* ─── Hero section with parallax ─── */
function Hero({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const textO = useTransform(scrollYProgress, [0, 0.5], [1, reducedMotion ? 1 : 0]);

  return (
    <div
      ref={ref}
      className="relative overflow-hidden"
      style={{ height: "520px" }}
    >
      <motion.div
        style={{ y: imgY, transform: "translateZ(0)" }}
        className="absolute inset-x-0 -top-[10%] -bottom-[10%] will-change-transform"
      >
        <ImageWithFallback
          src={imgImage8}
          alt=""
          className="w-full h-full object-cover"
          loading="eager"
          decoding="sync"
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-[#050505]" />
      <motion.div style={{ opacity: textO }} className="absolute bottom-0 left-0 right-0 px-6 pb-10">
        <Fade delay={0.1}>
          <p className="font-['Cinzel',sans-serif] text-[10px] text-white/25 tracking-[6px] mb-5">ARTÉ CINEMA</p>
        </Fade>
        <Fade delay={0.25}>
          <div className="flex items-end gap-4 mb-3">
            <span className="font-['Playfair_Display',serif] text-[52px] text-[#57534d]/50 leading-none">01</span>
            <span className="font-['Noto_Sans_KR',sans-serif] text-[40px] text-white leading-none pb-1">사진</span>
          </div>
        </Fade>
        <Fade delay={0.4}>
          <p className="font-['Tinos',serif] italic text-[12px] text-white/35 leading-[20px] max-w-[260px]">
            Photography, Cinema, and the Absurd
          </p>
        </Fade>
      </motion.div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════ */
interface CinemaScreenProps {
  onBack: () => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  magazineSlug?: string;
  reducedMotion?: boolean;
}

export function CinemaScreen({
  onBack,
  scrollContainerRef,
  magazineSlug = "cinema",
  reducedMotion,
}: CinemaScreenProps) {
  const { resolved: readingSettingsResolved } = useReadingSettings();
  const effectiveReducedMotion = reducedMotion ?? readingSettingsResolved.reduceMotion;
  const [articleDetail, setArticleDetail] = useState<ArticleDetailDTO | null>(null);
  const [articleLoading, setArticleLoading] = useState(true);
  const [articleError, setArticleError] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const openStartedAtRef = useRef<number>(performance.now());
  const perfKeyRef = useRef("magazine:cinema");
  const trackedMagazineViewRef = useRef(false);

  useEffect(() => {
    openStartedAtRef.current = performance.now();
    mark(`${perfKeyRef.current}:start`);
    trackedMagazineViewRef.current = false;
  }, []);

  useEffect(() => {
    let cancelled = false;

    setArticleLoading(true);
    setArticleError(null);

    void getArticle("asteroid-city-layered-worlds")
      .then((data) => {
        if (cancelled) return;
        setArticleDetail(data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Failed to load article.";
        setArticleError(message);
      })
      .finally(() => {
        if (cancelled) return;
        setArticleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (articleLoading || articleError || !articleDetail || trackedMagazineViewRef.current) {
      return;
    }

    trackedMagazineViewRef.current = true;
    mark(`${perfKeyRef.current}:render`);
    const measuredMs = measure(
      `${perfKeyRef.current}:open_to_first_render`,
      `${perfKeyRef.current}:start`,
      `${perfKeyRef.current}:render`,
    );
    const firstRenderMs =
      measuredMs ?? Math.max(0, Math.round(performance.now() - openStartedAtRef.current));
    void trackEvent("magazine_view", {
      magazineSlug,
      articleSlug: articleDetail.slug,
    });
    void trackEvent("magazine_open_to_first_render_ms", {
      magazineSlug,
      valueMs: firstRenderMs,
    });
  }, [articleDetail, articleError, articleLoading, magazineSlug]);

  const introParagraphBlocks = articleDetail?.blocks.filter(
    (block): block is Extract<ArticleDetailDTO["blocks"][number], { type: "paragraph" }> => block.type === "paragraph",
  );
  const introPrimaryText = introParagraphBlocks?.[0]?.text ?? articleDetail?.summary ?? DEFAULT_INTRO_PRIMARY;
  const introSecondaryText = introParagraphBlocks?.[1]?.text ?? DEFAULT_INTRO_SECONDARY;

  const handleShareMagazine = async () => {
    if (!articleDetail) return;
    try {
      const result = await shareUrl({
        title: articleDetail.title,
        text: articleDetail.summary,
        url: buildMagazineShareUrl(magazineSlug),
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

  return (
    <div className="bg-[#050505] pb-32">

      {/* ═══════════════════ HERO ═══════════════════ */}
      <Hero
        reducedMotion={effectiveReducedMotion}
      />

      <div className="px-6 mt-7">
        {articleLoading && (
          <p className="font-['Inter:Regular',sans-serif] text-[12px] text-white/50">Loading...</p>
        )}
        {!articleLoading && articleError && (
          <p className="font-['Inter:Regular',sans-serif] text-[12px] text-red-300/90">{articleError}</p>
        )}
        {!articleLoading && !articleError && articleDetail && (
          <>
            <p className="font-['Playfair_Display',serif] text-[28px] leading-[34px] text-white">
              {articleDetail.title}
            </p>
            <div className="mt-2 flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  void handleShareMagazine();
                }}
                className="rounded-[8px] border border-white/20 px-3 py-1.5 text-[11px] text-white/80"
                aria-label="매거진 공유"
              >
                공유
              </button>
            </div>
            {shareFeedback ? <p className="mt-2 text-[11px] text-white/55">{shareFeedback}</p> : null}
            <p className="mt-1 font-['Inter:Regular',sans-serif] text-[11px] text-white/45">
              {articleDetail.author.name}
            </p>
          </>
        )}
      </div>

      {/* ═══════════════════ 01 사진 ═══════════════════ */}
      <P>{articleError ? "상세 글을 불러오지 못했습니다." : introPrimaryText}</P>
      {!articleError && <P>{introSecondaryText}</P>}

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage9} h="h-[280px]" />
      </div>

      <P>{`예를 들어, 모더니즘 미술에서 마르셀 뒤샹이 선보인 소위 변기 작품 <샘(Fountain)>을 떠올려보자. 본래는 평범한 소변기에 불과한 물건이지만, 작가가 그것을 미술 작품으로 전시장에 놓고 예술계에 대한 도전이라는 맥락을 부여하자 전혀 다른 의미를 갖게 되었다. 이렇듯 일상 사물도 맥락에 따라 예술이 될 수 있다. 사진 예술도 마찬가지다. 맥락과 해석 없이 바라본 사진은 그저 현실의 기록일 뿐이지만, 그 안에 이야기가 담기고 해석이 더해지는 순간 하나의 예술 작품으로 승화하게 된다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={imgImage8} h="h-[220px]" side="right" />
      </div>

      <P>{`오기 역시 카메라를 통해 세상을 해석하는 예술가로 그려진다. 그는 설정상 종군사진기자 출신인데, 사진의 맥락과 힘을 보여주는 유명한 사례로 흔히 거론되는 '네이팜 걸' 사진을 생각해볼 수 있다. 겉으로 보면 폭격을 피해 울며 달려가는 어린이들과 무심히 그 뒤를 따르는 군인들이 포착된 한 순간일 뿐이다. \n\n그러나 AP통신 소속 사진기자 닉 우트가 1972년 베트남전의 참상을 고발하며 찍은 이 사진은 출판되자마자 엄청난 사회적 파장을 일으켰고, 미국 내 반전 여론을 크게 움직여 전쟁의 조기 종식에 기여할 만큼 강력한 의미를 띠게 되었다. 이처럼 사진은 해석과 맥락을 통해 의미가 부여되는 예술이며, 단순한 기록을 넘어 사람들의 인식과 행동을 변화시킬 힘을 갖는다.`}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage10} h="h-[260px]" />
      </div>

      <P>{`렌즈(Objectif) 앞에서 형성된 이미지는 인간의 손을 덜 탄다는 사실로 인해 '객관성'을 담보하는 듯 보인다. 사진은 대상의 "거기에 있었음(ça a été)"을 증명하는 빛의 지문이고, 영화는 그 지문에 시간의 흐름을 부여하여 대상을 또 한 번의 죽음—망각—으로부터 구하려 든다. 그래서 우리는 흔히 사진과 영화를 '보존의 기술'이라고 부른다.\n\n 그러나 이 보존은 언제나 역설적이다. 이미지는 대상을 붙잡는 동시에, 그 대상이 이미 과거의 것이 되었음을, 즉 현재에는 부재함을 선언하기 때문이다. 이미지가 많아질수록, 우리는 더 많은 것을 '소유'하는 듯 느끼지만, 동시에 더 많은 부재를 축적한다. 기억을 저장한다는 행위가, 사실은 부재를 인벤토리화하는 일일 수도 있다는 불길한 감각—사진을 오래 들여다볼수록 "그때가 다시는 오지 않는다"는 사실이 더 선명해지는 감각—이 여기서 태어난다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={imgImage11} h="h-[240px]" side="left" />
      </div>

      <PullQuote source="롤랑 바르트, 『밝은 방』">"사진은 제의가 사라진 현대 사회에서 죽음이 거주하는 장소이다."</PullQuote>

      <P>{`이 역설을 가장 예리하게 파고든 것은 롤랑 바르트(Roland Barthes)다. 그는 어머니를 애도하며 쓴 『밝은 방(Camera Lucida)』에서 사진이 본질적으로 죽음과 맞닿아 있음을 통찰한다. 바르트에게 사진은 "제의(ritual)가 사라진 현대 사회에서 죽음이 거주하는 장소"였다. 셔터가 눌리는 찰나, 피사체는 이미지로 박제되고, 그 박제는 일종의 '작은 죽음(micro-version of death)'이 된다. \n\n사진 속 인물은 영원히 늙지 않지만, 그 사진을 보는 관객은 그 인물이 언젠가 죽을 것임을, 혹은 이미 죽었음을 알고 있다. 이때 사진은 현재형이 아니라 미래완료형(will have been)의 시제를 갖는다. "이 사람은 한때 존재했으며, 그 존재는 결국 사라질 것이다." 모든 사진이 잠재적인 영정 사진이 되는 이유는, 사진이 삶을 보존해서가 아니라 삶의 종결을 예고하는 방식으로 보존하기 때문이다.`}</P>

      <Divider />

      {/* ═══════════════════ 02 무엇을 찍는가 ═══════════════════ */}
      <SectionHead n="02" title="무엇을 찍는가" />

      <FullBleedImg src={img20260209418591} h="h-[260px]" />

      <P>극 중 오기(사진작가 캐릭터)가 촬영하는 장면들을 살펴보면 흥미로운 점을 발견할 수 있다. 그가 무엇을 찍고, 또 무엇을 찍지 않느냐가 이야기를 해석하는 열쇠로 활용된다. 영화에서 오기가 찍은 사진들을 정리해 보면 다음과 같다.</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209433242} h="h-[220px]" side="left" />
      </div>

      <P>그런데 이야기 중반, 두 번째로 UFO와 외계인이 나타났을 때 오기는 카메라를 들지 않는다. 오기는 곧바로 무대를 뛰쳐나가 "나는 이 연극이 이해가 안 돼!"라고 외치며 이탈해 버린다. 이것은 영화에서 매우 중요한 분기점으로 작용한다.</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={img20260209422332} h="h-[240px]" />
      </div>

      <P>{`눈여겨볼 부분은 이 사진들이 서로 짝을 이루는 배열로 등장한다는 점이다. 다시 말해, 두 장면씩 연결된 쌍으로서 서로의 맥락을 밝혀주는 구도를 이룬다. 예를 들어 오기가 도착 직후 먼발치에서 핵폭발 실험 장면을 찍는 장면과, 곧이어 이어지는 밋지와의 첫 만남은 짝을 이루는 사건이라 볼 수 있다. \n\n카메라로 거대한 불덩이(핵폭발)를 포착한 모습은 사실 오기가 밋지를 처음 본 순간 느낀 가슴 속 감정의 폭발을 은유하는 장치다. 마찬가지로 밋지가 숙소에서 특별한 포즈를 취해 오기의 관심을 끄는 장면 바로 뒤에 갑작스레 외계인이 출현하는데, 이 역시 밋지의 매혹적인 등장과 예기치 않은 UFO 출몰을 나란히 배치하여 비현실적으로 뒤흔든 오기의 마음을 보여준다. \n\n또 오기가 연달아 찍는 고장 난 자동차 사진과 자신의 셀프 카메라는 한 쌍으로 이어진다. 먼지를 뒤집어쓰고 멈춰 서 버린 자동차와 상처입은 자화상의 병치는, 궤도를 이탈해버린 자신의 모습과 심정을 보여주는 듯한 효과를 준다. 이렇듯 짝지어진 사진들은 서로를 해석할 단서를 제공하며 이야기 속 상징과 암시를 더해 준다.`}</P>

      <Divider />

      {/* ═══════════════════ 03 배우 오기의 혼란 ═══════════════════ */}
      <SectionHead n="03" title="배우 오기의 혼란" />

      <FullBleedImg src={imgImage17} h="h-[300px]" />

      <P>{`위 장면에서 주목해야 할 점은, "이 연극을 이해할 수 없다!"고 소리치는 화자가 극중 인물 사진작가 오기가 아니라 그 배역을 연기하는 배우 오기라는 사실이다. 영화는 여기서 현실과 극의 경계를 허무는 장치를 선보인다. 극중극의 틀 안에서 배우 오기(작중 연극에서 오기 역을 맡은 배우라는 설정)는 자신이 출연 중인 연극 자체를 이해하지 못하겠다며 무대를 박차고 나온다.\n\n다시 말해, 연극 속 인물이 연극을 이탈한 것이 아니라, 그 인물을 연기하던 배우가 극중극 무대에서 이탈하는 장면이 펼쳐지는 것이다. 이 대혼란의 순간, 배우 오기는 얼굴에 붙였던 수염 분장을 떼어내버린다. 이는 자신이 맡은 배역(사진작가 오기)의 외형적 표식을 벗어던지고 이제 배역이 아닌 본래 배우의 정체로 돌아왔음을 시각적으로 보여주는 상징적 행위다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209417482} h="h-[220px]" side="right" />
      </div>

      <P>{`사실 이러한 수염 분장은 영화 전반에 걸쳐 배우와 배역 사이를 전환시키는 소품으로 등장한다. 앞서 배우 오기가 극작가 콘래드 어프 앞에서 독백 연기를 마쳤을 때, 극작가는 "완벽했어요"라고 찬사를 보낸다. 그런데 바로 그 직후 장면에서 배우 오기는 수염을 떼어낸 맨 얼굴로 극작가와 뜨거운 키스를 나눈다. \n\n결혼식 행진곡으로 유명한 파헬벨의 '캐논' 선율이 울려 퍼지는 가운데 두 사람이 사랑을 나누는 이 장면은, 연극 속 배역에서 벗어난 배우 본연의 모습과 욕망을 드러내는 순간이었다. 다시 말해, 수염이라는 분장은 배우 오기를 극중 배역 속으로 몰입시키는 장치이며, 그 수염을 떼는 행위는 배역에서 빠져나와 본래 자신의 정체성을 되찾는 전환점으로 기능한다.`}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={img20260209425361} h="h-[240px]" />
      </div>

      <P>{`이제 배우 오기의 혼란을 현실의 일상에 빗대 생각해 보자. 어떤 사람 A가 있다고 하자. 그는 집에서는 남편이지만 회사에 출근하여 동료들과 토론을 하고, 특정 시기까지 완료해야하는 과제를 부여받는다. 회사에서 그의 계급은 과장이다. 그러던 중 문득, 그는 왜 이 과제를 하는지 이해를 못하겠는 것이다. \n\n자아 실현을 위해서 일까? 돈을 벌어야하기 때문에? 굉장히 복합적인 이유가 있겠지만, 그는 쉽게 답을 내리지 못한다. 그렇다고해서 바로 사직서를 제출할 수도 없는 노릇이다. 그에게는 역할이 부여가 되어있고, 그 역할을 수행해야하는 도의적인 책임이 있기 때문이다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209432581} h="h-[220px]" side="left" />
      </div>

      <P>{`영화 속 배우 오기의 상황도 이와 비슷하다. 그는 연극 "애스터로이드 시티" 안에서 사진작가 오기라는 인물을 연기하고 있다. 처음에는 프로 배우답게 배역에 몰입하여 연기를 이어가지만, 시간이 흐를수록 자신이 연기하는 캐릭터를 정말 이해하고 있는지 확신이 서지 않는다. 밋지가 대사 연습을 도와달라고 요청했을 때, 배우 오기는 "나는 출연자가 아니라 사진작가예요"라고 선을 긋는다. 이는 오기가 애스터로이드 시티 연극에 얼마나 몰입하고 있는지를 나타낸다. \n\n그러나, 외계인이 2번째 도착하는 장면에서 '사진작가'라는 오기의 본질이(혹은 본질이라고 생각하였던) 무화된다. 극중 사진작가 오기의 본질적 행위는 중요한 순간을 사진으로 기록하는 것이라고 볼 수 있는데, 막상 극본에서는 두 번째 UFO 출몰 시 사진을 찍지 않아야한다. 배우 오기의 입장에서는 자기 배역의 존재 의의라고 여겼던 행동을 결정적인 순간에 하지 않는 상황을 도저히 납득할 수 없었던 것이다. 그래서 "이 연극을 이해할 수 없다!"고 절규하며 무대를 이탈한 것이다.`}</P>

      <Divider />

      {/* ═══════════════════ 04 잠과 꿈 ═══════════════════ */}
      <MoodWrap from="#050505" to="#060810">
        <SectionHead n="04" title="잠과 꿈" sub="SLEEP & DREAM" />

        <PullQuote>"잠들지 않으면 깨어날 수 없다"</PullQuote>

        <FullBleedImg src={imgImage20} h="h-[300px]" />

        <P>무대 밖으로 뛰쳐나간 배우 오기는 깊은 숨을 내쉰다. 그는 다음 장면까지 6분 30초가 남았다고 중얼거리며 잠깐의 휴식을 갖는다. 이 6분 30초 동안 배우로써의 오기가 경험하는 것은 잠에 들어 꿈을 꾸는 행위와 같다.</P>

        <div className="mt-10 mb-10">
          <InsetImg src={imgImage19} h="h-[220px]" side="right" />
        </div>

        <P>우선 물리적인 측면에서, 배우 오기는 실제 공연과 공연 사이에 잠깐 쉬는 시간을 갖는다. 마치 사람이 하루 중 잠을 자며 에너지를 충전하듯, 그는 무대와 무대 사이의 공백에서 자신을 추스르고 재정비한다. 이때 연극 밖 현실(흑백 장면)의 연출가는 배우 오기에게 조언하듯 말한다. "상관 없어. 그냥 연기를 하면 돼"</P>

        <div className="mt-10 mb-10">
          <FullBleedImg src={img20260209434051} h="h-[260px]" />
        </div>

        <P>{`다음으로 정신적인 측면에서의 '잠'과 '꿈'이 있다. 배우 오기가 배역을 벗어나 무대 뒤편 현실로 나온 상황 자체가 하나의 꿈과 같은 비현실로 그려진다. 무대 조명이 바뀌고 색채가 일시에 달라지면서, 관객은 마치 꿈속 장면에 들어온 듯한 느낌을 받게 된다. 그리고 이 꿈 같은 장면에서 놀라운 전개가 이루어진다. \n\n무대 뒤편에서 휴식을 취하던 배우 오기는 자신이 연기하던 연극에서 죽은 아내 역을 맡았던 배우(마고 로비)와 우연히 대화를 나누게 된다. 처음에는 서로 낯선 배우로 마주하지만, 이야기를 주고받는 가운데 두 사람은 예전에 꿈속에서 만난 적이 있었다는 사실을 깨닫는다.`}</P>

        <div className="mt-10 mb-10">
          <InsetImg src={imgImage21} h="h-[240px]" side="left" />
        </div>

        <P>{`그 꿈은 "매그니박스 27의 위성"에서 벌어진 일이었다고 두 사람은 회상한다. 흥미롭게도 '매그니박스(Magnavox) 27'은 1950년대 실제 TV와 라디오를 만들던 회사 이름이자 라틴어로 "거대한 목소리"라는 뜻인데, 정작 그 꿈속에서는 둘 사이에 많은 말이 오가지 않았던 듯하다. 꿈속에서 오기는 이미 세상을 떠난 자신의 아내를 다시 만났다. \n\n그녀는 우주 공간 같은 곳에서 죽어가는 모습으로 나타나 마지막 인사를 건넸다. "우리 아이들을 잘 부탁해요"라는 부탁과 함께, 그녀는 꿈속에서 배우 오기 곁을 영영 떠나갔다. 꿈속 아내가 "사진 잘 나오면 좋겠네요"라고 말하자, 배우 오기는 "내 카메라로 찍으면 항상 잘 나와"라고 응답했다. 사진작가였던 극중 오기의 기억이 배어 나온 듯한 이 대사는, 배우 오기 자신도 사진을 통해 아내와의 사랑을 영원히 간직하겠다는 의지처럼 들린다.`}</P>

        <div className="mt-10 mb-10">
          <FullBleedImg src={img20260209434241} h="h-[260px]" />
        </div>

        <P>{`이 꿈 장면이 끝난 후, 영화는 곧이어 찰칵 소리와 함께 짧은 사진을 하나 비춰준다. 컬러 화면 속에서 한 젊은 여인이 계단에 앉아 담배를 피우며 책을 읽고 있다. 수영복 차림의 그 여인은 바로 오기의 아내의 생전 모습이다. 이 장면은 영화 초반, 오기가 독백장면에서 들려주었던 이야기와 정확히 일치한다. 오기는 "네 엄마를 처음 만난 건 그녀가 19살 때였단다. 그때 그녀는 비상계단에 걸터앉아 수영복 차림으로 담배를 피우며 소설을 읽고 있었지"라고 말했었다. \n\n지금 화면에 비춰진 사진은 바로 그 첫만남의 순간을 포착한 사진이었다. 이는 언 뜻 연출가가 의도적으로 관객을 소기는 것처럼 보이는 것처럼 보일 수 있다.(곡성의 굿하는 장면의 교차 편집의 경우) 하지만, 이 찰칵 소리는 오기가 사진의 본질을 찾았음을 암시하는 것에 가깝다고 해석된다. 젊고 생기 넘치던 아내의 모습이 영원히 기록된 한 장의 사진—바로 그것을 통해 오기는 자신의 사랑과 추억이 사라지지 않았음을 깨닳은 것이다.`}</P>

        <div className="mt-10 mb-10">
          <InsetImg src={imgImage22} h="h-[240px]" side="right" />
        </div>

        <P>이 순간 배우 오기는 사진과 사랑의 가치를 다시금 곱씹게 된다. 현실에서는 아내를 잃고 슬픔과 혼란에 빠져 자신이 연기하던 배역의 의미까지 놓쳐버렸던 그가, 꿈속에서 얻은 메시지와 사진이 불러온 기억 덕분에 비로소 자신만의 해답을 찾은 것이다. 잠에서 깨어난 오기는 다시 연극 "애스터로이드 시티"의 무대로 돌아간다. 그리고 이번에는 사진기자로서의 본분을 다해 카메라를 다시 손에 쥔다. 앞서 이해할 수 없다고 외쳤던 연극에 대한 자기만의 이해를 얻은 듯, 오기는 반복되는 핵폭발 실험 장면을 다시금 카메라에 담아낸다. 여전히 세상은 황당무계하고 핵폭발은 계속되지만, 이제 그는 그 순간을 기록하고 받아들일 준비가 된 사람처럼 보인다.</P>

        <Divider />
      </MoodWrap>

      {/* ═══════════════════ 05 극중극과 4개의 세계 ═══════════════════ */}
      <SectionHead n="05" title="극중극과 4개의 세계" sub="FOUR NESTED WORLDS" />

      <P>{`영화 '애스터로이드 시티'의 가장 독특한 형식적 장치는 이야기 속에 또 다른 이야기가 들어있는 극중극 구조다. 이 작품의 서사는 크게 네 겹의 층위로 이루어져 있다고 볼 수 있다. `}</P>

      <FourLayersViz
        scrollContainerRef={scrollContainerRef}
        reducedMotion={effectiveReducedMotion}
      />

      <P>이렇게 네 겹의 러시아 인형(마트료시카) 같은 이야기 구조는 관객에게 독특한 인지 경험을 선사한다. 배우들은 극중극에서 두 개의 역할을 동시에 연기한다. 예를 들어 제이슨 슈왈츠먼은 연극 속 주인공 사진작가 '오기 스틴벡'이라는 배역을 연기하는 동시에, 그 배역을 맡은 실제 배우 '존스 홀'(작중 배우 오기의 본명) 역할을 연기한다. 스칼릿 조핸슨도 마찬가지로 극중 배우와 배역의 이중적 면모를 보여준다. 이런 다층적 설정 덕분에 캐릭터와 주제에 대한 복합적인 해석이 가능해지지만, 처음 볼 때는 다소 혼란을 줄 수도 있다. 관객은 지금 보는 장면이 어떤 층위의 이야기인지를 지속적으로 인지하면서 따라가야 하기 때문이다.</P>

      <Divider />

      {/* ═══════════════════ 06 3이 만들어내는 질서 ═══════════════════ */}
      <SectionHead n="06" title="3이 만들어내는 질서" sub="THE ORDER OF THREE" />

      <FullBleedImg src={imgImage24} h="h-[280px]" />

      <P>영화 전반에 걸쳐 유독 자주 등장하는 요소가 있는데, 바로 숫자 '3'이다. 이 반복되는 '3'의 패턴은 극의 사건 전개와 구조에 일정한 질서감을 부여하는 장치로 읽힌다.</P>

      <div className="py-8">
        <HGallery images={[img20260209420201, img20260209423191, img20260209430461, img20260209421521, img20260209438121, img20260209421031]} />
      </div>

      <P>{`오기에게는 자녀가 3명 있다. 오기의 아내는 3주 전에 세상을 떠났다. 연극은 3명의 제작진이 만들었다. 차 수리의 세 번째 경우. 세 번째 편지. 연설의 3막, 영화의 3막 구조. `}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={imgImage23} h="h-[240px]" side="left" />
      </div>

      <P>이렇듯 영화 곳곳에서 '3'이라는 숫자가 반복되며, 이야기의 구조적 뼈대에 일정한 패턴과 질서를 부여한다. 관객으로서는 마치 모든 문제나 사건이 3이라는 완결된 세트 안에서 해결될 것처럼 느끼게 되는 효과도 있다. (예를 들어, 자동차 수리 장면에서 "제3의 해결책"이 제시되듯이, 이야기의 결말도 3막 구조나 세 번째 시도에서 나오지 않을까 기대하게 만드는 식이다.) 고전적인 희곡이 3막으로 구성되는 경우가 많다는 점을 떠올리면, 감독이 은연중에 이 전통적 구조를 따라가는 듯한 인상을 주기도 한다.</P>

      {/* Big "3" watermark */}
      <Fade className="flex items-center justify-center h-[100px] overflow-hidden">
        <span className="font-['Playfair_Display',serif] text-[180px] text-white/[0.02] leading-none select-none">3</span>
      </Fade>

      <Divider />

      {/* ═══════════════════ 07 갑작스러운 4의 등장 ═══════════════════ */}
      <MoodWrap from="#050505" to="#050805">
        <SectionHead n="07" title="갑작스러운 4의 등장" sub="THE SUDDEN FOURTH" />

        <ImagePair src1={img20260209423501} src2={img20260209423581} />

        <P>그런데 영화 중반부에 이르러, 그렇게 반복되던 '3'의 법칙이 뜻밖의 방식으로 깨지는 순간이 찾아온다. 밤중에 천문대에서 하늘을 관측하던 장면을 떠올려보자. 처음에는 3개의 빨간 별빛(신호)이 밤하늘에 보인다. 그런데 이내 정체를 알 수 없는 네 번째 불빛, 그것도 기존과 색이 다른 초록색 불빛이 느닷없이 나타난다. 그리고는 믿기 힘든 일이 벌어진다. 외계인이 갑자기 등장하여 애스터로이드 시티의 상징인 거대한 운석(소행성)을 통째로 집어 들고 UFO를 타고 사라져버린 것이다.</P>

        <div className="mt-10 mb-10">
          <FullBleedImg src={img20260209433091} h="h-[240px]" />
        </div>

        <P>관객 입장에서는 황당하고 뜬금없는 사건이다. 갑작스런 외계인은 등장은 물론이고, 앞서 모든 일이 '3'이라는 정연한 패턴 속에서 흘러가던 중 돌연 예기치 않은 '4'번째 요소가 끼어들어 기존 질서를 교란해버렸기 때문이다. 극중 인물들도 당혹스러워한다. 사람들은 "분명 외계인에게는 어떤 의도가 있을 것"이라고 추측하며 군대를 동원해 대비 태세를 갖춘다. 그러나 훗날 밝혀진 외계인의 행동 이유는 황당하게도 "분류 작업"이었다. 우리의 이성으로는 도저히 납득하기 힘든, 악동 같은 농담 같은 이유다.</P>

        <div className="mt-10 mb-10">
          <InsetImg src={imgImage18} h="h-[240px]" side="right" />
        </div>

        <P>{`(2)의 흑백 층위에서 연출가 슈버트 그린이 무대 소품 창고에서 외계인과 UFO 소품을 챙기는 장면이 나온다. 즉, 극중 연출가가 연극의 3막 무대에 투입할 깜짝 장치로 외계인 출현을 계획하고 있었음을 보여준다. 이때 재미있는 디테일은 연출가 캐릭터의 이름이 슈버트 "그린"(Green)이라는 점이다. 앞서 외계인이 나타날 때 핵심 단서가 되었던 것이 초록(녹색) 불빛이었는데, 마치 이를 암시하듯 연출가 이름에 녹색(Green)이 포함되어 있다. 이는 일종의 언어유희적 디테일로 볼 수도 있고, 더 나아가 웨스 앤더슨 감독이 영화 세계의 절대적 창조자임을 드러내는 장치로도 해석할 수 있다. 즉, 극중 연출가에게 '그린'이라는 이름을 부여한 것은 다름 아닌 이 이야기를 만든 실제 창작자(감독) 자신일 테니 말이다. 또한 영화 속 가상의 외계인 행성 이름이 매그니박스 27(Magnavox-27)인데, 이는 1950년대 가전제품 브랜드명이자 라틴어로 "거대한 목소리"라는 뜻이다. 정작 외계인은 극중 한 마디의 대사도 하지 않으니 아이러니가 아닐 수 없다. (흥미롭게도 이 외계인 역을 연기한 배우는 제프 골드블럼으로, 현실에서는 멋진 저음 목소리로 유명한 배우다. 감독은 이런 식의 언어유희와 참조 놀이를 즐긴다.) 결국 외계인의 난입으로 보이는 사건조차 실은 이야기 창조자가 심어둔 일종의 허락된 혼돈인 셈이다.`}</P>

        <Divider />
      </MoodWrap>

      {/* ═══════════════════ 08 외계인과 부조리 ═══════════════════ */}
      <SectionHead n="08" title="외계인과 부조리:실존주의" sub="LE MYTHE DE SISYPHE" />

      <FullBleedImg src={imgImage25} h="h-[300px]" />

      <P>그렇다면 영화 속 외계인은 무엇을 상징할까? 철학자 알베르 카뮈의 사상을 빌려보면, 이 외계인은 다름 아닌 부조리(Absurd) 그 자체를 가리킨다고 볼 수 있다. 부조리란 인간의 이성으로는 도무지 이해할 수 없는 세상의 무질서와 혼돈을 뜻한다. 카뮈는 이를 "우주의 부드러운 무관심"이라고 수사적으로 표현한 바 있다. 이는 세상사가 거대한 계획에 따라 굴러가는 것이 아니라, 마치 우주가 인간에게 아무 관심이 없기 때문에 일어나는 대로 일어나는 것처럼 보인다는 의미다.</P>

      <div className="mt-10 mb-10">
        <InsetImg src={imgImage26} h="h-[240px]" side="left" />
      </div>

      <P>{`조금 맥락을 넓혀 실존주의 철학 두 거장, 장폴 사르트르와 알베르 카뮈의 생각을 짚어보자. (물론 카뮈 본인은 전통적인 실존주의자로 불리는 것을 거부했고 사르트르와 노선을 달리하지만, 편의상 함께 언급한다.) 우선 사르트르를 보자. 그의 유명한 말 "실존은 본질에 앞선다"는 인간은 본질적 목적 없이 이 세상에 던져졌으며, 이후 자신의 선택과 행동으로 스스로의 본질을 만들어간다는 뜻이다. 사르트르의 소설 <구토>의 주인공을 보면, 그는 자신이 존재한다는 사실 자체에서 올라오는 알 수 없는 불안과 메스꺼움에 시달린다. 그를 구원해주는 것은 다름 아닌 음악과 글쓰기 같은 행위였다. 이를 통해 그는 자기 존재를 받아들이고 스스로 삶의 의미를 창조해나간다. 사르트르는 이에 대해 "우리는 '자유롭도록' 선고받았다. 태어나는 것은 선택할 수 없었지만 일단 존재하는 순간부터는 우리가 하는 모든 일에 책임을 져야 하기 때문이다"라고 설명했다. 다시 영화로 돌아와 보면, 배우 오기가 "이 연극이 이해가 안 돼!"라며 무대를 박차고 나온 상황은 <구토>의 주인공이 겪는 실존적 위기와도 닮아 있다. 배우 오기는 자신이 처한 배역(존재)에 대해 무의미함을 느끼며 괴로워했지만, 이후 사진 예술의 의미를 되찾고 나서야 비로소 그 배역에 가치를 부여할 수 있게 된다. 이는 사르트르 식으로 말하자면, 자유롭게 던져진 자신의 존재에 스스로 의미를 부여한 사례라 할 수 있을 것이다.`}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage27} h="h-[280px]" />
      </div>

      <PullQuote source="알베르 카뮈, 『시지프 신화』">"우리는 시지프를 행복한 사람으로 상상해야 한다."</PullQuote>

      <P>{`다음으로 카뮈를 살펴보자. 카뮈는 에세이 <시지프 신화>에서 그리스 신화 속 형벌 받은 인간 시지프를 통해 부조리한 인간 조건을 보여준다. 시지프는 거대한 바위를 산 정상까지 굴려 올리지만, 정상에 닿으면 바위는 다시 아래로 굴러 떨어진다. 이 무의미하고 끝이 없는 노동을 영원히 반복하는 시지프는 현대를 살아가는 우리 인간의 모습을 극단적으로 비유한 존재다. 카뮈에 따르면 시지프의 진정한 비극은 그 노동 자체에 있지 않다. 자신의 처지가 부조리하다는 것을 의식하는 순간 진짜 비극이 시작된다. 그러나 역설적이게도 바로 그 각성한 의식이 시지프가 형벌을 이겨낼 수 있는 승리의 원천이 된다. 시지프가 산을 내려오며 자신의 운명을 명확히 자각하는 그 순간, 그는 이미 자기 운명보다 우위에 서 있는 것이다. 카뮈는 에세이를 이렇게 끝맺는다. "우리는 시지프를 행복한 사람으로 상상해야 한다." 부조리한 세상 속에서도 각성한 인간은 자신만의 만족과 의미를 찾아갈 수 있다는 메시지다.\n\n실존주의 철학을 다루었던 또다른 영화 '그 남자는 거기 없었다'가 카뮈의 '이방인'을 소재로 삼았다면, '애스터로이드 시티'는 '구토'와 '시지프 신화'를 기반으로 한다고 볼 수 있다.\n\n다시 영화로 돌아오면, 외계인의 첫 등장은 앞뒤 맥락도 없이 불쑥 일어난 터라 실로 이해 불가능한 부조리 그 자체였다. 사람들은 그 이유를 찾지 못해 전전긍긍한다. 혹자는 "외계인이 인간을 시험하려 한다"는 음모론을 늘어놓고, 군부는 계엄령을 내리고 마을 전체를 격리시킨다. 이는 마치 갑작스레 들이닥친 부조리 앞에서 인간들이 보이는 전형적인 반응을 풍자한다. (우리가 예기치 못한 재난이나 사건을 겪을 때, 종종 납득할 만한 이유를 찾지 못하면 음모론이나 근거 없는 믿음에 기대는 모습을 떠올려 보자) 그러나 끝내 드러난 외계인의 행동 목적은 앞서 언급했듯 그저 장난스럽기까지 한 분류 작업이었고, 깊은 의미도 없었다. 이는 현실의 부조리한 사건들과 다르지 않다. 때로는 사랑하는 이를 잃는 일처럼 가슴 찢어지는 비극조차, 우주의 무심함 속에서 불쑥 벌어지는 무의미한 사건일 수 있다는 점을 영화는 시사한다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209435461} h="h-[240px]" side="right" />
      </div>

      <P>웨스 앤더슨 감독은 이러한 부조리의 한복판에서 영화의 중요한 대사로 "잠들지 않으면 깨어날 수 없다"를 제시한다. 이 말은 마치 카뮈가 시지프 신화에서 전한 메시지를 영화적으로 압축한 듯한 울림을 준다. 완전히 이해할 수 없는 일들이 닥칠지라도, 언젠가 다시 깨어나기 위해서는 일단 잠에 들어야 한다—즉 절망적인 상황에서도 희망을 찾기 위해 잠시 현실을 벗어나 보는 행위가 필요하다는 뜻으로 해석할 수도 있다. 이것은 실존주의적 위기에서 벗어나는 하나의 방법이자, 예술이 우리에게 제공해줄 수 있는 구원과도 맞닿아 있다. 꿈을 꾸듯 예술의 세계에 잠겨보라는, 그래서 현실을 새로운 관점으로 바라보라는 조용한 권유처럼 들리기도 한다.</P>

      <Divider />

      {/* ═══════════════════ 09 창조자의 결함 ═══════════════════ */}
      <SectionHead n="09" title="창조자의 결함" sub="FLAWS OF THE CREATOR" />

      <FullBleedImg src={img20260209440251} h="h-[280px]" />

      <P>영화 곳곳에는 극 중 창작자들의 한계를 드러내는 메타적인 장면들이 숨어 있다. 이는 영화의 주제인 부조리와 맞물려 예술 창작 과정의 난맥을 보여주기도 한다. 우선 (2)층위인 연극 제작 뒷이야기 속 한 장면을 보자. 극작가 콘래드 어프와 배우 오기가 주고받는 대화 중 이런 부분이 있다.</P>

      {/* Script dialog */}
      <div className="px-6 py-8">
        <Fade>
          <div className="border-l-[2px] border-white/8 pl-5">
            <DialogLine speaker="배우 오기" line="왜 오기는 버너(가스레인지)에 손을 댄 거죠?" />
            <DialogLine speaker="극작가 콘래드" line="솔직히 나도 잘 몰라. 의도와 달리… 쓰다 보니 그렇게 됐어." />
            <DialogLine speaker="배우 오기" line="전 그가 가슴이 뛰는 핑곗거리를 찾는 걸로 해석했어요." />
            <DialogLine speaker="극작가 콘래드" line="그걸 대사에 넣을까?" />
          </div>
        </Fade>
      </div>

      <P>{`이 대화는 메타적이다. 극중 연극 "애스터로이드 시티"에서 오기(사진작가 캐릭터)가 행한 행동에 대해, 그 창조자(작가)조차 뚜렷한 설명을 가지고 있지 못함을 보여준다. 결국 배우의 해석을 듣고 나서야 "그걸 보완할까?" 하고 고민하는 작가의 모습은, 창작 과정 자체가 모호함과 우연으로 가득 차 있으며 완성 후의 의미 부여는 또 다른 과정임을 드러낸다. 이는 예술 창작의 부조리함을 드러내는 동시에, 작품이 완성되고 나면 창작자의 손을 떠나 여러 해석에 열려 있음을 보여주는 사례다. (문학이든 영화든 일단 세상에 나온 작품은 독자와 관객이 새로운 의미를 부여하며 완성시키는 것이라는 롤랑 바르트의 '저자의 죽음' 같은 개념이 떠오르기도 한다.)`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209429321} h="h-[240px]" side="left" />
      </div>

      <P>{`(3)층위의 TV 쇼 진행자인 사회자 역시 마찬가지다. 영화 도입부에 사회자는 흑백 TV 화면 속에서 관객(가상의 TV 시청자)에게 말을 건네며, "지금부터 현대 연극 창작 과정을 보여주겠다"고 친절히 설명해준다. 얼핏 보면 그는 극중극 바깥 세계까지 모두 꿰뚫고 해설해주는 전지적 화자처럼 보인다. 그러나 그렇게 믿음직스럽던 사회자마저 후반부에 가면 혼란을 드러낸다. 컬러 화면의 연극 본무대 장면에 이 사회자가 불쑥 고개를 들이밀고 나왔다가, 주변을 두리번거리며 "아차, 나는 안 나오는 장면이지"라고 중얼거리고는 슬그머니 퇴장해버리는 것이다. 이것은 사회자조차 자신이 설명하던 연극의 진행을 완벽히 통제하거나 알고 있지 못하다는 뜻이다. 결국 (3)층위에서 절대자처럼 굴던 그도 이야기 속 한 인물에 불과했음을 드러내는 셈이다.\n\n이러한 장치들은 관객으로 하여금 영화의 메타극적 성질을 더욱 실감하게 만든다. 연극 안의 인물들뿐 아니라, 그 연극을 만든 창작자들과 심지어 그것을 해설해주는 이까지 각자의 모호함과 한계를 갖고 있다. 모든 것을 꿰뚫어 설명해줄 만능의 해설자는 없으며, 이야기는 창조자의 의도대로만 흘러가는 것이 아니라는 것을 영화는 보여준다. 이는 "부조리한 세상에서 절대적인 지식이나 권위란 존재하지 않는다"는 철학적 주제와도 연결된다. 또한 웨스 앤더슨 감독 자신이 이러한 연출을 통해, 관객에게도 질문을 던지는 창조자의 위치에 서 있음을 느끼게 한다.`}</P>

      <Divider />

      {/* ═══════════════════ 10 엔딩, 제 4의 벽 ═══════════════════ */}
      <SectionHead n="10" title="엔딩, 제 4의 벽" sub="BREAKING THE FOURTH WALL" />

      <FullBleedImg src={img20260209436091} h="h-[300px]" />

      <P>{`영화의 클라이맥스 격인 결말 부분에서는 앞서 언급된 모든 층위와 주제가 한데 어우러지며, 웨스 앤더슨 특유의 제4의 벽을 넘나드는 연출이 빛을 발한다. 연극 "애스터로이드 시티" 본막이 끝나갈 무렵, 무대 위 컬러 세계의 배우들과 무대 뒤 흑백 세계의 인물들이 한데 모여들어 합창 장면을 이룬다. 그리고 관객의 뇌리에 깊이 남을 한 문장을 다 함께 외친다.\n\n"잠들지 않으면 깨어날 수 없다!"\n\n이 구절을 합창하는 순간, 원래 흑백이었던 무대 뒤 인물들까지 모두 컬러를 되찾으며 하나의 화면에 녹아든다. 현실과 극, 창작자와 배역의 경계가 완벽히 허물어지는 장면이다. 카메라는 천천히 팬(pan)하며 앞서 언급한 3명의 제작자를 차례로 비춘다. 콘래드 어프(극작가), 슈버트 그린(연출가), 그리고 연기 코치(윌렘 대포 분)가 카메라 앞에 모습을 드러낸다. 슈버트 그린과 연기 코치 등 다른 인물들은 배우들과 함께 "잠들지 않으면 깨어날 수 없다"를 합창하며 구호를 외치지만, 정작 (1)층위 연극의 창조주였던 콘래드 어프는 아무 말도 하지 않은 채 조용히 카메라를 응시하기만 한다. `}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209436371} h="h-[240px]" side="right" />
      </div>

      <P>{`바로 그때, 갑자기 외계인이 다시 한 번 모습을 드러낸다.(!) (3)층위의 TV 사회자가 외계인의 퇴장 장면을 지켜보고 있다가 무대 쪽을 돌아본다. 그리고 이내 사회자는 고개를 돌려 정면의 카메라, 즉 우리 관객을 똑바로 응시한다. 앞서 콘래드 어프가 그랬던 것처럼, 사회자 역시 아무 말 없이 잠시 카메라를 응시한다. 그리고 마침내 무대 조명이 모두 꺼지며 연극이 끝나고, 곧이어 영화도 막을 내린다.\n\n이 일련의 엔딩 장면들은 여러 겹의 의미를 담고 있다. 우선 (1)층위 극중극의 창조주였던 콘래드 어프와, (3)층위에서 메타 해설자 역할을 하던 사회자가 동일선상에 놓인다. 둘 다 마지막에 관객을 똑바로 바라보며 침묵하는 것이다. 이는 그들이 더 이상 이야기 속 절대적인 권위자나 전지전능한 해설자가 아니며, 궁극적으로는 관객과 같은 위치에 서 있음을 시사한다. 동시에 이들을 이렇게 배치한 진정한 창조자는 (4)층위에 존재하는 웨스 앤더슨 감독 자신임을 암묵적으로 드러낸다. 콘래드 어프가 창조한 연극 세계와, TV 사회자가 존재하는 메타 세계를 모두 만들어 통제하는 이는 바로 현실의 감독이기 때문이다. (예컨대, 극중 사회자가 컬러 세계에 잘못 끼어드는 장면을 감독이 의도적으로 삽입한 것처럼 말이다.)`}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage28} h="h-[280px]" />
      </div>

      <P>{`'4'라는 숫자를 떠올려 보면, 이는 흔히 영화에서 말하는 "제4의 벽"과 자연스럽게 연결된다. 웨스 앤더슨의 영화 세계에서는 인물들이 관객에게 직접 말을 걸거나 극의 인위적 장치를 드러내는 방식으로 제4의 벽을 허무는 연출이 종종 나타난다. 이번 영화에서도 초반부 TV 사회자가 "<애스터로이드 시티>는 허구입니다"라고 선언하는 장면이 있었다. 그러나 흥미롭게도 이 발언은 실제 극장에 앉아있는 영화 관객을 향한 것이 아니라, (3)층위 설정상 TV 쇼의 극중 시청자들에게 하는 말이었다. 다시 말해, 웨스 앤더슨은 마치 제3.5의 벽쯤 되는 지점에서 살짝 관객의 몰입을 깨우는 장난을 친 셈이다.\n\n그렇다면 이 영화에서 실제 제4의 벽이 깨지는 순간은 언제일까? 바로 방금 이야기한 엔딩 장면이 그에 해당한다. 극중극 배우들과 제작자들이 한 화면에 모여 "잠들지 않으면 깨어날 수 없다"를 외친 직후 사회자가 관객을 응시하는 그 순간, 영화는 완전히 제4의 벽을 넘어 현실의 관객과 마주한다. 더 직접적으로는, 영화가 완전히 끝난 후 엔딩 크레딧이 모두 올라간 뒤에 들려오는 노래 가사 한 구절이 있다. 화면이 끝나고 암전된 상태에서 조용히 흐르는 음악의 가사는 단 하나의 문장, "Wake Up"(일어나)이다. 이는 극중 인물들이 합창했던 "잠들지 않으면 깨어날 수 없다"와 맥락을 같이하는 말로서, 이번에는 영화 밖 현실의 관객에게 직접적으로 건네는 메시지처럼 들린다. 마치 브레히트의 소격 효과(낯설게 하기)처럼 관객에게 "자, 이제 일상으로 깨어나십시오"라고 당부하는 장치다. 하지만 이것을 단순히 극중극 기법상의 소격효과로 치부하기에는, 영화가 전달하는 정서적 울림이 매우 진심 어린 위로처럼 느껴진다. 영화가 끝날 떄 'Wake Up'을 통해 '4'의 벽을 깬 것으로 미루어 볼 때, 웨스 앤더슨은 잠에 든다는 것을 영화로 생각하고 있음(혹은 더 넓은 범주의 예술)을 알 수 있다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={img20260209437231} h="h-[260px]" side="left" />
      </div>

      <P>{`영화의 시작과 끝을 비교해보면, 웨스 앤더슨의 의도가 더욱 분명해진다. 영화 도입부에서는 기차가 화면 왼쪽에서 오른쪽으로 달려 나가고, 카메라는 시계 방향으로 90도 팬 하여 근처 카페를 비춘 후 우측으로 트래킹하여 모텔의 "Vacancy / No Vacancy" 네온사인을 클로즈업한다. 카메라가 그 표지판을 비추는 순간 빨간 불빛의 "NO" 부분이 켜지며 "No Vacancy" (객실 만실)임을 보여주었다. 반대로 영화의 마지막 장면에서는 이 연출이 정확히 거꾸로 전개된다. 모텔 네온사인의 "Vacancy / No"를 다시 비추는데, 이번에는 초록색 "Vacancy" 불이 켜져 객실 공실(Vacancy)임을 알린다. 이어서 카메라는 좌측으로 트래킹하며 카페를 지나 반시계 방향으로 90도 팬 하여 철로를 비춘다. 잠시 후 열차가 오른쪽에서 왼쪽으로 지나 화면 밖으로 사라진다.\n\n처음과 끝 장면이 거울 대칭처럼 반대 방향으로 구성된 것이다. 이는 "이 모든 것은 철저히 계산된 연출의 결과물"임을 은연중에 드러낸다. 마치 영화 내내 디테일 하나하나까지 장인처럼 배열해온 웨스 앤더슨이 마지막에 와서 관객에게 살짝 윙크를 보내는 듯하다. 결국 엔딩 크레딧 후 흘러나오는 "Wake Up"이라는 한마디는 제4의 벽을 넘어 현실의 우리에게 직접 닿는 감독의 목소리로 느껴진다. 세상은 우리에게 친절히 답을 알려주지 않을지도 모른다. 어쩌면 신이라는 존재가 없다거나, 있어도 침묵할 수 있다는 씁쓸한 깨달음 앞에서, 웨스 앤더슨은 관객들에게 조용히 깨어날 것을 권유한다.`}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage29} h="h-[260px]" />
      </div>

      <P>{`바쟁은 영화관의 어둠 속에서 관객들이 집단적인 꿈을 꾼다고 말했다. 영화는 현실의 잠(망각, 혹은 일시적 죽음)을 통해 도달할 수 있는 또 다른 각성의 상태다. '애스터로이드 시티'에서 '잠'은 연극(허구) 속으로의 몰입을 의미하며, '깨어남'은 그 허구를 통해 현실의 고통을 새로운 시각으로 마주하는 것을 뜻하는 것이다.`}</P>

      <Divider />

      {/* ═══════════════════ 11 상실에 대응하는 방식 ═══════════════════ */}
      <SectionHead n="11" title="상실에 대응하는 방식" sub="ART · RELIGION · PHILOSOPHY" />

      <FullBleedImg src={imgImage31} h="h-[280px]" />

      <P>영화 속 인물들은 각자의 방식으로 상실과 부조리에 대응한다. 이를 크게 세 갈래로 나눠볼 수 있는데, 이는 인류가 전통적으로 삶의 고통과 무의미에 맞서온 예술(Art), 종교(Religion), 철학(Philosophy)의 세 범주와도 맞닿아 있다.</P>

      {/* ART */}
      <div className="mt-8 px-6"><Fade><p className="font-['Cinzel',sans-serif] text-[10px] text-[#c4956a] tracking-[4px]">ART</p></Fade></div>

      <div className="mt-4 mb-10">
        <InsetImg src={img20260209431251} h="h-[200px]" side="right" />
      </div>

      <P>예술 – 사진작가인 오기에게 예술은 다름 아닌 사진이다. 그는 카메라로 사랑하는 사람들과 순간들을 기록함으로써 상실의 고통에 맞선다. 앞서 꿈속 장면에서 아내(를 연기한 배우)가 "잘 나오면 좋겠네"라고 말했을 때 오기는 "내 사진은 항상 잘 나와"라고 답했다. 이는 사진가인 오기가 사진을 통해 사랑을 영원히 간직하겠다는 다짐으로 읽힌다. 실제로 그는 아내와의 첫 만남을 사진으로 남겼고, 그 사진이 그녀의 추억을 영원히 담아 주었다. 이렇게 예술적 창작 행위는 부조리 속에서도 새로운 의미와 아름다움을 만들어내는 인간의 대응 방식이다.</P>

      {/* RELIGION */}
      <div className="mt-8 px-6"><Fade><p className="font-['Cinzel',sans-serif] text-[10px] text-[#6b8a9a] tracking-[4px]">RELIGION</p></Fade></div>

      <div className="mt-4 mb-10">
        <InsetImg src={img20260209438351} h="h-[200px]" side="left" />
      </div>

      <P>{`종교 – 영화 속 인물들은 중요한 순간마다 기도를 드리는 모습이 나온다. 과학대회에 온 아이들은 식사 전에 감사 기도를 올리고, 세 손녀를 둔 할아버지는 밤새 코요테가 시신을 훔쳐가지 않게 해달라고 손녀들과 함께 기도한다. 한밤중 카우보이들이 모닥불가에서 부르는 노래 <Dear Alien (Who Art in Heaven)>은 기독교 주기도문 "하늘에 계신 우리 아버지"를 패러디한 가사로 시작된다. 즉, 사람들은 알 수 없는 외계의 존재(Alien)에게 마치 신에게 빌듯 노래하고 기원한다. 이는 종교적 신앙과 의례가 상실과 불안 속에서 위안과 질서를 부여하는 역할을 함을 보여준다. 비록 이 영화에서는 우주에 기원하는 모습이 살짝 유머러스하게 묘사되지만, 결국 절박한 순간 인간은 기도를 올림으로써 의미를 찾고자 한다.`}</P>

      {/* PHILOSOPHY */}
      <div className="mt-8 px-6"><Fade><p className="font-['Cinzel',sans-serif] text-[10px] text-[#9a8a6b] tracking-[4px]">PHILOSOPHY</p></Fade></div>

      <div className="mt-4 mb-10">
        <InsetImg src={imgImage30} h="h-[200px]" side="right" />
      </div>

      <P>{`철학 – 영화에서 직접 철학 담론이 등장하진 않지만, 몇몇 대사를 통해 삶의 의미를 찾으려는 철학적 태도가 드러난다. 여행 온 두 부자의 대화를 보자. 아들이 내기를 하자고 조르는 상황에서 그의 아버지는 아들에게 왜 내기를 재촉하는지 묻는다. 이에 아들은 "그거라도 하지 않으면 내 존재를 누가 알아줄 것 같지 않아서요"라고 답한다. 또 우드로는 밤하늘을 올려다보며 "어쩌면 우주 어딘가에 우리 삶의 의미가 있을지도 몰라요"라고 말한다. 사춘기 소년의 입을 빌려, 광활한 우주 속에서 인간 존재의 의미를 묻는 실존적 질문을 던진 것이다. `}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage32} h="h-[260px]" />
      </div>

      <P>{`이렇듯 영화 속 캐릭터들은 각자 삶의 의미, 존재의 가치에 대해 사유하고 탐색하는 모습을 보여준다. 누군가는 학문과 이성에서 희망을 찾고, 누군가는 사랑하는 사람과의 대화에서 깨달음을 얻는다. 이는 철학적 성찰과 대화가 부조리 속에서도 인간이 의미를 찾는 중요한 방식임을 시사한다.\n\n\n\n이처럼 예술-종교-철학이라는 세 갈래는 인류가 오랜 세월 삶의 부조리와 상실을 직면하며 발전시켜온 대응 방식이다. 마치 철학자 헤겔이 말한 절대정신의 발전 과정처럼, 인간은 때로는 예술로, 때로는 신앙으로, 때로는 철학적 사고로 삶의 고통을 이해하고 극복하려 애써왔다. 영화 속에 반복되었던 숫자 3도 이러한 세 가지 방식(질서)을 상징적으로 보여주는 장치로 읽힌다.\n\n그렇다면 웨스 앤더슨은 이 영화 '애스터로이드 시티'를 통해 그 다음 단계를 제시하는 걸까? 앞서 언급한 다층 구조에서 네 번째 층위(4)에 위치한 것이 바로 영화 자체, 즉 종합 예술로서의 영화였다. 이 영화는 예술적 요소, 종교적 암시, 철학적 사색을 모두 아우르며 관객에게 메타적인 이야기를 전달한다. 이는 마치 예술-종교-철학이 융합된 제4의 방식, 곧 영화 예술 자체가 부조리에 대응하는 총체적 수단이라고 말하는 듯하다. 실제로 영화라는 매체는 문학, 연극, 음악, 미술, 무용 등 여러 예술이 합쳐진 제7의 예술로 불리며, 복합 예술 양식으로서 현실을 담아내고 때로는 초월하기도 한다. 영화 <애스터로이드 시티>는 이러한 복합 예술의 힘으로 부조리한 세계에 대한 하나의 응답을 제시하고 있다고 볼 수 있다.`}</P>

      <div className="mt-10 mb-10">
        <InsetImg src={imgImage33} h="h-[240px]" side="left" />
      </div>

      <P>{`(참고로, 헤겔 철학에서 예술 → 종교 → 철학의 순차적 발전을 거쳐 절대정신에 도달한다고 하지만, 일부 해석자들은 최종적으로 다시 예술로의 회귀를 이야기하기도 한다. 이 맥락을 빌리자면, 영화 <애스터로이드 시티>는 예술-종교-철학의 통합적 산물로서 절대정신의 표현인 예술 작품 자체로 승화된 셈이다. 즉, 웨스 앤더슨은 영화라는 종합 예술을 통해 부조리한 세계를 해석하고 위로하며 관객과 교감하고자 한 것이다.)`}</P>

      <div className="mt-10 mb-10">
        <FullBleedImg src={imgImage34} h="h-[220px]" />
      </div>

      <P>{`이 즈음에서 다시 한번 3과 4의 관계를 짚어보도록 하자. 3은 문제인 동시에 해결책이었다.
오기는 3명의 자녀에게 3주전 아내가 사망하였음을, 앞으로는 더 이상 볼 수 없음을 설명해야한다.
그의 자동차는 3번째 경우에 해당하는 문제를 겪고 있다.
반면, 밋지를 연기하는 배우가 극에 복귀한 것은 3번째 편지 덕분이고 애스터로이드 시티는 3명의 연출가가 연출한 3막 구조로, 그 안에는 또다시 3막의 구성의 액자식 구성이 있다.\n\n4를 같은 방식으로 해석해보자.
외계인은 4번째 불빛으로 등장하였다. 이성으로 이해할 수 없는 등장으로, 외계인을 연기하는 배우도 그 의미를 모른다. 철학적으로는 부조리에 해당한다.
이에 대응되는 해결책은 뭘까? 
영화의 엔딩 대사를 복기해보자. 극중 인물들은 카메라를 응시하여 '잠들지 않으면 깨어날 수 없어'를 외친다. 이때, 인물들은 제 4의 벽을 깨서 관객에게 말을 하는 동시에 색상을 부여받는다. 즉, 이는 (4)의 층위의 창조자인 웨스 앤더슨이 '편집'을 통해서 부여한 영화적 특성이라는 것이다. 4의 층위인 영화를 통해, 제 4의 벽을 깨며 가장 영화다운 방식으로 관객에게 그 해결책을 제시하며 영화는 끝이난다.`}</P>

      <Divider />

      {/* ═══════════════════ 12 결말 ═══════════════════ */}
      <SectionHead n="12" title="결말" sub="FINALE" />

      <FullBleedImg src={imgImage35} h="h-[300px]" />

      <PullQuote>"The show must go on."</PullQuote>

      <P>{`이제 모든 이야기를 종합해보자. 웨스 앤더슨은 영화 '애스터로이드 시티'를 통해 무엇을 말하고자 했을까? 한마디로, 세상에는 어쩌면 삶의 명확한 의미가 없을지도 모른다는 깨달음이다. 언제 어디서 핵폭발이 터질지, 어떤 외계인이 불쑥 나타나 우리 삶의 일부를 앗아갈지 알 수 없는 것이 현실이다. 우리의 이성과 상식을 벗어난 일들이 일어나고, 때로는 그 어떤 설명도 찾을 수 없는 부조리에 직면하기도 한다. 갑작스레 사랑하는 이를 잃는 일처럼 말이다. 그리고 절대적인 창조주(신) 혹은 극작가는 때론 침묵하고, 사회자(해설자)조차 모든 것을 설명해주지 못한다. 한마디로 인생이라는 연극은 때때로 이해 불가능한 채로 계속된다.\n\n그러나 그렇다고 해서 모든 것이 허무한 것만은 아니다. 웨스 앤더슨은 각자 나름의 방식으로 부조리에 맞설 수 있다고 조용히 응원한다. 어떤 이는 예술을 통해, 어떤 이는 신앙에 기대어, 또 어떤 이는 철학적 성찰로 삶을 견뎌낼 것이다. 비록 지금 당장은 "이 연극(인생)이 도무지 이해가 안 돼!"라고 외치고 싶을 만큼 혼란스럽더라도, 결국 연극은 계속되어야 한다(The show must go on).\n\n극중 배우 오기가 그랬듯, 우리도 때론 무대를 박차고 나가 휴식과 성찰의 시간(잠과 꿈)을 가져야 할지 모른다. 그리고 충분히 자신을 추스르고 다시 무대로 복귀했을 때, 비록 세상의 본질이 여전히 부조리하더라도 이전과는 다른 시선으로 삶을 이어나갈 힘을 얻게 될 것이다. 웨스 앤더슨은 영화라는 하나의 꿈을 통해 관객들에게 이러한 체험을 선사한다. 현실을 잠시 잊고 영화 속 세계에 흠뻑 빠져들었다가, 엔딩 이후 들려오는 "Wake Up(일어나)" 한마디에 다시 깨어난 관객들은 비록 세상의 문제가 단번에 해결되지는 않더라도 각자만의 해석과 의미를 찾아 삶을 계속해나갈 용기를 얻었을 것이다.\n\n결국 웨스 앤더슨의 메시지는 이것으로 요약된다. 삶은 부조리로 가득할지 모르지만, 그럼에도 불구하고 우리는 각자의 방법으로 의미를 찾고 연극을 이어가야 한다는 것. 신이나 절대자가 명확한 답을 주지 않는 무대 위에서도, "잠들지 않으면 깨어날 수 없다"는 깨달음을 품고 스스로의 이야기로 세상을 채워나가라는 따뜻한 격려가 아닐까. 우리 모두 시지프스처럼 돌을 굴리면서도 행복할 수 있기를, 그리고 때때로 예술이라는 꿈을 통해 위로받으며 다시 깨어나기를, 영화는 조용하지만 명징하게 응원하고 있다.`}</P>

      {/* ═══════════════════ FINALE ═══════════════════ */}
      <div className="py-24 px-6 text-center">
        <Fade>
          <div className="w-10 h-[1px] bg-white/12 mx-auto mb-12" />
        </Fade>
        <Fade delay={0.2}>
          <p className="font-['Playfair_Display',serif] italic text-[26px] text-white/35 leading-[38px] mb-5">
            "Wake Up"
          </p>
        </Fade>
        <Fade delay={0.35}>
          <p className="font-['Noto_Serif_KR',serif] text-[12px] text-white/18 leading-[22px]">
            우리 모두 시지프스처럼 돌을 굴리면서도<br />행복할 수 있기를.
          </p>
        </Fade>
        <Fade delay={0.5}>
          <div className="w-10 h-[1px] bg-white/12 mx-auto mt-12" />
        </Fade>
      </div>

      <div className="py-10 text-center">
        <Fade>
          <p className="font-['Cinzel',sans-serif] text-[12px] text-white/8 tracking-[6px]">ARTÉ</p>
          <p className="font-['Inter',sans-serif] text-[8px] text-white/5 tracking-[3px] mt-2 uppercase">사진과 영화 — Issue 01</p>
        </Fade>
      </div>
    </div>
  );
}
