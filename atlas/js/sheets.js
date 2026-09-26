/* Atlas — 이번 주 보고, 핀 비교, 표 보기 */
import { $, el, clear, icon, fmt, fmt1, signed, sparkline, avatar, stateOf, stateIcon } from './dom.js';
import { peopleIn, isHead, blockersOf, pathOf } from './data.js';
import { metricsAt, loadAt, WEEK_LABELS, weekName } from './lens.js';

/* ---------- 이번 주 보고 ---------- */
export function reportSheet(store) {
  const { org, state } = store;
  const scope = state.focus.kind === 'root' ? org.root : state.focus;
  const teams = [];
  (function walk(n) { if (n.kind === 'team') teams.push(n); else n.children.forEach(walk); })(scope);
  const d = t => t.history.blocked[7] - t.history.blocked[6];
  const up = teams.filter(t => d(t) > 0).sort((a, b) => d(b) - d(a)).slice(0, 5);
  const down = teams.filter(t => d(t) < 0).sort((a, b) => d(a) - d(b)).slice(0, 5);
  const busy = teams.slice().sort((a, b) => loadAt(b, 7) - loadAt(a, 7)).slice(0, 5);
  const fresh = peopleIn(scope).flatMap(p => p.tasks).filter(t => t.state === 'blocked' && t.age <= 7).sort((a, b) => a.age - b.age);
  const m = metricsAt(scope, 7), prev = metricsAt(scope, 6);
  const body = el('div', 'sheet-body report');
  body.append(el('p', { class: 'lede', text: `${scope.kind === 'root' ? '회사 전체' : scope.name} · ${WEEK_LABELS[7]} 주 · 지난주(${WEEK_LABELS[6]} 주)와 비교` }));
  const sum = el('div', 'rep-sum');
  [['열린 업무', m.open, m.open - prev.open, ''], ['진행 중', m.running, m.running - prev.running, 'run'], ['막힘', m.blocked, m.blocked - prev.blocked, 'blk'], ['새로 막힘', fresh.length, null, 'blk']].forEach(([l, v, dd, cls]) => {
    sum.append(el('div', { class: 'rep-kpi ' + cls }, el('b', { class: 'mono', text: fmt(v) }), el('span', { text: l }), dd != null ? el('span', { class: 'mono rep-d ' + (dd > 0 ? 'up' : dd < 0 ? 'down' : ''), text: dd === 0 ? '변화 없음' : `${signed(dd)} 지난주 대비` }) : el('span', { class: 'rep-d', text: '7일 안에 막힘' })));
  });
  body.append(sum);
  const cols = el('div', 'rep-cols');
  const col = (title, items, metric, unit, cls) => {
    const c = el('div', 'rep-col', el('h3', { text: title }));
    if (!items.length) c.append(el('p', { class: 'note', text: '해당 없음' }));
    items.forEach(t => {
      const row = el('button', { type: 'button', class: 'rep-row', onclick: () => { store.setModal(null); store.go(t); } },
        el('span', 'rep-name', el('b', { text: t.name }), el('span', { class: 'muted', text: t.parent.parent.name })),
        sparkline(t.history.blocked, { w: 70, h: 22, color: cls === 'blk' ? '#E5484D' : '#5B8DEF' }),
        el('span', { class: 'mono rep-val ' + cls, text: metric(t) + unit }));
      row.addEventListener('pointerenter', () => store.hover(t)); row.addEventListener('pointerleave', () => store.hover(null));
      c.append(row);
    });
    return c;
  };
  cols.append(col('막힘이 늘어난 팀', up, t => signed(d(t)), '', 'blk'), col('막힘이 줄어든 팀', down, t => signed(d(t)), '', 'ok'), col('1인당 업무가 많은 팀', busy, t => fmt1(loadAt(t, 7)), '건', 'load'));
  body.append(cols);
  body.append(el('h3', { class: 'h', text: `이번 주 새로 막힌 업무 ${fresh.length}건` }));
  const ul = el('div', 'tasks');
  fresh.slice(0, 12).forEach(t => {
    const row = el('button', { type: 'button', class: 'task-row t-blocked', onclick: () => { store.setModal(null); store.go(t.owner); store.openTask(t); } }, stateIcon('blocked'),
      el('span', 'task-text', el('span', { class: 'task-title', text: t.title }), el('span', { class: 'task-sub' }, `${t.owner.name} · ${t.team.name} · ${t.age}일째`, el('span', { class: 'blk', text: t.blockedBy ? ` · ${t.blockedBy.team.name} 대기` : ` · ${t.note || '외부 대기'}` }))), icon('chev', 12));
    ul.append(row);
  });
  if (fresh.length > 12) ul.append(el('p', { class: 'foot', text: `${fresh.length - 12}건 더 있습니다.` }));
  body.append(ul);
  const b = blockersOf(org, scope);
  if (b.upstream.length) {
    body.append(el('h3', { class: 'h', text: scope.kind === 'root' ? '가장 많이 막는 팀' : `${scope.name}을 막는 팀` }));
    const rows = el('div', 'rows');
    b.upstream.slice(0, 5).forEach(x => rows.append(el('button', { type: 'button', class: 'row', onclick: () => { store.setModal(null); store.go(x.team); } }, el('span', { class: 'row-name', text: x.team.name }), el('span', 'bar', el('i', { class: 'blk', style: `width:${x.tasks.length / b.upstream[0].tasks.length * 100}%` })), el('span', { class: 'row-val mono', text: `${x.tasks.length}건` }))));
    body.append(rows);
  }
  return { title: '이번 주 보고', body, width: 860 };
}

