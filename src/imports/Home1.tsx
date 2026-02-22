import svgPaths from "./svg-ztdq8yflal";
import imgImage from "figma:asset/eb99e2315f4b2a2c953b06a1fb5af4277a33dfde.png";
import imgImage1 from "figma:asset/6dd872db2aabb6625dcfbed6736a192991441719.png";
import imgImage2 from "figma:asset/7b30f1282af16261925b5cced6a6eef9d483ebb4.png";
import imgImage3 from "figma:asset/1a023d66818c2e38b27b934080fbb561232fe58d.png";
import imgImage4 from "figma:asset/2f031468d556780617b7e138a5d5c9f1f1629e92.png";
import imgRecentCarousel from "figma:asset/552c69ab8d37dc7db3a0d0af7af4b7aa93911b3d.png";
import imgRecentCarousel1 from "figma:asset/7c4d3f9b0435e467260e9bcfa3088a6f5cbe57fb.png";
import imgRecentCarousel2 from "figma:asset/9137f0e5f65d9aa66f2067c88eacfa005bffe872.png";

function Frame5() {
  return (
    <div className="absolute content-stretch flex gap-[2px] italic items-center leading-[16px] left-0 top-[33px]">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] relative shrink-0 text-[12px] text-[rgba(255,255,255,0.8)]" style={{ fontVariationSettings: "'wght' 400" }}>
        영화
      </p>
      <p className="font-['Tinos:Bold_Italic',sans-serif] relative shrink-0 text-[16px] text-[rgba(255,255,255,0.6)]">/</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] relative shrink-0 text-[12px] text-[rgba(255,255,255,0.8)]" style={{ fontVariationSettings: "'wght' 400" }}>
        미술
      </p>
      <p className="font-['Tinos:Bold_Italic',sans-serif] relative shrink-0 text-[16px] text-[rgba(255,255,255,0.6)]">/</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] relative shrink-0 text-[12px] text-[rgba(255,255,255,0.8)]" style={{ fontVariationSettings: "'wght' 400" }}>
        문학
      </p>
      <p className="font-['Tinos:Bold_Italic',sans-serif] relative shrink-0 text-[16px] text-[rgba(255,255,255,0.6)]">/</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] relative shrink-0 text-[12px] text-[rgba(255,255,255,0.8)]" style={{ fontVariationSettings: "'wght' 400" }}>
        건축
      </p>
    </div>
  );
}

function SectionHeading() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.1)] border-b-[0.615px] border-solid h-[52px] left-[calc(50%+0.5px)] top-0 w-[350px]" data-name="SectionHeading">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[32px] left-0 text-[24px] text-white top-0 tracking-[-1px]">Category</p>
      <Frame5 />
    </div>
  );
}

function Image() {
  return (
    <div className="absolute bottom-0 h-[168px] left-0 opacity-60 w-[128px]" data-name="Image">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImage} />
    </div>
  );
}

function Container2() {
  return <div className="absolute bg-gradient-to-t from-[rgba(0,0,0,0)] h-[168px] left-0 to-[rgba(0,0,0,0)] top-px via-1/2 via-[rgba(0,0,0,0)] w-[128px]" data-name="Container" />;
}

function Text() {
  return (
    <div className="absolute h-[20px] left-0 top-[129px] w-[128px]" data-name="Text">
      <p className="-translate-x-1/2 absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] left-1/2 text-[20px] text-center text-white top-[calc(50%-10px)] tracking-[1.4px] uppercase">Cinema</p>
    </div>
  );
}

function CategoryPill() {
  return (
    <div className="absolute h-[168px] left-0 overflow-clip rounded-[5px] top-0 w-[128px]" data-name="CategoryPill">
      <Image />
      <Container2 />
      <Text />
    </div>
  );
}

function Image1() {
  return (
    <div className="absolute h-[168px] opacity-60 right-0 top-0 w-[128px]" data-name="Image">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImage1} />
    </div>
  );
}

function Container3() {
  return <div className="absolute bg-gradient-to-t from-[rgba(0,0,0,0)] h-[168px] left-px to-[rgba(0,0,0,0)] top-px via-1/2 via-[rgba(0,0,0,0)] w-[128px]" data-name="Container" />;
}

function Text1() {
  return (
    <div className="absolute h-[20px] left-px top-[129px] w-[128px]" data-name="Text">
      <p className="-translate-x-1/2 absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] left-1/2 text-[18px] text-center text-white top-[calc(50%-10px)] tracking-[1.4px] uppercase">Art</p>
    </div>
  );
}

