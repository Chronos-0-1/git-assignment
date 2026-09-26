/* Atlas — 화면 껍데기: 왼쪽 레일, 위 막대(경로·검색·조작), 통계 칩, 3D 위 이름표, 미니맵, 범례, 시간축, 말풍선, 메뉴, 토스트 */
import { $, el, clear, icon, fmt, fmt1, signed, svg, kbd, avatar, stateOf, MOD } from './dom.js';
import { pathOf, unitOf, isHead, isWithin, fmt as F } from './data.js';
import { LENSES, WEEK_LABELS, weekName, metricsAt, legendFor, lensText, filterCount, filtersActive } from './lens.js';
import { L, sectorPath } from './layout.js';

const KIND = { root: '회사', hq: '본부', div: '부문', team: '팀', person: '사람', task: '업무' };

/* ---------- 팝오버 ---------- */
let openPop = null;
export function popover(anchor, content, { align = 'left', width } = {}) {
  closePopover();
  const pop = el('div', { class: 'pop', role: 'dialog' }, content);
  if (width) pop.style.width = width + 'px';
  document.body.append(pop);
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = align === 'right' ? r.right - pw : r.left;
  x = Math.max(8, Math.min(window.innerWidth - pw - 8, x));
  let y = r.bottom + 6;
  if (y + ph > window.innerHeight - 8) y = Math.max(8, r.top - ph - 6);
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
  const onDoc = e => { if (!pop.contains(e.target) && !anchor.contains(e.target)) closePopover(); };
  const onKey = e => { if (e.key === 'Escape') { closePopover(); anchor.focus(); e.stopPropagation(); } };
  setTimeout(() => { document.addEventListener('pointerdown', onDoc, true); document.addEventListener('keydown', onKey, true); });
  openPop = { pop, onDoc, onKey, anchor };
  anchor.setAttribute('aria-expanded', 'true');
  const first = pop.querySelector('button, input, [tabindex]');
  if (first) first.focus();
  return pop;
}
export function closePopover() {
  if (!openPop) return;
  document.removeEventListener('pointerdown', openPop.onDoc, true);
  document.removeEventListener('keydown', openPop.onKey, true);
  openPop.anchor.setAttribute('aria-expanded', 'false');
  openPop.pop.remove();
  openPop = null;
}

/* ---------- 왼쪽 레일 ---------- */
export function initRail() {
  const items = [['home', '홈'], ['atlas', 'Atlas'], ['inbox', 'Inbox'], ['doc', '문서'], ['book', '사전'], ['studio', 'Studio'], ['gear', '설정']];
  const nav = $('rail-nav');
  items.forEach(([ic, label]) => {
    const b = el('a', { class: 'rail-item' + (ic === 'atlas' ? ' is-active' : ''), href: '#', 'aria-current': ic === 'atlas' ? 'page' : null, onclick: e => e.preventDefault() }, icon(ic), el('span', { text: label }));
    nav.append(b);
  });
}

