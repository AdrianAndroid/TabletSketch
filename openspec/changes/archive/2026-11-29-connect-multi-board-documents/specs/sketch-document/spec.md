# sketch-document 变更增量（connect-multi-board-documents）

## 新增需求

### Requirement: 画布文档由主进程统一持有

应用 SHALL 在 Electron 主进程维护画布索引与每画布独立场景，作为多画布的唯一权威；renderer 的两套入口 MUST 共用同一份数据。

#### Scenario: 文档落点与原子写入

- **WHEN** 画布列表或画布场景被写入
- **THEN** 应用 MUST 把索引与场景写到 `app.getPath("userData")/boards/` 下
- **AND** 每次写入 MUST 先写临时文件再原子替换
- **AND** 场景 MUST 以 renderer `serializeAsJSON` 产出的字符串原样保存，主进程 MUST NOT 解析其结构

#### Scenario: 两套入口一致

- **WHEN** 用户从浮岛画布面板或左上角原生画布按钮新建 / 切换 / 重命名 / 删除画布
- **THEN** 两侧 MUST 调用同一组 `ts:boards:*` 通道
- **AND** 任一侧操作成功后 MUST 通知两侧刷新，显示同一份列表与当前画布
- **AND** MUST NOT 存在只改 localStorage 名称、不改变实际场景的伪切换

### Requirement: 切换画布先落盘再加载

应用 SHALL 在切换 / 新建 / 删除画布前先把当前场景落盘，成功后才加载目标场景。

#### Scenario: 切换保留两边内容

- **WHEN** 用户在画布 A 画了内容后切换到画布 B，再切回 A
- **THEN** 切换到 B 前 MUST 把 A 的场景原子写入 A 的文件
- **AND** B MUST 加载自己的场景与视口
- **AND** 切回 A 时 MUST 恢复 A 的场景

#### Scenario: 失败不切换

- **WHEN** 落盘或读取目标场景失败
- **THEN** 应用 MUST 返回错误、保持当前画布不变、给出提示
- **AND** MUST NOT 用空白场景覆盖原画布

### Requirement: 场景自动保存

应用 SHALL 在场景变化后自动保存，不依赖用户手动点保存。

#### Scenario: 防抖保存

- **WHEN** Excalidraw 场景发生变化
- **THEN** 应用 MUST 在约 1 秒防抖后把当前场景写入当前画布文件
- **AND** 新变化 MUST 重置防抖计时

#### Scenario: 切换前 flush

- **WHEN** 自动保存计时未到就发生切换 / 新建 / 删除 / 关闭窗口
- **THEN** 应用 MUST 立即取消计时并同步提交当前场景
- **AND** MUST NOT 让旧计时器把新画布场景写回旧画布

### Requirement: 旧数据迁移

应用 SHALL 在首次启动新文档层时迁移旧画布条目，不丢用户已有内容。

#### Scenario: 空壳条目迁移

- **WHEN** `index.json` 不存在且 renderer 传入旧 `localStorage["tablet.boards"]` 的条目作为 seed
- **THEN** 应用 MUST 逐条建立画布（名称保留、元素数为 0）
- **AND** 若同时传入当前场景，MUST 写入第一张画布，保住内存中已有的笔迹

#### Scenario: 幂等初始化

- **WHEN** `index.json` 已存在
- **THEN** 应用 MUST 直接加载，MUST NOT 用 seed 覆盖任何已有画布或场景
