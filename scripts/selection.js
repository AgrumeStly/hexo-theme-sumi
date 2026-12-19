'use strict';

hexo.extend.injector.register('body_end', () => {
  const root = hexo.config.root;
  return `<script>
(function () {
  function load() {
    if (!document.querySelector('.post-article[data-encrypted="false"] [data-post-content]')) return;
    window.removeEventListener('agrumestly:pagechange', load);
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '${root}css/selection.css';
    document.head.append(css);
    const script = document.createElement('script');
    script.src = '${root}js/selection.js';
    document.head.append(script);
  }
  window.addEventListener('agrumestly:pagechange', load);
  load();
})();
</script>`;
});
