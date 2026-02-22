function Frame() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[20px] items-center left-[107px] top-[366px] w-[180px] whitespace-pre-wrap">
      <p className="font-['Cinzel:Regular',sans-serif] font-normal leading-none relative shrink-0 text-[60px] text-center text-white tracking-[4px] w-full">ARTÉ</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] relative shrink-0 text-[18px] text-[rgba(255,255,255,0.4)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        예술적 영감을 위한 여정
      </p>
    </div>
  );
}

export default function Opening() {
  return (
    <div className="relative size-full" data-name="Opening">
      <div className="absolute bg-[#050505] h-[852px] left-0 top-0 w-[394px]" />
      <Frame />
    </div>
  );
}