/* Atlas 시안 — 모든 시안이 함께 쓰는 것: 색, 렌즈, 선택 상태, 경로 표시, 오른쪽 패널, 말풍선, 캔버스 도우미 */
(function (global) {
  'use strict';
  const D = global.AtlasData;
  const A = global.Atlas = { concepts: {} };
  const reduceMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  A.reduceMotion = reduceMotion;

  /* ---------- 색 ---------- */
  const C = A.C = {
    space: '#070A11', space2: '#0C111B',
    ink: '#E9EEF6', ink2: '#A6B0C3', ink3: '#7F8AA1',
    line: 'rgba(150,172,214,0.16)', line2: 'rgba(150,172,214,0.30)',
    head: '#F4F7FB', lead: '#DCE3EE', member: '#A3AFC4',
    dim: '#2E3748', dimHead: '#566078',
    critical: '#d03b3b', warning: '#fab219',
    // 업무량: 한 색상(파랑), 어두운 배경이라 많을수록 밝다
    seq: ['#2E3748', '#1c5cab', '#2a78d6', '#5598e7', '#86b6ef', '#cde2fb'],
  };
  const isHead = p => p.role === 'ceo' || p.role === 'hqHead' || p.role === 'divHead';
  A.isHead = isHead;

  A.personColor = function (p, lens) {
    if (lens === 'load') return isHead(p) ? '#6F7A90' : C.seq[Math.min(p.open, 5)];
    if (lens === 'blocked') return p.blocked > 0 ? C.critical : (isHead(p) ? C.dimHead : C.dim);
    return isHead(p) ? C.head : p.role === 'lead' ? C.lead : C.member;
  };
  // 조직 단위의 면 색 (지도·천구에서 씀)
  A.loadOf = u => (u.memberCount ? u.open / u.memberCount : 0);
  A.blockRatioOf = u => (u.open ? u.blocked / u.open : 0);
  A.unitFill = function (u, lens, base) {
    if (lens === 'load') return A.loadFill(A.loadOf(u));
    if (lens === 'blocked') return A.blockFill(A.blockRatioOf(u));
    return base;
  };
  A.loadFill = v => A._loadScale(v);
  A.blockFill = v => A._blockScale(v);
  A._loadScale = d3.scaleLinear().domain([0, 1.2, 1.8, 2.4, 3.2]).range(['#111a2b', '#132544', '#17396e', '#2a6fc6', '#6da7ec']).clamp(true);
  A._blockScale = d3.scaleLinear().domain([0, 0.0001, 0.07, 0.14, 0.22, 0.32]).range(['#131a28', '#1d1b27', '#35202a', '#652530', '#9a2d31', '#cc3a3a']).clamp(true);

  /* ---------- 글자 ---------- */
  A.fmt = n => Math.round(n).toLocaleString('ko-KR');
  A.fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);
  A.initials = name => (name.length >= 3 ? name.slice(-2) : name);
  A.FONT = '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  A.MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
  A.font = (size, weight = 400) => `${weight} ${size}px ${A.FONT}`;
  A.mono = (size, weight = 400) => `${weight} ${size}px ${A.MONO}`;

  A.ellipsize = function (ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    let lo = 0, hi = text.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(text.slice(0, mid) + '…').width <= max) lo = mid; else hi = mid - 1;
    }
    return lo > 0 ? text.slice(0, lo) + '…' : '';
  };

  // 어두운 테두리를 두른 글자: 점·선 위에서도 읽힌다
  A.haloText = function (ctx, text, x, y, fill, halo = 'rgba(7,10,17,0.92)', width = 4) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    ctx.strokeStyle = halo;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  };

  // 반지름 방향 글자. 왼쪽 절반에서는 뒤집어 왼→오로 읽히게 한다.
  A.radialText = function (ctx, text, cx, cy, r, angle, fill, halo) {
    const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const left = a > Math.PI / 2 && a < Math.PI * 1.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(left ? a + Math.PI : a);
    ctx.textAlign = left ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    if (halo) A.haloText(ctx, text, left ? -r : r, 0, fill, halo, 3);
    else { ctx.fillStyle = fill; ctx.fillText(text, left ? -r : r, 0); }
    ctx.restore();
  };

  // 호를 따라 쓰는 글자. 아래쪽 절반에서는 반대로 돌려 바로 읽히게 한다.
  A.arcText = function (ctx, text, cx, cy, r, mid, fill, opts = {}) {
    const chars = Array.from(text);
    const widths = chars.map(ch => ctx.measureText(ch).width);
    const spacing = opts.spacing || 0;
    const total = widths.reduce((s, w) => s + w, 0) + spacing * (chars.length - 1);
    const a = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const bottom = a > 0.08 && a < Math.PI - 0.08;
    const dir = bottom ? -1 : 1;
    let ang = mid - dir * (total / 2) / r;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    chars.forEach((ch, i) => {
      const w = widths[i];
      const cAng = ang + dir * (w / 2) / r;
      ctx.save();
      ctx.translate(cx + Math.cos(cAng) * r, cy + Math.sin(cAng) * r);
      ctx.rotate(cAng + (bottom ? -Math.PI / 2 : Math.PI / 2));
      if (opts.halo) {
        ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = opts.halo; ctx.strokeText(ch, 0, 0);
      }
      ctx.fillStyle = fill;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      ang += dir * (w + spacing) / r;
    });
    ctx.restore();
    return total / r; // 차지한 각도
  };
  A.arcTextAngle = function (ctx, text, r, spacing = 0) {
    const chars = Array.from(text);
    return (chars.reduce((s, ch) => s + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1)) / r;
  };

  /* ---------- 움직임 ---------- */
  A.tween = function (ms, fn, done) {
    if (reduceMotion || ms <= 0) { fn(1); if (done) done(); return { stop() {} }; }
    const t = d3.timer(el => {
      const k = Math.min(1, el / ms);
      fn(d3.easeCubicInOut(k));
      if (k >= 1) { t.stop(); if (done) done(); }
    });
    return t;
  };

  /* ---------- 캔버스 ---------- */
  A.makeCanvas = function (host, draw) {
    const canvas = document.createElement('canvas');
    canvas.className = 'viz-canvas';
    canvas.setAttribute('role', 'img');
    host.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let raf = 0;
    const api = {
      canvas, ctx, w: 1, h: 1, dpr: 1, onResize: null,
      invalidate() {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; api.drawNow(); });
      },
      drawNow() {
        ctx.setTransform(api.dpr, 0, 0, api.dpr, 0, 0);
        ctx.clearRect(0, 0, api.w, api.h);
        draw(ctx, api.w, api.h);
      },
      destroy() { ro.disconnect(); cancelAnimationFrame(raf); canvas.remove(); },
    };
    function resize() {
      const r = host.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      if (w === api.w && h === api.h && dpr === api.dpr && canvas.width) return;
      api.w = w; api.h = h; api.dpr = dpr;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
      if (api.onResize) api.onResize(w, h);
      api.drawNow();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    api.resize = resize;
    requestAnimationFrame(resize);
    return api;
  };
  // 캔버스 좌표로 바꾼 포인터 위치
  A.pointer = (evt, el) => {
    const r = el.getBoundingClientRect();
    return [evt.clientX - r.left, evt.clientY - r.top];
  };

  /* ---------- 상태 ---------- */
  A.state = { lens: 'structure', sel: D.root, view: 'orbit' };
  A.current = null;
  const $ = id => document.getElementById(id);
  let els = {};

  A.init = function () {
    els = {
      layer: $('viz-layer'), crumbs: $('crumbs'), stats: $('focus-stats'), legend: $('legend'),
      hint: $('hint'), tip: $('tip'), inspector: $('inspector'), viz: $('viz'),
    };
    document.querySelectorAll('.lens button').forEach(b => {
      b.addEventListener('click', () => A.setLens(b.dataset.lens));
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && A.state.view !== 'compare') {
        const p = D.parentOf(A.state.sel);
        if (p) { A.select(p); e.preventDefault(); }
      }
    });
    els.viz.addEventListener('pointerleave', () => A.hover(null));
  };

  A.select = function (node, opts = {}) {
    if (!node) return;
    A.state.sel = node;
    renderCrumbs();
    renderInspector();
    if (A.current && A.current.onSelect && !opts.fromConcept) A.current.onSelect(node, opts);
    else if (A.current && A.current.invalidate) A.current.invalidate();
  };
  A.setLens = function (lens) {
    A.state.lens = lens;
    document.querySelectorAll('.lens button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lens === lens)));
    renderLegend();
    renderInspector();
    if (A.current && A.current.onLens) A.current.onLens(lens);
  };

  A.mount = function (id) {
    if (A.current) { A.current.unmount(); }
    els.layer.replaceChildren();
    A.hover(null);
    const concept = A.concepts[id];
    A.current = concept;
    A.state.view = id;
    els.viz.dataset.concept = id;
    concept.mount(els.layer);
    els.hint.textContent = concept.hint || '';
    renderLegend();
    renderCrumbs();
    renderInspector();
  };

  /* ---------- 말풍선 ---------- */
  A.hover = function (node, x, y) {
    const tip = els.tip;
    if (!tip) return;
    if (!node) { tip.hidden = true; return; }
    tip.replaceChildren();
    const lens = A.state.lens;
    const title = el('div', 'tip-title');
    title.append(el('b', null, node.kind === 'person' ? node.name : node.name));
    title.append(el('span', 'tip-kind', node.kind === 'person' ? node.title : D.KIND_LABEL[node.kind]));
    tip.append(title);
    if (node.kind === 'person') {
      const unit = node.unit;
      tip.append(el('div', 'tip-sub', unit.kind === 'root' ? '회사' : shortPath(unit)));
      if (node.tasks.length) {
        const t = node.tasks[0];
        const line = el('div', 'tip-task');
        line.append(document.createTextNode(t.title));
        if (node.tasks.length > 1) line.append(el('span', 'tip-more', ` 외 ${node.tasks.length - 1}건`));
        tip.append(line);
      } else if (!isHead(node)) {
        tip.append(el('div', 'tip-sub', '열린 업무 없음'));
      }
      const meta = el('div', 'tip-meta');
      if (!isHead(node)) meta.append(el('span', null, `열린 업무 ${node.open}`));
      if (node.blocked) meta.append(blockedChip(node.blocked));
      if (meta.childNodes.length) tip.append(meta);
    } else {
      if (node.head) tip.append(el('div', 'tip-sub', `${node.head.name} ${node.head.title}`));
      const meta = el('div', 'tip-meta');
      meta.append(el('span', null, `사람 ${A.fmt(node.people)}`));
      if (node.kind !== 'team') meta.append(el('span', null, `팀 ${node.teams}`));
      meta.append(el('span', null, lens === 'load' ? `1인당 ${A.fmt1(A.loadOf(node))}건` : `업무 ${A.fmt(node.open)}`));
      if (node.blocked) meta.append(blockedChip(node.blocked));
      tip.append(meta);
    }
    tip.hidden = false;
    const vw = els.viz.clientWidth, vh = els.viz.clientHeight;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let tx = x + 14, ty = y + 14;
    if (tx + tw > vw - 8) tx = x - tw - 14;
    if (ty + th > vh - 8) ty = y - th - 14;
    tip.style.transform = `translate(${Math.max(8, tx)}px, ${Math.max(8, ty)}px)`;
  };

  function shortPath(unit) {
    return D.pathOf(unit).filter(n => n.kind !== 'root').map(n => n.name).join(' › ');
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  A.el = el;
  const BLOCK_ICON = '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.2 8.8 8.8 3.2" stroke="currentColor" stroke-width="1.6"/></svg>';
  function blockedChip(n, label = '막힘') {
    const s = el('span', 'blk');
    s.innerHTML = BLOCK_ICON; // 고정된 아이콘 마크업
    s.append(document.createTextNode([label, n].filter(x => x !== '' && x != null).join(' ')));
    return s;
  }
  A.blockedChip = blockedChip;

  /* ---------- 경로 ---------- */
  function renderCrumbs() {
    const sel = A.state.sel;
    const path = D.pathOf(sel);
    els.crumbs.replaceChildren();
    path.forEach((n, i) => {
      if (i) els.crumbs.append(el('span', 'crumb-sep', '›'));
      const b = el('button', 'crumb', n.name);
      b.type = 'button';
      if (i === path.length - 1) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => A.select(n));
      els.crumbs.append(b);
    });
    els.stats.replaceChildren();
    const add = (label, value, cls) => {
      const s = el('span', cls || 'fs');
      s.append(el('span', 'fs-l', label), el('b', null, value));
      els.stats.append(s);
    };
    if (sel.kind === 'person') {
      add(sel.title, '');
      if (!isHead(sel)) add('열린 업무', String(sel.open));
      if (sel.blocked) add('막힘', String(sel.blocked), 'fs fs-blk');
      return;
    }
    if (sel.kind === 'root') { add('본부', String(sel.hqs)); add('부문', String(sel.divs)); }
    if (sel.kind === 'hq') add('부문', String(sel.children.length));
    if (sel.kind !== 'team') add('팀', String(sel.teams));
    add('사람', A.fmt(sel.people));
    add('열린 업무', A.fmt(sel.open));
    add('막힘', A.fmt(sel.blocked), sel.blocked ? 'fs fs-blk' : 'fs');
  }

  /* ---------- 범례 ---------- */
  function renderLegend() {
    const lens = A.state.lens;
    const c = A.current;
    const box = els.legend;
    box.replaceChildren();
    const level = c && c.legendLevel ? c.legendLevel(lens) : 'person';
    if (lens === 'structure') {
      const items = (c && c.legend) ? c.legend() : [];
      items.forEach(it => {
        const row = el('div', 'lg-row');
        const sw = el('span', 'lg-sw lg-' + it.shape);
        if (it.color) sw.style.setProperty('--c', it.color);
        row.append(sw, el('span', null, it.label));
        box.append(row);
      });
      return;
    }
    if (lens === 'load') {
      if (level === 'unit') {
        box.append(el('div', 'lg-title', '팀 1인당 열린 업무'));
        box.append(...rampLegend(A._loadScale, ['0', '1.2', '1.8', '2.4', '3.2+'], [0, 1.2, 1.8, 2.4, 3.2]));
      } else {
        box.append(el('div', 'lg-title', '사람별 열린 업무'));
        const steps = el('div', 'lg-steps');
        ['0', '1', '2', '3', '4', '5+'].forEach((t, i) => {
          const s = el('span', 'lg-step');
          const sw = el('i');
          sw.style.background = C.seq[i];
          s.append(sw, el('span', null, t));
          steps.append(s);
        });
        box.append(steps);
      }
      return;
    }
    // 막힘
    if (level === 'unit') {
      box.append(el('div', 'lg-title', '팀 업무 중 막힌 비율'));
      box.append(...rampLegend(A._blockScale, ['없음', '7%', '14%', '22%', '32%+'], [0, 0.07, 0.14, 0.22, 0.32]));
    }
    const r1 = el('div', 'lg-row');
    const s1 = el('span', 'lg-sw lg-dot'); s1.style.setProperty('--c', C.critical);
    r1.append(s1, el('span', null, `막힌 업무가 있는 사람 ${A.fmt(D.people.filter(p => p.blocked).length)}명`));
    const r2 = el('div', 'lg-row');
    const s2 = el('span', 'lg-sw lg-dot'); s2.style.setProperty('--c', '#4A5570');
    r2.append(s2, el('span', null, '없음'));
    box.append(r1, r2);
  }

  // 척도 막대: 색 멈춤점과 눈금 글자를 같은 자리에 둔다
  function rampLegend(scale, labels, values) {
    const dom = scale.domain(), rng = scale.range();
    const lo = dom[0], hi = dom[dom.length - 1];
    const pct = v => ((v - lo) / (hi - lo)) * 100;
    const ramp = el('div', 'lg-ramp');
    ramp.style.background = `linear-gradient(90deg, ${rng.map((c, i) => `${c} ${pct(dom[i]).toFixed(1)}%`).join(', ')})`;
    const ticks = el('div', 'lg-ticks');
    labels.forEach((t, i) => {
      const s = el('span', null, t);
      const p = pct(values[i]);
      s.style.left = p + '%';
      s.style.transform = p <= 0 ? 'none' : p >= 100 ? 'translateX(-100%)' : 'translateX(-50%)';
      ticks.append(s);
    });
    return [ramp, ticks];
  }

  /* ---------- 오른쪽 패널 ---------- */
  function renderInspector() {
    const box = els.inspector;
    if (!box) return;
    const sel = A.state.sel;
    const lens = A.state.lens;
    box.replaceChildren();
    const wrap = el('div', 'ins');
    box.append(wrap);

    const kind = el('p', 'ins-kind', sel.kind === 'person' ? `사람 · ${sel.title}` : D.KIND_LABEL[sel.kind]);
    const name = el('h2', 'ins-name', sel.name);
    wrap.append(kind, name);

    if (sel.kind === 'person') {
      const unit = sel.unit;
      const where = el('button', 'ins-where', unit.kind === 'root' ? '회사 직속' : shortPath(unit));
      where.type = 'button';
      where.addEventListener('click', () => A.select(unit));
      wrap.append(where);
      if (!isHead(sel)) {
        const stats = el('div', 'ins-stats ins-stats-2');
        stats.append(stat('열린 업무', String(sel.open)), stat('막힘', String(sel.blocked), sel.blocked ? 'is-blk' : ''));
        wrap.append(stats);
        wrap.append(el('h3', 'ins-h', '지금 맡은 일'));
        const list = el('ul', 'ins-tasks');
        if (!sel.tasks.length) list.append(el('li', 'ins-empty', '열린 업무가 없습니다.'));
        sel.tasks.forEach(t => {
          const li = el('li', t.blocked ? 'is-blk' : '');
          li.append(el('span', null, t.title));
          if (t.blocked) li.append(blockedChip('', '막힘'));
          list.append(li);
        });
        wrap.append(list);
        const team = sel.unit;
        wrap.append(el('h3', 'ins-h', `같은 팀 ${team.members.length}명`));
        wrap.append(memberList(team.members, sel));
      } else {
        const org = sel.unit;
        const stats = el('div', 'ins-stats');
        stats.append(stat('사람', A.fmt(org.people)), stat('팀', String(org.teams)), stat('업무', A.fmt(org.open)), stat('막힘', A.fmt(org.blocked), org.blocked ? 'is-blk' : ''));
        wrap.append(el('p', 'ins-note', `${org.name}을 이끕니다. 숫자는 조직 전체 합계입니다.`), stats);
      }
      return;
    }

    if (sel.head) {
      const head = el('button', 'ins-head');
      head.type = 'button';
      head.append(avatar(sel.head, lens), el('span', 'ins-head-name', sel.head.name), el('span', 'ins-head-title', sel.head.title));
      head.addEventListener('click', () => A.select(sel.head));
      wrap.append(head);
    }
    const stats = el('div', 'ins-stats');
    stats.append(
      stat('사람', A.fmt(sel.people)),
      sel.kind === 'team' ? stat('1인당', A.fmt1(A.loadOf(sel))) : stat('팀', String(sel.teams)),
      stat('업무', A.fmt(sel.open)),
      stat('막힘', A.fmt(sel.blocked), sel.blocked ? 'is-blk' : ''));
    wrap.append(stats);

    if (sel.kind === 'team') {
      const order = sortMembers(sel.members, lens);
      wrap.append(el('h3', 'ins-h', lens === 'blocked' ? '막힌 사람부터' : lens === 'load' ? '업무 많은 순' : `팀원 ${sel.members.length}명`));
      wrap.append(memberList(order));
      return;
    }
    const kids = sel.children.slice();
    if (lens === 'blocked') kids.sort((a, b) => b.blocked - a.blocked || b.people - a.people);
    if (lens === 'load') kids.sort((a, b) => A.loadOf(b) - A.loadOf(a));
    const childKind = D.KIND_LABEL[kids[0].kind];
    wrap.append(el('h3', 'ins-h', lens === 'blocked' ? `${childKind} · 막힘 많은 순` : lens === 'load' ? `${childKind} · 1인당 업무 많은 순` : `${childKind} ${kids.length}개`));
    const metric = lens === 'blocked' ? (u => u.blocked) : lens === 'load' ? A.loadOf : (u => u.people);
    const max = Math.max(...kids.map(metric), 1e-6);
    const list = el('div', 'ins-rows');
    kids.forEach(k => {
      const row = el('button', 'ins-row');
      row.type = 'button';
      const bar = el('span', 'ins-bar');
      const fill = el('i');
      fill.style.width = `${Math.max(2, (metric(k) / max) * 100)}%`;
      if (lens === 'blocked') fill.style.background = C.critical;
      if (lens === 'load') fill.style.background = '#3987e5';
      bar.append(fill);
      const val = lens === 'load' ? A.fmt1(A.loadOf(k)) : lens === 'blocked' ? String(k.blocked) : A.fmt(k.people);
      row.append(el('span', 'ins-row-name', k.name), bar, el('span', 'ins-row-val', val));
      const b = el('span', 'ins-row-blk');
      if (k.blocked && lens !== 'blocked') b.append(blockedChip(k.blocked, ''));
      row.append(b);
      row.addEventListener('click', () => A.select(k));
      row.addEventListener('pointerenter', () => { if (A.current && A.current.highlight) A.current.highlight(k); });
      row.addEventListener('pointerleave', () => { if (A.current && A.current.highlight) A.current.highlight(null); });
      list.append(row);
    });
    wrap.append(list);
    const unitWord = lens === 'load' ? '1인당 열린 업무' : lens === 'blocked' ? '막힌 업무 수' : '사람 수';
    wrap.append(el('p', 'ins-foot', `막대 길이 = ${unitWord}`));
  }

  function sortMembers(members, lens) {
    const arr = members.slice();
    if (lens === 'blocked') arr.sort((a, b) => b.blocked - a.blocked || b.open - a.open);
    else if (lens === 'load') arr.sort((a, b) => b.open - a.open);
    return arr;
  }
  function memberList(members, current) {
    const list = el('div', 'ins-people');
    members.forEach(m => {
      const row = el('button', 'ins-person' + (m === current ? ' is-current' : ''));
      row.type = 'button';
      const text = el('span', 'ins-person-text');
      const nm = el('span', 'ins-person-name', m.name);
      if (m.role === 'lead') nm.append(el('span', 'badge', '팀장'));
      text.append(nm, el('span', 'ins-person-task', m.tasks.length ? m.tasks[0].title : '열린 업무 없음'));
      const right = el('span', 'ins-person-right');
      right.append(el('span', 'ins-person-open', String(m.open)));
      if (m.blocked) right.append(blockedChip(m.blocked, ''));
      row.append(avatar(m, A.state.lens), text, right);
      row.addEventListener('click', () => A.select(m));
      row.addEventListener('pointerenter', () => { if (A.current && A.current.highlight) A.current.highlight(m); });
      row.addEventListener('pointerleave', () => { if (A.current && A.current.highlight) A.current.highlight(null); });
      list.append(row);
    });
    return list;
  }
  function avatar(p, lens) {
    const a = el('span', 'avatar', A.initials(p.name));
    a.style.setProperty('--ring', A.personColor(p, lens));
    return a;
  }
  A.avatar = avatar;
  function stat(label, value, cls) {
    const s = el('div', 'stat ' + (cls || ''));
    s.append(el('b', null, value), el('span', null, label));
    return s;
  }
  A.renderInspector = renderInspector;
  A.renderLegend = renderLegend;
})(window);
