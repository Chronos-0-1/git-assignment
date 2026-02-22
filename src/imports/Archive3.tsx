import svgPaths from "./svg-s3hwtyntrz";
import imgImageTheVoid from "figma:asset/552c69ab8d37dc7db3a0d0af7af4b7aa93911b3d.png";
import imgImage1 from "figma:asset/46b1dfb8d5a5141f5f68ff94962ea88b84235205.png";
import imgRecentCarousel from "figma:asset/7c4d3f9b0435e467260e9bcfa3088a6f5cbe57fb.png";
import imgRecentCarousel1 from "figma:asset/9137f0e5f65d9aa66f2067c88eacfa005bffe872.png";

function Heading() {
  return (
    <div className="absolute h-[32px] left-0 top-[-0.61px] w-[139px]" data-name="Heading 1">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[32px] left-px text-[32px] text-white top-0">Archive</p>
    </div>
  );
}

function Paragraph() {
  return (
    <div className="absolute h-[15.995px] left-px top-[39.39px] w-[127.911px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-0 text-[12px] text-[rgba(255,255,255,0.4)] top-[0.23px]" style={{ fontVariationSettings: "'wght' 400" }}>
        취향을 반영한 공간
      </p>
    </div>
  );
}

function Container2() {
  return (
    <div className="absolute h-[52px] left-0 top-px w-[138px]" data-name="Container">
      <Heading />
      <Paragraph />
    </div>
  );
}

function Text() {
  return (
    <div className="absolute border-[0.5px] border-solid border-white bottom-[-0.22px] h-[24.223px] right-[0.48px] rounded-[20642200px] w-[57.52px]" data-name="Text">
      <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[15px] left-[8.11px] not-italic text-[10px] text-white top-[4.34px] tracking-[0.1172px]">12 Items</p>
    </div>
  );
}

function Container1() {
  return (
    <div className="-translate-x-1/2 absolute h-[57px] left-1/2 top-[137px] w-[330px]" data-name="Container">
      <Container2 />
      <Text />
    </div>
  );
}

function GalleryView() {
  return (
    <div className="bg-[#050505] h-[2537px] relative shrink-0 w-[394px]" data-name="GalleryView">
      <Container1 />
    </div>
  );
}

function Container() {
  return (
    <div className="absolute bg-[#050505] h-[2537px] left-0 top-0 w-[394px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip relative rounded-[inherit] size-full">
        <GalleryView />
      </div>
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-l-[0.615px] border-r-[0.615px] border-solid inset-0 pointer-events-none shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function App() {
  return (
    <div className="absolute bg-[#111] h-[2537px] left-0 top-0 w-[394px]" data-name="App">
      <Container />
    </div>
  );
}

function Icon() {
  return (
    <div className="relative shrink-0 size-[28px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 28 28">
        <g id="Icon">
          <path d={svgPaths.p11690d80} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
          <path d={svgPaths.p3b441e00} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
        </g>
      </svg>
    </div>
  );
}

function Container3() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute content-stretch flex flex-col items-start left-[calc(50%-0.21px)] opacity-40 pl-[7px] pr-[7.997px] pt-[7.997px] size-[42px] top-[calc(50%-0.3px)]" data-name="Container">
      <Icon />
    </div>
  );
}

function Button() {
  return (
    <div className="h-[42px] relative shrink-0 w-[64px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container3 />
      </div>
    </div>
  );
}

function Icon1() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.01px)] size-[28px] top-[calc(50%+0.01px)]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 28 28">
        <g id="Icon">
          <path d={svgPaths.p32702100} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
          <path d={svgPaths.p32196d00} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
        </g>
      </svg>
    </div>
  );
}

function Container4() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.35px)] opacity-40 size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon1 />
    </div>
  );
}

function Button1() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container4 />
      </div>
    </div>
  );
}

function Icon2() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.01px)] size-[28px] top-[calc(50%+0.01px)]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 28 28">
        <g id="Icon">
          <path d="M25.6667 7H2.33333" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
          <path d="M25.6667 21H2.33333" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
          <path d="M7 2.33331V25.6666" id="Vector_3" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
          <path d="M21 2.33331V25.6666" id="Vector_4" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
        </g>
      </svg>
    </div>
  );
}

function Container5() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%-0.08px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon2 />
    </div>
  );
}

function Button2() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container5 />
      </div>
    </div>
  );
}

