# app-lifecycle 变更（add-status-bar-icon）

## 新增 Requirement

### Requirement: 状态栏图标

应用 SHALL 在菜单栏常驻状态栏图标，作为打开画板的稳定入口。

#### Scenario: 常驻图标

- **WHEN** 应用启动完成
- **THEN** 菜单栏 MUST 出现 TabletSketch 状态栏图标
- **AND** 图标 MUST 为模板图，跟随系统深浅色自动反色

#### Scenario: 左键单击图标

- **WHEN** 用户左键单击状态栏图标
- **THEN** MUST 激活已有画板窗口（最小化则先还原）
- **AND** 没有窗口时 MUST 新建画板窗口
- **AND** MUST NOT 创建第二个 HID 采集器

#### Scenario: 右键菜单

- **WHEN** 用户右键单击状态栏图标
- **THEN** 菜单 MUST 包含「打开画板」「打开草图文件夹」「退出 TabletSketch」
- **AND** 「退出」MUST 先 flush 当前画布再退出

#### Scenario: 关窗后驻留

- **WHEN** 用户关闭最后一个画板窗口
- **THEN** 应用 MUST 继续驻留菜单栏与 Dock
- **AND** 关闭前 MUST 先 flush 当前画布，不得丢失防抖中的最后一笔
- **AND** HID 采集器 MUST 停止
- **AND** 再次点击状态栏图标 MUST 重新打开窗口并恢复手写板

## 修改 Requirement: 单实例与资源释放

#### Scenario: 窗口关闭

- **WHEN** 画板窗口关闭
- **THEN** HID reader MUST 停止
- **AND** WebView MUST 释放或停止计时器
- **AND** 不得继续占用设备或 CPU
- **AND** 应用 MUST NOT 因此退出（状态栏入口保留）
