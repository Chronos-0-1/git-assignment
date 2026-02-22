import svgPaths from "./svg-c8u82q249x";
import imgImageTheVoid from "figma:asset/552c69ab8d37dc7db3a0d0af7af4b7aa93911b3d.png";
import imgRecentCarousel from "figma:asset/7c4d3f9b0435e467260e9bcfa3088a6f5cbe57fb.png";
import imgRecentCarousel1 from "figma:asset/9137f0e5f65d9aa66f2067c88eacfa005bffe872.png";

function Heading() {
  return (
    <div className="h-[32px] relative shrink-0 w-full" data-name="Heading 1">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[32px] left-0 text-[32px] text-white top-[-0.62px]">EXPLORE</p>
    </div>
  );
}

function Paragraph() {
  return (
    <div className="h-[16px] relative shrink-0 w-full" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-0 text-[12px] text-[rgba(255,255,255,0.4)] top-[0.23px]" style={{ fontVariationSettings: "'wght' 400" }}>
        예술적 체험을 위한 사색
      </p>
    </div>
  );
}

function Frame() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[8px] items-start left-[22px] top-[138px] w-[350px]">
      <Heading />
      <Paragraph />
    </div>
  );
}

function Heading1() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[132.592px]" data-name="Heading 2">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] left-0 text-[16px] text-[rgba(255,255,255,0.9)] top-[-1.38px] tracking-[1.4px]">Recent</p>
      </div>
    </div>
  );
}

function Container2() {
  return (
    <div className="absolute content-stretch flex h-[20px] items-end justify-between left-0 pr-[211.913px] top-0 w-[350px]" data-name="Container">
      <Heading1 />
    </div>
  );
}

function Paragraph1() {
  return (
    <div className="-translate-x-1/2 absolute h-[16px] left-1/2 top-[20px] w-[350px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-0 text-[12px] text-[rgba(255,255,255,0.4)] top-[0.23px]" style={{ fontVariationSettings: "'wght' 400" }}>
        최근에 올라온 매거진
      </p>
    </div>
  );
}

function Container1() {
  return (
    <div className="-translate-x-1/2 absolute h-[196px] left-1/2 top-[311px] w-[350px]" data-name="Container">
      <Container2 />
      <Paragraph1 />
    </div>
  );
}

function Heading2() {
  return (
    <div className="absolute h-[20px] left-0 top-[0.62px] w-[129px]" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] left-0 text-[16px] text-[rgba(255,255,255,0.9)] top-0 tracking-[1.4px]">{`EDITOR'S PICK`}</p>
    </div>
  );
}

function Paragraph2() {
  return (
    <div className="absolute h-[16px] left-[-1px] top-[21.23px] w-[55px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-px text-[12px] text-[rgba(255,255,255,0.4)] top-0" style={{ fontVariationSettings: "'wght' 400" }}>
        3월의 예술
      </p>
    </div>
  );
}

function Frame1() {
  return (
    <div className="absolute h-[37px] left-0 top-0 w-[350px]">
      <Heading2 />
      <Paragraph2 />
    </div>
  );
}

function ImageTheVoid() {
  return (
    <div className="absolute h-[462px] left-0 opacity-90 top-[-1px] w-[350px]" data-name="Image (THE VOID)">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
    </div>
  );
}

function Container3() {
  return <div className="absolute bg-[rgba(0,0,0,0.2)] h-[462px] left-0 top-px w-[350px]" data-name="Container" />;
}

function Heading3() {
  return (
    <div className="h-[32.999px] relative shadow-[0px_4px_8px_0px_rgba(0,0,0,0.15)] shrink-0 w-full" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[33px] left-0 text-[30px] text-white top-[-1.31px]">THE VOID</p>
    </div>
  );
}

function Paragraph3() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-full" data-name="Paragraph">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.5)] border-l-[1.846px] border-solid inset-0 pointer-events-none" />
      <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[20px] left-[13.84px] text-[14px] text-[rgba(255,255,255,0.8)] top-[-0.15px] tracking-[0.35px]">The Silence of Perspective</p>
    </div>
  );
}

function Container5() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[7.997px] h-[61px] items-start left-[24px] top-[371px] w-[278px]" data-name="Container">
      <Heading3 />
      <Paragraph3 />
    </div>
  );
}

function Container4() {
  return (
    <div className="-translate-x-1/2 absolute bg-gradient-to-b from-[rgba(16,24,40,0)] h-[462px] left-1/2 to-[rgba(0,0,0,0.6)] top-[-1px] w-[350px]" data-name="Container">
      <Container5 />
    </div>
  );
}

