# 设计：笔迹按帧合并派发

## 分层不变

沿用 `optimize-input-render-performance` 的分层结论：

- **笔迹链路**：每个采样点都必须落到画布，不能丢、不能降频。本次只改派发时机（何时派发），不改派发内容（派发哪些点、什么坐标、什么压力）。
- **呈现层**：光标直写 DOM、读数板 rAF 合并，本次不动。

## 现状：逐报告即时派发

`applyHidEvent` 对每个 `ts:hid` 报告同步完成：

1. 坐标映射（rect 已缓存）
2. 派发 `tablet:penpos`（光标 + 读数，已直写 / rAF）
3. `elementFromPoint` 命中判定
4. 对画布派发一个 PointerEvent（down / move / up）

问题在第 4 步：板子 200Hz+ 时，一帧（16.7ms）内会来 3–4 个报告，每个都立刻派发一次 PointerEvent。Excalidraw 的 pointermove 处理会更新正在画的线并触发重绘，一帧内多次 setState / 重绘，节奏与屏幕刷新不对齐，体感发涩。

## 改法：rAF 批量队列

在 `tablet-sketch.js` 加一个笔迹派发队列，只作用于 `source === "pen"` 且 `ph` 为 `changed` 的报告：

- `ts:hid` 收到笔报告后，仍同步完成坐标映射、`tablet:penpos`、命中判定（这些是「笔在哪」的即时反馈，不能延迟）。
- 命中画布的 `changed` 不立即 dispatch，而是把已经算好的 `PointerEvent` 放进队列。
- 用单个 `requestAnimationFrame` 在帧边界一次性派发队列里的所有 PointerEvent，然后清空。
- `began` / `ended` 不进队列，保持即时派发——落笔和收笔的响应不能被延迟一帧。

这样一帧内最多一次批量 dispatch，Excalidraw 在同一 JS 任务里处理多个 pointermove，React 批处理成一次重绘；所有采样点仍按原顺序到达，笔迹不丢点、形状不变。

## 为什么只对 changed 合并

- `began` 决定起笔时刻与起点，延迟一帧会让「点下到出墨」有可感滞后。
- `ended` 决定收笔与抬笔，延迟会让线尾拖尾。
- 中间的 `changed` 才是高频重复部分，也是重绘压力来源；合并它对笔迹形状无影响（点还在，只是同一帧一起到）。

## 序贯保证

队列是 FIFO，`ts:hid` 回调顺序即 HID 报告顺序。rAF flush 按入队顺序派发，不会乱序。`began` 即时派发时若队列非空（上一帧遗留的 changed），先 flush 再派发 began，避免顺序颠倒；`ended` 同理先 flush 队列再派发 ended。

## 失效与边界

- 窗口隐藏 / 标签页后台时 rAF 会暂停，队列可能积压。在 `flush` 里一次派发全部，不丢点；恢复前台后第一帧会补齐。为避免极端积压，队列超过 512 点时强制同步 flush。
- `drawing` 状态仍由 `makePointerEvent` 的 down/up 维护，批量只含 move，不影响 down/up 配对。
- UI 命中（笔落在自绘控件上）走 `isChrome` 分支，那是一次性点击，不进笔迹队列。

## 验证

- 离屏回归 `Tools/ui-test/main.js` 全绿（当前 192 项）。
- 新增：一帧内注入 4 个 changed，画布收到的点数 = 4、顺序一致、坐标压力正确；began/ended 即时；鼠标路径逐点派发不变。
- 真机（XP-Pen Deco 640）：签名安装启动后，用户用笔快速运笔确认发涩是否改善、有无丢点或拖尾。
