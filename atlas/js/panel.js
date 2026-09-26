/* Atlas — 오른쪽 패널. 고른 조직·사람·업무를 목록으로 보여주고, 막힘 해제와 담당 변경을 처리한다. */
import { $, el, clear, icon, fmt, fmt1, signed, sparkline, avatar, stateOf, stateIcon } from './dom.js';
import { pathOf, unitOf, isHead, blockersOf, blockRanking, peopleIn, tasksIn, isWithin } from './data.js';
import { metricsAt, loadAt, lensText, weekName, personColor, hex } from './lens.js';

const KIND = { root: '회사', hq: '본부', div: '부문', team: '팀', person: '사람' };
const TABS = [['overview', '개요'], ['people', '사람'], ['tasks', '업무'], ['blocks', '막힘'], ['history', '이력']];

export function initPanel(store, getMatcher) {
  const host = $('panel');
  let dragTask = null;

  function render() {
    const { state, org } = store;
    clear(host);
    const sel = state.selected;
    const matcher = getMatcher();
    const wrap = el('div', 'ins');
    host.append(wrap);

    /* ----- 머리 ----- */
    const path = pathOf(sel).filter(n => n !== sel && n.kind !== 'root');
    const crumbs = el('div', 'ins-path');
    if (sel.kind !== 'root') {
      path.forEach((n, i) => { if (i) crumbs.append(el('span', { class: 'sep', text: '›' })); crumbs.append(el('button', { type: 'button', class: 'linkbtn', onclick: () => store.go(n) }, n.name)); });
      if (!path.length) crumbs.append(el('span', { class: 'muted', text: '회사 직속' }));
    } else crumbs.append(el('span', { class: 'muted', text: KIND.root }));
    wrap.append(crumbs);

    const head = el('div', 'ins-head');
    if (sel.kind === 'person') head.append(avatar(sel, hex(personColor(state.lens, sel, state.week))));
    const titles = el('div', 'ins-titles');
    titles.append(el('div', { class: 'ins-kind', text: sel.kind === 'person' ? sel.title : KIND[sel.kind] }));
    titles.append(el('h2', { class: 'ins-name', text: sel.name }));
    head.append(titles);
    const tools = el('div', 'ins-tools');
    if (sel.kind !== 'root' && sel.kind !== 'person') {
      const pinned = state.pins.includes(sel);
      tools.append(el('button', { type: 'button', class: 'iconbtn' + (pinned ? ' is-on' : ''), title: pinned ? '핀 빼기 (P)' : '핀하기 (P)', 'aria-pressed': String(pinned), onclick: () => store.togglePin(sel) }, icon('pin')));
    }
    if (sel !== state.focus && sel.kind !== 'person') tools.append(el('button', { type: 'button', class: 'iconbtn', title: '들어가기 (Enter)', onclick: () => store.go(sel) }, icon('enter')));
    if (sel.kind === 'person' && state.focus !== sel.unit) tools.append(el('button', { type: 'button', class: 'iconbtn', title: '팀으로 들어가기', onclick: () => store.go(sel.unit) }, icon('enter')));
    head.append(tools);
    wrap.append(head);

    if (sel.kind === 'person') { renderPerson(wrap, sel, matcher); return; }

    /* ----- 조직장 ----- */
    const leader = sel.kind === 'team' ? sel.members[0] : sel.head;
    const lb = el('button', { type: 'button', class: 'ins-leader', onclick: () => store.select(leader) }, avatar(leader, hex(personColor(state.lens, leader, state.week))), el('span', { class: 'ins-leader-name', text: leader.name }), el('span', { class: 'ins-leader-title', text: leader.title }), icon('chev', 12));
    lb.addEventListener('pointerenter', () => store.hover(leader)); lb.addEventListener('pointerleave', () => store.hover(null));
    wrap.append(lb);

    /* ----- 핵심 숫자 ----- */
    const m = metricsAt(sel, state.week);
    const prev = metricsAt(sel, Math.max(0, state.week - 1));
    const kpis = el('div', 'kpis');
    const kpi = (label, v, d, cls) => {
      const k = el('div', { class: 'kpi ' + (cls || '') }, el('b', { class: 'mono', text: v }), el('span', { class: 'kpi-l', text: label }));
      if (d != null && d !== 0) k.append(el('span', { class: 'kpi-d mono ' + (d > 0 ? 'up' : 'down'), text: `지난주 ${signed(d)}` }));
      return k;
    };
    kpis.append(kpi('사람', fmt(m.people), m.people - prev.people), kpi('열린 업무', fmt(m.open), m.open - prev.open), kpi('진행 중', fmt(m.running), m.running - prev.running, 'run'), kpi('막힘', fmt(m.blocked), m.blocked - prev.blocked, m.blocked ? 'blk' : ''));
    wrap.append(kpis);

    /* ----- 탭 ----- */
    const tabs = el('div', { class: 'tabs', role: 'tablist' });
    TABS.forEach(([id, label]) => tabs.append(el('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': String(state.panelTab === id), onclick: () => store.setPanelTab(id) }, label)));
    wrap.append(tabs);
    const body = el('div', { class: 'tab-body', role: 'tabpanel' });
    wrap.append(body);
    const tab = state.panelTab;
    if (state.task && tab === 'tasks') renderTask(body, state.task);
    else if (tab === 'overview') renderOverview(body, sel, matcher);
    else if (tab === 'people') renderPeople(body, sel, matcher);
    else if (tab === 'tasks') renderTasks(body, sel, matcher);
    else if (tab === 'blocks') renderBlocks(body, sel);
    else renderHistory(body, sel);
  }

  /* ----- 개요 ----- */
  function renderOverview(body, sel, matcher) {
    const { state, org } = store;
    if (sel.kind === 'team') {
      body.append(el('h3', { class: 'h', text: `팀원 ${sel.members.length}명` }));
      body.append(peopleList(sel.members, matcher));
      const b = blockersOf(org, sel);
      if (b.upstream.length) {
        body.append(el('h3', { class: 'h', text: '이 팀을 막고 있는 팀' }));
        body.append(blockerList(b.upstream.slice(0, 3), 'up'));
      }
      return;
    }
    const kids = sel.children.slice();
    const metric = u => (state.lens === 'load' ? loadAt(u, state.week) : state.lens === 'blocked' ? metricsAt(u, state.week).blocked : metricsAt(u, state.week).people);
    kids.sort((a, b) => metric(b) - metric(a));
    const max = Math.max(1e-6, ...kids.map(metric));
    body.append(el('h3', { class: 'h', text: `${KIND[kids[0].kind]} ${kids.length}개 · ${state.lens === 'load' ? '1인당 업무 많은 순' : state.lens === 'blocked' ? '막힘 많은 순' : '인원 순'}` }));
    const list = el('div', 'rows');
    kids.forEach(k => {
      const mk = metricsAt(k, state.week);
      const row = el('button', { type: 'button', class: 'row' + (matcher.active && !matcher.unit(k) ? ' is-dim' : ''), onclick: () => store.select(k), ondblclick: () => store.go(k) });
      const bar = el('span', 'bar'); const fill = el('i'); fill.style.width = `${Math.max(2, metric(k) / max * 100)}%`;
      if (state.lens === 'blocked') fill.classList.add('blk'); if (state.lens === 'load') fill.classList.add('load');
      bar.append(fill);
      row.append(el('span', { class: 'row-name', text: k.name }), bar, el('span', { class: 'row-val mono', text: state.lens === 'load' ? fmt1(loadAt(k, state.week)) : state.lens === 'blocked' ? String(mk.blocked) : fmt(mk.people) }));
      const tail = el('span', 'row-tail');
      if (mk.blocked && state.lens !== 'blocked') tail.append(el('span', { class: 'blk mono' }, icon('blocked', 11), ` ${mk.blocked}`));
      row.append(tail);
      row.addEventListener('pointerenter', () => store.hover(k)); row.addEventListener('pointerleave', () => store.hover(null));
      list.append(row);
    });
    body.append(list);
    body.append(el('p', { class: 'foot', text: `막대 = ${state.lens === 'load' ? '1인당 열린 업무' : state.lens === 'blocked' ? '막힌 업무 수' : '사람 수'} · 한 번 눌러 고르고 두 번 눌러 들어갑니다` }));
    if (sel.kind === 'root') {
      const r = blockRanking(org, sel);
      body.append(el('h3', { class: 'h', text: '가장 많이 막는 팀' }));
      body.append(blockerList(r.providers.slice(0, 4), 'up'));
    } else {
      const b = blockersOf(org, sel);
      if (b.upstream.length) {
        body.append(el('h3', { class: 'h', text: '이 조직을 막고 있는 팀' }));
        body.append(blockerList(b.upstream.slice(0, 4), 'up'));
      }
    }
  }

  /* ----- 사람 ----- */
  function renderPeople(body, sel, matcher) {
    const { state } = store;
    if (sel.kind === 'team') { body.append(peopleList(sortPeople(sel.members), matcher, true)); if (!store.scene || true) body.append(el('p', { class: 'foot', text: '업무 칩을 다른 사람에게 끌어다 놓으면 담당이 바뀝니다' })); return; }
    // 큰 조직: 팀별로 접어 보여준다
    const teams = [];
    (function walk(n) { if (n.kind === 'team') teams.push(n); else n.children.forEach(walk); })(sel);
    const heads = sel.kind === 'root' ? [sel.head].concat(sel.children.map(h => h.head)) : [sel.head].concat(sel.kind === 'hq' ? sel.children.map(d => d.head) : []);
    body.append(el('h3', { class: 'h', text: '조직장' }));
    body.append(peopleList(heads, matcher));
    const shown = teams.filter(t => !matcher.active || matcher.unit(t));
    body.append(el('h3', { class: 'h', text: `팀 ${shown.length}개` }));
    shown.slice(0, 40).forEach(t => {
      const det = el('details', { class: 'tgroup', open: t === state.focus || shown.length <= 3 || null });
      const mm = metricsAt(t, state.week);
      det.append(el('summary', null, el('span', { class: 'tg-name', text: t.name }), el('span', { class: 'tg-meta mono' }, `${t.members.length}명`, mm.blocked ? el('span', { class: 'blk', text: ` · 막힘 ${mm.blocked}` }) : null)));
      det.addEventListener('toggle', () => { if (det.open && !det.dataset.filled) { det.dataset.filled = '1'; det.append(peopleList(sortPeople(t.members), matcher)); } });
      if (det.open) { det.dataset.filled = '1'; det.append(peopleList(sortPeople(t.members), matcher)); }
      body.append(det);
    });
    if (shown.length > 40) body.append(el('p', { class: 'foot', text: `팀이 많아 40개까지만 보입니다. 표 보기(T)에서 전체를 볼 수 있습니다.` }));
  }
  function sortPeople(arr) {
    const { state } = store;
    const a = arr.slice();
    if (state.lens === 'blocked') a.sort((x, y) => y.blocked - x.blocked || y.open - x.open);
    else if (state.lens === 'load') a.sort((x, y) => y.open - x.open);
    return a;
  }
  function peopleList(people, matcher, droppable = false) {
    const { state } = store;
    const list = el('div', 'people');
    people.forEach(p => {
      const dim = matcher.active && !matcher.person(p);
      const row = el('div', { class: 'person' + (p === state.selected ? ' is-current' : '') + (dim ? ' is-dim' : '') });
      const main = el('button', { type: 'button', class: 'person-main', onclick: () => store.select(p), ondblclick: () => store.go(p) },
        avatar(p, hex(personColor(state.lens, p, state.week))),
        el('span', 'person-text', el('span', 'person-name', p.name, p.role === 'lead' ? el('span', { class: 'badge', text: '팀장' }) : null, isHead(p) ? el('span', { class: 'badge', text: p.title }) : null),
          el('span', { class: 'person-task', text: p.tasks.length ? p.tasks[0].title : (isHead(p) ? `${p.unit.name} 총괄` : '열린 업무 없음') })),
        el('span', 'person-right', el('span', { class: 'mono', text: isHead(p) ? '' : String(p.open) }), p.blocked ? el('span', { class: 'blk mono' }, icon('blocked', 11), ` ${p.blocked}`) : null, p.running ? el('span', { class: 'run mono' }, icon('running', 11), ` ${p.running}`) : null));
      main.addEventListener('pointerenter', () => store.hover(p)); main.addEventListener('pointerleave', () => store.hover(null));
      row.append(main);
      if (droppable) {
        // 업무 칩: 끌어서 다른 사람에게
        const chips = el('div', 'chips');
        p.tasks.forEach(t => {
          const c = el('button', { type: 'button', class: 'chip task t-' + t.state, draggable: 'true', title: `${t.title} · ${stateOf(t)}`, onclick: () => store.openTask(t) }, stateIcon(t.state), el('span', { text: t.title }));
          c.addEventListener('dragstart', e => { dragTask = t; c.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', t.id); } catch (err) { /* 일부 브라우저 */ } });
          c.addEventListener('dragend', () => { dragTask = null; c.classList.remove('is-drag'); host.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); });
          chips.append(c);
        });
        if (!p.tasks.length) chips.append(el('span', { class: 'chip empty', text: '비어 있음' }));
        row.append(chips);
        row.addEventListener('dragover', e => { if (!dragTask || dragTask.owner === p) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; row.classList.add('is-over'); });
        row.addEventListener('dragleave', () => row.classList.remove('is-over'));
        row.addEventListener('drop', e => { e.preventDefault(); row.classList.remove('is-over'); if (dragTask && dragTask.owner !== p) store.reassign(dragTask, p); dragTask = null; });
      }
      list.append(row);
    });
    return list;
  }

  /* ----- 업무 ----- */
  function renderTasks(body, sel, matcher) {
    const { state } = store;
    const all = tasksIn(sel).filter(t => !matcher.active || matcher.person(t.owner));
    const groups = [['blocked', '막힘'], ['running', '진행 중'], ['open', '열림']];
    if (state.week < 7) body.append(el('p', { class: 'note', text: `${weekName(state.week)} 시점의 업무 목록은 남아 있지 않아 지금 목록을 보여줍니다. 숫자는 위 칩을 보세요.` }));
    groups.forEach(([st, label]) => {
      const list = all.filter(t => t.state === st).sort((a, b) => b.age - a.age);
      if (!list.length) return;
      const det = el('details', { class: 'tgroup', open: st !== 'open' || all.length < 40 || null });
      det.append(el('summary', null, el('span', { class: 'tg-name st-' + st }, stateIcon(st), ` ${label}`), el('span', { class: 'tg-meta mono', text: `${list.length}건` })));
      const ul = el('div', 'tasks');
      list.slice(0, 120).forEach(t => ul.append(taskRow(t, sel.kind !== 'team')));
      if (list.length > 120) ul.append(el('p', { class: 'foot', text: `${list.length - 120}건 더 있습니다. 표 보기에서 전체를 볼 수 있습니다.` }));
      det.append(ul);
      body.append(det);
    });
    if (!all.length) body.append(el('p', { class: 'note', text: '열린 업무가 없습니다.' }));
  }
  function taskRow(t, showTeam) {
    const row = el('button', { type: 'button', class: 'task-row t-' + t.state, onclick: () => store.openTask(t) },
      stateIcon(t.state),
      el('span', 'task-text', el('span', { class: 'task-title', text: t.title }),
        el('span', { class: 'task-sub' }, `${t.owner.name}`, showTeam ? ` · ${t.team.name}` : '', ` · ${t.age}일째`, t.state === 'blocked' ? el('span', { class: 'blk', text: t.blockedBy ? ` · ${t.blockedBy.team.name} 대기` : ` · ${t.note || '외부 대기'}` }) : null)),
      icon('chev', 12));
    row.addEventListener('pointerenter', () => store.hover(t.owner)); row.addEventListener('pointerleave', () => store.hover(null));
    return row;
  }

  /* ----- 업무 하나 ----- */
  function renderTask(body, t) {
    const { state, org } = store;
    body.append(el('button', { type: 'button', class: 'linkbtn back', onclick: () => store.openTask(null) }, icon('arrowL', 14), ' 업무 목록'));
    body.append(el('div', { class: 'task-state st-' + t.state }, stateIcon(t.state), ` ${stateOf(t)} · ${t.age}일째`));
    body.append(el('h3', { class: 'task-h', text: t.title }));
    const owner = el('button', { type: 'button', class: 'ins-leader', onclick: () => store.select(t.owner) }, avatar(t.owner), el('span', { class: 'ins-leader-name', text: t.owner.name }), el('span', { class: 'ins-leader-title', text: `${t.owner.title} · ${t.team.name}` }), icon('chev', 12));
    body.append(owner);

    if (t.state === 'blocked') {
      body.append(el('h3', { class: 'h', text: '막힌 원인' }));
      if (t.blockedBy) {
        const b = t.blockedBy;
        const chain = el('div', 'chain');
        chain.append(chainNode(t, true));
        chain.append(el('div', 'chain-arrow', icon('arrowL', 14), el('span', { text: '이 업무를 기다립니다' })));
        chain.append(chainNode(b, false));
        if (b.state === 'blocked' && b.blockedBy) { chain.append(el('div', 'chain-arrow', icon('arrowL', 14), el('span', { text: '그 업무도 막혀 있습니다' }))); chain.append(chainNode(b.blockedBy, false)); }
        body.append(chain);
        body.append(el('div', 'btnrow', el('button', { type: 'button', class: 'btn', onclick: () => store.unblock(t) }, icon('check', 14), ' 막힘 풀기'), el('button', { type: 'button', class: 'btn ghost', onclick: () => store.go(b.team) }, icon('enter', 14), ` ${b.team.name}으로`)));
      } else {
        body.append(el('p', { class: 'note', text: `외부 대기: ${t.note || '원인 미기재'}` }));
        body.append(el('div', 'btnrow', el('button', { type: 'button', class: 'btn', onclick: () => store.unblock(t) }, icon('check', 14), ' 막힘 풀기')));
      }
      // 같은 원인으로 막힌 다른 업무
      if (t.blockedBy) {
        const same = org.tasks.filter(x => x !== t && x.state === 'blocked' && x.blockedBy && x.blockedBy.team === t.blockedBy.team);
        if (same.length) {
          body.append(el('h3', { class: 'h', text: `${t.blockedBy.team.name} 때문에 막힌 다른 업무 ${same.length}건` }));
          const ul = el('div', 'tasks');
          same.slice(0, 8).forEach(x => ul.append(taskRow(x, true)));
          body.append(ul);
        }
      }
    }
    // 담당 변경
    body.append(el('h3', { class: 'h', text: '담당 바꾸기' }));
    const pick = el('div', 'picker');
    t.team.members.filter(m => m !== t.owner).slice(0, 12).forEach(m => {
      pick.append(el('button', { type: 'button', class: 'pick', onclick: () => store.reassign(t, m) }, avatar(m), el('span', { class: 'pick-name', text: m.name }), el('span', { class: 'mono muted', text: `${m.open}건` })));
    });
    body.append(pick);
    // 이 업무를 기다리는 업무
    const waiting = org.tasks.filter(x => x.state === 'blocked' && x.blockedBy === t);
    if (waiting.length) {
      body.append(el('h3', { class: 'h', text: `이 업무를 기다리는 업무 ${waiting.length}건` }));
      const ul = el('div', 'tasks'); waiting.forEach(x => ul.append(taskRow(x, true))); body.append(ul);
    }
  }
  function chainNode(t, self) {
    const n = el('button', { type: 'button', class: 'chain-node' + (self ? ' is-self' : '') + ' st-' + t.state, onclick: () => (self ? null : store.openTask(t)) },
      el('span', 'chain-top', stateIcon(t.state), el('span', { class: 'chain-team', text: t.team.name })),
      el('span', { class: 'chain-title', text: t.title }),
      el('span', { class: 'chain-owner', text: `${t.owner.name} · ${t.age}일째` }));
    n.addEventListener('pointerenter', () => store.hover(t.team)); n.addEventListener('pointerleave', () => store.hover(null));
    return n;
  }

  /* ----- 막힘 ----- */
  function renderBlocks(body, sel) {
    const { org } = store;
    const ext = tasksIn(sel).filter(t => t.state === 'blocked' && !t.blockedBy);
    const count = arr => arr.reduce((s, x) => s + x.tasks.length, 0);
    if (sel.kind === 'root') {
      const r = blockRanking(org, sel);
      body.append(el('p', { class: 'note', text: '팀 사이의 막힘 관계입니다. 3D의 붉은 호는 가장 굵은 관계 16개만 그립니다. 팀을 고르면 그 팀의 관계만 남습니다.' }));
      body.append(el('h3', { class: 'h' }, '가장 많이 막는 팀 ', el('span', { class: 'mono muted', text: String(count(r.providers)) })));
      body.append(blockerList(r.providers.slice(0, 8), 'up'));
      body.append(el('h3', { class: 'h' }, '가장 많이 막힌 팀 ', el('span', { class: 'mono muted', text: String(count(r.blocked)) })));
      body.append(blockerList(r.blocked.slice(0, 8), 'down'));
    } else {
      const b = blockersOf(org, sel);
      body.append(el('p', { class: 'note', text: `이 ${KIND[sel.kind]} 밖에서 들어오는 막힘과 나가는 막힘입니다. 3D의 붉은 호가 같은 관계입니다.` }));
      body.append(el('h3', { class: 'h' }, `이 ${KIND[sel.kind]}을 막고 있는 팀 `, el('span', { class: 'mono muted', text: String(count(b.upstream)) })));
      body.append(b.upstream.length ? blockerList(b.upstream.slice(0, 8), 'up') : el('p', { class: 'note', text: '없습니다.' }));
      body.append(el('h3', { class: 'h' }, `이 ${KIND[sel.kind]}이 막고 있는 팀 `, el('span', { class: 'mono muted', text: String(count(b.downstream)) })));
      body.append(b.downstream.length ? blockerList(b.downstream.slice(0, 8), 'down') : el('p', { class: 'note', text: '없습니다.' }));
      if (sel.kind !== 'team') {
        const r = blockRanking(org, sel);
        const inner = r.providers.filter(x => isWithin(x.team, sel));
        if (inner.length) {
          body.append(el('h3', { class: 'h' }, '안에서 서로 막는 팀 ', el('span', { class: 'mono muted', text: String(count(inner)) })));
          body.append(blockerList(inner.slice(0, 6), 'up'));
        }
      }
    }
    if (ext.length) {
      body.append(el('h3', { class: 'h', text: `외부 대기 ${ext.length}건` }));
      const ul = el('div', 'tasks'); ext.slice(0, 12).forEach(t => ul.append(taskRow(t, true))); body.append(ul);
    }
  }
  function blockerList(items, dir) {
    const list = el('div', 'rows');
    const max = Math.max(1, ...items.map(x => x.tasks.length));
    items.forEach(x => {
      const row = el('button', { type: 'button', class: 'row', onclick: () => store.select(x.team), ondblclick: () => store.go(x.team) });
      const bar = el('span', 'bar'); const fill = el('i', { class: 'blk' }); fill.style.width = `${x.tasks.length / max * 100}%`; bar.append(fill);
      row.append(el('span', 'row-name', dir === 'up' ? icon('arrowL', 12) : icon('arrowR', 12), ` ${x.team.name}`), bar, el('span', { class: 'row-val mono', text: `${x.tasks.length}건` }), el('span', { class: 'row-tail muted', text: x.team.parent.parent.name.replace('본부', '') }));
      row.addEventListener('pointerenter', () => store.hover(x.team)); row.addEventListener('pointerleave', () => store.hover(null));
      list.append(row);
    });
    return list;
  }

  /* ----- 이력 ----- */
  function renderHistory(body, sel) {
    const { state } = store;
    const h = sel.history;
    body.append(el('h3', { class: 'h', text: '최근 8주' }));
    const chart = el('div', 'hist');
    const rows = [['열린 업무', h.open, '#9AA7C4'], ['진행 중', h.running, '#F5A524'], ['막힘', h.blocked, '#E5484D']];
    rows.forEach(([label, vals, color]) => {
      const r = el('div', 'hist-row');
      r.append(el('span', { class: 'hist-l', text: label }), sparkline(vals, { w: 150, h: 34, color }), el('b', { class: 'mono', text: fmt(vals[7]) }), el('span', { class: 'mono hist-d ' + (vals[7] - vals[6] > 0 ? 'up' : vals[7] - vals[6] < 0 ? 'down' : ''), text: signed(vals[7] - vals[6]) }));
      chart.append(r);
    });
    body.append(chart);
    body.append(el('p', { class: 'foot', text: '마지막 칸이 이번 주, 오른쪽 숫자는 지난주 대비입니다.' }));
    const tbl = el('table', 'hist-table');
    tbl.append(el('thead', null, el('tr', null, el('th', { text: '주' }), el('th', { text: '사람' }), el('th', { text: '열림' }), el('th', { text: '진행' }), el('th', { text: '막힘' }))));
    const tb = el('tbody');
    for (let i = 7; i >= 0; i--) {
      const tr = el('tr', { class: i === state.week && state.timeOpen ? 'is-on' : '' }, el('td', { text: weekName(i) }), el('td', { class: 'mono', text: fmt(h.people[i]) }), el('td', { class: 'mono', text: fmt(h.open[i]) }), el('td', { class: 'mono', text: fmt(h.running[i]) }), el('td', { class: 'mono' + (h.blocked[i] ? ' blk' : ''), text: fmt(h.blocked[i]) }));
      tr.addEventListener('click', () => { if (!state.timeOpen) store.toggleTime(true); store.setWeek(i); });
      tb.append(tr);
    }
    tbl.append(tb);
    body.append(tbl);
    body.append(el('div', 'btnrow', el('button', { type: 'button', class: 'btn ghost', onclick: () => store.toggleTime(true) }, icon('clock', 14), ' 시간축 열기'), el('button', { type: 'button', class: 'btn ghost', onclick: () => store.setModal('report') }, icon('report', 14), ' 이번 주 보고')));
  }

  /* ----- 사람 ----- */
  function renderPerson(wrap, p, matcher) {
    const { state, org } = store;
    const team = p.unit;
    wrap.append(el('button', { type: 'button', class: 'ins-where', onclick: () => store.select(team) }, `${KIND[team.kind]} · ${team.name}`, icon('chev', 12)));
    if (isHead(p)) {
      const m = metricsAt(team, state.week);
      wrap.append(el('p', { class: 'note', text: `${team.name}을 이끕니다. 아래 숫자는 조직 전체 합계입니다.` }));
      const kpis = el('div', 'kpis');
      [['사람', fmt(m.people)], ['팀', String(team.teams)], ['열린 업무', fmt(m.open)], ['막힘', fmt(m.blocked)]].forEach(([l, v], i) => kpis.append(el('div', { class: 'kpi' + (i === 3 && m.blocked ? ' blk' : '') }, el('b', { class: 'mono', text: v }), el('span', { class: 'kpi-l', text: l }))));
      wrap.append(kpis);
      wrap.append(el('div', 'btnrow', el('button', { type: 'button', class: 'btn', onclick: () => store.go(team) }, icon('enter', 14), ` ${team.name} 들어가기`)));
      return;
    }
    const kpis = el('div', 'kpis kpis-3');
    kpis.append(el('div', 'kpi', el('b', { class: 'mono', text: String(p.open) }), el('span', { class: 'kpi-l', text: '열린 업무' })), el('div', { class: 'kpi run' }, el('b', { class: 'mono', text: String(p.running) }), el('span', { class: 'kpi-l', text: '진행 중' })), el('div', { class: 'kpi' + (p.blocked ? ' blk' : '') }, el('b', { class: 'mono', text: String(p.blocked) }), el('span', { class: 'kpi-l', text: '막힘' })));
    wrap.append(kpis);
    if (state.task && state.task.owner === p) { const body = el('div', 'tab-body'); renderTask(body, state.task); wrap.append(body); return; }
    wrap.append(el('h3', { class: 'h', text: '지금 맡은 일' }));
    if (!p.tasks.length) wrap.append(el('p', { class: 'note', text: '열린 업무가 없습니다.' }));
    else { const ul = el('div', 'tasks'); p.tasks.forEach(t => ul.append(taskRow(t, false))); wrap.append(ul); }
    wrap.append(el('h3', { class: 'h', text: `같은 팀 ${team.members.length}명` }));
    wrap.append(peopleList(team.members, matcher));
  }

  store.subscribe((s, ch) => { if (['selected', 'panelTab', 'task', 'data', 'lens', 'week', 'filters', 'pins', 'focus'].some(k => ch.has(k))) render(); });
  render();
}
