# 笔宽档位向更细方向扩展

## 问题

样式环 / 气泡 / 设置里的笔宽只有三档（细 1 / 中 2 / 粗 4），最细的「细」在真机上仍然明显偏粗，写小字、做细线稿时不够用。Excalidraw 的 freehand 线宽为 `strokeWidth × 4.25` 且对 `strokeWidth` 没有下限校验，因此小于 1 的档位可以真正画出更细的线；压力整形是比例因子，会把所有档位等比缩放，不会把细档撑回原样。

## 目标

- 在最细方向增加三档，共六档：发丝 0.15 / 极细 0.3 / 超细 0.5 / 细 1 / 中 2 / 粗 4。原有「细/中/粗」三个档位的数值与标签保持不变，语义不漂移。
- 样式环、笔尖气泡、设置里的取值编辑器三处档位一致。
- 已保存出厂三档配置的用户升级到六档；用户自定义过的档位保留，不被覆盖。
- 六档时样式环每档 60°、弧长约 141px，笔尖仍能稳定命中；气泡里六个按钮排得下。

## 非目标

- 不改压力整形曲线（`shapePressure` / `PRESSURE_FLOOR`），不改采样、派发、坐标映射。
- 不改笔的语义与输入分层规则，不改鼠标模拟层。
- 不引入滑动条或连续取值，保持「档位按钮整块可点中」的笔优先原则。
- 不改变已有笔迹的显示（只影响新落笔与新选中的样式应用）。

## 影响

- `Web/sketch/src/tablet/style-wheel.js`：`WIDTH_OPTIONS` 扩展为六档（回退预设）。
- `Web/sketch/src/tablet/layout-config.js`：`DEFAULT_VALUES.strokeWidth` 扩展为六档；`normalizeLayout` 增加旧三档配置的平滑升级。
- `Web/sketch/src/tablet/StyleBubble.jsx`：`STROKE_WIDTHS` 扩展为六档。
- `Tools/ui-test/main.js`：新增档位数量、取值写入、旧配置迁移的回归。
- `openspec/specs/pen-first-ui/spec.md`：补笔宽档位与迁移条款。
