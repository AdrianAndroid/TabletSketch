# 笔形光标调研与决定（2026-12-04）

## 需求

「选中自由书写后，触点能不能变成笔的形状。」

## 调研

| 工具 | Excalidraw 原生光标 |
|---|---|
| 选择 | 系统箭头 |
| 手型 | `grab` |
| 橡皮 | 20px 黑白圆点（现画 canvas + `cursor: url()`） |
| 激光笔 | 内嵌 SVG cursor |
| 自由书写 / 矩形 / 椭圆 / 箭头 / 直线 / 文本 / 图片 | `crosshair` |

源码位置：`Web/vendor/excalidraw/packages/excalidraw/cursor.ts`。
没有 pen/pencil 形状的 cursor，也没有对应配置项。

## 决定

不额外开发，保持与上游一致：自由书写继续使用十字准星。
若未来重开，方案见 `openspec/changes/archive/2026-12-04-skip-pen-cursor/proposal.md`。
