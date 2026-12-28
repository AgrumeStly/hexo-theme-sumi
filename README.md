# Sumi · 墨

简洁的 Hexo 阅读主题，内置宋体、三种显示模式、文章目录、代码高亮样式和公式渲染。支持简体中文、繁体中文和英文。

## 从 GitHub 安装

适用于已有的 Hexo 7 站点。建议使用 Node.js 22 或 24。以下命令都在博客根目录运行，也就是包含站点 `_config.yml` 的目录。

### 1. 获取主题

**使用 Git**。如果希望以后用一条命令更新，克隆 GitHub 仓库的 `main` 分支。

```sh
git clone --branch main https://github.com/AgrumeStly/hexo-theme-sumi.git themes/sumi
```

**下载稳定版 ZIP**。打开 [GitHub Releases](https://github.com/AgrumeStly/hexo-theme-sumi/releases/latest)，在 **Assets** 中选择 **Source code (zip)**。解压后将包含 `_config.yml` 和 `layout` 的文件夹重命名为 `sumi`，放进博客的 `themes` 目录。

两种方式任选其一。确认 `themes/sumi/layout/layout.ejs` 存在。如果已有 `themes/sumi`，请直接参阅[更新主题](#更新主题)。

### 2. 启用 Sumi

Sumi 的源码从 GitHub 获取。以下命令只为博客安装 EJS 渲染器和 Hexo 工具库，已有这些依赖时可以跳过。

```sh
npm install hexo-renderer-ejs hexo-util@^3.3.0
```

备份站点 `_config.yml`，将已有的主题字段改为以下内容，保留原来的语言等设置。

```yaml
theme: sumi
```

### 3. 本地预览

```sh
npx hexo clean
npx hexo server
```

打开 [本地首页](http://localhost:4000/)，确认页脚显示 Sumi 署名。启用连续加载时，滚动到最后一篇文章后即可看到页脚。按 Ctrl+C 停止预览。已有的 Markdown 渲染器可以继续使用，无需单独安装 Pandoc。

## 更新主题

先备份站点的 `_config.yml`、`_config.sumi.yml` 和自己改过的主题文件。按最初的安装方式更新。

**Git 克隆安装**。在博客根目录检查主题仓库，确认当前分支为 `main`，且没有未提交的改动，再拉取更新。

```sh
git -C themes/sumi status --short --branch
git -C themes/sumi pull --ff-only origin main
```

如果 Git 提示无法快进合并，请先核对本地提交和上游差异，保留自己的修改。

**ZIP 安装**。从 [GitHub Releases](https://github.com/AgrumeStly/hexo-theme-sumi/releases/latest) 下载新版 **Source code (zip)**。将旧版目录移到博客目录外备份，再按安装步骤放入新版。保留站点根目录的 `_config.sumi.yml`，对照新版[配置示例](examples/_config.sumi.yml)按需添加选项。

更新后重新构建并预览，检查首页、文章和导航。

```sh
npx hexo clean
npx hexo generate
npx hexo server
```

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
| source/friends/index.md | friends | 友链名帖 |
| source/about/index.md | page | 加上 title 字段，在分隔线后写个人介绍 |

如需外链，将关于菜单的 url 改为个人主页地址。归档、标签详情、分类详情依赖 Hexo 的 archive、tag、category 生成器。自定义站点需安装相应的 hexo-generator-* 包。

搜索无需额外插件。默认生成 search.json，仅包含公开文章的标题、日期、地址、分类、标签与正文前 400 字。设置 `search.content_limit: 0` 可检索全文。设置 `search.enable: false` 可关闭，移除搜索页并清理旧索引后重新构建。不要同时启用其他独立搜索索引。使用密码或加密插件时，请在部署前复查最终生成的静态文件。

默认平铺标签。可选建 `source/_data/tag_groups.yml`，有匹配才展示分组，其余标签放入其他组。

```yaml
技术: [Hexo, JavaScript]
生活: [旅行, 随笔]
```

## 1.4.1 许可变更

自此版本起，Sumi 采用 [MIT 许可证](LICENSE)，允许商用，不再要求保留页脚链接。默认页面外观不变。

## 1.4.0 可选友链页

新增双栏友链名帖，小屏幕自动改为单栏。点击名帖会在新标签页打开站点。页面标题、数量和空列表提示支持简体中文、繁体中文和英文。

1. 按上表创建 `source/friends/index.md`，设置 `layout: friends`。可用 `title` 自定义标题。未创建页面时，默认菜单隐藏友链入口。
2. 如果已在站点 `_config.sumi.yml` 中自定义 `menu`，在列表中加入 `- { name: '@friends', url: /friends/, icon: link }`。
3. 创建站点文件 `source/_data/friends.yml`，按希望显示的顺序填写站点。

```yaml
list:
  - name: 示例博客
    url: https://example.org/
    bio: 读书与旅行
    avatar: /images/example.jpg
  - name: Notes
    url: https://example.com/
```

`name` 和 HTTP 或 HTTPS 网址 `url` 必填。`bio` 和 `avatar` 可省略。头像可用完整 HTTPS 网址，也可用站点路径，例如将图片放在 `source/images/example.jpg`。未设置头像或加载失败时显示站名首字。

## 1.3.0 静态资源自动版本管理

生成站点时，Sumi 自动为本地 CSS、JavaScript 和动画资源添加基于文件内容的 `?v=` 参数。修改笔迹模块或样式引用的字体后，引用它们的入口也会更新。无需手动改版本号，外部链接保持原样。

自定义动画请使用相对路径导入模块，或使用 `new URL('./ink.png', import.meta.url)` 引用素材。动态拼接的路径无法在生成时识别。使用 CDN 时，请让缓存键包含查询参数，并让首页 HTML 及时重新验证。

## 1.2.0 手写动画

新增可选的 `prepareInk`，可在透明画布上按时间绘制笔迹。它根据笔宽模拟提按，交叉处逐层叠墨，无需用 CSS 混合模式去除纸张背景。已有站点无需更改配置。只有主动导入模块时才会加载绘制代码。

在站点的 `source/welcome/intro.js` 中可以这样绘制一笔。请使用独立的空白画布，坐标和笔宽都以画布像素为单位。

```js
import { prepareInk } from '../js/sumi-ink.js';

export function drawStroke(canvas) {
  const draw = prepareInk(canvas, [
    [0, [10, 42, 1, 0], [54, 14, 6, 240], [105, 38, 1, 260]]
  ]);
  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    draw(elapsed);
    if (elapsed < 500) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
```

每笔以起笔时间（毫秒）开头，后续各点依次记录横坐标、纵坐标、笔宽和从上一点走到此处的毫秒数。第一点的用时为 0。多笔按书写顺序排列，下一笔的起笔时间应不早于上一笔结束。重播时请清空画布并重新调用 `prepareInk`。主题不附带私人签名或字帖。

## 1.1.0 欢迎动画触发方式

已配置 `welcome_module` 的站点可在站点根目录的 `_config.sumi.yml` 中增加以下选项。

```yaml
welcome_trigger: external
```

启用后，直接输入网址、使用书签或从其他网站打开首页时，每次都会播放。站内返回首页、刷新、浏览器前进或后退、带锚点的链接以及开启减少动态效果时会跳过。浏览器隐藏来源时，直接打开的新页面按站外访问处理。

省略此选项时，已启用动画的站点仍只在首次访问首页时播放。没有配置 `welcome_module` 的站点不会加载动画。

## 1.0.0 首次发布

- 支持简体中文、繁体中文和英文，提供浅色、深色和护眼配色。
- 首页支持连续加载，在文章标题旁显示置顶与加密图标。页脚提供平滑返回功能。
- 搜索默认收录公开文章的前 400 字，可配置全文搜索。
- 提供可选的首次访问首页动画接口，默认关闭。主题包不包含个人站点的动画素材。

需要自定义欢迎动画时，在站点的 `_config.sumi.yml` 设置 `welcome_module: /welcome/intro.js`，并在 `source/welcome/intro.js` 导出异步函数 `prepareWelcome(signal)`。准备完成后返回一个接收 `finish` 回调的播放函数。播放结束时调用 `finish()`，并监听 `signal` 的 abort 事件清理动画。请使用自己信任的站内模块。

## 使用许可

Sumi 主题代码和文档采用 [MIT 许可证](LICENSE)，允许商用、修改和再分发。分发软件副本或其实质性部分时，请保留版权声明和许可声明。页脚的 Sumi 链接可自行移除。[第三方资源](THIRD_PARTY.md) 仍适用各自的许可证。
