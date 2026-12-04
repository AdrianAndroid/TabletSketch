# pen-first-ui 变更（pick-under-pointer-always）

## MODIFIED Requirements

### Requirement: 样式环按指针位置拾取图元

应用 SHALL 在每次呼出样式环时先按当前指针位置拾取图元：命中谁就改选谁；指针下没有图元时保持原选区。鼠标右键与笔侧键 1 行为一致。

#### Scenario: 指针下有图元

- **WHEN** 指针位置落在一个图元上（无论此前是否已有选中）
- **THEN** 应用 MUST 改选该图元
- **AND** 样式环 MUST 立即打开，样式取值 MUST 来自新选中的图元
- **AND** 当前工具 MUST 在打开后恢复为拾取前的工具

#### Scenario: 指针下无图元

- **WHEN** 指针位置没有命中任何图元
- **THEN** 应用 MUST 恢复调用前的选区，样式环 MUST 作用于原选区
- **AND** 若原本没有选中，MUST 提示「指针下没有图形，先选中图形」，样式环 MUST NOT 打开

#### Scenario: 笔已离板

- **WHEN** 笔已离开感应区且用户按下侧键 1
- **THEN** 应用 MUST NOT 按最后落点自动选中
- **AND** 已有选中时样式环 MUST 作用于现有选区，无选中时 MUST 提示

#### Scenario: 指针压在自绘 UI 上

- **WHEN** 指针位置落在浮岛、面板、板载键条或设置窗等自绘 UI 上
- **THEN** 应用 MUST NOT 拾取 UI 下方的图元
- **AND** 行为与「指针下无图元」一致
