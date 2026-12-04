# 设计：线宽六档等比重排

## 数值

```text
等比：r = (4 / 0.15)^(1/5) ≈ 1.928
0.15 · 0.29 · 0.56 · 1.08 · 2.08 · 4.00
标签：发丝 · 极细 · 超细 · 中 · 粗 · 最粗（以「中」为基准，向下三档、向上两档）
默认：0.56（超细）
```

相邻比值 1.933 / 1.931 / 1.929 / 1.926 / 1.923，视觉步长一致；
保留 0.15 发丝下限与 4 粗上限，与旧画布元素仍有对应档。

## 单一来源

```text
stroke-widths.js  STROKE_WIDTH_TIERS / DEFAULT_STROKE_WIDTH / strokeWidthKey()
  ├── style-wheel.js    WIDTH_OPTIONS（样式环、气泡、左岛）
  ├── layout-config.js  DEFAULT_VALUES.strokeWidth（设置取值编辑器）
  ├── tablet-sketch.js  默认档位
  └── main.jsx          initialData.currentItemStrokeWidth
```

禁止在任何 UI 组件里再写死 0.15/0.5/4 这类数值。

## 自由笔量纲校准

Excalidraw renderer 对 freedraw 用 `size = strokeWidth × 4.25`，perfect-freehand 再把
半径压成 `2 × size × sin(π/2 × (0.2 + 0.6p))`。只按 4.25 换算时，正常书写压力下
自由笔仍比图形粗约 1.7 倍（实测 4 档：8px vs 15px @2x）。

改为按「正常书写压力」（整形后 p≈0.8）对齐：`2 × 4.25 × sin(π/2 × 0.68) ≈ 7.4`。
写入 freedraw 时用 `tier ÷ 7.4`；轻压更细、重压更粗，压力依旧控制粗细。
实测 4 档：8px vs 9px @2x；超细档：2px vs 3px（含抗锯齿）。

## 命中判定

浮点换算（`tier ÷ 4.25 × 4.25`）有尾差，`isCurrent` 对 `strokeWidth` 改为
容差比较 `|raw - key| < 0.005`，其余类别仍用严格相等。

## 迁移

`normalizeLayout` 里把历史出厂集合（三档 1/2/4 与旧六档 0.15/0.3/0.5/1/2/4）
识别为默认配置，直接替换为新六档；用户自定义过的档位保留原顺序，并补上
新六档中缺失的项。

## 验证

1. UI 回归：六档键为 0.15/0.29/0.56/1.08/2.08/4，发丝写入后读回 0.15。
2. 截图：左岛宽度显示「超细」，样式环六档均分。
3. 旧配置升级：用旧六档写 localStorage 后重载，应变成新六档。
