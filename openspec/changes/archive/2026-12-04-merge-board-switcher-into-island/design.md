# 设计：画布切换只保留浮岛入口

## 结构

```text
浮岛「画布」格 → CanvasPanel（唯一入口）
  ├── 行：画布名 + N 个元素 + 当前 ✓        ← 点击切换
  ├── 行内操作：重命名(笔图标) / 删除(垃圾桶) ← 从左上角胶囊迁入
  ├── 重命名：行内输入框，Enter 保存 / Esc 取消
  ├── 删除：行内二次确认「取消 / 删除」，删除当前画布时由文档层自动切到剩余画布
  └── footer：＋ 新建画布
```

`ui-test` 已按 `.ts-board` 行做切换回归，所以主行仍是 `<button class="ts-board">`，操作按钮作为兄弟节点放进 `.ts-board-row`，不改选择器语义。

## 删除左上角胶囊

- 移除 `main.jsx` 的 `BoardSwitcher`、`relativeBoardTime`、`PlusIcon` / `PencilIcon` / `TrashIcon` / `LayersIcon`。
- 移除 `sketch.css` 里 `.deck-board-*` 整段，以及 `.deck-shell .App-menu_top__left > *:nth-child(n + 2) { margin-top: 50px }` 这条「给左上角让位」的规则；`deck-switch-veil` / `deck-switch-spinner` 与 `@keyframes deck-board-spin` 保留（切换过渡仍在用）。
- `body.deck-board-menu-open` 相关的「收起左侧属性面板」一并删除：胶囊不存在后没有展开态。

## 取舍

- 重命名需要键盘输入，和笔-first 有冲突；但这是低频动作，保持与旧胶囊一致的交互，不为它发明手写输入。
- 删除当前画布仍在画布内确认，没有额外强制「先切走」，文档层原本就会兜底。

## 验证

1. 构建前端，跑 `Tools/ui-test/main.js` 离屏回归（画布文档场景覆盖列表行数、切换、落盘）。
2. `Tools/screenshots/main.js` 重新生成主界面截图，确认左上角不再有胶囊、画布内容不再被遮。
3. 覆盖安装后确认浮岛「画布」格可开、可切、可重命名、可删除。
