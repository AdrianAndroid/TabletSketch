# 变更：适配系统深色模式

## 问题

用户系统是深色，右浮岛/样式环已经变暗，但按键带、画布板面、压感读数板仍是白的，
出现「一半深一半浅」的割裂界面；Excalidraw 也被强制 `theme="light"`。

## 目标

- 跟随系统深浅色：按键带、键卡、页面、手写区、浮岛、面板、读数板、气泡、样式环统一。
- Excalidraw 主题与画布底色同步，切换系统主题时实时生效，不用重启。
- README 截图保持浅色（截图工具固定 `nativeTheme.themeSource="light"`）。

## 能力

`pen-first-ui`

## 影响

- `Web/sketch/src/tablet/chrome.css`：新增 `--ts-page/stage/band/key-*` 语义变量与深色覆盖
- `Web/sketch/src/sketch.css`：外壳与手写区改用变量
- `Web/sketch/src/main.jsx`：跟随 `prefers-color-scheme`，同步 Excalidraw `theme`
- `Tools/screenshots/main.js`：固定浅色，`TS_THEME=dark` 可生成深色核对图

## 非目标

- 不做「手动选浅色/深色」设置项（系统跟随）。
- 不改画布内图元的导出颜色语义（沿用 Excalidraw 深色滤镜）。
