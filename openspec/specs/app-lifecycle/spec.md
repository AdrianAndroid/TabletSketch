# app-lifecycle · 稳定规格

> 合并自 `bootstrap-tablet-sketch` → `add-status-bar-icon` → `launch-without-focus` → `background-launch-on-restart`。冲突处以后写的为准。

## Purpose

定义 TabletSketch 的启动流程、主窗口、输入监控权限、单实例约束、资源释放时机，以及没有手写板时鼠标输入的可用性边界。

## Requirements

### Requirement: 独立应用

TabletSketch SHALL 作为独立 macOS 应用运行，不依赖 MacAppControlDeck。

#### Scenario: 独立启动

- **WHEN** 用户打开 TabletSketch.app
- **THEN** 应用 MUST 不要求安装或运行 MacAppControlDeck
- **AND** MUST NOT 读取主项目的 `UserDefaults`、端口、按钮配置
- **AND** MUST 使用自己的 Bundle ID `com.zhaojian.TabletSketch`

#### Scenario: 独立数据

- **WHEN** 应用写入数据
- **THEN** MUST 只写 `~/Pictures/TabletSketch` 与 `~/Library/Application Support/TabletSketch`
- **AND** MUST NOT 写 `~/Pictures/MacAppControlDeck` 或主项目配置目录

#### Scenario: 主项目不受影响

- **WHEN** TabletSketch 运行或崩溃
- **THEN** MacAppControlDeck 的 UI 草图、按钮、HTTP 服务 MUST 不受影响
- **AND** 不得占用主项目端口或共享 WebView

#### Scenario: 安装

- **WHEN** 安装 TabletSketch
- **THEN** MUST 放到 `~/Applications` 或 `/Applications`
- **AND** MUST NOT 要求安装 XP-Pen 官方驱动或 KEXT

#### Scenario: 安装到其它机器

- **WHEN** 使用分发包安装
- **THEN** 不得依赖产包机器的自签证书
- **AND** 「输入监控」授权 MUST 由使用者在目标机器手动授予

### Requirement: 入口与窗口

应用 SHALL 提供明确的打开入口，并保持窗口生命周期可预期。

#### Scenario: 首次启动

- **WHEN** 用户首次打开应用
- **THEN** MUST 直接显示画板窗口
- **AND** MUST NOT 要求先配置或先看设置

#### Scenario: 菜单栏入口

- **WHEN** 应用常驻菜单栏
- **THEN** 状态栏菜单 MUST 包含「打开画板」
- **AND** 点击后 MUST 激活已有窗口或新建窗口

#### Scenario: 关闭窗口

- **WHEN** 用户点击红叉或 `Command+W`
- **THEN** 窗口 MUST 关闭，应用 SHOULD 继续驻留菜单栏（可在设置改为关闭即退出）
- **AND** `Command+Q` MUST 退出应用

#### Scenario: 重复启动

- **WHEN** 用户在应用已运行时再次打开
- **THEN** MUST 激活已有实例
- **AND** MUST NOT 创建第二个 HID reader 或第二个画布窗口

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

### Requirement: Apple Silicon 分发安装包

项目 SHALL 提供脚本产出自包含的 Apple Silicon 安装包，用于安装到没有本机签名证书的其它 Mac。

#### Scenario: 一键产包

- **WHEN** 维护者执行 `Scripts/make-dist.sh`
- **THEN** MUST 产出 `dist/TabletSketch-<日期>-arm64.dmg`、同名 `.zip` 与 `.sha256`
- **AND** DMG MUST 同时包含 `TabletSketch.app`、`Applications` 快捷方式与《安装说明.txt》

#### Scenario: 架构与签名

- **WHEN** 产包
- **THEN** 主程序与 `tablet-sketch-hid` MUST 均为 arm64
- **AND** 必须通过 `codesign --verify --deep --strict`
- **AND** 分发包 MUST 使用 ad-hoc 签名，本机安装 MUST 仍使用固定证书身份

#### Scenario: 目标机器首次安装

- **WHEN** 用户在另一台 Mac 上打开安装包
- **THEN** 安装说明 MUST 告知：未知开发者放行方式、输入监控授权、设备要求与数据目录
- **AND** 未授予输入监控时 MUST 仍可用鼠标模式

### Requirement: 模式与无设备回退

应用 SHALL 在没有手写板时仍可用鼠标作为虚拟笔，且不引入鼠标/手写板模式切换。

#### Scenario: 无设备启动

- **WHEN** 启动时未检测到 Deco 640
- **THEN** 鼠标输入 MUST 可用
- **AND** MUST NOT 初始化 HID 或弹输入监控权限
- **AND** 画板 MUST 可正常用鼠标绘制
- **AND** MUST NOT 要求用户切换模式

#### Scenario: 运行中拔掉设备

- **WHEN** 手写板在运行中断开
- **THEN** 应用 MUST 停止读取并显示一次「设备已断开」
- **AND** 鼠标输入 MUST 仍然可用
- **AND** MUST NOT 崩溃或卡死

#### Scenario: 重新连接

- **WHEN** 设备重新连接
- **THEN** 应用 MAY 提示「手写板已连接」
- **AND** MUST NOT 抢占或中断当前鼠标输入

### Requirement: 权限

应用 SHALL 只在需要读取手写板时请求输入监控权限，并尊重拒绝。

#### Scenario: 首次连接手写板

- **WHEN** 应用检测到 Deco 640 且需要读取 HID
- **THEN** 应用 MAY 请求输入监控权限
- **AND** MUST 说明用途
- **AND** 不得在启动时无条件请求

#### Scenario: 权限被拒

- **WHEN** 权限被拒绝
- **THEN** 应用 MUST 继续用鼠标作为虚拟笔
- **AND** MUST 提供「打开系统设置」入口
- **AND** MUST NOT 反复弹窗

#### Scenario: 权限已授权

- **WHEN** 权限已授权且设备存在
- **THEN** 应用 MUST 正常读取 HID
- **AND** 不得额外请求辅助功能/屏幕录制/自动化权限

### Requirement: 单实例与资源释放

应用 SHALL 保证同一时间只有一个输入读取器和一份画布运行时。

#### Scenario: 窗口关闭

- **WHEN** 画板窗口关闭
- **THEN** HID reader MUST 停止
- **AND** WebView MUST 释放或停止计时器
- **AND** 不得继续占用设备或 CPU
- **AND** 应用 MUST NOT 因此退出（状态栏入口保留）

#### Scenario: 应用退出

- **WHEN** 用户 `Command+Q`
- **THEN** 应用 MUST 先 flush 当前画布
- **AND** 停止 HID、关闭 WebView、保存按键状态
- **AND** 退出后状态栏图标 MUST 消失

### Requirement: 可回退的实验性功能

手写板能力 SHALL 失败时自动回退，用户无需切换模式。

#### Scenario: HID 不可用

- **WHEN** HID 初始化失败或压感注入失败
- **THEN** 应用 MUST 保留画布可用
- **AND** 鼠标输入 MUST 继续可用
- **AND** 必须按固定压力回退线宽，不阻塞启动

#### Scenario: 设备断开

- **WHEN** 设备在运行中断开
- **THEN** 应用 MUST 停止读取 HID
- **AND** 画布与文件 MUST 不受影响
- **AND** 鼠标输入 MUST 继续可用
