/* Keep archive and tag links usable without JavaScript. */
(() => {
  'use strict';
  const wide = matchMedia('(min-width: 840px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let wheel;
  function mountYears() {
    const nav = document.querySelector('.archive-years');
    if (!nav) { wheel = null; return; }
    if (wheel?.nav === nav) { wheel.sync(); return; }
    const links = [...nav.querySelectorAll('a')];
    let index, position, velocity = 0, frame = 0, previous, decay;
    let delta = 0, last = 0, stepped = 0;

    // Project equally spaced labels on a cylinder. One slot is 34px at the centre.
    function paint() {
      links.forEach((link, i) => {
        const distance = Math.min(3, Math.abs(i - position));
        const angle = Math.sign(i - position) * distance * .42;
        link.dataset.distance = Math.round(distance);
        link.style.setProperty('--offset', 83.4 * Math.sin(angle) + 'px');
        link.style.setProperty('--size', 1 - .15 * distance);
        link.style.setProperty('--tilt', -angle + 'rad');
        link.style.setProperty('--strength', Math.max(0, Math.min(1 - .14 * distance, .72 * (3 - distance))));
      });
    }

    // Exact damped spring step in slots and seconds. Retarget without losing velocity.
    function tick(now) {
      frame = 0;
      if (!nav.isConnected) return;
      const dt = Math.max(0, (now - previous) / 1000);
      previous = now;
      const frequency = 18;
      const x = position - index;
      const y = (velocity + decay * x) / frequency;
      const envelope = Math.exp(-decay * dt);
      const cos = envelope * Math.cos(frequency * dt);
      const sin = envelope * Math.sin(frequency * dt);
      position = index + x * cos + y * sin;
      velocity = frequency * (y * cos - x * sin) - decay * (position - index);
      if (Math.abs(position - index) < .001 && Math.abs(velocity) < .03) {
        position = index;
        velocity = 0;
      } else {
        frame = requestAnimationFrame(tick);
      }
      paint();
    }

    function render(next) {
      // Keep the rebound near 3px even when jumping several years.
      if (next !== index && position !== undefined) {
        decay = 14 + 18 / Math.PI * Math.log(Math.max(1, Math.abs(next - position)));
      }
      index = next;
      if (position === undefined || !wide.matches || reduced.matches) {
        cancelAnimationFrame(frame);
        frame = velocity = 0;
        position = index;
        paint();
      } else if (!frame && position !== index) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
      links.forEach((link, i) => { link.tabIndex = !wide.matches || i === index ? 0 : -1; });
      if (wide.matches && nav.contains(document.activeElement)) links[index].focus({ preventScroll: true });
    }
    function sync() {
      const current = nav.querySelector('[aria-current]');
      nav.classList.toggle('is-wheel', wide.matches);
      render(links.indexOf(current));
      if (!wide.matches && current) {
        nav.scrollLeft = current.offsetLeft - nav.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
      }
    }
    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link && wide.matches && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        render(links.indexOf(link));
      }
    });
    nav.addEventListener('keydown', event => {
      if (!wide.matches || event.altKey || event.metaKey || event.ctrlKey) return;
      const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: links.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      if (links[next] && next !== index) links[next].click();
    });
    nav.addEventListener('wheel', event => {
      if (!wide.matches || event.ctrlKey || event.shiftKey || !event.deltaY ||
          Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      const now = performance.now();
      const direction = Math.sign(event.deltaY);
      if (now - last > 160 || Math.sign(delta) !== direction) delta = 0;
      last = now;
      if (!links[index + direction]) {
        if (stepped && now - stepped < 180) event.preventDefault();
        return;
      }
      event.preventDefault();
      delta += event.deltaY * (event.deltaMode ? 40 : 1);
      if (Math.abs(delta) < 40 || (stepped && now - stepped < 105)) return;
      stepped = now;
      delta = 0;
      links[index + direction].click();
    }, { passive: false });
    wheel = { nav, sync };
    sync();
  }
  wide.addEventListener('change', mountYears);
  reduced.addEventListener('change', () => {
    mountYears();
    if (reduced.matches) {
      document.querySelector('.explore-view')?.getAnimations?.({ subtree: true }).forEach(a => a.cancel());
    }
  });
  window.addEventListener('agrumestly:archiveerror', mountYears);
  function updateValue(element, value, motion) {
    if (element.textContent === value) return;
    const from = element.getBoundingClientRect().width;
    element.getAnimations?.().forEach(animation => animation.cancel());
    element.textContent = value;
    if (!motion || reduced.matches) return;
    const to = element.getBoundingClientRect().width;
    if (Math.abs(from - to) > .5) {
      element.animate([{ width: from + 'px' }, { width: to + 'px' }], {
        duration: 200, easing: getComputedStyle(element).getPropertyValue('--ease').trim()
      });
    }
  }
  function mount(event) {
    mountYears();
    const latest = document.querySelector('[data-archive-latest]');
    if (latest) {
      const { heading, motion } = event?.detail || {};
      if (heading) {
        updateValue(document.querySelector('[data-archive-count]'), heading.querySelector('[data-archive-count]').textContent, motion);
        document.querySelector('[data-archive-unit]').textContent = heading.querySelector('[data-archive-unit]').textContent;
        latest.dateTime = heading.querySelector('time').dateTime;
      }
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: latest.dataset.timezone || undefined }).format(new Date());
      const days = (Date.parse(today) - Date.parse(latest.dateTime)) / 86400000;
      const age = latest.querySelector('[data-archive-age]');
      updateValue(age, days <= 0 ? window.SumiI18n.ui_today : days === 1 ? window.SumiI18n.ui_yesterday : String(days), motion);
      updateValue(latest.querySelector('[data-archive-suffix]'), days > 1 ? window.SumiI18n.ui_days : '', motion);
    }
    const browser = document.querySelector('.explore-view [data-tag-browser]');
    if (!browser || browser.dataset.initialized) return;
    const filter = browser.querySelector('[data-tag-filter]');
    if (!filter) return;
    const input = filter.querySelector('input');
    const groups = browser.querySelectorAll('.tag-group');
    const status = browser.querySelector('[data-tag-status]');
    const empty = browser.querySelector('[data-tag-empty]');
    const items = [...browser.querySelectorAll('[data-tag-name]')];
    const normalize = value => value.normalize('NFKC').toLowerCase().trim();
    let composing = false;
    function update() {
      const query = normalize(input.value);
      let count = 0;
      items.forEach(item => {
        item.hidden = !normalize(item.dataset.tagName).includes(query);
        if (!item.hidden) count++;
      });
      groups.forEach(group => {
        group.hidden = !group.querySelector('[data-tag-name]:not([hidden])');
      });
      const unit = items.length === 1 ? window.SumiI18n.ui_tag_one : window.SumiI18n.ui_tag_count;
      status.textContent = (query ? count + ' / ' : '') + items.length + ' ' + unit;
      empty.hidden = count !== 0;
    }
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; update(); });
    input.addEventListener('input', event => { if (!composing && !event.isComposing) update(); });
    browser.dataset.initialized = 'true';
    filter.hidden = false;
    update();
  }
  window.addEventListener('agrumestly:pagechange', mount);
  window.addEventListener('agrumestly:archivechange', mount);
  mount();
})();
