(function () {
  'use strict';
  if (!window.fetch || !window.DOMParser || !window.history.pushState) return;
  const t = window.SumiI18n;
  const progress = document.getElementById('navigation-progress');
  const notice = document.getElementById('navigation-notice');
  let sequence = 0;
  let request;
  let finishTimer;
  let currentURL = location.href;
  history.scrollRestoration = 'manual';

  // Keep detached, unanimated page fragments for synchronous history restoration.
  const feedPages = new Map();
  let stopFeed;
  function mountPagination(savedPage) {
    stopFeed?.();
    const feed = document.querySelector('.home-feed[data-infinite]');
    const next = feed?.querySelector('a[rel="next"]');
    if (!next || !window.IntersectionObserver) return;
    const list = feed.querySelector('.entry-list');
    const status = feed.querySelector('[role="status"]');
    const titles = new Set([...list.querySelectorAll('h3 a')].map(link => link.href));
    const label = next.textContent;
    let pending;
    let stopped = false;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) load();
    }, { rootMargin: '0px 0px 360px' });

    function append(page, restoring) {
      const rows = [];
      for (const entry of page.rows) {
        const href = entry.querySelector('h3 a').href;
        if (titles.has(href)) continue;
        titles.add(href);
        const row = entry.cloneNode(true);
        if (!restoring && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
          row.dataset.arrival = 'waiting';
        }
        rows.push(row);
      }
      list.append(...rows);
      feed.dataset.page = page.number;
      if (page.next) next.href = page.next;
      else {
        next.hidden = true;
        delete feed.dataset.pendingPages;
      }
      if (!restoring) feed.dispatchEvent(new Event('sumi:append'));
    }

    async function load() {
      if (pending || stopped || next.hidden) return;
      observer.disconnect();
      const url = next.href;
      pending = new AbortController();
      const timer = setTimeout(() => pending.abort(), 15000);
      status.textContent = t.feedLoading;
      next.textContent = label;
      next.setAttribute('aria-disabled', 'true');
      try {
        const response = await fetch(url, { signal: pending.signal, mode: 'same-origin' });
        if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error();
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (stopped) return;
        const incoming = doc.querySelector('.home-feed');
        const number = Number(incoming?.dataset.page);
        if (number !== Number(feed.dataset.page) + 1) throw new Error();
        const rows = [...incoming.querySelectorAll('.entry-list > .entry')];
        if (!rows.length || rows.some(row => !row.querySelector('h3 a[href]'))) throw new Error();
        const following = incoming.querySelector('a[rel="next"]');
        const page = { number, rows: rows.map(row => document.importNode(row, true)), next: following?.href };
        feedPages.set(url, page);
        append(page, false);
        status.textContent = '';
        if (!next.hidden) observer.observe(next);
      } catch (_) {
        if (stopped) return;
        status.textContent = t.feedFailed;
        next.textContent = t.feedRetry;
      } finally {
        clearTimeout(timer);
        pending = null;
        next.removeAttribute('aria-disabled');
      }
    }
    next.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      load();
    });
    feed.dataset.pendingPages = '';
    while (!next.hidden && Number(feed.dataset.page) < savedPage) {
      const cached = feedPages.get(next.href);
      if (cached?.number !== Number(feed.dataset.page) + 1) break;
      append(cached, true);
    }
    if (!next.hidden) observer.observe(next);
    stopFeed = () => {
      stopped = true;
      observer.disconnect();
      pending?.abort();
      stopFeed = null;
    };
  }
  mountPagination();
  function cancel() {
    sequence++;
    if (request) request.abort();
    request = null;
    clearTimeout(finishTimer);
    progress.hidden = true;
    document.documentElement.removeAttribute('data-navigating');
    document.getElementById('main-content').removeAttribute('aria-busy');
  }

  function remember() {
    history.replaceState({ ...history.state, sumiPage: document.querySelector('.home-feed[data-infinite]')?.dataset.page, agrumeScroll: [window.scrollX, window.scrollY] }, '', location.href);
  }
  function restore(url, position) {
    if (position) { window.scrollTo(...position); return; }
    let target;
    try { target = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch (_) {}
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }
  // Match by week and weekday so the old highlights dissolve in place.
  function blendGrid(grid, colors, easing) {
    const empty = getComputedStyle(grid).getPropertyValue('--empty').trim();
    for (const label of grid.querySelectorAll('span:nth-child(n+4)')) {
      label.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 360, easing });
    }
    for (const cell of grid.querySelectorAll('a, i')) {
      const from = colors.get(cell.style.gridArea);
      if (!from && !cell.hasAttribute('data-level')) continue;
      cell.animate([{ backgroundColor: from || empty }, {}], {
        duration: 420, delay: Number(cell.style.gridColumnStart) * 4, easing, fill: 'backwards'
      });
    }
  }
  // Only the date or return link changes beside the fixed colour scale.
  const archiveFade = '.archive-results, .archive-key > :is(span, a)';
  function updateArchive(main, position, motion) {
    const parts = ['.archive-chart', '.archive-results'].map(selector =>
      [document.querySelector(selector), main.querySelector(selector)]);
    const selected = main.querySelector('.archive-years [aria-current]');
    const years = document.querySelector('.archive-years');
    if (!selected || !years || parts.some(([current, next]) => !current || !next)) return false;
    const active = [...years.querySelectorAll('a')].find(link =>
      link.getAttribute('href') === selected.getAttribute('href'));
    if (!active) return false;

    const scroll = document.querySelector('.archive-scroll');
    const left = scroll.scrollLeft;
    const colors = new Map();
    if (motion && scroll.getAttribute('aria-label') !== main.querySelector('.archive-scroll').getAttribute('aria-label')) {
      const highlights = new Set(scroll.querySelectorAll('.archive-grid a'));
      for (const animation of scroll.getAnimations({ subtree: true })) {
        const cell = animation.effect?.target;
        if (cell?.matches('.archive-grid i')) highlights.add(cell);
      }
      for (const cell of highlights) {
        colors.set(cell.style.gridArea, getComputedStyle(cell).backgroundColor);
      }
    }
    // A short list must still leave enough room for the current scroll offset.
    const results = document.querySelector('.archive-results');
    const top = results.getBoundingClientRect().top + window.scrollY;
    const footer = document.querySelector('.site-footer');
    const footerHeight = footer.offsetHeight + parseFloat(getComputedStyle(footer).marginTop);
    const offset = Math.min(position?.[1] ?? window.scrollY, top);
    results.style.minHeight = `max(0px, 100dvh - ${top + footerHeight - offset}px)`;
    years.querySelector('[aria-current]')?.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'true');
    if (!document.querySelector('[data-archive-count]') || !main.querySelector('[data-archive-count]')) {
      parts.push([document.querySelector('.explore-count'), main.querySelector('.explore-count')]);
    }
    for (const [current, next] of parts) current.replaceChildren(...next.childNodes);
    document.querySelector('.archive-scroll').scrollLeft = left;
    if (motion) {
      const easing = getComputedStyle(years).getPropertyValue('--ease').trim();
      if (colors.size) blendGrid(document.querySelector('.archive-grid'), colors, easing);
      for (const el of document.querySelectorAll('.archive-key > :is(span, a)')) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing });
      }
    }
    return true;
  }
  async function go(href, options = {}) {
    stopReturn();
    const destination = new URL(href, location.href);
    if (destination.origin !== location.origin) return;
    if (!options.pop) remember();
    const ticket = ++sequence;
    if (request) request.abort();
    request = new AbortController();
    const activeRequest = request;
    clearTimeout(finishTimer);
    notice.hidden = true;
    const archiveRoot = document.querySelector('.archive-years a')?.pathname;
    const local = archiveRoot && destination.pathname.startsWith(archiveRoot) && !options.replace;
    document.documentElement.toggleAttribute('data-navigating', !local);
    progress.hidden = Boolean(local);
    if (!local) progress.className = 'navigation-progress is-loading';
    document.getElementById('main-content').setAttribute('aria-busy', 'true');
    const timeout = setTimeout(() => activeRequest.abort(), 15000);
    try {
      const response = await fetch(href, { signal: activeRequest.signal, credentials: 'same-origin', headers: { 'Accept': 'text/html' } });
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Page unavailable');
      const nextURL = new URL(response.url);
      if (nextURL.origin !== location.origin) throw new Error('Unexpected destination');
      nextURL.hash = new URL(href, location.href).hash;
      const html = await response.text();
      if (ticket !== sequence) return;
      const next = new DOMParser().parseFromString(html, 'text/html');
      const main = next.getElementById('main-content');
      if (!main || !next.title) throw new Error('Invalid page');
      let motion = local && !options.pop && !options.position && !nextURL.hash && Element.prototype.getAnimations && Element.prototype.animate && !document.hidden &&
        window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
      if (motion) {
        const outgoing = [...document.querySelectorAll(archiveFade)];
        const fades = outgoing.map(el => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }],
          { duration: 135, easing: 'ease-in' }));
        activeRequest.signal.addEventListener('abort', () => fades.forEach(fade => fade.cancel()), { once: true });
        await Promise.allSettled(fades.map(fade => fade.finished));
        if (ticket !== sequence) return;
      }
      motion = motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const updated = local && updateArchive(main, options.position, motion);
      if (!updated) {
        window.dispatchEvent(new Event('agrumestly:pagebeforechange'));
        if (!options.pop && !options.position && !nextURL.hash) main.classList.add('is-entering');
        setTimeout(() => main.classList.remove('is-entering'), 400);
        document.getElementById('main-content').replaceWith(main);
      }
      document.getElementById('main-content').removeAttribute('aria-busy');
      document.title = next.title;
      const description = document.querySelector('meta[name="description"]');
      if (description) description.content = next.querySelector('meta[name="description"]')?.content || '';
      if (options.pop || options.replace) history.replaceState(options.pop ? history.state : {}, '', nextURL.href);
      else history.pushState({}, '', nextURL.href);
      currentURL = nextURL.href;
      if (updated) {
        window.dispatchEvent(new CustomEvent('agrumestly:archivechange', {
          detail: { heading: main.querySelector('.explore-count'), motion }
        }));
        if (options.position || nextURL.hash) restore(nextURL, options.position);
        return;
      }
      const currentLinks = next.querySelectorAll('.site-nav a');
      document.querySelectorAll('.site-nav a').forEach((link, index) => {
        if (currentLinks[index]?.hasAttribute('aria-current')) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      mountPagination(options.pop ? history.state?.sumiPage : undefined);
      window.dispatchEvent(new CustomEvent('agrumestly:pagechange', { detail: { url: nextURL.href } }));
      main.focus({ preventScroll: true });
      restore(nextURL, options.position);
      progress.className = 'navigation-progress is-done';
      finishTimer = setTimeout(() => {
        progress.hidden = true;
        document.documentElement.removeAttribute('data-navigating');
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160);
    } catch (_) {
      if (ticket !== sequence) return;
      if (archiveRoot) window.dispatchEvent(new Event('agrumestly:archiveerror'));
      document.getElementById('main-content').removeAttribute('aria-busy');
      progress.hidden = true;
      document.documentElement.removeAttribute('data-navigating');
      if (options.pop) {
        // A failed history fetch must not leave the URL describing another page.
        location.assign(href);
        return;
      }
      notice.replaceChildren(document.createTextNode(t.pageFailed));
      const retry = document.createElement('a');
      retry.href = href;
      retry.textContent = t.pageReload;
      retry.setAttribute('data-no-pjax', '');
      notice.append(retry);
      notice.hidden = false;
    } finally {
      clearTimeout(timeout);
      if (request === activeRequest) request = null;
    }
  }
  let stopReturn = () => {};
  function returnToContent(link, url) {
    stopReturn();
    const main = document.getElementById('main-content');
    const start = window.scrollY;
    const distance = Math.max(0, Math.min(start, -main.getBoundingClientRect().top));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const duration = Math.min(1150, 340 + 310 * Math.log1p(distance / innerHeight));
    const started = performance.now();
    let frame, arrow;
    const interrupts = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate', 'hashchange', 'resize'];
    function stop() {
      cancelAnimationFrame(frame);
      arrow?.cancel();
      interrupts.forEach(type => window.removeEventListener(type, stop, true));
      stopReturn = () => {};
    }
    function revealHeader(now) {
      if (!main.isConnected) return stop();
      const t = reduced.matches || headerHeight < 1 ? 1 : Math.max(0, (now - revealAt) / 680);
      if (t >= 1) {
        stop();
        window.scrollTo({ top: 0, behavior: 'instant' });
        main.focus({ preventScroll: true });
        if (url.href !== location.href) history.pushState({}, '', url.href);
        currentURL = url.href;
        remember();
        return;
      }
      // Ease gently away from the pause and settle without overshooting.
      const progress = t * t * t * (10 - 15 * t + 6 * t * t);
      window.scrollTo({ top: headerHeight * (1 - progress), behavior: 'instant' });
      frame = requestAnimationFrame(revealHeader);
    }
    let headerHeight, revealAt;
    function tick(now) {
      if (!main.isConnected) return stop();
      const t = reduced.matches || distance < 2 ? 1 : Math.max(0, (now - started) / duration);
      if (t >= 1) {
        if (!reduced.matches && distance >= 2) main.scrollIntoView({ behavior: 'instant' });
        headerHeight = window.scrollY;
        revealAt = now + (distance >= 2 ? 170 : 0);
        revealHeader(now);
        return;
      }
      // Peak speed at one third, then a longer glide to zero velocity.
      const progress = 1 - (1 - t) ** 3 * (1 + 3 * t);
      window.scrollTo({ top: start - distance * progress, behavior: 'instant' });
      frame = requestAnimationFrame(tick);
    }
    remember();
    stopReturn = stop;
    interrupts.forEach(type => window.addEventListener(type, stop, { capture: true, passive: true }));
    if (!reduced.matches && distance >= 2) {
      arrow = link.querySelector('[aria-hidden]')?.animate?.([
        { transform: 'translateY(0)' }, { transform: 'translateY(-5px)', opacity: .45 }
      ], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
    tick(started);
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.hasAttribute('data-no-pjax') || (link.target && link.target !== '_self') || link.rel.split(/\s+/).includes('external')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || !/(?:\/|\.html)$/.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) {
      if (request) cancel();
      if (url.hash === '#main-content' && link.matches('.footer-return')) {
        event.preventDefault();
        returnToContent(link, url);
        return;
      }
      if (url.hash) return;
      event.preventDefault();
      if (url.href !== currentURL) history.pushState({}, '', url.href);
      currentURL = url.href;
      if (!link.closest('.archive-years')) window.scrollTo(0, 0);
      return;
    }
    event.preventDefault();
    go(url.href);
  });
  window.addEventListener('popstate', event => {
    const target = new URL(location.href);
    const previous = new URL(currentURL);
    if (target.pathname === previous.pathname && target.search === previous.search) {
      cancel();
      currentURL = target.href;
      restore(target, event.state?.agrumeScroll);
      return;
    }
    go(target.href, { pop: true, position: event.state?.agrumeScroll });
  });
  window.addEventListener('hashchange', () => {
    const rendered = new URL(currentURL);
    if (rendered.pathname === location.pathname && rendered.search === location.search) currentURL = location.href;
  });
  window.AgrumeNavigation = { go, refresh: () => go(location.href, { replace: true }) };
  remember();
})();