function CategoryPill1() {
  return (
    <div className="absolute h-[168px] left-[144px] overflow-clip rounded-[5px] top-0 w-[128px]" data-name="CategoryPill">
      <Image1 />
      <Container3 />
      <Text1 />
    </div>
  );
}

function Image2() {
  return (
    <div className="absolute h-[168px] left-[0.39px] opacity-60 top-[0.39px] w-[128px]" data-name="Image">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImage2} />
    </div>
  );
}

function Container4() {
  return <div className="absolute bg-gradient-to-t from-[rgba(0,0,0,0)] h-[168px] left-[0.39px] to-[rgba(0,0,0,0)] top-[0.39px] via-1/2 via-[rgba(0,0,0,0)] w-[128px]" data-name="Container" />;
}

function Text2() {
  return (
    <div className="-translate-x-1/2 absolute h-[20px] left-1/2 top-[122.39px] w-[128px]" data-name="Text">
      <p className="-translate-x-1/2 absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] left-[63.64px] text-[20px] text-center text-white top-[0.62px] tracking-[1.4px] uppercase">Music</p>
    </div>
  );
}

function CategoryPill2() {
  return (
    <div className="absolute border-[0.615px] border-[rgba(0,0,0,0)] border-solid h-[168px] left-[288px] overflow-clip rounded-[5px] top-0 w-[128px]" data-name="CategoryPill">
      <Image2 />
      <Container4 />
      <Text2 />
    </div>
  );
}

function Image3() {
  return (
    <div className="absolute h-[158.766px] left-0 opacity-60 top-0 w-[126.767px]" data-name="Image">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgImage3} />
    </div>
  );
}

function Container5() {
  return <div className="absolute bg-gradient-to-t from-[rgba(0,0,0,0)] h-[158.766px] left-0 to-[rgba(0,0,0,0)] top-0 via-1/2 via-[rgba(0,0,0,0)] w-[126.767px]" data-name="Container" />;
}

function Text3() {
  return (
    <div className="absolute h-[19.994px] left-0 top-[122.78px] w-[126.767px]" data-name="Text">
      <p className="-translate-x-1/2 absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] left-[63.87px] text-[14px] text-center text-white top-[0.62px] tracking-[1.4px] uppercase">Architecture</p>
    </div>
  );
}

function CategoryPill3() {
  return (
    <div className="absolute border-[0.615px] border-[rgba(0,0,0,0)] border-solid h-[159.997px] left-[431.98px] overflow-clip rounded-[10px] top-0 w-[127.997px]" data-name="CategoryPill">
      <Image3 />
      <Container5 />
      <Text3 />
    </div>
  );
}

function Container1() {
  return (
    <div className="absolute h-[194px] left-0 overflow-clip top-[72px] w-[350px]" data-name="Container">
      <CategoryPill />
      <CategoryPill1 />
      <CategoryPill2 />
      <CategoryPill3 />
    </div>
  );
}

function Frame6() {
  return (
    <div className="absolute h-[266px] left-[20px] top-[343px] w-[351px]">
      <SectionHeading />
      <Container1 />
    </div>
  );
}

function Heading1() {
  return (
    <div className="absolute h-[31.999px] left-0 top-0 w-[122.98px]" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[32px] left-0 text-[24px] text-white top-[-0.62px] tracking-[-1px]">TRENDING</p>
    </div>
  );
}

function Text4() {
  return <div className="absolute h-[15.995px] left-[258.71px] top-[10.46px] w-[75.341px]" data-name="Text" />;
}

function Container7() {
  return (
    <div className="absolute h-[31.999px] left-[20px] top-[30px] w-[350px]" data-name="Container">
      <Heading1 />
      <Text4 />
    </div>
  );
}

function Paragraph() {
  return (
    <div className="absolute h-[16px] left-[20px] top-[63px] w-[350px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-0 text-[12px] text-[rgba(255,255,255,0.4)] top-[0.23px]" style={{ fontVariationSettings: "'wght' 400" }}>
        이번주의 인기글을 엄선하였습니다.
      </p>
    </div>
  );
}

