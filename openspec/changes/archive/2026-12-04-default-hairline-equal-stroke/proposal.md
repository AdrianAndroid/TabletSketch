# 变更：默认超细，笔画与图形同宽

## 问题

用户提出两条：

1. 画笔与所有图形默认线宽都要是「超细」；现在默认落到「中」（`currentItemStrokeWidth = 2`）。
2. 同样选「超细」，笔画的线明显比图形粗，看起来不是同一个宽度。

实测（离屏渲染，2x 截图按列统计深色像素）：`strokeWidth = 0.5` 时
矩形实心边缘 2px，自由笔 8px——**笔画粗 4 倍**。原因是 Excalidraw 的 freedraw
渲染走 perfect-freehand，`size = strokeWidth * 4.25` 还要乘压力曲线，与图形的
`strokeWidth` 不是同一量纲。

## 目标

- `initialData` 默认 `currentItemStrokeWidth = 0.5`（超细），画笔与图形一致。
- 界面档位保持「图形语义」六档（发丝 0.15 … 粗 4）；写入 freedraw 元素时除以
  4.25，读取时乘回来，样式环/气泡/设置里的高亮与取值不变。
- 工具切换、加载场景后自动按当前工具换算，避免画笔继承图形的数值。

## 能力

`pen-input`

## 影响

- `Web/sketch/src/tablet-sketch.js`：freedraw 量纲换算、工具切换同步、默认档位。
- `Web/sketch/src/main.jsx`：`initialData` 默认线宽 0.5。
- `Tools/screenshots/main.js`：压感示例改用「粗」档，默认超细下看不出压力差异。
- `openspec/specs/pen-input/spec.md`：六档需求补充量纲与默认值。

## 非目标

- 不改压力整形 `shapePressure` 与 perfect-freehand 的 thinning/smoothing。
- 不改画布映射、输入分层、样式环几何。
- 不迁移历史画布中已存在的元素线宽。
