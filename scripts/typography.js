'use strict';

// Keep the sheet in the persistent head across partial navigation.
hexo.extend.injector.register('head_end', () => {
  const url = hexo.extend.helper.get('url_for').call(hexo, '/css/typography.css');
  return '<link rel="stylesheet" href="' + url + '">';
});