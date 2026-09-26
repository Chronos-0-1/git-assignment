/* A안 · 궤도 — 고리 하나가 조직 단계 하나. 고른 본부의 부채꼴이 넓어진다(어안 확대). */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData, C = A.C;
  const TAU = Math.PI * 2;
  const RING = { hq: 0.22, div: 0.41, team: 0.6, haloIn: 0.67, haloOut: 0.9 };
  const DEPTH = { rest: 0.12, focus: 0.21 }; // 팀원 띠 두께(R 배수): 모든 팀이 같은 두께라 고리가 고르다
  const GAP = 0.014;            // 본부 사이 틈(라디안)
  const FOCUS_SHARE = 0.47;     // 고른 본부가 차지할 몫
  const FOCUS_ANGLE = Math.PI;  // 고른 본부를 9시 방향에

  let cv, hqs, geo, anim, hoverHit = null, highlightNode = null, handlers = {};
  const total = () => D.root.memberCount;

  /* ---------- 각도 배치 ---------- */
  function targetState(focusHq) {
    const n = hqs.length;
    const avail = TAU - n * GAP;
    let spans;
    const fi = focusHq ? hqs.indexOf(focusHq) : -1;
    if (fi < 0) spans = hqs.map(h => avail * h.memberCount / total());
    else {
      const F = Math.max(avail * hqs[fi].memberCount / total(), avail * FOCUS_SHARE);
      const rest = total() - hqs[fi].memberCount;
      spans = hqs.map((h, i) => (i === fi ? F : (avail - F) * h.memberCount / rest));
    }
    let rot = -Math.PI / 2;
    if (fi >= 0) {
      let a = 0;
      for (let i = 0; i < fi; i++) a += spans[i] + GAP;
      rot = FOCUS_ANGLE - (a + spans[fi] / 2);
    }
    return { rot, spans, focus: fi };
  }

  // 본부 부채꼴 안에서 부문·팀 각도를 계산한다
  function sectors(state) {
    const out = { hq: [], div: new Map(), team: new Map() };
    let a = state.rot;
    hqs.forEach((h, i) => {
      const S = state.spans[i];
      out.hq.push({ node: h, a0: a, a1: a + S });
      const gD = h.children.length > 1 ? Math.min(0.03 * S, 0.06) : 0;
      const sDivs = S - gD * (h.children.length - 1);
      let b = a;
      h.children.forEach(d => {
        const Sd = sDivs * d.memberCount / h.memberCount;
        out.div.set(d, { a0: b, a1: b + Sd });
        const nT = d.children.length;
        const gT = nT > 1 ? Math.min(0.012 * S, 0.15 * Sd / nT, 0.03) : 0;
        const sTeams = Sd - gT * (nT - 1);
        let c = b;
        d.children.forEach(t => {
          const St = sTeams * t.memberCount / d.memberCount;
          out.team.set(t, { a0: c, a1: c + St });
          c += St + gT;
        });
        b += Sd + gD;
      });
      a += S + GAP;
    });
    return out;
  }

  // 팀원 점의 자리: 팀 부채꼴 안에서 u(0~1), 반지름 rho(R 배수), 점 크기
  function dotLayout(state, R) {
    const sec = sectors(state);
    const r0 = RING.haloIn * R;
    const out = new Map();
    const focusHq = state.focus >= 0 ? hqs[state.focus] : null;
    sec.team.forEach((s, t) => {
      const n = t.members.length;
      const band = (t.parent.parent === focusHq ? DEPTH.focus : DEPTH.rest) * R;
      const arc = Math.max(1, (s.a1 - s.a0) * r0);
      const d = Math.sqrt(arc * band / n);
      const cols = Math.max(1, Math.min(n, Math.round(arc / d)));
      const rows = Math.ceil(n / cols);
      const sr = band / rows;
      const size = Math.max(0.8, Math.min(3.4, Math.min(arc / cols, sr) * 0.32));
      t.members.forEach((m, i) => {
        const row = Math.floor(i / cols);
        const inRow = row === rows - 1 ? n - row * cols : cols;
        const col = i % cols + (cols - inRow) / 2;
        out.set(m, { u: (col + 0.5) / cols, rho: (r0 + (row + 0.5) * sr) / R, size });
      });
    });
    return out;
  }

  /* ---------- 그리기 ---------- */
  function frame() {
    const w = cv.w, h = cv.h;
    const narrow = w < 560;
    const R = Math.max(90, Math.min(h / 2 - 70, (w - (narrow ? 40 : 290)) / 2) / RING.haloOut);
    const focused = geo && geo.state && geo.state.focus >= 0;
    const cx = w / 2 + (focused && !narrow ? 40 : 0);
    const cy = h / 2 + 22;
    return { R, cx, cy };
  }

  function draw(ctx, w, h) {
    if (!geo) return;
    const { R, cx, cy } = frame();
    const lens = A.state.lens;
    const sel = A.state.sel;
    const state = geo.state;
    const sec = sectors(state);
    const focusHq = state.focus >= 0 ? hqs[state.focus] : null;
    geo.frame = { R, cx, cy, sec };

    // 배경: 가운데가 살짝 밝은 공간
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3);
    g.addColorStop(0, '#0E1524'); g.addColorStop(1, 'rgba(7,10,17,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // 궤도 고리
    ctx.lineWidth = 1;
    [RING.hq, RING.div, RING.team].forEach(f => {
      ctx.beginPath(); ctx.arc(cx, cy, f * R, 0, TAU);
      ctx.strokeStyle = 'rgba(150,172,214,0.075)'; ctx.stroke();
    });

    const P = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    const mid = s => (s.a0 + s.a1) / 2;
    const hot = highlightNode || (hoverHit && hoverHit.node) || null;
    const pathSet = new Set();
    [sel, hot].forEach(n => { if (n) D.pathOf(n).forEach(x => pathSet.add(x)); });

    // 연결선
    function link(a0, r0, a1, r1) {
      const rm = (r0 + r1) / 2;
      const [x0, y0] = P(a0, r0), [x1, y1] = P(a1, r1);
      const [c0x, c0y] = P(a0, rm), [c1x, c1y] = P(a1, rm);
      ctx.moveTo(x0, y0); ctx.bezierCurveTo(c0x, c0y, c1x, c1y, x1, y1);
    }
    const linkGroups = [[], []]; // 보통, 강조
    sec.hq.forEach(s => {
      const hi = pathSet.has(s.node);
      linkGroups[hi ? 1 : 0].push(() => { const [x, y] = P(mid(s), RING.hq * R); ctx.moveTo(cx, cy); ctx.lineTo(x, y); });
      s.node.children.forEach(d => {
        const sd = sec.div.get(d);
        linkGroups[pathSet.has(d) ? 1 : 0].push(() => link(mid(s), RING.hq * R, mid(sd), RING.div * R));
        d.children.forEach(t => {
          const st = sec.team.get(t);
          linkGroups[pathSet.has(t) ? 1 : 0].push(() => link(mid(sd), RING.div * R, mid(st), RING.team * R));
        });
      });
    });
    ctx.beginPath(); linkGroups[0].forEach(f => f());
    ctx.strokeStyle = 'rgba(150,172,214,0.20)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); linkGroups[1].forEach(f => f());
    ctx.strokeStyle = 'rgba(236,242,252,0.85)'; ctx.lineWidth = 1.4; ctx.stroke();

    // 팀원 점: 색별로 모아 한 번에 칠한다
    const buckets = new Map();
    const hiTeam = hot && hot.kind === 'team' ? hot : (hot && hot.kind === 'person' && hot.unit.kind === 'team' ? hot.unit : null);
    const selTeam = sel.kind === 'team' ? sel : (sel.kind === 'person' && sel.unit.kind === 'team' ? sel.unit : null);
    const dots = geo.dots;
    geo.dotPos = new Map();
    const maxByHq = new Map();
    sec.team.forEach((st, t) => {
      const hqNode = t.parent.parent;
      let maxR = maxByHq.get(hqNode) || RING.haloIn * R;
      const span = st.a1 - st.a0;
      const inSel = D.isWithin(t, sel) || t === selTeam;
      t.members.forEach(m => {
        const d = dots.get(m);
        const a = st.a0 + d.u * span;
        const r = d.rho * R;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        geo.dotPos.set(m, [x, y, d.size, a, r]);
        if (r + d.size > maxR) maxR = r + d.size;
        maxByHq.set(hqNode, maxR);
        let col = A.personColor(m, lens);
        let alpha = 1;
        if (sel.kind !== 'root' && !inSel && lens === 'structure') alpha = 0.42;
        if (t === hiTeam) alpha = 1;
        const key = col + '|' + alpha;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push([x, y, d.size * (m.role === 'lead' ? 1.35 : 1)]);
      });
    });
    sec.maxByHq = maxByHq;
    buckets.forEach((arr, key) => {
      const [col, alpha] = key.split('|');
      ctx.globalAlpha = +alpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      arr.forEach(([x, y, s]) => { ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, TAU); });
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    // 막힘 렌즈: 막힌 점에 빛 번짐
    if (lens === 'blocked') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      geo.dotPos.forEach(([x, y, s], m) => {
        if (!m.blocked) return;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, s * 4 + 3);
        gr.addColorStop(0, 'rgba(208,59,59,0.45)'); gr.addColorStop(1, 'rgba(208,59,59,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, s * 4 + 3, 0, TAU); ctx.fill();
      });
      ctx.restore();
    }

    // 강조한 팀: 점 무리를 감싸는 호
    [selTeam, hiTeam].forEach((t, i) => {
      if (!t) return;
      const st = sec.team.get(t);
      const ds = t.members.map(m => geo.dotPos.get(m));
      const rMax = Math.max(...ds.map(d => d[4])) + 5;
      const r0 = RING.haloIn * R - 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r0, st.a0 - 0.004, st.a1 + 0.004);
      ctx.arc(cx, cy, rMax, st.a1 + 0.004, st.a0 - 0.004, true);
      ctx.closePath();
      ctx.strokeStyle = i === 0 ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // 조직 점
    function node(x, y, r, filled, strong) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = filled ? (strong ? '#FFFFFF' : '#C9D3E3') : C.space;
      ctx.fill();
      ctx.lineWidth = strong ? 1.6 : 1.2;
      ctx.strokeStyle = strong ? '#FFFFFF' : 'rgba(205,216,234,0.85)';
      ctx.stroke();
    }
    sec.hq.forEach(s => {
      s.node.children.forEach(d => {
        const sd = sec.div.get(d);
        d.children.forEach(t => {
          const [x, y] = P(mid(sec.team.get(t)), RING.team * R);
          const strong = pathSet.has(t);
          const blk = lens === 'blocked' && t.blocked > 0;
          ctx.beginPath(); ctx.arc(x, y, strong ? 3 : 2.1, 0, TAU);
          ctx.fillStyle = blk ? C.critical : strong ? '#FFFFFF' : '#B9C4D6';
          ctx.fill();
        });
        const [x, y] = P(mid(sd), RING.div * R);
        node(x, y, 3.4, false, pathSet.has(d));
      });
      const [x, y] = P(mid(s), RING.hq * R);
      node(x, y, 4.6, s.node === (focusHq || null), pathSet.has(s.node));
    });
    // 중심(회사)
    ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, TAU);
    ctx.fillStyle = sel.kind === 'root' ? '#FFFFFF' : C.space; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();

    // 호버한 점 테두리
    if (hot && hot.kind === 'person' && geo.dotPos.has(hot)) {
      const [x, y, s] = geo.dotPos.get(hot);
      ctx.beginPath(); ctx.arc(x, y, s + 3, 0, TAU);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    if (sel.kind === 'person' && geo.dotPos.has(sel)) {
      const [x, y, s] = geo.dotPos.get(sel);
      ctx.beginPath(); ctx.arc(x, y, s + 4.5, 0, TAU);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke();
    }

    drawLabels(ctx, { R, cx, cy, sec, focusHq, pathSet, lens, sel });
  }

  function drawLabels(ctx, { R, cx, cy, sec, focusHq, pathSet, lens }) {
    // 바깥 이름표: 고른 본부는 팀 이름, 나머지는 본부 이름
    const items = [];
    sec.hq.forEach(s => {
      const rl = (sec.maxByHq.get(s.node) || RING.haloIn * R) + 10;
      if (focusHq && s.node === focusHq) {
        s.node.children.forEach(d => d.children.forEach(t => {
          const st = sec.team.get(t);
          items.push({ a: (st.a0 + st.a1) / 2, span: st.a1 - st.a0, node: t, text: t.name, count: t.memberCount, weight: 500, size: 12, rl });
        }));
      } else {
        items.push({ a: (s.a0 + s.a1) / 2, span: s.a1 - s.a0, node: s.node, text: s.node.name, count: s.node.people, weight: 600, size: 12.5, hq: true, rl });
      }
    });
    // 겹치면 큰 쪽을 남긴다
    const order = items.slice().sort((a, b) => b.count - a.count);
    const kept = [];
    order.forEach(it => {
      if (it.span * it.rl < 9) return;
      if (kept.some(k => angDist(k.a, it.a) < 14 / Math.min(k.rl, it.rl))) return;
      kept.push(it);
    });
    kept.forEach(it => {
      const strong = pathSet.has(it.node);
      let fill = strong ? '#FFFFFF' : it.hq ? '#C3CCDB' : C.ink2;
      if (lens === 'blocked' && it.node.blocked > 0 && !it.hq) fill = strong ? '#FFFFFF' : '#E7A3A3';
      ctx.font = A.font(it.size, strong ? 600 : it.weight);
      const label = it.hq ? it.text : it.text;
      const tw = ctx.measureText(label).width;
      A.radialText(ctx, label, cx, cy, it.rl, it.a, fill);
      // 숫자는 이름 뒤에 작게
      ctx.font = A.mono(10.5);
      const num = lens === 'blocked' ? (it.node.blocked ? `막힘 ${it.node.blocked}` : '') : String(it.count);
      if (num) A.radialText(ctx, num, cx, cy, it.rl + tw + 7, it.a, lens === 'blocked' ? '#E08A8A' : C.ink3);
    });

    // 고른 본부: 안쪽 호에 본부 이름, 부문 점 옆에 부문 이름
    if (focusHq) {
      focusHq.children.forEach(d => {
        const sd = sec.div.get(d);
        const a = (sd.a0 + sd.a1) / 2;
        const x = cx + Math.cos(a) * RING.div * R, y = cy + Math.sin(a) * RING.div * R;
        ctx.font = A.font(11.5, pathSet.has(d) ? 600 : 500);
        ctx.textBaseline = 'middle';
        const left = Math.cos(a) < 0;
        ctx.textAlign = left ? 'right' : 'left';
        const dx = left ? -9 : 9;
        A.haloText(ctx, d.name, x + dx, y - 1, pathSet.has(d) ? '#FFFFFF' : '#C9D2E0');
      });
    }
    // 가운데 이름
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = A.font(12.5, 600);
    A.haloText(ctx, D.root.name, cx, cy + 24, '#FFFFFF');
    ctx.font = A.font(11);
    A.haloText(ctx, `${D.root.head.name} ${D.root.head.title}`, cx, cy + 39, C.ink3);
  }

  function angDist(a, b) {
    let d = Math.abs(a - b) % TAU;
    return d > Math.PI ? TAU - d : d;
  }

  /* ---------- 고르기 ---------- */
  function hitTest(x, y) {
    if (!geo || !geo.frame) return null;
    const { R, cx, cy, sec } = geo.frame;
    const dx = x - cx, dy = y - cy;
    const rho = Math.hypot(dx, dy);
    if (rho < 0.12 * R) return { node: D.root };
    let a = Math.atan2(dy, dx);
    const inSpan = s => { const d = norm(a - s.a0); return d <= norm(s.a1 - s.a0) + 1e-9 ? d : null; };
    const hq = sec.hq.find(s => inSpan(s) != null);
    if (!hq) return null;
    if (rho < (RING.hq + RING.div) / 2 * R) return { node: hq.node };
    const div = hq.node.children.find(d => inSpan(sec.div.get(d)) != null);
    if (rho < (RING.div + RING.team) / 2 * R) return div ? { node: div } : { node: hq.node };
    if (!div) return { node: hq.node };
    const team = div.children.find(t => inSpan(sec.team.get(t)) != null);
    if (!team) return { node: div };
    if (rho < RING.haloIn * R - 4) return { node: team };
    // 가장 가까운 팀원
    let best = null, bd = Infinity;
    team.members.forEach(m => {
      const p = geo.dotPos && geo.dotPos.get(m);
      if (!p) return;
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bd) { bd = d; best = m; }
    });
    if (best && bd < Math.max(7, geo.dotPos.get(best)[2] + 5)) return { node: best };
    const focusHq = geo.state.focus >= 0 ? hqs[geo.state.focus] : null;
    return { node: focusHq === hq.node ? team : (rho > RING.haloOut * R + 6 ? hq.node : team) };
  }
  function norm(a) { return ((a % TAU) + TAU) % TAU; }

  /* ---------- 전환 ---------- */
  function goTo(focusHq, animate = true) {
    const from = geo ? geo.state : null;
    const to = targetState(focusHq);
    const R = cv ? frame().R : 300;
    const toDots = dotLayout(to, R);
    if (!from || !animate) {
      geo = Object.assign(geo || {}, { state: to, dots: toDots, target: to });
      cv && cv.invalidate();
      return;
    }
    if (anim) anim.stop();
    const fromDots = geo.dots;
    const dRot = ((to.rot - from.rot + Math.PI * 3) % TAU) - Math.PI;
    geo.target = to;
    anim = A.tween(900, k => {
      geo.state = {
        rot: from.rot + dRot * k,
        spans: from.spans.map((s, i) => s + (to.spans[i] - s) * k),
        focus: k < 0.5 ? from.focus : to.focus,
      };
      const cur = new Map();
      toDots.forEach((b, m) => {
        const a = fromDots.get(m) || b;
        cur.set(m, { u: a.u + (b.u - a.u) * k, rho: a.rho + (b.rho - a.rho) * k, size: a.size + (b.size - a.size) * k });
      });
      geo.dots = cur;
      cv.drawNow();
    }, () => { geo.state = to; geo.dots = toDots; anim = null; cv.drawNow(); });
  }

  A.concepts.orbit = {
    hint: '본부나 팀을 누르면 그쪽 부채꼴이 넓어집니다 · 가운데를 누르거나 Esc로 전체',
    legend() {
      return [
        { shape: 'ring', label: '가운데부터 회사 · 본부 · 부문 · 팀' },
        { shape: 'dot', color: C.member, label: '점 하나 = 팀원 1명' },
        { shape: 'line', label: '선 = 보고 라인' },
      ];
    },
    legendLevel: () => 'person',
    mount(host) {
      hqs = D.root.children;
      geo = null;
      cv = A.makeCanvas(host, draw);
      cv.canvas.setAttribute('aria-label', '회사 전체를 동심원으로 그린 조직도. 안쪽부터 본부, 부문, 팀, 팀원 순서입니다.');
      cv.onResize = () => { if (geo) { geo.dots = dotLayout(geo.target || geo.state, frame().R); } };
      goTo(A.hqOfSel(), false);
      handlers.move = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const hit = hitTest(x, y);
        const changed = (hit && hit.node) !== (hoverHit && hoverHit.node);
        hoverHit = hit;
        cv.canvas.style.cursor = hit ? 'pointer' : 'default';
        A.hover(hit && hit.node, x, y);
        if (changed) cv.invalidate();
      };
      handlers.leave = () => { hoverHit = null; A.hover(null); cv.invalidate(); };
      handlers.click = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const hit = hitTest(x, y);
        A.select(hit ? hit.node : D.root);
      };
      cv.canvas.addEventListener('pointermove', handlers.move);
      cv.canvas.addEventListener('pointerleave', handlers.leave);
      cv.canvas.addEventListener('click', handlers.click);
    },
    unmount() {
      if (anim) anim.stop();
      anim = null;
      cv.destroy();
      cv = null; geo = null; hoverHit = null; highlightNode = null;
    },
    onSelect(node) {
      const hq = D.hqOf(node);
      const cur = geo.target && geo.target.focus >= 0 ? hqs[geo.target.focus] : null;
      if (hq !== cur) goTo(hq, true);
      else cv.invalidate();
    },
    onLens() { cv.invalidate(); },
    highlight(node) { highlightNode = node; cv.invalidate(); },
    invalidate() { cv && cv.invalidate(); },
  };

  A.hqOfSel = () => D.hqOf(A.state.sel);
})();
