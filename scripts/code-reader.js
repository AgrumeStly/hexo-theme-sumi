'use strict';

// The shell survives navigation. Load the reader on the first enhanced block.
hexo.extend.injector.register('head_end', () => {
  const root = JSON.stringify(hexo.config.root);
  return `<script>
window.addEventListener('agrumestly:code', function () {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = ${root} + 'css/code-reader.css';
  const js = document.createElement('script');
  js.src = ${root} + 'js/code-reader.js';
  document.head.append(css, js);
}, { once: true });
</script>`;
});
