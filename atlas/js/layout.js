/* Atlas — 원반 배치.
   회사는 원반, 본부는 부채꼴(각도 ∝ 인원), 부문은 본부 안의 부채꼴, 팀은 부문 안에서
   안쪽부터 바깥쪽으로 쌓이는 띠(면적 ∝ 인원), 사람은 팀 블록 위의 작은 기둥. */

export const L = {
  CORE_R: 3.0,
  APRON_IN: 3.55,      // 본부 앞마당(본부장 자리) 시작
  R_IN: 5.25,          // 부문 고리 시작
  R_OUT: 12.5,
  BASE_R: 13.2,
  BASE_H: 0.22,
  CORE_H: 0.7,
  HQ_H: 0.24,
  DIV_H: 0.16,
  TEAM_H0: 0.4,        // 기본 렌즈에서 팀 블록 높이
  TEAM_H_MAX: 2.6,
  HQ_GAP: 0.03,        // 라디안
  DIV_GAP_LEN: 0.06,   // 호 길이 단위(안쪽 반지름 기준)
  DIV_MIN_ARC: 0.62,   // 부문 최소 폭(안쪽 반지름 기준)
  DIV_INSET_R: 0.16,
  TEAM_GAP_R: 0.13,
  TEAM_INSET_LEN: 0.09,
  TEAM_INSET_R: 0.18,
  TEAM_MIN_T: 0.62,
  PERSON_R: 0.058,
  PERSON_H: 0.15,
  LEAD_H: 0.24,
  HEAD_H: 0.34,
  START: -Math.PI / 2, // 12시에서 시작
};

const TAU = Math.PI * 2;
export const polar = (r, a, y = 0) => ({ x: r * Math.cos(a), y, z: r * Math.sin(a) });

// 부채꼴 [a0,a1]×[r0,r1]의 대표점과 감싸는 구
function sectorFrame(s) {
  const am = (s.a0 + s.a1) / 2, rm = (s.r0 + s.r1) / 2;
  const c = polar(rm, am, s.y0 + s.h / 2);
  const pts = [];
  [s.r0, s.r1].forEach(r => { for (let i = 0; i <= 4; i++) pts.push(polar(r, s.a0 + (s.a1 - s.a0) * i / 4)); });
  let R = 0;
  pts.forEach(p => { R = Math.max(R, Math.hypot(p.x - c.x, p.z - c.z)); });
  s.center = c;
  s.mid = am;
  s.rMid = rm;
  s.radius = Math.max(R, 0.6);
  return s;
}

