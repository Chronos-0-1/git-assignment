/* Atlas — DOM 도우미와 작은 그림들 */
export const $ = id => document.getElementById(id);
export const MOD = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl';
export function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (typeof attrs === 'string') { e.className = attrs; }
  else if (attrs) Object.entries(attrs).forEach(([k, v]) => {
    if (v == null || v === false) return;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v; // 고정 마크업(아이콘)에만 쓴다
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else e.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach(k => { if (k == null || k === false) return; e.append(k.nodeType ? k : document.createTextNode(String(k))); });
  return e;
}
export const clear = e => { while (e.firstChild) e.removeChild(e.firstChild); return e; };
export const fmt = n => Math.round(n).toLocaleString('ko-KR');
export const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);
export const initials = name => (name.length >= 3 ? name.slice(-2) : name);
export const signed = n => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : '0');

const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => { if (v != null && v !== false) e.setAttribute(k, v); });
  kids.flat().forEach(k => { if (k) e.append(k); });
  return e;
};

/* 아이콘: 가는 선, 16px 격자 */
const PATHS = {
  search: 'M7 12.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM11 11l3.5 3.5',
  filter: 'M2 3.5h12M4.5 8h7M7 12.5h2',
  clock: 'M8 14.5A6.5 6.5 0 1 0 8 1.5a6.5 6.5 0 0 0 0 13ZM8 4.5V8l2.5 1.5',
  report: 'M3 2.5h10v11H3zM5.5 6h5M5.5 8.5h5M5.5 11h3',
  reset: 'M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 2.5v3h3',
  rotate: 'M13.5 8a5.5 5.5 0 1 1-2-4.2M13.5 2v3.5H10',
  pin: 'M6 2h4l-.5 4 2.5 2.5v1H4v-1L6.5 6zM8 9.5V14',
  compare: 'M2 3h5v10H2zM9 3h5v10H9z',
  table: 'M2 3h12v10H2zM2 6.5h12M2 10h12M6 3v10M10 3v10',
  cube: 'M8 1.5 14 5v6l-6 3.5L2 11V5zM8 8l6-3M8 8 2 5M8 8v6.5',
  top: 'M8 2.5 14 6 8 9.5 2 6zM2 10l6 3.5 6-3.5',
  chev: 'M6 3.5 10.5 8 6 12.5',
  chevD: 'M3.5 6 8 10.5 12.5 6',
  x: 'M4 4l8 8M12 4l-8 8',
  plus: 'M8 3v10M3 8h10',
  minus: 'M3 8h10',
  home: 'M2.5 7.5 8 2.5l5.5 5V14h-4v-4h-3v4h-4z',
  atlas: 'M8 14.5A6.5 6.5 0 1 0 8 1.5a6.5 6.5 0 0 0 0 13ZM8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM13.5 4l-2 1.5',
  inbox: 'M2 9.5h3.5l1 2h3l1-2H14V13H2zM3.5 3h9L14 9.5H2z',
  doc: 'M4 1.5h5.5L13 5v9.5H4zM9.5 1.5V5H13',
  book: 'M2.5 2.5h4.5a1.5 1.5 0 0 1 1 .5 1.5 1.5 0 0 1 1-.5h4.5v10H9a1 1 0 0 0-1 .7 1 1 0 0 0-1-.7H2.5zM8 3v10',
  studio: 'M2.5 3.5h11v8h-11zM6 13.5h4M6 6.5l2 2 2-2',
  gear: 'M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4',
  blocked: 'M8 14.5A6.5 6.5 0 1 0 8 1.5a6.5 6.5 0 0 0 0 13ZM3.5 12.5l9-9',
  running: 'M5 3l7 5-7 5z',
  open: 'M8 14.5A6.5 6.5 0 1 0 8 1.5a6.5 6.5 0 0 0 0 13Z',
  arrowL: 'M10 3.5 5.5 8l4.5 4.5',
  arrowR: 'M6 3.5 10.5 8 6 12.5',
  enter: 'M3 8h8M8 4.5 11.5 8 8 11.5M13 3v10',
  check: 'M3 8.5 6.5 12 13 4.5',
  link: 'M6.5 9.5 9.5 6.5M5 7 3.5 8.5a2.5 2.5 0 0 0 3.5 3.5L8.5 10.5M11 9l1.5-1.5a2.5 2.5 0 0 0-3.5-3.5L7.5 5.5',
  keyboard: 'M1.5 4h13v8h-13zM4 6.5h1M6.5 6.5h1M9 6.5h1M11.5 6.5h1M4 9.5h8',
  user: 'M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 14a5.5 5.5 0 0 1 11 0',
  external: 'M9 2.5h4.5V7M13.5 2.5 7.5 8.5M12 9.5v4h-9.5v-9.5h4',
  play: 'M5 3l7 5-7 5z',
  pause: 'M5 3v10M11 3v10',
  drag: 'M6 4h1M9 4h1M6 8h1M9 8h1M6 12h1M9 12h1',
  more: 'M3.5 8h1M7.5 8h1M11.5 8h1',
  panel: 'M2 3h12v10H2zM10 3v10',
  sidebar: 'M2 3h12v10H2zM6 3v10',
};
export function icon(name, size = 16) {
  const s = svg('svg', { viewBox: '0 0 16 16', width: size, height: size, 'aria-hidden': 'true', class: 'ic ic-' + name });
  s.append(svg('path', { d: PATHS[name] || PATHS.open, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.35, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  return s;
}

/* 작은 꺾은선 */
export function sparkline(values, { w = 92, h = 26, color = 'currentColor', fill = true, endDot = true } = {}) {
  const max = Math.max(1, ...values), min = Math.min(0, ...values);
  const x = i => (i / (values.length - 1)) * (w - 4) + 2;
  const y = v => h - 3 - ((v - min) / (max - min || 1)) * (h - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, class: 'spark', 'aria-hidden': 'true' });
  if (fill) s.append(svg('path', { d: `${d}L${x(values.length - 1).toFixed(1)},${h}L2,${h}Z`, fill: color, opacity: 0.12 }));
  s.append(svg('path', { d, fill: 'none', stroke: color, 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  if (endDot) s.append(svg('circle', { cx: x(values.length - 1), cy: y(values[values.length - 1]), r: 2.4, fill: color }));
  return s;
}

/* 아바타: 이름 끝 두 글자 */
export function avatar(p, ring) {
  const a = el('span', { class: 'avatar', text: initials(p.name), 'aria-hidden': 'true' });
  if (ring) a.style.setProperty('--ring', ring);
  return a;
}
export const stateOf = t => (t.state === 'blocked' ? '막힘' : t.state === 'running' ? '진행 중' : '열림');
export function stateIcon(state) {
  return icon(state === 'blocked' ? 'blocked' : state === 'running' ? 'running' : 'open', 14);
}
// 키보드 표시
export const kbd = keys => el('span', 'kbd', ...keys.map(k => el('kbd', { text: k })));
