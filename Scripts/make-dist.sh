#!/bin/bash
# 生成可分发的 macOS 安装包（仅 Apple Silicon）。
# 用法：Scripts/make-dist.sh
#
# 产物：dist/TabletSketch-<日期>-arm64.dmg 与同名 .zip，含安装说明。
# 默认 ad-hoc 签名：目标机器没有本机自签证书；首次打开需在系统设置里放行，
# 并手动授予「输入监控」。本机日常安装请继续用 Scripts/install-local.sh。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ARCH="$(uname -m)"
[[ "$ARCH" == "arm64" ]] || { echo "错误：当前机器是 $ARCH，本包只产出 Apple Silicon（arm64）版本。"; exit 1; }

HID_ARCH="$(lipo -archs .build/release/tablet-sketch-hid 2>/dev/null || true)"
ELECTRON_ARCH="$(lipo -archs Web/app/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron 2>/dev/null || true)"
[[ "$HID_ARCH" == *arm64* ]] || { echo "错误：HID 采集器不是 arm64（$HID_ARCH），先 swift build -c release"; exit 1; }
[[ "$ELECTRON_ARCH" == *arm64* ]] || { echo "错误：Electron 不是 arm64（$ELECTRON_ARCH）"; exit 1; }

echo "1/4 组装 App…"
Scripts/make-app.sh >/dev/null

echo "2/4 ad-hoc 签名（分发用）…"
TS_ALLOW_ADHOC=1 Scripts/sign-app.sh Build/TabletSketch.app >/dev/null
codesign --verify --deep --strict Build/TabletSketch.app
lipo -archs Build/TabletSketch.app/Contents/MacOS/TabletSketch

STAMP="$(date +%Y%m%d)"
OUT="$ROOT/dist"
STAGE="$ROOT/Build/dmg-stage"
mkdir -p "$OUT"
rm -rf "$STAGE"
mkdir -p "$STAGE"
cp -R Build/TabletSketch.app "$STAGE/TabletSketch.app"
ln -s /Applications "$STAGE/Applications"
cat > "$STAGE/安装说明.txt" <<'TXT'
TabletSketch（Apple Silicon）

安装：
1. 把 TabletSketch.app 拖到 Applications。
2. 首次打开若提示「无法验证开发者」：系统设置 → 隐私与安全性 → 仍要打开；
   或在终端执行：xattr -dr com.apple.quarantine /Applications/TabletSketch.app
3. 首次运行会要求「输入监控」权限（系统设置 → 隐私与安全性 → 输入监控）。
   板载键与笔侧键依赖该权限；不给也能用鼠标模式。
4. 需要 XP-Pen Deco 640（VID 0x28bd / PID 0x2904）。没插板子会自动回退鼠标模式。

说明：
- 未使用 Developer ID，未公证，属于本地构建分发，macOS 会提示未知开发者。
- 重装/覆盖本 App 后「输入监控」可能需重新勾选（ad-hoc 签名按 cdhash 识别）。
- 画板默认保存到 ~/Pictures/TabletSketch/Sketches。
TXT

echo "3/4 生成 DMG 与 ZIP…"
rm -f "$OUT/TabletSketch-$STAMP-arm64.dmg" "$OUT/TabletSketch-$STAMP-arm64.zip"
hdiutil create -volname "TabletSketch" -srcfolder "$STAGE" -ov -format UDZO \
  "$OUT/TabletSketch-$STAMP-arm64.dmg" >/dev/null
ditto -c -k --sequesterRsrc --keepParent Build/TabletSketch.app \
  "$OUT/TabletSketch-$STAMP-arm64.zip"

echo "4/4 校验…"
hdiutil verify "$OUT/TabletSketch-$STAMP-arm64.dmg" >/dev/null
unzip -tq "$OUT/TabletSketch-$STAMP-arm64.zip" >/dev/null
shasum -a 256 "$OUT/TabletSketch-$STAMP-arm64.dmg" "$OUT/TabletSketch-$STAMP-arm64.zip" > "$OUT/TabletSketch-$STAMP-arm64.sha256"

echo
echo "完成："
ls -lh "$OUT"/TabletSketch-"$STAMP"-arm64.*
cat "$OUT/TabletSketch-$STAMP-arm64.sha256"
