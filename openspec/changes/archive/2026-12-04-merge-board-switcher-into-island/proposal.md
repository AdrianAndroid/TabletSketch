# 变更：画布切换只保留浮岛入口

## 问题

同一份「切换画布」能力有两套 UI：

1. 画布左上角悬浮胶囊（`main.jsx` 的 `BoardSwitcher`，`deck-board-*` 一大套样式），点开是独立的画布列表弹层，带重命名、删除、新建。
2. 右侧浮岛「画布」格（`panels.jsx` 的 `CanvasPanel`），点开是统一的 `Panel`，带切换与新建，但没有重命名/删除。

两者数据源相同（`window.tsBoards`），列表内容与选中态一致，属于重复入口；左上角还压着画布内容、和 Excalidraw 原生面板抢位置。用户截图指出「左上角这个跟浮岛是不是一样的，是不是可以不要左上角的」。

## 目标

- 删除左上角悬浮胶囊与 `deck-board-*` 样式，画布切换统一走浮岛「画布」格。
- 把只存在于左上角胶囊的重命名 / 删除能力迁进 `CanvasPanel`，能力不减。
- 顶栏继续显示当前画布名（已有），不丢失「现在在哪个画布」的可见性。

## 能力

`sketch-document`、`pen-first-ui`

## 影响

- `Web/sketch/src/main.jsx`：删除 `BoardSwitcher` 与相关图标组件、渲染节点。
- `Web/sketch/src/tablet/panels.jsx`：`CanvasPanel` 增加重命名、删除确认。
- `Web/sketch/src/sketch.css`：删除 `deck-board-*` 样式与让位规则。
- `Web/sketch/src/tablet/chrome.css`：画布行操作按钮样式。

## 非目标

- 不改 `boards` 文档层、主进程存储与自动保存。
- 不改新建画布后的场景清空与切换过渡（`deck-switch-veil` 保留）。
- 不改菜单栏 / 状态栏入口。