function Heading2() {
  return (
    <div className="absolute h-[28.001px] right-[-0.05px] top-0 w-[334.046px]" data-name="Heading 3">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-0 text-[#050505] text-[20px] top-[-0.15px] tracking-[-0.9492px]">{`Cinema & Photo`}</p>
    </div>
  );
}

function Paragraph1() {
  return (
    <div className="absolute h-[15.995px] right-[-0.05px] top-[32px] w-[334.046px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic',sans-serif] italic leading-[16px] left-0 text-[12px] text-[rgba(5,5,5,0.5)] top-[0.23px] w-[76px] whitespace-pre-wrap">By Juno Frost</p>
    </div>
  );
}

function Container8() {
  return (
    <div className="absolute h-[48px] left-[14px] shadow-[0px_4px_4px_0px_rgba(0,0,0,0.25)] top-[338px] w-[330px]" data-name="Container">
      <Heading2 />
      <Paragraph1 />
    </div>
  );
}

function Image4() {
  return (
    <div className="-translate-x-1/2 absolute h-[395px] left-1/2 rounded-[2px] top-[109px] w-[300px]" data-name="Image">
      <img alt="watercolor painting of building near sea" className="absolute inset-0 max-w-none object-cover pointer-events-none rounded-[2px] size-full" src={imgImage4} />
      <Container8 />
    </div>
  );
}

function Frame1() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">01</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        애스터로이드 시티
      </p>
    </div>
  );
}

function Frame2() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">02</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        파벨만스
      </p>
    </div>
  );
}

function Frame3() {
  return (
    <div className="content-stretch flex flex-col gap-[6px] items-start relative shrink-0 w-full">
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[16px] text-white w-full">03</p>
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.7)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        하나 그리고 둘
      </p>
    </div>
  );
}

function Frame4() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[16px] items-start leading-[16px] left-[224px] top-[530px] w-[107px] whitespace-pre-wrap">
      <Frame1 />
      <Frame2 />
      <Frame3 />
    </div>
  );
}

function Heading3() {
  return (
    <div className="absolute content-stretch flex items-center justify-center left-[47px] top-[530px]" data-name="Heading 4">
      <p className="font-['Cinzel:Regular',sans-serif] font-normal leading-[20px] relative shrink-0 text-[24px] text-white tracking-[0.35px]">2026 Feb</p>
    </div>
  );
}

function Icon() {
  return (
    <div className="h-[15px] relative shrink-0 w-[29px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 29 15">
        <g clipPath="url(#clip0_1_934)" id="Icon">
          <path d={svgPaths.p18a84e00} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.59949" />
          <path d="M28.0001 8L2.00015 8" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.59949" />
        </g>
        <defs>
          <clipPath id="clip0_1_934">
            <rect fill="white" height="15" width="29" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function Container9() {
  return (
    <div className="content-stretch flex h-[48px] items-center justify-center pl-[0.738px] pr-[0.75px] py-[0.738px] relative rounded-[24770640px] w-[78px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[0.738px] border-[rgba(255,255,255,0.2)] border-solid inset-0 pointer-events-none rounded-[24770640px]" />
      <Icon />
    </div>
  );
}

function Container6() {
  return (
    <div className="absolute bg-[#0a0a0a] h-[700px] left-0 top-[639px] w-[394px]" data-name="Container">
      <Container7 />
      <Paragraph />
      <Image4 />
      <Frame4 />
      <Heading3 />
      <div className="absolute flex h-[48px] items-center justify-center left-[47px] top-[633px] w-[78px]">
        <div className="flex-none rotate-180">
          <Container9 />
        </div>
      </div>
    </div>
  );
}

function Frame() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[6px] items-start leading-[16px] left-[47px] text-[14px] top-[1215px] w-[107px] whitespace-pre-wrap">
      <p className="font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic relative shrink-0 text-[rgba(255,255,255,0.4)] w-full" style={{ fontVariationSettings: "'wght' 400" }}>
        읽은 독자수
      </p>
      <p className="font-['Tinos:Regular',sans-serif] not-italic relative shrink-0 text-[rgba(255,255,255,0.7)] w-full">12346</p>
    </div>
  );
}

function RecentCarousel1() {
  return (
    <div className="h-[231.567px] relative shrink-0 w-full" data-name="RecentCarousel">
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel} />
    </div>
  );
}

function Container12() {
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
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel1} />
    </div>
  );
}

function Container13() {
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
      <img alt="" className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgRecentCarousel2} />
    </div>
  );
}

function Container15() {
  return <div className="absolute bg-gradient-to-t from-[rgba(0,0,0,0.9)] h-[78.984px] left-0 to-[rgba(0,0,0,0)] top-[186.44px] w-[198.763px]" data-name="Container" />;
}

function Container14() {
  return (
    <div className="absolute bg-[#121212] border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid h-[266.655px] left-[96.25px] overflow-clip rounded-[6px] shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-[26.66px] w-[199.993px]" data-name="Container">
      <RecentCarousel3 />
      <Container15 />
    </div>
  );
}

