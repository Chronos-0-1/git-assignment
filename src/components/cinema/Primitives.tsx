import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useScroll, useTransform } from "motion/react";
import { ImageWithFallback } from "../figma/ImageWithFallback";

/* ─── Scroll-triggered fade ─── */
export function Fade({
  children, className = "", delay = 0, direction = "up",
}: {
  children: React.ReactNode; className?: string; delay?: number;
  direction?: "up" | "left" | "right" | "none";
}) {
  const r = useRef<HTMLDivElement>(null);
  const v = useInView(r, { once: true, margin: "-50px" });
  const initial: Record<string, number> = { opacity: 0 };
  if (direction === "up") initial.y = 28;
  if (direction === "left") initial.x = -30;
  if (direction === "right") initial.x = 30;
  return (
    <motion.div ref={r} className={className}
      initial={initial}
      animate={v ? { opacity: 1, y: 0, x: 0 } : {}}
      transition={{ duration: 0.8, delay, ease: [0.25, 0.46, 0.45, 0.94] }}>
      {children}
    </motion.div>
  );
}

/* ─── Body text (always readable on dark bg) ─── */
export function T({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`font-['Noto_Serif_KR',serif] text-[14px] text-[#d4d4d4] leading-[28px] tracking-[0.35px] text-justify whitespace-pre-wrap ${className}`}>
      {children}
    </div>
  );
}

