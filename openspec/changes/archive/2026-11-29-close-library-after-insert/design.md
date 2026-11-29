# 设计：素材插入后收尾浮层并恢复工具

## 状态语义分层

| 视觉 | 含义 | 插入后 |
| --- | --- | --- |
| 浮岛工具格深蓝 `.is-on` | 当前生效工具（模式） | 保留，并恢复到插入前的工具 |
| 浮岛面板格 / 素材分类浅蓝 `.is-open` / `.is-on` | 面板或详情展开（状态） | 清除，面板关闭 |
| 画布图元选中框 | 新插入素材，供立即移动缩放 | 保留，但多元素合成一组 |

不把「模式」和「一次性动作」混成同一种高亮：工具必须常亮可辨，素材插入必须做完就退场。

## renderer 改动

### `Web/sketch/src/tablet/panels.jsx`

- `LibraryPanel` 的缩略图点击里，`insertLibraryItem` 返回 `true` 后：
  - `setActiveId(null)` 清掉分类高亮与详情；
  - 调用 `onClose()` 关闭素材面板；
  - toast 仍显示「已插入素材」。
- 返回 `false` 时保持面板与高亮，提示失败，便于重试。

### `Web/sketch/src/tablet-sketch.js`

- `placeLibraryItem(item)` 在 `updateScene` 前读取 `api.getAppState().activeTool`，只保留 `{ type, locked }` 作为恢复值。
- 新插入元素若多于 1 个，给每个元素的 `groupIds` 追加同一个新组 ID（去重），让 Excalidraw 把它们当作一组；单元素素材不额外加组。
- `updateScene` 的 `appState.activeTool` 从硬编码 `selection` 改为恢复值；写回后置 `userPickedTool = true`，避免启动阶段的默认画笔覆盖用户刚恢复的工具。
- 仍保持插入位置为视口中心、`selectedElementIds` 指向新插入元素、`captureUpdate: "IMMEDIATELY"`。

## 风险与回退

- `activeTool` 恢复依赖 `getAppState()` 在 React 批处理前能读到插入前的值；读取发生在 `updateScene` 之前，且只取基础字段，不复用可变对象。
- `groupIds` 只追加、不覆盖素材自带的组关系；新组 ID 用时间戳 + 随机数，避免跨次插入误合并。
- 回退点：改动只在 `panels.jsx` 与 `tablet-sketch.js` 的素材插入路径，可整组 revert，不触及 Swift/HID 与文档层。
