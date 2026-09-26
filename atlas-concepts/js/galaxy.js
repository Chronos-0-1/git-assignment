/* F안 · 은하 — 사람은 별, 팀은 별자리, 본부는 은하. 선은 실제 보고 라인만 잇는다. */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData, C = A.C;
  const TAU = Math.PI * 2;
  const S = 1000, SWIRL = 0.9;

  let built = null;
  let cv, zoom, transform, fitK = 1, raf = 0, hover = null, highlightNode = null, handlers = {};
  const t0 = performance.now();

  function swirl([x, y]) {
    const dx = x - S / 2, dy = y - S / 2;
    const r = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) + SWIRL * Math.pow(r / (S / 2), 1.3);
    return [Math.cos(a) * r, Math.sin(a) * r];
  }

  function build() {
    const h = d3.hierarchy(D.root, D.childAccessor({ leaves: 'people', heads: true }))
      .sum(d => (d.kind === 'person' ? 1 : 0))
      .sort((a, b) => b.value - a.value);
    d3.pack().size([S, S]).padding(d => (d.depth === 0 ? 30 : d.depth === 1 ? 14 : d.depth === 2 ? 7 : 1.6))(h);
    const rng = D.mulberry32(3);
    const gauss = () => { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
    const stars = [];
    const pos = new Map();
    const add = (p, xy) => {
      const q = swirl(xy);
      const s = { p, x: q[0], y: q[1], phase: rng() * TAU, speed: 0.6 + rng() * 1.4 };
      stars.push(s);
      pos.set(p, s);
    };
    h.each(n => {
      const d = n.data;
      if (d.kind === 'person') return;
      // 조직장은 자기 무리의 한가운데(은하핵)에
      if (d.head) add(d.head, [n.x, n.y]);
      if (d.kind !== 'team') return;
      // 팀원은 팀장 주위로 가우스 분포 — 격자 대신 자연스러운 성단
      const sigma = n.r * 0.42;
      d.members.forEach((m, i) => {
        if (i === 0) { add(m, [n.x, n.y]); return; }
        let dx, dy, guard = 0;
        do { dx = gauss() * sigma; dy = gauss() * sigma; } while (Math.hypot(dx, dy) > n.r * 1.05 && guard++ < 20);
        add(m, [n.x + dx, n.y + dy]);
      });
    });
    const units = new Map();
    h.each(n => {
      if (n.data.kind === 'person') return;
      const c = swirl([n.x, n.y]);
      units.set(n.data, { x: c[0], y: c[1], r: n.r, node: n });
    });
    // 보고 라인: 팀장→팀원, 부문장→팀장, 본부장→부문장, 대표→본부장
    const links = [[], [], [], []];
    D.root.children.forEach(hq => {
      links[0].push([D.root.head, hq.head]);
      hq.children.forEach(dv => {
        links[1].push([hq.head, dv.head]);
        dv.children.forEach(t => {
          links[2].push([dv.head, t.members[0]]);
          t.members.slice(1).forEach(m => links[3].push([t.members[0], m]));
        });
      });
    });
    D.teams.forEach(t => {
      const u = units.get(t);
      const ss = t.members.map(m => pos.get(m));
      u.labelX = d3.mean(ss, s => s.x);
      u.labelY = d3.min(ss, s => s.y);
    });
    const quad = d3.quadtree(stars, s => s.x, s => s.y);
    // 배경 별
    const bg = [];
    const rb = D.mulberry32(9);
    for (let i = 0; i < 520; i++) bg.push({ x: (rb() - 0.5) * 2.6, y: (rb() - 0.5) * 2.6, r: 0.3 + rb() * 0.8, a: 0.12 + rb() * 0.35 });
    built = { h, stars, pos, units, links, quad, bg };
  }

  // 빛 번짐 스프라이트
  const sprite = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, 'rgba(210,225,255,0.55)');
    gr.addColorStop(0.45, 'rgba(160,185,255,0.14)');
    gr.addColorStop(1, 'rgba(140,170,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  })();
  const redSprite = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,190,190,1)');
    gr.addColorStop(0.2, 'rgba(230,80,80,0.6)');
    gr.addColorStop(0.5, 'rgba(208,59,59,0.18)');
    gr.addColorStop(1, 'rgba(208,59,59,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return c;
  })();

  const ROLE_R = { ceo: 4.4, hqHead: 3.2, divHead: 2.4, lead: 1.75, member: 1.15 };
  const ROLE_GLOW = { ceo: 0.95, hqHead: 0.8, divHead: 0.62, lead: 0.5, member: 0.34 };

  function fitTransform() {
    const w = cv.w, h = cv.h;
    const top = w < 560 ? 100 : 60;
    const k = Math.min((w - 40) / S, (h - top - 20) / S) * 1.02;
    return d3.zoomIdentity.translate(w / 2, top + (h - top - 20) / 2).scale(k);
  }
  function unitTransform(u) {
    const w = cv.w, h = cv.h;
    const top = w < 560 ? 100 : 70;
    const k = Math.min(fitK * 16, Math.max(fitK, Math.min(w - 80, h - top - 60) / (u.r * 2.3)));
    return d3.zoomIdentity.translate(w / 2 - u.x * k, top + (h - top - 40) / 2 - u.y * k).scale(k);
  }
  function zoomToSel(animate) {
    const sel = A.state.sel;
    const unit = sel.kind === 'person' ? sel.unit : sel;
    const target = unit.kind === 'root' ? fitTransform() : unitTransform(built.units.get(unit));
    const s = d3.select(cv.canvas);
    if (animate && !A.reduceMotion) s.transition().duration(900).ease(d3.easeCubicInOut).call(zoom.transform, target);
    else s.call(zoom.transform, target);
  }

  function draw(ctx, w, h) {
    if (!built || !transform) return;
    const t = transform, k = t.k, rel = k / fitK;
    const lens = A.state.lens, sel = A.state.sel;
    const time = (performance.now() - t0) / 1000;
    const still = A.reduceMotion;
    const X = x => t.x + x * k, Y = y => t.y + y * k;

    // 배경 별: 조금 덜 움직여서 깊이감
    const px = (t.x - w / 2) * 0.25, py = (t.y - h / 2) * 0.25;
    built.bg.forEach(b => {
      const x = w / 2 + b.x * w * 0.6 + px, y = h / 2 + b.y * h * 0.6 + py;
      const xx = ((x % w) + w) % w, yy = ((y % h) + h) % h;
      ctx.fillStyle = `rgba(200,215,245,${b.a})`;
      ctx.fillRect(xx, yy, b.r, b.r);
    });

    // 본부 성운
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    D.root.children.forEach(hq => {
      const u = built.units.get(hq);
      const r = u.r * k * 1.25;
      const g = ctx.createRadialGradient(X(u.x), Y(u.y), 0, X(u.x), Y(u.y), r);
      g.addColorStop(0, 'rgba(70,100,190,0.10)'); g.addColorStop(1, 'rgba(70,100,190,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(u.x), Y(u.y), r, 0, TAU); ctx.fill();
    });
    ctx.restore();

    // 보고 라인
    const selTeam = sel.kind === 'team' ? sel : sel.kind === 'person' && sel.unit.kind === 'team' ? sel.unit : null;
    const hotData = highlightNode || (hover && hover.p) || null;
    const hotTeam = hotData ? (hotData.kind === 'team' ? hotData : hotData.kind === 'person' && hotData.unit.kind === 'team' ? hotData.unit : null) : null;
    const lineStyle = ['rgba(190,210,255,0.28)', 'rgba(180,205,250,0.22)', 'rgba(170,195,240,0.16)', 'rgba(160,185,230,0.11)'];
    const lw = [1, 0.9, 0.8, 0.65];
    built.links.forEach((arr, i) => {
      ctx.beginPath();
      arr.forEach(([a, b]) => {
        const sa = built.pos.get(a), sb = built.pos.get(b);
        ctx.moveTo(X(sa.x), Y(sa.y)); ctx.lineTo(X(sb.x), Y(sb.y));
      });
      ctx.strokeStyle = lineStyle[i]; ctx.lineWidth = lw[i]; ctx.stroke();
    });
    [selTeam, hotTeam].forEach((team, i) => {
      if (!team) return;
      const lead = built.pos.get(team.members[0]);
      ctx.beginPath();
      team.members.slice(1).forEach(m => { const s = built.pos.get(m); ctx.moveTo(X(lead.x), Y(lead.y)); ctx.lineTo(X(s.x), Y(s.y)); });
      const up = [team.parent.head, team.parent.parent.head, D.root.head];
      let prev = team.members[0];
      up.forEach(p => { const a = built.pos.get(prev), b = built.pos.get(p); ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(b.x), Y(b.y)); prev = p; });
      ctx.strokeStyle = i === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.1; ctx.stroke();
    });

    // 별
    const grow = Math.max(1, Math.min(3.2, Math.sqrt(rel)));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cores = new Map();
    built.stars.forEach(s => {
      const x = X(s.x), y = Y(s.y);
      if (x < -30 || x > w + 30 || y < -30 || y > h + 30) return;
      const p = s.p;
      let r = ROLE_R[p.role] * grow;
      let glow = ROLE_GLOW[p.role];
      let col = A.isHead(p) ? '#FFF7EC' : p.role === 'lead' ? '#EEF3FF' : '#CFDAF0';
      let spr = sprite;
      const tw = still ? 1 : 0.82 + 0.18 * Math.sin(time * s.speed + s.phase);
      if (lens === 'load' && !A.isHead(p)) { col = C.seq[Math.min(p.open, 5)]; r += p.open * 0.18 * grow; glow *= 0.5 + p.open * 0.14; }
      if (lens === 'blocked') {
        if (p.blocked) {
          col = '#FF8A8A'; spr = redSprite; r += 0.6 * grow;
          glow = 0.9 * (still ? 1 : 0.7 + 0.3 * Math.sin(time * 3.2 + s.phase));
        } else { col = A.isHead(p) ? '#6B7488' : '#3E4759'; glow = 0.06; }
      }
      const g = r * 7;
      ctx.globalAlpha = Math.min(1, glow * tw);
      ctx.drawImage(spr, x - g / 2, y - g / 2, g, g);
      if (!cores.has(col)) cores.set(col, []);
      cores.get(col).push([x, y, r * 0.55]);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    cores.forEach((arr, col) => {
      ctx.fillStyle = col; ctx.beginPath();
      arr.forEach(([x, y, r]) => { ctx.moveTo(x + r, y); ctx.arc(x, y, Math.max(0.6, r), 0, TAU); });
      ctx.fill();
    });
    ctx.restore();

    // 올린 별, 고른 별
    [hotData && hotData.kind === 'person' ? hotData : null, sel.kind === 'person' ? sel : null].forEach((p, i) => {
      if (!p) return;
      const s = built.pos.get(p);
      ctx.beginPath(); ctx.arc(X(s.x), Y(s.y), 6 + i * 2, 0, TAU);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.3; ctx.stroke();
    });

    drawLabels(ctx, w, h, t, rel, lens, selTeam, hotTeam);
  }

  function drawLabels(ctx, w, h, t, rel, lens, selTeam, hotTeam) {
    const placed = [];
    const overlaps = b => placed.some(a => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    const X = x => t.x + x * t.k, Y = y => t.y + y * t.k;
    const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const aHq = 1 - ramp(rel, 2.6, 3.6);
    if (aHq > 0.02) {
      D.root.children.slice().sort((a, b) => b.people - a.people).forEach(hq => {
        const u = built.units.get(hq);
        const x = X(u.x), y = Y(u.y) - u.r * t.k * 0.72;
        ctx.font = A.font(12, 600);
        const tw = ctx.measureText(hq.name).width + 40;
        const box = [x - tw / 2, y - 9, x + tw / 2, y + 22];
        if (overlaps(box)) return;
        placed.push(box);
        ctx.globalAlpha = aHq;
        A.haloText(ctx, hq.name, x, y, '#E3EAF6', 'rgba(7,10,17,0.8)', 4);
        ctx.font = A.mono(10.5);
        const sub = lens === 'blocked' ? `막힘 ${hq.blocked}` : `${hq.people}명`;
        A.haloText(ctx, sub, x, y + 14, lens === 'blocked' ? '#F09494' : C.ink3, 'rgba(7,10,17,0.8)', 3);
        ctx.globalAlpha = 1;
      });
    }
    const aTeam = ramp(rel, 2.2, 3);
    if (aTeam > 0.02) {
      D.teams.slice().sort((a, b) => b.people - a.people).forEach(team => {
        const u = built.units.get(team);
        const x = X(u.labelX), y = Y(u.labelY) - 12;
        if (x < -50 || x > w + 50 || y < -20 || y > h + 20) return;
        ctx.font = A.font(11.5, 500);
        const tw = ctx.measureText(team.name).width;
        const box = [x - tw / 2 - 3, y - 8, x + tw / 2 + 3, y + 8];
        if (overlaps(box)) return;
        placed.push(box);
        ctx.globalAlpha = aTeam;
        let fill = team === selTeam || team === hotTeam ? '#FFFFFF' : '#C9D2E0';
        if (lens === 'blocked' && team.blocked) fill = '#F3B0B0';
        A.haloText(ctx, team.name, x, y, fill, 'rgba(7,10,17,0.85)', 3.5);
        ctx.globalAlpha = 1;
      });
    }
    const aPerson = ramp(rel, 5.5, 7);
    if (aPerson > 0.02) {
      ctx.font = A.font(10.5, 500); ctx.textAlign = 'left';
      built.stars.forEach(s => {
        const x = X(s.x), y = Y(s.y);
        if (x < 0 || x > w || y < 0 || y > h) return;
        const tw = ctx.measureText(s.p.name).width;
        const box = [x + 6, y - 7, x + 8 + tw, y + 7];
        if (overlaps(box)) return;
        placed.push(box);
        ctx.globalAlpha = aPerson;
        A.haloText(ctx, s.p.name, x + 7, y, C.ink2, 'rgba(7,10,17,0.85)', 3);
        ctx.globalAlpha = 1;
      });
    }
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (cv) cv.drawNow();
  }

  function locate(x, y) {
    const [lx, ly] = transform.invert([x, y]);
    const found = built.quad.find(lx, ly, 12 / transform.k);
    if (found) return found.p;
    // 별 사이 빈 곳이면 가장 가까운 팀 무리
    let best = null, bd = Infinity;
    built.units.forEach((u, d) => {
      if (d.kind !== 'team') return;
      const dd = Math.hypot(u.x - lx, u.y - ly);
      if (dd < u.r * 1.05 && dd < bd) { bd = dd; best = d; }
    });
    return best;
  }

  A.concepts.galaxy = {
    hint: '스크롤로 확대, 끌어서 이동 · 별을 누르면 그 팀으로 다가갑니다 · Esc로 한 단계 위로',
    legend() {
      return [
        { shape: 'star', label: '별 하나 = 1명, 밝을수록 윗사람' },
        { shape: 'line', label: '선 = 보고 라인' },
      ];
    },
    legendLevel: () => 'person',
    mount(host) {
      if (!built) build();
      cv = A.makeCanvas(host, draw);
      cv.canvas.setAttribute('aria-label', '사람을 별로, 팀을 별자리로, 본부를 은하로 그린 그림. 선은 보고 라인입니다.');
      zoom = d3.zoom().clickDistance(4).on('zoom', e => { transform = e.transform; cv.invalidate(); });
      d3.select(cv.canvas).call(zoom).on('dblclick.zoom', null);
      cv.onResize = () => {
        fitK = fitTransform().k;
        zoom.scaleExtent([fitK * 0.6, fitK * 18]);
        zoomToSel(false);
      };
      handlers.move = e => {
        if (!transform) return;
        const [x, y] = A.pointer(e, cv.canvas);
        const d = locate(x, y);
        hover = d ? { p: d } : null;
        cv.canvas.style.cursor = d ? 'pointer' : 'grab';
        A.hover(d, x, y);
        if (A.reduceMotion) cv.invalidate();
      };
      handlers.leave = () => { hover = null; A.hover(null); cv.invalidate(); };
      handlers.click = e => {
        const [x, y] = A.pointer(e, cv.canvas);
        const d = locate(x, y);
        if (!d) { const p = D.parentOf(A.state.sel); if (p) A.select(p); return; }
        A.select(d);
      };
      cv.canvas.addEventListener('pointermove', handlers.move);
      cv.canvas.addEventListener('pointerleave', handlers.leave);
      cv.canvas.addEventListener('click', handlers.click);
      if (!A.reduceMotion) loop();
    },
    unmount() {
      cancelAnimationFrame(raf); raf = 0;
      d3.select(cv.canvas).interrupt().on('.zoom', null);
      cv.destroy(); cv = null; transform = null; hover = null; highlightNode = null;
    },
    onSelect() { zoomToSel(true); cv.invalidate(); },
    onLens() { cv.invalidate(); },
    highlight(node) { highlightNode = node; cv.invalidate(); },
    invalidate() { cv && cv.invalidate(); },
  };
})();