/* ─── Full-bleed image with parallax ─── */
export function FullBleedImg({
  src, h = "h-[320px]", speed = 0.12, caption,
}: {
  src: string; h?: string; speed?: number; caption?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${speed * 100}%`, `${speed * 100}%`]);

  return (
    <Fade>
      <div ref={ref} className={`relative overflow-hidden w-full ${h}`}>
        <motion.div style={{ y }} className="absolute inset-x-0 -top-[15%] -bottom-[15%]">
          <ImageWithFallback src={src} alt="" className="w-full h-full object-cover" />
        </motion.div>
      </div>
      {caption && (
        <p className="font-['Inter',sans-serif] text-[9px] text-white/20 tracking-[0.5px] mt-2 px-6">{caption}</p>
      )}
    </Fade>
  );
}

/* ─── Inset image (with side margins) ─── */
export function InsetImg({
  src, h = "h-[240px]", side, caption,
}: {
  src: string; h?: string; side?: "left" | "right"; caption?: string;
}) {
  const marginClass = side === "left"
    ? "mr-12 ml-6"
    : side === "right"
    ? "ml-12 mr-6"
    : "mx-6";
  return (
    <Fade direction={side === "left" ? "left" : side === "right" ? "right" : "up"}>
      <div className={`relative overflow-hidden rounded-sm ${h} ${marginClass}`}>
        <ImageWithFallback src={src} alt="" className="w-full h-full object-cover" />
      </div>
      {caption && (
        <p className={`font-['Inter',sans-serif] text-[9px] text-white/20 tracking-[0.5px] mt-2 ${marginClass}`}>{caption}</p>
      )}
    </Fade>
  );
}

/* ─── Two images side by side ─── */
export function ImagePair({
  src1, src2, h = "h-[180px]",
}: {
  src1: string; src2: string; h?: string;
}) {
  return (
    <Fade>
      <div className="flex gap-2 px-6">
        <div className={`flex-1 relative overflow-hidden rounded-sm ${h}`}>
          <ImageWithFallback src={src1} alt="" className="w-full h-full object-cover" />
        </div>
        <div className={`flex-1 relative overflow-hidden rounded-sm ${h}`}>
          <ImageWithFallback src={src2} alt="" className="w-full h-full object-cover" />
        </div>
      </div>
    </Fade>
  );
}

/* ─── Section header with editorial typography ─── */
export function SectionHead({ n, title, sub }: { n: string; title: string; sub?: string }) {
  return (
    <Fade className="px-6 mb-8 relative">
      {/* Giant watermark number */}
      <span className="absolute -top-8 -left-1 font-['Playfair_Display',serif] text-[140px] text-white/[0.025] leading-none select-none pointer-events-none">
        {n}
      </span>
      <div className="relative">
        {sub && (
          <p className="font-['Inter',sans-serif] text-[9px] text-white/20 tracking-[4px] uppercase mb-3">{sub}</p>
        )}
        <div className="flex items-end gap-3">
          <span className="font-['Playfair_Display',serif] text-[28px] text-[#57534d]/70 leading-none">{n}</span>
          <span className="font-['Noto_Sans_KR',sans-serif] text-[28px] text-white leading-[36px]">{title}</span>
        </div>
        <div className="w-10 h-[1px] bg-white/10 mt-5" />
      </div>
    </Fade>
  );
}

/* ─── Pull quote (large typography break) ─── */
export function PullQuote({ children, source }: { children: React.ReactNode; source?: string }) {
  return (
    <Fade className="px-6 py-10">
      <div className="border-l-[2px] border-white/10 pl-5">
        <p className="font-['Playfair_Display',serif] italic text-[18px] text-white/60 leading-[30px]">
          {children}
        </p>
        {source && (
          <p className="font-['Inter',sans-serif] text-[9px] text-white/20 tracking-[2px] mt-3 uppercase">{source}</p>
        )}
      </div>
    </Fade>
  );
}

/* ─── Section divider ─── */
export function Divider() {
  return (
    <Fade className="flex items-center justify-center py-16">
      <div className="w-[1px] h-14 bg-gradient-to-b from-transparent via-white/12 to-transparent" />
    </Fade>
  );
}

/* ─── Layer card for 4-world viz ─── */
export function LayerCard({
  index, scrollProgress, label, desc, accent,
}: {
  index: number; scrollProgress: any; label: string; desc: string; accent: string;
}) {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const update = () => setIsCompact(window.innerWidth < 390);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const ySpread = isCompact ? 52 : 70;
  const xSpread = isCompact ? 4 : 6;
  const zSpread = isCompact ? 12 : 20;
  const spread = useTransform(scrollProgress, [0.15, 0.65], [0, 1]);
  const yOff = useTransform(spread, [0, 1], [0, (index - 1.5) * ySpread]);
  const xOff = useTransform(spread, [0, 1], [0, (index - 1.5) * xSpread]);
  const zOff = useTransform(spread, [0, 1], [0, (1.5 - Math.abs(index - 1.5)) * zSpread]);
  const opa = useTransform(spread, [0, 1], [0.3 + index * 0.18, 1]);

  return (
    <motion.div
      style={{ y: yOff, x: xOff, z: zOff, opacity: opa }}
      className={`relative border border-white/10 rounded-sm bg-[#0a0a0a] mb-1 ${isCompact ? "px-3 py-2.5" : "px-4 py-3"}`}
    >
      <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-sm" style={{ backgroundColor: accent }} />
      <p className={`font-['Inter',sans-serif] text-white/80 tracking-[0.5px] ${isCompact ? "text-[10px]" : "text-[11px]"}`}>{label}</p>
      <p className={`font-['Noto_Serif_KR',serif] text-white/30 mt-0.5 ${isCompact ? "text-[9px]" : "text-[10px]"}`}>{desc}</p>
    </motion.div>
  );
}

/* ─── Horizontal scroll gallery ─── */
export function HGallery({ images }: { images: string[] }) {
  return (
    <Fade>
      <div className="overflow-x-auto scrollbar-none">
        <div className="flex gap-3 px-6" style={{ width: "max-content" }}>
          {images.map((src, i) => (
            <div key={i} className="relative w-[220px] h-[150px] shrink-0 overflow-hidden rounded-sm">
              <ImageWithFallback src={src} alt="" className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      </div>
    </Fade>
  );
}

/* ─── Color mood wrapper ─── */
export function MoodWrap({ from, to, children }: { from: string; to: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const bg = useTransform(scrollYProgress, [0, 0.5, 1], [from, to, from]);
  return <motion.div ref={ref} style={{ backgroundColor: bg }}>{children}</motion.div>;
}

/* ─── Dialog line ─── */
export function DialogLine({ speaker, line }: { speaker: string; line: string }) {
  return (
    <div className="mb-4">
      <span className="font-['Inter',sans-serif] text-[9px] text-[#8a7e6b] tracking-[2px] uppercase">{speaker}</span>
      <p className="font-['Noto_Serif_KR',serif] text-[14px] text-white/80 leading-[26px] mt-1">"{line}"</p>
    </div>
  );
}
