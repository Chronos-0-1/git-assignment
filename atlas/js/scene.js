/* Atlas — 3D 장면. 원반 위의 부채꼴 받침(본부·부문)과 팀 블록, 사람 기둥.
   카메라 비행, 집기, 외곽선, 막힘 호, 핀, 흐림, 렌즈에 따른 높이·색 전환을 맡는다. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { L, polar } from './layout.js';

const TAU = Math.PI * 2;
const BG = new THREE.Color(0x070A11);
const COL = {
  base: 0x0E121A, core: 0x181E2B, hq: 0x1D2535, div: 0x2A3346, team: 0xD9DFE9,
  accent: 0x8FB1FF, white: 0xFFFFFF, link: 0xE5484D, pin: 0x8FB1FF,
};
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- 작은 트윈 ---------- */
class Tweens {
  constructor() { this.list = []; }
  add(ms, update, done) {
    const tw = { t0: performance.now(), ms, update, done, dead: false };
    this.list.push(tw);
    if (ms <= 0) { update(1); tw.dead = true; if (done) done(); }
    return tw;
  }
  step(now) {
    let active = false;
    this.list.forEach(tw => {
      if (tw.dead) return;
      const k = clamp((now - tw.t0) / tw.ms, 0, 1);
      tw.update(ease(k));
      if (k >= 1) { tw.dead = true; if (tw.done) tw.done(); } else active = true;
    });
    this.list = this.list.filter(tw => !tw.dead);
    return active;
  }
  kill(tw) { if (tw) tw.dead = true; }
}