function Icon3() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.01px)] size-[28px] top-[calc(50%+0.01px)]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 28 28">
        <g id="Icon" opacity="0.4">
          <g id="Vector">
            <path d={svgPaths.p765a580} fill="var(--fill-0, white)" fillOpacity="0.1" />
            <path d={svgPaths.p765a580} stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
          </g>
          <path d={svgPaths.p3e6f7e00} fill="var(--fill-0, white)" fillOpacity="0.1" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
        </g>
      </svg>
    </div>
  );
}

function Text1() {
  return <div className="absolute bg-white left-[-73.49px] rounded-[20642200px] shadow-[0px_0px_8px_0px_rgba(255,255,255,0.8)] size-[3.999px] top-[38px]" data-name="Text" />;
}

function Text2() {
  return <div className="absolute bg-white left-[-73.49px] rounded-[20642200px] shadow-[0px_0px_8px_0px_rgba(255,255,255,0.8)] size-[3.999px] top-[38px]" data-name="Text" />;
}

function Container6() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.49px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon3 />
      <Text1 />
      <Text2 />
    </div>
  );
}

function Button3() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container6 />
      </div>
    </div>
  );
}

function BottomNav() {
  return (
    <div className="absolute bottom-0 content-stretch flex h-[80px] items-center justify-between left-0 pt-[0.615px] px-[29px] w-[394px]" data-name="BottomNav">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <Button />
      <Button1 />
      <Button2 />
      <Button3 />
    </div>
  );
}

function Icon4() {
  return (
    <div className="h-[23.992px] overflow-clip relative shrink-0 w-full" data-name="Icon">
      <div className="absolute inset-[20.83%_16.67%_79.17%_16.67%]" data-name="Vector">
        <div className="absolute inset-[-0.75px_-4.69%]">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 17.4944 1.49952">
            <path d="M0.749759 0.749759H16.7446" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.49952" />
          </svg>
        </div>
      </div>
      <div className="absolute bottom-1/2 left-[16.67%] right-[16.67%] top-1/2" data-name="Vector">
        <div className="absolute inset-[-0.75px_-4.69%]">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 17.4944 1.49952">
            <path d="M0.749759 0.749759H16.7446" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.49952" />
          </svg>
        </div>
      </div>
      <div className="absolute inset-[79.17%_16.67%_20.83%_16.67%]" data-name="Vector">
        <div className="absolute inset-[-0.75px_-4.69%]">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 17.4944 1.49952">
            <path d="M0.749759 0.749759H16.7446" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.49952" />
          </svg>
        </div>
      </div>
    </div>
  );
}

function Button4() {
  return (
    <div className="absolute content-stretch flex flex-col items-start left-[23.99px] size-[23.992px] top-[19.7px]" data-name="Button">
      <Icon4 />
    </div>
  );
}

function Heading1() {
  return <div className="absolute h-[31.999px] left-[86.45px] top-[15.69px] w-[79.897px]" data-name="Heading 1" />;
}

function Icon5() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
        <g id="Icon">
          <path d="M21 21L16.66 16.66" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2496" />
          <path d={svgPaths.p19568f00} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2496" />
        </g>
      </svg>
    </div>
  );
}

function Icon6() {
  return (
    <div className="h-[23.992px] overflow-clip relative shrink-0 w-full" data-name="Icon">
      <div className="absolute inset-[83.36%_37.48%_8.3%_41.69%]" data-name="Vector">
        <div className="absolute inset-[-37.5%_-15%_-37.49%_-15%]">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 6.49991 3.49971">
            <path d={svgPaths.p285e400} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.49952" />
          </svg>
        </div>
      </div>
      <div className="absolute inset-[8.33%_12.5%_29.17%_12.5%]" data-name="Vector">
        <div className="absolute inset-[-5%_-4.17%]">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 19.4991 16.4947">
            <path d={svgPaths.p3a420d80} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.49952" />
          </svg>
        </div>
      </div>
    </div>
  );
}

function Container8() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
        <Icon6 />
      </div>
    </div>
  );
}

function Container7() {
  return (
    <div className="absolute content-stretch flex gap-[15.995px] h-[24px] items-center left-[302px] top-[20px] w-[68px]" data-name="Container">
      <Icon5 />
      <Container8 />
    </div>
  );
}

