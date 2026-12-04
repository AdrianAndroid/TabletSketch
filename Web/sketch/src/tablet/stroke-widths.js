// 线宽档位的唯一事实来源。
//
// 七档从发丝 0.15 到最粗 7.72，等比排列（相邻档比值 ≈1.93），视觉上每跳一档
// 粗细变化接近，不出现「前三档看起来一样、最后一档突然很粗」。
// 档位语义：以「中」为基准，向下三档（细/超细/极细）、向上两档（粗/最粗）。
// 样式环、笔尖气泡、设置里的取值编辑器、默认画笔宽度都从这里取，禁止各处硬编码。
//
// 注意：这是「图形语义」的线宽。自由笔（freedraw）在 Excalidraw 里按
// `strokeWidth × 4.25` 渲染，写入元素时由 tablet-sketch.js 换算成自身量纲。

export const STROKE_WIDTH_TIERS = [
  { value: 0.15, label: "发丝" },
  { value: 0.29, label: "极细" },
  { value: 0.56, label: "超细" },
  { value: 1.08, label: "细" },
  { value: 2.08, label: "中" },
  { value: 4, label: "粗" },
  { value: 7.72, label: "最粗" }
];

/** 新启动默认线宽：超细。 */
export const DEFAULT_STROKE_WIDTH = 0.56;

/** 数值 → 稳定的键（0.15 / 4 这种，去掉多余小数）。 */
export function strokeWidthKey(value) {
  return String(Number(value));
}
