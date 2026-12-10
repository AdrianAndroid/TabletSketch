# pen-first-ui 变更（fix-tool-state-desync）

## 新增 Requirement

### Requirement: 工具切换后界面与画布必须一致

点击工具按钮后，界面显示的工具 SHALL 与画布实际生效的工具一致。

#### Scenario: 切换成功

- **WHEN** 点击「矩形」
- **THEN** 顶栏徽标与浮岛高亮 MUST 显示矩形
- **AND** 画布拖拽 MUST 产生矩形，不得平移画布

#### Scenario: 切换未生效

- **WHEN** 画布实际工具与目标不一致
- **THEN** 系统 MUST 重设一次目标工具
- **AND** 若仍不一致，界面 MUST 显示画布的真实工具，而不是目标工具

#### Scenario: 工具失效的判定依据

- **WHEN** 画布处于任何工具下
- **THEN** 拖拽空白区域的行为 MUST 与该工具语义一致：矩形产生矩形、笔产生笔迹、选择产生框选或选中
- **AND** MUST NOT 出现"所有工具都表现为平移"的状态