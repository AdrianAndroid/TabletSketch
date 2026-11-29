#!/usr/bin/env bash
# 把 README 使用的截图同步到站点目录，本地预览与 GitHub Actions 共用。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/Docs/images"
DST="$ROOT/site/images"

mkdir -p "$DST/features"

cp "$SRC/app-icon.png" "$DST/app-icon.png"
cp "$SRC"/features/*.png "$DST/features/"

count=$(find "$DST/features" -maxdepth 1 -name '*.png' | wc -l | tr -d ' ')
echo "已同步功能截图 $count 张与应用图标到 $DST"
