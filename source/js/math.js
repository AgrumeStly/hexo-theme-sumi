(function () {
  'use strict';
  if (window.AgrumeMath) return;
  const moduleURL = document.currentScript.src;
  let state = 'idle';
  const delimiters = [
    { left: '$$', right: '$$', display: true },
    { left: '\\[', right: '\\]', display: true },
    { left: '\\(', right: '\\)', display: false },
    { left: '$', right: '$', display: false }
  ];
  function unavailable(content) {
    if (content.querySelector('.math-unavailable')) return;
    const notice = document.createElement('p');
    notice.className = 'math-unavailable';
    notice.setAttribute('role', 'status');
    notice.textContent = window.SumiI18n.ui_math;
    content.prepend(notice);
  }
  function init() {
    const content = document.querySelector('.post-view .content, .post-view [data-post-content]');
    if (!content) return;
    if (content.querySelector('#hbeData')) return;
    if (state === 'idle') { load(); return; }
    if (state === 'failed') { unavailable(content); return; }
    if (state !== 'ready') return;
    content.querySelectorAll('.math-unavailable').forEach(node => node.remove());
    try { window.renderMathInElement(content, {
      delimiters,
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option'],
      ignoredClasses: ['katex', 'no-render-math', 'highlight', 'hbe-input', 'hbe-button'],
      throwOnError: false,
      errorCallback: function () { /* TeX fallback remains readable. */ }
    });
      window.dispatchEvent(new CustomEvent('agrumestly:mathready', { detail: { root: content } }));
    } catch (_) { unavailable(content); }
  }
  window.AgrumeMath = { init };
  window.addEventListener('hexo-blog-decrypt', init);
  window.addEventListener('agrumestly:pagechange', init);
  // Async enhancement: CDN failures cannot hold the shared deferred scripts or
  // DOMContentLoaded. Resources and listeners are created only once per page.
  function resource(tag, url) {
    return new Promise((resolve, reject) => {
      const node = document.createElement(tag);
      const timeout = setTimeout(() => reject(new Error('Math resource timeout')), 15000);
      node.onload = () => { clearTimeout(timeout); resolve(); };
      node.onerror = () => { clearTimeout(timeout); reject(new Error('Math resource unavailable')); };
      if (tag === 'link') { node.rel = 'stylesheet'; node.href = url; node.dataset.mathStyle = ''; }
      else { node.src = url; node.async = true; }
      document.head.append(node);
    });
  }
  function load() {
    state = 'loading';
    // 自托管 KaTeX，避免依赖 jsdelivr CDN（大陆可达性差）。

    const styles = resource('link', new URL('../vendor/katex/katex.min.css', moduleURL).href);
    const scripts = resource('script', new URL('../vendor/katex/katex.min.js', moduleURL).href)
      .then(() => resource('script', new URL('../vendor/katex/contrib/auto-render.min.js', moduleURL).href));
    Promise.all([styles, scripts]).then(() => { state = 'ready'; init(); })
      .catch(() => { state = 'failed'; init(); });
  }
  init();
})();
