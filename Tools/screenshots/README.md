# 功能截图生成

用 Electron 离屏渲染生成 README 的功能截图，不启动 HID、不显示窗口、不依赖手写板。

```bash
Web/app/node_modules/.bin/electron Tools/screenshots/main.js
```

输出到 `Docs/images/features/`。截图脚本只读前端产物 `Resources/Sketch/index.html`，
所以跑之前先确保前端已构建（`cd Web/sketch && npm run build`）。
