# 变更：默认线宽改为「中」

## 问题

用户要求「所有的线条默认中档位」。当前默认是超细 0.56，新画布第一笔偏细，
与日常草图期望的「中」不一致。

## 目标

- 新启动默认线宽改为「中」2.08：画笔、矩形、椭圆、箭头、直线一致。
- 只改默认值，不动七档定义、自由笔换算与样式环几何。

## 能力

`pen-input`

## 影响

- `Web/sketch/src/tablet/stroke-widths.js`：`DEFAULT_STROKE_WIDTH`
- `Tools/screenshots/main.js`：截图每个场景复位的默认宽度
- `openspec/specs/pen-input/spec.md`、README 文案

## 非目标

- 不迁移已打开画布里保存的 `currentItemStrokeWidth`（用户的旧画布保持原样）。
- 不改档位标签、顺序或数值。
