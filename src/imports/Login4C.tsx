import svgPaths from "./svg-u9u4g98itx";

function Heading() {
  return (
    <div className="h-[36px] relative shrink-0 w-[330px]" data-name="Heading 1">
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[36px] left-0 text-[30px] text-white top-[-0.46px] tracking-[1.5px]">MEMBERSHIP</p>
    </div>
  );
}

function Paragraph() {
  return (
    <div className="h-[20px] relative shrink-0 w-[330px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-0 text-[14px] text-[rgba(255,255,255,0.4)] top-[-0.15px]" style={{ fontVariationSettings: "'wght' 400" }}>
        예술적 영감을 위한 여정을 시작하세요.
      </p>
    </div>
  );
}

function SignupView() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[2px] h-[64px] items-start left-[32.38px] top-[138px] w-[330px]" data-name="SignupView">
      <Heading />
      <Paragraph />
    </div>
  );
}

function Label() {
  return (
    <div className="absolute content-stretch flex h-[11.689px] items-start left-0 top-[8px] w-[33.326px]" data-name="Label">
      <p className="font-['Inter:Regular',sans-serif] font-normal leading-[15px] not-italic relative shrink-0 text-[10px] text-[rgba(255,255,255,0.6)] tracking-[1.1172px] uppercase">Name</p>
    </div>
  );
}

function Icon() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="Icon" opacity="0.8">
          <path d={svgPaths.p2b7c9e90} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.4" />
          <path d={svgPaths.p27a1be80} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.4" />
        </g>
      </svg>
    </div>
  );
}

function TextInput() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[301.797px]" data-name="Text Input">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
        <p className="font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] leading-[normal] relative shrink-0 text-[14px] text-[rgba(255,255,255,0.2)]" style={{ fontVariationSettings: "'wght' 400" }}>
          이름을 입력하세요
        </p>
      </div>
    </div>
  );
}

function Container3() {
  return (
    <div className="absolute content-stretch flex gap-[11.996px] h-[36.604px] items-center left-0 pb-[0.615px] top-[24px] w-[328.49px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <Icon />
      <TextInput />
    </div>
  );
}

function Container2() {
  return (
    <div className="h-[60.605px] relative shrink-0 w-full" data-name="Container">
      <Label />
      <Container3 />
    </div>
  );
}

function Label1() {
  return (
    <div className="absolute content-stretch flex h-[11.689px] items-start left-0 top-[8px] w-[35.373px]" data-name="Label">
      <p className="font-['Inter:Regular',sans-serif] font-normal leading-[15px] not-italic relative shrink-0 text-[10px] text-[rgba(255,255,255,0.6)] tracking-[1.1172px] uppercase">Email</p>
    </div>
  );
}

function Icon1() {
  return (
    <div className="h-[22px] relative shrink-0 w-[20px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 22">
        <g id="Icon" opacity="0.3">
          <path d={svgPaths.p14480100} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPaths.p20472800} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

function EmailInput() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[301.797px]" data-name="Email Input">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
        <p className="font-['Tinos:Regular',sans-serif] leading-[normal] not-italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.2)]">email@example.com</p>
      </div>
    </div>
  );
}

function Container5() {
  return (
    <div className="absolute content-stretch flex gap-[11.996px] h-[36.604px] items-center left-0 pb-[0.615px] top-[24px] w-[328.49px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <Icon1 />
      <EmailInput />
    </div>
  );
}

function Container4() {
  return (
    <div className="h-[60.605px] relative shrink-0 w-full" data-name="Container">
      <Label1 />
      <Container5 />
    </div>
  );
}

function Label2() {
  return (
    <div className="absolute content-stretch flex h-[11.689px] items-start left-0 top-[8px] w-[65.123px]" data-name="Label">
      <p className="font-['Inter:Regular',sans-serif] font-normal leading-[15px] not-italic relative shrink-0 text-[10px] text-[rgba(255,255,255,0.6)] tracking-[1.1172px] uppercase">Password</p>
    </div>
  );
}

function Icon2() {
  return (
    <div className="h-[22px] relative shrink-0 w-[20px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 22">
        <g id="Icon" opacity="0.3">
          <path d={svgPaths.p1c977140} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPaths.p525b000} id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

function PasswordInput() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[301.797px]" data-name="Password Input">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
        <p className="font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] leading-[normal] relative shrink-0 text-[14px] text-[rgba(255,255,255,0.2)]" style={{ fontVariationSettings: "'wght' 400" }}>
          비밀번호 설정
        </p>
      </div>
    </div>
  );
}

