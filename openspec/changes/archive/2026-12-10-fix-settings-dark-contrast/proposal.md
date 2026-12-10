## Why
设置面板在「系统浅色 + 手动选深色」时，卡片、开关轨道、分段按钮仍是浅色底，而文字已切为浅色，导致标题几乎不可见。系统深色分支补了覆盖，`html[data-theme="dark"]` 分支漏了同一组规则。

## What Changes
把设置面板内的三处硬编码浅色改为主题变量，在 `:root`、系统深色媒体查询、`html[data-theme="dark"]` 三处各定义一份，使两条深色路径表现一致。

## Capabilities
修改 `pen-first-ui`：外观模式覆盖必须包含设置面板自身的表面与控件。

## Impact
`Web/sketch/src/tablet/chrome.css`；前端产物需重新构建。

## 非目标
- 不改布局预览的强制浅色（`.ts-lp*` 是有意贴合真机观感）。
- 不改任何交互行为或持久化字段。