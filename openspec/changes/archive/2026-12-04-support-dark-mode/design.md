# 设计：深色模式

## 变量分层

```text
:root（浅色）
  --ts-page  #ffffff     页面
  --ts-stage #f5f7fa     手写区
  --ts-band-bg #ffffff   按键带
  --ts-band-line #eceef3
  --ts-key-bg #fbfcfd    键卡
  --ts-key-line #e9ecf2
  --ts-key-ink #b6bcc8
  --ts-key-num-bg rgba(182,188,200,.14)
@media (prefers-color-scheme: dark)
  --ts-page #0e0f11 / --ts-stage #1b1c1f / --ts-band-bg #1b1c1f
  --ts-key-bg rgba(255,255,255,.06) / --ts-key-line rgba(255,255,255,.12)
  --ts-key-ink #9aa0a7
```

浮岛、面板、气泡、样式环原本就用 `--ts-surface*`，已在深色块里覆盖，本轮只补齐板面四层。

## Excalidraw 深色语义

Excalidraw 的深色不是简单换底色：画布仍填浅色，再对 canvas 施加
`filter: invert(0.93) hue-rotate(180deg)`。因此：

- `viewBackgroundColor` 两种主题**都保持** `#f5f7fa`；若在深色下传深色，
  会被滤镜再翻成浅灰（第一版实现踩过这个坑）。
- `<Excalidraw theme={theme}>` 跟随系统；`theme` 变化时 `updateScene` 同步。

## 实时切换

`App` 订阅 `matchMedia('(prefers-color-scheme: dark)')` 的 `change`，
更新 React `theme` 并 `updateScene({ appState: { theme, viewBackgroundColor } })`；
CSS 侧由媒体查询自动切换。

## 已知限制

深色下画布内图元被滤镜反色（黑色笔迹显示为白），导出仍是原色——这是
Excalidraw 深色模式的原生行为，不在本变更内改造。

## 验证

1. `nativeTheme.themeSource="dark"` 离屏：body `#121212`、stage `#1b1c1f`、画布深色。
2. 浅色截图与回归 217/217 不受影响。
3. 覆盖安装后跟随系统；切换系统外观实时生效。