export function buildLayout(org) {
  const divW = d => d.children.length + 0.8;
  const teamW = t => Math.pow(t.memberCount, 0.8) + 4;

  // 부문 각도를 먼저 정한다: 팀 수에 비례하되 최소 폭을 지키고, 전부 합쳐 한 바퀴가 되게 k를 푼다
  const divs = org.root.children.flatMap(h => h.children);
  const gapA = L.DIV_GAP_LEN / L.R_IN;
  const minA = L.DIV_MIN_ARC / L.R_IN;
  const gapsTotal = org.root.children.reduce((s, h) => s + gapA * (h.children.length - 1), 0) + L.HQ_GAP * org.root.children.length;
  let k = (TAU - gapsTotal) / divs.reduce((s, d) => s + divW(d), 0);
  const divAngle = new Map();
  for (let iter = 0; iter < 12; iter++) {
    let fixed = 0, freeW = 0;
    divs.forEach(d => { if (k * divW(d) < minA) fixed += minA; else freeW += divW(d); });
    const next = (TAU - gapsTotal - fixed) / (freeW || 1);
    if (Math.abs(next - k) < 1e-9) break;
    k = next;
  }
  divs.forEach(d => divAngle.set(d, Math.max(minA, k * divW(d))));

  const units = new Map(); // unit -> sector
  const hqs = org.root.children;
  let a = L.START + L.HQ_GAP / 2;
  hqs.forEach(hq => {
    const span = hq.children.reduce((s, d) => s + divAngle.get(d), 0) + gapA * (hq.children.length - 1);
    const s = sectorFrame({ unit: hq, a0: a, a1: a + span, r0: L.APRON_IN, r1: L.R_OUT, y0: L.BASE_H, h: L.HQ_H });
    units.set(hq, s);

    let b = a;
    hq.children.forEach(div => {
      const dSpan = divAngle.get(div);
      const ds = sectorFrame({ unit: div, a0: b, a1: b + dSpan, r0: L.R_IN, r1: L.R_OUT - L.DIV_INSET_R, y0: L.BASE_H + L.HQ_H, h: L.DIV_H });
      units.set(div, ds);

      // 팀: 부문 안에서 안쪽부터 바깥쪽으로 띠를 쌓는다. 면적 ∝ 가중 인원
      const teams = div.children.slice().sort((x, y) => x.memberCount - y.memberCount); // 작은 팀이 안쪽
      const insetA = L.TEAM_INSET_LEN / ds.r0;
      const ta0 = ds.a0 + insetA, ta1 = ds.a1 - insetA;
      const ang = Math.max(0.02, ta1 - ta0);
      const rIn = ds.r0 + L.TEAM_INSET_R, rOut = ds.r1 - L.TEAM_INSET_R;
      const gaps = L.TEAM_GAP_R * (teams.length - 1);
      const totalArea = 0.5 * ang * (rOut * rOut - rIn * rIn);
      const gapArea = ang * ((rIn + rOut) / 2) * gaps;
      const tSum = teams.reduce((t, x) => t + teamW(x), 0);
      // 두께: 면적에서 풀되 최소 두께를 지킨다
      let bounds = [];
      let r = rIn;
      teams.forEach(team => {
        const area = Math.max(0, totalArea - gapArea) * teamW(team) / tSum;
        const rNext = Math.sqrt(r * r + 2 * area / ang);
        bounds.push([r, rNext]);
        r = rNext + L.TEAM_GAP_R;
      });
      // 최소 두께 보정: 모자란 만큼 가장 두꺼운 띠에서 덜어낸다
      const thick = bounds.map(([x, y]) => y - x);
      let deficit = 0;
      thick.forEach((t, i) => { if (t < L.TEAM_MIN_T) { deficit += L.TEAM_MIN_T - t; thick[i] = L.TEAM_MIN_T; } });
      while (deficit > 1e-6) {
        const i = thick.indexOf(Math.max(...thick));
        const take = Math.min(deficit, thick[i] - L.TEAM_MIN_T);
        if (take <= 1e-6) break;
        thick[i] -= take; deficit -= take;
      }
      // 총 두께가 띠 범위를 넘으면 비례 축소
      const room = rOut - rIn - gaps;
      const sumT = thick.reduce((x, y) => x + y, 0);
      const k = sumT > room ? room / sumT : 1;
      r = rIn;
      teams.forEach((team, i) => {
        const t = thick[i] * k;
        const ts = sectorFrame({ unit: team, a0: ta0, a1: ta1, r0: r, r1: r + t, y0: L.BASE_H + L.HQ_H + L.DIV_H, h: L.TEAM_H0 });
        units.set(team, ts);
        r += t + L.TEAM_GAP_R;
      });
      b += dSpan + gapA;
    });
    a += span + L.HQ_GAP;
  });

  // 회사 코어
  const core = { unit: org.root, r0: 0, r1: L.CORE_R, a0: 0, a1: TAU, y0: L.BASE_H, h: L.CORE_H, center: { x: 0, y: L.BASE_H + L.CORE_H, z: 0 }, radius: L.BASE_R, mid: 0, rMid: 0 };
  units.set(org.root, core);

  // 사람 자리
  const persons = new Map(); // person -> {x, y0, z, h, unit}
  persons.set(org.root.head, { x: 0, z: 0, y0: L.BASE_H + L.CORE_H, h: L.HEAD_H * 1.3, r: L.PERSON_R * 1.6 });
  hqs.forEach(hq => {
    const s = units.get(hq);
    // 본부장은 부채꼴 안쪽 끝, 부문장은 부문 안쪽 끝에 선다
    const p = polar((L.APRON_IN + L.R_IN) / 2, s.mid);
    persons.set(hq.head, { x: p.x, z: p.z, y0: s.y0 + s.h, h: L.HEAD_H, r: L.PERSON_R * 1.35 });
    hq.children.forEach(div => {
      const d = units.get(div);
      const q = polar(d.r0 + 0.3, d.mid);
      persons.set(div.head, { x: q.x, z: q.z, y0: d.y0 + d.h, h: L.HEAD_H * 0.85, r: L.PERSON_R * 1.2 });
      div.children.forEach(team => placePeople(team, units.get(team), persons));
    });
  });

  return { units, persons, sector: u => units.get(u), personAt: p => persons.get(p) };
}

