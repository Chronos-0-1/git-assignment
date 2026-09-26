/* Atlas — 시작점. 데이터·배치·3D 장면·상태·화면 조각을 잇고 키보드와 링크를 맡는다. */
import { buildOrg, unitOf, parentOf, pathOf, blockLinks, isWithin } from './data.js';
import { buildLayout } from './layout.js';
import { AtlasScene } from './scene.js';
import { createStore } from './store.js';
import { teamStyle, personColor, makeMatcher, dimFor, personDim } from './lens.js';
import { $, el } from './dom.js';
import * as UI from './ui.js';
import { initPanel } from './panel.js';
import { openPalette, buildIndex } from './palette.js';
import { reportSheet, compareSheet, initTable } from './sheets.js';

const org = buildOrg();
const layout = buildLayout(org);
const store = createStore(org);
const { state } = store;
const app = $('app');
const stage = $('stage');

// 필터 일치 계산은 필요할 때 한 번만: 구독 순서와 상관없이 항상 최신
let matcherCache = { key: null, v: -1, m: null };
const getMatcher = () => {
  if (matcherCache.key !== state.filters || matcherCache.v !== state.version) matcherCache = { key: state.filters, v: state.version, m: makeMatcher(org, state.filters) };
  return matcherCache.m;
};

/* ---------- 3D ---------- */
const hoverCard = UI.initHoverCard(store, stage);
const scene = new AtlasScene($('gl-host'), org, layout, {
  hover({ x, y, leave, dragging, ev }) {
    if (leave || dragging) { store.hover(null); hoverCard.hide(); return; }
    const hit = scene.pick(x, y);
    const node = hit ? (ev && ev.altKey ? hit.node : levelTarget(hit.node)) : null;
    store.hover(node);
    hoverCard.move(x, y);
    hoverCard.show(node);
    scene.renderer.domElement.style.cursor = node ? 'pointer' : 'grab';
  },
  click({ x, y, ev }) {
    const hit = scene.pick(x, y);
    UI.closePopover();
    if (hit) store.select(ev.altKey ? hit.node : levelTarget(hit.node)); else store.select(state.focus);
  },
  dblclick({ x, y, ev }) {
    const hit = scene.pick(x, y);
    if (hit) store.go(ev.altKey ? hit.node : levelTarget(hit.node));
  },
  context({ x, y, ev }) {
    const hit = scene.pick(x, y);
    if (hit) UI.contextMenu(store, levelTarget(hit.node), ev.clientX, ev.clientY, actions, hit.node);
  },
  viewChanged(top) { if (!top && state.view === 'top') store.setView('3d'); },
});
// 시작: 멀리서 다가온다
scene.cam.dist = 92; scene.cam.phi = 1.22; scene.cam.theta = -1.1;
Object.assign(scene.camTo, { dist: 92, phi: 1.22, theta: -1.1 });
scene.applyCamera();

const actions = {
  resetView() { store.go(org.root); if (state.view === 'top') store.setView('3d'); scene.resetView(); },
  openFilters(anchor) { UI.openFilters(store, anchor); },
  copyLink(node) {
    const url = location.href.split('#')[0] + '#' + node.id;
    const done = () => store.toast('링크를 복사했습니다');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => store.toast(url, { ms: 8000 }));
    else store.toast(url, { ms: 8000 });
  },
};

/* ---------- 화면 조각 ---------- */
UI.initRail();
UI.initTopbar(store, actions);
UI.initStats(store, getMatcher);
UI.initLegend(store);
UI.initHint(store);
UI.initTimebar(store);
UI.initToasts(store);
initPanel(store, getMatcher);
initTable(store, getMatcher);
const labels = new UI.Labels(store, scene, layout, $('labels'));
labels.matcher = getMatcher;
labels.onContext = (node, x, y) => UI.contextMenu(store, node, x, y, actions);
const minimap = new UI.Minimap(store, scene, layout, $('minimap'));
minimap.onJump = (x, z) => { const c = scene.camTo; scene.flyCamera({ theta: Math.atan2(z, x), phi: Math.min(c.phi, 1.0), dist: Math.min(c.dist, 20), fov: c.fov, target: new scene.camTo.target.constructor(x, 0.6, z) }, 700); };
$('zoom-in').addEventListener('click', () => scene.dolly(0.78));
$('zoom-out').addEventListener('click', () => scene.dolly(1.28));
$('zoom-fit').addEventListener('click', () => scene.flyTo(state.focus));
const index = buildIndex(org);

scene.onFrame(info => { labels.update(info); if (info.moved) minimap.update(); });

