/* Atlas 시안 — 가상 조직 데이터.
   스크린샷과 같은 규모(본부 14 · 부문 45 · 팀 159 · 사람 1,847 · 열린 업무 3,301)를
   시드 고정 난수로 만든다. 새로고침해도 같은 조직이 나온다. */
(function (global) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(20260926);
  const rand = (a, b) => a + (b - a) * rng();
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // 최대 나머지 방식: 가중치대로 나누되 합이 정확히 total이 되게 한다.
  function apportion(weights, total) {
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    const raw = weights.map(w => (w / sum) * total);
    const out = raw.map(Math.floor);
    let left = total - out.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - Math.floor(r), i])
      .sort((a, b) => b[0] - a[0])
      .forEach(([, i]) => { if (left > 0) { out[i] += 1; left -= 1; } });
    return out;
  }

  /* ---------- 이름 ---------- */
  const SURNAMES = ('김'.repeat(20) + '이'.repeat(14) + '박'.repeat(8) + '최'.repeat(5) + '정'.repeat(5) +
    '강강강조조조윤윤윤장장장임임임한한오오서서신신권권황황안안송송류류전전홍홍고고문문양양손손배백허유남심노하곽성차주우구민나진지엄채원천방공현함변염여추도석선설마길연위표명기반왕금옥육인맹제모탁국어은편용').split('');
  const GIVEN = ('민준 서준 도윤 예준 시우 하준 주원 지호 지후 준우 준서 건우 도현 현우 지훈 우진 선우 서진 민재 현준 유준 정우 승우 ' +
    '시윤 준혁 은우 지환 유찬 윤우 민성 준영 시후 진우 수호 재윤 시현 동현 태윤 민규 재원 한결 민우 재민 은찬 윤호 시원 이준 민찬 ' +
    '시온 성민 준호 승준 성현 이안 재현 하율 지한 우빈 태민 지성 예성 민호 태현 지율 민혁 서우 성준 은호 규민 정민 윤재 하민 준수 ' +
    '도하 우현 은성 주혁 도훈 경민 영훈 동욱 상민 재훈 형준 서연 서윤 서현 민서 하은 하윤 윤서 채원 지윤 수아 다은 예은 지아 소율 ' +
    '예린 예원 소윤 하린 시은 유진 아린 윤아 다인 서아 가은 예서 수민 유나 은채 서영 민지 지현 예나 채윤 서희 수연 혜원 나연 다현 ' +
    '예지 채린 소연 주하 가윤 태희 아윤 보람 혜진 은지 미진 수진 지은 현정 은영 민정 소희 세영 하늘 슬기 다솜 보미 유리 진아 정원 ' +
    '해인 예슬 경아 나래 선영 은비 한별 도연 규리 채아').split(' ');

  const used = new Set();
  function claim(name) { used.add(name); return name; }
  function newName() {
    for (let k = 0; k < 500; k++) {
      const n = pick(SURNAMES) + pick(GIVEN);
      if (!used.has(n)) return claim(n);
    }
    throw new Error('이름이 부족합니다');
  }

  /* ---------- 조직 정의 ---------- */
  const ORG = [
    ['기술본부', 'tech', [
      ['플랫폼부문', ['검색 인프라', '관측성', '메시징', '인증', 'API 게이트웨이']],
      ['인프라부문', ['클라우드 플랫폼', 'SRE', '네트워크', '데이터베이스']],
      ['개발생산성부문', ['빌드·배포', '개발자 경험', '테스트 자동화', '모바일 플랫폼']]]],
    ['제품본부', 'product', [
      ['코어제품부문', ['홈', '검색 경험', '결제 경험', '주문 관리', '리뷰', '판매자 도구']],
      ['성장제품부문', ['온보딩', '멤버십', '추천 경험', '알림', '쿠폰·혜택', '선물하기']]]],
    ['데이터본부', 'data', [
      ['데이터플랫폼부문', ['데이터 수집', '데이터 웨어하우스', '스트리밍', '데이터 품질']],
      ['분석부문', ['제품 분석', '사업 분석', '실험 플랫폼']],
      ['AI부문', ['추천 모델', '검색 랭킹', '언어 모델', 'ML 플랫폼']]]],
    ['디자인본부', 'design', [
      ['프로덕트디자인부문', ['커머스 디자인', '앱 디자인', '디자인 시스템', '모션 디자인']],
      ['브랜드디자인부문', ['브랜드', 'UX 리서치', '콘텐츠 디자인']]]],
    ['영업본부', 'sales', [
      ['엔터프라이즈부문', ['금융 영업', '제조 영업', '공공 영업', '유통 영업', 'IT 영업']],
      ['중견기업부문', ['수도권 영업', '지역 영업', '인사이드 세일즈', '온라인 영업']],
      ['파트너부문', ['리셀러', '제휴', '마켓플레이스']],
      ['영업운영부문', ['영업 기획', '계약 관리', '영업 지원']],
      ['솔루션부문', ['솔루션 컨설팅', '기술 영업', '도입 지원']]]],
    ['마케팅본부', 'marketing', [
      ['퍼포먼스부문', ['검색 광고', '소셜 광고', '제휴 마케팅', '앱 마케팅']],
      ['브랜드마케팅부문', ['브랜드 캠페인', '콘텐츠 마케팅', 'PR']],
      ['CRM부문', ['고객 여정', '리텐션', '이벤트', '멤버십 마케팅']]]],
    ['고객경험본부', 'cx', [
      ['상담1부문', ['주문 상담', '결제 상담', '배송 상담', '반품 상담', '회원 상담']],
      ['상담2부문', ['기업 고객 상담', '기술 지원', 'VIP 상담', '해외 상담']],
      ['품질부문', ['상담 품질', '지식 관리', '상담 교육']],
      ['VOC부문', ['VOC 분석', '개선 과제']],
      ['채널부문', ['챗봇', '콜센터 운영', '셀프서비스']]]],
    ['운영본부', 'ops', [
      ['물류부문', ['입고', '출고', '재고 관리']],
      ['풀필먼트부문', ['수도권 센터', '영남 센터', '호남 센터', '충청 센터', '콜드체인']],
      ['배송부문', ['라스트마일', '배송 파트너', '반품 물류', '새벽 배송']],
      ['구매부문', ['원자재 구매', '상품 소싱', '협력사 관리']],
      ['운영기획부문', ['운영 전략', '수요 예측', '운영 분석']]]],
    ['경영지원본부', 'admin', [
      ['총무부문', ['총무', '시설', '자산 관리']],
      ['법무부문', ['계약 검토', '분쟁 대응', '컴플라이언스']],
      ['IT지원부문', ['사내 IT', '업무 시스템', '헬프데스크', '정보 자산']],
      ['대외협력부문', ['대관', '사회공헌']]]],
    ['인사본부', 'hr', [
      ['채용부문', ['기술 채용', '비기술 채용', '채용 브랜딩']],
      ['인사운영부문', ['인사 운영', '보상', '평가', '복리후생']],
      ['조직문화부문', ['조직 문화', '리더십 교육', '사내 커뮤니케이션']]]],
    ['재무본부', 'finance', [
      ['회계부문', ['결산', '세무', '원가', '정산']],
      ['재무기획부문', ['예산', '자금', '투자 분석']],
      ['IR부문', ['IR', '공시']]]],
    ['보안본부', 'security', [
      ['정보보호부문', ['보안 운영', '보안 관제', '취약점 진단']],
      ['개인정보부문', ['개인정보 보호', '보안 인증']]]],
    ['전략본부', 'strategy', [
      ['사업전략부문', ['사업 전략', '경영 기획', '성과 관리']],
      ['신사업부문', ['신사업 발굴', 'M&A', '사업 개발', '벤처 투자']]]],
    ['해외사업본부', 'global', [
      ['일본사업부문', ['일본 영업', '일본 운영', '일본 마케팅']],
      ['동남아사업부문', ['베트남', '인도네시아', '태국']],
      ['북미사업부문', ['북미 영업', '북미 파트너십', '북미 운영']]]],
  ];

  const KIND = {
    tech:      { size: [7, 15],  rate: 1.8, block: 0.09 },
    product:   { size: [7, 14],  rate: 2.0, block: 0.08 },
    data:      { size: [5, 12],  rate: 1.9, block: 0.10 },
    design:    { size: [5, 10],  rate: 1.7, block: 0.06 },
    sales:     { size: [8, 17],  rate: 1.6, block: 0.07 },
    marketing: { size: [6, 12],  rate: 1.8, block: 0.07 },
    cx:        { size: [12, 26], rate: 1.5, block: 0.08 },
    ops:       { size: [12, 26], rate: 1.6, block: 0.10 },
    admin:     { size: [4, 9],   rate: 1.4, block: 0.09 },
    hr:        { size: [4, 10],  rate: 1.5, block: 0.06 },
    finance:   { size: [4, 9],   rate: 1.6, block: 0.07 },
    security:  { size: [5, 10],  rate: 1.9, block: 0.11 },
    strategy:  { size: [3, 7],   rate: 2.2, block: 0.08 },
    global:    { size: [5, 13],  rate: 1.7, block: 0.10 },
  };

  // 막힌 일이 몰린 팀 (렌즈를 켰을 때 뭉쳐 보이도록)
  const HOTSPOT = {
    '배송 파트너': 0.34, '결제 경험': 0.28, '데이터 웨어하우스': 0.30, '계약 검토': 0.32,
    '영남 센터': 0.26, '기술 지원': 0.25, '북미 영업': 0.30, '보안 관제': 0.24,
  };

  // 스크린샷에 보이는 팀은 그대로 옮긴다.
  const FIXED = {
    '검색 인프라': { lead: '이연우', size: 14, tasks: 25, blocked: 4,
      members: ['류승현', '문지훈', '남지유', '박승민'],
      first: { '류승현': '검색 지연 개선', '문지훈': '검색 클러스터 증설', '남지유': '검색 지연 개선', '박승민': '검색 지연 개선' } },
    '관측성': { lead: '임지혜', size: 11, tasks: 20, blocked: 2, members: ['고태호', '강주원', '권은서', '서예은', '김수빈'] },
    '메시징': { lead: '홍채은', size: 6, tasks: 11, blocked: 1, members: ['백상우', '손준혁', '한도윤', '송채원', '최나은'] },
    '인증': { lead: '유지우', size: 24, tasks: 42, blocked: 6, members: ['강민재', '박수정', '남정우', '문지민', '류나연', '권현준'] },
    'API 게이트웨이': { lead: '안지우', size: 9, tasks: 18, blocked: 2, members: ['서태윤', '강윤서', '김지호', '고아린'] },
  };
  const FIXED_HEADS = { '기술본부': '권미진', '플랫폼부문': '고지훈' };

  /* ---------- 업무 제목 ---------- */
  const TEAM_TASKS = {
    '검색 인프라': ['검색 지연 개선', '검색 클러스터 증설', '색인 파이프라인 재작성', '동의어 사전 정비', '쿼리 캐시 도입', '샤드 재분배', '검색 장애 회고', '검색 로그 보존 정책'],
    '관측성': ['알림 소음 줄이기', '분산 추적 도입', '대시보드 정리', '로그 비용 절감', 'SLO 정의', '온콜 런북 정비', '메트릭 보존 기간 조정'],
    '메시징': ['푸시 발송 안정화', '재시도 정책 개선', '메시지 큐 교체', '이메일 템플릿 이전', '발송 지연 모니터링'],
    '인증': ['SSO 연동', '비밀번호 없는 로그인', '토큰 만료 정책', '2단계 인증 개선', '세션 저장소 이전', '로그인 오류 분석', '권한 모델 정리', '인증 감사 로그'],
    'API 게이트웨이': ['요율 제한 개선', 'v2 라우팅 전환', '인증서 갱신 자동화', 'API 문서 자동화', '트래픽 미러링', '타임아웃 기본값 조정'],
  };
  const KIND_TASKS = {
    tech: ['장애 회고 정리', '배포 파이프라인 개선', '클라우드 비용 최적화', '모니터링 보강', '기술 부채 정리', '보안 패치 적용', '용량 계획', '런북 작성', '테스트 커버리지 확대', '구버전 마이그레이션'],
    product: ['화면 개편', 'A/B 실험 설계', '요구사항 정리', '출시 준비', '사용자 인터뷰', '전환율 개선', '오류 문구 정리', '지표 정의', '접근성 개선', '기능 플래그 정리'],
    data: ['파이프라인 지연 해결', '지표 정합성 점검', '스키마 변경 대응', '대시보드 재작성', '모델 재학습', '데이터 카탈로그 정리', '쿼리 비용 절감', '실험 결과 분석'],
    design: ['컴포넌트 정리', '시안 리뷰', '사용성 테스트', '아이콘 세트 갱신', '브랜드 가이드 개정', '프로토타입 제작', '접근성 점검', '디자인 토큰 정리'],
    sales: ['분기 파이프라인 정리', '대형 고객 갱신 협상', '제안서 작성', '견적 검토', '고객 미팅 준비', '계약 조건 협의', '영업 목표 점검', 'CRM 정리'],
    marketing: ['캠페인 기획', '광고 소재 제작', '예산 재배분', '성과 보고서', '랜딩 페이지 개선', '뉴스레터 발송', '채널 효율 분석', '보도자료 작성'],
    cx: ['상담 적체 해소', '응대 매뉴얼 개정', '반복 문의 분석', '상담 품질 평가', '챗봇 시나리오 추가', '교육 자료 갱신', '불만 건 후속 조치', '상담 인력 배치'],
    ops: ['입고 지연 대응', '재고 실사', '센터 인력 배치', '배송 경로 최적화', '파손율 개선', '협력사 정산', '수요 예측 보정', '안전 점검'],
    admin: ['계약서 검토', '사무실 이전 준비', '자산 실사', '규정 개정', '분쟁 대응 자료', '시스템 권한 정리', '구매 요청 처리', '감사 대응'],
    hr: ['채용 공고 게시', '면접 일정 조율', '평가 제도 개편', '보상 기준 검토', '온보딩 개선', '조직 진단 설문', '교육 과정 운영', '인사 규정 정비'],
    finance: ['월 결산', '세무 신고 준비', '예산 재편성', '자금 계획', '감사 대응', '원가 분석', '정산 오류 확인', '투자 심의 자료'],
    security: ['취약점 조치', '관제 규칙 조정', '접근 권한 점검', '인증 심사 준비', '개인정보 영향 평가', '보안 교육', '침해 사고 훈련', '로그 보관 점검'],
    strategy: ['중기 계획 수립', '경쟁사 분석', '성과 지표 점검', '투자 검토', '신사업 타당성 조사', '이사회 자료 준비', '시장 규모 추정'],
    global: ['현지 파트너 협의', '현지화 검수', '해외 법인 정산', '현지 채용', '시장 조사', '현지 규제 대응', '수출 서류 정리'],
  };
  const GENERIC = ['분기 목표 정리', '운영 지표 점검', '업무 매뉴얼 개정', '협업 요청 처리', '주간 보고 정리'];

  /* ---------- 생성 ---------- */
  const TOTAL_PEOPLE = 1847;
  const TOTAL_TASKS = 3301;
  const TECH_TASKS = 276;
  const TECH_BLOCKED = 27;

  let pid = 0;
  const people = [];
  function person(name, role, title, unit) {
    const p = { id: 'p' + (pid++), kind: 'person', name, role, title, unit, tasks: [], open: 0, blocked: 0 };
    people.push(p);
    return p;
  }

  const root = { id: 'root', kind: 'root', name: '가상 대기업', children: [], parent: null };
  root.head = person(claim('김민준'), 'ceo', '대표이사', root);

  // 고정 이름을 먼저 예약해 둔다.
  Object.values(FIXED_HEADS).forEach(claim);
  Object.values(FIXED).forEach(f => { claim(f.lead); f.members.forEach(claim); });

  const teams = [];
  ORG.forEach(([hqName, kind, divs], hi) => {
    const hq = { id: 'hq' + hi, kind: 'hq', name: hqName, type: kind, children: [], parent: root };
    hq.head = person(FIXED_HEADS[hqName] || newName(), 'hqHead', '본부장', hq);
    root.children.push(hq);
    divs.forEach(([divName, teamNames], di) => {
      const div = { id: `d${hi}-${di}`, kind: 'div', name: divName, type: kind, children: [], parent: hq };
      div.head = person(FIXED_HEADS[divName] || newName(), 'divHead', '부문장', div);
      hq.children.push(div);
      teamNames.forEach((teamName, ti) => {
        const team = { id: `t${hi}-${di}-${ti}`, kind: 'team', name: teamName, type: kind, members: [], parent: div };
        div.children.push(team);
        teams.push(team);
      });
    });
  });

  // 팀 인원: 고정 팀을 뺀 나머지를 전체 1,847명에 맞춘다.
  const leaders = 1 + root.children.length + root.children.reduce((s, h) => s + h.children.length, 0);
  const memberTotal = TOTAL_PEOPLE - leaders;
  const free = teams.filter(t => !FIXED[t.name]);
  const fixedSize = teams.filter(t => FIXED[t.name]).reduce((s, t) => s + FIXED[t.name].size, 0);
  const sizes = apportion(free.map(t => randInt(...KIND[t.type].size)), memberTotal - fixedSize);
  free.forEach((t, i) => { t.size = Math.max(3, sizes[i]); });
  teams.forEach(t => { if (FIXED[t.name]) t.size = FIXED[t.name].size; });
  // 최소 인원 보정으로 생긴 차이를 가장 큰 팀에서 덜어낸다.
  let diff = teams.reduce((s, t) => s + t.size, 0) - memberTotal;
  while (diff !== 0) {
    const big = free.reduce((a, b) => (b.size > a.size ? b : a));
    big.size -= Math.sign(diff); diff -= Math.sign(diff);
  }

  // 팀 업무 수
  const techFree = free.filter(t => t.type === 'tech');
  const restFree = free.filter(t => t.type !== 'tech');
  const w = t => t.size * KIND[t.type].rate * rand(0.75, 1.25);
  const fixedTasks = Object.values(FIXED).reduce((s, f) => s + f.tasks, 0);
  apportion(techFree.map(w), TECH_TASKS - fixedTasks).forEach((n, i) => { techFree[i].tasks = n; });
  apportion(restFree.map(w), TOTAL_TASKS - TECH_TASKS).forEach((n, i) => { restFree[i].tasks = n; });
  teams.forEach(t => { if (FIXED[t.name]) t.tasks = FIXED[t.name].tasks; });

  // 팀 막힘 수
  const fixedBlocked = Object.values(FIXED).reduce((s, f) => s + f.blocked, 0);
  apportion(techFree.map(t => t.tasks * rand(0.4, 1.6)), TECH_BLOCKED - fixedBlocked)
    .forEach((n, i) => { techFree[i].blockedTarget = n; });
  restFree.forEach(t => {
    const ratio = HOTSPOT[t.name] || KIND[t.type].block * rand(0.3, 1.7);
    t.blockedTarget = rng() < 0.14 && !HOTSPOT[t.name] ? 0 : Math.round(t.tasks * ratio);
  });
  teams.forEach(t => { if (FIXED[t.name]) t.blockedTarget = FIXED[t.name].blocked; });

  function taskPool(team) {
    const own = TEAM_TASKS[team.name] || [];
    const kind = KIND_TASKS[team.type];
    const generic = GENERIC.map(g => `${team.name} ${g}`);
    return own.concat(shuffle(kind.slice()), generic);
  }

  // 팀원 만들기와 업무 나누기
  teams.forEach(team => {
    const fx = FIXED[team.name];
    const names = [];
    names.push(fx ? fx.lead : newName());
    if (fx) fx.members.forEach(n => names.push(n));
    while (names.length < team.size) names.push(newName());
    names.forEach((n, i) => team.members.push(person(n, i === 0 ? 'lead' : 'member', i === 0 ? '팀장' : '팀원', team)));

    const weights = team.members.map((m, i) => (Math.pow(rng(), 1.4) + 0.22) * (i === 0 ? 0.6 : 1));
    let parts = apportion(weights, team.tasks);
    let over = 0;
    parts = parts.map(p => { if (p > 7) { over += p - 7; return 7; } return p; });
    while (over > 0) { const i = parts.indexOf(Math.min(...parts)); parts[i] += 1; over -= 1; }

    const pool = taskPool(team);
    team.members.forEach((m, i) => {
      const firstFixed = fx && fx.first && fx.first[m.name];
      const titles = [];
      if (firstFixed && parts[i] > 0) titles.push(firstFixed);
      const options = shuffle(pool.filter(t => !titles.includes(t)));
      while (titles.length < parts[i]) titles.push(options[titles.length]);
      m.tasks = titles.map(title => ({ title, blocked: false }));
      m.open = m.tasks.length;
    });

    // 막힘을 업무가 많은 사람 쪽으로 배정
    let b = Math.min(team.blockedTarget, team.tasks);
    let guard = 0;
    while (b > 0 && guard++ < 1000) {
      const cands = team.members.filter(m => m.tasks.some(t => !t.blocked));
      if (!cands.length) break;
      const total = cands.reduce((s, m) => s + m.open, 0);
      let r = rng() * total;
      let chosen = cands[0];
      for (const m of cands) { r -= m.open; if (r <= 0) { chosen = m; break; } }
      const openTasks = chosen.tasks.filter(t => !t.blocked);
      openTasks[Math.floor(rng() * openTasks.length)].blocked = true;
      chosen.blocked += 1;
      b -= 1;
    }
    team.members.forEach(m => {
      // 막힌 일을 목록 앞쪽으로
      m.tasks.sort((x, y) => (y.blocked - x.blocked));
      if (fx && fx.first && fx.first[m.name]) {
        const i = m.tasks.findIndex(t => t.title === fx.first[m.name]);
        if (i > 0) m.tasks.unshift(m.tasks.splice(i, 1)[0]);
      }
    });
    delete team.blockedTarget;
  });

  /* ---------- 집계 ---------- */
  function aggregate(node) {
    if (node.kind === 'team') {
      node.people = node.members.length;
      node.memberCount = node.members.length;
      node.teams = 1;
      node.divs = 0;
      node.open = node.members.reduce((s, m) => s + m.open, 0);
      node.blocked = node.members.reduce((s, m) => s + m.blocked, 0);
      node.blockedPeople = node.members.filter(m => m.blocked > 0).length;
      return node;
    }
    node.children.forEach(aggregate);
    const sum = k => node.children.reduce((s, c) => s + c[k], 0);
    node.memberCount = sum('memberCount');
    node.people = sum('people') + 1; // 조직장 포함
    node.teams = sum('teams');
    node.divs = node.kind === 'div' ? 1 : sum('divs');
    node.hqs = node.kind === 'root' ? node.children.length : undefined;
    node.open = sum('open');
    node.blocked = sum('blocked');
    node.blockedPeople = sum('blockedPeople');
    return node;
  }
  aggregate(root);

  const byId = new Map();
  (function index(node) {
    byId.set(node.id, node);
    if (node.head) byId.set(node.head.id, node.head);
    (node.children || []).forEach(index);
    (node.members || []).forEach(m => byId.set(m.id, m));
  })(root);

  /* ---------- 도우미 ---------- */
  // 사람이면 소속 조직, 조직이면 상위 조직
  function parentOf(n) {
    if (!n) return null;
    if (n.kind === 'person') return n.unit;
    return n.parent;
  }
  function pathOf(n) {
    const out = [];
    let cur = n;
    while (cur) { out.unshift(cur); cur = parentOf(cur); }
    return out;
  }
  function hqOf(n) {
    return pathOf(n).find(x => x.kind === 'hq') || null;
  }
  function teamOf(n) {
    return pathOf(n).find(x => x.kind === 'team') || null;
  }
  function isWithin(n, ancestor) {
    return pathOf(n).includes(ancestor);
  }
  // 조직 단위만(사람 제외) 순회
  function eachUnit(fn, node = root) {
    fn(node);
    (node.children || []).forEach(c => eachUnit(fn, c));
  }
  // 이 조직에 속한 모든 사람(조직장 포함)
  function peopleIn(node) {
    if (node.kind === 'person') return [node];
    if (node.kind === 'team') return node.members.slice();
    const out = [node.head];
    node.children.forEach(c => out.push(...peopleIn(c)));
    return out;
  }
  // d3.hierarchy용 자식 접근자. heads=true면 조직장을 첫 번째 잎으로 넣는다.
  function childAccessor({ leaves = 'people', heads = false } = {}) {
    return d => {
      if (d.kind === 'person') return null;
      if (d.kind === 'team') return leaves === 'people' ? d.members : null;
      return heads ? [d.head].concat(d.children) : d.children;
    };
  }

  const KIND_LABEL = { root: '회사', hq: '본부', div: '부문', team: '팀', person: '사람' };

  global.AtlasData = {
    root, people, teams, byId,
    parentOf, pathOf, hqOf, teamOf, isWithin, eachUnit, peopleIn, childAccessor,
    KIND_LABEL, mulberry32,
    totals: { people: people.length, tasks: root.open, blocked: root.blocked, teams: teams.length, divs: root.divs, hqs: root.children.length },
  };
})(window);
