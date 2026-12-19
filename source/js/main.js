(function () {
  'use strict';
  if (window.AgrumeTheme) return;
  const root = document.documentElement;
  const button = document.getElementById('theme-toggle');
  const choices = ['light', 'dark', 'eye'];
  const names = window.SumiI18n;
  const system = window.matchMedia?.('(prefers-color-scheme: dark)');
  const defaultMode = () => root.dataset.themeDefault === 'system'
    ? (system?.matches ? 'dark' : 'light') : root.dataset.themeDefault || 'light';
  let followSystem = root.dataset.themePreference === 'system';
  const icon = button?.querySelector('[data-theme-icon]');
  const disc = icon?.querySelector('[data-disc]');
  const horizon = icon?.querySelector('[data-horizon]');
  const rays = icon?.querySelector('[data-rays]');
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const phases = { light: [1, 0, 0], dark: [0, 1, 0], eye: [0, 0, 1] };
  let preference = root.dataset.theme || 'light';
  let phase = phases[preference], frame, active, requested = preference;

  // Bend the lit limb through the centre, keeping both tips joined.
  function draw([sun, moon, half]) {
    // Two joined cubic arcs. Flatten the lower limb as the sun meets the horizon.
    const r = 5 * sun + 8.6 * moon + 7 * half;
    const limb = r * (sun - .34 * moon);
    const k = r * .552285;
    const tip = r * (1 - .24 * moon);
    const left = 'M0 ' + (-r) + ' C' + [-k,-r,-r,-k,-r,0] + ' S' + [-k,r,0,r];
    disc.setAttribute('d', left + ' C' + [limb*.552,tip,limb,k,limb,0] + ' S' + [limb*.552,-tip,0,-r] + 'Z');
    disc.setAttribute('transform', 'translate(12 ' + (12 + half) + ') rotate(' + (90 * half - 38 * moon) + ')');
    horizon.setAttribute('d', half > .01 ?
      'M' + (12-9*half) + ' 16H' + (12+9*half) + 'M' + (12-5*half) + ' 20H' + (12+5*half) : '');
    let lines = '';
    for (let i = 0; i < 8 && sun > .05; i++) {
      const x = Math.cos(i*Math.PI/4), y = Math.sin(i*Math.PI/4);
      const start = r + 3 * sun;
      lines += 'M' + [12+x*start,12+y*start] + 'l' + [x*2.5*sun,y*2.5*sun];
    }
    rays.setAttribute('d', lines);
    rays.setAttribute('opacity', Math.min(1, sun*2));
  }
  function morph(value, animate) {
    if (!disc) return;
    window.cancelAnimationFrame?.(frame);
    const from = phase, to = phases[value], start = performance.now();
    function tick(now) {
      const t = animate ? Math.max(0, Math.min(1, (now-start)/420)) : 1;
      phase = to.map((v,i) => from[i] + (v-from[i])*t*t*(3-2*t));
      draw(phase);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  function apply(value, persist) {
    preference = value;
    const theme = value;
    root.dataset.theme = theme;
    root.dataset.themePreference = value;
    if (button) {
      const next = choices[(choices.indexOf(value) + 1) % choices.length];
      button.querySelector('[data-theme-label]').textContent = names[value];
      button.setAttribute('aria-label', names.mode.replace('{now}', names[value]).replace('{next}', names[next]));
      button.title = button.getAttribute('aria-label');
      button.hidden = false;
    }
    if (persist) { followSystem = false; try { localStorage.setItem('theme', value); } catch (_) {} }
    window.dispatchEvent(new CustomEvent('agrumestly:themechange', { detail: { preference: value, theme } }));
  }
  function clearScene() {
    active = null;
    delete root.dataset.eclipse;
    for (const key of ['x','y','edge','start','end']) root.style.removeProperty('--eclipse-' + key);
  }
  function settle(value = requested, persist = true, force = false) {
    requested = value;
    if (active) {
      const transition = active.transition;
      clearScene();
      transition?.skipTransition();
    }
    morph(value, false);
    if (force || !persist || preference !== value || value !== root.dataset.theme) apply(value, persist);
  }
  function switchTo(value) {
    if (!choices.includes(value)) return;
    requested = value;
    // Keep the captured pair intact. Coalesce extra clicks by their final intent.
    if (active) {
      morph(value, !reduce?.matches);
      active.motion?.updatePlaybackRate?.(2);
      return;
    }
    const theme = value;
    const animate = !!window.requestAnimationFrame && !reduce?.matches && !document.hidden;
    morph(value, animate);
    if (!animate || theme === root.dataset.theme || !icon || !document.getAnimations || !document.startViewTransition ||
        !window.CSS?.registerProperty || !CSS.supports('mask-image','radial-gradient(black, transparent)')) {
      apply(value, true);
      return;
    }
    const bounds = button.getBoundingClientRect();
    const box = icon.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const edge = Math.max(6, Math.min(12, innerWidth / 125));
    const start = Math.hypot(Math.max(0,-x,x-innerWidth), Math.max(0,-y,y-innerHeight)) - edge - 1;
    const end = Math.hypot(Math.max(x,innerWidth-x), Math.max(y,innerHeight-y)) + edge + 1;
    for (const [key,n] of Object.entries({x,y,edge,start,end})) root.style.setProperty('--eclipse-' + key, n + 'px');
    root.dataset.eclipse = theme === 'dark' ? 'night' : preference === 'dark' ? 'dawn' : 'paper';
    const scene = active = { bounds };
    function finish() {
      if (scene !== active) return;
      clearScene();
      if (preference !== requested) switchTo(requested);
    }
    const fail = () => { if (active === scene) settle(); };
    try {
      const vt = scene.transition = document.startViewTransition(() => {
        if (active === scene) apply(value, true);
      });
      vt.ready.then(() => {
        if (active !== scene) return;
        scene.motion = document.getAnimations().find(a => a.animationName === 'agrume-eclipse');
        if (requested !== value) scene.motion?.updatePlaybackRate?.(2);
      }).catch(fail);
      vt.updateCallbackDone.catch(fail);
      vt.finished.then(finish, fail);
    } catch (_) { fail(); }
  }
  // Preserve synchronous set/get and event ordering for existing callers.
  window.AgrumeTheme = {
    set(value) { if (choices.includes(value)) settle(value, true, true); },
    get: () => ({ preference, theme: root.dataset.theme })
  };
  function cycle() {
    switchTo(choices[(choices.indexOf(requested) + 1) % choices.length]);
  }
  if (button) button.addEventListener('click', cycle);
  // Chromium can retarget hits on the isolated button snapshot to <html>.
  // A press can straddle snapshot removal. Keep its original hit area until click.
  let pressedBounds;
  root.addEventListener('pointerdown', event => {
    pressedBounds = active?.bounds || (button?.contains(event.target) ? button.getBoundingClientRect() : null);
  }, true);
  root.addEventListener('pointercancel', () => { pressedBounds = null; });
  root.addEventListener('click', event => {
    const bounds = active?.bounds || pressedBounds;
    pressedBounds = null;
    if (!bounds || event.target !== root || !event.detail) return;
    const { left, right, top, bottom } = bounds;
    if (event.clientX >= left && event.clientX <= right &&
        event.clientY >= top && event.clientY <= bottom) cycle();
  });
  const interrupt = () => { if (active || reduce?.matches) settle(); };
  for (const event of ['resize','orientationchange','pagehide','agrumestly:pagebeforechange','agrumestly:archivechange']) {
    window.addEventListener(event, interrupt);
  }
  reduce?.addEventListener?.('change', interrupt);
  window.addEventListener('storage', event => {
    if (event.key !== 'theme' && event.key !== null) return;
    let saved = event.newValue;
    try { saved = localStorage.getItem('theme'); } catch (_) {}
    followSystem = !choices.includes(saved) && root.dataset.themeDefault === 'system';
    settle(choices.includes(saved) ? saved : defaultMode(), false, true);
  });
  system?.addEventListener?.('change', () => {
    if (followSystem) settle(defaultMode(), false);
  });
  settle(preference, false);

  if (!window.requestAnimationFrame || typeof IntersectionObserver !== 'function') return;
  const heart = document.querySelector('.footer-heart');
  const seen = new WeakSet();
  function stopRow(event) {
    if (event.animationName === 'row-enter') event.target.parentElement?.classList.remove('just-visible');
    if (event.animationName === 'footer-heartbeat') heart.classList.remove('just-visible');
  }
  document.addEventListener('animationend', stopRow);
  document.addEventListener('animationcancel', stopRow);
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      seen.add(target);
      if (!reduce?.matches && !target.matches(':focus-within')) target.classList.add('just-visible');
    }
  });
  // Home rows can return from either edge. Keep the one-shot observer for other lists.
  let unmountHome;
  function mountHome(event) {
    unmountHome?.();
    const feed = document.querySelector('.home-feed');
    if (!feed) return;
    const main = feed.closest('main');
    const enter = event ? main.classList.contains('is-entering') : feed.classList.contains('awaiting-entrance');
    main.classList.remove('is-entering');
    if (reduce?.matches) {
      feed.classList.remove('awaiting-entrance');
      return;
    }

    let rows = [...feed.querySelectorAll('.entry')];
    let frame, lastY, lastTime;
    function settleRow(row) {
      if (!row.dataset.arrival) return;
      delete row.dataset.arrival;
      row.style.removeProperty('--stagger');
    }
    function update(initial = false, immediate = false) {
      frame = 0;
      const now = performance.now();
      const delta = scrollY - lastY;
      const speed = Math.abs(delta) / Math.max(8, now - lastTime);
      const height = innerHeight;
      const fast = !initial && (speed > 1.6 || Math.abs(delta) > height * .22);
      lastY = scrollY;
      lastTime = now;
      let order = 0;
      const rects = rows.map(row => row.getBoundingClientRect());
      rows.forEach((row, i) => {
        const { top, bottom, height: size } = rects[i];
        const visible = Math.min(height, bottom) - Math.max(0, top);
        const state = row.dataset.arrival;
        const threshold = Math.min(size, height) * .22;
        if (row.matches(':focus-within') || (visible > 0 && immediate)) {
          settleRow(row);
        } else if (visible < -48 || (initial && visible <= 0)) {
          if (state !== 'waiting') {
            settleRow(row);
            row.dataset.arrival = 'waiting';
          }
        } else if (fast && visible >= threshold) {
          settleRow(row);
        } else if (initial || state === 'waiting') {
          if (visible < threshold) {
            if (initial) row.dataset.arrival = 'waiting';
            return;
          }
          if (initial) row.style.setProperty('--stagger', Math.min(order++ * 80, 240) + 'ms');
          row.dataset.arrival = !initial && (delta < 0 || (!delta && top < 0)) ? 'above' : 'below';
        }
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(() => update());
    }
    function append() {
      rows = [...feed.querySelectorAll('.entry')];
      schedule();
    }
    feed.addEventListener('sumi:append', append);
    function restore() {
      cancelAnimationFrame(frame);
      update(true, true);
    }
    function focus(event) {
      const row = event.target.closest('.entry');
      if (row) settleRow(row);
    }
    function finish(event) {
      if (event.animationName !== 'home-lift') return;
      const row = event.target.closest('.entry');
      if (row && row.dataset.arrival !== 'waiting' &&
          !row.getAnimations({ subtree: true }).some(a => a.animationName === 'home-lift')) settleRow(row);
    }
    // PJAX restores the saved position synchronously after pagechange.
    frame = requestAnimationFrame(() => {
      feed.classList.remove('awaiting-entrance');
      update(true, !enter || !!location.hash || scrollY > 0);
    });
    const resize = window.ResizeObserver && new ResizeObserver(schedule);
    resize?.observe(feed);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('hashchange', restore);
    window.addEventListener('pagehide', restore);
    feed.addEventListener('focusin', focus);
    feed.addEventListener('animationend', finish);
    feed.addEventListener('animationcancel', finish);
    unmountHome = () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      feed.removeEventListener('sumi:append', append);
      feed.classList.remove('awaiting-entrance');
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('pagehide', restore);
      feed.removeEventListener('focusin', focus);
      feed.removeEventListener('animationend', finish);
      feed.removeEventListener('animationcancel', finish);
      rows.forEach(settleRow);
      unmountHome = null;
    };
  }
  mountHome();
  window.addEventListener('agrumestly:pagechange', mountHome);
  reduce?.addEventListener?.('change', () => mountHome());

  function mountFeed(event) {
    observer.disconnect();
    if (heart && !seen.has(heart)) observer.observe(heart);
    if (reduce?.matches) return;
    const enterVisible = event?.detail?.motion;
    // Restoration runs synchronously after pagechange. Never hide an existing row.
    requestAnimationFrame(() => {
      for (const row of document.querySelectorAll('.explore-post')) {
        if (seen.has(row)) continue;
        const rect = row.getBoundingClientRect();
        if (enterVisible || rect.top >= innerHeight || rect.bottom <= 0) {
          row.classList.toggle('from-above', rect.bottom <= 0);
          observer.observe(row);
        } else seen.add(row);
      }
    });
  }
  window.addEventListener('agrumestly:pagechange', mountFeed);
  window.addEventListener('agrumestly:archivechange', mountFeed);
  window.addEventListener('agrumestly:searchresults', mountFeed);
  mountFeed();
})();