/* ---------- 3D와 상태 잇기 ---------- */
function styleScene(animate = true) {
  // 팀 안에 들어가 있으면 이웃 블록은 낮춰서 사람을 가리지 않게 한다(색은 그대로)
  const flat = state.focus.kind === 'team' ? state.focus : null;
  scene.applyStyle(u => {
    if (u.kind !== 'team') return null;
    const st = teamStyle(state.lens, u, state.week);
    if (flat && u !== flat) st.height = Math.min(st.height, 0.55);
    return st;
  }, animate);
  scene.refreshPeople(p => personColor(state.lens, p, state.week));
}
function dimScene(animate = true) {
  const matcher = getMatcher();
  scene.setDim(u => dimFor(state, matcher, u), p => personDim(state, matcher, p), animate);
}
const linkScale = () => (state.focus.kind === 'root' ? 1 : state.focus.kind === 'hq' ? 0.62 : state.focus.kind === 'div' ? 0.4 : 0.2);
const linkAnchor = () => (state.focus.kind === 'root' ? 'center' : 'inner');
// 집은 것을 지금 단계에 맞춘다: 회사를 볼 때 팀 블록에 올리면 그 본부, 본부를 볼 때는 그 부문
function levelTarget(node) {
  if (!node) return null;
  const path = pathOf(node);
  const fDepth = pathOf(state.focus).length - 1;
  const within = path.includes(state.focus);
  const idx = within ? Math.min(path.length - 1, fDepth + 1) : Math.min(path.length - 1, Math.max(1, fDepth));
  return path[idx];
}
function linksFor() {
  const t = state.task;
  if (t && t.state === 'blocked' && t.blockedBy) return [{ from: t.blockedBy.team, to: t.team, count: 1, strong: true }];
  if (state.linksMode === 'none') return [];
  const show = state.lens === 'blocked' || state.linksMode === 'all' || state.panelTab === 'blocks';
  if (!show) return [];
  const sel = unitOf(state.selected);
  const links = sel.kind === 'root' ? blockLinks(org) : blockLinks(org, k => isWithin(k.team, sel) || isWithin(k.blockedBy.team, sel));
  links.sort((a, b) => b.tasks.length - a.tasks.length);
  const cap = sel.kind === 'root' ? 16 : sel.kind === 'team' ? 10 : 24;
  return links.slice(0, cap).map(l => ({ from: l.from, to: l.to, count: l.tasks.length, strong: sel.kind !== 'root' && sel.kind !== 'team' }));
}
function highlightScene() {
  const hov = state.hover, sel = state.selected;
  const force = new Set();
  [state.focus, unitOf(sel), hov ? unitOf(hov) : null].forEach(u => { if (u && u.kind === 'team') force.add(u); });
  scene.setHighlight({
    hover: hov && hov.kind !== 'person' ? hov : null,
    selected: sel.kind === 'person' ? (sel.unit.kind === 'team' ? sel.unit : null) : sel,
    focus: state.focus,
    forceTeams: force,
  });
}
let lastFocus = state.focus, lastView = state.view;
store.subscribe((s, ch) => {
  if (ch.has('lens') || ch.has('week') || ch.has('data') || (ch.has('focus') && (s.lens !== 'base' || lastFocus.kind === 'team' || s.focus.kind === 'team'))) styleScene(true);
  if (ch.has('focus') || ch.has('filters') || ch.has('data') || ch.has('lens')) dimScene(true);
  if (ch.has('view')) {
    stage.classList.toggle('is-table', s.view === 'table');
    if (s.view === 'top') scene.setTopView(true, s.focus);
    else if (s.view === '3d' && scene.topView) scene.setTopView(false, s.focus);
    lastView = s.view;
  }
  if (ch.has('time')) stage.classList.toggle('is-time', s.timeOpen);
  if (ch.has('focus') && s.focus !== lastFocus) { lastFocus = s.focus; if (s.view !== 'table') scene.flyTo(s.focus); }
  if (['selected', 'hover', 'focus', 'pins', 'data'].some(k => ch.has(k))) highlightScene();
  if (['lens', 'selected', 'task', 'data', 'focus', 'links', 'panelTab'].some(k => ch.has(k))) scene.setLinks(linksFor(), linkScale(), linkAnchor());
  if (ch.has('pins')) { scene.setPins(s.pins); labels.update({ moved: true }); if (s.pins.length === 2) scene.flyToBoth(s.pins[0], s.pins[1]); }
  if (ch.has('autoRotate')) scene.setAutoRotate(s.autoRotate);
  if (ch.has('panelOpen')) app.classList.toggle('panel-closed', !s.panelOpen);
  if (ch.has('modal')) renderModal();
  if (ch.has('hover') && !s.hover) hoverCard.hide();
  if (ch.has('selected') || ch.has('focus')) { try { history.replaceState(null, '', '#' + s.selected.id); } catch (e) { /* 샌드박스 */ } }
});

/* ---------- 모달 ---------- */
const modals = $('modals');
function renderModal() {
  UI.closePopover();
  const m = state.modal;
  modals.replaceChildren();
  if (!m) return;
  const close = () => store.setModal(null);
  if (m === 'palette') { openPalette(store, modals, actions, index); return; }
  if (m === 'report') { UI.openSheet(modals, { ...reportSheet(store), onClose: close }); return; }
  if (m === 'compare') { UI.openSheet(modals, { ...compareSheet(store), onClose: close }); return; }
  if (m === 'shortcuts') { UI.openSheet(modals, { ...UI.shortcutsSheet(store), onClose: close }); }
}

