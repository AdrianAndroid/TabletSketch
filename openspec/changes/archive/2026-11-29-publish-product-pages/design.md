# 设计：GitHub Pages 产品展示页

## 站点形态

纯静态单页（HTML + CSS + 原生 JS），放在 `site/`，不引入构建工具、框架或 CDN。这样 GitHub Actions 只需上传目录即可部署，本地验证也能直接起一个静态服务。

目录结构：

```text
site/
├── index.html      # 单页结构：导航、Hero、设备条、能力、画廊、理念、快速开始、页脚
├── styles.css      # 视觉系统：深蓝底、亮蓝强调、卡片、响应式
├── app.js          # 画廊筛选、灯箱、滚动显现、返回顶部
└── images/         # 从 Docs/images 复制的功能截图（构建时同步）
```

## 图片同步

站点图片由脚本从 `Docs/images/features/` 复制到 `site/images/features/`；工作流部署前执行同一脚本，保证仓库里的站点源码不重复提交大图，线上始终与 README 截图一致。应用图标从 `Docs/images/app-icon.png` 复制到 `site/images/app-icon.png`。

复制脚本写在 `Scripts/sync-site-images.sh`，本地预览与 CI 共用一条命令。

## 视觉基调

- 背景：深蓝 `#0b1220` → `#111c33` 渐变，呼应应用图标底色。
- 强调色：亮蓝 `#3b82f6` / `#60a5fa`，对应图标笔尖蓝光与 Excalidraw 默认蓝。
- 文本：主 `#f8fafc`，次 `#aab8d0`；卡片 `#16223c`，细边框 `#263654`。
- 字体：系统字体栈（`-apple-system, "PingFang SC", "Microsoft YaHei"`），不拉 CDN。
- 版式：最大宽度 1120px， sticky 顶栏，Hero 左文右图，能力卡片网格，画廊 2 列（移动端 1 列）。
- 细节：笔迹曲线 SVG 装饰、悬停上浮、滚动显现、灯箱查看大图；`prefers-reduced-motion` 时关闭动效。

## 内容区块

1. **导航**：图标 + TabletSketch、锚点（能力 / 截图 / 理念 / 开始）、GitHub 与 Release 按钮。
2. **Hero**：一句话定位（给 Deco 640 的独立压感草图应用）、主截图、两个 CTA（下载 Release / 看源码）、下方设备标签行。
3. **设备定位**：型号、VID/PID、16:9、16384 级压感、8 板载键、2 侧键，明确「只为这一块板子」。
4. **核心能力**：6 张卡片，取自 README 能力表，不写未实现内容。
5. **截图画廊**：复用 12 张截图，按笔迹 / 板载键 / 样式环 / 工具环 / 面板 / 设置分组，点击灯箱放大。
6. **输入理念**：笔为准、鼠标是应用内模拟层（左键＝笔点击、右键＝键 1），单独区块讲清。
7. **快速开始**：依赖、四条命令、首次运行输入监控授权提示。
8. **页脚**：GPL-3.0、GitHub、版本 v1.0.0、本机自签说明摘要。

## 发布方式

GitHub Actions 工作流 `pages.yml`：

- 触发：`main` 推送、手动 `workflow_dispatch`。
- 步骤：checkout → 同步图片 → `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3`（path `site`）→ `actions/deploy-pages@v4`。
- 权限：`contents: read`、`pages: write`、`id-token: write`；并发组 `pages`，不取消进行中的部署。
- 仓库 Pages 源设置为 GitHub Actions（通过 `gh api` PATCH `build_type=workflow`）。

## 验证

- 本地起静态服务，用离屏 Electron（非 Chrome）截图检查桌面与移动宽度。
- 检查图片相对路径、锚点、外链（GitHub / Release）、灯箱交互。
- 推送后通过 `curl` 检查 Pages 返回 200 且包含关键文案；确认工作流成功。

## 取舍

- 不把图片提交进 `site/images/`：由脚本同步，避免大图在仓库里出现两份；代价是本地预览前必须先跑同步脚本。
- 用 `actions/deploy-pages` 而非 gh-pages 分支：部署产物不污染分支历史，权限更干净；代价是需要一次性把 Pages 源切到 GitHub Actions。
