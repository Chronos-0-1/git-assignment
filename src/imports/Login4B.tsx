import svgPaths from "./svg-t31afjuee2";

function Heading() {
  return (
    <div className="h-[35.998px] relative shrink-0 w-full" data-name="Heading 1">
      <p className="-translate-x-1/2 absolute font-['Cinzel:Regular',sans-serif] font-normal leading-[36px] left-[calc(50%-0.5px)] text-[42px] text-center text-white top-[-0.46px] tracking-[4px]">ARTÉ</p>
    </div>
  );
}

function Paragraph1() {
  return (
    <div className="-translate-x-1/2 absolute h-[20px] left-[calc(50%+0.39px)] top-[-0.15px] w-[330px]" data-name="Paragraph">
      <p className="absolute font-['Tinos:Italic','Noto_Sans_KR:Regular',sans-serif] italic leading-[20px] left-[calc(50%-70px)] text-[14px] text-[rgba(255,255,255,0.4)] top-[-0.15px]" style={{ fontVariationSettings: "'wght' 400" }}>
        예술적 영감을 위한 여정
      </p>
    </div>
  );
}

function Paragraph() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-full" data-name="Paragraph">
      <Paragraph1 />
    </div>
  );
}

function LoginView() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex flex-col gap-[11.996px] h-[68px] items-start left-1/2 top-[80px] w-[350px]" data-name="LoginView">
      <Heading />
      <Paragraph />
    </div>
  );
}

function Label() {
  return (
    <div className="absolute content-stretch flex h-[11.689px] items-start left-0 top-[8px] w-[35.373px]" data-name="Label">
      <p className="font-['Inter:Regular',sans-serif] font-normal leading-[15px] not-italic relative shrink-0 text-[12px] text-[rgba(255,255,255,0.7)] tracking-[1px] uppercase">Email</p>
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

function EmailInput() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[317.754px]" data-name="Email Input">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
        <p className="font-['Tinos:Regular',sans-serif] leading-[normal] not-italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.2)]">email@example.com</p>
      </div>
    </div>
  );
}

function Container3() {
  return (
    <div className="absolute content-stretch flex gap-[11.996px] h-[36.604px] items-center left-0 pb-[0.615px] top-[24px] w-[344.505px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <Icon />
      <EmailInput />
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
    <div className="absolute content-stretch flex h-[11.689px] items-start left-0 top-[8px] w-[65.123px]" data-name="Label">
      <p className="font-['Inter:Regular',sans-serif] font-normal leading-[15px] not-italic relative shrink-0 text-[12px] text-[rgba(255,255,255,0.7)] tracking-[1px] uppercase">Password</p>
    </div>
  );
}

function Icon1() {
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
    <div className="h-[19.994px] relative shrink-0 w-[317.754px]" data-name="Password Input">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center overflow-clip relative rounded-[inherit] size-full">
        <p className="font-['Tinos:Regular',sans-serif] leading-[normal] not-italic relative shrink-0 text-[14px] text-[rgba(255,255,255,0.2)]">••••••••</p>
      </div>
    </div>
  );
}

function Container5() {
  return (
    <div className="absolute content-stretch flex gap-[11.996px] h-[36.604px] items-center left-0 pb-[0.615px] top-[24px] w-[344.505px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[rgba(255,255,255,0.2)] border-b-[0.615px] border-solid inset-0 pointer-events-none" />
      <Icon1 />
      <PasswordInput />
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

function LoginView1() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex flex-col gap-[23.992px] h-[145px] items-start left-1/2 top-[196px] w-[350px]" data-name="LoginView">
      <Container2 />
      <Container4 />
    </div>
  );
}

function Text() {
  return (
    <div className="h-[19.994px] relative shrink-0 w-[56.847px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="-translate-x-1/2 absolute font-['Cinzel:Bold',sans-serif] font-bold leading-[20px] left-[28px] text-[14px] text-black text-center top-[0.62px] tracking-[1.4px]">LOGIN</p>
      </div>
    </div>
  );
}

function Icon2() {
  return (
    <div className="relative shrink-0 size-[15.995px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 15.9949 15.9949">
        <g id="Icon">
          <path d="M3.33226 7.99743H12.6626" id="Vector" stroke="var(--stroke-0, black)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
          <path d={svgPaths.p303e6028} id="Vector_2" stroke="var(--stroke-0, black)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
        </g>
      </svg>
    </div>
  );
}

function LoginView2() {
  return (
    <div className="-translate-x-1/2 absolute bg-white content-stretch flex gap-[7.997px] h-[48px] items-center justify-center left-1/2 rounded-[6px] top-[389px] w-[350px]" data-name="LoginView">
      <Text />
      <Icon2 />
    </div>
  );
}

