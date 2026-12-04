# 设计：右浮岛出厂顺序

## 单一来源

```text
DEFAULT_RIGHT_ISLAND_IDS (16 项)
  ├── defaultLayout().surfaces.rightIsland.ids
  └── normalizeLayout()：旧 15 格出厂顺序逐位匹配后替换
```

旧顺序 `[menu, canvas, library, pen, eraser, hand, select, rectangle, ellipse, arrow, text, diamond, line, image, lock]`；
用户手动排过的顺序不匹配旧顺序，原样保留。

## 回归

- 浮岛用例原先写死下标（如第 15 格是锁、第 7 格是矩形），顺序一变全挂。
  本轮新增 `cellFor(id)`：从 `window.__tsLayout.surfaces.rightIsland.ids` 找下标，
  再取 `.ts-cell`；「更多」直接选择 `.ts-cell--more`。
- `Shell.jsx` 增加 `window.__tsLayout` 快照，回归与排错可读取当前布局；
  localStorage 未写入时也能拿到出厂值。

## 验证

1. UI 回归 217/217（含浮岛格数 = 配置项 + 更多、锁槽、工具格、面板）。
2. `Tools/screenshots` 重拍，浮岛顺序与真机一致。
3. 旧配置启动后升级到 16 格新顺序；用户当前已保存的顺序保持不变。
