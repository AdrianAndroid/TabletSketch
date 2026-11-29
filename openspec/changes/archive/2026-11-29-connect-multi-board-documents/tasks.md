# 任务清单

- [x] 建立 OpenSpec 变更（proposal / design / tasks / spec delta）
- [x] 主进程实现画布文档层（index.json + 每画布场景文件、原子写入、迁移）与 `ts:boards:*` IPC
- [x] preload 暴露 `window.tsBoards` 与 `ts:boards:changed` 事件
- [x] `main.jsx` 把 `request*` 接到 `tsBoards`，移除 webkit 死桥，接通自动保存
- [x] `Shell.jsx` 浮岛面板改用共享画布状态，与原生按钮一致
- [x] 补离屏回归：新建/切换真实改变场景、两处列表一致、自动保存落盘、刷新后恢复
- [x] 构建前端、跑离屏与 Swift 回归，固定身份签名覆盖安装并启动应用
- [x] 归档变更、合并规格到 sketch-document、更新 README 计数并提交推送
