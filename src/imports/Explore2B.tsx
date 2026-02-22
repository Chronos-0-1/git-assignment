import svgPaths from "./svg-7rrx1tuvuc";
import imgImageTheVoid from "figma:asset/552c69ab8d37dc7db3a0d0af7af4b7aa93911b3d.png";

function Text() {
  return (
    <div className="absolute h-[35.998px] left-0 top-0 w-[26.703px]" data-name="Text">
      <p className="absolute font-['Didot:Italic',sans-serif] italic leading-[36px] left-0 text-[30px] text-[rgba(255,255,255,0.9)] top-[-0.23px]">01</p>
    </div>
  );
}

function Text1() {
  return (
    <div className="absolute h-[13.496px] left-[253.12px] top-[18.5px] w-[56.934px]" data-name="Text">
      <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[13.5px] left-0 not-italic text-[9px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[1.967px] uppercase">Feb 2026</p>
    </div>
  );
}

function MagazineCard() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid h-[45px] left-1/2 top-px w-[330px]" data-name="MagazineCard">
      <Text />
      <Text1 />
    </div>
  );
}

function Paragraph() {
  return (
    <div className="h-[38.987px] relative shrink-0 w-[263.54px]" data-name="Paragraph">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
        <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[19.5px] left-0 text-[12px] text-[rgba(255,255,255,0.6)] top-[-0.54px] w-[253px] whitespace-pre-wrap">{`Wes Anderson's Asteroid City and the meaning of the void in modern storytelling.`}</p>
      </div>
    </div>
  );
}

function Button() {
  return <div className="h-[28px] w-[84px]" data-name="Button" />;
}

function Container3() {
  return (
    <div className="h-[38.987px] relative shrink-0 w-full" data-name="Container">
      <div className="content-stretch flex items-start justify-between pr-[46.514px] relative size-full">
        <Paragraph />
        <div className="flex items-center justify-center relative shrink-0">
          <div className="flex-none rotate-180">
            <Button />
          </div>
        </div>
      </div>
    </div>
  );
}

function Container5() {
  return <div className="bg-[rgba(255,255,255,0.3)] h-px shrink-0 w-[31.999px]" data-name="Container" />;
}

function Text2() {
  return (
    <div className="h-[14.995px] relative shrink-0 w-[128.026px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[15px] left-0 not-italic text-[10px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[2.1172px] uppercase w-[129px] whitespace-pre-wrap">By Sarah Jenkins</p>
      </div>
    </div>
  );
}

function Container4() {
  return (
    <div className="content-stretch flex gap-[11.996px] h-[14.995px] items-center relative shrink-0 w-full" data-name="Container">
      <Container5 />
      <Text2 />
    </div>
  );
}

function MagazineCard1() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex flex-col gap-[11.996px] h-[66px] items-start left-1/2 px-[7.997px] top-[515px] w-[330px]" data-name="MagazineCard">
      <Container3 />
      <Container4 />
    </div>
  );
}

function ImageTheVoid() {
  return (
    <div className="absolute h-[434px] left-0 opacity-90 top-px w-[330px]" data-name="Image (THE VOID)">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
    </div>
  );
}

function Container6() {
  return <div className="absolute bg-[rgba(0,0,0,0.2)] h-[434px] left-0 top-px w-[330px]" data-name="Container" />;
}

function Heading1() {
  return (
    <div className="h-[32.999px] relative shadow-[0px_4px_8px_0px_rgba(0,0,0,0.15)] shrink-0 w-full" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[33px] left-0 text-[30px] text-white top-[-1.31px]">THE VOID</p>
    </div>
  );
}

function Paragraph1() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-full" data-name="Paragraph">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.5)] border-l-[1.846px] border-solid inset-0 pointer-events-none" />
      <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[20px] left-[13.84px] text-[14px] text-[rgba(255,255,255,0.8)] top-[-0.15px] tracking-[0.35px]">The Silence of Perspective</p>
    </div>
  );
}

function Container7() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[7.997px] h-[60.99px] items-start left-[23.99px] top-[350.35px] w-[278.064px]" data-name="Container">
      <Heading1 />
      <Paragraph1 />
    </div>
  );
}

function MagazineCard2() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#101828] h-[436px] left-1/2 overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-[56px] w-[330px]" data-name="MagazineCard">
      <ImageTheVoid />
      <Container6 />
      <Container7 />
    </div>
  );
}

