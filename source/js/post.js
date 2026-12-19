(function () {
  'use strict';
  let cleanup = function () {};
  function mount() {
    cleanup();
    cleanup = function () {};
    const article = document.querySelector('.post-view .post-article');
    if (!article || article.dataset.readingInitialized) return;
    article.dataset.readingInitialized = 'true';
    const content = article.querySelector('[data-post-content]');
    const progress = article.querySelector('[data-reading-progress]');
    const status = article.querySelector('[data-reading-status]');
    const codeBlocks = new WeakSet();
    const images = new WeakSet();
    const scrollRegions = new Map();
    let headings = [];
    let tocLinks = [];
    let scheduled = false;
    let unlocked = false;
    let lastCurrent = null;
    const listeners = [];
    let observer;
    function listen(type, handler, options) {
      window.addEventListener(type, handler, options);
      listeners.push([type, handler, options]);
    }
    cleanup = function () {
      listeners.forEach(args => window.removeEventListener(...args));
      if (observer) observer.disconnect();
    };
    function isLocked() { return article.dataset.encrypted === 'true' && !!content.querySelector('#hbeData'); }
    function schedule() {
      if (!article.isConnected) return;
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; if (article.isConnected) measure(); });
    }
    function measure() {
      if (isLocked()) { progress.hidden = true; return; }
      enhanceInlineMath();
      const bounds = content.getBoundingClientRect();
      const travel = bounds.height - window.innerHeight;
      progress.hidden = travel <= 0 || bounds.top >= window.innerHeight || bounds.bottom <= 0;
      progress.style.setProperty('--progress', String(travel > 0 ? Math.max(0, Math.min(1, -bounds.top / travel)) : 0));
      let current = null;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= Math.max(24, window.innerHeight * .18)) current = heading.id;
        else break;
      }
      if (current !== lastCurrent) {
        tocLinks.forEach(link => {
          if (link.dataset.tocTarget === current) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
        lastCurrent = current;
      }
      scrollRegions.forEach((note, region) => {
        if (!region.isConnected) { scrollRegions.delete(region); return; }
        const wide = region.scrollWidth > region.clientWidth + 1;
        note.hidden = !wide;
        // Code remains keyboard-selectable even when all lines fit.
        region.tabIndex = wide || region.matches('pre,figure.highlight') ? 0 : -1;
      });
    }
    function region(node, name, hint) {
      if (scrollRegions.has(node)) return;
      node.setAttribute('role', 'region');
      node.setAttribute('aria-label', name);
      const note = document.createElement('span');
      note.className = 'scroll-note';
      note.textContent = hint || window.SumiI18n.ui_scroll;
      note.hidden = true;
      node.after(note);
      scrollRegions.set(node, note);
    }
    function normalizeHeadings() {
      const candidates = Array.from(content.querySelectorAll('h1,h2,h3,h4,h5,h6'));
      const shift = candidates.some(h => h.tagName === 'H1') ? 1 : 0;
      const used = new Set(Array.from(document.querySelectorAll('[id]'), el => el.id));
      const seen = new Set();
      headings = candidates.map((original, index) => {
        let h = original;
        if (!h.hasAttribute('data-reading-heading')) {
          const level = Number(h.tagName.slice(1)) + shift;
          if (shift) {
            h = document.createElement('h' + Math.min(level, 6));
            Array.from(original.attributes).forEach(attr => h.setAttribute(attr.name, attr.value));
            h.append(...original.childNodes);
            original.replaceWith(h);
          }
          h.dataset.readingHeading = '';
          h.dataset.headingLevel = String(level);
          if (level > 6) { h.setAttribute('role', 'heading'); h.setAttribute('aria-level', '7'); }
        }
        if (!h.id || seen.has(h.id)) {
          let n = index + 1;
          let id;
          do { id = 'reading-section-' + n++; } while (used.has(id));
          h.id = id; used.add(id);
        }
        seen.add(h.id);
        return h;
      });
    }
    function buildTOC() {
      const firstLevel = headings.length ? Math.min(...headings.map(h => Number(h.dataset.headingLevel))) : 2;
      article.querySelectorAll('[data-toc-links]').forEach(host => {
        host.replaceChildren();
        const deep = headings.some(h => Number(h.dataset.headingLevel) - firstLevel >= 3);
        function list(full) {
          const ol = document.createElement('ol'); ol.className = 'post-toc-list';
          headings.forEach(h => {
            const depth = Math.max(0, Number(h.dataset.headingLevel) - firstLevel);
            if (!full && depth >= 3) return;
            const li = document.createElement('li'); li.style.setProperty('--toc-depth', Math.min(5, depth));
            const a = document.createElement('a');
            a.href = '#' + encodeURIComponent(h.id); a.dataset.tocTarget = h.id;
            const label = document.createElement('span');
            label.className = 'link-text';
            label.textContent = h.textContent.trim() || window.SumiI18n.ui_untitled;
            a.append(label);
            li.append(a); ol.append(li);
          });
          return ol;
        }
        if (headings.length) host.append(list(false));
        if (deep) {
          const details = document.createElement('details'); details.className = 'post-toc-full';
          const summary = document.createElement('summary'); summary.textContent = window.SumiI18n.ui_expand;
          details.append(summary, list(true)); host.append(details);
        }
      });
      article.querySelector('[data-toc-mobile]').hidden = !headings.length;
      article.querySelector('[data-toc-desktop]').hidden = !headings.length;
      lastCurrent = null;
    }
    // Keep the native details fallback until the interactive TOC is ready.
    function enhanceTOC() {
      article.querySelectorAll('[data-toc-links] > .post-toc-full').forEach(details => {
        const list = details.querySelector('ol');
        const extra = Array.from(list.children).filter(row => Number(row.style.getPropertyValue('--toc-depth')) >= 3);
        extra.forEach(row => {
          const clip = document.createElement('div');
          clip.append(row.firstElementChild);
          row.append(clip);
          row.classList.add('toc-extra');
        });
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'toc-toggle';
        function setExpanded(open) {
          list.classList.toggle('toc-expanded', open);
          extra.forEach(row => { row.inert = !open; });
          toggle.setAttribute('aria-expanded', String(open));
          toggle.textContent = open ? window.SumiI18n.ui_collapse : window.SumiI18n.ui_expand;
        }
        setExpanded(details.open);
        toggle.addEventListener('click', () => setExpanded(!list.classList.contains('toc-expanded')));
        details.parentElement.replaceChildren(list, toggle);
      });
      tocLinks = Array.from(article.querySelectorAll('[data-toc-target]'));
    }
    function enhanceCode() {
      content.querySelectorAll('figure.highlight,pre').forEach(block => {
        if (block.matches('pre') && block.closest('figure.highlight')) return;
        if (codeBlocks.has(block)) return;
        codeBlocks.add(block);
        region(block, window.SumiI18n.ui_code, window.SumiI18n.ui_code_scroll);
        const frame = document.createElement('div'); frame.className = 'code-frame';
        const tools = document.createElement('div'); tools.className = 'code-tools';
        tools.setAttribute('data-reading-ignore', '');
        const feedback = document.createElement('span'); feedback.className = 'sr-only'; feedback.setAttribute('role', 'status');
        block.before(frame);
        frame.append(tools, block);
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'copy-button'; button.textContent = window.SumiI18n.ui_copy;
        button.title = window.SumiI18n.ui_copy_code; button.setAttribute('aria-label', window.SumiI18n.ui_copy_code);
        let reset;
        let fallback;
        button.addEventListener('click', async () => {
          const code = block.matches('figure') ? block.querySelector('td.code pre, .code pre') || block.querySelector('pre:not(.gutter pre)') : block.querySelector('code') || block;
          const clone = code ? code.cloneNode(true) : document.createElement('code');
          clone.querySelectorAll('[data-reading-ignore]').forEach(node => node.remove());
          clone.querySelectorAll('br').forEach(br => br.replaceWith(document.createTextNode('\n')));
          const text = clone.textContent;
          button.disabled = true;
          clearTimeout(reset);
          try {
            if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
            await navigator.clipboard.writeText(text);
            button.textContent = window.SumiI18n.ui_copied; feedback.textContent = window.SumiI18n.ui_code_copied;
            if (fallback) { fallback.remove(); fallback = null; }
          } catch (_) {
            button.textContent = window.SumiI18n.ui_retry;
            feedback.textContent = window.SumiI18n.ui_manual;
            if (!fallback) {
              fallback = document.createElement('textarea'); fallback.className = 'manual-copy';
              fallback.readOnly = true; fallback.wrap = 'off'; fallback.setAttribute('aria-label', window.SumiI18n.ui_manual_label);
              fallback.setAttribute('data-reading-ignore', '');
              frame.append(fallback);
            }
            fallback.value = text;
            fallback.focus(); fallback.select();
          } finally { button.disabled = false; }
          reset = setTimeout(() => { button.textContent = window.SumiI18n.ui_copy; }, 2500);
        });
        tools.append(button, feedback);
        window.dispatchEvent(new CustomEvent('agrumestly:code', { detail: frame }));
      });
    }
    function enhanceLayout() {
      content.querySelectorAll('.table-scroll').forEach(wrapper => region(wrapper, window.SumiI18n.ui_table));
      content.querySelectorAll('table').forEach(table => {
        if (table.closest('figure.highlight,.table-scroll')) return;
        const wrapper = document.createElement('div'); wrapper.className = 'table-scroll';
        table.before(wrapper); wrapper.append(table); region(wrapper, window.SumiI18n.ui_table);
      });
      content.querySelectorAll('.katex-display,.math.display:not(:has(.katex-display))').forEach(node => region(node, window.SumiI18n.ui_formula));
      enhanceInlineMath();
      content.querySelectorAll('img').forEach(img => {
        if (images.has(img)) return;
        images.add(img);
        function check() {
          if (img.complete && !img.naturalWidth && !img.nextElementSibling?.matches('.image-unavailable')) {
            const note = document.createElement('span'); note.className = 'image-unavailable';
            note.append(document.createTextNode(window.SumiI18n.ui_image_error));
            const href = img.getAttribute('src');
            if (href) {
              try {
                const url = new URL(href, location.href);
                if (/^https?:$/.test(url.protocol)) { const a = document.createElement('a'); a.href = url.href; a.textContent = window.SumiI18n.ui_image; note.append(a); }
              } catch (_) {}
            }
            img.after(note);
          }
          schedule();
        }
        img.addEventListener('load', schedule); img.addEventListener('error', check); check();
      });
    }
    function enhanceInlineMath() {
      content.querySelectorAll('.katex').forEach(node => {
        if (node.closest('.katex-display,.formula-inline-scroll')) return;
        const available = node.closest('p,li,td,blockquote') || content;
        if (node.getBoundingClientRect().width <= available.clientWidth) return;
        const wrapper = document.createElement('span'); wrapper.className = 'formula-inline-scroll';
        node.before(wrapper); wrapper.append(node); region(wrapper, window.SumiI18n.ui_formula);
      });
    }
    function init() {
      if (isLocked()) { progress.hidden = true; return; }
      normalizeHeadings();
      // Preserve the server-rendered public TOC and native details state.
      if (article.dataset.encrypted === 'true' && !unlocked) buildTOC();
      enhanceTOC();
      if (article.dataset.encrypted === 'true' && !unlocked) {
        unlocked = true;
        status.textContent = window.SumiI18n.ui_unlocked;
        content.focus({preventScroll: true});
      }
      const hide = content.querySelector('.hbe-button');
      if (hide) hide.textContent = window.SumiI18n.ui_hide;
      enhanceCode(); enhanceLayout(); schedule();
    }
    const form = content.querySelector('[data-unlock-form]');
    if (form) {
      form.hidden = false;
      const input = form.querySelector('input');
      const button = form.querySelector('button');
      const message = form.querySelector('[role=status]');
      let busy = false;
      function syncUnlockState(state) {
        busy = state.status === 'pending';
        button.disabled = busy;
        button.textContent = busy ? window.SumiI18n.ui_busy : window.SumiI18n.ui_unlock;
        if (busy) form.setAttribute('aria-busy', 'true');
        else form.removeAttribute('aria-busy');
        message.setAttribute('role', state.status === 'error' ? 'alert' : 'status');
        input.removeAttribute('aria-invalid');
        if (busy) message.textContent = window.SumiI18n.ui_wait;
        else if (state.status === 'error') {
          const errors = {
            password: window.SumiI18n.ui_wrong,
            integrity: window.SumiI18n.ui_integrity,
            cache: window.SumiI18n.ui_cache,
            unavailable: window.SumiI18n.ui_unavailable
          };
          message.textContent = errors[state.reason] || errors.unavailable;
          if (state.reason === 'password') input.setAttribute('aria-invalid', 'true');
        } else if (state.status === 'success') input.value = '';
      }
      function begin() {
        if (busy || !input.value) { if (!input.value) { message.textContent = window.SumiI18n.ui_enter_password; input.focus(); } return; }
        if (!window.AgrumeEncrypt) { syncUnlockState({status:'error', reason:'unavailable'}); return; }
        window.AgrumeEncrypt.unlock(input.value);
      }
      listen('agrumestly:decryptstate', event => syncUnlockState(event.detail));
      if (window.AgrumeEncrypt) syncUnlockState(window.AgrumeEncrypt.getState());
      // The runtime also guards concurrency; the form consumes actual completion
      // instead of releasing the pending state after a fixed timeout.
      content.addEventListener('keydown', event => {
        if (!isLocked()) {
          // HBE retains its Enter listener after replacing the password form.
          if (event.key === 'Enter' || event.isComposing) event.stopPropagation();
          return;
        }
        if (event.isComposing || event.keyCode === 229) { event.stopPropagation(); return; }
        if (event.key === 'Enter' || event.keyCode === 13) { event.preventDefault(); event.stopPropagation(); begin(); }
      }, true);
      form.addEventListener('submit', event => { event.preventDefault(); begin(); });
    }
    listen('hexo-blog-decrypt', init);
    listen('agrumestly:mathready', event => { if (event.detail?.root === content && !isLocked()) { enhanceLayout(); schedule(); } });
    listen('scroll', schedule, {passive:true});
    listen('resize', schedule);
    listen('load', schedule);
    if (window.ResizeObserver) { observer = new ResizeObserver(schedule); observer.observe(content); }
    if (document.fonts?.ready) document.fonts.ready.then(schedule);
    init();
  }
  window.addEventListener('agrumestly:pagebeforechange', () => cleanup());
  window.addEventListener('agrumestly:pagechange', mount);
  mount();
})();
