# app-lifecycle 变更（background-launch-on-restart）

## MODIFIED Requirements

### Requirement: 启动不抢焦点

应用 SHALL 在自动启动与重启时让位给当前前台应用，只在用户主动点入口时才激活自身。

#### Scenario: 启动不抢焦点

- **WHEN** 应用由脚本或自动流程启动（`open -g`）且用户正在使用别的应用
- **THEN** 画板窗口 MUST 出现
- **AND** MUST NOT 抢占键盘焦点
- **AND** MUST NOT 改变当前前台应用

#### Scenario: 窗口不抢焦点

- **WHEN** 应用以任何方式被拉起
- **THEN** 窗口 MUST 以 `showInactive()` 显示
- **AND** MUST NOT 主动 `focus()`

#### Scenario: 显式入口仍抢焦点

- **WHEN** 用户点击状态栏图标、点击 Dock 图标、双击应用或从 `Command+Tab` 选回
- **THEN** 应用 MUST 正常激活并聚焦画板窗口
