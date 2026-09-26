/* B안 · 성단 — 원 안의 원. 넓이 = 인원. 누르면 그 원으로 확대한다. */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData, C = A.C;
  const TAU = Math.PI * 2;
  const S = 1000;

  let cv, root, byData, view, focus, anim, hover = null, highlightNode = null, handlers = {};

  function build() {
    root = d3.hierarchy(D.root, D.childAccessor({ leaves: 'people', heads: true }))
      .sum(d => (d.kind === 'person' ? 1 : 0))
      .sort((a, b) => b.value - a.value);
    d3.pack().size([S, S]).padding(d => (d.depth === 0 ? 14 : d.depth === 1 ? 7 : d.depth === 2 ? 4 : 1.4))(root);
    byData = new Map();
    root.each(n => byData.set(n.data, n));
  }

  // 화면: 가운데 정렬, 위쪽에 경로 글자 자리를 남긴다
  function frame() {
    const w = cv.w, h = cv.h;
    const top = w < 560 ? 108 : 70, bottom = 34;
    const size = Math.max(120, Math.min(w - 40, h - top - bottom));
    return { cx: w / 2, cy: top + (h - top - bottom) / 2, size };
  }
  const viewOf = n => [n.x, n.y, n.r * 2 * 1.04];

  function toScreen(v, f) {
    const k = f.size / v[2];
    return { k, x: x => (x - v[0]) * k + f.cx, y: y => (y - v[1]) * k + f.cy };
  }

  function draw(ctx, w, h) {
    if (!view) return;
    const f = frame();
    const T = toScreen(view, f);
    const k = T.k;
    const lens = A.state.lens;
    const sel = A.state.sel;
    const hot = highlightNode ? byData.get(highlightNode) : hover;
    const hotPath = new Set(hot ? hot.ancestors() : []);

    const inFocus = n => { let c = n; while (c) { if (c === focus) return true; c = c.parent; } return false; };
    const visible = n => {
      const r = n.r * k, x = T.x(n.x), y = T.y(n.y);
      return r > 0.35 && x + r > -20 && x - r < w + 20 && y + r > -20 && y - r < h + 20;
    };

    // 조직 원
    const units = [];
    root.each(n => { if (n.data.kind !== 'person' && n.depth > 0 && visible(n)) units.push(n); });
    units.forEach(n => {
      const x = T.x(n.x), y = T.y(n.y), r = n.r * k;
      const inside = inFocus(n);
      ctx.globalAlpha = inside ? 1 : 0.32;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      const d = n.data.kind;
      ctx.fillStyle = d === 'hq' ? 'rgba(120,140,185,0.055)' : d === 'div' ? 'rgba(120,140,185,0.05)' : 'rgba(135,155,200,0.08)';
      ctx.fill();
      let stroke = d === 'hq' ? 'rgba(175,195,235,0.34)' : d === 'div' ? 'rgba(175,195,235,0.2)' : 'rgba(175,195,235,0.26)';
      let lw = d === 'hq' ? 1.1 : 1;
      if (lens === 'blocked' && d === 'team' && n.data.blocked > 0) { stroke = 'rgba(208,59,59,0.85)'; lw = 1.2; }
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // 사람
    const leaves = [];
    root.leaves().forEach(n => { if (visible(n)) leaves.push(n); });
    const big = leaves.length && leaves[0] && leaves.some(n => n.r * k > 9);
    if (!big) {
      const buckets = new Map();
      leaves.forEach(n => {
        const p = n.data;
        const col = A.personColor(p, lens);
        const a = inFocus(n) ? 1 : 0.32;
        const key = col + '|' + a;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(n);
      });
      buckets.forEach((arr, key) => {
        const [col, a] = key.split('|');
        ctx.globalAlpha = +a; ctx.fillStyle = col; ctx.beginPath();
        arr.forEach(n => {
          const x = T.x(n.x), y = T.y(n.y), r = Math.max(0.7, n.r * k * 0.78);
          ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
        });
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      // 조직장은 밝은 테
      leaves.forEach(n => {
        if (!A.isHead(n.data)) return;
        const x = T.x(n.x), y = T.y(n.y), r = Math.max(1.6, n.r * k * 0.78);
        ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, TAU);
        ctx.strokeStyle = inFocus(n) ? 'rgba(244,247,251,0.9)' : 'rgba(244,247,251,0.3)'; ctx.lineWidth = 1; ctx.stroke();
      });
    } else {
      leaves.forEach(n => drawPerson(ctx, n, T, lens, inFocus(n), sel));
    }

    // 강조 테두리
    const ring = (n, color, lw, pad = 0) => {
      if (!n) return;
      ctx.beginPath(); ctx.arc(T.x(n.x), T.y(n.y), n.r * k + pad, 0, TAU);
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
    };
    const selNode = byData.get(sel);
    if (selNode && selNode !== focus) ring(selNode, '#FFFFFF', 2, selNode.data.kind === 'person' ? 3 : 0);
    if (hot && hot !== focus) ring(hot, 'rgba(255,255,255,0.8)', 1.4, hot.data.kind === 'person' ? 2.5 : 0);

    drawLabels(ctx, T, f, lens, hotPath);
  }

  function drawPerson(ctx, n, T, lens, inside, sel) {
    const p = n.data;
    const x = T.x(n.x), y = T.y(n.y), r = n.r * T.k * 0.86;
    ctx.globalAlpha = inside ? 1 : 0.3;
    const col = A.personColor(p, lens);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = r > 14 ? '#111827' : col;
    ctx.fill();
    if (r > 14) {
      ctx.lineWidth = Math.min(3, 1 + r / 30);
      ctx.strokeStyle = col; ctx.stroke();
      if (lens === 'blocked' && p.blocked) {
        ctx.fillStyle = 'rgba(208,59,59,0.14)'; ctx.fill();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const nameSize = Math.min(15, Math.max(10.5, r / 3.2));
      if (r > 30) {
        ctx.font = A.font(nameSize, 600);
        ctx.fillStyle = C.ink;
        const lines = [];
        lines.push({ text: p.name, font: A.font(nameSize, 600), color: C.ink });
        if (p.role !== 'member') lines.push({ text: p.title, font: A.font(Math.max(10, nameSize - 3), 500), color: C.ink2 });
        const taskFont = A.font(Math.max(10.5, nameSize - 3));
        if (p.tasks.length && r > 34) {
          ctx.font = taskFont;
          const col = p.tasks[0].blocked ? '#F09494' : C.ink3;
          wrap(ctx, p.tasks[0].title, r * 1.5, 2).forEach(t => lines.push({ text: t, font: taskFont, color: col }));
        } else if (!p.tasks.length && !A.isHead(p) && r > 34) {
          lines.push({ text: '업무 없음', font: taskFont, color: C.ink3 });
        }
        if (!A.isHead(p) && r > 50 && p.open > 1) lines.push({ text: `외 ${p.open - 1}건${p.blocked ? ` · 막힘 ${p.blocked}` : ''}`, font: A.mono(10.5), color: p.blocked ? '#F09494' : C.ink3 });
        const lh = nameSize + 5;
        let yy = y - ((lines.length - 1) * lh) / 2;
        lines.forEach(l => { ctx.font = l.font; ctx.fillStyle = l.color; ctx.fillText(l.text, x, yy); yy += lh; });
      } else {
        const fs = Math.min(12, Math.max(9.5, r / 2.4));
        ctx.font = A.font(fs, 500);
        ctx.fillStyle = C.ink;
        const full = ctx.measureText(p.name).width <= r * 1.7;
        ctx.fillText(full ? p.name : A.initials(p.name), x, y + 0.5);
      }
    }
    ctx.globalAlpha = 1;
  }

  // 낱말 단위로 줄을 나누고, 넘치면 마지막 줄만 말줄임
  function wrap(ctx, text, max, maxLines) {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    words.forEach(w => {
      const next = cur ? cur + ' ' + w : w;
      if (ctx.measureText(next).width <= max || !cur) cur = next;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      const keep = lines.slice(0, maxLines);
      keep[maxLines - 1] = A.ellipsize(ctx, lines.slice(maxLines - 1).join(' '), max);
      return keep;
    }
    return lines.map(l => (ctx.measureText(l).width > max ? A.ellipsize(ctx, l, max) : l));
  }
  function arcLabel(ctx, name, count, x, y, r, strong) {
    ctx.font = A.font(r > 120 ? 13 : 12, 600);
    const nameAng = A.arcTextAngle(ctx, name, r, 0.4);
    ctx.font = A.mono(10.5);
    const countAng = count ? A.arcTextAngle(ctx, count, r) : 0;
    const gap = count ? 6 / r : 0;
    const total = nameAng + gap + countAng;
    if (total > Math.PI * 0.9) return null;
    const mid = -Math.PI / 2;
    ctx.font = A.font(r > 120 ? 13 : 12, 600);
    A.arcText(ctx, name, x, y, r, mid - (gap + countAng) / 2, strong ? '#FFFFFF' : '#D3DBE8', { halo: 'rgba(7,10,17,0.85)', spacing: 0.4 });
    if (count) {
      ctx.font = A.mono(10.5);
      A.arcText(ctx, count, x, y, r, mid + (nameAng + gap) / 2, C.ink3, { halo: 'rgba(7,10,17,0.85)' });
    }
    // 차지한 영역(대략)
    const half = total / 2 + 0.02;
    return boxOfArc(x, y, r, mid - half, mid + half);
  }
  // 원 윗변에 걸친 꼬리표
  function chipLabel(ctx, name, count, x, y, strong, lens) {
    ctx.font = A.font(12.5, 600);
    const nw = ctx.measureText(name).width;
    ctx.font = A.mono(11);
    const cw = count ? ctx.measureText(count).width + 8 : 0;
    const w = nw + cw + 22, h = 24;
    const x0 = x - w / 2, y0 = y - h / 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0, w, h, 12); else ctx.rect(x0, y0, w, h);
    ctx.fillStyle = strong ? '#1B2436' : 'rgba(11,15,24,0.96)';
    ctx.fill();
    ctx.strokeStyle = strong ? 'rgba(255,255,255,0.8)' : 'rgba(175,195,235,0.38)';
    ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = A.font(12.5, 600); ctx.fillStyle = strong ? '#FFFFFF' : C.ink;
    ctx.fillText(name, x0 + 11, y + 0.5);
    if (count) {
      ctx.font = A.mono(11); ctx.fillStyle = lens === 'blocked' ? '#F09494' : C.ink3;
      ctx.fillText(count, x0 + 11 + nw + 8, y + 0.5);
    }
    return [x0, y0, x0 + w, y0 + h];
  }
  function boxOfArc(x, y, r, a0, a1) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (a1 - a0) * i / 8;
      [r - 8, r + 8].forEach(rr => {
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
      });
    }
    return [x0, y0, x1, y1];
  }
  const overlaps = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  function drawLabels(ctx, T, f, lens, hotPath) {
    const placed = [];
    const kids = (focus.children || []).filter(n => n.data.kind !== 'person');
    // 자식: 원 위쪽 호를 따라. 안쪽 사람 원이 커서 호 글자가 겹치면 윗변에 꼬리표로.
    kids.slice().sort((a, b) => b.r - a.r).forEach(n => {
      const r = n.r * T.k;
      if (r < 34) return;
      const count = lens === 'blocked' ? (n.data.blocked ? `막힘 ${n.data.blocked}` : '') : `${A.fmt(n.data.people)}명`;
      const bigInside = (n.children || []).some(c => c.data.kind === 'person' && c.r * T.k > 12);
      if (bigInside) {
        placed.push(chipLabel(ctx, n.data.name, count, T.x(n.x), T.y(n.y) - r, hotPath.has(n), lens));
        return;
      }
      const box = arcLabel(ctx, n.data.name, count, T.x(n.x), T.y(n.y), r - 12, hotPath.has(n));
      if (box) placed.push(box);
    });
    // 손자: 가운데에 작게
    const grand = [];
    kids.forEach(k => (k.children || []).forEach(g => { if (g.data.kind !== 'person') grand.push(g); }));
    grand.sort((a, b) => b.r - a.r).forEach(n => {
      const r = n.r * T.k;
      if (r < 26) return;
      const x = T.x(n.x), y = T.y(n.y);
      ctx.font = A.font(11.5, 500);
      const tw = ctx.measureText(n.data.name).width;
      if (tw > r * 2.1) return;
      const box = [x - tw / 2 - 3, y - 9, x + tw / 2 + 3, y + 20];
      if (placed.some(b => overlaps(b, box))) return;
      placed.push(box);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      A.haloText(ctx, n.data.name, x, y - 1, hotPath.has(n) ? '#FFFFFF' : '#C9D2E0', 'rgba(7,10,17,0.9)', 3.5);
      ctx.font = A.mono(10);
      const sub = lens === 'blocked' ? (n.data.blocked ? `막힘 ${n.data.blocked}` : '') : lens === 'load' ? `1인당 ${A.fmt1(A.loadOf(n.data))}` : `${n.data.people}명`;
      if (sub) A.haloText(ctx, sub, x, y + 12, lens === 'blocked' ? '#F09494' : C.ink3, 'rgba(7,10,17,0.9)', 3);
    });
    // 팀을 보고 있을 때: 사람 원이 작으면 이름을 아래에
    if (focus.data.kind === 'team' || focus.data.kind === 'div') {
      focus.leaves().forEach(n => {
        const r = n.r * T.k * 0.86;
        if (r > 14 || r < 7) return;
        const x = T.x(n.x), y = T.y(n.y) + r + 9;
        ctx.font = A.font(10.5, 500);
        const tw = ctx.measureText(n.data.name).width;
        const box = [x - tw / 2, y - 6, x + tw / 2, y + 6];
        if (placed.some(b => overlaps(b, box))) return;
        placed.push(box);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        A.haloText(ctx, n.data.name, x, y, C.ink2, 'rgba(7,10,17,0.9)', 3);
      });
    }
  }

  /* ---------- 이동 ---------- */
  function zoomTo(n, animate = true) {
    focus = n;
    const target = viewOf(n);
    if (!view || !animate || A.reduceMotion) { view = target; cv.invalidate(); return; }
    if (anim) anim.stop();
    const i = d3.interpolateZoom(view, target);
    const ms = Math.max(550, Math.min(1300, i.duration * 0.8));
    anim = A.tween(ms, t => { view = i(t); cv.drawNow(); }, () => { anim = null; view = target; cv.drawNow(); });
  }

  function pick(x, y) {
    const f = frame();
    const k = f.size / view[2];
    const lx = (x - f.cx) / k + view[0], ly = (y - f.cy) / k + view[1];
    let n = root;
    if (Math.hypot(lx - n.x, ly - n.y) > n.r) return { deepest: null, lx, ly };
    for (;;) {
      const c = (n.children || []).find(c => Math.hypot(lx - c.x, ly - c.y) <= c.r);
      if (!c) break;
      n = c;
    }
    return { deepest: n, lx, ly };
  }
  function focusForSelection(node) {
    const n = byData.get(node);
    if (!n) return root;
    if (node.kind === 'person') return n.parent;
    return n;
  }

  A.concepts.pack = {
    hint: '원을 누르면 그 조직으로 확대합니다 · 바깥을 누르거나 Esc로 한 단계 위로',
    legend() {
      return [
        { shape: 'circle', label: '원 = 조직, 넓이 = 인원' },
        { shape: 'dot', color: C.member, label: '점 하나 = 1명' },
        { shape: 'ring', label: '밝은 테 = 조직장' },
      ];
    },
    legendLevel: () => 'person',
    mount(host) {
      if (!root) build();
      cv = A.makeCanvas(host, draw);
      cv.canvas.setAttribute('aria-label', '조직을 원 안의 원으로 그린 그림. 원의 넓이가 인원에 비례합니다.');
      focus = focusForSelection(A.state.sel);
      view = null;
      zoomTo(focus, false);
      handlers.move = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const { deepest } = pick(x, y);
        let target = deepest;
        // 사람보다 위 단계만 보이는 크기면 점 대신 팀을 가리킨다
        if (target && target.data.kind === 'person') {
          const f = frame();
          if (target.r * f.size / view[2] < 2.2) target = target.parent;
        }
        if (target === focus) target = null;
        if (target !== hover) { hover = target; cv.invalidate(); }
        cv.canvas.style.cursor = target ? 'pointer' : (focus.parent ? 'zoom-out' : 'default');
        A.hover(target && target.data, x, y);
      };
      handlers.leave = () => { hover = null; A.hover(null); cv.invalidate(); };
      handlers.click = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const { deepest } = pick(x, y);
        if (!deepest || !isWithinNode(deepest, focus) || deepest === focus) {
          if (focus.parent) A.select(focus.parent.data);
          return;
        }
        // 지금 초점에서 한 단계 아래를 고른다
        let step = deepest;
        while (step.parent && step.parent !== focus) step = step.parent;
        A.select(step.data);
      };
      cv.canvas.addEventListener('pointermove', handlers.move);
      cv.canvas.addEventListener('pointerleave', handlers.leave);
      cv.canvas.addEventListener('click', handlers.click);
    },
    unmount() {
      if (anim) anim.stop();
      anim = null; hover = null; highlightNode = null;
      cv.destroy(); cv = null;
    },
    onSelect(node) {
      const f = focusForSelection(node);
      if (f !== focus) zoomTo(f, true); else cv.invalidate();
    },
    onLens() { cv.invalidate(); },
    highlight(node) { highlightNode = node; cv.invalidate(); },
    invalidate() { cv && cv.invalidate(); },
  };

  function isWithinNode(n, anc) { let c = n; while (c) { if (c === anc) return true; c = c.parent; } return false; }
})();
