'use strict';

// Use Hexo's actual parent relationship; do not infer hierarchy from names.
hexo.extend.helper.register('category_tree', function (categories) {
  const ordered = [...categories].sort((a, b) => b.length - a.length || a.name.localeCompare(b.name, 'zh-HK'));
  const nodes = new Map(ordered.map(category => [category._id, { category, children: [] }]));
  const roots = [];
  ordered.forEach(category => {
    const node = nodes.get(category._id);
    const parent = nodes.get(category.parent);
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  });
  return roots;
});