function Header() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.05)] border-b border-solid h-[64px] left-1/2 top-[44px] w-[394px]" data-name="Header">
      <Button4 />
      <Heading1 />
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-[calc(50%-34px)] text-[28px] text-white top-[17.69px] tracking-[-1px]">ARTÉ</p>
      <Container7 />
    </div>
  );
}

function ImageTheVoid() {
  return (
    <div className="absolute h-[263px] left-0 opacity-90 top-0 w-[200px]" data-name="Image (THE VOID)">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
    </div>
  );
}

function Icon7() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-1/2 size-[12px] top-1/2" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
        <g id="Icon">
          <path d={svgPaths.pe69c400} fill="var(--fill-0, white)" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
        </g>
      </svg>
    </div>
  );
}

function Button5() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.13px)] size-[12px] top-1/2" data-name="Button">
      <Icon7 />
    </div>
  );
}

function Container10() {
  return (
    <div className="absolute bg-[rgba(0,0,0,0.5)] left-[165px] rounded-[20642200px] size-[24px] top-[225px]" data-name="Container">
      <Button5 />
    </div>
  );
}

function Container9() {
  return (
    <div className="absolute bg-[rgba(0,0,0,0.2)] h-[263px] left-0 top-0 w-[200px]" data-name="Container">
      <Container10 />
    </div>
  );
}

function Heading2() {
  return (
    <div className="h-[19.799px] relative shadow-[0px_2.4px_4.8px_0px_rgba(0,0,0,0.15)] shrink-0 w-full" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[19.8px] left-0 text-[18px] text-white top-[-0.78px]">THE VOID</p>
    </div>
  );
}

function Paragraph1() {
  return (
    <div className="h-[11.996px] relative shrink-0 w-full" data-name="Paragraph">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.5)] border-l-[1.107px] border-solid inset-0 pointer-events-none" />
      <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[12px] left-[8.3px] text-[8.4px] text-[rgba(255,255,255,0.8)] top-[-0.09px] tracking-[0.21px]">The Silence of Perspective</p>
    </div>
  );
}

function Container11() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[4.798px] items-start left-[14px] top-[214px] w-[100.8px]" data-name="Container">
      <Heading2 />
      <Paragraph1 />
    </div>
  );
}

function MagazineCard() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#101828] h-[263px] left-[calc(50%-65px)] overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-0 w-[200px]" data-name="MagazineCard">
      <ImageTheVoid />
      <Container9 />
      <Container11 />
    </div>
  );
}

function Frame() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[6px] items-start left-0 text-[14px] top-0 w-[107px]">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[rgba(255,255,255,0.4)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        최근에 읽은 날짜
      </p>
      <p className="font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] relative shrink-0 text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        3월 2일
      </p>
    </div>
  );
}

function Frame1() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[6px] items-start left-0 text-[14px] top-[61px] w-[107px]">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[rgba(255,255,255,0.4)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        읽은 독자수
      </p>
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[rgba(255,255,255,0.7)] w-full">12346</p>
    </div>
  );
}

function Frame2() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">01</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        애스터로이드 시티
      </p>
    </div>
  );
}

function Frame3() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">02</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        파벨만스
      </p>
    </div>
  );
}

function Frame4() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">03</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        하나 그리고 둘
      </p>
    </div>
  );
}

function Frame5() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[16px] items-start left-0 top-[117px] w-[107px]">
      <Frame2 />
      <Frame3 />
      <Frame4 />
    </div>
  );
}

function Frame6() {
  return (
    <div className="absolute h-[263px] leading-[16px] left-[220px] top-0 w-[110px] whitespace-pre-wrap">
      <Frame />
      <Frame1 />
      <Frame5 />
    </div>
  );
}

function Frame7() {
  return (
    <div className="absolute h-[263px] left-0 top-[55px] w-[330px]">
      <MagazineCard />
      <Frame6 />
    </div>
  );
}

function Heading3() {
  return (
    <div className="absolute h-[19.994px] left-0 top-[-2px] w-[256.783px]" data-name="Heading 3">
      <p className="absolute font-['Tinos:Regular',sans-serif] leading-[20px] left-0 not-italic text-[20px] text-[rgba(255,255,255,0.9)] top-[0.62px]">Comment</p>
    </div>
  );
}

function Paragraph2() {
  return (
    <div className="absolute h-[14.995px] left-0 top-[23.99px] w-[256.783px]" data-name="Paragraph">
      <p className="absolute font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[15px] left-0 not-italic text-[12px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[0.6172px] uppercase">자유롭게 감상을 남겨보세요</p>
    </div>
  );
}