function Icon() {
  return (
    <div className="relative shrink-0 size-[23.992px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 23.9923 23.9923">
        <g id="Icon">
          <path d={svgPaths.p39afac00} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.99936" />
          <path d="M18.994 11.9961H4.9985" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.99936" />
        </g>
      </svg>
    </div>
  );
}

function Container6() {
  return (
    <div className="flex-[1_0_0] h-[50px] min-h-px min-w-px relative rounded-[30963300px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[0.923px] border-[rgba(255,255,255,0.2)] border-solid inset-0 pointer-events-none rounded-[30963300px]" />
      <div className="flex flex-row items-center justify-center size-full">
        <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center justify-center pl-[0.923px] pr-[0.937px] py-[0.923px] relative size-full">
          <Icon />
        </div>
      </div>
    </div>
  );
}

function Button() {
  return (
    <div className="content-stretch flex items-center relative size-[50px]" data-name="Button">
      <Container6 />
    </div>
  );
}

function MagazineCard() {
  return (
    <div className="-translate-x-1/2 absolute h-[462px] left-1/2 overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-[44px] w-[350px]" data-name="MagazineCard">
      <ImageTheVoid />
      <Container3 />
      <Container4 />
      <div className="-translate-y-1/2 absolute flex items-center justify-center left-[277px] size-[50px] top-[calc(50%+172px)]">
        <div className="-scale-y-100 flex-none rotate-180">
          <Button />
        </div>
      </div>
    </div>
  );
}

function Frame2() {
  return (
    <div className="absolute h-[506px] left-[22px] top-[766px] w-[350px]">
      <Frame1 />
      <MagazineCard />
    </div>
  );
}

function Icon1() {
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

function Paragraph4() {
  return (
    <div className="content-stretch flex items-center justify-center relative shrink-0" data-name="Paragraph">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] relative shrink-0 text-[12px] text-[rgba(255,255,255,0.4)]" style={{ fontVariationSettings: "'wght' 400" }}>
        검색어를 입력하세요
      </p>
    </div>
  );
}

function TextInput() {
  return (
    <div className="-translate-x-1/2 absolute bg-[rgba(255,255,255,0.05)] content-stretch flex gap-[10px] h-[45px] items-center left-1/2 overflow-clip p-[12px] rounded-[10px] top-[217px] w-[350px]" data-name="Text Input">
      <Icon1 />
      <Paragraph4 />
    </div>
  );
}

function Icon2() {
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

function Container7() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute content-stretch flex flex-col items-start left-[calc(50%-0.21px)] opacity-40 pl-[7px] pr-[7.997px] pt-[7.997px] size-[42px] top-[calc(50%-0.3px)]" data-name="Container">
      <Icon2 />
    </div>
  );
}

function Button1() {
  return (
    <div className="h-[42px] relative shrink-0 w-[64px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container7 />
      </div>
    </div>
  );
}

function Icon3() {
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

function Container8() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.35px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon3 />
    </div>
  );
}

function Button2() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container8 />
      </div>
    </div>
  );
}

function Icon4() {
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

function Container9() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%-0.08px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon4 />
    </div>
  );
}

function Button3() {
  return (
    <div className="h-[37.988px] opacity-40 relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container9 />
      </div>
    </div>
  );
}

function Icon5() {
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

function Text() {
  return <div className="absolute bg-white left-[-164.49px] rounded-[20642200px] shadow-[0px_0px_8px_0px_rgba(255,255,255,0.8)] size-[3.999px] top-[38px]" data-name="Text" />;
}

function Container10() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.49px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon5 />
      <Text />
    </div>
  );
}

function Button4() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container10 />
      </div>
    </div>
  );
}

function BottomNav() {
  return (
    <div className="absolute bottom-0 content-stretch flex h-[80px] items-center justify-between left-0 pt-[0.615px] px-[29px] w-[394px]" data-name="BottomNav">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <Button1 />
      <Button2 />
      <Button3 />
      <Button4 />
    </div>
  );
}

function SearchView() {
  return (
    <div className="bg-[#050505] h-[1787px] relative shrink-0 w-[394px]" data-name="SearchView">
      <Frame />
      <Container1 />
      <Frame2 />
      <TextInput />
      <BottomNav />
    </div>
  );
}

function Container() {
  return (
    <div className="absolute bg-[#050505] content-stretch flex flex-col h-[1787px] items-start left-0 overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-0 w-[394px]" data-name="Container">
      <SearchView />
    </div>
  );
}

function App() {
  return (
    <div className="absolute bg-[#111] h-[1787px] left-0 top-0 w-[394px]" data-name="App">
      <Container />
    </div>
  );
}

