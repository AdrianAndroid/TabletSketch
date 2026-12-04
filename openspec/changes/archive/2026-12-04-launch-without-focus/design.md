# 设计：启动不抢焦点

## 做法

Electron 的 `BrowserWindow.show()` 会把窗口置前并让应用变成前台；`showInactive()` 只把窗口挂到当前空间，不激活应用、不抢键盘焦点。窗口仍然可见，符合 R0「启动即可用」。

```js
// 原来
win.once("ready-to-show", () => win.show());
// 现在
win.once("ready-to-show", () => win.showInactive());
```

## 显式激活仍抢焦点

| 入口 | 行为 |
|---|---|
| 状态栏图标左键 | `showBoard()`：restore + show + focus |
| Dock 图标 / `open -a`（已运行） | Electron `activate` → `showBoard()` |
| `Command+Tab` 切回 | 系统层激活，Electron 不需要干预 |
| 启动（含重启） | `showInactive()`，窗口出现但不抢焦点 |

即：**只有用户主动点入口才抢焦点**，自动启动永远让位给当前前台应用。

## 不做

- 不改 `Info.plist` 的 `LSUIElement`（那会变成菜单栏专用应用、丢掉 Dock 与主菜单）。
- 不在启动后延迟 `app.hide()`：会把窗口一起藏掉，违背 R0。
- 不做 `window.setAlwaysOnTop(false)` 之外的特殊层级调整。

## 验证

1. 让 Terminal 处于前台，`open ~/Applications/TabletSketch.app`。
2. 用 `System Events` 读 `frontmost` 进程名，应仍是 Terminal / 原应用，不是 TabletSketch。
3. 窗口 MUST 已经出现在屏幕上（截图可证）。
4. 点状态栏图标后，frontmost MUST 变成 TabletSketch。