function Container13() {
  return (
    <div className="absolute h-[38.987px] left-[14.5px] top-[9.5px] w-[256.783px]" data-name="Container">
      <Heading3 />
      <Paragraph2 />
    </div>
  );
}

function Icon8() {
  return (
    <div className="relative shrink-0 size-[13.995px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 13.9955 13.9955">
        <g id="Icon">
          <path d="M2.91572 6.99775H11.0798" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
          <path d={svgPaths.p16f3a640} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
        </g>
      </svg>
    </div>
  );
}

function Container14() {
  return (
    <div className="-translate-y-1/2 absolute content-stretch flex items-center justify-center left-[285.5px] pl-[0.615px] pr-[0.625px] py-[0.615px] rounded-[20642200px] size-[31.999px] top-[calc(50%+0.5px)]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[20642200px]" />
      <Icon8 />
    </div>
  );
}

function Container12() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#101010] border-[0.5px] border-[rgba(255,255,255,0.05)] border-solid h-[59px] left-1/2 rounded-[10px] top-[621px] w-[330px]" data-name="Container">
      <Container13 />
      <Container14 />
    </div>
  );
}

function Text3() {
  return (
    <div className="absolute h-[35.998px] left-0 top-0 w-[26.703px]" data-name="Text">
      <p className="absolute font-['Didot:Italic',sans-serif] italic leading-[36px] left-0 text-[30px] text-[rgba(255,255,255,0.9)] top-[-0.23px]">01</p>
    </div>
  );
}

function Text4() {
  return (
    <div className="absolute h-[13.496px] left-[253.12px] top-[18.5px] w-[56.934px]" data-name="Text">
      <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[13.5px] left-0 not-italic text-[9px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[1.967px] uppercase">Feb 2026</p>
    </div>
  );
}

function MagazineCard1() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid h-[45px] left-1/2 top-0 w-[330px]" data-name="MagazineCard">
      <Text3 />
      <Text4 />
    </div>
  );
}

function Paragraph3() {
  return (
    <div className="h-[38.987px] relative shrink-0 w-[263.54px]" data-name="Paragraph">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
        <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[19.5px] left-0 text-[14px] text-[rgba(255,255,255,0.6)] top-[-0.54px] w-[253px] whitespace-pre-wrap">{`Wes Anderson's Asteroid City and the meaning of the void in modern storytelling.`}</p>
      </div>
    </div>
  );
}

function Container15() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex h-[39px] items-start justify-between left-1/2 pr-[46.514px] top-[343px] w-[330px]" data-name="Container">
      <Paragraph3 />
    </div>
  );
}

function RecentCarousel() {
  return (
    <div className="h-[148.203px] overflow-clip relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
      <div className="absolute h-[284px] left-[-63.03px] top-[-65.29px] w-[198px]" data-name="image 1">
        <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImage1} />
      </div>
    </div>
  );
}