/* ---------- 키보드 ---------- */
const asUnit = n => (n.kind === 'person' && n.unit.kind !== 'team' ? n.unit : n); // 조직장은 그 조직처럼 다룬다
function siblingsOf(n) {
  n = asUnit(n);
  if (n.kind === 'person') return n.unit.members;
  const p = n.parent; return p ? p.children : [n];
}
function firstChildOf(n) {
  n = asUnit(n);
  if (n.kind === 'person') return null;
  return n.kind === 'team' ? n.members[0] : n.children[0];
}
document.addEventListener('keydown', e => {
  const t = e.target;
  const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  const meta = e.metaKey || e.ctrlKey;
  if (meta && e.key.toLowerCase() === 'k') { e.preventDefault(); store.setModal(state.modal === 'palette' ? null : 'palette'); return; }
  if (e.key === 'Escape') { if (state.modal) { store.setModal(null); return; } if (typing) return; UI.closePopover(); store.up(); return; }
  if (typing || state.modal) return;
  if (meta && e.key.toLowerCase() === 'z') { e.preventDefault(); store.undo(); return; }
  if (meta && e.key === '[') { e.preventDefault(); store.back(); return; }
  if (meta && e.key === ']') { e.preventDefault(); store.forward(); return; }
  if (meta) return;
  const k = e.key;
  if (k === '/') { e.preventDefault(); store.setModal('palette'); return; }
  if (k === '?') { store.setModal('shortcuts'); return; }
  if (k === 'Enter') {
    e.preventDefault();
    const sel = asUnit(state.selected);
    if (sel.kind === 'person') store.go(sel);
    else if (sel !== state.focus) store.go(sel);
    else { const kid = firstChildOf(sel); if (kid) store.select(kid); }
    return;
  }
  if (k === 'Backspace') { e.preventDefault(); store.up(); return; }
  if (k === 'ArrowLeft' || k === 'ArrowRight') {
    e.preventDefault();
    const sel = asUnit(state.selected); const sibs = siblingsOf(sel); const i = Math.max(0, sibs.indexOf(sel));
    const next = sibs[(i + (k === 'ArrowRight' ? 1 : sibs.length - 1)) % sibs.length];
    if (next === sel) return;
    if (sel === state.focus && sel.kind !== 'person') store.go(next); else store.select(next);
    return;
  }
  if (k === 'ArrowUp') { e.preventDefault(); const sel = asUnit(state.selected); const p = parentOf(sel); if (!p) return; if (sel === state.focus) store.go(p); else store.select(p); return; }
  if (k === 'ArrowDown') { e.preventDefault(); const kid = firstChildOf(state.selected); if (kid) store.select(kid); return; }
  const key = k.toLowerCase();
  if (k === '1') store.setLens('base'); else if (k === '2') store.setLens('load'); else if (k === '3') store.setLens('blocked');
  else if (key === 'w') store.setView(state.view === 'top' ? '3d' : 'top');
  else if (key === 't') store.setView(state.view === 'table' ? '3d' : 'table');
  else if (key === 'f') scene.flyTo(state.focus);
  else if (key === 'r') actions.resetView();
  else if (k === ' ') { e.preventDefault(); store.setAutoRotate(!state.autoRotate); }
  else if (key === 'p') store.togglePin(state.selected);
  else if (key === 'c') { if (state.pins.length === 2) store.setModal('compare'); else store.toast('비교하려면 조직을 두 개 핀하세요 (P)'); }
  else if (key === 'h') store.toggleTime();
  else if (key === 'g') store.setModal('report');
});

/* ---------- 시작 ---------- */
function start() {
  const id = (location.hash || '').slice(1);
  const node = id && org.byId.get(id);
  styleScene(false);
  dimScene(false);
  highlightScene();
  scene.setLinks(linksFor(), linkScale(), linkAnchor());
  if (node) {
    store.go(node, { push: false });
    scene.flyTo(unitOf(node).kind === 'person' ? unitOf(node).unit : unitOf(node), { ms: 1400 });
  } else {
    scene.flyCamera(scene.frameFor(org.root), 1600);
  }
  document.body.classList.add('is-ready');
}
const sample = org.hqs.map(h => h.name).join('') + '가상대기업본부부문팀사람업무막힘진행중열린';
const fontsReady = document.fonts ? Promise.all([
  document.fonts.load('500 12px "IBM Plex Sans KR"', sample),
  document.fonts.load('600 12px "IBM Plex Sans KR"', sample),
  document.fonts.load('400 12px "IBM Plex Mono"', '0123456789'),
]).catch(() => null) : Promise.resolve();
let started = false;
const go = () => { if (!started) { started = true; start(); } };
fontsReady.then(() => { go(); labels.dirtyText = true; labels.update({ moved: true }); });
setTimeout(go, 1500);
window.addEventListener('hashchange', () => { const n = org.byId.get((location.hash || '').slice(1)); if (n && n !== state.selected) store.go(n); });
window.__atlas = { store, scene, org, layout, labels };
