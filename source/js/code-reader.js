(() => {
  'use strict';
  let closeView, target, menu;
  function control(parent, label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = action;
    parent.append(button);
    return button;
  }

  // Split highlighted markup without losing nested tokens or blank lines.
  function lines(code) {
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const range = document.createRange();
    range.setStart(code, 0);
    const parts = [];
    for (let node; (node = walker.nextNode());) {
      if (node.nodeName === 'BR') {
        range.setEndBefore(node);
        parts.push(range.cloneContents());
        range.setStartAfter(node);
      } else if (node.nodeType === 3) {
        for (const match of node.data.matchAll(/\n/g)) {
          range.setEnd(node, match.index);
          parts.push(range.cloneContents());
          range.setStart(node, match.index + 1);
        }
      }
    }
    range.setEnd(code, code.childNodes.length);
    parts.push(range.cloneContents());
    return parts;
  }

  function locate(scroll = true) {
    target?.classList.remove('cr-current');
    target = document.getElementById(location.hash.slice(1));
    if (!target?.matches('.cr-row')) { target = null; return; }
    const frame = target.closest('.code-frame');
    if (frame.classList.contains('cr-folded')) frame.querySelector('.cr-fold').click();
    target.classList.add('cr-current');
    if (scroll) {
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
      anchorScroll = window.scrollY;
    } else anchorScroll = undefined;
  }

  function enhance(frame, index) {
    const code = frame.querySelector(':scope > pre > code, td.code pre > code');
    if (!code || frame.dataset.reader) return;
    frame.dataset.reader = 'true';
    const parts = lines(code);
    const count = parts.length - Number(parts.length > 1 && !parts.at(-1).textContent);
    const bar = frame.querySelector('.code-tools');
    const status = bar.querySelector('[role=status]');
    const copy = bar.querySelector('.copy-button');
    const fragment = document.createDocumentFragment();
    parts.forEach((part, i) => {
      if (i) fragment.append('\n');
      if (i >= count) return;
      const row = document.createElement('span');
      row.id = 'code-' + (index + 1) + '-L' + (i + 1);
      row.className = 'cr-row';
      const link = document.createElement('a');
      link.href = '#' + row.id;
      link.dataset.readingIgnore = '';
      link.className = 'cr-number';
      link.textContent = i + 1;
      link.title = window.SumiI18n.ui_line.replace('{n}', (i + 1));
      link.setAttribute('aria-label', link.title);
      link.tabIndex = i ? -1 : 0;
      link.onkeydown = e => {
        const next = e.key === 'ArrowDown' ? row.nextElementSibling :
          e.key === 'ArrowUp' ? row.previousElementSibling : null;
        if (!next) return;
        e.preventDefault();
        if (frame.classList.contains('cr-folded') && !next.getClientRects().length) frame.querySelector('.cr-fold').click();
        next.querySelector('.cr-number').focus();
      };
      link.onclick = async e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (location.hash !== link.hash) history.replaceState(history.state, '', link.hash);
        locate(false);
        try {
          await navigator.clipboard.writeText(link.href);
          status.textContent = window.SumiI18n.ui_line_copied.replace('{n}', (i + 1));
          status.classList.remove('sr-only');
          clearTimeout(frame.readerTimer);
          frame.readerTimer = setTimeout(() => status.classList.add('sr-only'), 2000);
        } catch { window.prompt(window.SumiI18n.ui_copy_line, link.href); }
      };
      row.append(link, part);
      fragment.append(row);
    });
    code.replaceChildren(fragment);
    if (count >= 40) {
      frame.classList.add('cr-long', 'cr-folded');
      const fold = control(bar, window.SumiI18n.ui_lines.replace('{n}', count), () => {
        const folded = frame.classList.toggle('cr-folded');
        fold.textContent = folded ? window.SumiI18n.ui_lines.replace('{n}', count) : window.SumiI18n.ui_fold;
        fold.setAttribute('aria-expanded', String(!folded));
        if (folded && frame.getBoundingClientRect().top < 0) frame.scrollIntoView();
      });
      fold.className = 'cr-fold';
      fold.setAttribute('aria-expanded', 'false');
      bar.prepend(fold);
    }
    const options = document.createElement('div');
    options.className = 'cr-options';
    options.hidden = true;
    const more = control(bar, window.SumiI18n.ui_more, () => {
      if (menu && menu !== more) menu.click();
      options.hidden = !options.hidden;
      more.setAttribute('aria-expanded', String(!options.hidden));
      menu = options.hidden ? null : more;
    });
    more.setAttribute('aria-expanded', 'false');
    bar.append(options);
    const wrap = control(options, window.SumiI18n.ui_wrap, () => {
      const on = frame.classList.toggle('cr-wrap');
      wrap.setAttribute('aria-pressed', String(on));
      wrap.textContent = on ? window.SumiI18n.ui_nowrap : window.SumiI18n.ui_wrap;
      more.click(); more.focus();
    });
    wrap.setAttribute('aria-pressed', 'false');
    const full = control(options, window.SumiI18n.ui_fullscreen, () => {
      more.click();
      const dialog = document.createElement('dialog');
      dialog.className = 'cr-dialog';
      dialog.setAttribute('aria-label', window.SumiI18n.ui_fullscreen_code);
      const y = window.scrollY;
      const pre = code.closest('figure.highlight') || code.parentElement;
      const x = pre.scrollLeft;
      frame.before(dialog);
      dialog.append(frame);
      const leave = control(bar, window.SumiI18n.ui_exit, () => closeView());
      full.hidden = true;
      closeView = () => {
        dialog.close();
        dialog.replaceWith(frame);
        leave.remove();
        full.hidden = false;
        pre.scrollLeft = x;
        pre.scrollTop = 0;
        more.focus({ preventScroll: true });
        window.scrollTo({ top: y, behavior: 'instant' });
        closeView = null;
      };
      dialog.oncancel = e => { e.preventDefault(); closeView(); };
      dialog.showModal();
      leave.focus();
    });
    copy.before(status);
  }

  // Pandoc fenced div: ::: {.code-compare} enclosing two fenced blocks.
  function mount() {
    document.querySelectorAll('.post-view .content .code-frame').forEach(enhance);
    document.querySelectorAll('.post-view .content .code-compare').forEach(pair => {
      const frames = pair.querySelectorAll('.code-frame');
      if (frames.length !== 2 || pair.dataset.ready) return;
      pair.dataset.ready = 'true';
      const toggle = control(pair, window.SumiI18n.ui_compare, () => {
        const on = pair.classList.toggle('cr-paired');
        toggle.textContent = on ? window.SumiI18n.ui_end_compare : window.SumiI18n.ui_compare;
      });
      toggle.dataset.readingIgnore = '';
      pair.prepend(toggle);
    });
    locate();
  }
  document.addEventListener('click', e => {
    if (menu && !menu.parentElement.contains(e.target)) menu.click();
  });
  document.addEventListener('keydown', e => {
    if (menu && e.key === 'Escape') {
      e.preventDefault();
      menu.focus(); menu.click();
    }
  });
  window.addEventListener('agrumestly:pagebeforechange', () => {
    closeView?.();
    menu = target = null;
  });
  let pending, anchorScroll;
  function schedule() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(mount);
  }
  for (const event of ['agrumestly:code', 'agrumestly:pagechange', 'hashchange'])
    window.addEventListener(event, schedule);
  window.addEventListener('agrumestly:mathready', () => {
    if (target && anchorScroll === window.scrollY) locate();
  });
  window.addEventListener('beforeprint', () => closeView?.());
  mount();
})();
