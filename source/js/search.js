(function () {
  'use strict';
  let sharedRecords = null;
  function mount() {
    const section = document.getElementById('site-search');
    if (!section || section.dataset.initialized) return;
    section.dataset.initialized = 'true';
    const input = section.querySelector('input');
    input.value = history.state?.agrumeSearch || new URLSearchParams(location.search).get('q') || '';
    const results = section.querySelector('.search-results');
    const status = section.querySelector('[role="status"]');
    const retry = section.querySelector('[data-search-retry]');
    const fallback = section.querySelector('[data-search-failure]');
    let records = sharedRecords;
    let loading = null;
    let composing = false;
    let timer, rendered, shown = false;
    function element(tag, text, className) {
      const node = document.createElement(tag);
      node.textContent = text;
      if (className) node.className = className;
      return node;
    }
    function safeURL(value) {
      try {
        const url = new URL(value, location.href);
        return url.origin === location.origin && /^(https?:)$/.test(url.protocol) ? url.href : null;
      } catch (_) { return null; }
    }
    function render() {
      if (composing || !records || !section.isConnected || rendered === input.value) return;
      rendered = input.value;
      results.replaceChildren();
      const query = input.value.trim().toLocaleLowerCase();
      if (!query) { status.textContent = window.SumiI18n.ui_enter; return; }
      const terms = query.split(/\s+/);
      const matches = records.filter(row => terms.every(term => row.searchText.includes(term)));
      status.textContent = matches.length ? window.SumiI18n.ui_found.replace('{n}', matches.length) : window.SumiI18n.ui_none;
      matches.forEach(row => {
        const li = element('li', '', 'explore-post');
        const body = element('div', '', 'explore-post-body');
        const heading = element('h3', '');
        const link = element('a', '');
        const label = element('span', '', 'link-text');
        const title = row.title.toLocaleLowerCase();
        let start = 0;
        for (let i = 0; i < title.length;) {
          const hit = terms.find(term => title.startsWith(term, i));
          if (!hit) { i++; continue; }
          label.append(row.title.slice(start, i), element('mark', row.title.slice(i, i + hit.length)));
          start = i += hit.length;
        }
        label.append(row.title.slice(start));
        link.append(label);
        link.href = row.href;
        heading.append(link);
        body.append(heading);
        if (row.categories?.length) body.append(element('span', row.categories.join(' / '), 'explore-post-meta'));
        li.append(element('time', row.date || ''), body);
        results.append(li);
      });
      const motion = !shown && !section.closest('.is-entering') && input === document.activeElement;
      window.dispatchEvent(new CustomEvent('agrumestly:searchresults', { detail: { motion } }));
      shown ||= matches.length > 0;
    }
    function load() {
      if (records) return Promise.resolve();
      if (loading) return loading;
      retry.hidden = true;
      fallback.hidden = true;
      status.textContent = window.SumiI18n.ui_loading;
      results.setAttribute('aria-busy', 'true');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      loading = fetch(section.dataset.searchUrl, { signal: controller.signal, credentials: 'same-origin' })
        .then(response => { if (!response.ok) throw new Error('Index unavailable'); return response.json(); })
        .then(data => {
          if (!Array.isArray(data)) throw new Error('Invalid index');
          records = data.filter(row => row && typeof row.title === 'string' && typeof row.url === 'string' && safeURL(row.url))
            .map(row => ({ ...row, href: safeURL(row.url), searchText: [row.title, row.content || '', ...(row.categories || []), ...(row.tags || [])].join(' ').toLocaleLowerCase() }));
          sharedRecords = records;
        })
        .catch(() => { status.textContent = window.SumiI18n.ui_error; retry.hidden = false; fallback.hidden = false; })
        .finally(() => { clearTimeout(timeout); results.setAttribute('aria-busy', 'false'); loading = null; });
      return loading;
    }
    const remember = () => history.replaceState({ ...history.state, agrumeSearch: input.value }, '', location.href);
    function search() {
      clearTimeout(timer);
      const query = input.value;
      load().then(() => { if (query === input.value) render(); });
    }
    function schedule() {
      remember();
      clearTimeout(timer);
      timer = setTimeout(search, 120);
    }
    input.addEventListener('focus', () => load().then(() => {
      if (!input.value) render();
    }));
    input.addEventListener('input', () => { if (!composing) schedule(); });
    input.addEventListener('compositionstart', () => { composing = true; clearTimeout(timer); });
    input.addEventListener('compositionend', () => { composing = false; schedule(); });
    section.querySelector('form').addEventListener('submit', event => { event.preventDefault(); remember(); if (!composing) search(); });
    section.querySelector('[data-search-clear]').addEventListener('click', () => { input.value = ''; remember(); rendered = undefined; results.replaceChildren(); status.textContent = retry.hidden ? window.SumiI18n.ui_enter : window.SumiI18n.ui_error; input.focus(); });
    input.addEventListener('keydown', event => { if (event.key === 'Escape' && !composing && !event.isComposing) { input.value = ''; remember(); render(); } });
    retry.addEventListener('click', search);
    section.querySelector('.search-enhancement').hidden = false;
    section.querySelector('.search-fallback').hidden = true;
    if (input.value) search();
  }
  window.addEventListener('agrumestly:pagechange', mount);
  mount();
})();
