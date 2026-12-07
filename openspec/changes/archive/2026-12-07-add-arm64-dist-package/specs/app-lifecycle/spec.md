# app-lifecycle 变更（add-arm64-dist-package）

## 新增 Requirement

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

## MODIFIED Requirements

### Requirement: 独立 App 与入口

#### Scenario: 安装

- **WHEN** 安装 TabletSketch
- **THEN** MUST 放到 `~/Applications` 或 `/Applications`
- **AND** MUST NOT 要求安装 XP-Pen 官方驱动或 KEXT

#### Scenario: 安装到其它机器

- **WHEN** 使用分发包安装
- **THEN** 不得依赖产包机器的自签证书
- **AND** 「输入监控」授权 MUST 由使用者在目标机器手动授予