function Container17() {
  return (
    <div className="absolute bg-[#121212] h-[148.914px] left-[19px] opacity-50 rounded-[3.84px] top-[30.87px] w-[109.801px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip pb-[0.394px] pl-[0.356px] pr-[0.321px] pt-[0.356px] relative rounded-[inherit] size-full">
        <RecentCarousel />
      </div>
      <div aria-hidden="true" className="absolute border-[0.394px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[3.84px] shadow-[0px_16px_32px_-7.68px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function RecentCarousel1() {
  return (
    <div className="h-[148.203px] relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel} />
    </div>
  );
}

function Container18() {
  return (
    <div className="absolute bg-[#121212] h-[148.914px] left-[201.04px] opacity-50 rounded-[3.84px] top-[30.87px] w-[109.801px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip pb-[0.394px] pl-[0.321px] pr-[0.356px] pt-[0.356px] relative rounded-[inherit] size-full">
        <RecentCarousel1 />
      </div>
      <div aria-hidden="true" className="absolute border-[0.394px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[3.84px] shadow-[0px_16px_32px_-7.68px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function RecentCarousel2() {
  return (
    <div className="absolute h-[169.871px] left-0 top-0 w-[127.208px]" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel1} />
    </div>
  );
}

function RecentCarousel3() {
  return (
    <div className="h-[17.92px] relative shrink-0 w-full" data-name="RecentCarousel">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[17.92px] left-0 text-[11.52px] text-white top-[-0.49px]">NOIR</p>
    </div>
  );
}

function RecentCarousel4() {
  return (
    <div className="h-[9.597px] relative shrink-0 w-full" data-name="RecentCarousel">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[9.6px] left-0 text-[6.4px] text-[rgba(255,255,255,0.6)] top-[-0.49px]" style={{ fontVariationSettings: "'wght' 400" }}>
        느와르의 언어
      </p>
    </div>
  );
}

function Container20() {
  return (
    <div className="absolute bg-gradient-to-t content-stretch flex flex-col from-[rgba(0,0,0,0.9)] gap-[2.559px] h-[50.55px] items-start left-0 pt-[10.237px] px-[10.237px] to-[rgba(0,0,0,0)] top-[119.32px] w-[127.208px]" data-name="Container">
      <RecentCarousel3 />
      <RecentCarousel4 />
    </div>
  );
}

function Container19() {
  return (
    <div className="absolute bg-[#121212] border-[0.394px] border-[rgba(255,255,255,0.1)] border-solid h-[170.659px] left-[100.92px] overflow-clip rounded-[3.84px] shadow-[0px_16px_32px_-7.68px_rgba(0,0,0,0.25)] top-[20px] w-[127.996px]" data-name="Container">
      <RecentCarousel2 />
      <Container20 />
    </div>
  );
}

function Container22() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container23() {
  return <div className="bg-white rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container24() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container21() {
  return (
    <div className="-translate-x-1/2 absolute bottom-[50px] content-stretch flex gap-[3.999px] h-[8px] items-start justify-center left-1/2 w-[330px]" data-name="Container">
      <Container22 />
      <Container23 />
      <Container24 />
    </div>
  );
}

function Container16() {
  return (
    <div className="-translate-x-1/2 absolute h-[226px] left-1/2 top-[387px] w-[330px]" data-name="Container">
      <Container17 />
      <Container18 />
      <Container19 />
      <Container21 />
    </div>
  );
}

function Frame11() {
  return (
    <div className="absolute h-[681px] left-[32px] top-[224px] w-[330px]">
      <Frame7 />
      <Container12 />
      <MagazineCard1 />
      <Container15 />
      <Container16 />
    </div>
  );
}

function ImageTheVoid1() {
  return (
    <div className="absolute h-[263px] left-0 opacity-90 top-0 w-[200px]" data-name="Image (THE VOID)">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
    </div>
  );
}

function Icon9() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-1/2 size-[12px] top-1/2" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
        <g id="Icon">
          <path d={svgPaths.pe69c400} fill="var(--fill-0, white)" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
        </g>
      </svg>
    </div>
  );
}

function Button6() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.13px)] size-[12px] top-1/2" data-name="Button">
      <Icon9 />
    </div>
  );
}

function Container26() {
  return (
    <div className="absolute bg-[rgba(0,0,0,0.5)] left-[165px] rounded-[20642200px] size-[24px] top-[225px]" data-name="Container">
      <Button6 />
    </div>
  );
}

function Container25() {
  return (
    <div className="absolute bg-[rgba(0,0,0,0.2)] h-[263px] left-0 top-0 w-[200px]" data-name="Container">
      <Container26 />
    </div>
  );
}

function Heading4() {
  return (
    <div className="h-[19.799px] relative shadow-[0px_2.4px_4.8px_0px_rgba(0,0,0,0.15)] shrink-0 w-full" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[19.8px] left-0 text-[18px] text-white top-[-0.78px]">THE VOID</p>
    </div>
  );
}

function Paragraph4() {
  return (
    <div className="h-[11.996px] relative shrink-0 w-full" data-name="Paragraph">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.5)] border-l-[1.107px] border-solid inset-0 pointer-events-none" />
      <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[12px] left-[8.3px] text-[8.4px] text-[rgba(255,255,255,0.8)] top-[-0.09px] tracking-[0.21px]">The Silence of Perspective</p>
    </div>
  );
}

function Container27() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[4.798px] items-start left-[14px] top-[214px] w-[100.8px]" data-name="Container">
      <Heading4 />
      <Paragraph4 />
    </div>
  );
}

function MagazineCard2() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#101828] h-[263px] left-[calc(50%-65px)] overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-0 w-[200px]" data-name="MagazineCard">
      <ImageTheVoid1 />
      <Container25 />
      <Container27 />
    </div>
  );
}

