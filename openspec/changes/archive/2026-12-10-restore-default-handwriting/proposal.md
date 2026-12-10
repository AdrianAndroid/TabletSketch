## Why
项目化版本启动时进入空目录，隐藏旧画布并阻断直接落笔。

## What Changes
启动恢复原手写工作区；目录项目仍可显式打开，并可返回手写工作区。沿用旧存储，不复制或覆盖原画布。

## Capabilities
修改 `sketch-document` 的默认工作区与项目切换入口。

## Impact
主进程画布路由、画布面板、离屏回归、README。

## 非目标
修改 HID、改变 AI socket 协议、自动迁移旧画布。
