import svgPaths from "./svg-jabwdg1hlr";

function Icon() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-1/2 size-[40px] top-[calc(50%+0.01px)]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 40 40">
        <g id="Icon">
          <path d={svgPaths.p15f92900} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPaths.p3b5e000} fill="var(--fill-0, white)" fillOpacity="0.1" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.916372" />
        </g>
      </svg>
    </div>
  );
}

function Container3() {
  return (
    <div className="opacity-60 relative shrink-0 size-[50px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Icon />
      </div>
    </div>
  );
}

function Container2() {
  return (
    <div className="absolute bg-[#1a1a1a] content-stretch flex items-center justify-center left-0 pr-[0.01px] size-[78.763px] top-0" data-name="Container">
      <Container3 />
    </div>
  );
}

function Container1() {
  return (
    <div className="-translate-x-1/2 absolute bg-[rgba(255,255,255,0.05)] border-[0.615px] border-[rgba(255,255,255,0.1)] border-solid left-1/2 overflow-clip rounded-[20642200px] size-[79.993px] top-0" data-name="Container">
      <Container2 />
    </div>
  );
}

function Frame() {
  return (
    <div className="-translate-x-1/2 absolute h-[28px] leading-[28px] left-[calc(50%-5px)] text-white top-[94px] tracking-[2px] w-[128px]">
      <p className="absolute font-['Cinzel:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal left-0 text-[20px] top-0">로그인</p>
      <p className="absolute font-['Cinzel:Black',sans-serif] font-black left-[68px] text-[28px] top-0">/</p>
      <p className="absolute font-['Cinzel:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal left-[89px] text-[20px] top-0">가입</p>
    </div>
  );
}

function Paragraph() {
  return (
    <div className="-translate-x-1/2 absolute h-[15px] left-1/2 top-[126.21px] w-[82px]" data-name="Paragraph">
      <p className="absolute font-['Inter:Regular',sans-serif] font-normal leading-[15px] left-0 not-italic text-[10px] text-[rgba(255,255,255,0.4)] top-0 tracking-[2.1172px] uppercase">Guest User</p>
    </div>
  );
}

function Frame1() {
  return (
    <div className="absolute h-[143px] left-[24.38px] top-[138px] w-[344px]">
      <Container1 />
      <Frame />
      <Paragraph />
    </div>
  );
}

function Text() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[61.057px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-0 text-[14px] text-[rgba(255,255,255,0.5)] top-[-0.15px] tracking-[0.35px]" style={{ fontVariationSettings: "'wght' 400" }}>
          계정 설정
        </p>
      </div>
    </div>
  );
}

function MenuItem() {
  return (
    <div className="h-[60.596px] relative shrink-0 w-full" data-name="MenuItem">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <div className="flex flex-row items-center size-full">
        <div className="content-stretch flex items-center justify-between pb-[0.615px] pr-[283.447px] relative size-full">
          <Text />
        </div>
      </div>
    </div>
  );
}

function Text1() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[107.783px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-0 text-[14px] text-[rgba(255,255,255,0.5)] top-[-0.15px] tracking-[0.35px]" style={{ fontVariationSettings: "'wght' 400" }}>
          구독 멤버십 관리
        </p>
      </div>
    </div>
  );
}

function MenuItem1() {
  return (
    <div className="h-[60.596px] relative shrink-0 w-full" data-name="MenuItem">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <div className="flex flex-row items-center size-full">
        <div className="content-stretch flex items-center justify-between pb-[0.615px] pr-[236.722px] relative size-full">
          <Text1 />
        </div>
      </div>
    </div>
  );
}

function Text2() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[61.057px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-0 text-[14px] text-[rgba(255,255,255,0.5)] top-[-0.15px] tracking-[0.35px]" style={{ fontVariationSettings: "'wght' 400" }}>
          알림 설정
        </p>
      </div>
    </div>
  );
}

function MenuItem2() {
  return (
    <div className="h-[60.596px] relative shrink-0 w-full" data-name="MenuItem">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <div className="flex flex-row items-center size-full">
        <div className="content-stretch flex items-center justify-between pb-[0.615px] pr-[283.447px] relative size-full">
          <Text2 />
        </div>
      </div>
    </div>
  );
}

function Text3() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[93.451px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-0 text-[14px] text-[rgba(255,255,255,0.5)] top-[-0.15px] tracking-[0.35px]" style={{ fontVariationSettings: "'wght' 400" }}>
          모드 설정
        </p>
      </div>
    </div>
  );
}

