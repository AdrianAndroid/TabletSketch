# 设计：板载键默认顺序

## 单一来源

```text
DEFAULT_ONBOARD_KEYS = [select, rectangle, diamond, ellipse, arrow, line, pen, eraser]
  ├── defaultLayout()         出厂配置
  ├── PadBand 兜底            前端未拿到配置时的渲染
  └── normalizeLayout()       旧出厂顺序识别后替换
```

## 迁移

旧出厂顺序 `[pen, eraser, hand, select, rectangle, ellipse, arrow, undo]`
逐位完全一致时视为未自定义，替换为新顺序；任何一位不同都保留用户配置。

## 回归调整

- 「板载键画笔格常亮」不再固定 `onFlags[0]`，改为读取 `layout.v2.onboardKeys.ids`
  的 `indexOf("pen") / indexOf("eraser")`，顺序变化后仍能验证常亮跟随工具。
- 新增「出厂顺序：自由书写在 7、橡皮在 8」断言。

## 验证

1. `Tools/ui-test/main.js` 217/217。
2. `Tools/screenshots/main.js` 重拍按键带：第 7 键常亮 + 按下高亮。
3. 旧配置启动后顺序升级，设置里手动改过的不动。
