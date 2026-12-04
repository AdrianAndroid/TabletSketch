# pen-first-ui 变更（add-theme-switch）

## MODIFIED Requirements

### Requirement: 跟随系统深浅色

应用 SHALL 提供 跟随系统 / 浅色 / 深色 三种外观模式，默认跟随系统，手动选择 MUST 能覆盖系统外观。

#### Scenario: 外观设置入口

- **WHEN** 用户打开 设置 → 应用 → 外观
- **THEN** MUST 看到三个选项：跟随系统 / 浅色 / 深色
- **AND** 当前模式 MUST 高亮

#### Scenario: 立即生效与持久化

- **WHEN** 用户选择浅色或深色
- **THEN** 界面 MUST 立即切换，无需重启
- **AND** 选择 MUST 保存到 `localStorage["tablet.theme.mode"]`
- **AND** 重启后 MUST 保持该选择

#### Scenario: 覆盖系统外观

- **WHEN** 系统是深色而用户选择浅色（或反之）
- **THEN** 界面 MUST 按用户选择显示
- **AND** `html[data-theme]` MUST 与生效主题一致

#### Scenario: 跟随系统

- **WHEN** 用户选择跟随系统并在系统里切换外观
- **THEN** 界面 MUST 实时跟随