/* ---------- 위 막대 ---------- */
export function initTopbar(store, actions) {
  const { state, org } = store;
  const crumbs = $('crumbs');
  const lensSeg = $('lens-seg');
  const viewSeg = $('view-seg');
  LENSES.forEach(l => lensSeg.append(el('button', { type: 'button', class: 'seg-btn', dataset: { lens: l.id }, 'aria-pressed': String(state.lens === l.id), title: l.desc, onclick: () => store.setLens(l.id) }, l.label)));
  [['3d', 'cube', '입체'], ['top', 'top', '위에서'], ['table', 'table', '표']].forEach(([id, ic, label]) => {
    viewSeg.append(el('button', { type: 'button', class: 'seg-btn', dataset: { view: id }, 'aria-pressed': String(state.view === id), onclick: () => store.setView(id) }, icon(ic, 14), el('span', { text: label })));
  });
  $('btn-search').addEventListener('click', () => store.setModal('palette'));
  $('btn-search').querySelector('kbd').textContent = MOD;
  $('btn-filter').addEventListener('click', e => actions.openFilters(e.currentTarget));
  $('btn-time').addEventListener('click', () => store.toggleTime());
  $('btn-report').addEventListener('click', () => store.setModal('report'));
  $('btn-reset').addEventListener('click', () => actions.resetView());
  $('btn-rotate').addEventListener('click', () => store.setAutoRotate(!state.autoRotate));
  $('btn-keys').addEventListener('click', () => store.setModal('shortcuts'));
  $('btn-panel').addEventListener('click', () => store.setPanelOpen(!state.panelOpen));
  $('btn-back').addEventListener('click', () => store.back());
  $('btn-fwd').addEventListener('click', () => store.forward());
  $('btn-compare').addEventListener('click', () => store.setModal('compare'));

  function renderCrumbs() {
    clear(crumbs);
    const full = pathOf(state.focus);
    const hidden = full.length > 3 ? full.slice(1, full.length - 2) : [];
    const path = hidden.length ? [full[0], null].concat(full.slice(full.length - 2)) : full;
    path.forEach((n, i) => {
      if (i) crumbs.append(el('span', { class: 'crumb-sep', 'aria-hidden': 'true' }, icon('chev', 12)));
      if (n && n.kind === 'root' && full.length >= 3) {
        crumbs.append(el('button', { type: 'button', class: 'crumb-home', title: n.name, 'aria-label': `${n.name}(회사 전체)`, onclick: () => store.go(n) }, icon('home', 15)));
        return;
      }
      if (!n) {
        const more = el('button', { type: 'button', class: 'crumb-more', 'aria-label': '가운데 단계 펼치기', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon('more', 14));
        more.addEventListener('click', () => {
          const list = el('div', { class: 'menu', role: 'menu' });
          hidden.forEach(h => list.append(el('button', { type: 'button', class: 'menu-item', role: 'menuitem', onclick: () => { closePopover(); store.go(h); } }, el('span', { class: 'menu-name', text: h.name }), el('span', { class: 'menu-meta', text: KIND[h.kind] }))));
          popover(more, list, { width: 220 });
        });
        crumbs.append(more);
        return;
      }
      const last = i === path.length - 1;
      const wrap = el('span', 'crumb');
      const b = el('button', { type: 'button', class: 'crumb-btn', 'aria-current': last ? 'location' : null, onclick: () => store.go(n) }, n.name);
      wrap.append(b);
      const parent = n.kind === 'root' ? null : n.parent;
      if (parent) {
        const dd = el('button', { type: 'button', class: 'crumb-dd', 'aria-label': `${KIND[n.kind]} 바꾸기`, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon('chevD', 12));
        dd.addEventListener('click', () => {
          const list = el('div', { class: 'menu', role: 'menu' });
          parent.children.forEach(sib => {
            const m = metricsAt(sib, state.week);
            const it = el('button', { type: 'button', class: 'menu-item' + (sib === n ? ' is-current' : ''), role: 'menuitem', onclick: () => { closePopover(); store.go(sib); } },
              el('span', { class: 'menu-name', text: sib.name }),
              el('span', { class: 'menu-meta mono' }, `${fmt(m.people)}명`, m.blocked ? el('span', { class: 'blk', text: ` · 막힘 ${m.blocked}` }) : null));
            it.addEventListener('pointerenter', () => store.hover(sib));
            it.addEventListener('pointerleave', () => store.hover(null));
            list.append(it);
          });
          popover(dd, list, { width: 260 });
        });
        wrap.append(dd);
      }
      crumbs.append(wrap);
    });
    $('btn-back').disabled = !state.back.length;
    $('btn-fwd').disabled = !state.forward.length;
  }
  function renderControls() {
    lensSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lens === state.lens)));
    viewSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
    const n = filterCount(state.filters);
    const fb = $('btn-filter');
    fb.classList.toggle('is-on', n > 0);
    fb.querySelector('.badge').textContent = n ? String(n) : '';
    fb.querySelector('.badge').hidden = !n;
    $('btn-time').classList.toggle('is-on', state.timeOpen);
    $('btn-time').setAttribute('aria-pressed', String(state.timeOpen));
    $('btn-rotate').classList.toggle('is-on', state.autoRotate);
    $('btn-rotate').setAttribute('aria-pressed', String(state.autoRotate));
    $('btn-panel').setAttribute('aria-pressed', String(state.panelOpen));
    const cb = $('btn-compare');
    cb.hidden = state.pins.length < 2;
  }
  store.subscribe((s, ch) => {
    if (ch.has('focus') || ch.has('nav')) renderCrumbs();
    if (ch.has('lens') || ch.has('view') || ch.has('filters') || ch.has('time') || ch.has('autoRotate') || ch.has('panelOpen') || ch.has('pins')) renderControls();
  });
  renderCrumbs(); renderControls();
}

/* ---------- 통계 칩 ---------- */
export function initStats(store, getMatcher) {
  const box = $('stats');
  function render() {
    const { state } = store;
    clear(box);
    const f = state.focus;
    const m = metricsAt(f, state.week);
    const prev = state.week > 0 ? metricsAt(f, state.week - 1) : null;
    const chip = (label, value, cls, delta) => {
      const c = el('span', { class: 'stat-chip ' + (cls || '') }, el('span', { class: 'stat-l', text: label }), el('b', { class: 'mono', text: value }));
      if (delta != null && delta !== 0 && state.timeOpen) c.append(el('span', { class: 'stat-d mono ' + (delta > 0 ? 'up' : 'down'), text: signed(delta) }));
      return c;
    };
    if (f.kind === 'root') { box.append(chip('본부', String(f.hqs)), chip('부문', String(f.divs))); }
    if (f.kind === 'hq') box.append(chip('부문', String(f.children.length)));
    if (f.kind !== 'team') box.append(chip('팀', String(f.teams)));
    box.append(chip('사람', fmt(m.people), '', prev ? m.people - prev.people : null));
    box.append(chip('진행 중', fmt(m.running), 'run', prev ? m.running - prev.running : null));
    box.append(chip('열린 업무', fmt(m.open), '', prev ? m.open - prev.open : null));
    box.append(chip('막힘', fmt(m.blocked), m.blocked ? 'blk' : '', prev ? m.blocked - prev.blocked : null));
    if (state.timeOpen) box.append(el('span', { class: 'stat-chip time', text: `${weekName(state.week)} 시점` }));
    const mt = getMatcher();
    if (mt.active) box.append(el('button', { type: 'button', class: 'stat-chip match', onclick: () => store.clearFilters() }, icon('filter', 12), el('span', { text: `필터 일치 ${fmt(mt.count)}명` }), icon('x', 12)));
  }
  store.subscribe((s, ch) => { if (['focus', 'week', 'time', 'filters', 'data'].some(k => ch.has(k))) render(); });
  render();
}