function Icon6() {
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

function Button5() {
  return (
    <div className="absolute content-stretch flex flex-col items-start left-[23.99px] size-[23.992px] top-[19.7px]" data-name="Button">
      <Icon6 />
    </div>
  );
}

function Heading4() {
  return <div className="absolute h-[31.999px] left-[86.45px] top-[15.69px] w-[79.897px]" data-name="Heading 1" />;
}

function Icon7() {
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

function Icon8() {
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

function Container12() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
        <Icon8 />
      </div>
    </div>
  );
}

function Container11() {
  return (
    <div className="absolute content-stretch flex gap-[15.995px] h-[24px] items-center left-[302px] top-[20px] w-[68px]" data-name="Container">
      <Icon7 />
      <Container12 />
    </div>
  );
}

function Header() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.05)] border-b border-solid h-[64px] left-1/2 top-[44px] w-[394px]" data-name="Header">
      <Button5 />
      <Heading4 />
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-[calc(50%-34px)] text-[28px] text-white top-[17.69px] tracking-[-1px]">ARTÉ</p>
      <Container11 />
    </div>
  );
}

function RecentCarousel1() {
  return (
    <div className="h-[231.567px] relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
    </div>
  );
}

function Container15() {
  return (
    <div className="absolute bg-[#121212] h-[232.678px] left-[-31.76px] opacity-50 rounded-[6px] top-[43.65px] w-[171.564px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip pb-[0.615px] pl-[0.556px] pr-[0.501px] pt-[0.556px] relative rounded-[inherit] size-full">
        <RecentCarousel1 />
      </div>
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[6px] shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function RecentCarousel2() {
  return (
    <div className="h-[231.567px] relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel} />
    </div>
  );
}

function Container16() {
  return (
    <div className="absolute bg-[#121212] h-[232.678px] left-[252.68px] opacity-50 rounded-[6px] top-[43.65px] w-[171.564px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip pb-[0.615px] pl-[0.501px] pr-[0.556px] pt-[0.556px] relative rounded-[inherit] size-full">
        <RecentCarousel2 />
      </div>
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid inset-0 pointer-events-none rounded-[6px] shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function RecentCarousel3() {
  return (
    <div className="absolute h-[265.424px] left-0 top-0 w-[198.763px]" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel1} />
    </div>
  );
}

function RecentCarousel4() {
  return (
    <div className="h-[28.001px] relative shrink-0 w-full" data-name="RecentCarousel">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-0 text-[18px] text-white top-[-0.77px]">NOIR</p>
    </div>
  );
}

function RecentCarousel5() {
  return (
    <div className="h-[14.995px] relative shrink-0 w-full" data-name="RecentCarousel">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[15px] left-0 text-[10px] text-[rgba(255,255,255,0.6)] top-[-0.77px]" style={{ fontVariationSettings: "'wght' 400" }}>
        느와르의 언어
      </p>
    </div>
  );
}

function Container18() {
  return (
    <div className="absolute bg-gradient-to-t content-stretch flex flex-col from-[rgba(0,0,0,0.9)] gap-[3.999px] h-[78.984px] items-start left-0 pt-[15.995px] px-[15.995px] to-[rgba(0,0,0,0)] top-[186.44px] w-[198.763px]" data-name="Container">
      <RecentCarousel4 />
      <RecentCarousel5 />
    </div>
  );
}

function Container17() {
  return (
    <div className="absolute bg-[#121212] border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid h-[266.655px] left-[96.25px] overflow-clip rounded-[6px] shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-[26.66px] w-[199.993px]" data-name="Container">
      <RecentCarousel3 />
      <Container18 />
    </div>
  );
}

function Container14() {
  return (
    <div className="absolute h-[319.993px] left-0 top-0 w-[392.489px]" data-name="Container">
      <Container15 />
      <Container16 />
      <Container17 />
    </div>
  );
}

function RecentCarousel() {
  return (
    <div className="h-[319.993px] overflow-clip relative shrink-0 w-full" data-name="RecentCarousel">
      <Container14 />
    </div>
  );
}

function Container20() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container21() {
  return <div className="bg-white rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container22() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container19() {
  return (
    <div className="h-[3.999px] relative shrink-0 w-full" data-name="Container">
      <div className="flex flex-row justify-center size-full">
        <div className="content-stretch flex gap-[3.999px] items-start justify-center relative size-full">
          <Container20 />
          <Container21 />
          <Container22 />
        </div>
      </div>
    </div>
  );
}

function Container13() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[15.995px] h-[395px] items-start left-0 top-[352px] w-[394px]" data-name="Container">
      <RecentCarousel />
      <Container19 />
    </div>
  );
}

export default function Explore() {
  return (
    <div className="bg-white relative size-full" data-name="Explore(2)">
      <App />
      <Header />
      <Container13 />
    </div>
  );
}