'use strict';

// The shell survives navigation. Load the reader on the first enhanced block.
hexo.extend.injector.register('head_end', () => {
  const root = hexo.config.root;
  return `<script>
window.addEventListener('agrumestly:code', function () {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = ${JSON.stringify(root + 'css/code-reader.css')};
  const js = document.createElement('script');
  js.src = ${JSON.stringify(root + 'js/code-reader.js')};
  document.head.append(css, js);
}, { once: true });
</script>`;
});
