/* Atlas — ⌘K 검색과 명령 */
import { el, clear, icon, fmt, avatar, kbd, stateIcon } from './dom.js';
import { metricsAt } from './lens.js';

const KIND = { root: '회사', hq: '본부', div: '부문', team: '팀' };

export function buildIndex(org) {
  const items = [];
  const units = [org.root].concat(org.hqs, org.divs, org.teams);
  units.forEach(u => items.push({ type: 'unit', node: u, text: u.name, sub: u.kind === 'root' ? '회사' : `${KIND[u.kind]} · ${u.kind === 'hq' ? '' : u.parent.name}`.replace(' · ', u.kind === 'hq' ? '' : ' · '), key: u.name.toLowerCase() }));
  org.people.forEach(p => items.push({ type: 'person', node: p, text: p.name, sub: `${p.title} · ${p.unit.kind === 'root' ? '회사' : p.unit.name}`, key: (p.name + ' ' + p.unit.name).toLowerCase() }));
  org.tasks.forEach(t => items.push({ type: 'task', node: t, text: t.title, sub: `${t.owner.name} · ${t.team.name}`, key: (t.title + ' ' + t.owner.name).toLowerCase() }));
  return items;
}

export function openPalette(store, host, actions, index) {
  const { org } = store;
  const commands = [
    { text: '렌즈: 기본', sub: '면적만 보기', ic: 'cube', run: () => store.setLens('base'), keys: ['1'] },
    { text: '렌즈: 업무량', sub: '높이 = 1인당 열린 업무', ic: 'cube', run: () => store.setLens('load'), keys: ['2'] },
    { text: '렌즈: 막힘', sub: '높이 = 막힌 업무 수, 붉은 호 = 막힘 관계', ic: 'blocked', run: () => store.setLens('blocked'), keys: ['3'] },
    { text: '위에서 보기', sub: '평면 지도처럼', ic: 'top', run: () => store.setView(store.state.view === 'top' ? '3d' : 'top'), keys: ['W'] },
    { text: '표로 보기', sub: '지금 조직의 사람을 표로', ic: 'table', run: () => store.setView('table'), keys: ['T'] },
    { text: '이번 주 보고', sub: '지난주 대비 변화 요약', ic: 'report', run: () => store.setModal('report'), keys: ['G'] },
    { text: '시간축 열기', sub: '최근 8주 되감기', ic: 'clock', run: () => store.toggleTime(true), keys: ['H'] },
    { text: '필터: 막힌 사람만', sub: '막힘 렌즈와 함께', ic: 'filter', run: () => { store.setFilters({ states: ['blocked'], roles: [], hqs: [], minOpen: 0 }); store.setLens('blocked'); } },
    { text: '필터: 지금 진행 중', sub: '주황 기둥만 남깁니다', ic: 'filter', run: () => store.setFilters({ states: ['running'], roles: [], hqs: [], minOpen: 0 }) },
    { text: '필터 지우기', sub: '', ic: 'x', run: () => store.clearFilters() },
    { text: '시점 초기화', sub: '회사 전체를 3/4 시점에서', ic: 'reset', run: () => actions.resetView(), keys: ['R'] },
    { text: '자동 회전', sub: store.state.autoRotate ? '끄기' : '켜기', ic: 'rotate', run: () => store.setAutoRotate(!store.state.autoRotate), keys: ['Space'] },
    { text: '핀 비교', sub: store.state.pins.length === 2 ? `${store.state.pins[0].name} · ${store.state.pins[1].name}` : '핀이 2개 있어야 합니다', ic: 'compare', run: () => store.setModal('compare'), keys: ['C'], disabled: store.state.pins.length < 2 },
    { text: '단축키', sub: '', ic: 'keyboard', run: () => store.setModal('shortcuts'), keys: ['?'] },
  ];
  let q = '', results = [], cursor = 0;
  const input = el('input', { type: 'search', class: 'pal-input', placeholder: '조직, 사람, 업무, 명령 검색', 'aria-label': '검색', autocomplete: 'off', id: 'pal-input' });
  const list = el('div', { class: 'pal-list', role: 'listbox', id: 'pal-list' });
  const foot = el('div', 'pal-foot', kbd(['↑', '↓']), el('span', { text: '이동' }), kbd(['Enter']), el('span', { text: '열기' }), kbd(['Esc']), el('span', { text: '닫기' }));
  const box = el('div', 'pal', el('div', 'pal-top', icon('search'), input), list, foot);
  const dlg = el('div', { class: 'modal pal-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '검색' }, box);
  dlg.addEventListener('pointerdown', e => { if (e.target === dlg) close(); });
  clear(host); host.append(dlg);
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem('atlas-recent') || '[]'); } catch (e) { recent = []; }

  function search() {
    const s = q.trim().toLowerCase();
    const groups = [];
    if (!s) {
      const rec = recent.map(id => org.byId.get(id)).filter(Boolean).slice(0, 5).map(n => ({ type: n.kind === 'person' ? 'person' : n.kind === 'task' ? 'task' : 'unit', node: n, text: n.kind === 'task' ? n.title : n.name, sub: n.kind === 'person' ? `${n.title} · ${n.unit.name}` : n.kind === 'task' ? `${n.owner.name} · ${n.team.name}` : KIND[n.kind] }));
      if (rec.length) groups.push({ title: '최근', items: rec });
      groups.push({ title: '명령', items: commands.slice(0, 7).map(c => ({ type: 'cmd', ...c })) });
      const hot = org.teams.filter(t => t.blocked >= 3).sort((a, b) => b.blocked - a.blocked).slice(0, 4).map(t => ({ type: 'unit', node: t, text: t.name, sub: `막힘 ${t.blocked} · ${t.parent.name}` }));
      if (hot.length) groups.push({ title: '막힘이 많은 팀', items: hot });
    } else {
      const score = it => { const i = it.key.indexOf(s); if (i < 0) return -1; return (i === 0 ? 100 : 50) - i * 0.5 - it.text.length * 0.1; };
      const by = type => index.filter(it => it.type === type).map(it => [score(it), it]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0]).slice(0, type === 'task' ? 6 : 5).map(x => x[1]);
      const u = by('unit'), p = by('person'), t = by('task');
      const c = commands.filter(cmd => (cmd.text + ' ' + cmd.sub).toLowerCase().includes(s)).slice(0, 4).map(cmd => ({ type: 'cmd', ...cmd }));
      if (u.length) groups.push({ title: '조직', items: u });
      if (p.length) groups.push({ title: '사람', items: p });
      if (t.length) groups.push({ title: '업무', items: t });
      if (c.length) groups.push({ title: '명령', items: c });
    }
    results = groups.flatMap(g => g.items);
    cursor = 0;
    paint(groups);
  }
  function paint(groups) {
    clear(list);
    if (!results.length) { list.append(el('div', { class: 'pal-empty', text: `‘${q}’에 맞는 것이 없습니다` })); return; }
    let i = 0;
    groups.forEach(g => {
      list.append(el('div', { class: 'pal-group', text: g.title }));
      g.items.forEach(it => {
        const idx = i++;
        const row = el('button', { type: 'button', class: 'pal-item' + (idx === cursor ? ' is-on' : '') + (it.disabled ? ' is-off' : ''), role: 'option', 'aria-selected': String(idx === cursor), dataset: { idx } });
        if (it.type === 'person') row.append(avatar(it.node));
        else if (it.type === 'task') row.append(el('span', 'pal-ic', stateIcon(it.node.state)));
        else if (it.type === 'cmd') row.append(el('span', 'pal-ic', icon(it.ic, 14)));
        else row.append(el('span', 'pal-ic', icon(it.node.kind === 'team' ? 'cube' : 'atlas', 14)));
        row.append(el('span', 'pal-text', el('span', { class: 'pal-name', text: it.text }), el('span', { class: 'pal-sub', text: it.sub || '' })));
        if (it.type === 'unit') { const m = metricsAt(it.node, store.state.week); row.append(el('span', { class: 'pal-meta mono' }, `${fmt(m.people)}명`, m.blocked ? el('span', { class: 'blk', text: ` · 막힘 ${m.blocked}` }) : null)); }
        if (it.keys) row.append(kbd(it.keys));
        // 마우스가 실제로 움직였을 때만 커서를 옮긴다(열릴 때 밑에 있던 포인터가 가로채지 않게)
        row.addEventListener('pointermove', e => { if (e.movementX === 0 && e.movementY === 0) return; if (cursor === idx) return; cursor = idx; highlight(); });
        row.addEventListener('pointerleave', () => store.hover(null));
        row.addEventListener('click', () => run(it));
        list.append(row);
      });
    });
    highlight();
  }
  function highlight() {
    list.querySelectorAll('.pal-item').forEach(r => { const on = +r.dataset.idx === cursor; r.classList.toggle('is-on', on); r.setAttribute('aria-selected', String(on)); if (on) r.scrollIntoView({ block: 'nearest' }); });
    const it = results[cursor];
    if (it && it.node) store.hover(it.node.kind === 'task' ? it.node.owner : it.node);
  }
  function remember(node) {
    if (!node) return;
    recent = [node.id].concat(recent.filter(id => id !== node.id)).slice(0, 8);
    try { localStorage.setItem('atlas-recent', JSON.stringify(recent)); } catch (e) { /* 저장 못 해도 동작 */ }
  }
  function run(it) {
    if (!it || it.disabled) return;
    close();
    if (it.type === 'cmd') { it.run(); return; }
    remember(it.node);
    if (it.type === 'task') { store.go(it.node.owner); store.openTask(it.node); return; }
    store.go(it.node);
  }
  function close() { store.hover(null); store.setModal(null); }
  input.addEventListener('input', () => { q = input.value; search(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); cursor = Math.min(results.length - 1, cursor + 1); highlight(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cursor = Math.max(0, cursor - 1); highlight(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[cursor]); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  search();
  input.focus();
}
