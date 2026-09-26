/* Atlas 시안 — 탭 전환과 시작 */
(function () {
  'use strict';
  const A = window.Atlas, D = window.AtlasData;
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const views = tabs.map(t => t.dataset.view);
  const conceptPanel = document.getElementById('panel-concept');
  const comparePanel = document.getElementById('panel-compare');

  function show(view, focusTab) {
    if (!views.includes(view)) view = 'orbit';
    tabs.forEach(t => {
      const on = t.dataset.view === view;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focusTab) t.focus();
    });
    const isCompare = view === 'compare';
    conceptPanel.hidden = isCompare;
    comparePanel.hidden = !isCompare;
    if (!isCompare) {
      conceptPanel.setAttribute('aria-labelledby', 'tab-' + view);
      document.querySelectorAll('[data-notes]').forEach(n => { n.hidden = n.dataset.notes !== view; });
      A.mount(view);
    } else if (A.current) {
      A.current.unmount();
      A.current = null;
      A.state.view = 'compare';
      A.hover(null);
    }
    try { localStorage.setItem('atlas-view', view); } catch (e) { /* 저장이 막힌 환경 */ }
    try { if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view); } catch (e) { /* 샌드박스 */ }
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t.dataset.view));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      show(next.dataset.view, true);
      e.preventDefault();
    });
  });
  window.addEventListener('hashchange', () => {
    const v = (location.hash || '').slice(1);
    if (views.includes(v) && v !== A.state.view) show(v);
  });
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    show(b.dataset.go);
    window.scrollTo({ top: 0 });
  }));

  function start() {
    A.init();
    let view = (location.hash || '').slice(1);
    if (!views.includes(view)) {
      try { view = localStorage.getItem('atlas-view') || 'orbit'; } catch (e) { view = 'orbit'; }
    }
    show(view);
  }

  // 캔버스 글자가 대체 글꼴로 그려지지 않도록 글꼴을 먼저 불러온다(최대 1.8초 기다림)
  const sample = Array.from(new Set(
    D.people.map(p => p.name).join('') +
    D.teams.map(t => t.name).join('') +
    D.root.children.map(h => h.name + h.children.map(d => d.name).join('')).join('') +
    '가상대기업대표이사본부장부문장팀장팀원명사람막힘업무·›0123456789'
  )).join('');
  const loads = document.fonts ? Promise.all([
    document.fonts.load(`500 12px "IBM Plex Sans KR"`, sample),
    document.fonts.load(`600 12px "IBM Plex Sans KR"`, sample),
    document.fonts.load(`400 12px "IBM Plex Sans KR"`, sample),
    document.fonts.load(`400 12px "IBM Plex Mono"`, '0123456789막힘'),
  ]).catch(() => null) : Promise.resolve();
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  loads.then(() => {
    go();
    if (A.current && A.current.invalidate) A.current.invalidate();
  });
  setTimeout(go, 1800);
})();
