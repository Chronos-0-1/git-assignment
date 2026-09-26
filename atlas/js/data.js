/* Atlas — 가상 조직 데이터.
   보내주신 화면과 같은 규모(본부 14 · 부문 45 · 팀 159 · 사람 1,847 · 열린 업무 3,301)를
   시드 고정 난수로 만든다. 업무마다 상태(진행 중·막힘)와 막힌 원인, 팀마다 8주 이력이 있다. */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildOrg() {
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
  const used = new Set();
  function claim(name) { used.add(name); return name; }
  function newName() {
    for (let k = 0; k < 500; k++) {
      const n = pick(SURNAMES) + pick(GIVEN);
      if (!used.has(n)) return claim(n);
    }
    throw new Error('이름이 부족합니다');
  }

  const SURNAMES = ('김'.repeat(20) + '이'.repeat(14) + '박'.repeat(8) + '최'.repeat(5) + '정'.repeat(5) +
    '강강강조조조윤윤윤장장장임임임한한오오서서신신권권황황안안송송류류전전홍홍고고문문양양손손배백허유남심노하곽성차주우구민나진지엄채원천방공현함변염여추도석선설마길연위표명기반왕금옥육인맹제모탁국어은편용').split('');
  const GIVEN = ('민준 서준 도윤 예준 시우 하준 주원 지호 지후 준우 준서 건우 도현 현우 지훈 우진 선우 서진 민재 현준 유준 정우 승우 ' +
    '시윤 준혁 은우 지환 유찬 윤우 민성 준영 시후 진우 수호 재윤 시현 동현 태윤 민규 재원 한결 민우 재민 은찬 윤호 시원 이준 민찬 ' +
    '시온 성민 준호 승준 성현 이안 재현 하율 지한 우빈 태민 지성 예성 민호 태현 지율 민혁 서우 성준 은호 규민 정민 윤재 하민 준수 ' +
    '도하 우현 은성 주혁 도훈 경민 영훈 동욱 상민 재훈 형준 서연 서윤 서현 민서 하은 하윤 윤서 채원 지윤 수아 다은 예은 지아 소율 ' +
    '예린 예원 소윤 하린 시은 유진 아린 윤아 다인 서아 가은 예서 수민 유나 은채 서영 민지 지현 예나 채윤 서희 수연 혜원 나연 다현 ' +
    '예지 채린 소연 주하 가윤 태희 아윤 보람 혜진 은지 미진 수진 지은 현정 은영 민정 소희 세영 하늘 슬기 다솜 보미 유리 진아 정원 ' +
    '해인 예슬 경아 나래 선영 은비 한별 도연 규리 채아').split(' ');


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
  const RUNNING_RATIO = 0.045;
  const WEEKS = 8;

  let pid = 0, tid = 0;
  const people = [];
  const tasks = [];
  function person(name, role, title, unit) {
    const p = { id: 'p' + (pid++), kind: 'person', name, role, title, unit, tasks: [], open: 0, running: 0, blocked: 0 };
    people.push(p);
    return p;
  }

  const root = { id: 'root', kind: 'root', name: '가상 대기업', children: [], parent: null, depth: 0 };
  root.head = person(claim('김민준'), 'ceo', '대표이사', root);

  Object.values(FIXED_HEADS).forEach(claim);
  Object.values(FIXED).forEach(f => { claim(f.lead); f.members.forEach(claim); });

  const teams = [];
  ORG.forEach(([hqName, kind, divs], hi) => {
    const hq = { id: 'h' + hi, kind: 'hq', name: hqName, type: kind, children: [], parent: root, depth: 1 };
    hq.head = person(FIXED_HEADS[hqName] || newName(), 'hqHead', '본부장', hq);
    root.children.push(hq);
    divs.forEach(([divName, teamNames], di) => {
      const div = { id: `d${hi}-${di}`, kind: 'div', name: divName, type: kind, children: [], parent: hq, depth: 2 };
      div.head = person(FIXED_HEADS[divName] || newName(), 'divHead', '부문장', div);
      hq.children.push(div);
      teamNames.forEach((teamName, ti) => {
        const team = { id: `t${hi}-${di}-${ti}`, kind: 'team', name: teamName, type: kind, members: [], parent: div, depth: 3 };
        div.children.push(team);
        teams.push(team);
      });
    });
  });

  // 팀 인원
  const leaders = 1 + root.children.length + root.children.reduce((s, h) => s + h.children.length, 0);
  const memberTotal = TOTAL_PEOPLE - leaders;
  const free = teams.filter(t => !FIXED[t.name]);
  const fixedSize = teams.filter(t => FIXED[t.name]).reduce((s, t) => s + FIXED[t.name].size, 0);
  apportion(free.map(t => randInt(...KIND[t.type].size)), memberTotal - fixedSize).forEach((n, i) => { free[i].size = Math.max(3, n); });
  teams.forEach(t => { if (FIXED[t.name]) t.size = FIXED[t.name].size; });
  let diff = teams.reduce((s, t) => s + t.size, 0) - memberTotal;
  while (diff !== 0) {
    const big = free.reduce((a, b) => (b.size > a.size ? b : a));
    big.size -= Math.sign(diff); diff -= Math.sign(diff);
  }

  // 팀 업무 수와 막힘 수
  const techFree = free.filter(t => t.type === 'tech');
  const restFree = free.filter(t => t.type !== 'tech');
  const w = t => t.size * KIND[t.type].rate * rand(0.75, 1.25);
  const fixedTasks = Object.values(FIXED).reduce((s, f) => s + f.tasks, 0);
  apportion(techFree.map(w), TECH_TASKS - fixedTasks).forEach((n, i) => { techFree[i].taskCount = n; });
  apportion(restFree.map(w), TOTAL_TASKS - TECH_TASKS).forEach((n, i) => { restFree[i].taskCount = n; });
  teams.forEach(t => { if (FIXED[t.name]) t.taskCount = FIXED[t.name].tasks; });
  const fixedBlocked = Object.values(FIXED).reduce((s, f) => s + f.blocked, 0);
  apportion(techFree.map(t => t.taskCount * rand(0.4, 1.6)), TECH_BLOCKED - fixedBlocked).forEach((n, i) => { techFree[i].blockedTarget = n; });
  restFree.forEach(t => {
    const ratio = HOTSPOT[t.name] || KIND[t.type].block * rand(0.3, 1.7);
    t.blockedTarget = rng() < 0.14 && !HOTSPOT[t.name] ? 0 : Math.round(t.taskCount * ratio);
  });
  teams.forEach(t => { if (FIXED[t.name]) t.blockedTarget = FIXED[t.name].blocked; });

  function taskPool(team) {
    const own = TEAM_TASKS[team.name] || [];
    const kind = KIND_TASKS[team.type];
    const generic = GENERIC.map(g => `${team.name} ${g}`);
    return own.concat(shuffle(kind.slice()), generic);
  }

  // 팀원과 업무
  teams.forEach(team => {
    const fx = FIXED[team.name];
    const names = [fx ? fx.lead : newName()];
    if (fx) fx.members.forEach(n => names.push(n));
    while (names.length < team.size) names.push(newName());
    names.forEach((n, i) => team.members.push(person(n, i === 0 ? 'lead' : 'member', i === 0 ? '팀장' : '팀원', team)));

    const weights = team.members.map((m, i) => (Math.pow(rng(), 1.4) + 0.22) * (i === 0 ? 0.6 : 1));
    let parts = apportion(weights, team.taskCount);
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
      m.tasks = titles.map(title => {
        const t = { id: 'k' + (tid++), title, state: 'open', age: Math.round(Math.pow(rng(), 1.6) * 60) + 1, blockedBy: null, note: null, owner: m, team };
        tasks.push(t);
        return t;
      });
    });

    // 막힘: 업무가 많은 사람 쪽으로
    let b = Math.min(team.blockedTarget, team.taskCount);
    let guard = 0;
    while (b > 0 && guard++ < 1000) {
      const cands = team.members.filter(m => m.tasks.some(t => t.state === 'open'));
      if (!cands.length) break;
      const total = cands.reduce((s, m) => s + m.tasks.length, 0);
      let r = rng() * total;
      let chosen = cands[0];
      for (const m of cands) { r -= m.tasks.length; if (r <= 0) { chosen = m; break; } }
      const openTasks = chosen.tasks.filter(t => t.state === 'open');
      openTasks[Math.floor(rng() * openTasks.length)].state = 'blocked';
      b -= 1;
    }
    delete team.blockedTarget; delete team.taskCount; delete team.size;
  });

  // 진행 중: 열린 업무 일부가 지금 돌아가는 중
  tasks.forEach(t => { if (t.state === 'open' && rng() < RUNNING_RATIO) t.state = 'running'; });

  // 막힌 원인: 다른 팀의 업무. 인증·데이터·계약·배송 같은 '공급' 팀에 몰린다.
  const PROVIDERS = ['인증', 'API 게이트웨이', '데이터 웨어하우스', '데이터 수집', '계약 검토', '배송 파트너', '보안 관제', '사내 IT', '클라우드 플랫폼', '빌드·배포', '결제 경험', '원자재 구매', '업무 시스템', '정산'];
  const EXTERNAL = ['협력사 회신 대기', '고객사 승인 대기', '법적 검토 대기', '외부 감사 일정 대기', '장비 입고 대기'];
  const providerTeams = teams.filter(t => PROVIDERS.includes(t.name));
  const byTeamName = new Map(teams.map(t => [t.name, t]));
  tasks.filter(t => t.state === 'blocked').forEach(t => {
    const r = rng();
    if (r < 0.15) { t.note = pick(EXTERNAL); return; }
    let src;
    if (r < 0.8) src = pick(providerTeams);
    else src = pick(teams);
    if (src === t.team) src = pick(providerTeams);
    if (src === t.team) { t.note = pick(EXTERNAL); return; }
    const candidates = src.members.flatMap(m => m.tasks).filter(k => k.state !== 'blocked');
    if (!candidates.length) { t.note = pick(EXTERNAL); return; }
    t.blockedBy = pick(candidates);
  });
  void byTeamName;

  // 사람 집계
  people.forEach(p => {
    p.open = p.tasks.length;
    p.running = p.tasks.filter(t => t.state === 'running').length;
    p.blocked = p.tasks.filter(t => t.state === 'blocked').length;
    p.tasks.sort((a, b) => (b.state === 'blocked') - (a.state === 'blocked') || (b.state === 'running') - (a.state === 'running') || a.age - b.age);
  });

  /* ---------- 집계 ---------- */
  function aggregate(node) {
    if (node.kind === 'team') {
      node.people = node.members.length;
      node.memberCount = node.members.length;
      node.teams = 1; node.divs = 0;
      node.open = node.members.reduce((s, m) => s + m.open, 0);
      node.running = node.members.reduce((s, m) => s + m.running, 0);
      node.blocked = node.members.reduce((s, m) => s + m.blocked, 0);
      node.blockedPeople = node.members.filter(m => m.blocked > 0).length;
      return node;
    }
    node.children.forEach(aggregate);
    const sum = k => node.children.reduce((s, c) => s + c[k], 0);
    node.memberCount = sum('memberCount');
    node.people = sum('people') + 1;
    node.teams = sum('teams');
    node.divs = node.kind === 'div' ? 1 : sum('divs');
    if (node.kind === 'root') node.hqs = node.children.length;
    node.open = sum('open');
    node.running = sum('running');
    node.blocked = sum('blocked');
    node.blockedPeople = sum('blockedPeople');
    return node;
  }
  aggregate(root);

  /* ---------- 8주 이력 (팀 단위, 마지막 칸이 지금) ---------- */
  const hrng = mulberry32(77);
  const gauss = () => { let u = 0, v = 0; while (!u) u = hrng(); while (!v) v = hrng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  teams.forEach(t => {
    const open = new Array(WEEKS), blocked = new Array(WEEKS), running = new Array(WEEKS), ppl = new Array(WEEKS);
    open[WEEKS - 1] = t.open; blocked[WEEKS - 1] = t.blocked; running[WEEKS - 1] = t.running; ppl[WEEKS - 1] = t.people;
    const hot = !!HOTSPOT[t.name];
    const trend = hot ? 0.7 : (hrng() < 0.3 ? 0.3 : hrng() < 0.5 ? -0.25 : 0);
    for (let k = WEEKS - 2; k >= 0; k--) {
      open[k] = Math.max(0, Math.round(open[k + 1] + gauss() * (0.09 * open[k + 1] + 0.7)));
      blocked[k] = Math.max(0, Math.min(open[k], Math.round(blocked[k + 1] - trend + gauss() * (0.25 * blocked[k + 1] + 0.5))));
      running[k] = Math.max(0, Math.min(open[k] - blocked[k], Math.round(running[k + 1] + gauss() * 0.9)));
      ppl[k] = Math.max(3, ppl[k + 1] - (hrng() < 0.02 ? 1 : 0) + (hrng() < 0.012 ? 1 : 0));
    }
    t.history = { open, blocked, running, people: ppl };
  });
  function rollup(node) {
    if (node.kind === 'team') return node.history;
    const kids = node.children.map(rollup);
    const sumAt = (k, i) => kids.reduce((s, h) => s + h[k][i], 0);
    node.history = {
      open: Array.from({ length: WEEKS }, (_, i) => sumAt('open', i)),
      blocked: Array.from({ length: WEEKS }, (_, i) => sumAt('blocked', i)),
      running: Array.from({ length: WEEKS }, (_, i) => sumAt('running', i)),
      people: Array.from({ length: WEEKS }, (_, i) => sumAt('people', i) + 1),
    };
    return node.history;
  }
  rollup(root);

  /* ---------- 색인 ---------- */
  const byId = new Map();
  (function index(node) {
    byId.set(node.id, node);
    if (node.head) byId.set(node.head.id, node.head);
    (node.children || []).forEach(index);
    (node.members || []).forEach(m => byId.set(m.id, m));
  })(root);
  tasks.forEach(t => byId.set(t.id, t));

  const org = {
    root, people, teams, tasks, byId, WEEKS,
    hqs: root.children,
    divs: root.children.flatMap(h => h.children),
    KIND_LABEL: { root: '회사', hq: '본부', div: '부문', team: '팀', person: '사람', task: '업무' },
  };
  return org;
}