function Frame12() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[6px] items-start left-0 text-[14px] top-0 w-[107px]">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[rgba(255,255,255,0.4)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        최근에 읽은 날짜
      </p>
      <p className="font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] relative shrink-0 text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        3월 2일
      </p>
    </div>
  );
}

function Frame13() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[6px] items-start left-0 text-[14px] top-[61px] w-[107px]">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[rgba(255,255,255,0.4)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        읽은 독자수
      </p>
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[rgba(255,255,255,0.7)] w-full">12346</p>
    </div>
  );
}

function Frame15() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">01</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        애스터로이드 시티
      </p>
    </div>
  );
}

function Frame16() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">02</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        파벨만스
      </p>
    </div>
  );
}

function Frame17() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">03</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        하나 그리고 둘
      </p>
    </div>
  );
}

function Frame14() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[16px] items-start left-0 top-[117px] w-[107px]">
      <Frame15 />
      <Frame16 />
      <Frame17 />
    </div>
  );
}

function Frame10() {
  return (
    <div className="absolute h-[263px] leading-[16px] left-[220px] top-0 w-[110px] whitespace-pre-wrap">
      <Frame12 />
      <Frame13 />
      <Frame14 />
    </div>
  );
}

function Frame8() {
  return (
    <div className="absolute h-[263px] left-0 top-[55px] w-[330px]">
      <MagazineCard2 />
      <Frame10 />
    </div>
  );
}

function Heading5() {
  return (
    <div className="absolute h-[19.994px] left-0 top-[-2px] w-[256.783px]" data-name="Heading 3">
      <p className="absolute font-['Tinos:Regular',sans-serif] leading-[20px] left-0 not-italic text-[20px] text-[rgba(255,255,255,0.9)] top-[0.62px]">Comment</p>
    </div>
  );
}

function Paragraph5() {
  return (
    <div className="absolute h-[14.995px] left-0 top-[23.99px] w-[256.783px]" data-name="Paragraph">
      <p className="absolute font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[15px] left-0 not-italic text-[12px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[0.6172px] uppercase">자유롭게 감상을 남겨보세요</p>
    </div>
  );
}

function Container29() {
  return (
    <div className="absolute h-[38.987px] left-[14.5px] top-[9.5px] w-[256.783px]" data-name="Container">
      <Heading5 />
      <Paragraph5 />
    </div>
  );
}

function Icon10() {
  return (
    <div className="relative shrink-0 size-[13.995px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 13.9955 13.9955">
        <g id="Icon">
          <path d="M2.91572 6.99775H11.0798" id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
          <path d={svgPaths.p16f3a640} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
        </g>
      </svg>
    </div>
  );
}

function Container30() {
  return (
    <div className="-translate-y-1/2 absolute content-stretch flex items-center justify-center left-[285.5px] pl-[0.615px] pr-[0.625px] py-[0.615px] rounded-[20642200px] size-[31.999px] top-[calc(50%+0.5px)]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[20642200px]" />
      <Icon10 />
    </div>
  );
}

function Container28() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#101010] border-[0.5px] border-[rgba(255,255,255,0.05)] border-solid h-[59px] left-1/2 rounded-[10px] top-[621px] w-[330px]" data-name="Container">
      <Container29 />
      <Container30 />
    </div>
  );
}

function Text5() {
  return (
    <div className="absolute h-[35.998px] left-0 top-0 w-[26.703px]" data-name="Text">
      <p className="absolute font-['Didot:Italic',sans-serif] italic leading-[36px] left-0 text-[30px] text-[rgba(255,255,255,0.9)] top-[-0.23px]">01</p>
    </div>
  );
}

function Text6() {
  return (
    <div className="absolute h-[13.496px] left-[253.12px] top-[18.5px] w-[56.934px]" data-name="Text">
      <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[13.5px] left-0 not-italic text-[9px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[1.967px] uppercase">Feb 2026</p>
    </div>
  );
}

function MagazineCard3() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid h-[45px] left-1/2 top-0 w-[330px]" data-name="MagazineCard">
      <Text5 />
      <Text6 />
    </div>
  );
}

function Paragraph6() {
  return (
    <div className="h-[38.987px] relative shrink-0 w-[263.54px]" data-name="Paragraph">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
        <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[19.5px] left-0 text-[14px] text-[rgba(255,255,255,0.6)] top-[-0.54px] w-[253px] whitespace-pre-wrap">{`Wes Anderson's Asteroid City and the meaning of the void in modern storytelling.`}</p>
      </div>
    </div>
  );
}

