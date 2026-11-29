# 变更：接通多画布文档（新建 / 切换 / 自动保存）

## 问题

用户反馈「新建画布和切画布不起作用」。排查确认根因是**多画布功能从未接通**：

1. 浮岛画布面板（`Shell.jsx` + `panels.jsx`）的 `onSelect` / `onCreate` 只改 React state 与 `localStorage["tablet.boards"]` 的名字列表，从不读写 Excalidraw 场景——所以列表变了，画布内容不变。
2. 左上角 Excalidraw 原生风格按钮（`main.jsx` 的 `BoardSwitcher`）调用 `window.deckSketch.request*`，最终走 `window.webkit.messageHandlers.deckSketch`，这是 iOS WKWebView 的桥，Electron 里不存在；主进程也没有任何 `board*` 通道，调用静默失败。
3. `main.jsx` 的 `onChange` 自动保存同样走 `post("change")` 这条死桥——**当前笔迹只存在内存里**，切换或重启即丢。

`sketch-document` 稳定规格要求的多画布（独立场景、切换先落盘、自动保存）实现上是空壳。

## 目标

- 把**画布文档的权威**放到 Electron 主进程：画布索引 + 每画布独立场景文件，落在应用支持目录（草稿区），原子写入。
- 浮岛画布面板与左上角原生按钮**共用同一套数据**，任一侧新建/切换，另一侧立即一致。
- 接通自动保存：场景变化约 1 秒防抖落盘；切换/新建/关闭前立即 flush。
- 迁移现有 `localStorage["tablet.boards"]` 的空壳条目与 `~/Pictures/TabletSketch/Sketches/未命名画板.excalidraw`（若存在）到新的画布索引，不丢用户已有的画。
- 不触碰 HID 采集层、笔状态机与笔输入语义（本项目的产品基准）。

## 非目标

- 不改变现有「保存画板 / 打开画板」的手动 `.excalidraw` 导入导出。
- 不做云同步、协作、自定义画布目录。
