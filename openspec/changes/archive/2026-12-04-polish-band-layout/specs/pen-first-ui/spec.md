# pen-first-ui 变更（polish-band-layout）

## MODIFIED Requirements

### Requirement: 窗口即板面

TabletSketch SHALL 在手写板模式下把窗口做成「一块板子」，而不是在画布上叠一层桌面软件 chrome。

#### Scenario: 窗口形态

- **WHEN** 进入手写板模式
- **THEN** 窗口 MUST 为无标题栏单窗口
- **AND** 窗口宽高比 MUST 锁定为 Deco 640 有效区比例（160:90，约 1.778:1）
- **AND** 窗口 MUST 可缩放，但比例 MUST 不变
- **AND** 窗口内 MUST 只存在三类 UI：顶部拖动条、右侧浮岛、笔尖样式气泡
- **AND** 其余区域 MUST 全部交给画布

#### Scenario: 禁止出现的布局

- **WHEN** 手写板模式已激活
- **THEN** MUST NOT 出现左侧工具轨
- **AND** MUST NOT 出现右侧常驻属性抽屉
- **AND** MUST NOT 出现底部固定工具条
- **AND** MUST NOT 出现汉堡菜单、缩放条、右下帮助按钮等原生 Excalidraw chrome

#### Scenario: 首次启动

- **WHEN** 用户首次启动应用
- **THEN** 窗口 MUST 直接可用，不要求先打开设置
- **AND** 菜单栏 MUST 提供「打开 TabletSketch」入口

#### Scenario: 按键带留白

- **WHEN** 窗口显示按键带
- **THEN** 键卡顶边 MUST 与窗口顶边保持至少 36pt 间距
- **AND** 键卡 MUST NOT 与红绿灯、画布名文字在视觉上贴边
- **AND** 按键带总高 MUST NOT 超过 76pt，保持紧凑