function AppleLogo() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="AppleLogo">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
        <g id="AppleLogo">
          <path d={svgPaths.p26a8d600} fill="var(--fill-0, black)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Text1() {
  return (
    <div className="h-[15.995px] relative shrink-0 w-[36.565px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="-translate-x-1/2 absolute font-['Inter:Bold',sans-serif] font-bold leading-[16px] left-[18px] not-italic text-[14px] text-black text-center top-[0.62px] tracking-[0.3px]">Apple</p>
      </div>
    </div>
  );
}

function Button() {
  return (
    <div className="bg-white h-[43.995px] relative rounded-[6px] shrink-0 w-full" data-name="Button">
      <div className="flex flex-row items-center justify-center size-full">
        <div className="content-stretch flex gap-[11.996px] items-center justify-center relative size-full">
          <AppleLogo />
          <Text1 />
        </div>
      </div>
    </div>
  );
}

function KakaoLogo() {
  return (
    <div className="relative shrink-0 size-[24px]" data-name="KakaoLogo">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 24 24">
        <g id="KakaoLogo">
          <path d={svgPaths.p2bcfa100} fill="var(--fill-0, #3C1E1E)" id="Vector" />
        </g>
      </svg>
    </div>
  );
}

function Text2() {
  return (
    <div className="h-[15.995px] relative shrink-0 w-[38.315px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="-translate-x-1/2 absolute font-['Inter:Bold',sans-serif] font-bold leading-[16px] left-[19px] not-italic text-[#3c1e1e] text-[14px] text-center top-[0.62px] tracking-[0.3px]">Kakao</p>
      </div>
    </div>
  );
}

function Button1() {
  return (
    <div className="bg-[#fee500] h-[43.995px] relative rounded-[6px] shrink-0 w-full" data-name="Button">
      <div className="flex flex-row items-center justify-center size-full">
        <div className="content-stretch flex gap-[11.996px] items-center justify-center relative size-full">
          <KakaoLogo />
          <Text2 />
        </div>
      </div>
    </div>
  );
}

function NaverLogo() {
  return (
    <div className="relative shrink-0 size-[18px]" data-name="NaverLogo">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 18 18">
        <g clipPath="url(#clip0_1_1419)" id="NaverLogo">
          <path d={svgPaths.p13896d80} fill="var(--fill-0, white)" id="Vector" />
        </g>
        <defs>
          <clipPath id="clip0_1_1419">
            <rect fill="white" height="18" width="18" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function Text3() {
  return (
    <div className="h-[15.995px] relative shrink-0 w-[36.777px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="-translate-x-1/2 absolute font-['Inter:Bold',sans-serif] font-bold leading-[16px] left-[18px] not-italic text-[14px] text-center text-white top-[0.62px] tracking-[0.3px]">Naver</p>
      </div>
    </div>
  );
}

function Button2() {
  return (
    <div className="bg-[#03c75a] h-[43.995px] relative rounded-[6px] shrink-0 w-full" data-name="Button">
      <div className="flex flex-row items-center justify-center size-full">
        <div className="content-stretch flex gap-[11.996px] items-center justify-center relative size-full">
          <NaverLogo />
          <Text3 />
        </div>
      </div>
    </div>
  );
}

function GoogleLogo() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="GoogleLogo">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g clipPath="url(#clip0_1_1416)" id="GoogleLogo">
          <path d={svgPaths.p4b75480} fill="var(--fill-0, white)" id="Vector" />
        </g>
        <defs>
          <clipPath id="clip0_1_1416">
            <rect fill="white" height="20" width="20" />
          </clipPath>
        </defs>
      </svg>
    </div>
  );
}

function Text4() {
  return (
    <div className="h-[15.995px] relative shrink-0 w-[44.284px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="-translate-x-1/2 absolute font-['Inter:Bold',sans-serif] font-bold leading-[16px] left-[22.5px] not-italic text-[14px] text-center text-white top-[0.62px] tracking-[0.3px]">Google</p>
      </div>
    </div>
  );
}

function Button3() {
  return (
    <div className="h-[43.995px] relative rounded-[6px] shrink-0 w-full" data-name="Button">
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.2)] border-solid inset-0 pointer-events-none rounded-[6px]" />
      <div className="flex flex-row items-center justify-center size-full">
        <div className="content-stretch flex gap-[11.996px] items-center justify-center pl-[0.615px] pr-[0.625px] py-[0.615px] relative size-full">
          <GoogleLogo />
          <Text4 />
        </div>
      </div>
    </div>
  );
}

function LoginView3() {
  return (
    <div className="-translate-x-1/2 absolute content-stretch flex flex-col gap-[11.996px] h-[212px] items-start left-1/2 top-[533px] w-[350px]" data-name="LoginView">
      <Button />
      <Button1 />
      <Button2 />
      <Button3 />
    </div>
  );
}