function Container31() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex h-[39px] items-start justify-between left-1/2 pr-[46.514px] top-[343px] w-[330px]" data-name="Container">
      <Paragraph6 />
    </div>
  );
}

function RecentCarousel5() {
  return (
    <div className="h-[148.203px] overflow-clip relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
      <div className="absolute h-[284px] left-[-63.03px] top-[-65.29px] w-[198px]" data-name="image 1">
        <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImage1} />
      </div>
    </div>
  );
}

function Container33() {
  return (
    <div className="absolute bg-[#121212] h-[148.914px] left-[19px] opacity-50 rounded-[3.84px] top-[30.87px] w-[109.801px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip pb-[0.394px] pl-[0.356px] pr-[0.321px] pt-[0.356px] relative rounded-[inherit] size-full">
        <RecentCarousel5 />
      </div>
      <div aria-hidden="true" className="absolute border-[0.394px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[3.84px] shadow-[0px_16px_32px_-7.68px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function RecentCarousel6() {
  return (
    <div className="h-[148.203px] relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel} />
    </div>
  );
}

function Container34() {
  return (
    <div className="absolute bg-[#121212] h-[148.914px] left-[201.04px] opacity-50 rounded-[3.84px] top-[30.87px] w-[109.801px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip pb-[0.394px] pl-[0.321px] pr-[0.356px] pt-[0.356px] relative rounded-[inherit] size-full">
        <RecentCarousel6 />
      </div>
      <div aria-hidden="true" className="absolute border-[0.394px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[3.84px] shadow-[0px_16px_32px_-7.68px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function RecentCarousel7() {
  return (
    <div className="absolute h-[169.871px] left-0 top-0 w-[127.208px]" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel1} />
    </div>
  );
}

function RecentCarousel8() {
  return (
    <div className="h-[17.92px] relative shrink-0 w-full" data-name="RecentCarousel">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[17.92px] left-0 text-[11.52px] text-white top-[-0.49px]">NOIR</p>
    </div>
  );
}

function RecentCarousel9() {
  return (
    <div className="h-[9.597px] relative shrink-0 w-full" data-name="RecentCarousel">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[9.6px] left-0 text-[6.4px] text-[rgba(255,255,255,0.6)] top-[-0.49px]" style={{ fontVariationSettings: "'wght' 400" }}>
        느와르의 언어
      </p>
    </div>
  );
}

function Container36() {
  return (
    <div className="absolute bg-gradient-to-t content-stretch flex flex-col from-[rgba(0,0,0,0.9)] gap-[2.559px] h-[50.55px] items-start left-0 pt-[10.237px] px-[10.237px] to-[rgba(0,0,0,0)] top-[119.32px] w-[127.208px]" data-name="Container">
      <RecentCarousel8 />
      <RecentCarousel9 />
    </div>
  );
}

function Container35() {
  return (
    <div className="absolute bg-[#121212] border-[0.394px] border-[rgba(255,255,255,0.1)] border-solid h-[170.659px] left-[100.92px] overflow-clip rounded-[3.84px] shadow-[0px_16px_32px_-7.68px_rgba(0,0,0,0.25)] top-[20px] w-[127.996px]" data-name="Container">
      <RecentCarousel7 />
      <Container36 />
    </div>
  );
}

function Container38() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container39() {
  return <div className="bg-white rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container40() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container37() {
  return (
    <div className="-translate-x-1/2 absolute bottom-[50px] content-stretch flex gap-[3.999px] h-[8px] items-start justify-center left-1/2 w-[330px]" data-name="Container">
      <Container38 />
      <Container39 />
      <Container40 />
    </div>
  );
}

function Container32() {
  return (
    <div className="-translate-x-1/2 absolute h-[269px] left-1/2 top-[387px] w-[330px]" data-name="Container">
      <Container33 />
      <Container34 />
      <Container35 />
      <Container37 />
    </div>
  );
}

function Frame9() {
  return (
    <div className="absolute h-[681px] left-[32px] top-[985px] w-[330px]">
      <Frame8 />
      <Container28 />
      <MagazineCard3 />
      <Container31 />
      <Container32 />
    </div>
  );
}

export default function Archive() {
  return (
    <div className="bg-white relative size-full" data-name="Archive(3)">
      <App />
      <BottomNav />
      <Header />
      <Frame11 />
      <Frame9 />
    </div>
  );
}