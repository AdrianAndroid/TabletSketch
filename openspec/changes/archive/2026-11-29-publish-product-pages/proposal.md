# 发布中文产品展示页到 GitHub Pages

## 问题

TabletSketch 已经有完整功能、Release 与 README 截图画廊，但缺少一个面向访客的产品门面。GitHub 仓库页偏工程视角，新用户很难一眼看懂「这是给哪块板子做的、它能做什么、怎么装」。需要一个公开可访问、中文、以手写笔体验为核心的产品展示页，作为项目的对外入口。

## 目标

- 在仓库内新增独立的静态站点源码目录 `site/`，中文单页，包含 Hero、设备定位、核心能力、截图画廊、输入理念、快速开始、页脚。
- 复用 `Docs/images/features/` 12 张实拍/离屏功能截图，不重新绘制素材。
- 视觉沿用应用图标的深蓝底 + 亮蓝笔尖配色，响应式适配手机与桌面。
- 通过 GitHub Actions 部署到 GitHub Pages，推送 `main` 自动更新线上页面。
- 在 README 顶部加入线上站点链接，让仓库访客可直接跳转。

## 非目标

- 不改应用本体（Swift HID / Electron / 前端源码），不影响真机笔体验。
- 不做后台、表单、统计、多语言、评论或任何需要服务端的动态能力。
- 不引入第三方 CDN 依赖；字体、脚本、样式、图片全部本地或系统自带。
- 不重新制作截图，不修改现有 `Docs/images/` 内容。
- 不用 Pages 自定义域名，使用默认 `*.github.io` 地址。

## 影响

- 新增：`site/index.html`、`site/styles.css`、`site/app.js`、`site/images/*`（复制的 12 张功能截图 + 应用图标）。
- 新增：`.github/workflows/pages.yml`（Pages 构建与部署）。
- 修改：`README.md` 顶部增加在线站点链接。
- 新增能力规格：`site-pages`。
- 归档后同步 `openspec/specs/site-pages/spec.md` 与 `openspec/specs/README.md` 计数。