function Text5() {
  return (
    <div className="absolute h-[7.678px] left-[11.52px] top-[11.52px] w-[55.099px]" data-name="Text">
      <p className="absolute font-['Montserrat:Regular',sans-serif] font-normal leading-[7.68px] left-0 text-[5.76px] text-[rgba(255,255,255,0.6)] top-[0.3px] tracking-[0.576px] uppercase">Current Issue</p>
    </div>
  );
}

function Heading4() {
  return (
    <div className="absolute h-[19.198px] left-[11.52px] top-[23.03px] w-[62.338px]" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[19.2px] left-0 text-[17.28px] text-white top-[-0.15px]">VOL. 05</p>
    </div>
  );
}

function Paragraph2() {
  return (
    <div className="absolute h-[9.597px] left-[11.52px] top-[44.15px] w-[92.057px]" data-name="Paragraph">
      <p className="absolute font-['Montserrat:Regular',sans-serif] font-normal leading-[9.6px] left-0 text-[6.72px] text-[rgba(255,255,255,0.8)] top-[0.11px] tracking-[0.168px]">The Silence of Perspective</p>
    </div>
  );
}

function Container16() {
  return (
    <div className="absolute h-[83.52px] left-[96px] top-[209px] w-[168px]" data-name="Container">
      <Text5 />
      <Heading4 />
      <Paragraph2 />
    </div>
  );
}

function Container11() {
  return (
    <div className="absolute h-[319.993px] left-0 top-0 w-[392.489px]" data-name="Container">
      <Container12 />
      <Container13 />
      <Container14 />
      <Container16 />
    </div>
  );
}

function RecentCarousel() {
  return (
    <div className="-translate-x-1/2 absolute h-[320px] left-1/2 overflow-clip top-0 w-[394px]" data-name="RecentCarousel">
      <Container11 />
    </div>
  );
}

function Container18() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container19() {
  return <div className="bg-white rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container20() {
  return <div className="bg-[rgba(255,255,255,0.4)] rounded-[20642200px] shrink-0 size-[3.999px]" data-name="Container" />;
}

function Container17() {
  return (
    <div className="absolute content-stretch flex gap-[3.999px] h-[3.999px] items-start justify-center left-0 top-[320px] w-[394px]" data-name="Container">
      <Container18 />
      <Container19 />
      <Container20 />
    </div>
  );
}

function Container10() {
  return (
    <div className="absolute h-[328px] left-[-1px] top-[-14px] w-[394px]" data-name="Container">
      <RecentCarousel />
      <Container17 />
    </div>
  );
}

function Heading5() {
  return (
    <div className="absolute h-[35.998px] left-0 top-0 w-[326.049px]" data-name="Heading 2">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[36px] left-0 text-[30px] text-white top-[-0.46px]">ARTÉ</p>
    </div>
  );
}

function Container22() {
  return (
    <div className="absolute h-[36px] left-0 top-0 w-[350px]" data-name="Container">
      <Heading5 />
    </div>
  );
}

function Heading6() {
  return (
    <div className="h-[15.995px] relative shrink-0 w-full" data-name="Heading 4">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[16px] left-0 text-[14px] text-[rgba(255,255,255,0.6)] top-[0.62px] uppercase" style={{ fontVariationSettings: "'wght' 400" }}>
        사업 문의
      </p>
    </div>
  );
}

function EmailInput() {
  return (
    <div className="h-[16px] relative shrink-0 w-[350px]" data-name="Email Input">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
        <p className="font-['Inter:Regular',sans-serif] font-normal leading-[normal] not-italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.6)]">Email</p>
      </div>
    </div>
  );
}

function Button() {
  return <div className="h-[15.995px] shrink-0 w-[29.202px]" data-name="Button" />;
}

function Container24() {
  return (
    <div className="content-stretch flex h-[24.607px] items-start pb-[0.615px] relative shrink-0 w-full" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <EmailInput />
      <Button />
    </div>
  );
}

function Container23() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[15.995px] h-[57px] items-start left-0 top-[73.99px] w-[350px]" data-name="Container">
      <Heading6 />
      <Container24 />
    </div>
  );
}

function Text6() {
  return (
    <div className="h-[14.995px] relative shrink-0 w-[77.139px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[15px] left-0 not-italic text-[#44403b] text-[10px] top-[0.23px] tracking-[1.1172px] uppercase">2026 ARTÉ</p>
      </div>
    </div>
  );
}

function Icon1() {
  return (
    <div className="relative shrink-0 size-[32px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 32 32">
        <g id="Icon">
          <path d={svgPaths.p2ac91300} id="Vector" stroke="var(--stroke-0, #44403B)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
          <path d={svgPaths.pa475900} id="Vector_2" stroke="var(--stroke-0, #44403B)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
          <path d="M23.3334 8.66685H23.3467" id="Vector_3" stroke="var(--stroke-0, #44403B)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.16629" />
        </g>
      </svg>
    </div>
  );
}

