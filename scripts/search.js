'use strict';

const { stripHTML, unescapeHTML } = require('hexo-util');

// Use Hexo's public generator interface, including on sites without searchdb.
hexo.extend.filter.register('before_generate', function () {
  const settings = this.theme.config.search || {};
  const config = this.config.search || {};
  const path = config.path || 'search.json';
  const limit = Number.isSafeInteger(settings.content_limit) && settings.content_limit >= 0
    ? settings.content_limit : 400;
  const urlFor = this.extend.helper.get('url_for').bind(this);
  const generator = function (locals) {
    if (settings.enable === false) return [];
    const rows = [];
    for (const post of locals.posts.sort('-date').toArray()) {
      if (post.encrypt || post.password || post.published === false || post.indexing === false) continue;
      const html = post.content || '';
      if (/id=["'](?:hexo-blog-encrypt|hbeData)["']/.test(html)) continue;
      const text = unescapeHTML(stripHTML(html)).replace(/\s+/g, ' ').trim();
      const chars = limit ? Array.from(text) : [];
      rows.push({
        title: post.title, url: urlFor(post.path), date: post.date.format('YYYY-MM-DD'),
        categories: post.categories.map(item => item.name), tags: post.tags.map(item => item.name),
        content: chars.length > limit ? chars.slice(0, limit).join('') + '…' : text
      });
    }
    return { path, data: JSON.stringify(rows) };
  };
  // Replace searchdb's JSON output so it cannot publish a second, unfiltered index.
  const installed = this.config.search && this.extend.generator.get('json');
  this.extend.generator.register(installed ? 'json' : 'sumi-search', generator);
});
