# Sumi · 墨

简洁的 Hexo 阅读主题，内置宋体、三种显示模式、文章目录、代码高亮样式和公式渲染。支持简体中文、繁体中文和英文。

## Hello Sumi

在已有 Hexo 7 博客根目录使用 Node.js 22 或 24 与 npm。先备份站点配置。运行以下命令。

```sh
npm install hexo-theme-sumi hexo-renderer-ejs
```

在站点 `_config.yml` 中修改已有的主题和语言字段，避免重复声明。

```yaml
theme: sumi
language: zh-CN
```

运行 `npx hexo clean`，再运行 `npx hexo server`，打开 http://localhost:4000/ 。要添加文章，运行 `npx hexo new "Hello Sumi"`，编辑新生成的 Markdown。站点已有的 Markdown 渲染器可以继续使用，无需单独安装 Pandoc。

若测试本地包，请将安装命令里的包名换为本地 .tgz 文件路径。站点中的 `themes/sumi` 优先于 npm 包，请勿混用两个版本。

## 站点设置

将 [配置示例](examples/_config.sumi.yml) 复制到站点根目录的 `_config.sumi.yml`，移除不需要的菜单项。保留 Hexo 原有的站名、作者、语言、网址及路径设置。界面语言可用 zh-CN、zh-HK、zh-TW 或 en。自定义名称和文章不自动翻译。

- 菜单按列表顺序显示。设置 name、url，可选 icon 和 target。内置图标有 home、archives、categories、tags、about、search、link、mail、rss、book、star、heart、github。外链使用完整 HTTPS 地址。
- 访客点击页头按钮循环切换浅色、深色、护眼。站长可设置 `appearance.default: system`，访客手动选择优先。
- 在站点配置的 `index_generator` 下设 `per_page: 10` 可按每批十篇自动加载。设为 0 一次展示全部。主题中 `infinite_scroll: false` 可改用普通翻页。
- 文章用标准 Markdown 标题、围栏代码块和美元符号包围的 TeX。渲染器需保留公式分隔符。主题本身不提供文章加密，勿将设置密码字段当作安装加密插件的替代方法。

## 创建页面

如已有对应页面，先检查内容，避免覆盖。按需新建以下文件，用三行 Front Matter 指定布局。将下方的 search 换成表中的布局即可。

```markdown
---
layout: search
---
```

| 站点文件 | 布局 | 作用 |
| --- | --- | --- |
| source/search/index.md | search | 本地检索 |
| source/categories/index.md | categories | 多级分类目录 |
| source/tags/index.md | tags | 标签与筛选 |
| source/about/index.md | page | 加上 title 字段，在分隔线后写个人介绍 |

如需外链，将关于菜单的 url 改为个人主页地址。归档、标签详情、分类详情依赖 Hexo 的 archive、tag、category 生成器。自定义站点需安装相应的 hexo-generator-* 包。

搜索无需额外插件。默认生成 search.json，仅包含公开文章的标题、日期、地址、分类、标签与正文前 400 字。设置 `search.content_limit: 0` 可检索全文。设置 `search.enable: false` 可关闭，移除搜索页并清理旧索引后重新构建。不要同时启用其他独立搜索索引。使用密码或加密插件时，请在部署前复查最终生成的静态文件。

默认平铺标签。可选建 `source/_data/tag_groups.yml`，有匹配才展示分组，其余标签放入其他组。

```yaml
技术: [Hexo, JavaScript]
生活: [旅行, 随笔]
```

## 1.0.0 首次发布

- 支持简体中文、繁体中文和英文，提供浅色、深色和护眼配色。
- 首页支持连续加载，在文章标题旁显示置顶与加密图标。页脚提供平滑返回功能。
- 搜索默认收录公开文章的前 400 字，可配置全文搜索。
- 提供可选的首次访问首页动画接口，默认关闭。主题包不包含个人站点的动画素材。

需要自定义欢迎动画时，在站点的 `_config.sumi.yml` 设置 `welcome_module: /welcome/intro.js`，并在 `source/welcome/intro.js` 导出异步函数 `prepareWelcome(signal)`。准备完成后返回一个接收 `finish` 回调的播放函数。播放结束时调用 `finish()`，并监听 `signal` 的 abort 事件清理动画。请使用自己信任的站内模块。

## 更新与使用许可

升级前备份配置，运行 `npm install hexo-theme-sumi@latest` 并重新构建。请在自己的站点配置中定制，不要直接修改 node_modules。

非商业使用免费，须保留页脚可见的 Sumi 链接。商用请先联系 agrumestly@gmail.com 取得书面授权。详见 [使用许可](LICENSE) 与 [第三方资源](THIRD_PARTY.md)。
