/* Atlas — 상태와 동작. 화면 조각들은 여기서 나오는 변경 알림을 받아 다시 그린다. */
import { unitOf, parentOf, recount } from './data.js';
import { EMPTY_FILTERS } from './lens.js';

export function createStore(org) {
  const state = {
    focus: org.root,        // 카메라가 감싸는 조직(경로의 마지막)
    selected: org.root,     // 오른쪽 패널이 보여주는 것: 조직·사람·업무
    hover: null,
    lens: 'base',
    view: '3d',             // '3d' | 'top' | 'table'
    filters: { ...EMPTY_FILTERS },
    week: 7,
    timeOpen: false,
    pins: [],
    panelTab: 'overview',
    panelOpen: true,
    modal: null,            // null | 'palette' | 'report' | 'compare' | 'shortcuts' | 'filters'
    task: null,             // 패널에 펼친 업무
    autoRotate: false,
    linksMode: 'auto',      // 'auto' | 'all' | 'none'
    back: [], forward: [],
    toasts: [],
    version: 0,             // 데이터가 바뀔 때마다 +1
    playing: false,
  };
  const subs = new Set();
  let pending = new Set(), scheduled = false;
  function emit(...keys) {
    keys.forEach(k => pending.add(k));
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      const ch = pending; pending = new Set(); scheduled = false;
      subs.forEach(fn => fn(state, ch));
    });
  }
  const undoStack = [];
  let toastId = 0;

  const api = {
    state, org,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

    // 이동: 조직이면 그 조직을 감싸고, 사람이면 그 팀을 감싸고 사람을 고른다
    go(node, opts = {}) {
      if (!node) return;
      const unit = unitOf(node);
      const nextFocus = unit.kind === 'person' ? unit.unit : unit;
      if (nextFocus === state.focus && node === state.selected && !state.task) return;
      if (opts.push !== false) { state.back.push({ focus: state.focus, selected: state.selected }); if (state.back.length > 60) state.back.shift(); state.forward = []; }
      state.focus = unit.kind === 'person' ? unit.unit : unit;
      state.selected = node.kind === 'task' ? node.owner : node;
      state.task = node.kind === 'task' ? node : null;
      if (node.kind === 'task') state.panelTab = 'tasks';
      else if (node.kind === 'person') state.panelTab = 'overview';
      if (state.view === 'table' && opts.keepTable !== true) { /* 표에서 고르면 표에 남는다 */ }
      emit('focus', 'selected', 'nav', 'task');
    },
    select(node) {
      if (!node) return;
      state.selected = node.kind === 'task' ? node.owner : node;
      state.task = node.kind === 'task' ? node : null;
      if (node.kind === 'task') state.panelTab = 'tasks';
      emit('selected', 'task');
    },
    hover(node) { if (state.hover === node) return; state.hover = node; emit('hover'); },
    enter(node) { api.go(node); },
    up() {
      const p = parentOf(state.focus);
      if (state.task) { state.task = null; emit('task'); return; }
      if (state.selected !== state.focus && state.selected.kind === 'person') { api.select(state.focus); return; }
      if (p) api.go(p);
    },
    back() { const s = state.back.pop(); if (!s) return; state.forward.push({ focus: state.focus, selected: state.selected }); state.focus = s.focus; state.selected = s.selected; state.task = null; emit('focus', 'selected', 'nav', 'task'); },
    forward() { const s = state.forward.pop(); if (!s) return; state.back.push({ focus: state.focus, selected: state.selected }); state.focus = s.focus; state.selected = s.selected; state.task = null; emit('focus', 'selected', 'nav', 'task'); },

    setLens(l) { if (state.lens === l) return; state.lens = l; emit('lens'); },
    setView(v) { if (state.view === v) return; const prev = state.view; state.view = v; emit('view'); if (prev === 'table' || v === 'table') emit('focus'); },
    setWeek(w) { w = Math.max(0, Math.min(7, w)); if (state.week === w) return; state.week = w; emit('week'); },
    toggleTime(on) { state.timeOpen = on == null ? !state.timeOpen : on; if (!state.timeOpen) { state.week = 7; state.playing = false; } emit('time', 'week'); },
    setPlaying(on) { state.playing = on; emit('time'); },
    setFilters(patch) { state.filters = { ...state.filters, ...patch }; emit('filters'); },
    clearFilters() { state.filters = { ...EMPTY_FILTERS }; emit('filters'); },
    togglePin(unit) {
      unit = unitOf(unit);
      if (unit.kind === 'person') unit = unit.unit;
      if (unit.kind === 'root') { api.toast('회사 전체는 핀할 수 없습니다. 본부·부문·팀을 고르세요.'); return; }
      const i = state.pins.indexOf(unit);
      if (i >= 0) state.pins.splice(i, 1);
      else { if (state.pins.length >= 2) state.pins.shift(); state.pins.push(unit); }
      emit('pins');
      api.toast(i >= 0 ? `${unit.name} 핀을 뺐습니다` : state.pins.length === 2 ? `${unit.name}을(를) 핀했습니다 · 비교할 수 있습니다` : `${unit.name}을(를) 핀했습니다`);
    },
    setPanelTab(t) { state.panelTab = t; emit('panelTab'); },
    setPanelOpen(b) { state.panelOpen = b; emit('panelOpen'); },
    openTask(task) { state.task = task; if (task) state.panelTab = 'tasks'; emit('task'); },
    setModal(m) { if (state.modal === m) return; state.modal = m; emit('modal'); },
    setAutoRotate(b) { state.autoRotate = b; emit('autoRotate'); },
    setLinksMode(m) { state.linksMode = m; emit('links'); },

    // 데이터 변경: 막힘 해제, 담당 변경. 되돌리기 가능
    unblock(task) {
      const prev = { state: task.state, blockedBy: task.blockedBy, note: task.note };
      task.state = 'open'; task.blockedBy = null; task.note = null;
      recount(org, task.team);
      state.version++;
      undoStack.push(() => { Object.assign(task, prev); recount(org, task.team); state.version++; emit('data'); });
      emit('data');
      api.toast(`‘${task.title}’ 막힘을 풀었습니다`, { undo: true });
    },
    reassign(task, person) {
      const from = task.owner;
      if (from === person) return;
      from.tasks.splice(from.tasks.indexOf(task), 1);
      person.tasks.push(task);
      task.owner = person; task.team = person.unit;
      recount(org, from.unit); if (person.unit !== from.unit) recount(org, person.unit);
      state.version++;
      undoStack.push(() => { person.tasks.splice(person.tasks.indexOf(task), 1); from.tasks.push(task); task.owner = from; task.team = from.unit; recount(org, from.unit); if (person.unit !== from.unit) recount(org, person.unit); state.version++; emit('data'); });
      emit('data');
      api.toast(`‘${task.title}’을(를) ${person.name}에게 넘겼습니다`, { undo: true });
    },
    undo() { const fn = undoStack.pop(); if (fn) { fn(); api.toast('되돌렸습니다'); } },
    canUndo: () => undoStack.length > 0,

    toast(text, opts = {}) {
      const t = { id: ++toastId, text, undo: !!opts.undo };
      state.toasts.push(t);
      emit('toasts');
      setTimeout(() => { const i = state.toasts.indexOf(t); if (i >= 0) { state.toasts.splice(i, 1); emit('toasts'); } }, opts.ms || 4200);
    },
    dismissToast(t) { const i = state.toasts.indexOf(t); if (i >= 0) { state.toasts.splice(i, 1); emit('toasts'); } },
    emit,
  };
  return api;
}
