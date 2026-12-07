# 变更：Apple Silicon 分发安装包

## 问题

现在只有本机安装脚本（固定证书签名 + 覆盖到 /Applications）。用户要装到另一台 Mac，
本机自签证书在对方机器上不受信，直接拷 App 会被 Gatekeeper 拦下；也没有打包脚本。

## 目标

`Scripts/make-dist.sh` 一键产出 Apple Silicon 安装包：

- `dist/TabletSketch-<日期>-arm64.dmg`（含拖拽安装说明与 Applications 快捷方式）
- 同名 `.zip`（备用）
- `.sha256` 校验文件
- 产物使用 ad-hoc 签名，并在脚本内校验 HID 采集器与 Electron 都是 arm64

## 能力

`app-lifecycle`

## 影响

- `Scripts/make-dist.sh`（新增）
- `Scripts/sign-app.sh`：`TS_ALLOW_ADHOC=1` 时跳过「稳定证书身份」校验（分发专用，本机安装仍禁止 ad-hoc）
- README：新增「装到另一台 Mac」说明
- `.gitignore` 已忽略 `*.dmg/*.zip`

## 非目标

- 不做 Developer ID 签名与公证（需要 Apple 开发者账号），首次打开仍需手动放行。
- 不产出 Intel（x86_64）版本；本机与 Electron 依赖都是 arm64。
