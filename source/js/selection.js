(() => {
  'use strict';
  if (window.agrumeSelection) return;
  window.agrumeSelection = true;
  const selector = '.post-article[data-encrypted="false"] [data-post-content]';
  const excluded = 'pre,code,kbd,samp,.highlight,script,style,button,input,select,textarea,summary,audio,video,iframe,[role="button"],[contenteditable],[data-reading-ignore],.math-unavailable';
  const name = 'agrume-lines';
  let dispose;
  function mount() {
    dispose?.();
    const body = document.querySelector(selector);
    if (!body) return;
    const controller = new AbortController();
    const listen = (target, event, fn) => target.addEventListener(event, fn, { signal: controller.signal });
    const bar = document.createElement('div');
    bar.className = 'selection-tools';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', window.SumiI18n.ui_tools);
    bar.setAttribute('aria-live', 'polite');
    bar.hidden = true;
    document.body.append(bar);
    const key = 'agrume:lines:1:' + location.pathname;
    const url = location.origin + location.pathname;
    let version, lines = [], timer, active, dragging = false;
    function hide() {
      clearTimeout(timer);
      bar.hidden = true;
      active = null;
    }
    dispose = () => {
      controller.abort();
      hide();
      bar.remove();
      CSS.highlights?.delete(name);
    };

    // Use DOM text offsets across inline elements and paragraph boundaries.
    function offset(node, pos) {
      const prefix = document.createRange();
      prefix.selectNodeContents(body);
      prefix.setEnd(node, pos);
      return prefix.toString().length;
    }
    function allowed(range) {
      return body.matches(selector) && body.contains(range.commonAncestorContainer) &&
        !Array.from(body.querySelectorAll(excluded)).some(el => range.intersectsNode(el));
    }
    function restore({ start, end, quote }) {
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) return;
      const walk = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let pos = 0, node;
      while ((node = walk.nextNode())) {
        const next = pos + node.length;
        if (pos <= start && start < next) range.setStart(node, start - pos);
        if (end <= next) {
          range.setEnd(node, end - pos);
          if (range.toString() === quote && allowed(range)) return range;
          return;
        }
        pos = next;
      }
    }
    function paint() {
      CSS.highlights.set(name, new Highlight(...lines.map(restore).filter(Boolean)));
    }
    async function refresh() {
      hide();
      if (!CSS.highlights || !window.Highlight || !crypto.subtle) return;
      version = null;
      CSS.highlights.delete(name);
      const source = body.textContent;
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
      if (controller.signal.aborted || source !== body.textContent) return;
      version = Array.from(new Uint8Array(digest)).join('.');
      lines = [];
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved?.version === version && Array.isArray(saved.lines)) lines = saved.lines.filter(item => item && restore(item));
      } catch {}
      paint();
    }
    function place() {
      if (!active) return;
      const v = window.visualViewport;
      const x = v?.offsetLeft || 0, y = v?.offsetTop || 0;
      const w = v?.width || innerWidth, h = v?.height || innerHeight;
      bar.style.maxWidth = Math.max(0, w - 16) + 'px';
      const r = active.getBoundingClientRect();
      const gap = matchMedia('(pointer: coarse)').matches ? 38 : 13;
      const above = r.top - gap - bar.offsetHeight;
      const below = r.bottom + gap;
      const top = above >= y + 6 ? above : below;
      if (r.bottom <= y || r.top >= y + h || top + bar.offsetHeight > y + h - 6) return hide();
      bar.style.top = top + 'px';
      bar.style.left = Math.max(x + 8, Math.min(x + w - bar.offsetWidth - 8,
        (r.left + r.right - bar.offsetWidth) / 2)) + 'px';
    }
    function notice(message) {
      bar.textContent = message;
      place();
      timer = setTimeout(hide, 1250);
    }
    async function copy(value) {
      const current = active;
      try {
        await navigator.clipboard.writeText(value);
        if (active === current) notice(window.SumiI18n.ui_copied);
      } catch {
        if (active === current) notice(window.SumiI18n.ui_copy_error);
      }
    }
    function button(label, action) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = label;
      if (label === window.SumiI18n.ui_more || label === window.SumiI18n.ui_back) el.className = 'selection-secondary';
      el.onclick = action;
      bar.append(el);
    }
    function show() {
      const sel = getSelection();
      if (dragging || !sel.rangeCount || sel.isCollapsed) return hide();
      const range = sel.getRangeAt(0).cloneRange();
      const text = sel.toString().trim();
      if (!text || !allowed(range)) return hide();
      active = range;
      const start = offset(range.startContainer, range.startOffset);
      const quote = range.toString();
      const end = start + quote.length;
      const hits = lines.filter(row => row.start < end && row.end > start);
      const math = Array.from(body.querySelectorAll('.katex')).filter(el => range.intersectsNode(el))
        .map(el => el.querySelector('annotation[encoding="application/x-tex"]')?.textContent).filter(Boolean);
      function menu(more) {
        const refocus = bar.contains(document.activeElement);
        bar.replaceChildren();
        if (more) {
          button(window.SumiI18n.ui_back, () => menu(false));
          button(window.SumiI18n.ui_site_search, () => location.assign(body.closest('[data-search-page]').dataset.searchPage + '?q=' + encodeURIComponent(text)));
          button(window.SumiI18n.ui_quote, () => {
            const title = document.getElementById('post-title').textContent.trim().replace(/[\\[\]]/g, '\\$&');
            copy('> ' + text.replace(/\n/g, '\n> ') + '\n>\n> — [' + title + '](<' + url + '>)');
          });
        } else {
          button(window.SumiI18n.ui_copy, () => copy(text));
          if (version) button(hits.length ? window.SumiI18n.ui_unmark : window.SumiI18n.ui_mark, () => {
            const next = hits.length ? lines.filter(row => !hits.includes(row)) : [...lines, { start, end, quote }];
            try {
              localStorage.setItem(key, JSON.stringify({ version, lines: next }));
            } catch { return notice(window.SumiI18n.ui_mark_error); }
            lines = next;
            paint();
            hide();
            sel.removeAllRanges();
          });
          if (math.length) button('LaTeX', () => copy(math.join('\n')));
          button(window.SumiI18n.ui_share, () => {
            const heading = Array.from(body.querySelectorAll('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]'))
              .filter(el => range.intersectsNode(el) || range.comparePoint(el, 0) < 0).pop();
            const parts = text.split(/\n+/).map(s => s.trim()).filter(Boolean);
            const encode = s => encodeURIComponent(s).replace(/-/g, '%2D');
            const fragment = encode(parts[0]) + (parts.length > 1 ? ',' + encode(parts.at(-1)) : '');
            copy(url + '#' + encodeURIComponent(heading?.id || body.id) + ':~:text=' + fragment);
          });
          button(window.SumiI18n.ui_more, () => menu(true));
        }
        if (refocus) bar.querySelector('.selection-secondary').focus({ preventScroll: true });
      }
      // Measure both rows out of view so switching menus and feedback stays still.
      bar.style.visibility = 'hidden';
      bar.style.width = '';
      bar.style.maxWidth = '';
      bar.hidden = false;
      menu(true);
      const moreWidth = bar.offsetWidth;
      menu(false);
      bar.style.width = Math.max(moreWidth, bar.offsetWidth) + 'px';
      place();
      bar.style.visibility = '';
    }
    function schedule() {
      if (bar.contains(document.activeElement)) return;
      hide();
      if (!dragging) timer = setTimeout(show, 140);
    }
    listen(bar, 'mousedown', e => e.preventDefault());
    listen(document, 'pointerdown', e => {
      if (!bar.contains(e.target)) { dragging = true; hide(); }
    });
    listen(window, 'pointerup', () => { if (dragging) { dragging = false; schedule(); } });
    listen(window, 'pointercancel', () => { dragging = false; });
    listen(document, 'selectionchange', schedule);
    listen(document, 'keydown', e => { if (e.key === 'Escape') hide(); });
    for (const target of [window, window.visualViewport].filter(Boolean)) {
      listen(target, 'scroll', place);
      listen(target, 'resize', place);
    }
    listen(window, 'agrumestly:mathready', e => { if (e.detail?.root === body) refresh(); });
    refresh();
  }
  window.addEventListener('agrumestly:pagebeforechange', () => dispose?.());
  window.addEventListener('agrumestly:pagechange', mount);
  mount();
})();
