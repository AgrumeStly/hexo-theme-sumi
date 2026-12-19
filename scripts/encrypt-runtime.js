'use strict';

// Ship the theme's reviewed compatibility patch, not a modified node_modules.
hexo.extend.filter.register('after_generate', async function () {
  const asset = 'lib/hbe.js';
  const stream = hexo.route.get(asset);
  if (!stream) return;
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const source = Buffer.concat(chunks).toString('utf8');
  const path = require('node:path');
  const patch = require(path.join(hexo.theme_dir, 'lib/patch-encrypt-runtime.cjs'));
  const runtime = patch(source);
  hexo.route.set(asset, runtime);
});