// 팀 블록 위에 사람을 극좌표 격자로 놓는다. 팀장이 가운데.
function placePeople(team, s, persons) {
  const n = team.members.length;
  const ang = s.a1 - s.a0, r0 = s.r0 + 0.14, r1 = s.r1 - 0.14;
  let spacing = 0.3;
  let rows = [];
  for (; spacing >= 0.07; spacing -= 0.01) {
    const nRows = Math.max(1, Math.floor((r1 - r0) / spacing + 1e-6));
    rows = [];
    let cap = 0;
    for (let i = 0; i < nRows; i++) {
      const rr = nRows === 1 ? (r0 + r1) / 2 : r0 + (r1 - r0) * i / (nRows - 1);
      const cols = Math.max(1, Math.floor((ang * rr) / spacing + 1e-6));
      rows.push({ r: rr, cols });
      cap += cols;
    }
    if (cap >= n) break;
  }
  // 가운데 줄부터 채워서 가운데가 비지 않게 한다
  const order = rows.map((_, i) => i).sort((i, j) => Math.abs(i - (rows.length - 1) / 2) - Math.abs(j - (rows.length - 1) / 2));
  const slots = [];
  let left = n;
  order.forEach(i => {
    const take = Math.min(rows[i].cols, left);
    left -= take;
    rows[i].use = take;
  });
  rows.forEach(row => {
    const use = row.use || 0;
    for (let c = 0; c < use; c++) {
      const t = use === 1 ? 0.5 : (c + 0.5) / use;
      slots.push(polar(row.r, s.a0 + ang * t));
    }
  });
  // 팀장은 중심에 가장 가까운 자리
  const cx = s.center.x, cz = s.center.z;
  slots.sort((p, q) => Math.hypot(p.x - cx, p.z - cz) - Math.hypot(q.x - cx, q.z - cz));
  const members = team.members.slice();
  const lead = members.shift();
  const seq = [lead].concat(members);
  // 나머지는 각도 순으로 안정되게
  const relA = p => ((Math.atan2(p.z, p.x) - s.a0) % TAU + TAU) % TAU;
  const rest = slots.slice(1).sort((p, q) => relA(p) - relA(q) || Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z));
  const ordered = [slots[0]].concat(rest);
  seq.forEach((m, i) => {
    const p = ordered[i] || slots[slots.length - 1];
    persons.set(m, { x: p.x, z: p.z, y0: s.y0 + s.h, h: m.role === 'lead' ? L.LEAD_H : L.PERSON_H, r: L.PERSON_R * (m.role === 'lead' ? 1.15 : 1) });
  });
}

// 미니맵·선택용: 부채꼴 경로(SVG, 위에서 본 모습). 좌표는 x→오른쪽, z→아래
export function sectorPath(s, scale = 1) {
  const p = (r, a) => `${(r * Math.cos(a) * scale).toFixed(2)},${(r * Math.sin(a) * scale).toFixed(2)}`;
  const large = s.a1 - s.a0 > Math.PI ? 1 : 0;
  return `M${p(s.r1, s.a0)}A${(s.r1 * scale).toFixed(2)},${(s.r1 * scale).toFixed(2)} 0 ${large} 1 ${p(s.r1, s.a1)}L${p(s.r0, s.a1)}A${(s.r0 * scale).toFixed(2)},${(s.r0 * scale).toFixed(2)} 0 ${large} 0 ${p(s.r0, s.a0)}Z`;
}
