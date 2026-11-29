## 实现

- [x] `style-wheel.js`：`WIDTH_OPTIONS` 扩展为发丝 0.15 / 极细 0.3 / 超细 0.5 / 细 1 / 中 2 / 粗 4
- [x] `layout-config.js`：`DEFAULT_VALUES.strokeWidth` 同步为六档
- [x] `StyleBubble.jsx`：`STROKE_WIDTHS` 同步为六档
- [x] `layout-config.js` 的 `normalizeLayout`：旧出厂三档配置升级为六档，用户自定义档位保留并补齐缺失的新档

## 验证

- [x] 构建前端产物
- [x] `Tools/ui-test/main.js` 新增档位数、细档写入、旧配置迁移、自定义保留的回归并通过
- [x] Swift 测试通过
- [x] 固定身份签名覆盖安装并启动应用，保留真机体验窗口

## 收尾

- [x] 归档变更、合并 spec delta、同步 README 计数
- [x] 提交并推送 `main`
