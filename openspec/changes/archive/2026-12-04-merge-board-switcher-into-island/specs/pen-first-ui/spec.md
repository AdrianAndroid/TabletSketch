# pen-first-ui 变更（merge-board-switcher-into-island）

## MODIFIED Requirements

### Requirement: 画布下拉

应用 SHALL 只提供一处画布切换入口，并把画布的增、删、改名收在同一面板里。

#### Scenario: 打开

- **WHEN** 用户单击浮岛中的「画布」格
- **THEN** MUST 展开画布面板
- **AND** MUST NOT 再存在画布左上角的悬浮切换胶囊

#### Scenario: 列表项

- **WHEN** 面板渲染
- **THEN** 每项 MUST 显示名称、元素数、修改时间
- **AND** 当前画布 MUST 有勾选态
- **AND** 每项 MUST 提供行内「重命名」「删除」操作
- **AND** 列表底部 MUST 有「+ 新建画布」

#### Scenario: 重命名与删除

- **WHEN** 用户点某一行的重命名
- **THEN** 该行 MUST 原地变为输入框，保存后列表与顶部条同步
- **WHEN** 用户点某一行的删除
- **THEN** MUST 在该行内二次确认后才删除

#### Scenario: 顶部条

- **WHEN** 顶部条显示当前画布名
- **THEN** 该名称 MUST 仅作状态显示，不再作为第二处切换入口