/* ---------- 도우미 ---------- */
export const parentOf = n => (!n ? null : n.kind === 'person' ? n.unit : n.kind === 'task' ? n.owner : n.parent);
export function pathOf(n) {
  const out = [];
  let cur = n;
  while (cur) { out.unshift(cur); cur = parentOf(cur); }
  return out;
}
export const unitOf = n => (n.kind === 'person' ? n.unit : n.kind === 'task' ? n.team : n);
export const teamOf = n => pathOf(n).find(x => x.kind === 'team') || null;
export const hqOf = n => pathOf(n).find(x => x.kind === 'hq') || null;
export const isWithin = (n, anc) => pathOf(n).includes(anc);
export function peopleIn(node) {
  if (node.kind === 'person') return [node];
  if (node.kind === 'team') return node.members.slice();
  const out = [node.head];
  node.children.forEach(c => out.push(...peopleIn(c)));
  return out;
}
export const tasksIn = node => peopleIn(node).flatMap(p => p.tasks);
export function eachUnit(root, fn) {
  (function walk(n) { fn(n); (n.children || []).forEach(walk); })(root);
}
export const isHead = p => p.role === 'ceo' || p.role === 'hqHead' || p.role === 'divHead';
export const fmt = n => Math.round(n).toLocaleString('ko-KR');
export const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);
export const loadOf = u => (u.memberCount ? u.open / u.memberCount : 0);
export const blockRatioOf = u => (u.open ? u.blocked / u.open : 0);