function Icon() {
  return (
    <div className="h-[12px] relative shrink-0 w-[24px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 12">
        <g clipPath="url(#clip0_1_1042)" id="Icon">
          <path d={svgPaths.p2f929b00} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
          <path d="M21.0049 6L2.00488 6" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
        </g>
        <defs>
          <clipPath id="clip0_1_1042">
            <rect fill="white" height="12" width="24" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function Container8() {
  return (
    <div className="content-stretch flex h-[40px] items-center justify-center pl-[0.615px] pr-[0.625px] py-[0.615px] relative rounded-[20642200px] w-[65px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.2)] border-solid inset-0 pointer-events-none rounded-[20642200px]" />
      <Icon />
    </div>
  );
}

function Container2() {
  return (
    <div className="absolute h-[581px] left-0 top-0 w-[394px]" data-name="Container">
      <MagazineCard />
      <MagazineCard1 />
      <MagazineCard2 />
      <div className="absolute flex h-[40px] items-center justify-center left-[297px] top-[527px] w-[65px]">
        <div className="flex-none rotate-180">
          <Container8 />
        </div>
      </div>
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

function MagazineCard3() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid h-[44.611px] left-[calc(50%+0.03px)] top-0 w-[310.054px]" data-name="MagazineCard">
      <Text3 />
      <Text4 />
    </div>
  );
}

function Paragraph2() {
  return (
    <div className="h-[38.987px] relative shrink-0 w-[263.54px]" data-name="Paragraph">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid overflow-clip relative rounded-[inherit] size-full">
        <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[19.5px] left-0 text-[12px] text-[rgba(255,255,255,0.6)] top-[-0.54px] w-[253px] whitespace-pre-wrap">{`Wes Anderson's Asteroid City and the meaning of the void in modern storytelling.`}</p>
      </div>
    </div>
  );
}

function Container10() {
  return (
    <div className="h-[38.987px] relative shrink-0 w-full" data-name="Container">
      <div className="content-stretch flex items-start justify-between pr-[46.514px] relative size-full">
        <Paragraph2 />
      </div>
    </div>
  );
}

function Container12() {
  return <div className="bg-[rgba(255,255,255,0.3)] h-px shrink-0 w-[31.999px]" data-name="Container" />;
}

function Text5() {
  return (
    <div className="h-[14.995px] relative shrink-0 w-[128.026px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[15px] left-0 not-italic text-[10px] text-[rgba(255,255,255,0.4)] top-[0.23px] tracking-[2.1172px] uppercase w-[129px] whitespace-pre-wrap">By Sarah Jenkins</p>
      </div>
    </div>
  );
}

function Container11() {
  return (
    <div className="content-stretch flex gap-[11.996px] h-[14.995px] items-center relative shrink-0 w-full" data-name="Container">
      <Container12 />
      <Text5 />
    </div>
  );
}

function MagazineCard4() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex flex-col gap-[11.996px] h-[65.979px] items-start left-[calc(50%+0.02px)] px-[7.997px] top-[515.32px] w-[326.049px]" data-name="MagazineCard">
      <Container10 />
      <Container11 />
    </div>
  );
}

function ImageTheVoid1() {
  return (
    <div className="absolute h-[434.725px] left-0 opacity-90 top-0 w-[326.049px]" data-name="Image (THE VOID)">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImageTheVoid} />
    </div>
  );
}

function Container13() {
  return <div className="absolute bg-[rgba(0,0,0,0.2)] h-[434.725px] left-0 top-0 w-[326.049px]" data-name="Container" />;
}

function Heading2() {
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

function Container14() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[7.997px] h-[60.99px] items-start left-[23.99px] top-[349.74px] w-[278.064px]" data-name="Container">
      <Heading2 />
      <Paragraph3 />
    </div>
  );
}

function MagazineCard5() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#101828] h-[434.725px] left-[calc(50%+0.02px)] overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-[56.61px] w-[326.049px]" data-name="MagazineCard">
      <ImageTheVoid1 />
      <Container13 />
      <Container14 />
    </div>
  );
}

function Container9() {
  return (
    <div className="absolute h-[581px] left-0 top-[681px] w-[394px]" data-name="Container">
      <MagazineCard3 />
      <MagazineCard4 />
      <MagazineCard5 />
    </div>
  );
}

