# 变更：设置里可切换浅色/深色

## 问题

上一轮只做了「跟随系统」，用户在应用里找不到切换外观的地方。

## 目标

设置 → 应用 → 外观，提供 跟随系统 / 浅色 / 深色 三选一，立即生效并持久化。
手动浅色要能压过系统深色，手动深色也要在系统浅色下完整生效。

## 能力

`pen-first-ui`

## 影响

- `Web/sketch/src/main.jsx`：外观模式状态、`localStorage["tablet.theme.mode"]`、`html[data-theme]`、`tablet:set-theme` 事件
- `Web/sketch/src/tablet/settings/SettingsWindow.jsx`：新增「外观」页
- `Web/sketch/src/tablet/chrome.css`：`html[data-theme="light|dark"]` 显式覆盖（优先级高于媒体查询）
- `Tools/ui-test/main.js`：外观切换回归

## 非目标

- 不做快捷键 / 状态栏菜单切换。
- 不改 Excalidraw 深色滤镜语义。