// 막힘 관계: 팀 → 팀 (얼마나 많은 업무가 막혀 있는지)
export function blockLinks(org, filter = null) {
  const map = new Map();
  org.tasks.forEach(t => {
    if (t.state !== 'blocked' || !t.blockedBy) return;
    if (filter && !filter(t)) return;
    const from = t.blockedBy.team, to = t.team;
    const key = from.id + '>' + to.id;
    if (!map.has(key)) map.set(key, { from, to, tasks: [] });
    map.get(key).tasks.push(t);
  });
  return Array.from(map.values());
}

// 이 조직을 막고 있는 팀 / 이 조직이 막고 있는 팀
export function blockersOf(org, unit) {
  const inside = t => isWithin(t.team, unit);
  const upstream = new Map(), downstream = new Map();
  org.tasks.forEach(t => {
    if (t.state !== 'blocked' || !t.blockedBy) return;
    if (inside(t) && !isWithin(t.blockedBy.team, unit)) {
      const k = t.blockedBy.team.id;
      if (!upstream.has(k)) upstream.set(k, { team: t.blockedBy.team, tasks: [] });
      upstream.get(k).tasks.push(t);
    }
    if (isWithin(t.blockedBy.team, unit) && !inside(t)) {
      const k = t.team.id;
      if (!downstream.has(k)) downstream.set(k, { team: t.team, tasks: [] });
      downstream.get(k).tasks.push(t);
    }
  });
  const sort = m => Array.from(m.values()).sort((a, b) => b.tasks.length - a.tasks.length);
  return { upstream: sort(upstream), downstream: sort(downstream) };
}

