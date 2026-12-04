# express-keys 变更（reorder-onboard-key-defaults）

## MODIFIED Requirements

### Requirement: 默认映射

#### Scenario: 板载键默认表

- **WHEN** 首次运行
- **THEN** 板载键 1–8 MUST 默认映射为：选择、矩形、菱形、椭圆、箭头、线条、自由书写、橡皮
- **AND** 实体键与屏幕按键带热区 MUST 走同一个 `activate(slot)` 路径
- **AND** 出厂顺序 MUST 来自 `layout-config.js` 的 `DEFAULT_ONBOARD_KEYS`

#### Scenario: 旧顺序升级

- **WHEN** 加载的布局里板载键顺序仍是旧出厂顺序（笔、擦、手、选、矩、椭、箭、撤销）
- **THEN** MUST 自动替换为新出厂顺序
- **AND** 用户手动调整过的顺序 MUST 原样保留