function Container1() {
  return (
    <div className="absolute h-[2613px] left-0 top-[215px] w-[394px]" data-name="Container">
      <Container2 />
      <Container9 />
    </div>
  );
}

function Paragraph4() {
  return <div className="absolute h-[15.995px] left-[221px] top-[122px] w-[127.911px]" data-name="Paragraph" />;
}

function CinemaListing() {
  return (
    <div className="absolute bg-[#050505] h-[3070px] left-[0.39px] top-0 w-[394px]" data-name="CinemaListing">
      <Container1 />
      <Paragraph4 />
    </div>
  );
}

function Icon1() {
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

function Container15() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute content-stretch flex flex-col items-start left-[calc(50%-0.21px)] opacity-40 pl-[7px] pr-[7.997px] pt-[7.997px] size-[42px] top-[calc(50%-0.3px)]" data-name="Container">
      <Icon1 />
    </div>
  );
}

function Button1() {
  return (
    <div className="h-[42px] relative shrink-0 w-[64px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container15 />
      </div>
    </div>
  );
}

function Icon2() {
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

function Container16() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.35px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon2 />
    </div>
  );
}

function Button2() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container16 />
      </div>
    </div>
  );
}

function Icon3() {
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

function Container17() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%-0.08px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon3 />
    </div>
  );
}

function Button3() {
  return (
    <div className="h-[37.988px] opacity-40 relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container17 />
      </div>
    </div>
  );
}

function Icon4() {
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

function Text6() {
  return <div className="absolute bg-white left-[-164.49px] rounded-[20642200px] shadow-[0px_0px_8px_0px_rgba(255,255,255,0.8)] size-[3.999px] top-[38px]" data-name="Text" />;
}

function Container18() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.49px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon4 />
      <Text6 />
    </div>
  );
}

function Button4() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container18 />
      </div>
    </div>
  );
}

function BottomNav() {
  return (
    <div className="absolute bottom-0 content-stretch flex h-[80px] items-center justify-between pt-[0.615px] px-[29px] right-[-0.61px] w-[394px]" data-name="BottomNav">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <Button1 />
      <Button2 />
      <Button3 />
      <Button4 />
    </div>
  );
}

function Icon5() {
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
      <Icon5 />
    </div>
  );
}

function Heading() {
  return <div className="absolute h-[31.999px] left-[86.45px] top-[15.69px] w-[79.897px]" data-name="Heading 1" />;
}

function Icon6() {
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

function Icon7() {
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

function Container20() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
        <Icon7 />
      </div>
    </div>
  );
}

function Container19() {
  return (
    <div className="absolute content-stretch flex gap-[15.995px] h-[24px] items-center left-[302px] top-[20px] w-[68px]" data-name="Container">
      <Icon6 />
      <Container20 />
    </div>
  );
}

function Header() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.05)] border-b border-solid h-[64px] left-1/2 top-[44px] w-[394px]" data-name="Header">
      <Button5 />
      <Heading />
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-[calc(50%-34px)] text-[28px] text-white top-[17.69px] tracking-[-1px]">ARTÉ</p>
      <Container19 />
    </div>
  );
}

function Container() {
  return (
    <div className="absolute bg-[#050505] border-[rgba(255,255,255,0.05)] border-l-[0.615px] border-r-[0.615px] border-solid h-[3070px] left-0 overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-0 w-[394px]" data-name="Container">
      <CinemaListing />
      <BottomNav />
      <Header />
    </div>
  );
}

function Frame() {
  return (
    <div className="absolute h-[48px] left-[33px] top-[138px] w-[330px]">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[40px] left-0 text-[36px] text-white top-[calc(50%-20px)] tracking-[3.6px]">CINEMA</p>
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-[204px] text-[12px] text-[rgba(255,255,255,0.7)] top-0 w-[126px] whitespace-pre-wrap" style={{ fontVariationSettings: "'wght' 400" }}>{`“영화란, 진리를 위한,   혹은 진리를 찾기 위한   초당 24개의 거짓들이다”`}</p>
    </div>
  );
}

function App() {
  return (
    <div className="bg-[#111] h-[3070.012px] relative shrink-0 w-full" data-name="App">
      <Container />
      <Frame />
    </div>
  );
}

export default function Explore2B() {
  return (
    <div className="bg-white content-stretch flex flex-col items-start relative size-full" data-name="Explore(2) B">
      <App />
    </div>
  );
}