// 이 조직 안의 막힌 업무를 원인 팀별·막힌 팀별로 센다 (안팎 구분 없이)
export function blockRanking(org, unit) {
  const by = new Map(), at = new Map();
  org.tasks.forEach(t => {
    if (t.state !== 'blocked' || !isWithin(t.team, unit)) return;
    if (t.blockedBy) {
      const k = t.blockedBy.team.id;
      if (!by.has(k)) by.set(k, { team: t.blockedBy.team, tasks: [] });
      by.get(k).tasks.push(t);
    }
    const j = t.team.id;
    if (!at.has(j)) at.set(j, { team: t.team, tasks: [] });
    at.get(j).tasks.push(t);
  });
  const sort = m => Array.from(m.values()).sort((a, b) => b.tasks.length - a.tasks.length);
  return { providers: sort(by), blocked: sort(at) };
}

// 사람이나 팀의 집계를 업무 상태에서 다시 센다 (막힘 해제·담당 변경 뒤)
export function recount(org, team) {
  team.members.forEach(p => {
    p.open = p.tasks.length;
    p.running = p.tasks.filter(t => t.state === 'running').length;
    p.blocked = p.tasks.filter(t => t.state === 'blocked').length;
  });
  let n = team;
  while (n) {
    if (n.kind === 'team') {
      n.open = n.members.reduce((s, m) => s + m.open, 0);
      n.running = n.members.reduce((s, m) => s + m.running, 0);
      n.blocked = n.members.reduce((s, m) => s + m.blocked, 0);
      n.blockedPeople = n.members.filter(m => m.blocked > 0).length;
    } else {
      const sum = k => n.children.reduce((s, c) => s + c[k], 0);
      n.open = sum('open'); n.running = sum('running'); n.blocked = sum('blocked'); n.blockedPeople = sum('blockedPeople');
    }
    const last = org.WEEKS - 1;
    n.history.open[last] = n.open; n.history.blocked[last] = n.blocked; n.history.running[last] = n.running;
    n = n.parent;
  }
}