function Container25() {
  return (
    <div className="absolute content-stretch flex h-[47.61px] items-center justify-between left-0 pt-[0.615px] top-[138.99px] w-[326.049px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <Text6 />
      <Icon1 />
    </div>
  );
}

function Container21() {
  return (
    <div className="-translate-x-1/2 absolute h-[522px] left-1/2 top-[65.01px] w-[350px]" data-name="Container">
      <Container22 />
      <Container23 />
      <Container25 />
    </div>
  );
}

function Footer() {
  return (
    <div className="-translate-x-1/2 absolute bg-black h-[683px] left-1/2 top-[1339px] w-[350px]" data-name="Footer">
      <Container21 />
    </div>
  );
}

function MainContent() {
  return (
    <div className="absolute h-[1932.993px] left-[-0.61px] top-[147px] w-[394px]" data-name="Main Content">
      <Frame6 />
      <Container6 />
      <Frame />
      <Container10 />
      <Footer />
    </div>
  );
}

function Container() {
  return (
    <div className="absolute bg-[#050505] border-[rgba(255,255,255,0.05)] border-l-[0.615px] border-r-[0.615px] border-solid h-[1826px] left-0 overflow-clip shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)] top-0 w-[394px]" data-name="Container">
      <MainContent />
    </div>
  );
}

function App() {
  return (
    <div className="absolute bg-[#111] h-[1826px] left-0 top-0 w-[394px]" data-name="App">
      <Container />
    </div>
  );
}

function Icon2() {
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

function Button1() {
  return (
    <div className="absolute content-stretch flex flex-col items-start left-[23.99px] size-[23.992px] top-[19.7px]" data-name="Button">
      <Icon2 />
    </div>
  );
}

function Heading() {
  return <div className="absolute h-[31.999px] left-[86.45px] top-[15.69px] w-[79.897px]" data-name="Heading 1" />;
}

function Icon3() {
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

function Icon4() {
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

function Container27() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
        <Icon4 />
      </div>
    </div>
  );
}

function Container26() {
  return (
    <div className="absolute content-stretch flex gap-[15.995px] h-[24px] items-center left-[302px] top-[20px] w-[68px]" data-name="Container">
      <Icon3 />
      <Container27 />
    </div>
  );
}

function Header() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.05)] border-b border-solid h-[64px] left-1/2 top-[83px] w-[394px]" data-name="Header">
      <Button1 />
      <Heading />
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-[calc(50%-34px)] text-[28px] text-white top-[17.69px] tracking-[-1px]">ARTÉ</p>
      <Container26 />
    </div>
  );
}

function Icon5() {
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

function Container28() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute content-stretch flex flex-col items-start left-[calc(50%-0.21px)] pl-[7px] pr-[7.997px] pt-[7.997px] size-[42px] top-[calc(50%-0.3px)]" data-name="Container">
      <Icon5 />
    </div>
  );
}

function Button2() {
  return (
    <div className="h-[42px] relative shrink-0 w-[64px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container28 />
      </div>
    </div>
  );
}

function Icon6() {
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

function Container29() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.35px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon6 />
    </div>
  );
}

function Button3() {
  return (
    <div className="h-[37.988px] opacity-40 relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container29 />
      </div>
    </div>
  );
}

function Icon7() {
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

function Container30() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%-0.08px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon7 />
    </div>
  );
}

function Button4() {
  return (
    <div className="h-[37.988px] opacity-40 relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container30 />
      </div>
    </div>
  );
}

function Icon8() {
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

function Text7() {
  return <div className="absolute bg-white left-[-255.49px] rounded-[20642200px] shadow-[0px_0px_8px_0px_rgba(255,255,255,0.8)] size-[3.999px] top-[38px]" data-name="Text" />;
}

function Container31() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.49px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon8 />
      <Text7 />
    </div>
  );
}

function Button5() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container31 />
      </div>
    </div>
  );
}

function BottomNav() {
  return (
    <div className="-translate-x-1/2 absolute bottom-0 content-stretch flex h-[80px] items-center justify-between left-1/2 pt-[0.615px] px-[29px] w-[394px]" data-name="BottomNav">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <Button2 />
      <Button3 />
      <Button4 />
      <Button5 />
    </div>
  );
}

export default function Home() {
  return (
    <div className="bg-white relative size-full" data-name="Home(1)">
      <App />
      <Header />
      <BottomNav />
    </div>
  );
}