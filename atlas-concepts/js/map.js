/* C안 · 지도 — 보로노이 트리맵. 본부는 지방, 부문은 고을, 팀은 마을, 점 하나가 한 사람. */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData, C = A.C;
  const TAU = Math.PI * 2;
  const RX = 1000, RY = 640;
  const TONES = ['#101a2c', '#16223b', '#1b2945', '#131e34'];

  let built = null;
  let cv, zoom, transform, fitK = 1, hover = null, highlightNode = null, handlers = {};

  /* ---------- 배치 ---------- */
  function ellipse(n = 144) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pts.push([Math.cos(a) * RX, Math.sin(a) * RY]); }
    return pts;
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy || 1;
    let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  }
  function edgeDist(p, poly) {
    let m = Infinity;
    for (let i = 0; i < poly.length; i++) m = Math.min(m, segDist(p, poly[i], poly[(i + 1) % poly.length]));
    return m;
  }
  function bbox(poly) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    poly.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    return [x0, y0, x1, y1];
  }

  // 최선 후보 표본: 서로, 그리고 경계에서 고르게 떨어진 점 n개
  function sampleIn(poly, n, rng, blockers) {
    const [x0, y0, x1, y1] = bbox(poly);
    const pts = [];
    const cen = d3.polygonCentroid(poly);
    const inside = blockers.filter(b => d3.polygonContains(poly, b));
    for (let i = 0; i < n; i++) {
      if (i === 0 && !inside.some(b => dist(b, cen) < 12) && d3.polygonContains(poly, cen)) { pts.push(cen); continue; }
      let best = null, bestScore = -1;
      for (let c = 0; c < 16; c++) {
        let p, guard = 0;
        do { p = [x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0)]; } while (!d3.polygonContains(poly, p) && guard++ < 60);
        let s = edgeDist(p, poly) * 2;
        for (const q of pts) s = Math.min(s, dist(p, q));
        for (const q of inside) s = Math.min(s, dist(p, q) * 0.8);
        if (s > bestScore) { bestScore = s; best = p; }
      }
      pts.push(best);
    }
    return pts;
  }

  function build() {
    const clip = ellipse();
    const h = d3.hierarchy(D.root, d => (d.kind === 'team' ? null : d.children))
      .sum(d => (d.kind === 'team' ? d.memberCount : 0));
    let voronoi = false;
    if (d3.voronoiTreemap) {
      try {
        d3.voronoiTreemap().clip(clip).prng(D.mulberry32(11)).convergenceRatio(0.006).maxIterationCount(90)(h);
        voronoi = h.descendants().every(n => n.polygon && n.polygon.length >= 3);
      } catch (e) { voronoi = false; }
    }
    if (!voronoi) {
      // 라이브러리를 못 불러오면 사각 트리맵으로 대신한다
      d3.treemap().size([RX * 2, RY * 2]).paddingInner(3).paddingOuter(0)(h);
      h.each(n => {
        const x0 = n.x0 - RX, y0 = n.y0 - RY, x1 = n.x1 - RX, y1 = n.y1 - RY;
        n.polygon = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      });
      h.polygon = clip;
    }
    const byData = new Map();
    h.each(n => {
      n.poly = n.polygon.map(p => [p[0], p[1]]);
      n.cen = d3.polygonCentroid(n.poly);
      n.area = Math.abs(d3.polygonArea(n.poly));
      n.box = bbox(n.poly);
      byData.set(n.data, n);
    });

    // 본부 색: 이웃한 본부끼리 다른 명도가 되게 4색 칠하기
    const hqs = h.children;
    const adj = new Map(hqs.map(n => [n, new Set()]));
    hqs.forEach((a, i) => hqs.forEach((b, j) => {
      if (j <= i) return;
      const touch = a.poly.some(p => b.poly.some((q, qi) => segDist(p, q, b.poly[(qi + 1) % b.poly.length]) < 1.5));
      if (touch) { adj.get(a).add(b); adj.get(b).add(a); }
    }));
    const tone = new Map();
    hqs.slice().sort((a, b) => adj.get(b).size - adj.get(a).size).forEach(n => {
      const used = new Set(Array.from(adj.get(n)).map(m => tone.get(m)));
      tone.set(n, TONES.find(t => !used.has(t)) || TONES[0]);
    });

    // 조직장 자리(수도 표시)와 팀원 점
    const heads = [];
    heads.push({ p: D.root.head, at: [0, 0], level: 0 });
    hqs.forEach(hq => {
      heads.push({ p: hq.data.head, at: hq.cen, level: 1 });
      hq.children.forEach(dv => heads.push({ p: dv.data.head, at: dv.cen, level: 2 }));
    });
    const blockers = heads.map(x => x.at);
    const rng = D.mulberry32(5);
    const pos = new Map();
    heads.forEach(x => pos.set(x.p, x.at));
    const teams = h.leaves();
    teams.forEach(t => {
      const pts = sampleIn(t.poly, t.data.members.length, rng, blockers);
      t.data.members.forEach((m, i) => pos.set(m, pts[i]));
    });
    const areaPerPerson = h.area / D.root.memberCount;
    built = { h, byData, tone, heads, pos, teams, areaPerPerson, voronoi };
  }

  /* ---------- 화면 맞춤 ---------- */
  function fitTransform() {
    const w = cv.w, hh = cv.h;
    const top = w < 560 ? 112 : 78, bottom = 40, side = 24;
    const k = Math.min((w - side * 2) / (RX * 2), (hh - top - bottom) / (RY * 2));
    return d3.zoomIdentity.translate(w / 2, top + (hh - top - bottom) / 2).scale(k);
  }
  function nodeTransform(n) {
    const w = cv.w, hh = cv.h;
    const top = w < 560 ? 112 : 84, bottom = 60, side = 40;
    const [x0, y0, x1, y1] = n.box;
    const k = Math.min(fitK * 40, Math.max(fitK, Math.min((w - side * 2) / (x1 - x0), (hh - top - bottom) / (y1 - y0)) * 0.92));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return d3.zoomIdentity.translate(w / 2 - cx * k, top + (hh - top - bottom) / 2 - cy * k).scale(k);
  }
  function zoomToSel(animate) {
    const sel = A.state.sel;
    let target;
    if (sel.kind === 'root') target = fitTransform();
    else {
      const unit = sel.kind === 'person' ? (sel.unit.kind === 'team' ? sel.unit : sel.unit) : sel;
      const n = built.byData.get(unit);
      target = n ? nodeTransform(n) : fitTransform();
    }
    const s = d3.select(cv.canvas);
    if (animate && !A.reduceMotion) s.transition().duration(850).ease(d3.easeCubicInOut).call(zoom.transform, target);
    else s.call(zoom.transform, target);
  }

  /* ---------- 그리기 ---------- */
  function pathPoly(ctx, poly, t) {
    ctx.moveTo(t.x + poly[0][0] * t.k, t.y + poly[0][1] * t.k);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(t.x + poly[i][0] * t.k, t.y + poly[i][1] * t.k);
    ctx.closePath();
  }
  const vis = (n, t, w, h) => {
    const x0 = t.x + n.box[0] * t.k, x1 = t.x + n.box[2] * t.k, y0 = t.y + n.box[1] * t.k, y1 = t.y + n.box[3] * t.k;
    return x1 > -10 && x0 < w + 10 && y1 > -10 && y0 < h + 10;
  };

  function draw(ctx, w, h) {
    if (!built || !transform) return;
    const t = transform, k = t.k, rel = k / fitK;
    const lens = A.state.lens, sel = A.state.sel;
    const root = built.h;

    // 바다 쪽 테두리선(지도 틀)
    ctx.beginPath();
    ctx.ellipse(t.x, t.y, RX * k + 9, RY * k + 9, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(170,190,230,0.14)'; ctx.lineWidth = 1; ctx.stroke();

    // 팀 면
    built.teams.forEach(n => {
      if (!vis(n, t, w, h)) return;
      const hq = n.parent.parent;
      ctx.beginPath(); pathPoly(ctx, n.poly, t);
      ctx.fillStyle = A.unitFill(n.data, lens, built.tone.get(hq));
      ctx.fill();
    });

    // 사람 점
    const r = Math.max(1.15, Math.min(4.6, 1.2 * Math.sqrt(rel)));
    const buckets = new Map();
    const selTeam = sel.kind === 'team' ? sel : sel.kind === 'person' && sel.unit.kind === 'team' ? sel.unit : null;
    built.teams.forEach(n => {
      if (!vis(n, t, w, h)) return;
      n.data.members.forEach(m => {
        const p = built.pos.get(m);
        let col = lens === 'load' ? 'rgba(200,212,232,0.55)' : A.personColor(m, lens);
        const key = col;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push([t.x + p[0] * k, t.y + p[1] * k, m.role === 'lead' ? r * 1.35 : r]);
      });
    });
    buckets.forEach((arr, col) => {
      ctx.fillStyle = col; ctx.beginPath();
      arr.forEach(([x, y, rr]) => { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, TAU); });
      ctx.fill();
    });

    // 경계선: 팀 → 부문 → 본부 → 해안
    const stroke = (nodes, style, lw) => {
      ctx.beginPath();
      nodes.forEach(n => { if (vis(n, t, w, h)) pathPoly(ctx, n.poly, t); });
      ctx.strokeStyle = style; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
    };
    stroke(built.teams, `rgba(200,215,240,${rel > 2.5 ? 0.2 : 0.12})`, 0.7);
    const divs = root.children.flatMap(n => n.children);
    stroke(divs, 'rgba(200,215,240,0.3)', 1);
    stroke(root.children, 'rgba(218,228,246,0.62)', 1.6);
    ctx.beginPath(); pathPoly(ctx, root.poly, t);
    ctx.strokeStyle = 'rgba(228,236,250,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();

    // 조직장: 수도 표시
    built.heads.forEach(({ p, at, level }) => {
      const x = t.x + at[0] * k, y = t.y + at[1] * k;
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) return;
      const dim = lens === 'blocked' ? 0.55 : 1;
      ctx.globalAlpha = dim;
      if (level === 0) star(ctx, x, y, 7, 3);
      else if (level === 1) { circle(ctx, x, y, 4.8, null, '#F4F7FB', 1.4); circle(ctx, x, y, 1.9, '#F4F7FB'); }
      else if (rel > 1.4) diamond(ctx, x, y, 3.6);
      ctx.globalAlpha = 1;
    });

    // 고른 곳 비추기
    if (sel.kind !== 'root') {
      const unit = sel.kind === 'person' ? sel.unit : sel;
      const n = built.byData.get(unit);
      if (n) {
        ctx.beginPath(); ctx.rect(0, 0, w, h); pathPoly(ctx, n.poly, t);
        ctx.fillStyle = 'rgba(5,8,14,0.5)'; ctx.fill('evenodd');
        ctx.beginPath(); pathPoly(ctx, n.poly, t);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke();
      }
    }
    // 올린 곳
    const hot = highlightNode || (hover && hover.node);
    if (hot && hot.kind !== 'person' && hot.kind !== 'root') {
      const n = built.byData.get(hot);
      if (n) { ctx.beginPath(); pathPoly(ctx, n.poly, t); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3; ctx.stroke(); }
    }
    [hot && hot.kind === 'person' ? hot : null, sel.kind === 'person' ? sel : null].forEach((p, i) => {
      if (!p) return;
      const at = built.pos.get(p);
      if (!at) return;
      circle(ctx, t.x + at[0] * k, t.y + at[1] * k, r + (i ? 4 : 3), null, '#FFFFFF', i ? 1.8 : 1.3);
    });

    drawLabels(ctx, w, h, t, rel, lens, selTeam);
    drawFurniture(ctx, w, h, t, rel);
  }

  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function star(ctx, x, y, R, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r : R;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.strokeStyle = 'rgba(7,10,17,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  function diamond(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath();
    ctx.fillStyle = '#E4EAF4'; ctx.fill();
    ctx.strokeStyle = 'rgba(7,10,17,0.9)'; ctx.lineWidth = 1; ctx.stroke();
  }

  // 자간을 넓힌 지명 글씨
  function spaced(ctx, text, x, y, spacing, fill) {
    const chars = Array.from(text);
    const widths = chars.map(c => ctx.measureText(c).width);
    const total = widths.reduce((s, v) => s + v, 0) + spacing * (chars.length - 1);
    let cx = x - total / 2;
    ctx.textAlign = 'left';
    chars.forEach((c, i) => {
      A.haloText(ctx, c, cx, y, fill, 'rgba(7,10,17,0.85)', 4);
      cx += widths[i] + spacing;
    });
    return total;
  }

  function drawLabels(ctx, w, h, t, rel, lens, selTeam) {
    const placed = [];
    const overlaps = b => placed.some(a => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    const aHq = 1 - ramp(rel, 1.9, 2.8);
    const aDiv = ramp(rel, 1.5, 2.1) * (1 - ramp(rel, 6.5, 8.5));
    const aTeam = ramp(rel, 2.8, 3.6);
    const aPerson = ramp(rel, 7, 9);
    const S = p => [t.x + p[0] * t.k, t.y + p[1] * t.k];
    const root = built.h;
    ctx.textBaseline = 'middle';

    if (aHq > 0.02) {
      root.children.slice().sort((a, b) => b.area - a.area).forEach(n => {
        const [x, y] = S(n.cen);
        ctx.font = A.font(13, 600);
        const est = Array.from(n.data.name).reduce((s, c) => s + ctx.measureText(c).width + 3, 0);
        // 수도 표시 아래가 막히면 위로
        // 수도 표시 아래 → 위 → 오른쪽 → 왼쪽 순서로 빈자리를 찾는다
        const spots = [[0, 15], [0, -38], [est / 2 + 14, -8], [-est / 2 - 14, -8]];
        let spot = null, box = null;
        for (const [ox, oy] of spots) {
          const b = [x + ox - est / 2 - 2, y + oy - 8, x + ox + est / 2 + 2, y + oy + 22];
          if (!overlaps(b)) { spot = [ox, oy]; box = b; break; }
        }
        if (!spot) return;
        placed.push(box);
        ctx.globalAlpha = aHq;
        spaced(ctx, n.data.name, x + spot[0], y + spot[1], 3, '#E6ECF6');
        ctx.font = A.mono(10.5); ctx.textAlign = 'center';
        const sub = lens === 'blocked' ? `막힘 ${n.data.blocked}` : lens === 'load' ? `1인당 ${A.fmt1(A.loadOf(n.data))}` : `${A.fmt(n.data.people)}명`;
        A.haloText(ctx, sub, x + spot[0], y + spot[1] + 15, lens === 'blocked' ? '#F09494' : C.ink2, 'rgba(7,10,17,0.85)', 3.5);
        ctx.globalAlpha = 1;
      });
    }
    if (aDiv > 0.02) {
      root.children.flatMap(n => n.children).sort((a, b) => b.area - a.area).forEach(n => {
        if (!vis(n, t, w, h)) return;
        const [x, y] = S(n.cen);
        ctx.font = A.font(12, 600);
        const tw = ctx.measureText(n.data.name).width;
        const bw = (n.box[2] - n.box[0]) * t.k;
        if (tw > bw * 0.9) return;
        const box = [x - tw / 2 - 2, y - 22, x + tw / 2 + 2, y - 4];
        if (overlaps(box)) return;
        placed.push(box);
        ctx.globalAlpha = aDiv; ctx.textAlign = 'center';
        A.haloText(ctx, n.data.name, x, y - 13, '#D6DEEA', 'rgba(7,10,17,0.88)', 4);
        ctx.globalAlpha = 1;
      });
    }
    if (aTeam > 0.02) {
      built.teams.slice().sort((a, b) => b.area - a.area).forEach(n => {
        if (!vis(n, t, w, h)) return;
        const [x, y] = S(n.cen);
        ctx.font = A.font(11.5, 500);
        const tw = ctx.measureText(n.data.name).width;
        const bw = (n.box[2] - n.box[0]) * t.k;
        if (tw > bw * 0.95) return;
        const yy = y - 12;
        const box = [x - tw / 2 - 2, yy - 8, x + tw / 2 + 2, yy + 8];
        if (overlaps(box)) return;
        placed.push(box);
        ctx.globalAlpha = aTeam; ctx.textAlign = 'center';
        const strong = n.data === selTeam;
        let fill = strong ? '#FFFFFF' : '#C9D2E0';
        if (lens === 'blocked' && n.data.blocked) fill = '#F3B0B0';
        A.haloText(ctx, n.data.name, x, yy, fill, 'rgba(7,10,17,0.9)', 3.5);
        ctx.globalAlpha = 1;
      });
    }
    if (aPerson > 0.02) {
      const r = Math.max(1.15, Math.min(4.6, 1.2 * Math.sqrt(rel)));
      ctx.font = A.font(10.5, 500);
      built.teams.forEach(n => {
        if (!vis(n, t, w, h)) return;
        n.data.members.forEach(m => {
          const [x, y] = S(built.pos.get(m));
          if (x < 0 || x > w || y < 0 || y > h) return;
          const tw = ctx.measureText(m.name).width;
          const box = [x + r + 3, y - 7, x + r + 5 + tw, y + 7];
          if (overlaps(box)) return;
          placed.push(box);
          ctx.globalAlpha = aPerson; ctx.textAlign = 'left';
          A.haloText(ctx, m.name, x + r + 4, y, m.blocked && lens === 'blocked' ? '#F3B0B0' : C.ink2, 'rgba(7,10,17,0.9)', 3);
          ctx.globalAlpha = 1;
        });
      });
    }
  }

  // 축척과 위치도
  function drawFurniture(ctx, w, h, t, rel) {
    const right = w - 18, baseY = h - 66;
    // 축척: 이 넓이 = N명
    const choices = [200, 100, 50, 20, 10, 5, 2, 1];
    let N = 0, side = 0;
    for (const c of choices) {
      side = Math.sqrt(built.areaPerPerson * c) * t.k;
      if (side <= 56) { N = c; break; }
    }
    // 한 사람 넓이도 너무 크게 보일 만큼 확대했으면 축척은 숨긴다
    if (!N) { drawLocator(ctx, w, h, t, rel, right, baseY); return; }
    side = Math.sqrt(built.areaPerPerson * N) * t.k;
    ctx.font = A.font(11.5);
    const label = `= ${N}명`;
    const lw = ctx.measureText(label).width;
    const sx = right - lw - 8 - side, sy = baseY - side;
    ctx.fillStyle = 'rgba(170,190,230,0.14)'; ctx.fillRect(sx, sy, side, side);
    ctx.strokeStyle = 'rgba(200,215,240,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(sx + 0.5, sy + 0.5, side - 1, side - 1);
    ctx.fillStyle = C.ink2; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, right - lw, sy + side / 2);
    ctx.font = A.font(10.5); ctx.fillStyle = C.ink3; ctx.textAlign = 'right';
    ctx.fillText('축척', sx - 8, sy + side / 2);
    drawLocator(ctx, w, h, t, rel, right, sy - 16);
  }

  // 위치도: 확대했을 때만
  function drawLocator(ctx, w, h, t, rel, right, bottomY) {
    if (rel < 1.25) return;
    const mw = 118, mh = mw * RY / RX;
    const mx = right - mw, my = bottomY - mh;
    const mk = mw / (RX * 2);
    const M = p => [mx + (p[0] + RX) * mk, my + (p[1] + RY) * mk];
    ctx.fillStyle = 'rgba(10,14,23,0.85)';
    ctx.beginPath(); ctx.ellipse(mx + mw / 2, my + mh / 2, mw / 2 + 5, mh / 2 + 5, 0, 0, TAU); ctx.fill();
    ctx.beginPath();
    built.h.children.forEach(n => { const p0 = M(n.poly[0]); ctx.moveTo(p0[0], p0[1]); n.poly.slice(1).forEach(p => { const q = M(p); ctx.lineTo(q[0], q[1]); }); ctx.closePath(); });
    ctx.strokeStyle = 'rgba(200,215,240,0.35)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(mx + mw / 2, my + mh / 2, mw / 2, mh / 2, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(220,230,248,0.7)'; ctx.lineWidth = 1; ctx.stroke();
    // 지금 보이는 영역
    const [ax, ay] = t.invert([0, 0]), [bx, by] = t.invert([w, h]);
    const p0 = M([ax, ay]), p1 = M([bx, by]);
    ctx.save();
    ctx.beginPath(); ctx.rect(mx - 6, my - 6, mw + 12, mh + 12); ctx.clip();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2;
    ctx.strokeRect(p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1]);
    ctx.restore();
    ctx.font = A.font(10.5); ctx.fillStyle = C.ink3; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('위치도', mx - 8, my + 10);
  }

  /* ---------- 고르기 ---------- */
  function locate(x, y) {
    const [lx, ly] = transform.invert([x, y]);
    const root = built.h;
    if (!d3.polygonContains(root.poly, [lx, ly])) return null;
    const team = built.teams.find(n => lx >= n.box[0] && lx <= n.box[2] && ly >= n.box[1] && ly <= n.box[3] && d3.polygonContains(n.poly, [lx, ly]));
    if (!team) return null;
    let person = null, best = Infinity;
    const rel = transform.k / fitK;
    const r = Math.max(1.15, Math.min(4.6, 1.2 * Math.sqrt(rel)));
    if (rel >= 1.8) {
      team.data.members.forEach(m => {
        const p = built.pos.get(m);
        const d = Math.hypot(transform.x + p[0] * transform.k - x, transform.y + p[1] * transform.k - y);
        if (d < best) { best = d; person = m; }
      });
      if (best > Math.max(7, r + 4)) person = null;
    }
    const path = D.pathOf(team.data);
    if (person) path.push(person);
    return { path, rel };
  }
  function hoverTarget(loc) {
    if (!loc) return null;
    const { path, rel } = loc;
    const last = path[path.length - 1];
    if (last.kind === 'person') return last;
    if (rel < 1.9) return path[1];
    if (rel < 3.2) return path[2];
    return path[3];
  }

  A.concepts.map = {
    hint: '스크롤로 확대, 끌어서 이동 · 지역을 누르면 한 단계 안으로 · Esc로 한 단계 밖으로',
    legend() {
      return [
        { shape: 'cell', label: '구역 = 조직, 넓이 = 인원' },
        { shape: 'dot', color: C.member, label: '점 하나 = 1명' },
        { shape: 'star', label: '★ 대표 · ◉ 본부장 · ◆ 부문장' },
      ];
    },
    legendLevel: lens => (lens === 'structure' ? 'person' : 'unit'),
    mount(host) {
      if (!built) build();
      cv = A.makeCanvas(host, draw);
      cv.canvas.setAttribute('aria-label', '조직을 한 장의 지도로 그린 그림. 본부는 지방, 부문은 고을, 팀은 마을이며 넓이가 인원에 비례합니다.');
      zoom = d3.zoom().clickDistance(4).on('zoom', e => { transform = e.transform; cv.invalidate(); });
      d3.select(cv.canvas).call(zoom).on('dblclick.zoom', null);
      cv.onResize = () => {
        const f = fitTransform();
        fitK = f.k;
        zoom.scaleExtent([fitK * 0.8, fitK * 42]).translateExtent([[-RX * 2.2, -RY * 2.2], [RX * 2.2, RY * 2.2]]);
        zoomToSel(false);
      };
      handlers.move = e => {
        if (!transform) return;
        const [x, y] = A.pointer(e, cv.canvas);
        const target = hoverTarget(locate(x, y));
        const node = target;
        if ((node || null) !== (hover && hover.node || null)) { hover = node ? { node } : null; cv.invalidate(); }
        cv.canvas.style.cursor = node ? 'pointer' : 'grab';
        A.hover(node, x, y);
      };
      handlers.leave = () => { hover = null; A.hover(null); cv.invalidate(); };
      handlers.click = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const loc = locate(x, y);
        if (!loc) { A.select(D.root); return; }
        const clicked = loc.path;
        const selPath = D.pathOf(A.state.sel);
        let i = 0;
        while (i < clicked.length && i < selPath.length && clicked[i] === selPath[i]) i++;
        // i = 공통 조상 다음 단계
        A.select(clicked[Math.min(i, clicked.length - 1)]);
      };
      cv.canvas.addEventListener('pointermove', handlers.move);
      cv.canvas.addEventListener('pointerleave', handlers.leave);
      cv.canvas.addEventListener('click', handlers.click);
    },
    unmount() {
      d3.select(cv.canvas).interrupt().on('.zoom', null);
      cv.destroy(); cv = null; transform = null; hover = null; highlightNode = null;
    },
    onSelect() { zoomToSel(true); cv.invalidate(); },
    onLens() { cv.invalidate(); },
    highlight(node) { highlightNode = node; cv.invalidate(); },
    invalidate() { cv && cv.invalidate(); },
  };
})();
