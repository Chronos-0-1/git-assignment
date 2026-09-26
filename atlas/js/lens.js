/* Atlas — 렌즈·필터·시간축 계산. 3D 색과 높이, 흐림, 일치 여부를 여기서 정한다. */
import { L } from './layout.js';
import { isWithin, loadOf, blockRatioOf, isHead, unitOf } from './data.js';

export const LENSES = [
  { id: 'base', label: '기본', desc: '면적 ≈ 인원 · 높이 같음' },
  { id: 'load', label: '업무량', desc: '높이 = 1인당 열린 업무' },
  { id: 'blocked', label: '막힘', desc: '높이 = 막힌 업무 수' },
];
export const COLORS = {
  team: 0xD9DFE9, member: 0xA7B1C4, lead: 0xF2F5FA, head: 0xFFFFFF,
  running: 0xF5A524, blocked: 0xE5484D, quiet: 0x6B7590,
  loadLow: 0xE1E6EE, loadHigh: 0x2F6FE0, blockLow: 0xF1C4C4, blockHigh: 0xE5484D,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => {
  const ar = a >> 16, ag = (a >> 8) & 255, ab = a & 255, br = b >> 16, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};
export const hex = n => '#' + n.toString(16).padStart(6, '0');

/* ---------- 시간축 ---------- */
export const WEEK_LABELS = ['8/3', '8/10', '8/17', '8/24', '8/31', '9/7', '9/14', '9/21'];
export const weekName = i => (i === 7 ? '이번 주' : i === 6 ? '지난주' : `${7 - i}주 전`);

// 그 주의 팀·조직 수치. 지금(7)이면 현재 값을 그대로
export function metricsAt(unit, week) {
  if (unit.kind === 'person') return { people: 1, open: unit.open, running: unit.running, blocked: unit.blocked };
  if (week >= 7 || !unit.history) return { people: unit.people, open: unit.open, running: unit.running, blocked: unit.blocked };
  const h = unit.history;
  return { people: h.people[week], open: h.open[week], running: h.running[week], blocked: h.blocked[week] };
}
// 1인당 업무는 실무자(팀원) 기준
export const loadAt = (u, w) => { const m = metricsAt(u, w); const n = u.kind === 'team' ? m.people : Math.max(1, m.people - (u.kind === 'root' ? 1 + u.hqs + u.divs : u.kind === 'hq' ? 1 + u.children.length : 1)); return n ? m.open / n : 0; };
export const blockRatioAt = (u, w) => { const m = metricsAt(u, w); return m.open ? m.blocked / m.open : 0; };

/* ---------- 필터 ---------- */
export const EMPTY_FILTERS = { states: [], roles: [], hqs: [], minOpen: 0 };
export const filtersActive = f => f.states.length > 0 || f.roles.length > 0 || f.hqs.length > 0 || f.minOpen > 0;
export const filterCount = f => f.states.length + f.roles.length + f.hqs.length + (f.minOpen > 0 ? 1 : 0);

// 사람이 필터에 맞는가
export function personMatches(f, p) {
  if (f.hqs.length) { const hq = p.unit.kind === 'root' ? null : p.unit.kind === 'hq' ? p.unit : p.unit.kind === 'div' ? p.unit.parent : p.unit.parent.parent; if (!hq || !f.hqs.includes(hq.id)) return false; }
  if (f.roles.length) {
    const isLead = p.role === 'lead', head = isHead(p);
    if (!(f.roles.includes('lead') && isLead) && !(f.roles.includes('head') && head) && !(f.roles.includes('member') && p.role === 'member')) return false;
  }
  if (f.minOpen > 0 && p.open < f.minOpen) return false;
  if (f.states.length) {
    if (f.states.includes('blocked') && p.blocked > 0) return true;
    if (f.states.includes('running') && p.running > 0) return true;
    if (f.states.includes('idle') && p.open === 0 && !isHead(p)) return true;
    return false;
  }
  return true;
}
// 조직이 필터에 맞는가(한 사람이라도)
export function makeMatcher(org, f) {
  if (!filtersActive(f)) return { person: () => true, unit: () => true, count: org.people.length, active: false };
  const pm = new Map();
  org.people.forEach(p => pm.set(p, personMatches(f, p)));
  const um = new Map();
  const walk = n => {
    if (n.kind === 'team') { um.set(n, n.members.some(m => pm.get(m))); return um.get(n); }
    let any = pm.get(n.head) || false;
    n.children.forEach(c => { if (walk(c)) any = true; });
    um.set(n, any);
    return any;
  };
  walk(org.root);
  let count = 0; pm.forEach(v => { if (v) count++; });
  return { person: p => pm.get(p), unit: u => um.get(u), count, active: true };
}

/* ---------- 3D 스타일 ---------- */
export function teamStyle(lens, team, week) {
  if (lens === 'load') {
    const v = clamp((loadAt(team, week) - 0.8) / 2.2, 0, 1);
    return { color: mix(COLORS.loadLow, COLORS.loadHigh, Math.pow(v, 0.85)), height: L.TEAM_H0 + (L.TEAM_H_MAX - L.TEAM_H0) * v };
  }
  if (lens === 'blocked') {
    const m = metricsAt(team, week);
    const r = clamp((blockRatioAt(team, week) - 0.02) / 0.3, 0, 1);
    const color = m.blocked ? mix(COLORS.blockLow, COLORS.blockHigh, Math.pow(r, 0.8)) : COLORS.team;
    return { color, height: L.TEAM_H0 + clamp(m.blocked * 0.3, 0, L.TEAM_H_MAX - L.TEAM_H0) };
  }
  return { color: COLORS.team, height: L.TEAM_H0 };
}
export function personColor(lens, p, week) {
  if (isHead(p)) return COLORS.head;
  if (lens === 'blocked') {
    if (p.blocked > 0) return COLORS.blocked;
    if (p.running > 0) return COLORS.running;
    return p.role === 'lead' ? 0xB9C2D3 : 0x7F8AA3;
  }
  if (p.running > 0) return COLORS.running;
  return p.role === 'lead' ? COLORS.lead : COLORS.member;
}

// 흐림: 초점 밖은 흐리게, 필터에 안 맞으면 더 흐리게
export function dimFor(state, matcher, unit) {
  let d = 0;
  const f = state.focus;
  if (f && f.kind !== 'root') {
    const inside = isWithin(unit, f) || isWithin(f, unit);
    if (!inside) d = f.kind === 'team' ? 0.62 : f.kind === 'div' ? 0.55 : 0.45;
    else if (isWithin(f, unit) && unit !== f) d = 0.1; // 상위 받침은 살짝
  }
  if (matcher.active && !matcher.unit(unit)) d = Math.max(d, 0.78);
  return d;
}
export function personDim(state, matcher, p) {
  const u = unitOf(p);
  let d = dimFor(state, matcher, u);
  if (matcher.active && !matcher.person(p)) d = Math.max(d, 0.85);
  return d;
}

export const lensValue = (lens, u, week) => {
  if (lens === 'load') return loadAt(u, week);
  if (lens === 'blocked') return metricsAt(u, week).blocked;
  return metricsAt(u, week).people;
};
export const lensText = (lens, u, week) => {
  if (lens === 'load') return `1인당 ${loadAt(u, week).toFixed(1)}`;
  if (lens === 'blocked') { const b = metricsAt(u, week).blocked; return b ? `막힘 ${b}` : '막힘 없음'; }
  return `${metricsAt(u, week).people.toLocaleString('ko-KR')}명`;
};
export const legendFor = lens => (lens === 'load'
  ? { title: '팀 1인당 열린 업무', from: hex(COLORS.loadLow), to: hex(COLORS.loadHigh), ticks: ['0.8', '1.9', '3.0+'], note: '높이도 같은 값' }
  : lens === 'blocked'
    ? { title: '팀 업무 중 막힌 비율', from: hex(COLORS.blockLow), to: hex(COLORS.blockHigh), ticks: ['2%', '16%', '30%+'], note: '높이 = 막힌 업무 수 · 붉은 기둥 = 막힌 사람' }
    : { title: '면적 ≈ 인원', from: null, to: null, ticks: [], note: '밝은 블록 = 팀 · 기둥 = 사람 · 주황 = 지금 진행 중' });
export { loadOf, blockRatioOf };