/* ---------- 기하 ---------- */
function sectorShape(a0, a1, r0, r1) {
  const sh = new THREE.Shape();
  const n = Math.max(4, Math.ceil(((a1 - a0) * r1) / 0.22));
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const x = r1 * Math.cos(a), y = -r1 * Math.sin(a);
    if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + (a1 - a0) * i / n;
    sh.lineTo(r0 * Math.cos(a), -r0 * Math.sin(a));
  }
  sh.closePath();
  return sh;
}
function discShape(r) {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, r, 0, TAU, false);
  return sh;
}
function extrude(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, steps: 1, curveSegments: 48 });
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
// 위 면 외곽선(부채꼴)
function sectorOutline(a0, a1, r0, r1) {
  const pts = [];
  const n = Math.max(6, Math.ceil(((a1 - a0) * r1) / 0.2));
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(r1 * Math.cos(a), 0, r1 * Math.sin(a))); }
  for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(r0 * Math.cos(a), 0, r0 * Math.sin(a))); }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export class AtlasScene {
  constructor(container, org, layout, handlers = {}) {
    this.container = container;
    this.org = org;
    this.layout = layout;
    this.h = handlers;
    this.tweens = new Tweens();
    this.units = new Map();     // unit -> record
    this.needsRender = true;
    this.cameraMoved = true;
    this.frameCbs = [];
    this.autoRotate = false;
    this.pointerDown = false;
    this.lastPointerTime = 0;
    this.topView = false;
    this.reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.className = 'gl';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.Fog(BG.getHex(), 52, 110);

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
    this.cam = { theta: -0.62, phi: 0.98, dist: 46, target: new THREE.Vector3(0, 0.6, 0), fov: 30 };
    this.camTo = { theta: -0.62, phi: 0.98, dist: 46, target: new THREE.Vector3(0, 0.6, 0), fov: 30 };
    this.home = { theta: -0.62, phi: 0.93, dist: 46, fov: 30 };

    this.buildLights();
    this.buildWorld();
    this.buildPeople();
    this.linkGroup = new THREE.Group();
    scene.add(this.linkGroup);
    this.pinGroup = new THREE.Group();
    scene.add(this.pinGroup);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.params.Line = { threshold: 0.1 };
    this.bindPointer();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /* ---------- 구성 ---------- */
  buildLights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xC9D6EE, 0x0A0D14, 0.75));
    s.add(new THREE.AmbientLight(0xFFFFFF, 0.18));
    const key = this.key = new THREE.DirectionalLight(0xFFFFFF, 1.55);
    key.position.set(18, 32, 14);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera;
    c.left = -16; c.right = 16; c.top = 16; c.bottom = -16; c.near = 4; c.far = 90;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    s.add(key);
    s.add(key.target);
    const fill = new THREE.DirectionalLight(0x9FB6E6, 0.35);
    fill.position.set(-20, 14, -18);
    s.add(fill);
  }

  buildWorld() {
    const { org, layout, scene } = this;
    const mat = (color, rough = 0.92, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: 0.04 }, extra));

    // 받침 원반
    const base = new THREE.Mesh(extrude(discShape(L.BASE_R), L.BASE_H, 0.06), mat(COL.base, 0.96));
    base.position.y = 0.06;
    base.receiveShadow = true;
    scene.add(base);
    // 바깥 눈금 고리(계기판 느낌)
    const ringPts = [];
    for (let i = 0; i <= 256; i++) { const a = i / 256 * TAU; ringPts.push(new THREE.Vector3(Math.cos(a) * (L.BASE_R + 0.55), 0.02, Math.sin(a) * (L.BASE_R + 0.55))); }
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: 0x33405A, transparent: true, opacity: 0.55 }));
    scene.add(ring);
    const tickPts = [];
    for (let i = 0; i < 120; i++) {
      const a = i / 120 * TAU; const long = i % 10 === 0;
      const r0 = L.BASE_R + 0.7, r1 = r0 + (long ? 0.32 : 0.14);
      tickPts.push(new THREE.Vector3(Math.cos(a) * r0, 0.02, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * r1, 0.02, Math.sin(a) * r1));
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPts), new THREE.LineBasicMaterial({ color: 0x2A3449, transparent: true, opacity: 0.7 })));

    // 회사 코어
    const coreSec = layout.sector(org.root);
    const core = new THREE.Mesh(extrude(discShape(L.CORE_R), L.CORE_H, 0.05), mat(COL.core, 0.9));
    core.position.y = L.BASE_H + 0.05;
    core.castShadow = true; core.receiveShadow = true;
    scene.add(core);
    this.register(org.root, core, coreSec, COL.core, null);

    // 본부 · 부문 · 팀
    org.hqs.forEach(hq => {
      const s = layout.sector(hq);
      const m = new THREE.Mesh(extrude(sectorShape(s.a0, s.a1, s.r0, s.r1), s.h, 0.035), mat(COL.hq, 0.93));
      m.position.y = s.y0 + 0.035;
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
      this.register(hq, m, s, COL.hq, sectorOutline(s.a0, s.a1, s.r0, s.r1));
      hq.children.forEach(div => {
        const d = layout.sector(div);
        const dm = new THREE.Mesh(extrude(sectorShape(d.a0, d.a1, d.r0, d.r1), d.h, 0.03), mat(COL.div, 0.9));
        dm.position.y = d.y0 + 0.03;
        dm.castShadow = true; dm.receiveShadow = true;
        scene.add(dm);
        this.register(div, dm, d, COL.div, sectorOutline(d.a0, d.a1, d.r0, d.r1));
        div.children.forEach(team => {
          const t = layout.sector(team);
          const tm = new THREE.Mesh(extrude(sectorShape(t.a0, t.a1, t.r0, t.r1), 1, 0.03), mat(COL.team, 0.62, { metalness: 0.02 }));
          tm.position.y = t.y0 + 0.03;
          tm.scale.y = t.h;
          tm.castShadow = true; tm.receiveShadow = true;
          scene.add(tm);
          const rec = this.register(team, tm, t, COL.team, sectorOutline(t.a0, t.a1, t.r0, t.r1));
          rec.height = t.h;
        });
      });
    });
    this.pickables = Array.from(this.units.values()).map(r => r.mesh);
  }

  register(unit, mesh, sector, baseColor, outlineGeom) {
    const rec = {
      unit, mesh, sector, height: sector.h,
      base: new THREE.Color(baseColor), target: new THREE.Color(baseColor), display: new THREE.Color(baseColor),
      dim: 0, dimTo: 0, hover: 0, outline: null, lift: 0,
    };
    mesh.userData.unit = unit;
    if (outlineGeom) {
      const line = new THREE.LineLoop(outlineGeom, new THREE.LineBasicMaterial({ color: COL.accent, transparent: true, opacity: 0 }));
      line.visible = false;
      line.renderOrder = 5;
      this.scene.add(line);
      rec.outline = line;
      this.placeOutline(rec);
    }
    this.units.set(unit, rec);
    return rec;
  }
  topY(rec) { return rec.sector.y0 + rec.height + rec.lift; }
  placeOutline(rec) { if (rec.outline) rec.outline.position.y = this.topY(rec) + 0.012; }

  buildPeople() {
    const { org, layout } = this;
    const n = org.people.length;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 12);
    geo.translate(0, 0.5, 0); // 바닥 기준
    const mat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.5, metalness: 0.05 });
    const inst = this.people = new THREE.InstancedMesh(geo, mat, n);
    inst.castShadow = true;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.personIndex = new Map();
    this.personBase = new Array(n);
    this.personColor = new Array(n);
    this.personVis = new Map(); // team -> {v, to}
    const m = new THREE.Matrix4();
    org.people.forEach((p, i) => {
      this.personIndex.set(p, i);
      const at = layout.personAt(p);
      this.personBase[i] = at;
      this.personColor[i] = new THREE.Color(0xA7B1C4);
      m.compose(new THREE.Vector3(at.x, at.y0, at.z), new THREE.Quaternion(), new THREE.Vector3(at.r, at.h, at.r));
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, this.personColor[i]);
    });
    org.teams.forEach(t => this.personVis.set(t, { v: 0, to: 0 }));
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.boundingSphere.radius += 3; // 블록이 솟아도 안에 들도록
    inst.frustumCulled = false;
    this.scene.add(inst);
    // 사람 위치의 기준 높이는 팀 블록 높이에 따라 달라진다
    this._m4 = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  updatePersonMatrix(p, v) {
    const i = this.personIndex.get(p);
    const at = this.personBase[i];
    let y0 = at.y0;
    const team = p.unit && p.unit.kind === 'team' ? p.unit : null;
    if (team) { const rec = this.units.get(team); y0 = rec.sector.y0 + rec.height + rec.lift; }
    const k = Math.max(0.0001, v);
    this._m4.compose(this._v.set(at.x, y0, at.z), this._q, this._s.set(at.r * k, at.h * k, at.r * k));
    this.people.setMatrixAt(i, this._m4);
  }
  // 팀원 기둥의 보임 정도. 카메라가 가까울수록 1
  updatePeopleLOD(force) {
    const camPos = this.camera.position;
    let changed = false;
    this.org.teams.forEach(team => {
      const st = this.personVis.get(team);
      const rec = this.units.get(team);
      const c = rec.sector.center;
      const d = Math.hypot(camPos.x - c.x, camPos.y - c.y, camPos.z - c.z);
      let to = 0.62 + 0.38 * clamp((22 - d) / 8, 0, 1);
      if (this.forceTeams && this.forceTeams.has(team)) to = 1;
      st.to = to; st.d = d;
      if (Math.abs(st.v - st.to) > 0.002 || force) {
        st.v = force ? st.to : lerp(st.v, st.to, 0.22);
        if (Math.abs(st.v - st.to) < 0.002) st.v = st.to;
        team.members.forEach(m => this.updatePersonMatrix(m, st.v));
        changed = true;
      }
    });
    if (changed || force) {
      if (force) [this.org.root.head].concat(this.org.hqs.map(h => h.head), this.org.divs.map(d => d.head)).forEach(p => this.updatePersonMatrix(p, 1));
      this.people.instanceMatrix.needsUpdate = true;
      this.needsRender = true;
    }
    return changed;
  }
  setPeopleColors(fn) {
    this.org.people.forEach((p, i) => {
      const hex = fn(p);
      this.personColor[i].set(hex);
      this.people.setColorAt(i, this.personColor[i]);
    });
    this.people.instanceColor.needsUpdate = true;
    this.needsRender = true;
  }

  /* ---------- 렌즈: 높이와 색 ---------- */
  applyStyle(styleOf, animate = true) {
    const ms = animate && !this.reduceMotion ? 650 : 0;
    const items = [];
    this.units.forEach(rec => {
      const st = styleOf(rec.unit);
      if (!st) return;
      const fromH = rec.height, toH = st.height != null ? st.height : rec.height;
      const fromC = rec.base.clone(), toC = new THREE.Color(st.color != null ? st.color : rec.base.getHex());
      items.push({ rec, fromH, toH, fromC, toC });
    });
    if (this.styleTween) this.tweens.kill(this.styleTween);
    this.styleTween = this.tweens.add(ms, k => {
      items.forEach(({ rec, fromH, toH, fromC, toC }) => {
        rec.base.copy(fromC).lerp(toC, k);
        if (rec.unit.kind === 'team' && Math.abs(toH - fromH) > 1e-4) {
          rec.height = lerp(fromH, toH, k);
          rec.mesh.scale.y = rec.height;
          this.placeOutline(rec);
          const v = this.personVis.get(rec.unit).v;
          rec.unit.members.forEach(m => this.updatePersonMatrix(m, v));
        }
        this.paint(rec);
      });
      this.people.instanceMatrix.needsUpdate = true;
      this.needsRender = true;
      this.styleDirty = true;
    });
  }
  paint(rec) {
    // 표시색 = 기본색을 흐림만큼 배경 쪽으로, 올려놓음(hover)만큼 밝게
    rec.display.copy(rec.base);
    if (rec.dim > 0) rec.display.lerp(BG, rec.dim * 0.72);
    if (rec.hover > 0) {
      const light = rec.unit.kind === 'team';
      rec.display.lerp(new THREE.Color(light ? 0xFFFFFF : 0x3B4763), rec.hover * (light ? 0.45 : 0.6));
    }
    rec.mesh.material.color.copy(rec.display);
  }
  // 흐림: fn(unit) -> 0(선명)..1(흐림). 사람은 fnPerson이 있으면 그것으로
  setDim(fn, fnPerson = null, animate = true) {
    const ms = animate && !this.reduceMotion ? 420 : 0;
    const items = [];
    this.units.forEach(rec => { const to = clamp(fn(rec.unit) || 0, 0, 1); if (Math.abs(to - rec.dim) > 1e-3) items.push({ rec, from: rec.dim, to }); });
    // 사람 기둥도 같이
    const pFrom = this.peopleDim || new Map();
    const pTo = new Map();
    this.org.people.forEach(p => { pTo.set(p, clamp((fnPerson ? fnPerson(p) : fn(p.unit)) || 0, 0, 1)); });
    if (!items.length && !this.peopleDim) return;
    if (this.dimTween) this.tweens.kill(this.dimTween);
    const baseCol = this.personColor.map(c => c.clone());
    this.peopleDim = pTo;
    const tmp = new THREE.Color();
    this.dimTween = this.tweens.add(ms, k => {
      items.forEach(it => { it.rec.dim = lerp(it.from, it.to, k); this.paint(it.rec); });
      this.org.people.forEach((p, i) => {
        const d = lerp(pFrom.get(p) || 0, pTo.get(p), k);
        tmp.copy(baseCol[i]).lerp(BG, d * 0.8);
        this.people.setColorAt(i, tmp);
      });
      this.people.instanceColor.needsUpdate = true;
      this.needsRender = true;
    });
  }
  // 사람 기둥 색을 새로 정할 때 흐림도 다시 적용
  refreshPeople(fn) {
    this.setPeopleColors(fn);
    if (this.peopleDim) {
      const tmp = new THREE.Color();
      this.org.people.forEach((p, i) => { tmp.copy(this.personColor[i]).lerp(BG, (this.peopleDim.get(p) || 0) * 0.8); this.people.setColorAt(i, tmp); });
      this.people.instanceColor.needsUpdate = true;
    }
  }

  /* ---------- 강조 ---------- */
  setHighlight({ hover = null, selected = null, focus = null, forceTeams = null } = {}) {
    this.forceTeams = forceTeams;
    const want = new Map(); // rec -> {color, opacity}
    const put = (u, color, opacity, lift) => {
      const rec = this.units.get(u); if (!rec) return;
      const cur = want.get(rec) || { color, opacity: 0, lift: 0 };
      cur.color = color; cur.opacity = Math.max(cur.opacity, opacity); cur.lift = Math.max(cur.lift, lift || 0);
      want.set(rec, cur);
    };
    if (focus && focus.kind !== 'root') put(focus, 0xFFFFFF, 0.28, 0);
    if (selected && selected.kind !== 'root') put(selected, COL.accent, 0.95, selected.kind === 'team' ? 0.12 : 0);
    if (hover && hover.kind !== 'root' && hover !== selected) put(hover, COL.accent, 0.6, 0);
    this.units.forEach(rec => {
      const w = want.get(rec);
      const isHover = rec.unit === hover;
      const hoverTo = isHover ? 1 : 0;
      const liftTo = w ? w.lift : 0;
      if (rec.outline) {
        if (w) { rec.outline.visible = true; rec.outline.material.color.set(w.color); rec.outline.material.opacity = w.opacity; }
        else rec.outline.visible = false;
      }
      if (Math.abs(rec.hover - hoverTo) > 1e-3 || Math.abs(rec.lift - liftTo) > 1e-3) {
        const h0 = rec.hover, l0 = rec.lift;
        this.tweens.add(this.reduceMotion ? 0 : 180, k => {
          rec.hover = lerp(h0, hoverTo, k);
          rec.lift = lerp(l0, liftTo, k);
          rec.mesh.position.y = rec.sector.y0 + 0.03 + rec.lift;
          this.placeOutline(rec);
          this.paint(rec);
          if (rec.unit.kind === 'team' && Math.abs(liftTo - l0) > 1e-3) {
            const v = this.personVis.get(rec.unit).v;
            rec.unit.members.forEach(m => this.updatePersonMatrix(m, v));
            this.people.instanceMatrix.needsUpdate = true;
          }
          this.needsRender = true;
        });
      }
    });
    this.needsRender = true;
  }

  /* ---------- 막힘 호 ---------- */
  // scale: 확대할수록 작게. anchor 'inner'면 블록의 안쪽(카메라 반대쪽) 끝에 닿아 사람을 가리지 않는다
  setLinks(links, scale = 1, anchor = 'center') {
    while (this.linkGroup.children.length) { const c = this.linkGroup.children.pop(); c.geometry.dispose(); c.material.dispose(); }
    const at = rec => {
      const s = rec.sector;
      if (anchor === 'inner' && rec.unit.kind === 'team') { const q = polar(s.r0 + 0.22, s.mid); return new THREE.Vector3(q.x, this.topY(rec) + 0.05, q.z); }
      return new THREE.Vector3(s.center.x, this.topY(rec) + 0.05, s.center.z);
    };
    const flat = Math.min(1, scale * 1.6);
    links.forEach(({ from, to, count = 1, strong = false }) => {
      const a = this.units.get(from), b = this.units.get(to);
      if (!a || !b) return;
      const p0 = at(a), p1 = at(b);
      const d = p0.distanceTo(p1);
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      mid.y += (0.9 + d * 0.2) * flat;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
      const radius = (0.022 + Math.min(0.05, count * 0.01)) * scale;
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 6, false), new THREE.MeshBasicMaterial({ color: COL.link, transparent: true, opacity: strong ? 0.9 : 0.6 }));
      tube.renderOrder = 4;
      this.linkGroup.add(tube);
      // 화살촉: 막힌 쪽(to)을 가리킨다
      const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 3, radius * 8, 10), new THREE.MeshBasicMaterial({ color: COL.link, transparent: true, opacity: strong ? 0.95 : 0.75 }));
      const tEnd = curve.getPointAt(0.965), tan = curve.getTangentAt(0.97);
      cone.position.copy(tEnd);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());
      this.linkGroup.add(cone);
      // 시작 점
      const dot = new THREE.Mesh(new THREE.SphereGeometry(radius * 2, 10, 8), new THREE.MeshBasicMaterial({ color: COL.link, transparent: true, opacity: 0.85 }));
      dot.position.copy(p0);
      this.linkGroup.add(dot);
    });
    this.needsRender = true;
  }

  /* ---------- 핀 ---------- */
  setPins(units) {
    while (this.pinGroup.children.length) { const c = this.pinGroup.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    this.pinAnchors = [];
    units.forEach((u, i) => {
      const rec = this.units.get(u); if (!rec) return;
      const g = new THREE.Group();
      const c = rec.sector.center;
      const y = this.topY(rec);
      const hgt = u.kind === 'team' ? 1.2 : 2.2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, hgt, 8), new THREE.MeshBasicMaterial({ color: COL.pin }));
      stem.position.set(c.x, y + hgt / 2, c.z);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: COL.pin, emissive: 0x2B4C99, emissiveIntensity: 1.2, roughness: 0.35 }));
      head.position.set(c.x, y + hgt + 0.1, c.z);
      const foot = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 32), new THREE.MeshBasicMaterial({ color: COL.pin, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
      foot.rotation.x = -Math.PI / 2; foot.position.set(c.x, y + 0.02, c.z);
      g.add(stem, head, foot);
      this.pinGroup.add(g);
      this.pinAnchors.push({ unit: u, index: i, pos: new THREE.Vector3(c.x, y + hgt + 0.1, c.z) });
    });
    this.needsRender = true;
  }

  /* ---------- 카메라 ---------- */
  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cameraMoved = true; this.needsRender = true;
  }
  applyCamera() {
    const c = this.cam;
    const sp = Math.sin(c.phi), cp = Math.cos(c.phi);
    this.camera.position.set(c.target.x + c.dist * sp * Math.cos(c.theta), c.target.y + c.dist * cp, c.target.z + c.dist * sp * Math.sin(c.theta));
    this.camera.lookAt(c.target);
    if (Math.abs(this.camera.fov - c.fov) > 1e-3) { this.camera.fov = c.fov; this.camera.updateProjectionMatrix(); }
  }
  // 목표 카메라로 부드럽게
  flyCamera(to, ms = 850) {
    if (this.camTween) this.tweens.kill(this.camTween);
    const from = { theta: this.cam.theta, phi: this.cam.phi, dist: this.cam.dist, fov: this.cam.fov, target: this.cam.target.clone() };
    // 가장 가까운 방향으로 돈다
    let dTheta = ((to.theta - from.theta) % TAU + TAU) % TAU; if (dTheta > Math.PI) dTheta -= TAU;
    const tgt = to.target.clone();
    Object.assign(this.camTo, { theta: from.theta + dTheta, phi: to.phi, dist: to.dist, fov: to.fov, target: tgt });
    const dur = this.reduceMotion ? 0 : ms;
    this.camTween = this.tweens.add(dur, k => {
      this.cam.theta = lerp(from.theta, from.theta + dTheta, k);
      this.cam.phi = lerp(from.phi, to.phi, k);
      this.cam.dist = lerp(from.dist, to.dist, k);
      this.cam.fov = lerp(from.fov, to.fov, k);
      this.cam.target.lerpVectors(from.target, tgt, k);
      this.cameraMoved = true; this.needsRender = true;
    }, () => { this.camTween = null; this.cam.theta = ((this.cam.theta % TAU) + TAU) % TAU; this.camTo.theta = this.cam.theta; });
  }
  // 조직을 화면에 맞춘다. 본부·부문·팀은 그 부채꼴 바깥쪽에서 안쪽을 바라본다
  frameFor(unit) {
    const rec = this.units.get(unit) || this.units.get(this.org.root);
    const s = rec.sector;
    const top = this.topView;
    const fov = top ? 24 : 30;
    const aspect = this.camera.aspect;
    const vfov = THREE.MathUtils.degToRad(fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    if (unit.kind === 'root') {
      const phi = top ? 0.05 : this.home.phi;
      const R = L.BASE_R + 1.1;
      const distH = (R * 1.08) / Math.sin(hfov / 2); // 가까운 쪽 가장자리가 원근으로 넓어지는 몫
      const distV = (top ? R : R * Math.cos(phi) * 1.3 + 1.4) / Math.sin(vfov / 2);
      return { theta: this.cam.theta, phi, dist: clamp(Math.max(distH, distV), 20, 90), fov, target: new THREE.Vector3(0, top ? 0.4 : 0.0, 0) };
    }
    const fovMin = Math.min(vfov, hfov);
    const pad = unit.kind === 'team' ? 1.9 : unit.kind === 'div' ? 1.6 : 1.62;
    const dist = clamp((s.radius * pad) / Math.sin(fovMin / 2), 3.5, 60);
    // 부채꼴은 안쪽으로 깊어서 목표점을 조금 안쪽에 두면 위쪽 통계 칩에 가리지 않는다
    const inward = unit.kind === 'team' ? 0 : unit.kind === 'div' ? 0.4 : 0.2;
    const tc = polar(Math.max(0.5, s.rMid - inward), s.mid);
    const target = new THREE.Vector3(tc.x, this.topY(rec) - (unit.kind === 'team' ? 0 : 0.2), tc.z);
    const phi = top ? 0.05 : (unit.kind === 'team' ? 0.82 : unit.kind === 'div' ? 0.86 : 0.8);
    return { theta: s.mid, phi, dist, fov, target };
  }
  flyTo(unit, opts = {}) {
    const f = this.frameFor(unit);
    if (opts.keepTheta) f.theta = this.cam.theta;
    this.flyCamera(f, opts.ms);
  }
  // 두 조직이 함께 보이게
  flyToBoth(a, b) {
    const ra = this.units.get(a), rb = this.units.get(b);
    if (!ra || !rb) return;
    const ca = ra.sector.center, cb = rb.sector.center;
    const mid = new THREE.Vector3((ca.x + cb.x) / 2, 0.6, (ca.z + cb.z) / 2);
    const span = Math.hypot(ca.x - cb.x, ca.z - cb.z) / 2 + Math.max(ra.sector.radius, rb.sector.radius);
    const vfov = THREE.MathUtils.degToRad(30);
    const dist = clamp((span * 1.35) / Math.sin(Math.min(vfov, 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect)) / 2), 8, 60);
    const theta = Math.atan2(mid.z, mid.x) || this.cam.theta;
    this.flyCamera({ theta, phi: this.topView ? 0.05 : 0.9, dist, fov: 30, target: mid });
  }
  resetView() {
    this.topView = false;
    const f = this.frameFor(this.org.root);
    f.theta = this.home.theta;
    this.flyCamera(f);
  }
  setTopView(on, unit) {
    this.topView = on;
    this.flyTo(unit || this.org.root, { keepTheta: true });
  }
  dolly(factor) {
    if (this.camTween) this.tweens.kill(this.camTween);
    this.camTo.dist = clamp(this.camTo.dist * factor, 3.5, 70);
    this.needsRender = true;
  }
  setAutoRotate(on) { this.autoRotate = on; this.needsRender = true; }

  /* ---------- 좌표 ---------- */
  project(x, y, z) {
    const v = this._pv || (this._pv = new THREE.Vector3());
    v.set(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.width, y: (1 - v.y) / 2 * this.height, visible: v.z < 1 && v.x > -1.3 && v.x < 1.3 && v.y > -1.3 && v.y < 1.3, depth: v.z };
  }
  distanceTo(x, y, z) { return this.camera.position.distanceTo(new THREE.Vector3(x, y, z)); }
  screenToGround(px, py) {
    const ndc = new THREE.Vector2((px / this.width) * 2 - 1, -(py / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(plane, out) ? out : null;
  }
  // 화면 네 귀퉁이가 바닥에 닿는 점 (미니맵용)
  footprint() {
    const pts = [[0, 0], [this.width, 0], [this.width, this.height], [0, this.height]].map(([x, y]) => this.screenToGround(x, y));
    if (pts.some(p => !p)) return null;
    return pts.map(p => { const r = Math.hypot(p.x, p.z); const k = r > 40 ? 40 / r : 1; return { x: p.x * k, z: p.z * k }; });
  }
  pick(px, py) {
    const ndc = new THREE.Vector2((px / this.width) * 2 - 1, -(py / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables.concat([this.people]), false);
    for (const h of hits) {
      if (h.object === this.people) {
        const p = this.org.people[h.instanceId];
        if (!p) continue;
        const team = p.unit.kind === 'team' ? p.unit : null;
        if (team && this.personVis.get(team).d > 26) continue; // 멀리서는 블록을 집는다
        return { node: p, point: h.point };
      }
      return { node: h.object.userData.unit, point: h.point };
    }
    return null;
  }

  /* ---------- 포인터 ---------- */
  bindPointer() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    let last = null, mode = null, moved = 0, downAt = 0, pointers = new Map(), pinch = null;
    const fire = (name, e, extra) => { if (this.h[name]) this.h[name](Object.assign({ x: e.clientX - this.left(), y: e.clientY - this.top(), ev: e }, extra)); };
    el.addEventListener('pointerdown', e => {
      pointers.set(e.pointerId, e);
      if (pointers.size === 2) { const [a, b] = Array.from(pointers.values()); pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), dist: this.camTo.dist }; mode = 'pinch'; return; }
      el.setPointerCapture(e.pointerId);
      last = { x: e.clientX, y: e.clientY };
      mode = (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'rotate';
      moved = 0; downAt = performance.now();
      this.pointerDown = true;
      if (this.camTween) { this.tweens.kill(this.camTween); this.camTween = null; }
      this.lastPointerTime = performance.now();
    });
    el.addEventListener('pointermove', e => {
      this.lastPointerTime = performance.now();
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
      if (mode === 'pinch' && pointers.size === 2) {
        const [a, b] = Array.from(pointers.values());
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        this.camTo.dist = clamp(pinch.dist * (pinch.d / Math.max(1, d)), 3.5, 70);
        this.needsRender = true;
        return;
      }
      if (!last || !mode) { fire('hover', e); return; }
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      last = { x: e.clientX, y: e.clientY };
      if (mode === 'rotate') {
        this.camTo.theta -= dx * 0.0052;
        this.camTo.phi = clamp(this.camTo.phi - dy * 0.0045, 0.05, 1.42);
        if (this.topView && this.camTo.phi > 0.25) { this.topView = false; if (this.h.viewChanged) this.h.viewChanged(false); }
      } else if (mode === 'pan') {
        const c = this.cam;
        const k = c.dist * 0.0011;
        const fx = Math.cos(c.theta), fz = Math.sin(c.theta);      // 카메라에서 목표로 향하는 바닥 방향
        const rx = -fz, rz = fx;                                    // 오른쪽
        this.camTo.target.x += (-dx * rx + dy * fx) * k;
        this.camTo.target.z += (-dx * rz + dy * fz) * k;
        const r = Math.hypot(this.camTo.target.x, this.camTo.target.z);
        if (r > L.BASE_R + 4) { this.camTo.target.x *= (L.BASE_R + 4) / r; this.camTo.target.z *= (L.BASE_R + 4) / r; }
      }
      this.needsRender = true;
      if (moved > 4) fire('hover', e, { dragging: true });
    });
    const up = e => {
      pointers.delete(e.pointerId);
      if (mode === 'pinch') { if (pointers.size < 2) { mode = null; pinch = null; } return; }
      if (!mode) return;
      const wasClick = moved < 5 && performance.now() - downAt < 600;
      mode = null; last = null; this.pointerDown = false;
      try { el.releasePointerCapture(e.pointerId); } catch (err) { /* 이미 해제됨 */ }
      if (wasClick && e.button !== 2) fire('click', e, { detail: e.detail });
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', e => { if (!mode) fire('hover', e, { leave: true }); });
    el.addEventListener('contextmenu', e => { e.preventDefault(); fire('context', e); });
    el.addEventListener('dblclick', e => { fire('dblclick', e); });
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.lastPointerTime = performance.now();
      if (this.camTween) { this.tweens.kill(this.camTween); this.camTween = null; }
      const k = Math.exp(clamp(e.deltaY, -60, 60) * 0.0028);
      this.camTo.dist = clamp(this.camTo.dist * k, 3.5, 70);
      this.needsRender = true;
    }, { passive: false });
  }
  left() { return this.renderer.domElement.getBoundingClientRect().left; }
  top() { return this.renderer.domElement.getBoundingClientRect().top; }

  /* ---------- 루프 ---------- */
  onFrame(cb) { this.frameCbs.push(cb); }
  loop(now) {
    requestAnimationFrame(this.loop);
    const tweening = this.tweens.step(now);
    // 카메라 감쇠
    if (!this.camTween) {
      const c = this.cam, t = this.camTo;
      if (this.autoRotate && !this.pointerDown && now - this.lastPointerTime > 1800) { t.theta += 0.0011; }
      const k = this.reduceMotion ? 1 : 0.2;
      const dTheta = t.theta - c.theta, dPhi = t.phi - c.phi, dDist = t.dist - c.dist, dFov = t.fov - c.fov;
      const dT = t.target.distanceTo(c.target);
      if (Math.abs(dTheta) > 1e-4 || Math.abs(dPhi) > 1e-4 || Math.abs(dDist) > 1e-3 || Math.abs(dFov) > 1e-3 || dT > 1e-3) {
        c.theta += dTheta * k; c.phi += dPhi * k; c.dist += dDist * k; c.fov += dFov * k;
        c.target.lerp(t.target, k);
        this.cameraMoved = true; this.needsRender = true;
      }
    }
    if (this.cameraMoved) this.applyCamera();
    const lod = this.updatePeopleLOD(false);
    if (this.needsRender || tweening || lod) {
      this.renderer.render(this.scene, this.camera);
      const moved = this.cameraMoved;
      const style = !!this.styleDirty;
      this.needsRender = false; this.cameraMoved = false; this.styleDirty = false;
      this.frameCbs.forEach(cb => cb({ moved, style }));
    }
  }
  destroy() { this.ro.disconnect(); this.renderer.dispose(); }
}