function Container7() {
  return (
    <div className="absolute content-stretch flex gap-[11.996px] h-[36.604px] items-center left-0 pb-[0.615px] top-[24px] w-[328.49px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <Icon2 />
      <PasswordInput />
    </div>
  );
}

function Container6() {
  return (
    <div className="h-[60.605px] relative shrink-0 w-full" data-name="Container">
      <Label2 />
      <Container7 />
    </div>
  );
}

function SignupView1() {
  return (
    <div className="absolute content-stretch flex flex-col gap-[23.992px] h-[230px] items-start left-[32px] top-[216px] w-[330px]" data-name="SignupView">
      <Container2 />
      <Container4 />
      <Container6 />
    </div>
  );
}

function Text() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[89px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="-translate-x-1/2 absolute font-['Cinzel:Bold',sans-serif] font-bold leading-[20px] left-[45px] text-[14px] text-black text-center top-[0.62px] tracking-[1.4px]">JOIN ARTÉ</p>
      </div>
    </div>
  );
}

function Icon3() {
  return (
    <div className="relative shrink-0 size-[15.995px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 15.9949 15.9949">
        <g id="Icon">
          <path d="M3.33226 7.99743H12.6626" id="Vector" stroke="var(--stroke-0, black)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
          <path d={svgPaths.p4e54d68} id="Vector_2" stroke="var(--stroke-0, black)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
        </g>
      </svg>
    </div>
  );
}

function SignupView2() {
  return (
    <div className="absolute bg-white content-stretch flex gap-[7.997px] h-[47.994px] items-center justify-center left-[32px] pr-[0.01px] rounded-[6px] top-[487.78px] w-[328.49px]" data-name="SignupView">
      <Text />
      <Icon3 />
    </div>
  );
}

function Text1() {
  return (
    <div className="absolute h-[15px] left-[206.62px] top-0 w-[35px]" data-name="Text">
      <p className="-translate-x-1/2 absolute decoration-solid font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[15px] left-[17.38px] not-italic text-[12px] text-[rgba(255,255,255,0.8)] text-center top-0 tracking-[0.1172px] underline">로그인</p>
    </div>
  );
}

function SignupView3() {
  return (
    <div className="-translate-x-1/2 absolute h-[15px] left-1/2 top-[578px] w-[330px]" data-name="SignupView">
      <p className="-translate-x-1/2 absolute font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[15px] left-[139.12px] not-italic text-[12px] text-[rgba(255,255,255,0.3)] text-center top-0 tracking-[0.1172px]">이미 계정이 있으신가요?</p>
      <Text1 />
    </div>
  );
}

function Icon4() {
  return <div className="h-[23.992px] shrink-0 w-full" data-name="Icon" />;
}

function SignupView4() {
  return (
    <div className="absolute content-stretch flex flex-col items-start left-[23.99px] size-[23.992px] top-[32px]" data-name="SignupView">
      <Icon4 />
    </div>
  );
}

function Container1() {
  return (
    <div className="bg-[#050505] h-[853px] relative shrink-0 w-[394px]" data-name="Container">
      <SignupView />
      <SignupView1 />
      <SignupView2 />
      <SignupView3 />
      <SignupView4 />
    </div>
  );
}

function Container() {
  return (
    <div className="absolute bg-[#050505] h-[853px] left-0 top-0 w-[394px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip relative rounded-[inherit] size-full">
        <Container1 />
      </div>
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.05)] border-l-[0.615px] border-r-[0.615px] border-solid inset-0 pointer-events-none shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]" />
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

function Button() {
  return (
    <div className="absolute content-stretch flex flex-col items-start left-[23.99px] size-[23.992px] top-[19.7px]" data-name="Button">
      <Icon5 />
    </div>
  );
}

function Heading1() {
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

function Container9() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex flex-col items-start relative size-full">
        <Icon7 />
      </div>
    </div>
  );
}

function Container8() {
  return (
    <div className="absolute content-stretch flex gap-[15.995px] h-[24px] items-center left-[302px] top-[20px] w-[68px]" data-name="Container">
      <Icon6 />
      <Container9 />
    </div>
  );
}

function Header() {
  return (
    <div className="-translate-x-1/2 absolute border-[rgba(255,255,255,0.05)] border-b border-solid h-[64px] left-1/2 top-[44px] w-[394px]" data-name="Header">
      <Button />
      <Heading1 />
      <p className="absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[28px] left-[calc(50%-34px)] text-[28px] text-white top-[17.69px] tracking-[-1px]">ARTÉ</p>
      <Container8 />
    </div>
  );
}

export default function Login4C() {
  return (
    <div className="bg-[#111] relative size-full" data-name="Login(4)C">
      <Container />
      <Header />
    </div>
  );
}