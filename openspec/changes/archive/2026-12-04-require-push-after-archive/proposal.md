# 变更：归档提交必须上传

## 问题

上一轮已归档两个变更（`add-status-bar-icon`、`launch-without-focus`），但只做到 `git commit`，没有 `git push`；用户需要额外说一句「上传」才会同步到 GitHub。本地提交不等于交付，换机器或看仓库时会以为功能不存在。

用户要求：**每次归档提交都要上传**。

## 目标

- 把「归档 → 提交 → push 到 `origin/main`」定为不可拆分的收尾动作。
- 写进 `AGENTS.md` 的 R1 强制清单与 R8 提交前检查，后续人或 Agent 不需要再被提醒。

## 能力

无（流程规则，不改应用行为）。

## 影响

- `AGENTS.md`：R1 强增一条「归档提交后必须 push」，R8 检查清单同步。

## 非目标

- 不引入 CI 自动发布、不改 GitHub Actions。
- 不改变 OpenSpec 目录结构与归档命名规则。
- 不要求每个中间提交都 push，只约束**归档收尾**这一次提交。
