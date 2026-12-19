'use strict';

const { createHash } = require('node:crypto');
const { buffer } = require('node:stream/consumers');
const asset = /\.(?:css|m?js|png|jpe?g|webp|gif|svg|avif|woff2?|ttf|otf|mp4|webm|lottie)$/i;
const code = /\.(?:css|m?js)$/i;
let versions = new Map();

function version(url, base, visit) {
  if (!url || /^(?:[a-z][\w+.-]*:|\/\/|[?#])/i.test(url)) return url;
  const root = hexo.config.root;
  let path;
  try {
    path = decodeURIComponent(new URL(url, 'https://local.invalid' + root + base).pathname);
  } catch { return url; }
  if (!path.startsWith(root)) return url;
  if (visit) visit(path.slice(root.length));
  const id = versions.get(path.slice(root.length));
  if (!id) return url;
  const index = url.indexOf('#');
  const target = index < 0 ? url : url.slice(0, index);
  const fragment = url.slice(target.length);
  if (/[?&]v=/.test(target)) {
    return target.replace(/([?&]v=)[^&]*/, (_, prefix) => prefix + id) + fragment;
  }
  return target + (target.includes('?') ? '&' : '?') + 'v=' + id + fragment;
}

function rewrite(source, path, resolve) {
  const pattern = /\.css$/i.test(path)
    ? /(url\(\s*["']?|@import\s+["'])([^"'\s)]+)/gi
    : /(\b(?:from\s+|import\s*(?:\(\s*)?|new URL\(\s*|\.(?:src|href)\s*=\s*)["'])([^"'\s]+)/g;
  return source.replace(pattern, (match, prefix, url) => prefix + resolve(url, path));
}

// Generate dependencies first so changing a leaf also invalidates its importers.
hexo.extend.filter.register('after_generate', async function () {
  versions = new Map();
  const sources = new Map();
  const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  for (const path of hexo.route.list().filter(name => asset.test(name))) {
    const bytes = await buffer(hexo.route.get(path));
    versions.set(path, digest(bytes));
    if (code.test(path)) sources.set(path, bytes.toString());
  }
  function visit(path) {
    if (!sources.has(path)) return;
    const source = sources.get(path);
    sources.delete(path); // Back edges in cyclic modules use the original digest.
    const output = rewrite(source, path, (url, base) => version(url, base, visit));
    if (source !== output) hexo.route.set(path, output);
    versions.set(path, digest(output));
  }
  for (const path of sources.keys()) visit(path);
}, 1000);

// HTML is rendered lazily. Run after injectors, including the on-demand readers.
hexo.extend.filter.register('after_render:html', function (html, locals) {
  const base = locals?.path || '';
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<(?:link|img|video|source)\b[^>]*>/gi, tag => {
    const result = tag.replace(/^([^>]*?\s(?:href|src|poster)=["'])([^"']+)/i,
      (_, prefix, url) => prefix + version(url, base));
    if (/^<script/i.test(tag)) return rewrite(result, base, version);
    if (/^<style/i.test(tag)) return rewrite(result, base + '.css', url => version(url, base));
    return result;
  });
}, 1000);
