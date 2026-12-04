# 设计：常驻状态栏图标

## 交互

| 操作 | 行为 |
|---|---|
| 左键单击图标 | `showBoard()`：有窗口就 restore + show + focus，没有就新建 |
| 右键单击图标 | 弹出菜单：打开画板 / 打开草图文件夹 / 退出 TabletSketch |
| 关闭主窗口（红叉、`Command+W`） | 窗口销毁、HID 停止，应用继续驻留菜单栏 |
| `Command+Q`、菜单「退出」 | 先 flush 画布再真正退出，状态栏图标随之消失 |
| Dock 点击 / `open -a` | Electron 的 `activate` 事件，复用 `showBoard()` |

不采用 `tray.setContextMenu()`：macOS 上一旦设置上下文菜单，左键单击只会弹菜单、不再触发 `click`。本项目要的是「一下就到画板」，所以左键直接开窗，右键才 `popUpContextMenu(menu)`。

## 图标

- 模板图（template image）：只画黑色 + alpha，系统在深色菜单栏自动反白，不需要两套图。
- 构图沿用 `Tools/make-icon.swift` 的笔形：笔尖锥 + 笔杆胶囊 + 透明分隔环；16pt 下只保留能看清的三段结构。
- 产物：`Web/app/tray/TrayIconTemplate.png`（16×16）与 `TrayIconTemplate@2x.png`（32×32），文件名以 `Template` 结尾，Electron 自动识别模板图并支持 Retina。
- 唯一事实来源是 `Tools/make-tray-icon.swift`，禁止手改 PNG。

## 生命周期

```text
app ready ──► buildMenu + buildTray + createWindow + startHid
窗口 close ──► flushScene() 后再 destroy（关窗不等于退出，但最后一笔不能丢）
窗口 closed ──► win = null, hid.stop()
window-all-closed ──► 有 tray 就不 quit；没有 tray 才 quit（防止开发态裸跑卡住）
tray click ──► showBoard() ──► 无窗口则 createWindow()（focus 会拉起 HID）
before-quit ──► flush 画布 + hid.stop() + quit
```

`startHid()` 添加 `if (hid) return;` 幂等保护：窗口重新打开时最多只有一个采集器，符合 R3.5 / app-lifecycle「单实例与资源释放」。

## 打包路径

开发态 `__dirname` 是 `Web/app`，打包后是 `Contents/Resources/app`。图标目录固定为 `path.join(__dirname, "tray")`，两种形态同构；`Scripts/make-app.sh` 负责把 `Web/app/tray` 拷进去。

## 已知限制

- 状态栏图标点开的是唯一主窗口，不做多窗口。
- 没有「关闭即退出」开关；需要真正退出用 `Command+Q`。
- 图标是自绘 PNG，不依赖 SF Symbols，macOS 11 以下也能显示。
