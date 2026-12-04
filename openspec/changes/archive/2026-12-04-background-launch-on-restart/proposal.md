# 变更：重启走后台启动

## 问题

`launch-without-focus` 只把窗口改成 `showInactive()`，但应用级激活由 macOS LaunchServices 决定：
实测 Finder 在前台时 `open ~/Applications/TabletSketch.app`，进程起来后 frontmost 仍会变成 TabletSketch，
窗口与键盘焦点一起被抢走。只有 `open -g`（后台打开）才真正不激活应用。

## 目标

- 开发/安装流程里的「重启应用」一律用 `open -g`，不打断当前前台应用。
- 应用内保持 `showInactive()`；用户主动点 Dock / 状态栏 / `Command+Tab` 才是显式激活。
- 把这条差异写进规格，避免以后又退回 plain `open`。

## 能力

`app-lifecycle`

## 影响

- `Scripts/install-local.sh`：启动改为 `open -g`。
- `openspec/specs/app-lifecycle/spec.md`：明确自动启动/重启必须后台打开。

## 非目标

- 不改 Dock / Finder 双击行为（那是用户的显式打开意图）。
- 不引入 launchd、登录项或开机自启。
- 不改窗口显示与尺寸。
