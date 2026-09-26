/* E안 · 천구 — 눈금판처럼 동심원의 호. 테두리 눈금 = 사람 수. 누르면 그 조직이 한 바퀴를 차지한다. */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData, C = A.C;
  const TAU = Math.PI * 2;
  const OFF = -Math.PI / 2; // 12시에서 시작
  const DISC = 0.285, BAND0 = 0.305, BAND1 = 0.80, PEOPLE0 = 0.815, PEOPLE1 = 0.872, RIM = 0.895;

  let cv, root, byData, focus, geo = new Map(), anim, rimAlpha = 1, rimFocus = null;
  let hover = null, hoverAngle = null, highlightNode = null, handlers = {};

  function build() {
    root = d3.hierarchy(D.root, D.childAccessor({ leaves: 'people', heads: true }))
      .sum(d => (d.kind === 'person' ? 1 : 0));
    d3.partition().size([TAU, 1])(root);
    byData = new Map();
    root.each(n => byData.set(n.data, n));
  }
  const unitLevels = f => (f.data.kind === 'root' ? 3 : f.data.kind === 'hq' ? 2 : f.data.kind === 'div' ? 1 : 0);
  const isAnc = (a, n) => { let c = n; while (c) { if (c === a) return true; c = c.parent; } return false; };

  // 초점 f일 때 각 마디의 목표 모양 [a0, a1, r0, r1] (r은 R 배수)
  function targetFor(f) {
    const L = unitLevels(f);
    const span = f.x1 - f.x0;
    const out = new Map();
    root.each(n => {
      if (n === root) return;
      let a0, a1;
      if (isAnc(f, n)) { a0 = (n.x0 - f.x0) / span * TAU; a1 = (n.x1 - f.x0) / span * TAU; }
      else if (n.x1 <= f.x0 + 1e-12) { a0 = a1 = 0; }
      else if (n.x0 >= f.x1 - 1e-12) { a0 = a1 = TAU; }
      else { a0 = 0; a1 = TAU; } // f의 조상
      let r0, r1;
      if (n.data.kind === 'person') {
        if (L === 0) { r0 = BAND0; r1 = PEOPLE1; } else { r0 = PEOPLE0; r1 = PEOPLE1; }
        if (!isAnc(f, n)) { r0 = r1 = PEOPLE1; }
      } else {
        const rel = n.depth - f.depth;
        if (rel >= 1 && rel <= L) {
          // 바깥쪽일수록 얇게: 이름이 긴 윗단계에 두께를 더 준다
          const weights = [1.35, 1.05, 0.85].slice(0, L);
          const sum = weights.reduce((a, b) => a + b, 0);
          const unit = (BAND1 - BAND0) / sum;
          r0 = BAND0 + weights.slice(0, rel - 1).reduce((a, b) => a + b, 0) * unit;
          r1 = r0 + weights[rel - 1] * unit - 0.008;
        } else if (rel < 1) { r0 = r1 = BAND0; }
        else { r0 = r1 = BAND1; }
      }
      out.set(n, [a0, a1, r0, r1]);
    });
    return out;
  }

  function frame() {
    const w = cv.w, h = cv.h;
    const top = w < 560 ? 104 : 64;
    const R = Math.max(100, Math.min((h - top - 30) / 2 / 1.02, (w - 60) / 2 / 1.08));
    return { R, cx: w / 2, cy: top + (h - top - 30) / 2 };
  }

  /* ---------- 그리기 ---------- */
  function unitFill(n, lens, hot) {
    const d = n.data;
    let base = d.kind === 'hq' ? '#1B2438' : d.kind === 'div' ? '#1E283D' : '#233047';
    if (lens !== 'structure') base = A.unitFill(d, lens, base);
    if (hot) return d3.color(base).brighter(0.7).formatHex();
    return base;
  }

  function draw(ctx, w, h) {
    if (!geo.size) return;
    const { R, cx, cy } = frame();
    const lens = A.state.lens;
    const sel = A.state.sel;
    const hotData = highlightNode || (hover && hover.data) || null;
    const hotSet = new Set(hotData ? D.pathOf(hotData) : []);
    const selSet = new Set(D.pathOf(sel));

    // 테두리 원판
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.99, 0, TAU);
    ctx.fillStyle = 'rgba(12,17,27,0.6)'; ctx.fill();

    // 조직 호
    const units = [], people = [];
    geo.forEach((g, n) => {
      if (g[1] - g[0] < 1e-6 || g[3] - g[2] < 1e-6) return;
      if (n.data.kind === 'person') people.push([n, g]); else units.push([n, g]);
    });
    units.forEach(([n, g]) => {
      const [a0, a1, r0, r1] = g;
      const pad = Math.min((a1 - a0) * 0.25, n.data.kind === 'hq' ? 0.006 : n.data.kind === 'div' ? 0.004 : 0.0025);
      ctx.beginPath();
      ctx.arc(cx, cy, r1 * R, a0 + pad + OFF, a1 - pad + OFF);
      ctx.arc(cx, cy, r0 * R, a1 - pad + OFF, a0 + pad + OFF, true);
      ctx.closePath();
      ctx.fillStyle = unitFill(n, lens, hotSet.has(n.data));
      ctx.fill();
      if (selSet.has(n.data) && n.data === sel) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke(); }
      else if (lens === 'blocked' && n.data.kind === 'team' && n.data.blocked) { ctx.strokeStyle = 'rgba(240,148,148,0.5)'; ctx.lineWidth = 1; ctx.stroke(); }
    });

    // 사람 고리: 좁으면 눈금선, 넓으면 칸
    const sample = people.length ? people[0][1] : null;
    people.forEach(([n, g]) => {
      const [a0, a1, r0, r1] = g;
      const arcW = (a1 - a0) * r1 * R;
      const p = n.data;
      let col = A.personColor(p, lens);
      const hot = hotData === p;
      if (arcW < 3.2) {
        const a = (a0 + a1) / 2 + OFF;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0 * R, cy + Math.sin(a) * r0 * R);
        ctx.lineTo(cx + Math.cos(a) * r1 * R, cy + Math.sin(a) * r1 * R);
        ctx.strokeStyle = hot ? '#FFFFFF' : col;
        ctx.lineWidth = Math.max(0.6, Math.min(1.6, arcW * 0.62));
        ctx.globalAlpha = A.isHead(p) || hot ? 1 : 0.85;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        const pad = Math.min(1.2 / (r1 * R), (a1 - a0) * 0.2);
        ctx.beginPath();
        ctx.arc(cx, cy, r1 * R, a0 + pad + OFF, a1 - pad + OFF);
        ctx.arc(cx, cy, r0 * R, a1 - pad + OFF, a0 + pad + OFF, true);
        ctx.closePath();
        const big = (r1 - r0) > 0.2;
        ctx.fillStyle = big ? '#141B29' : col;
        ctx.fill();
        if (big) {
          ctx.strokeStyle = hot || sel === p ? '#FFFFFF' : col; ctx.lineWidth = sel === p ? 2 : 1.3; ctx.stroke();
        } else if (hot || sel === p) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; ctx.stroke(); }
      }
    });

    drawRim(ctx, R, cx, cy);
    drawUnitLabels(ctx, units, R, cx, cy, lens, hotSet);
    drawPeopleLabels(ctx, people, R, cx, cy, lens);
    drawAlidade(ctx, R, cx, cy);
    drawCenter(ctx, R, cx, cy, lens);
    void sample;
  }

  function niceStep(N) {
    const target = N / 18;
    const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500];
    return steps.find(s => s >= target) || 500;
  }
  function drawRim(ctx, R, cx, cy) {
    if (!rimFocus) return;
    const N = rimFocus.value;
    const major = niceStep(N);
    const minor = major >= 10 ? major / 5 : major >= 2 ? 1 : 0;
    ctx.save();
    ctx.globalAlpha = rimAlpha;
    ctx.beginPath(); ctx.arc(cx, cy, RIM * R, 0, TAU);
    ctx.strokeStyle = 'rgba(170,190,230,0.3)'; ctx.lineWidth = 1; ctx.stroke();
    const tick = (c, len, lw, alpha) => {
      const a = c / N * TAU + OFF;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * RIM * R, cy + Math.sin(a) * RIM * R);
      ctx.lineTo(cx + Math.cos(a) * (RIM * R + len), cy + Math.sin(a) * (RIM * R + len));
      ctx.strokeStyle = `rgba(190,205,235,${alpha})`; ctx.lineWidth = lw; ctx.stroke();
    };
    if (minor) for (let c = 0; c < N; c += minor) if (c % major) tick(c, 4, 1, 0.35);
    ctx.font = A.mono(10.5);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let c = 0; c < N; c += major) {
      tick(c, 8, 1.2, 0.75);
      const a = c / N * TAU + OFF;
      const rr = RIM * R + 20;
      // 끝 눈금이 0과 겹치면 생략
      if (c > 0 && (N - c) / N * TAU * rr < 44) continue;
      ctx.fillStyle = c === 0 ? C.ink2 : C.ink3;
      ctx.fillText(A.fmt(c), cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.restore();
  }

  function drawUnitLabels(ctx, units, R, cx, cy, lens, hotSet) {
    units.forEach(([n, g]) => {
      const [a0, a1, r0, r1] = g;
      const span = a1 - a0;
      if (span < 0.02) return;
      const rm = (r0 + r1) / 2 * R;
      const thick = (r1 - r0) * R;
      if (thick < 13) return;
      const d = n.data;
      const strong = hotSet.has(d) || d === A.state.sel;
      const base = d.kind === 'hq' ? 12.5 : d.kind === 'div' ? 12 : 11.5;
      const name = d.name;
      const mid = (a0 + a1) / 2 + OFF;
      const fill = strong ? '#FFFFFF' : '#CBD4E2';
      // 호를 따라 → 작은 글씨로 호를 따라 → 반지름 방향 → 작은 글씨로 반지름 방향
      for (const size of [base, base - 1.5]) {
        ctx.font = A.font(size, strong ? 600 : 500);
        if (A.arcTextAngle(ctx, name, rm, 0.3) + 10 / rm <= span) {
          A.arcText(ctx, name, cx, cy, rm, mid, fill, { spacing: 0.3 });
          return;
        }
      }
      for (const size of [base, base - 1.5]) {
        ctx.font = A.font(size, strong ? 600 : 500);
        const tw = ctx.measureText(name).width;
        if (tw + 10 <= thick && span * rm >= size + 3) {
          A.radialText(ctx, name, cx, cy, r0 * R + (thick - tw) / 2, mid, fill);
          return;
        }
      }
    });
  }

  function drawPeopleLabels(ctx, people, R, cx, cy, lens) {
    people.forEach(([n, g]) => {
      const [a0, a1, r0, r1] = g;
      const span = a1 - a0;
      const thick = (r1 - r0) * R;
      const rOut = r1 * R;
      const p = n.data;
      if (span * rOut < 14) return;
      const mid = (a0 + a1) / 2 + OFF;
      if (thick > 0.2 * R) {
        // 팀을 보고 있을 때: 넓은 칸 안에 이름과 할 일
        ctx.font = A.font(13, 600);
        const rName = r1 * R - 12;
        const tw = ctx.measureText(p.name).width;
        const start = rName - tw;
        A.radialText(ctx, p.name, cx, cy, start, mid, C.ink);
        ctx.font = A.font(11);
        if (p.tasks.length && span * (r0 * R + thick * 0.5) > 26) {
          const t = A.ellipsize(ctx, p.tasks[0].title, thick - tw - 40);
          if (t) {
            const tw2 = ctx.measureText(t).width;
            A.radialText(ctx, t, cx, cy, start - 12 - tw2, mid, p.tasks[0].blocked ? '#F09494' : C.ink3);
          }
        }
      } else if (thick >= 16) {
        ctx.font = A.font(10.5, 500);
        const tw = ctx.measureText(p.name).width;
        if (tw + 6 <= thick) A.radialText(ctx, p.name, cx, cy, r0 * R + (thick - tw) / 2, mid, lens === 'structure' ? '#0B101A' : '#FFFFFF');
      }
    });
  }

  function drawAlidade(ctx, R, cx, cy) {
    if (hoverAngle == null) return;
    const a = hoverAngle;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * DISC * R, cy + Math.sin(a) * DISC * R);
    ctx.lineTo(cx + Math.cos(a) * (RIM * R + 10), cy + Math.sin(a) * (RIM * R + 10));
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * (RIM * R), cy + Math.sin(a) * (RIM * R), 3, 0, TAU);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
  }

  function drawCenter(ctx, R, cx, cy, lens) {
    const f = focus.data;
    const r = DISC * R;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = '#0B101A'; ctx.fill();
    ctx.strokeStyle = 'rgba(170,190,230,0.28)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, TAU);
    ctx.strokeStyle = 'rgba(170,190,230,0.1)'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const s = Math.max(0.7, Math.min(1.25, r / 120));
    ctx.font = A.mono(10.5 * s); ctx.fillStyle = C.ink3;
    ctx.fillText(D.KIND_LABEL[f.kind], cx, cy - 46 * s);
    ctx.font = A.font(19 * s, 600); ctx.fillStyle = C.ink;
    ctx.fillText(A.ellipsize(ctx, f.name, r * 1.7), cx, cy - 26 * s);
    const head = f.kind === 'team' ? f.members[0] : f.head;
    ctx.font = A.font(11.5 * s); ctx.fillStyle = C.ink2;
    ctx.fillText(`${head.name} ${head.title}`, cx, cy - 6 * s);
    const stats = [['사람', A.fmt(f.people)], ['업무', A.fmt(f.open)], ['막힘', A.fmt(f.blocked)]];
    const colW = 52 * s;
    stats.forEach(([l, v], i) => {
      const x = cx + (i - 1) * colW;
      ctx.font = A.font(15 * s, 500);
      ctx.fillStyle = i === 2 && f.blocked ? '#F09494' : C.ink;
      ctx.fillText(v, x, cy + 20 * s);
      ctx.font = A.font(10.5 * s); ctx.fillStyle = C.ink3;
      ctx.fillText(l, x, cy + 37 * s);
    });
    if (focus.parent) {
      ctx.font = A.font(10.5 * s); ctx.fillStyle = C.ink3;
      ctx.fillText('눌러서 한 단계 위로', cx, cy + 60 * s);
    }
  }

  /* ---------- 이동 ---------- */
  function focusFor(node) {
    const n = byData.get(node);
    if (!n) return root;
    if (node.kind === 'person') return n.parent;
    return n;
  }
  function zoomTo(f, animate) {
    const prev = focus;
    focus = f;
    const to = targetFor(f);
    if (!geo.size || !animate || A.reduceMotion) { geo = to; rimFocus = f; rimAlpha = 1; cv.invalidate(); return; }
    if (anim) anim.stop();
    const from = geo;
    anim = A.tween(800, k => {
      const cur = new Map();
      to.forEach((b, n) => {
        const a = from.get(n) || b;
        cur.set(n, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]);
      });
      geo = cur;
      rimFocus = k < 0.5 ? prev : f;
      rimAlpha = Math.abs(1 - 2 * k);
      cv.drawNow();
    }, () => { geo = to; rimFocus = f; rimAlpha = 1; anim = null; cv.drawNow(); });
  }

  function pick(x, y) {
    const { R, cx, cy } = frame();
    const dx = x - cx, dy = y - cy;
    const rho = Math.hypot(dx, dy) / R;
    let a = Math.atan2(dy, dx) - OFF;
    a = ((a % TAU) + TAU) % TAU;
    if (rho < DISC) return { center: true, angle: null };
    if (rho > RIM + 0.06) return null;
    let best = null;
    geo.forEach((g, n) => {
      if (g[1] - g[0] < 1e-6) return;
      if (a < g[0] || a > g[1]) return;
      if (rho >= g[2] && rho <= g[3] + 0.004) { if (!best || n.depth > best.depth) best = n; }
    });
    // 사람 고리 바깥 테두리 쪽이면 가장 깊은 사람
    if (!best && rho > PEOPLE1) {
      geo.forEach((g, n) => { if (n.data.kind === 'person' && a >= g[0] && a <= g[1] && g[3] > g[2]) best = n; });
    }
    return { node: best, angle: a + OFF };
  }

  A.concepts.dial = {
    hint: '호를 누르면 그 조직이 한 바퀴를 차지합니다 · 가운데를 누르거나 Esc로 한 단계 위로',
    legend() {
      return [
        { shape: 'arc', label: '안쪽부터 본부 · 부문 · 팀, 호의 각도 = 인원' },
        { shape: 'line', label: '바깥 눈금선 하나 = 1명, 테두리 숫자 = 누적 인원' },
      ];
    },
    legendLevel: () => 'unit',
    mount(host) {
      if (!root) build();
      cv = A.makeCanvas(host, draw);
      cv.canvas.setAttribute('aria-label', '조직을 동심원의 호로 그린 눈금판. 각도가 인원에 비례하고 테두리 눈금은 누적 인원입니다.');
      geo = new Map();
      zoomTo(focusFor(A.state.sel), false);
      handlers.move = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const hit = pick(x, y);
        const n = hit && hit.node ? hit.node : null;
        hover = n;
        hoverAngle = hit && hit.angle != null ? hit.angle : null;
        cv.canvas.style.cursor = hit && (hit.node || hit.center) ? 'pointer' : 'default';
        A.hover(n && n.data, x, y);
        cv.invalidate();
      };
      handlers.leave = () => { hover = null; hoverAngle = null; A.hover(null); cv.invalidate(); };
      handlers.click = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const hit = pick(x, y);
        if (!hit) return;
        if (hit.center) { if (focus.parent) A.select(focus.parent.data); return; }
        if (hit.node) A.select(hit.node.data);
      };
      cv.canvas.addEventListener('pointermove', handlers.move);
      cv.canvas.addEventListener('pointerleave', handlers.leave);
      cv.canvas.addEventListener('click', handlers.click);
    },
    unmount() {
      if (anim) anim.stop();
      anim = null; hover = null; hoverAngle = null; highlightNode = null;
      cv.destroy(); cv = null;
    },
    onSelect(node) {
      const f = focusFor(node);
      if (f !== focus) zoomTo(f, true); else cv.invalidate();
    },
    onLens() { cv.invalidate(); },
    highlight(node) { highlightNode = node; cv.invalidate(); },
    invalidate() { cv && cv.invalidate(); },
  };
})();
