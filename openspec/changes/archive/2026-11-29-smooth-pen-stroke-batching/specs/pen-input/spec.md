## ADDED Requirements

### Requirement: 笔迹按帧合并派发

手写笔的连续采样 SHALL 在渲染帧边界批量派发到画布，使屏幕刷新与笔迹更新节奏对齐，且不得丢弃采样点。

#### Scenario: 同帧多点合并

- **WHEN** 一个渲染帧内到达多个 `changed` 笔报告
- **THEN** 应用 MUST 把这些报告的 PointerEvent 放入队列，在同一个 `requestAnimationFrame` 回调里按到达顺序派发
- **AND** 每个报告 MUST 产生一个 PointerEvent，不得合并坐标或丢弃中间点
- **AND** 派发的坐标、压力、工具 MUST 与逐报告派发时一致

#### Scenario: 起笔与收笔即时

- **WHEN** 收到 `began` 或 `ended` 笔报告
- **THEN** 应用 MUST 立即派发对应 PointerEvent，不延迟到下一帧
- **AND** 派发前 MUST 先 flush 队列中尚未派发的 changed，保证事件顺序与报告顺序一致

#### Scenario: 队列积压

- **WHEN** 队列中的待派发点数达到 512
- **THEN** 应用 MUST 立即同步 flush，防止后台标签页恢复时无限积压

#### Scenario: 命中 UI 的笔报告

- **WHEN** 笔报告命中自绘 UI（`[data-ts-ui]`）
- **THEN** MUST 走原有的一次性点击路径，不进入笔迹批量队列

#### Scenario: 鼠标路径不受影响

- **WHEN** 鼠标模拟笔在画布上移动
- **THEN** PointerEvent MUST 保持逐事件派发，不进入笔迹批量队列
- **AND** 鼠标输入的响应与行为 MUST 保持不变

#### Scenario: 笔迹语义不变

- **WHEN** 采用按帧合并派发
- **THEN** 压力整形、坐标映射、命中判定、工具切换、输入分层规则 MUST 保持不变
- **AND** 手写笔与鼠标的行为差异 MUST 继续以手写笔为准
