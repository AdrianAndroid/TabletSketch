# 变更：常驻状态栏图标

## 问题

应用现在只有 Dock 图标和主窗口两个入口。窗口关掉后 `window-all-closed` 直接 `app.quit()`，想再画一笔必须重新去 Dock / 启动台找应用。用户明确要求「给这个应用也做一个状态栏图标，方便打开」。

`openspec/specs/app-lifecycle/spec.md` 早已写了「应用常驻菜单栏」与「状态栏菜单 MUST 包含『打开画板』」，但实现里没有 Tray，属于规格已定、代码缺失。

## 目标

- 菜单栏（状态栏）常驻一枚模板图标，左键单击直接打开画板窗口（已有窗口则激活）。
- 右键弹出菜单：打开画板、打开草图文件夹、退出 TabletSketch。
- 关闭窗口后应用继续驻留菜单栏，HID 采集器同时停止；点状态栏图标可重新打开窗口并重新接管手写板。
- 图标与现有应用图标同一设计语言（笔尖），走 macOS 模板图机制，深浅色自动反色。

## 能力

`app-lifecycle`

## 影响

- `Web/app/main.js`：新增 Tray 生命周期、窗口关闭不再退出应用、关窗时停止 HID。
- `Tools/make-tray-icon.swift`：新增状态栏模板图标生成器，产物提交到 `Web/app/tray/`。
- `Scripts/make-app.sh`：把 `Web/app/tray/` 打进 `Contents/Resources/app/tray`。
- `openspec/specs/app-lifecycle/spec.md`：补充状态栏图标行为。

## 非目标

- 不做「关闭即退出」设置项（规格中是 SHOULD，可后续单独变更）。
- 不做 Dock 图标隐藏、登录项自启动、通知中心小组件。
- 不改 HID 协议、笔状态机与画布文档存储。
