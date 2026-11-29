# 设计：接通多画布文档

## 架构：主进程为文档权威

```
renderer (Shell.jsx 浮岛面板 / main.jsx 原生按钮)
        │  window.tsBoards.*  (contextBridge, invoke)
        ▼
preload.js  →  ipcRenderer.invoke("ts:boards:*")
        ▼
main.js  画布文档层
   ~/Library/Application Support/TabletSketch/boards/
      index.json          { version, activeId, boards:[{id,name,updated,elements}] }
      <board-id>.json     单画布 Excalidraw 场景（serializeAsJSON 产物）
```

- 目录用 `app.getPath("userData")/boards`，即应用支持目录的草稿区；正式导出仍走 `~/Pictures/TabletSketch/Sketches`。
- 写入一律「临时文件 + rename」原子替换；`index.json` 与场景文件分别原子写。
- 场景在 renderer 侧用 `serializeAsJSON(...)` 取字符串，主进程只负责存字符串、不做结构解析，避免两边 Excalidraw 版本耦合。

## IPC 契约（`ts:boards:*`）

| 通道 | 入参 | 返回 |
| --- | --- | --- |
| `ts:boards:list` | — | `{ boards, activeId, scene }` |
| `ts:boards:create` | `{ scene }` 当前场景字符串 | `{ boards, activeId, scene: "" }`（新画布为空） |
| `ts:boards:switch` | `{ id, scene }` | `{ boards, activeId, scene }`（目标场景字符串） |
| `ts:boards:rename` | `{ id, name }` | `{ boards, activeId }` |
| `ts:boards:delete` | `{ id, scene }` | `{ boards, activeId, scene }` |
| `ts:boards:save` | `{ scene, elements }` | `{ ok }`（更新当前画布场景 + 索引元信息） |

- `create` / `switch` / `delete` 先把传入的 `scene` 落盘到当前画布，再操作索引，保证「切换前先落盘」。
- 任何一步失败返回 `{ ok:false, message }`，renderer 不切换 UI，提示用户——满足「切换失败恢复原画布」。
- `list` 首次调用时若索引不存在，执行迁移：读旧 `localStorage["tablet.boards"]` 无法在主进程完成，改由 renderer 把旧条目作为 `seed` 传入 `ts:boards:init`；`list` 只做兜底创建一张「未命名画板」。

## renderer 统一接线

- `main.jsx` 的 `window.deckSketch` 中 `initBoards` / `activateBoard` / `updateBoards` 保留（原生 UI 的显示回调），但 `request*` 系列改为调用 `window.tsBoards.*`：
  - `requestSwitchBoard(id)` → `tsBoards.switch({id, scene: sceneJSON()})` → `publishBoards` + `loadScene`
  - `requestCreateBoard()` → `tsBoards.create({scene: sceneJSON()})` → 同上
  - `requestRenameBoard` / `requestDeleteBoard` 同理
  - 初始化：`tsBoards.list()` → `initBoards(...)`
- `Shell.jsx`：删掉本地 `tablet.boards` 的读写，`boards` / `activeBoard` 改成从共享状态读取；面板 `onSelect` / `onCreate` 调用同一个 `window.deckSketch.request*`，不再自己造 id。
- 共享状态：preload 在 `ts:boards:changed` 时向页面发 CustomEvent，两侧 listener 一起刷新，保证「一处操作、两处一致」。
- 自动保存：`main.jsx` 的 `onChange` 防抖 1 秒 → `tsBoards.save({scene: sceneJSON(), elements: count})`；切换时 `currentSceneForBoardRequest()` 立即 flush（清掉 saveTimer）。

## 迁移策略

- 新增 `ts:boards:init { seed, scene }`：
  - 若 `index.json` 不存在：把 `seed`（旧 localStorage 条目 `{id,name}` 数组）逐条建为画布，元素数为 0；第一张若传了 `scene` 则写入该场景（保住用户当前内存里的笔迹），其余为空。
  - 若索引已存在：只更新元素计数，不覆盖任何已有场景。
- 旧的 `window.webkit.messageHandlers.deckSketch` 调用全部移除，杜绝静默失败的死桥。

## 风险与回退

- 高风险点是场景字符串在切换时的时序：必须「先 serialize 当前 → IPC 落盘成功 → 再 loadScene 目标」，任何失败都不动 UI。
- 回退点：保留 `Shell.jsx` 旧 localStorage 逻辑的 git 历史；本次改动集中在 `main.js` / `preload.js` / `main.jsx` / `Shell.jsx`，可整组 revert，不触及 Swift/HID。
