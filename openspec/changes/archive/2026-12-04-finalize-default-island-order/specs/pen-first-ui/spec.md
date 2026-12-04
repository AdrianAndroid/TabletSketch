# pen-first-ui 变更（finalize-default-island-order）

## 新增 Requirement

### Requirement: 出厂布局顺序

应用 SHALL 为右侧浮岛与板载键提供与真机手感一致的出厂顺序，并允许用户自定义后长期保留。

#### Scenario: 右浮岛出厂顺序

- **WHEN** 用户首次启动或恢复默认布局
- **THEN** 右浮岛 MUST 依次为：菜单 / 画布 / 素材 / 手 / 锁 / 图 / 撤销 / 选 / 矩 / 菱 / 椭 / 箭 / 线 / 字 / 自由书写 / 橡皮
- **AND** 顺序 MUST 来自 `layout-config.js` 的 `DEFAULT_RIGHT_ISLAND_IDS`
- **AND** 末尾 MUST 固定「更多」格

#### Scenario: 板载键出厂顺序

- **WHEN** 用户首次启动或恢复板载键默认
- **THEN** 板载键 1–8 MUST 为：选择 / 矩形 / 菱形 / 椭圆 / 箭头 / 线条 / 自由书写 / 橡皮

#### Scenario: 自定义保留

- **WHEN** 用户拖动浮岛或修改板载键顺序后重启
- **THEN** MUST 保留用户顺序，不得被出厂值覆盖
- **AND** 只有旧出厂顺序被逐位命中时才自动升级

#### Scenario: 回归不依赖下标

- **WHEN** 用户改变浮岛顺序
- **THEN** 离屏回归 MUST 按动作 id 定位格子，仍全部通过
