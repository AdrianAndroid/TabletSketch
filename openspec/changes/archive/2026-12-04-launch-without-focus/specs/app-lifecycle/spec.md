# app-lifecycle 变更（launch-without-focus）

## 新增 Requirement

### Requirement: 启动不抢焦点

应用 SHALL 在自动启动时让位给当前前台应用，只在用户主动点入口时才激活自身。

#### Scenario: 启动不抢焦点

- **WHEN** 应用启动或重启时用户正在使用别的应用
- **THEN** 画板窗口 MUST 出现
- **AND** MUST NOT 抢占键盘焦点
- **AND** MUST NOT 改变当前前台应用

#### Scenario: 显式入口仍抢焦点

- **WHEN** 用户点击状态栏图标、点击 Dock 图标或在 `Command+Tab` 中选回应用
- **THEN** 应用 MUST 正常激活并聚焦画板窗口
