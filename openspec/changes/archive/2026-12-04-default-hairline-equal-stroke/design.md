# 设计：默认超细，笔画与图形同宽

## 量纲

`vendor/excalidraw/renderer/renderElement.ts`：

```ts
size: element.strokeWidth * 4.25
```

perfect-freehand 再按压力算半径（`thinning: 0.6`），所以同一 `strokeWidth` 下
自由笔大约粗 4 倍。实测 0.5 档：矩形 2px（2x），自由笔 8px（2x）。

换算规则（`Web/sketch/src/tablet-sketch.js`）：

```text
界面档位 tier（图形语义 0.15…4）
  → 图形元素 strokeWidth = tier
  → 自由笔元素 strokeWidth = tier / 4.25
读取时反算：freedraw.strokeWidth * 4.25 → tier
```

系数 4.25 与 vendor 里硬编码一致；改 Excalidraw submodule 才能去掉这层换算，
但 R7 要求本仓库不改 vendor 源码，所以在自己的桥接层做等价换算。

## 默认值

- `initialData.appState.currentItemStrokeWidth = 0.5`（超细）。
- `widthTier` 模块态默认 0.5；`setTool()`、`ensureDrawTool()`、`loadScene()` 之后
  调用 `syncToolWidth(tool)`，把档位换算成当前工具的量纲。

## 取舍

- freedraw 元素里存的是 0.1176（=0.5/4.25），导出 JSON 看起来不是整档位；
  但渲染结果与图形一致，界面显示仍是 0.5。UI 读取路径已统一换算。
- 压力变化在超细档下只有亚像素级差异，属预期；压感对比改用粗档演示。

## 验证

1. 离屏测量脚本：自由笔与矩形在同档位下像素宽度一致（0.5 档均为 2px @2x）。
2. 样式环写入发丝 0.15 → 元素存 0.0353、`getContext().style.strokeWidth` 读回 0.15。
3. `Tools/ui-test/main.js` 214/214。
4. 覆盖安装后看默认笔迹与矩形边缘粗细是否一致。