function Text5() {
  return (
    <div className="absolute content-stretch flex h-[14.149px] items-start left-[213.83px] top-[0.62px] w-[41.515px]" data-name="Text">
      <p className="decoration-solid font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[16px] not-italic relative shrink-0 text-[12px] text-center text-white underline">회원가입</p>
    </div>
  );
}

function LoginView4() {
  return (
    <div className="-translate-x-1/2 absolute h-[16px] left-1/2 top-[777px] w-[350px]" data-name="LoginView">
      <p className="-translate-x-1/2 absolute font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[16px] left-[147.15px] not-italic text-[12px] text-[rgba(255,255,255,0.4)] text-center top-[0.62px]">아직 회원이 아니신가요?</p>
      <Text5 />
    </div>
  );
}

function Text6() {
  return (
    <div className="absolute h-[16px] left-[206px] top-px w-[45px]" data-name="Text">
      <p className="-translate-x-1/2 absolute decoration-solid font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[16px] left-[22px] not-italic text-[12px] text-center text-white top-0 underline">재설정</p>
    </div>
  );
}

function LoginView5() {
  return (
    <div className="-translate-x-1/2 absolute h-[16px] left-1/2 top-[357px] w-[350px]" data-name="LoginView">
      <p className="-translate-x-1/2 absolute font-['Inter:Regular','Noto_Sans_KR:Regular',sans-serif] font-normal leading-[16px] left-[145.15px] not-italic text-[12px] text-[rgba(255,255,255,0.4)] text-center top-[0.62px]">비밀번호를 잊으셨나요?</p>
      <Text6 />
    </div>
  );
}

function Icon3() {
  return (
    <div className="relative shrink-0 size-[15.995px]" data-name="Icon">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 15.9949 15.9949">
        <g id="Icon">
          <path d={svgPaths.p14dcae00} id="Vector" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
          <path d="M12.6626 7.99743H3.33226" id="Vector_2" stroke="var(--stroke-0, white)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3329" />
        </g>
      </svg>
    </div>
  );
}

function Container6() {
  return (
    <div className="flex-[1_0_0] h-[39.997px] min-h-px min-w-px relative rounded-[20642200px]" data-name="Container">
      <div aria-hidden="true" className="absolute border-[0.615px] border-[rgba(255,255,255,0.2)] border-solid inset-0 pointer-events-none rounded-[20642200px]" />
      <div className="flex flex-row items-center justify-center size-full">
        <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center justify-center pl-[0.615px] pr-[0.625px] py-[0.615px] relative size-full">
          <Icon3 />
        </div>
      </div>
    </div>
  );
}

function Button4() {
  return (
    <div className="absolute content-stretch flex items-center left-[24.38px] size-[39.997px] top-[78px]" data-name="Button">
      <Container6 />
    </div>
  );
}

function Text7() {
  return (
    <div className="absolute bg-[#050505] h-[15.995px] left-[12.88px] top-0 w-[106.754px]" data-name="Text">
      <p className="absolute font-['Tinos:Regular','Noto_Sans_KR:Regular',sans-serif] leading-[20px] left-[calc(50%-66.25px)] text-[14px] text-[rgba(255,255,255,0.6)] top-[-2.16px]" style={{ fontVariationSettings: "'wght' 400" }}>
        SNS 계정으로 시작하기
      </p>
    </div>
  );
}

function Container7() {
  return (
    <div className="absolute h-[16px] left-[106px] top-0 w-[134px]" data-name="Container">
      <Text7 />
    </div>
  );
}

function Container8() {
  return <div className="absolute h-[15.995px] left-0 top-0 w-[344.505px]" data-name="Container" />;
}

function LoginView6() {
  return (
    <div className="-translate-x-1/2 absolute h-[16px] left-1/2 top-[485px] w-[350px]" data-name="LoginView">
      <Container7 />
      <Container8 />
    </div>
  );
}

function Container1() {
  return (
    <div className="bg-[#050505] h-[853px] relative shrink-0 w-[394px]" data-name="Container">
      <LoginView />
      <LoginView1 />
      <LoginView2 />
      <LoginView3 />
      <LoginView4 />
      <LoginView5 />
      <Button4 />
      <LoginView6 />
    </div>
  );
}

function Container() {
  return (
    <div className="-translate-x-1/2 absolute bg-[#050505] h-[853px] left-1/2 top-0 w-[394px]" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip relative rounded-[inherit] size-full">
        <Container1 />
      </div>
      <div aria-hidden="true" className="absolute border-0 border-[rgba(255,255,255,0.05)] border-solid inset-0 pointer-events-none shadow-[0px_25px_50px_-12px_rgba(0,0,0,0.25)]" />
    </div>
  );
}

export default function Login4B() {
  return (
    <div className="bg-[#111] relative size-full" data-name="Login(4)B">
      <Container />
    </div>
  );
}