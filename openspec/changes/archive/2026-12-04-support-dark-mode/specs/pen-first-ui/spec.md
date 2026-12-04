# pen-first-ui 变更（support-dark-mode）

## 新增 Requirement

### Requirement: 跟随系统深浅色

应用 SHALL 跟随系统外观，界面各层不得出现「暗 chrome + 亮板面」的割裂配色。

#### Scenario: 深色系统下的板面

- **WHEN** 系统外观为深色
- **THEN** 页面、按键带、手写区、键卡、浮岛、面板、读数板 MUST 全部为深色表面
- **AND** 画布 MUST 以 Excalidraw 深色主题渲染
- **AND** 文字与图标 MUST 在深色表面可读

#### Scenario: 实时切换

- **WHEN** 用户在应用运行时切换系统外观
- **THEN** 界面 MUST 立即跟随，无需重启

#### Scenario: 浅色不受影响

- **WHEN** 系统外观为浅色
- **THEN** 配色 MUST 与既有浅色版本一致

#### Scenario: 画布底色语义

- **WHEN** 深色主题生效
- **THEN** `viewBackgroundColor` MUST 保持浅色值，由 Excalidraw 的深色滤镜负责显示反转
