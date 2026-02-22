import React, { useState } from "react";
import { ImageWithFallback } from "./figma/ImageWithFallback";

const archiveItems = [
  {
    id: 1,
    num: "01",
    date: "Feb 2026",
    title: "THE VOID",
    subtitle: "The Silence of Perspective",
    description: "Wes Anderson's Asteroid City and the meaning of the void in modern storytelling.",
    author: "By Sarah Jenkins",
    image: "https://images.unsplash.com/photo-1675794211124-44532df8c3ee?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=600",
    readDate: "3월 2일",
    readers: "12346",
    relatedArticles: ["애스터로이드 시티", "파벨만스", "하나 그리고 둘"],
  },
  {
    id: 2,
    num: "02",
    date: "Jan 2026",
    title: "NOIR",
    subtitle: "느와르의 언어",
    description: "The evolution of noir aesthetics from 1940s Hollywood to contemporary Korean cinema.",
    author: "By James Park",
    image: "https://images.unsplash.com/photo-1767066972646-840213f874e3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=600",
    readDate: "2월 15일",
    readers: "9821",
    relatedArticles: ["치나타운", "올드보이", "블레이드 러너"],
  },
];

export function ArchiveScreen() {
  const [expandedComment, setExpandedComment] = useState<number | null>(null);

  return (
    <div className="pb-24">
      {/* Title */}
      <div className="px-8 pt-6 flex items-center justify-between">
        <div>
          <p className="font-['Cinzel:Regular',sans-serif] text-[32px] text-white leading-[32px]">Archive</p>
          <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-[12px] text-white/40 mt-2">취향을 반영한 공간</p>
        </div>
        <div className="border border-white/80 rounded-full px-3 py-1">
          <p className="font-['Inter:Regular',sans-serif] text-[10px] text-white tracking-[0.12px]">12 Items</p>
        </div>
      </div>

      {/* Archive Items */}
      <div className="mt-8">
        {archiveItems.map((item) => (
          <div key={item.id} className="px-8 mb-12">
            {/* Number & Date */}
            <div className="flex items-end justify-between border-b border-[rgba(255,255,255,0.2)] pb-3">
              <p className="font-['Didot:Italic',sans-serif] italic text-[30px] text-white/90 leading-[36px]">{item.num}</p>
              <p className="font-['Inter:Regular',sans-serif] text-[9px] text-white/40 tracking-[1.97px] uppercase">{item.date}</p>
            </div>

            {/* Content */}
            <div className="mt-4 flex gap-5">
              {/* Magazine Card */}
              <div className="w-[200px] h-[263px] flex-shrink-0 rounded-none overflow-hidden relative bg-[#101828]">
                <ImageWithFallback src={item.image} alt={item.title} className="w-full h-full object-cover opacity-90" />
                <div className="absolute inset-0 bg-black/20" />
                <div className="absolute bottom-3 left-3">
                  <p className="font-['Cinzel:Regular',sans-serif] text-[18px] text-white leading-[20px] drop-shadow">{item.title}</p>
                  <div className="mt-1 border-l border-white/50 pl-2">
                    <p className="font-['Tinos:Italic',sans-serif] italic text-[8px] text-white/80 tracking-[0.21px]">{item.subtitle}</p>
                  </div>
                </div>
                {/* Bookmark */}
                <div className="absolute bottom-10 right-3 w-6 h-6 rounded-full bg-black/50 flex items-center justify-center">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M9 11L6 8.78L3 11V2.11C3 1.82 3.09 1.53 3.25 1.33C3.41 1.12 3.63 1 3.86 1H8.14C8.37 1 8.59 1.12 8.75 1.33C8.91 1.53 9 1.82 9 2.11V11Z" fill="white" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33" />
                  </svg>
                </div>
              </div>

              {/* Info */}
              <div className="flex flex-col gap-4 text-[14px] leading-[16px] flex-1 min-w-0">
                <div>
                  <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-white/40 text-[13px]">최근에 읽은 날짜</p>
                  <p className="font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] text-white/70 mt-1 text-[13px]">{item.readDate}</p>
                </div>
                <div>
                  <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-white/40 text-[13px]">읽은 독자수</p>
                  <p className="font-['Tinos:Regular',sans-serif] text-white/70 mt-1 text-[13px]">{item.readers}</p>
                </div>
                <div className="flex flex-col gap-3 mt-2">
                  {item.relatedArticles.map((article, i) => (
                    <div key={i}>
                      <p className="font-['Tinos:Regular',sans-serif] text-white text-[14px]">{String(i + 1).padStart(2, "0")}</p>
                      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic text-white/70 text-[13px] mt-0.5">{article}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="mt-6">
              <p className="font-['Tinos:Italic',sans-serif] italic text-[14px] text-white/60 leading-[19.5px]">{item.description}</p>
              <div className="flex items-center gap-3 mt-3">
                <div className="w-8 h-[1px] bg-white/30" />
                <p className="font-['Inter:Regular',sans-serif] text-[10px] text-white/40 tracking-[2.1px] uppercase">{item.author}</p>
              </div>
            </div>

            {/* Carousel Preview */}
            <div className="mt-6 flex gap-2 overflow-x-auto scrollbar-none">
              <div className="w-[170px] h-[148px] flex-shrink-0 rounded-[4px] overflow-hidden opacity-80">
                <ImageWithFallback src={item.image} alt="" className="w-full h-full object-cover" />
              </div>
              <div className="w-[170px] h-[148px] flex-shrink-0 rounded-[4px] overflow-hidden opacity-60">
                <ImageWithFallback
                  src="https://images.unsplash.com/photo-1603207757545-de4fffdb404c?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=400"
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Dots */}
            <div className="flex items-center justify-center gap-1 mt-3">
              <div className="w-1 h-1 rounded-full bg-white/40" />
              <div className="w-1 h-1 rounded-full bg-white" />
              <div className="w-1 h-1 rounded-full bg-white/40" />
            </div>

            {/* Comment Section */}
            <div className="mt-6">
              <button
                onClick={() => setExpandedComment(expandedComment === item.id ? null : item.id)}
                className="bg-[#101010] border border-[rgba(255,255,255,0.05)] rounded-[10px] h-[59px] w-full flex items-center justify-between px-4"
              >
                <div>
                  <p className="font-['Tinos:Regular',sans-serif] text-[20px] text-white/90 text-left">Comment</p>
                  <p className="font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] text-[12px] text-white/40 tracking-[0.62px] uppercase text-left">자유롭게 감상을 남겨보세요</p>
                </div>
                <div className="w-8 h-8 rounded-full border border-[rgba(255,255,255,0.1)] flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M2.92 7H11.08" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.17" />
                    <path d="M7 2.92L11.08 7L7 11.08" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.17" />
                  </svg>
                </div>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