/* ---------- 핀 비교 ---------- */
export function compareSheet(store) {
  const { state, org } = store;
  const [a, b] = state.pins;
  const body = el('div', 'sheet-body compare');
  if (!a || !b) { body.append(el('p', { class: 'note', text: '조직을 두 개 핀하면 나란히 비교할 수 있습니다. 3D에서 우클릭하거나 패널의 핀 단추를 쓰세요.' })); return { title: '핀 비교', body, width: 560 }; }
  const ma = metricsAt(a, state.week), mb = metricsAt(b, state.week);
  const head = el('div', 'cmp-head');
  [a, b].forEach((u, i) => head.append(el('div', 'cmp-unit', el('span', { class: 'ins-kind', text: { hq: '본부', div: '부문', team: '팀' }[u.kind] }), el('h3', { text: u.name }), el('span', { class: 'muted', text: pathOf(u).filter(n => n.kind !== 'root' && n !== u).map(n => n.name).join(' › ') || '회사 직속' }), el('div', 'btnrow', el('button', { type: 'button', class: 'btn ghost', onclick: () => { store.setModal(null); store.go(u); } }, '들어가기'), el('button', { type: 'button', class: 'btn ghost', onclick: () => { store.togglePin(u); store.setModal(null); } }, '핀 빼기')))));
  body.append(head);
  const rows = [
    ['사람', ma.people, mb.people, false],
    ['팀', a.teams, b.teams, false],
    ['열린 업무', ma.open, mb.open, false],
    ['1인당 업무', +loadAt(a, state.week).toFixed(2), +loadAt(b, state.week).toFixed(2), true],
    ['진행 중', ma.running, mb.running, false],
    ['막힘', ma.blocked, mb.blocked, false],
    ['막힌 비율', +(ma.open ? ma.blocked / ma.open * 100 : 0).toFixed(1), +(mb.open ? mb.blocked / mb.open * 100 : 0).toFixed(1), true, '%'],
  ];
  const tbl = el('table', 'cmp-table');
  rows.forEach(([l, va, vb, dec, unit]) => {
    const max = Math.max(va, vb, 1e-9);
    const f = v => (dec ? String(v) : fmt(v)) + (unit || '');
    tbl.append(el('tr', null, el('td', { class: 'cmp-l', text: l }),
      el('td', { class: 'cmp-v mono' }, el('span', 'cmp-bar l', el('i', { style: `width:${va / max * 100}%` })), f(va)),
      el('td', { class: 'cmp-v mono' }, el('span', 'cmp-bar', el('i', { style: `width:${vb / max * 100}%` })), f(vb)),
      el('td', { class: 'cmp-d mono ' + (va === vb ? '' : va > vb ? 'a' : 'b'), text: va === vb ? '같음' : (va > vb ? '◀ ' : '▶ ') + (dec ? Math.abs(va - vb).toFixed(unit ? 1 : 2) + (unit || '') : fmt(Math.abs(va - vb))) })));
  });
  body.append(tbl);
  const hist = el('div', 'cmp-hist');
  [['막힘 8주', 'blocked', '#E5484D'], ['열린 업무 8주', 'open', '#9AA7C4']].forEach(([l, k, c]) => {
    hist.append(el('div', 'cmp-hrow', el('span', { class: 'cmp-l', text: l }), sparkline(a.history[k], { w: 160, h: 34, color: c }), sparkline(b.history[k], { w: 160, h: 34, color: c })));
  });
  body.append(hist);
  const ba = blockersOf(org, a), bb = blockersOf(org, b);
  const blk = el('div', 'cmp-blk');
  [[a, ba], [b, bb]].forEach(([u, x]) => {
    const c = el('div', 'cmp-col', el('h4', { text: `${u.name}을 막는 팀` }));
    if (!x.upstream.length) c.append(el('p', { class: 'note', text: '없음' }));
    x.upstream.slice(0, 4).forEach(y => c.append(el('button', { type: 'button', class: 'row', onclick: () => { store.setModal(null); store.go(y.team); } }, el('span', { class: 'row-name', text: y.team.name }), el('span', { class: 'row-val mono', text: `${y.tasks.length}건` }))));
    blk.append(c);
  });
  body.append(blk);
  return { title: '핀 비교', body, width: 760 };
}

