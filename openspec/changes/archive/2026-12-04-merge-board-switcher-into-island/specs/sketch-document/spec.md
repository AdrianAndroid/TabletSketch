# sketch-document 变更（merge-board-switcher-into-island）

## MODIFIED Requirements

### Requirement: 画布文档由主进程统一持有

应用 SHALL 在 Electron 主进程维护画布索引与每画布独立场景，作为多画布的唯一权威；renderer 的画布面板 MUST 共用同一份数据。

#### Scenario: 同一份数据

- **WHEN** 画布列表或画布场景被写入
- **THEN** 画布面板 MUST 立刻显示最新列表与当前画布

#### Scenario: 单一入口

- **WHEN** 用户切换 / 新建 / 重命名 / 删除画布
- **THEN** MUST 全部在浮岛「画布」面板内完成
- **AND** 操作成功后 MUST 刷新顶部条与面板
