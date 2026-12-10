## Why
让项目目录中的画布独立可编辑，并允许脚本在后台写图。

## What Changes
打开、刷新和切换目录项目；显式复制导入旧画布；新增仅本机的 AI 绘图 CLI。

## Capabilities
修改 `sketch-document`：项目文件为事实来源，界面与 CLI 共用文件版本校验。

## Impact
Electron 文件层、preload 和画布面板；构建产物、测试与 README。

## 非目标
递归监控、MCP、云端服务、自动迁移、窗口自动激活。