/* ---------- 표 보기 ---------- */
export function initTable(store, getMatcher) {
  const host = $('table');
  let sort = { key: 'open', dir: -1 }, limit = 150, query = '';
  const COLS = [
    ['name', '이름', 'text'], ['role', '역할', 'text'], ['team', '팀', 'text'], ['div', '부문', 'text'], ['hq', '본부', 'text'],
    ['open', '열린', 'num'], ['running', '진행', 'num'], ['blocked', '막힘', 'num'], ['task', '가장 오래된 업무', 'text'],
  ];
  const val = (p, k) => {
    if (k === 'name') return p.name;
    if (k === 'role') return p.title;
    if (k === 'team') return p.unit.kind === 'team' ? p.unit.name : '';
    if (k === 'div') { const d = pathOf(p).find(n => n.kind === 'div'); return d ? d.name : ''; }
    if (k === 'hq') { const h = pathOf(p).find(n => n.kind === 'hq'); return h ? h.name : ''; }
    if (k === 'task') { const t = p.tasks.slice().sort((a, b) => b.age - a.age)[0]; return t ? t.title : ''; }
    return p[k];
  };
  function render() {
    const { state } = store;
    if (state.view !== 'table') { host.hidden = true; return; }
    host.hidden = false;
    clear(host);
    const matcher = getMatcher();
    let people = peopleIn(state.focus).filter(p => !matcher.active || matcher.person(p));
    const q = query.trim();
    if (q) people = people.filter(p => (p.name + ' ' + val(p, 'team') + ' ' + val(p, 'task')).includes(q));
    people.sort((a, b) => { const x = val(a, sort.key), y = val(b, sort.key); const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'ko'); return c * sort.dir || a.name.localeCompare(b.name, 'ko'); });
    const top = el('div', 'tbl-top');
    top.append(el('h2', { class: 'tbl-title' }, `${state.focus.name} · 사람 ${fmt(people.length)}명`));
    const inp = el('input', { type: 'search', class: 'tbl-search', placeholder: '이름, 팀, 업무로 거르기', value: query, 'aria-label': '표에서 거르기' });
    inp.addEventListener('input', () => { query = inp.value; limit = 150; render(); const i = host.querySelector('.tbl-search'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
    top.append(inp, el('button', { type: 'button', class: 'btn ghost', onclick: () => store.setView('3d') }, icon('cube', 14), ' 입체로'));
    host.append(top);
    const wrap = el('div', 'tbl-wrap');
    const tbl = el('table', 'tbl');
    const tr = el('tr');
    COLS.forEach(([k, label, type]) => {
      const on = sort.key === k;
      tr.append(el('th', { class: type + (on ? ' is-on' : ''), 'aria-sort': on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none' }, el('button', { type: 'button', onclick: () => { if (sort.key === k) sort.dir *= -1; else sort = { key: k, dir: type === 'num' ? -1 : 1 }; render(); } }, label, on ? el('span', { class: 'sort', text: sort.dir > 0 ? '▲' : '▼' }) : null)));
    });
    tbl.append(el('thead', null, tr));
    const tb = el('tbody');
    people.slice(0, limit).forEach(p => {
      const row = el('tr', { class: (p === state.selected ? 'is-sel' : ''), tabindex: '0' });
      COLS.forEach(([k, , type]) => {
        const v = val(p, k);
        const td = el('td', { class: type + (k === 'blocked' && v ? ' blk' : '') + (k === 'running' && v ? ' run' : '') });
        if (k === 'name') { td.append(avatar(p), el('span', { text: v })); if (p.role === 'lead') td.append(el('span', { class: 'badge', text: '팀장' })); }
        else td.textContent = type === 'num' ? String(v) : v;
        row.append(td);
      });
      row.addEventListener('click', () => store.select(p));
      row.addEventListener('dblclick', () => { store.go(p); store.setView('3d'); });
      row.addEventListener('keydown', e => { if (e.key === 'Enter') store.select(p); });
      tb.append(row);
    });
    tbl.append(tb);
    wrap.append(tbl);
    host.append(wrap);
    if (people.length > limit) host.append(el('div', 'tbl-more', el('button', { type: 'button', class: 'btn ghost', onclick: () => { limit += 200; render(); } }, `${fmt(people.length - limit)}명 더 보기`)));
  }
  store.subscribe((s, ch) => { if (['view', 'focus', 'filters', 'data', 'selected'].some(k => ch.has(k))) render(); });
  render();
}
