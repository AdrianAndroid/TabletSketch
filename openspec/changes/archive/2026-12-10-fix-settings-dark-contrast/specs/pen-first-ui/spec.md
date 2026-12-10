# pen-first-ui 变更（fix-settings-dark-contrast）

## 新增 Requirement

### Requirement: 设置面板自身必须随外观模式切换

外观模式生效时，设置面板 SHALL 使用与其他表面相同的主题取值，不得残留浅色卡片或不可读文字。

#### Scenario: 手动深色下的设置卡片

- **WHEN** 系统为浅色而用户选择「深色」
- **THEN** 设置面板卡片、开关轨道、分段按钮选中态 MUST 使用深色表面
- **AND** 卡片标题与正文 MUST 在深色表面上可读

#### Scenario: 两条深色路径表现一致

- **WHEN** 深色分别由系统外观与手动选择触发
- **THEN** 设置面板的同一控件 MUST 呈现相同颜色
- **AND** 取值 MUST 来源同一组主题变量，不得各写一份