/* D안 · 조직도 — 왼쪽에서 오른쪽으로 흐르는 카드 조직도. 카드는 HTML, 연결선은 SVG. */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData, C = A.C;
  const el = (t, c, x) => A.el(t, c, x);
  const CW = 236, GX = 66, GY = 14;
  const X = d => d * (CW + GX);

  let host, world, svg, linkPath, linkHot, zoom, zt = d3.zoomIdentity, anim, tools;
  let cards = new Map();           // node -> { el, x, y, h }
  let expanded = null;
  let hot = null;

  const kids = n => (n.kind === 'team' ? [] : expanded.has(n.id) ? n.children : []);
  function visibleNodes() {
    const out = [];
    (function walk(n, d) { out.push([n, d]); kids(n).forEach(k => walk(k, d + 1)); })(D.root, 0);
    return out;
  }

  /* ---------- 카드 ---------- */
  function makeCard(n) {
    const card = el('div', 'oc-card');
    card.style.width = CW + 'px';
    const hit = el('button', 'oc-hit');
    hit.type = 'button';
    hit.setAttribute('aria-label', `${n.name} 고르기`);
    hit.addEventListener('click', () => A.select(n));
    hit.addEventListener('pointerenter', () => { hot = n; paintState(); showTip(n, hit); });
    hit.addEventListener('pointerleave', () => { hot = null; paintState(); A.hover(null); });
    const body = el('div', 'oc-body');
    card.append(hit, body);
    const count = n.kind === 'team' ? n.members.length : n.children.length;
    const toggle = el('button', 'oc-toggle', String(count));
    toggle.type = 'button';
    toggle.addEventListener('click', e => {
      e.stopPropagation();
      if (expanded.has(n.id)) collapse(n); else expanded.add(n.id);
      relayout(true);
    });
    card.append(toggle);
    return card;
  }
  function collapse(n) {
    expanded.delete(n.id);
    (n.children || []).forEach(collapse);
  }
  function showTip(n, target) {
    const r = target.getBoundingClientRect();
    const v = host.getBoundingClientRect();
    A.hover(n, r.right - v.left - 10, r.top - v.top + 10);
  }

  function metricBar(n, siblings) {
    const lens = A.state.lens;
    if (lens === 'load') return [Math.min(1, A.loadOf(n) / 3), '#3987e5'];
    if (lens === 'blocked') return [Math.min(1, A.blockRatioOf(n) / 0.3), C.critical];
    const max = Math.max(...siblings.map(s => s.people));
    return [n.people / max, '#8D9BB5'];
  }

  function fillCard(n) {
    const c = cards.get(n);
    const card = c.el;
    const body = card.querySelector('.oc-body');
    const toggle = card.querySelector('.oc-toggle');
    const lens = A.state.lens;
    body.replaceChildren();
    const top = el('div', 'oc-top');
    top.append(el('span', 'oc-kind', D.KIND_LABEL[n.kind]));
    const sub = n.kind === 'root' ? `본부 ${n.children.length} · 팀 ${n.teams}` : n.kind === 'hq' ? `부문 ${n.children.length} · 팀 ${n.teams}` : n.kind === 'div' ? `팀 ${n.children.length}` : `1인당 ${A.fmt1(A.loadOf(n))}건`;
    top.append(el('span', 'oc-kind', sub));
    body.append(top, el('div', 'oc-name', n.name));
    const lead = el('div', 'oc-lead');
    const head = n.kind === 'team' ? n.members[0] : n.head;
    lead.append(A.avatar(head, lens), document.createTextNode(`${head.name} ${head.title}`));
    body.append(lead);
    const meta = el('div', 'oc-meta');
    const m1 = el('span'); m1.append('사람 ', el('b', null, A.fmt(n.people)));
    const m2 = el('span'); m2.append('업무 ', el('b', null, A.fmt(n.open)));
    meta.append(m1, m2);
    if (n.blocked) meta.append(A.blockedChip(n.blocked, '막힘'));
    body.append(meta);
    const siblings = n.parent ? n.parent.children : [n];
    const [v, col] = metricBar(n, siblings);
    const meter = el('div', 'oc-meter');
    const fill = el('i');
    fill.style.width = `${Math.max(2, v * 100)}%`;
    fill.style.background = col;
    meter.append(fill);
    body.append(meter);

    const open = expanded.has(n.id);
    if (n.kind === 'team' && open) {
      const list = el('div', 'oc-members');
      const sel = A.state.sel;
      n.members.forEach(m => {
        const row = el('button', 'oc-member' + (m === sel ? ' is-sel' : '') + (lens === 'blocked' && !m.blocked ? ' is-dim' : ''));
        row.type = 'button';
        const text = el('span', 'ins-person-text');
        const nm = el('span', 'oc-member-name', m.name);
        if (m.role === 'lead') nm.append(el('span', 'badge', '팀장'));
        text.append(nm, el('span', 'oc-member-task', m.tasks.length ? m.tasks[0].title : '열린 업무 없음'));
        const right = el('span', 'oc-member-right');
        right.append(el('span', null, String(m.open)));
        if (m.blocked) right.append(A.blockedChip(m.blocked, ''));
        row.append(A.avatar(m, lens), text, right);
        row.addEventListener('click', e => { e.stopPropagation(); A.select(m); });
        row.addEventListener('pointerenter', () => { const r = row.getBoundingClientRect(), v = host.getBoundingClientRect(); A.hover(m, r.right - v.left - 8, r.top - v.top + 8); });
        row.addEventListener('pointerleave', () => A.hover(null));
        list.append(row);
      });
      body.append(list);
    }
    toggle.setAttribute('aria-expanded', String(open));
    const what = n.kind === 'team' ? `팀원 ${n.members.length}명` : `${D.KIND_LABEL[n.children[0].kind]} ${n.children.length}개`;
    toggle.setAttribute('aria-label', `${what} ${open ? '접기' : '펼치기'}`);
    toggle.textContent = open ? '−' : String(n.kind === 'team' ? n.members.length : n.children.length);
  }

  function paintState() {
    const sel = A.state.sel;
    const lens = A.state.lens;
    const selUnit = sel.kind === 'person' ? sel.unit : sel;
    const path = new Set(D.pathOf(selUnit));
    cards.forEach((c, n) => {
      c.el.classList.toggle('is-sel', n === selUnit);
      c.el.classList.toggle('is-hot', n === hot || n === highlightUnit());
      c.el.classList.toggle('is-dim', lens === 'blocked' && !n.blocked);
      c.el.classList.toggle('on-path', path.has(n));
    });
    drawLinks();
  }
  let highlightNode = null;
  const highlightUnit = () => (highlightNode ? (highlightNode.kind === 'person' ? highlightNode.unit : highlightNode) : null);

  /* ---------- 배치 ---------- */
  function relayout(animate) {
    const nodes = visibleNodes();
    const visible = new Set(nodes.map(([n]) => n));
    nodes.forEach(([n]) => {
      if (!cards.has(n)) {
        const e = makeCard(n);
        world.append(e);
        cards.set(n, { el: e, x: null, y: null, h: 0, o: 0 });
      }
      fillCard(n);
    });
    nodes.forEach(([n]) => { const c = cards.get(n); c.h = c.el.offsetHeight; });

    const sub = new Map(), target = new Map();
    const gapAfter = n => GY + (kids(n).length ? 8 : 0);
    function measure(n) {
      const ks = kids(n), h = cards.get(n).h;
      if (!ks.length) { sub.set(n, h); return h; }
      let b = 0;
      ks.forEach((k, i) => { b += measure(k) + (i < ks.length - 1 ? Math.max(gapAfter(k), gapAfter(ks[i + 1])) : 0); });
      const v = Math.max(h, b);
      sub.set(n, v);
      return v;
    }
    function place(n, d, top) {
      const ks = kids(n), s = sub.get(n), h = cards.get(n).h;
      if (!ks.length) { target.set(n, [X(d), top + (s - h) / 2]); return; }
      let b = 0;
      ks.forEach((k, i) => { b += sub.get(k) + (i < ks.length - 1 ? Math.max(gapAfter(k), gapAfter(ks[i + 1])) : 0); });
      let y = top + (s - b) / 2;
      ks.forEach((k, i) => { place(k, d + 1, y); y += sub.get(k) + (i < ks.length - 1 ? Math.max(gapAfter(k), gapAfter(ks[i + 1])) : 0); });
      const f = target.get(ks[0]), l = target.get(ks[ks.length - 1]);
      const c0 = f[1] + cards.get(ks[0]).h / 2, c1 = l[1] + cards.get(ks[ks.length - 1]).h / 2;
      target.set(n, [X(d), Math.max(top, Math.min(top + s - h, (c0 + c1) / 2 - h / 2))]);
    }
    measure(D.root);
    place(D.root, 0, 0);

    const exiting = [];
    cards.forEach((c, n) => { if (!visible.has(n)) exiting.push(n); });
    const from = new Map();
    cards.forEach((c, n) => {
      if (c.x == null) {
        const p = n.parent && cards.get(n.parent);
        const px = p && p.x != null ? p.x : (target.get(n.parent) || target.get(n))[0];
        const py = p && p.y != null ? p.y : (target.get(n.parent) || target.get(n))[1];
        from.set(n, [px, py, 0]);
      } else from.set(n, [c.x, c.y, c.o]);
    });
    exiting.forEach(n => {
      let p = n.parent;
      while (p && !target.has(p)) p = p.parent;
      target.set(n, p ? target.get(p) : [0, 0]);
    });
    if (anim) anim.stop();
    const step = k => {
      cards.forEach((c, n) => {
        const a = from.get(n), b = target.get(n);
        if (!a || !b) return;
        const leaving = exiting.includes(n);
        c.x = a[0] + (b[0] - a[0]) * k;
        c.y = a[1] + (b[1] - a[1]) * k;
        c.o = leaving ? (1 - k) * a[2] : a[2] + (1 - a[2]) * k;
        c.el.style.transform = `translate(${c.x}px, ${c.y}px)`;
        c.el.style.opacity = String(c.o);
        c.el.style.pointerEvents = leaving ? 'none' : '';
      });
      drawLinks(exiting);
    };
    const done = () => {
      exiting.forEach(n => { cards.get(n).el.remove(); cards.delete(n); });
      anim = null;
      drawLinks();
    };
    if (animate && !A.reduceMotion) anim = A.tween(420, step, done);
    else { step(1); done(); }
    paintState();
    return target;
  }

  function drawLinks(exiting = []) {
    if (!linkPath) return;
    const sel = A.state.sel;
    const selUnit = sel.kind === 'person' ? sel.unit : sel;
    const path = new Set(D.pathOf(selUnit));
    let d = '', dh = '';
    cards.forEach((c, n) => {
      if (!n.parent || exiting.includes(n)) return;
      const p = cards.get(n.parent);
      if (!p || c.x == null || p.x == null) return;
      const x0 = p.x + CW + 15, y0 = p.y + p.h / 2;
      const x1 = c.x, y1 = c.y + Math.min(c.h, 96) / 2;
      const mx = p.x + CW + GX / 2 + 8;
      const dy = y1 - y0;
      let seg;
      if (Math.abs(dy) < 1) seg = `M${x0},${y0}H${x1}`;
      else {
        const s = Math.sign(dy), r = Math.min(10, Math.abs(dy) / 2);
        seg = `M${x0},${y0}H${mx - r}Q${mx},${y0} ${mx},${y0 + s * r}V${y1 - s * r}Q${mx},${y1} ${mx + r},${y1}H${x1}`;
      }
      if (path.has(n) && path.has(n.parent)) dh += seg; else d += seg;
    });
    linkPath.setAttribute('d', d);
    linkHot.setAttribute('d', dh);
  }

  /* ---------- 보기 ---------- */
  function bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    cards.forEach(c => { x0 = Math.min(x0, c.x); y0 = Math.min(y0, c.y); x1 = Math.max(x1, c.x + CW); y1 = Math.max(y1, c.y + c.h); });
    return [x0, y0, x1, y1];
  }
  function area() {
    const w = host.clientWidth, h = host.clientHeight;
    const top = w < 560 ? 110 : 84;
    return { w, h, top, bottom: 56, left: 28, right: 28 };
  }
  function fit(animate) {
    const [x0, y0, x1, y1] = bounds();
    const a = area();
    const k = Math.max(0.4, Math.min(1, (a.w - a.left - a.right) / (x1 - x0 + 30), (a.h - a.top - a.bottom) / (y1 - y0)));
    const tx = a.left - x0 * k + Math.max(0, (a.w - a.left - a.right - (x1 - x0 + 30) * k) / 2);
    const ty = a.top - y0 * k + Math.max(0, (a.h - a.top - a.bottom - (y1 - y0) * k) / 2);
    apply(d3.zoomIdentity.translate(tx, ty).scale(k), animate);
  }
  function centerOn(n, animate) {
    const c = cards.get(n);
    if (!c) return;
    const a = area();
    const k = zt.k;
    const cx = c.x + CW / 2, cy = c.y + Math.min(c.h, a.h / k * 0.8) / 2;
    let tx = a.w * 0.5 - cx * k;
    // 부모 카드까지 보이게 왼쪽 여유를 남긴다
    tx = Math.min(tx, a.left - (c.x - (CW + GX)) * k);
    tx = Math.max(tx, a.w - a.right - (c.x + CW) * k);
    const ty = a.top + (a.h - a.top - a.bottom) / 2 - cy * k;
    apply(d3.zoomIdentity.translate(tx, ty).scale(k), animate);
  }
  // 조직 카드와 펼쳐진 하위 카드들을 한 화면에: 하위 열을 오른쪽 끝에, 세로는 가운데
  function showBlock(n, animate) {
    const group = [n].concat(kids(n)).map(m => cards.get(m)).filter(Boolean);
    if (!group.length) return fit(animate);
    const a = area();
    const x1 = Math.max(...group.map(c => c.x + CW)), y0 = Math.min(...group.map(c => c.y)), y1 = Math.max(...group.map(c => c.y + c.h));
    const room = a.h - a.top - a.bottom;
    // 글씨가 읽히는 크기를 지키고, 넘치는 위아래 팀은 끌어서 본다
    const k = a.w < 560 ? 0.72 : 0.86;
    const tx = a.w - a.right - 16 - x1 * k;
    const ty = a.top + room / 2 - (y0 + y1) / 2 * k;
    apply(d3.zoomIdentity.translate(tx, ty).scale(k), animate);
  }
  // 카드를 오른쪽 끝에 두고 왼쪽으로 상위 조직이 보이게 한다. 키가 큰 카드는 윗부분부터.
  function showCard(n, animate) {
    const c = cards.get(n);
    if (!c) return fit(animate);
    const a = area();
    const k = a.w < 560 ? 0.72 : 0.86;
    const tx = n.kind === 'root' ? a.left + 12 - c.x * k : a.w - a.right - 16 - (c.x + CW) * k;
    const room = a.h - a.top - a.bottom;
    const ty = c.h * k > room ? a.top + 8 - c.y * k : a.top + room / 2 - (c.y + c.h / 2) * k;
    apply(d3.zoomIdentity.translate(tx, ty).scale(k), animate);
  }
  function apply(t, animate) {
    const s = d3.select(host);
    if (animate && !A.reduceMotion) s.transition().duration(560).ease(d3.easeCubicInOut).call(zoom.transform, t);
    else s.call(zoom.transform, t);
  }

  function expandTo(node) {
    const unit = node.kind === 'person' ? node.unit : node;
    D.pathOf(unit).forEach(n => { if (n !== unit || n.kind === 'team') expanded.add(n.id); });
    if (node.kind !== 'person' && unit.kind !== 'team') expanded.add(unit.id);
  }

  A.concepts.chart = {
    hint: '카드를 누르면 오른쪽에 자세히 · 둥근 단추로 펼치기 · 끌어서 이동, 스크롤로 확대',
    legend() {
      return [
        { shape: 'card', label: '카드 = 조직, 오른쪽으로 갈수록 아래 단계' },
        { shape: 'line', label: '선 = 보고 라인' },
      ];
    },
    legendLevel: () => 'unit',
    mount(h) {
      host = h;
      expanded = new Set(['root', 'hq0', 'd0-0', 't0-0-2']);
      expandTo(A.state.sel);
      world = el('div', 'oc-world');
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'oc-links');
      svg.setAttribute('width', '1'); svg.setAttribute('height', '1');
      linkPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      linkPath.setAttribute('fill', 'none');
      linkPath.setAttribute('stroke', 'rgba(150,172,214,0.38)');
      linkPath.setAttribute('stroke-width', '1.2');
      linkHot = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      linkHot.setAttribute('fill', 'none');
      linkHot.setAttribute('stroke', 'rgba(236,242,252,0.9)');
      linkHot.setAttribute('stroke-width', '1.6');
      svg.append(linkPath, linkHot);
      world.append(svg);
      host.append(world);
      tools = el('div', 'oc-tools');
      const bFit = el('button', null, '전체 맞춤'); bFit.type = 'button';
      bFit.addEventListener('click', () => fit(true));
      const bFold = el('button', null, '모두 접기'); bFold.type = 'button';
      bFold.addEventListener('click', () => { expanded = new Set(['root']); relayout(true); setTimeout(() => fit(true), 440); });
      tools.append(bFold, bFit);
      host.append(tools);
      zoom = d3.zoom().scaleExtent([0.3, 1.6]).clickDistance(4)
        .filter(e => (!e.ctrlKey || e.type === 'wheel') && !e.button && !(e.target.closest && e.target.closest('.oc-tools')))
        .on('zoom', e => { zt = e.transform; world.style.transform = `translate(${zt.x}px, ${zt.y}px) scale(${zt.k})`; });
      d3.select(host).call(zoom).on('dblclick.zoom', null);
      cards = new Map();
      relayout(false);
      requestAnimationFrame(() => {
        const sel = A.state.sel;
        const unit = sel.kind === 'person' ? sel.unit : sel;
        // 회사 전체를 보고 있으면 펼쳐진 부문과 그 팀들을 읽을 수 있는 크기로 보여준다
        if (unit.kind === 'root') {
          let anchor = D.root;
          cards.forEach((c, n) => { if (n.kind !== 'team' && expanded.has(n.id) && D.pathOf(n).length > D.pathOf(anchor).length) anchor = n; });
          showBlock(anchor, false);
        } else showCard(unit, false);
      });
    },
    unmount() {
      if (anim) anim.stop();
      d3.select(host).interrupt().on('.zoom', null);
      host.replaceChildren();
      cards = new Map(); anim = null; hot = null; highlightNode = null;
    },
    onSelect(node) {
      expandTo(node);
      relayout(true);
      const unit = node.kind === 'person' ? node.unit : node;
      setTimeout(() => centerOn(unit, true), A.reduceMotion ? 0 : 200);
    },
    onLens() { cards.forEach((c, n) => fillCard(n)); relayout(false); },
    highlight(node) { highlightNode = node; paintState(); },
    invalidate() { paintState(); },
  };
})();
