# 设计：Apple Silicon 分发包

## 为什么 ad-hoc

对方机器没有 `MacAppControlDeck Self-Signed` 证书，用本机证书签名在对方机器上
同样“未知开发者”，却多一层信任链问题；TCC「输入监控」按代码身份匹配，证书
身份在对方机器不可用。因此分发包用 ad-hoc：

- `codesign --force --deep --sign -`，HID 采集器也单独签（否则板载键拿不到输入监控）。
- 代价：重装/覆盖后 TCC 授权可能需重新勾选（cdhash 身份变化）。

本机日常安装仍然强制固定证书身份，`sign-app.sh` 只有在显式 `TS_ALLOW_ADHOC=1`
时才走 ad-hoc，并跳过稳定身份校验。

## 包结构

```text
TabletSketch-YYYYMMDD-arm64.dmg
├── TabletSketch.app
├── Applications -> /Applications
└── 安装说明.txt   # 放行未知开发者、授予输入监控、设备要求、数据目录
```

## 校验

1. `lipo -archs` 确认主程序与 HID 都是 arm64。
2. `codesign --verify --deep --strict` 通过。
3. `hdiutil verify`、`unzip -tq` 通过。
