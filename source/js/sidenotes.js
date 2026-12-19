(() => {
  let dispose;
  function init() {
    const body = document.querySelector('#post-body');
    const end = body?.querySelector('.footnotes');
    if (!end || end.hidden) return;
    end.dataset.readingIgnore = '';
    // Keep complex, multi-paragraph footnotes in Pandoc’s original list.
    const entries = [...body.querySelectorAll('a.footnote-ref')].map(ref => {
      const item = document.getElementById(ref.hash.slice(1));
      return { ref, item };
    });
    if (!entries.length || entries.length !== end.querySelectorAll('ol > li').length ||
        entries.some(({item}) => !item || !end.contains(item) || !item.matches('li:has(> p:only-child)'))) return;

    body.classList.add('has-notes');
    const notes = entries.map(({ref, item}) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = ref.id;
      button.className = 'note-toggle';
      button.textContent = ref.textContent;
      button.dataset.readingIgnore = '';
      button.setAttribute('aria-label', window.SumiI18n.ui_note + ' ' + ref.textContent);
      button.setAttribute('aria-controls', item.id);
      const note = document.createElement('span');
      note.className = 'book-note';
      note.dataset.readingIgnore = '';
      note.dataset.number = ref.textContent;
      note.setAttribute('role', 'note');
      note.id = item.id;
      item.removeAttribute('id');
      item.querySelector('.footnote-back')?.remove();
      note.append(...item.firstElementChild.childNodes);
      ref.replaceWith(button, note);
      const entry = { button, note, open: location.hash === '#' + note.id };
      button.onclick = () => {
        entry.open = note.hidden;
        layout();
      };
      return entry;
    });
    end.hidden = true;
    let wide;
    function layout() {
      const box = body.getBoundingClientRect();
      const fits = box.left >= 240;
      let bottom = 0;
      for (const entry of notes) {
        const {button, note} = entry;
        if (fits !== wide) entry.open = fits || location.hash === '#' + note.id;
        note.hidden = !entry.open;
        button.setAttribute('aria-expanded', String(entry.open));
        note.classList.toggle('in-margin', fits);
        if (fits && entry.open) {
          const top = Math.max(bottom, button.getBoundingClientRect().top - box.top);
          note.style.top = top + 'px';
          bottom = top + note.offsetHeight + 20;
        }
      }
      wide = fits;
    }
    let frame;
    function refresh() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    }
    const observer = new ResizeObserver(refresh);
    observer.observe(body);
    notes.forEach(({note}) => observer.observe(note));
    window.addEventListener('resize', refresh);
    window.addEventListener('agrumestly:mathready', refresh);
    document.fonts.addEventListener('loadingdone', refresh);
    dispose = () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('agrumestly:mathready', refresh);
      document.fonts.removeEventListener('loadingdone', refresh);
    };
    layout();
  }
  window.addEventListener('agrumestly:pagebeforechange', () => dispose?.());
  window.addEventListener('agrumestly:pagechange', init);
  window.addEventListener('hexo-blog-decrypt', init);
  init();
})();
