'use strict';

const words = {
  ...require(require('node:path').join(hexo.theme_dir, 'lib/home.js')),
  ...require(require('node:path').join(hexo.theme_dir, 'lib/translations.js')),
  home: ['主页', '主頁', 'Home'],
  archives: ['存档', '存檔', 'Archives'],
  categories: ['分类', '分類', 'Categories'],
  friends: ['友链', '友鏈', 'Friends'],
  tags: ['标签', '標籤', 'Tags'],
  search: ['搜索', '搜尋', 'Search'],
  about: ['关于', '關於', 'About'],
  article: ['文章', '文章', 'Article'],
  loadingPage: ['正在加载网页', '正在載入網頁', 'Loading page'],
  skip: ['跳至正文', '跳至正文', 'Skip to content'],
  menu: ['主菜单', '主選單', 'Main menu'],
  palette: ['配色', '配色', 'Appearance'],
  powered: ['由 ', '由 ', 'Powered by '],
  built: [' 构建', ' 建立', ''],
  theme: ['主题', '主題', 'Theme'],
  back: ['返回正文', '返回正文', 'Back to content'],
  light: ['浅色', '淺色', 'Light'],
  dark: ['深色', '深色', 'Dark'],
  eye: ['护眼', '護眼', 'Sepia'],
  mode: ['当前显示模式：{now}。切换至{next}', '現時的顯示模式：{now}。切換至{next}', 'Current mode: {now}. Switch to {next}']
};
const dictionaries = [0, 1, 2].map(index =>
  Object.fromEntries(Object.entries(words).map(([key, values]) => [key, values[index]]))
);
function dictionary() {
  const lang = String(hexo.config.language).split(',')[0].replace(/_/g, '-');
  return dictionaries[/^en(?:-|$)/i.test(lang) ? 2 : /^zh-(HK|TW)$/i.test(lang) ? 1 : 0];
}
hexo.extend.helper.register('sumi_dictionary', dictionary);
hexo.extend.helper.register('sumi_t', key => dictionary()[key] ?? key);
hexo.extend.helper.register('sumi_has_hbe', () => hexo.route.list().includes('lib/hbe.js'));
