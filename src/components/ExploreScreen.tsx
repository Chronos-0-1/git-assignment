import React, { useState } from "react";
import { ImageWithFallback } from "./figma/ImageWithFallback";

const recentMagazines = [
  {
    id: 1,
    image: "https://images.unsplash.com/photo-1675794211124-44532df8c3ee?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=600",
    title: "THE VOID",
    subtitle: "시선의 침묵",
  },
  {
    id: 2,
    image: "https://images.unsplash.com/photo-1767066972646-840213f874e3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=600",
    title: "NOIR",
    subtitle: "느와르의 언어",
  },
  {
    id: 3,
    image: "https://images.unsplash.com/photo-1603207757545-de4fffdb404c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=600",
    title: "FRAME",
    subtitle: "프레임 너머",
  },
];

export function ExploreScreen() {
  const [activeSlide, setActiveSlide] = useState(1);

  return (
    <div className="pb-24">
      {/* Title */}
      <div className="px-5 pt-6">
        <p className="font-['Cinzel:Regular',sans-serif] text-[32px] text-white leading-[32px]">EXPLORE</p>
        <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/40 mt-2 leading-[16px]">예술적 체험을 위한 사색</p>
      </div>

      {/* Search Input */}
      <div className="px-5 mt-6">
        <div className="bg-white/5 rounded-[10px] h-[45px] flex items-center gap-2.5 px-3">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M21 21L16.66 16.66" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.25" />
            <path d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.25" />
          </svg>
          <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/40">검색어를 입력하세요</p>
        </div>
      </div>

      {/* Recent Section */}
      <div className="mt-10 px-5">
        <p className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white/90 tracking-[1.4px]">Recent</p>
        <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/40 mt-1">최근에 올라온 매거진</p>
      </div>

      {/* Recent Carousel */}
      <div className="relative h-[320px] overflow-hidden mt-4">
        <div className="flex items-center justify-center h-full relative">
          {recentMagazines.map((mag, i) => {
            const isActive = i === activeSlide;
            const offset = i - activeSlide;
            return (
              <div
                key={mag.id}
                className="absolute transition-all duration-500 ease-out rounded-md overflow-hidden cursor-pointer"
                style={{
                  width: isActive ? 200 : 172,
                  height: isActive ? 267 : 233,
                  transform: `translateX(${offset * 143}px) scale(${isActive ? 1 : 0.85})`,
                  opacity: isActive ? 1 : 0.5,
                  zIndex: isActive ? 10 : 5,
                }}
                onClick={() => setActiveSlide(i)}
              >
                <ImageWithFallback
                  src={mag.image}
                  alt={mag.title}
                  className="w-full h-full object-cover"
                  loading={isActive ? "eager" : "lazy"}
                  fetchPriority={isActive ? "high" : "auto"}
                />
                {isActive && (
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 to-transparent">
                    <p className="font-['Cinzel:Regular',sans-serif] text-[18px] text-white leading-[18px]">{mag.title}</p>
                    <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[10px] text-white/60 mt-1">{mag.subtitle}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-1 mt-2">
          {recentMagazines.map((_, i) => (
            <div key={i} className={`w-1 h-1 rounded-full ${i === activeSlide ? "bg-white" : "bg-white/40"}`} />
          ))}
        </div>
      </div>

      {/* Editor's Pick */}
      <div className="px-5 mt-8">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="font-['Cinzel:Regular',sans-serif] text-[16px] text-white/90 tracking-[1.4px]">EDITOR'S PICK</p>
            <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/40 mt-1">3월의 예술</p>
          </div>
        </div>

        {/* Magazine Card */}
        <div className="relative mt-4 rounded-none overflow-hidden shadow-2xl h-[462px]">
          <ImageWithFallback
            src="https://images.unsplash.com/photo-1675794211124-44532df8c3ee?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
            alt="THE VOID"
            className="w-full h-full object-cover opacity-90"
            loading="eager"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-black/20" />
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(16,24,40,0)] to-[rgba(0,0,0,0.6)]" />
          <div className="absolute bottom-20 left-6">
            <p className="font-['Cinzel:Regular',sans-serif] text-[30px] text-white leading-[33px] drop-shadow-md">THE VOID</p>
            <div className="mt-2 border-l-[1.8px] border-white/50 pl-3">
              <p className="font-['Tinos:Italic',sans-serif] italic text-[14px] text-white/80 tracking-[0.35px]">The Silence of Perspective</p>
            </div>
          </div>
          <button className="absolute bottom-16 right-5 w-[50px] h-[50px] rounded-full border border-[rgba(255,255,255,0.2)] flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M5 12H19" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
              <path d="M12 5L19 12L12 19" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
