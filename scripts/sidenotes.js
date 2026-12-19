const root = hexo.config.root;
hexo.extend.injector.register('body_end', `<script>
(() => {
  function loadNotes() {
    if (!document.querySelector('#post-body .footnotes')) return;
    window.removeEventListener('agrumestly:pagechange', loadNotes);
    window.removeEventListener('hexo-blog-decrypt', loadNotes);
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '${root}css/sidenotes.css';
    css.onload = () => {
      const script = document.createElement('script');
      script.src = '${root}js/sidenotes.js';
      document.head.append(script);
    };
    document.head.append(css);
  }
  window.addEventListener('agrumestly:pagechange', loadNotes);
  window.addEventListener('hexo-blog-decrypt', loadNotes);
  loadNotes();
})();
</script>`);