function MenuItem3() {
  return (
    <div className="h-[60.596px] relative shrink-0 w-full" data-name="MenuItem">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <div className="flex flex-row items-center size-full">
        <div className="content-stretch flex items-center justify-between pb-[0.615px] pr-[251.054px] relative size-full">
          <Text3 />
        </div>
      </div>
    </div>
  );
}

function Text4() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[61.057px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-0 text-[14px] text-[rgba(255,255,255,0.5)] top-[-0.15px] tracking-[0.35px]" style={{ fontVariationSettings: "'wght' 400" }}>
          고객 지원
        </p>
      </div>
    </div>
  );
}

function MenuItem4() {
  return (
    <div className="h-[60.596px] relative shrink-0 w-full" data-name="MenuItem">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <div className="flex flex-row items-center size-full">
        <div className="content-stretch flex items-center justify-between pb-[0.615px] pr-[283.447px] relative size-full">
          <Text4 />
        </div>
      </div>
    </div>
  );
}

function Container4() {
  return (
    <div className="absolute content-stretch flex flex-col h-[303.595px] items-start left-[23.99px] pt-[0.615px] top-[305.99px] w-[344.785px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.1)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <MenuItem />
      <MenuItem1 />
      <MenuItem2 />
      <MenuItem3 />
      <MenuItem4 />
    </div>
  );
}

function ProfileView() {
  return (
    <div className="bg-[#050505] h-[853px] relative shrink-0 w-[394px]" data-name="ProfileView">
      <Frame1 />
      <Container4 />
    </div>
  );
}

function Container() {
  return (
    <div className="absolute bg-[#050505] h-[853px] left-0 top-0 w-[394px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip px-[0.615px] relative rounded-[inherit] size-full">
        <ProfileView />
      </div>
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-l-[0.615px] border-r-[0.615px] border-solid inset-0 pointer-events-none shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

function App() {
  return (
    <div className="absolute bg-[#111] h-[852.649px] left-0 top-0 w-[393.719px]" data-name="App">
      <Container />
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

function Container5() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute content-stretch flex flex-col items-start left-[calc(50%-0.21px)] opacity-40 pl-[7px] pr-[7.997px] pt-[7.997px] size-[42px] top-[calc(50%-0.3px)]" data-name="Container">
      <Icon1 />
    </div>
  );
}

function Button() {
  return (
    <div className="h-[42px] relative shrink-0 w-[64px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container5 />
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

function Container6() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.35px)] opacity-40 size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon2 />
    </div>
  );
}

function Button1() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container6 />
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

function Container7() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%-0.08px)] opacity-40 size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon3 />
    </div>
  );
}

function Button2() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container7 />
      </div>
    </div>
  );
}

function Icon4() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.01px)] size-[28px] top-[calc(50%+0.01px)]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 28 28">
        <g id="Icon">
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

function Text5() {
  return <div className="absolute bg-white left-[17px] rounded-[20642200px] shadow-[0px_0px_8px_0px_rgba(255,255,255,0.8)] size-[3.999px] top-[42px]" data-name="Text" />;
}

function Container8() {
  return (
    <div className="-translate-x-1/2 -translate-y-1/2 absolute left-[calc(50%+0.49px)] size-[37.988px] top-[calc(50%-0.31px)]" data-name="Container">
      <Icon4 />
      <Text5 />
    </div>
  );
}

function Button3() {
  return (
    <div className="h-[37.988px] relative shrink-0 w-[63.999px]" data-name="Button">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Container8 />
      </div>
    </div>
  );
}

function BottomNav() {
  return (
    <div className="absolute content-stretch flex h-[80px] items-center justify-between left-0 pt-[0.615px] px-[29px] top-[772.66px] w-[394px]" data-name="BottomNav">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-solid border-t-[0.615px] inset-0 pointer-events-none" />
      <Button />
      <Button1 />
      <Button2 />
      <Button3 />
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

function Button4() {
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

function Container10() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
        <Icon7 />
      </div>
    </div>
  );
}

function Container9() {
  return (
    <div className="absolute content-stretch flex gap-[15.995px] h-[24px] items-center left-[302px] top-[20px] w-[68px]" data-name="Container">
      <Icon6 />
      <Container10 />
    </div>
  );
}

function Header() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.05)] border-b border-solid h-[64px] left-1/2 top-[44px] w-[394px]" data-name="Header">
      <Button4 />
      <Heading />
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-[calc(50%-34px)] text-[28px] text-white top-[17.69px] tracking-[-1px]">ARTÉ</p>
      <Container9 />
    </div>
  );
}

export default function Login() {
  return (
    <div className="bg-white relative size-full" data-name="Login(4)">
      <App />
      <BottomNav />
      <Header />
    </div>
  );
}