/* ---------- 3D 위 이름표 ---------- */
export class Labels {
  constructor(store, scene, layout, host) {
    this.store = store; this.scene = scene; this.layout = layout; this.host = host;
    this.items = [];
    this.pool = new Map();
    const org = store.org;
    // 고정 이름표: 회사·본부·부문·팀
    const add = (node, kind, lift, prio) => {
      const s = layout.sector(node);
      this.items.push({ node, kind, x: s.center.x, z: s.center.z, lift, prio, w: 0, h: 0 });
    };
    add(org.root, 'root', 1.55, 100);
    org.hqs.forEach(h => add(h, 'hq', 1.35, 80));
    org.divs.forEach(d => add(d, 'div', 0.75, 60));
    org.teams.forEach(t => add(t, 'team', 0.24, 40));
    this.itemsByNode = new Map(this.items.map(it => [it.node, it]));
    this.personEls = new Map();
    this.pinEls = [];
    this.measure = document.createElement('canvas').getContext('2d');
    this.dirtyText = true;
    store.subscribe((s, ch) => {
      if (['lens', 'week', 'data', 'focus', 'filters', 'selected', 'hover', 'pins', 'view'].some(k => ch.has(k))) { this.dirtyText = true; this.update({ moved: true }); }
    });
  }
  labelFor(it) {
    if (!it.el) {
      const b = el('button', { type: 'button', class: `lbl lbl-${it.kind}`, tabindex: '-1' });
      b.append(el('span', { class: 'lbl-name' }), el('span', { class: 'lbl-meta mono' }));
      b.addEventListener('click', e => { e.stopPropagation(); this.store.select(it.node); });
      b.addEventListener('dblclick', e => { e.stopPropagation(); this.store.go(it.node); });
      b.addEventListener('pointerenter', () => this.store.hover(it.node));
      b.addEventListener('pointerleave', () => this.store.hover(null));
      b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if (this.onContext) this.onContext(it.node, e.clientX, e.clientY); });
      b.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.store.go(it.node); } });
      this.host.append(b);
      it.el = b;
    }
    return it.el;
  }
  // 이번 카메라 위치에서 어떤 이름표를 보여줄지 정하고 자리를 잡는다
  update(info) {
    const { state } = this.store;
    const scene = this.scene;
    if (state.view === 'table') { this.host.hidden = true; return; }
    this.host.hidden = false;
    const focus = state.focus, sel = state.selected, hov = state.hover;
    const focusPath = new Set(pathOf(focus));
    const selUnit = unitOf(sel), hovUnit = hov ? unitOf(hov) : null;
    const matcher = this.matcher ? this.matcher() : { active: false, unit: () => true, person: () => true };
    const cam = scene.camera.position;
    const W = scene.width, H = scene.height;
    const placed = [];
    const overlaps = b => placed.some(a => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    const cands = [];
    const near = (x, z) => Math.hypot(cam.x - x, cam.y - 1, cam.z - z);

    this.items.forEach(it => {
      const n = it.node;
      const d = near(it.x, it.z);
      const onPath = focusPath.has(n);
      if (n === focus && n.kind !== 'root') return;
      if (state.pins.includes(n)) return;
      let show = false;
      if (it.kind === 'root') show = focus.kind === 'root' && d > 26;
      else if (it.kind === 'hq') show = focus.kind === 'root' || d < 40;
      else if (it.kind === 'div') show = onPath || (focus.kind === 'hq' && n.parent === focus) || (d < 22 && focus.kind !== 'root') || d < 15;
      else if (it.kind === 'team') show = onPath || (focus.kind === 'div' && n.parent === focus) || (focus.kind === 'hq' && n.parent.parent === focus) || (focus.kind === 'team' && n.parent === focus.parent) || d < 11 || n === selUnit || n === hovUnit;
      if (matcher.active && !matcher.unit(n) && n !== selUnit && n !== hovUnit) show = false;
      if (!show) return;
      const rec = scene.units.get(n);
      const topY = rec.sector.y0 + rec.height + rec.lift;
      // 감싼 조직 바로 아래 단계는 바깥쪽(카메라 쪽) 끝에 이름표를 둔다: 안쪽보다 서로 멀어 겹치지 않는다
      let ax = it.x, az = it.z;
      if (n.parent === focus && (it.kind === 'div' || it.kind === 'hq') && focus.kind !== 'root') {
        const s = rec.sector; const rr = s.r1 - 0.7;
        ax = rr * Math.cos(s.mid); az = rr * Math.sin(s.mid);
      }
      const p = scene.project(ax, topY + it.lift, az);
      const base = scene.project(ax, topY, az);
      if (!p.visible || p.depth > 1) return;
      it.px = p.x; it.py = p.y; it.lead = Math.max(0, base.y - p.y);
      let prio = it.prio + (onPath ? 30 : 0) + (n === selUnit ? 50 : 0) + (n === hovUnit ? 45 : 0) - d * 0.3 + (focus.kind !== 'root' && n.parent === focus ? 25 : 0);
      cands.push({ it, prio, sel: n === selUnit, hov: n === hovUnit, dim: matcher.active && !matcher.unit(n), depth: p.depth });
    });
    cands.sort((a, b) => b.prio - a.prio);
    const used = new Set();
    cands.forEach(c => {
      const it = c.it;
      const b = this.labelFor(it);
      if (this.dirtyText || !it.text) {
        const m = metricsAt(it.node, state.week);
        const meta = it.kind === 'root' ? `${fmt(m.people)}명` : lensText(state.lens, it.node, state.week);
        b.firstChild.textContent = it.node.name;
        b.lastChild.textContent = meta;
        it.text = it.node.name + meta;
        it.w = 0;
      }
      if (!it.w) { b.hidden = false; it.w = b.offsetWidth || 60; it.h = b.offsetHeight || 22; }
      let box = [it.px - it.w / 2 - 3, it.py - it.h - 2, it.px + it.w / 2 + 3, it.py + 2];
      if (box[2] < 0 || box[0] > W || box[3] < 0 || box[1] > H) { b.hidden = true; return; }
      // 겹치면 위로 한두 칸 밀어 본다(본부·부문만). 그래도 안 되면 숨긴다
      let dy = 0;
      if (!c.sel && (overlaps(box) || box[1] < 48)) {
        const step = it.h + 4;
        const tries = it.kind === 'team' ? [] : [-step, -2 * step, step];
        let ok = false;
        for (const t of tries) {
          const bb = [box[0], box[1] + t, box[2], box[3] + t];
          if (bb[1] >= 48 && bb[3] <= H && !overlaps(bb)) { box = bb; dy = t; ok = true; break; }
        }
        if (!ok) { b.hidden = true; return; }
      }
      placed.push(box);
      used.add(it);
      b.hidden = false;
      b.style.transform = `translate3d(${it.px.toFixed(1)}px, ${(it.py + dy).toFixed(1)}px, 0) translate(-50%, -100%)`;
      b.style.setProperty('--lead', (it.lead - dy).toFixed(0) + 'px');
      b.style.zIndex = String(Math.round((1 - c.depth) * 1000) + (c.sel ? 2000 : 0));
      b.classList.toggle('is-sel', c.sel);
      b.classList.toggle('is-hov', c.hov);
      b.classList.toggle('is-path', focusPath.has(it.node));
      b.classList.toggle('is-out', focus.kind !== 'root' && !isWithin(it.node, focus) && !focusPath.has(it.node));
      b.classList.toggle('is-dim', c.dim);
      b.tabIndex = c.sel || focusPath.has(it.node) ? 0 : -1;
    });
    this.items.forEach(it => { if (it.el && !used.has(it)) it.el.hidden = true; });
    this.dirtyText = false;

    // 사람 이름표: 감싼 팀·고른 팀·올린 팀만
    const teams = new Set();
    [focus, selUnit, hovUnit].forEach(u => { if (u && u.kind === 'team') teams.add(u); });
    if (hov && hov.kind === 'person' && hov.unit.kind === 'team') teams.add(hov.unit);
    const wantPeople = [];
    teams.forEach(t => {
      const rec = scene.units.get(t);
      const near2 = near(rec.sector.center.x, rec.sector.center.z);
      if (near2 > 14 && t !== hovUnit && t !== selUnit) return;
      t.members.forEach(m => wantPeople.push(m));
    });
    // 조직장은 초점 안에 있으면 표시
    [focus].forEach(u => { if (u && u.head && u.kind !== 'root') wantPeople.push(u.head); });
    if (hov && hov.kind === 'person') wantPeople.push(hov);
    if (sel && sel.kind === 'person') wantPeople.push(sel);
    const seen = new Set();
    const keep = new Set();
    wantPeople.forEach(p => {
      if (seen.has(p)) return; seen.add(p);
      const at = this.layout.personAt(p);
      let y0 = at.y0;
      if (p.unit.kind === 'team') { const rec = scene.units.get(p.unit); y0 = rec.sector.y0 + rec.height + rec.lift; }
      const pr = scene.project(at.x, y0 + at.h + 0.12, at.z);
      if (!pr.visible) return;
      let e = this.personEls.get(p);
      if (!e) {
        e = el('button', { type: 'button', class: 'lbl lbl-person', tabindex: '-1' }, el('span', { class: 'lbl-name', text: p.name }), el('span', { class: 'lbl-meta mono' }));
        e.addEventListener('click', ev => { ev.stopPropagation(); this.store.select(p); });
        e.addEventListener('dblclick', ev => { ev.stopPropagation(); this.store.go(p); });
        e.addEventListener('pointerenter', () => this.store.hover(p));
        e.addEventListener('pointerleave', () => this.store.hover(null));
        e.addEventListener('contextmenu', ev => { ev.preventDefault(); ev.stopPropagation(); if (this.onContext) this.onContext(p, ev.clientX, ev.clientY); });
        this.host.append(e);
        this.personEls.set(p, e);
      }
      const isSel = sel === p, isHov = hov === p;
      const meta = isHead(p) ? p.title : p.role === 'lead' ? `팀장${p.blocked ? ` · 막힘 ${p.blocked}` : ''}` : (p.blocked ? `막힘 ${p.blocked}` : p.running ? '진행 중' : '');
      e.lastChild.textContent = meta;
      e.lastChild.hidden = !meta;
      e.hidden = false;
      e.classList.toggle('is-sel', isSel); e.classList.toggle('is-hov', isHov);
      e.classList.toggle('is-blk', p.blocked > 0 && state.lens === 'blocked');
      e.classList.toggle('is-out', focus.kind === 'team' && p.unit !== focus);
      e.classList.toggle('is-dim', matcher.active && !matcher.person(p));
      const w = e.offsetWidth || 50, h = e.offsetHeight || 18;
      const box = [pr.x - w / 2 - 2, pr.y - h - 1, pr.x + w / 2 + 2, pr.y + 1];
      if (!isSel && !isHov && (overlaps(box) || box[1] < 48)) { e.hidden = true; return; }
      placed.push(box);
      e.hidden = false;
      e.style.transform = `translate3d(${pr.x.toFixed(1)}px, ${pr.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      e.style.zIndex = String(Math.round((1 - pr.depth) * 1000) + (isSel || isHov ? 2500 : 500));
      e.tabIndex = isSel ? 0 : -1;
      keep.add(p);
    });
    this.personEls.forEach((e, p) => { if (!keep.has(p)) { e.hidden = true; if (this.personEls.size > 160) { e.remove(); this.personEls.delete(p); } } });

    // 핀한 조직: 핀 머리 위에 작은 꼬리표
    const pins = scene.pinAnchors || [];
    pins.forEach((pa, i) => {
      let e = this.pinEls[i];
      if (!e) {
        e = el('button', { type: 'button', class: 'lbl lbl-pin' }, icon('pin', 12), el('span', { class: 'lbl-name' }));
        e.addEventListener('click', ev => { ev.stopPropagation(); this.store.select(pa.unit); });
        this.host.append(e); this.pinEls[i] = e;
      }
      e.dataset.unit = pa.unit.id;
      const pr = scene.project(pa.pos.x, pa.pos.y + 0.15, pa.pos.z);
      e.hidden = !pr.visible;
      e.lastChild.textContent = `${pa.unit.name}`;
      e.style.transform = `translate3d(${pr.x.toFixed(1)}px, ${pr.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      e.style.zIndex = '3000';
    });
    for (let i = pins.length; i < this.pinEls.length; i++) this.pinEls[i].hidden = true;
  }
}

/* ---------- 미니맵 ---------- */
export class Minimap {
  constructor(store, scene, layout, host) {
    this.store = store; this.scene = scene;
    const S = 66 / L.BASE_R;
    const svgEl = svg('svg', { viewBox: '-72 -72 144 144', class: 'mm', role: 'img', 'aria-label': '미니맵' });
    const clipId = 'mmclip' + Math.random().toString(36).slice(2, 7);
    svgEl.append(svg('defs', {}, svg('clipPath', { id: clipId }, svg('circle', { cx: 0, cy: 0, r: L.BASE_R * S + 3 }))));
    svgEl.append(svg('circle', { cx: 0, cy: 0, r: L.BASE_R * S, class: 'mm-base' }));
    this.paths = new Map();
    store.org.hqs.forEach(h => {
      const p = svg('path', { d: sectorPath(layout.sector(h), S), class: 'mm-hq' });
      p.addEventListener('click', e => { e.stopPropagation(); store.go(h); });
      svgEl.append(p);
      this.paths.set(h, p);
    });
    this.foot = svg('polygon', { class: 'mm-foot', points: '', 'clip-path': `url(#${clipId})` });
    svgEl.append(this.foot);
    svgEl.addEventListener('click', e => {
      const r = svgEl.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width * 144 - 72) / S, z = ((e.clientY - r.top) / r.height * 144 - 72) / S;
      if (this.onJump) this.onJump(x, z);
    });
    host.append(svgEl);
    store.subscribe((s, ch) => { if (ch.has('focus') || ch.has('hover') || ch.has('selected')) this.paint(); });
    this.S = S;
    this.paint();
  }
  paint() {
    const { state } = this.store;
    const path = pathOf(state.focus);
    const hq = path.find(n => n.kind === 'hq');
    const hovHq = state.hover ? pathOf(state.hover).find(n => n.kind === 'hq') : null;
    this.paths.forEach((p, h) => { p.classList.toggle('is-focus', h === hq); p.classList.toggle('is-hov', h === hovHq); });
  }
  update() {
    const fp = this.scene.footprint();
    if (!fp) { this.foot.setAttribute('points', ''); return; }
    this.foot.setAttribute('points', fp.map(p => `${(p.x * this.S).toFixed(1)},${(p.z * this.S).toFixed(1)}`).join(' '));
  }
}

/* ---------- 범례 · 힌트 ---------- */
export function initLegend(store) {
  const box = $('legend');
  function render() {
    const { state } = store;
    clear(box);
    const lg = legendFor(state.lens);
    box.append(el('div', { class: 'lg-title', text: lg.title }));
    if (lg.from) {
      const ramp = el('div', 'lg-ramp'); ramp.style.background = `linear-gradient(90deg, ${lg.from}, ${lg.to})`;
      const ticks = el('div', 'lg-ticks', ...lg.ticks.map(t => el('span', { text: t })));
      box.append(ramp, ticks);
    }
    box.append(el('div', { class: 'lg-note', text: lg.note }));
  }
  store.subscribe((s, ch) => { if (ch.has('lens')) render(); });
  render();
}
export function initHint(store) {
  const h = $('hint');
  const texts = {
    '3d': '끌어서 돌리기 · 스크롤로 확대 · 두 번 눌러 들어가기 · Esc로 한 단계 위로',
    top: '위에서 본 지도 · 끌어서 돌리기 · 두 번 눌러 들어가기',
    table: '열 제목을 눌러 정렬 · 행을 누르면 오른쪽에 자세히',
  };
  const render = () => { h.textContent = texts[store.state.view] || texts['3d']; };
  store.subscribe((s, ch) => { if (ch.has('view')) render(); });
  render();
}

/* ---------- 시간축 ---------- */
export function initTimebar(store) {
  const bar = $('timebar');
  const range = $('week-range');
  const label = $('week-label');
  const play = $('btn-play');
  let timer = null;
  range.addEventListener('input', () => store.setWeek(+range.value));
  play.addEventListener('click', () => store.setPlaying(!store.state.playing));
  const ticks = $('week-ticks');
  WEEK_LABELS.forEach((w, i) => ticks.append(el('button', { type: 'button', class: 'tick', onclick: () => store.setWeek(i) }, el('i'), el('span', { text: w }))));
  function render() {
    const { state } = store;
    bar.hidden = !state.timeOpen;
    range.value = String(state.week);
    label.textContent = `${weekName(state.week)} · ${WEEK_LABELS[state.week]} 주`;
    ticks.querySelectorAll('.tick').forEach((t, i) => t.classList.toggle('is-on', i === state.week));
    clear(play); play.append(icon(state.playing ? 'pause' : 'play', 14)); play.setAttribute('aria-label', state.playing ? '멈춤' : '재생');
    if (state.playing && !timer) {
      timer = setInterval(() => { const w = store.state.week; if (w >= 7) { store.setWeek(0); } else store.setWeek(w + 1); }, 900);
    } else if (!state.playing && timer) { clearInterval(timer); timer = null; }
  }
  store.subscribe((s, ch) => { if (ch.has('time') || ch.has('week')) render(); });
  render();
}

/* ---------- 말풍선(호버 카드) ---------- */
export function initHoverCard(store, stage) {
  const card = $('hovercard');
  let timer = null, pos = { x: 0, y: 0 };
  function fill(n) {
    clear(card);
    const { state } = store;
    if (n.kind === 'person') {
      card.append(el('div', 'hc-head', avatar(n), el('div', 'hc-t', el('b', { text: n.name }), el('span', { class: 'hc-sub', text: `${n.title} · ${n.unit.kind === 'root' ? '회사' : n.unit.name}` }))));
      if (n.tasks.length) {
        const ul = el('ul', 'hc-tasks');
        n.tasks.slice(0, 3).forEach(t => ul.append(el('li', { class: 't-' + t.state }, el('i', { class: 'dot' }), el('span', { text: t.title }))));
        if (n.tasks.length > 3) ul.append(el('li', { class: 'more', text: `외 ${n.tasks.length - 3}건` }));
        card.append(ul);
      } else if (!isHead(n)) card.append(el('div', { class: 'hc-sub', text: '열린 업무 없음' }));
      return;
    }
    const m = metricsAt(n, state.week);
    card.append(el('div', 'hc-head', el('div', 'hc-t', el('span', { class: 'hc-kind', text: KIND[n.kind] }), el('b', { text: n.name }), n.head ? el('span', { class: 'hc-sub', text: `${n.head.name} ${n.head.title}` }) : null)));
    const row = el('div', 'hc-kpis');
    [['사람', fmt(m.people)], ['열린 업무', fmt(m.open)], ['진행 중', fmt(m.running)], ['막힘', fmt(m.blocked)]].forEach(([l, v], i) => row.append(el('span', { class: 'hc-kpi' + (i === 3 && m.blocked ? ' blk' : '') }, el('b', { class: 'mono', text: v }), el('span', { text: l }))));
    card.append(row);
    card.append(el('div', { class: 'hc-foot', text: '두 번 눌러 들어가기 · 우클릭으로 더 보기' }));
  }
  function place() {
    const r = stage.getBoundingClientRect();
    const w = card.offsetWidth, h = card.offsetHeight;
    let x = pos.x + 16, y = pos.y + 18;
    if (x + w > r.width - 12) x = pos.x - w - 14;
    if (y + h > r.height - 12) y = pos.y - h - 14;
    card.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
  }
  return {
    move(x, y) { pos = { x, y }; if (!card.hidden) place(); },
    show(node) {
      clearTimeout(timer);
      if (!node) { card.hidden = true; return; }
      timer = setTimeout(() => { fill(node); card.hidden = false; place(); }, card.hidden ? 260 : 60);
    },
    hide() { clearTimeout(timer); card.hidden = true; },
  };
}

/* ---------- 우클릭 메뉴 ---------- */
export function contextMenu(store, node, x, y, actions, exact = null) {
  closePopover();
  const unit = unitOf(node);
  const items = [];
  const add = (label, fn, ic, disabled) => items.push({ label, fn, ic, disabled });
  if (exact && exact !== node) add(`${exact.name}(으)로 바로 가기`, () => store.go(exact), exact.kind === 'person' ? 'user' : 'enter');
  if (node.kind === 'person') {
    add(`${node.name} 자세히`, () => store.go(node), 'user');
    add(`${node.unit.name}(으)로 들어가기`, () => store.go(node.unit), 'enter');
  } else {
    add('들어가기', () => store.go(node), 'enter', node.kind === 'root');
    add(store.state.pins.includes(unit) ? '핀 빼기' : '핀하기', () => store.togglePin(unit), 'pin', node.kind === 'root');
    add('표로 보기', () => { store.go(node); store.setView('table'); }, 'table');
    add('막힘만 보기', () => { store.setLens('blocked'); store.setFilters({ states: ['blocked'] }); store.go(node); }, 'blocked');
  }
  add('링크 복사', () => actions.copyLink(node), 'link');
  const menu = el('div', { class: 'menu ctx', role: 'menu' });
  menu.append(el('div', { class: 'menu-title', text: node.name }));
  items.forEach(it => menu.append(el('button', { type: 'button', class: 'menu-item', role: 'menuitem', disabled: it.disabled, onclick: () => { closePopover(); it.fn(); } }, icon(it.ic, 14), el('span', { class: 'menu-name', text: it.label }))));
  const anchor = el('span', { style: `position:fixed;left:${x}px;top:${y}px;width:1px;height:1px;` });
  document.body.append(anchor);
  const pop = popover(anchor, menu, { width: 220 });
  const obs = new MutationObserver(() => { if (!document.body.contains(pop)) { anchor.remove(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
}

/* ---------- 필터 팝오버 ---------- */
export function openFilters(store, anchor) {
  const { state, org } = store;
  const f = state.filters;
  const box = el('div', 'filters');
  const group = (title, kids) => el('div', 'fgroup', el('div', { class: 'fg-title', text: title }), ...kids);
  const check = (label, on, fn, extra) => {
    const id = 'f' + Math.random().toString(36).slice(2, 8);
    const input = el('input', { type: 'checkbox', id, checked: on || null, onchange: e => fn(e.target.checked) });
    return el('label', { class: 'fchk', for: id }, input, el('span', { class: 'fchk-box' }, icon('check', 11)), el('span', { text: label }), extra ? el('span', { class: 'fchk-n mono', text: extra }) : null);
  };
  const toggle = (arr, v, on) => (on ? Array.from(new Set(arr.concat([v]))) : arr.filter(x => x !== v));
  const blockedN = org.people.filter(p => p.blocked).length, runN = org.people.filter(p => p.running).length, idleN = org.people.filter(p => !p.open && !isHead(p)).length;
  box.append(group('상태', [
    check('막힌 업무가 있는 사람', f.states.includes('blocked'), on => store.setFilters({ states: toggle(store.state.filters.states, 'blocked', on) }), fmt(blockedN)),
    check('지금 진행 중', f.states.includes('running'), on => store.setFilters({ states: toggle(store.state.filters.states, 'running', on) }), fmt(runN)),
    check('열린 업무 없음', f.states.includes('idle'), on => store.setFilters({ states: toggle(store.state.filters.states, 'idle', on) }), fmt(idleN)),
  ]));
  box.append(group('역할', [
    check('조직장(대표·본부장·부문장)', f.roles.includes('head'), on => store.setFilters({ roles: toggle(store.state.filters.roles, 'head', on) })),
    check('팀장', f.roles.includes('lead'), on => store.setFilters({ roles: toggle(store.state.filters.roles, 'lead', on) })),
    check('팀원', f.roles.includes('member'), on => store.setFilters({ roles: toggle(store.state.filters.roles, 'member', on) })),
  ]));
  const min = el('div', 'fmin');
  const minVal = el('b', { class: 'mono', text: String(f.minOpen) });
  min.append(el('span', { text: '열린 업무 최소' }), el('button', { type: 'button', class: 'mini', 'aria-label': '줄이기', onclick: () => { store.setFilters({ minOpen: Math.max(0, store.state.filters.minOpen - 1) }); minVal.textContent = String(store.state.filters.minOpen); } }, icon('minus', 12)), minVal, el('button', { type: 'button', class: 'mini', 'aria-label': '늘리기', onclick: () => { store.setFilters({ minOpen: Math.min(7, store.state.filters.minOpen + 1) }); minVal.textContent = String(store.state.filters.minOpen); } }, icon('plus', 12)));
  box.append(group('업무량', [min]));
  const hqWrap = el('div', 'fhqs');
  org.hqs.forEach(h => hqWrap.append(check(h.name, f.hqs.includes(h.id), on => store.setFilters({ hqs: toggle(store.state.filters.hqs, h.id, on) }))));
  box.append(group('본부', [hqWrap]));
  const presets = el('div', 'fpresets',
    el('span', { class: 'fg-title', text: '저장된 보기' }),
    el('button', { type: 'button', class: 'chip', onclick: () => { store.setFilters({ states: ['blocked'], roles: [], hqs: [], minOpen: 0 }); store.setLens('blocked'); closePopover(); } }, '막힌 사람만'),
    el('button', { type: 'button', class: 'chip', onclick: () => { store.setFilters({ states: [], roles: ['member'], hqs: [], minOpen: 4 }); store.setLens('load'); closePopover(); } }, '업무 4건 이상'),
    el('button', { type: 'button', class: 'chip', onclick: () => { store.setFilters({ states: ['running'], roles: [], hqs: [], minOpen: 0 }); closePopover(); } }, '지금 돌아가는 일'),
  );
  box.append(presets);
  box.append(el('div', 'factions', el('button', { type: 'button', class: 'btn ghost', onclick: () => { store.clearFilters(); closePopover(); } }, '모두 지우기'), el('button', { type: 'button', class: 'btn', onclick: () => closePopover() }, '닫기')));
  popover(anchor, box, { align: 'right', width: 320 });
}

/* ---------- 토스트 ---------- */
export function initToasts(store) {
  const host = $('toasts');
  store.subscribe((s, ch) => {
    if (!ch.has('toasts')) return;
    clear(host);
    s.toasts.forEach(t => {
      const e = el('div', { class: 'toast', role: 'status' }, el('span', { text: t.text }));
      if (t.undo) e.append(el('button', { type: 'button', class: 'toast-undo', onclick: () => { store.dismissToast(t); store.undo(); } }, '되돌리기'));
      host.append(e);
    });
  });
}

/* ---------- 단축키 안내 ---------- */
export function shortcutsSheet(store) {
  const rows = [
    [`${MOD}K`, '검색과 명령'], ['Enter', '고른 곳으로 들어가기'], ['Esc / ⌫', '한 단계 위로'], ['← →', '옆 조직으로'], ['↑ ↓', '위·아래 단계로'],
    [`${MOD}[ ${MOD}]`, '뒤로 · 앞으로'], ['1 2 3', '렌즈: 기본 · 업무량 · 막힘'], ['W', '위에서 보기'], ['T', '표 보기'], ['F', '지금 조직에 맞추기'], ['R', '시점 초기화'],
    ['Space', '자동 회전'], ['P', '핀하기'], ['C', '핀 비교'], ['H', '시간축'], ['G', '이번 주 보고'], [`${MOD}Z`, '되돌리기'], ['?', '이 안내'],
  ];
  const box = el('div', 'sheet-body keys');
  rows.forEach(([k, d]) => box.append(el('div', 'key-row', kbd(k.split(' ')), el('span', { text: d }))));
  return { title: '단축키', body: box, width: 520 };
}

/* ---------- 모달 껍데기 ---------- */
export function openSheet(host, { title, body, width = 720, onClose, kind = 'sheet' }) {
  clear(host);
  const dlg = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const box = el('div', { class: kind, style: `max-width:${width}px` });
  const head = el('div', 'sheet-head', el('h2', { text: title }), el('button', { type: 'button', class: 'iconbtn', 'aria-label': '닫기', onclick: () => onClose() }, icon('x')));
  box.append(head, body);
  dlg.append(box);
  dlg.addEventListener('pointerdown', e => { if (e.target === dlg) onClose(); });
  host.append(dlg);
  box.tabIndex = -1;
  box.focus({ preventScroll: true });
  return dlg;
}
export { KIND, F };
