# 设计：笔宽档位向更细方向扩展

## 档位取值

六档，从小到大：

| 标签 | strokeWidth | 说明 |
| --- | --- | --- |
| 发丝 | 0.15 | 极细线稿；freehand 实际线宽约 0.64px，真机可能接近看不见，由用户自行取舍 |
| 极细 | 0.3 | 小字与细节 |
| 超细 | 0.5 | 日常细线 |
| 细 | 1 | 原有档位，保持语义 |
| 中 | 2 | 原有档位，保持语义 |
| 粗 | 4 | 原有档位，保持语义 |

`key` 用字符串形式的数值（"0.15" / "0.3" / "0.5" / "1" / "2" / "4"），因为 `style-wheel.js` 的 `isCurrent` 对 `strokeWidth` 走 `String(raw) === option.key` 比较，浮点档位也能稳定命中。

## 为什么能画细线

构建产物中 freehand 的调用为 `size: strokeWidth * 4.25`，`thinning: 0.6`、`smoothing: 0.5`、`streamline: 0.5`。源码与构建产物均没有对 `strokeWidth` 做 `Math.max(1, …)` 之类的下限裁剪，元素类型也只声明为 `number`。所以 0.15 / 0.3 / 0.5 会按同一个公式等比变细。

压力整形 `shapePressure` 返回 0.35~1 的比例因子，作用在 pressure 上，不改变 strokeWidth 本身，因此不会把细档撑粗；这一点在调研时已逐行确认。

## 旧配置迁移

`layout.values` 会被用户自定义，`normalizeLayout` 不能无条件覆盖。规则：

- 取 `base.values.strokeWidth`（新的六档出厂值）与 `raw.values.strokeWidth`（已存配置）比对。
- 若已存配置**恰好是出厂三档**（key 为 "1"/"2"/"4" 且 patch.strokeWidth 为 1/2/4，顺序一致）：替换为新六档，视为默认配置自然升级。
- 否则视为用户自定义：保留用户原有项，并把出厂六档中用户尚未包含的项**按大小顺序补进去**，保证新档位可用但不丢用户改动与顺序。
- 两个分支都要经过现有的 key 去重、patch 对象校验、24 项上限等合法性过滤。

只迁移 `strokeWidth` 一个类别，其它类别不受影响。

## 三处档位的一致性

- `style-wheel.js` 的 `WIDTH_OPTIONS` 是没有配置时的回退预设。
- `layout-config.js` 的 `DEFAULT_VALUES.strokeWidth` 是实际出厂配置，两处数值必须一致。
- `StyleBubble.jsx` 的 `STROKE_WIDTHS` 是气泡的独立常量，也要同步为六档，否则同一支笔在两个入口看到不同档位。

## 布局可行性

- 样式环：`ringRadius(6) = max(240, 180 + 15×6)/2 = 135`，直径 270；每档 60°，外环弧长约 141px，远大于笔尖命中所需。
- 气泡：六个 `.ts-chip`（每个约 40px）+ 5 个 5px 间隔约 265px，加上 32px 标签与 8px 间隔约 305px，在 320px 宽的 `ts-bubble` 内刚好排得下；若溢出，`overflow: hidden` 只裁掉末端，不影响前几档命中。

## 验证要点

- 离屏回归：六档数量、0.15/0.3/0.5 写入 `currentItemStrokeWidth` 与元素 `strokeWidth`、旧三档升级、自定义项保留。
- 真机：发丝档是否看得见、六档环的笔尖命中、气泡六个按钮是否可点。
