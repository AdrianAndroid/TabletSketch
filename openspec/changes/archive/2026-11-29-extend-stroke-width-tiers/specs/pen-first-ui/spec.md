## ADDED Requirements

### Requirement: 笔宽档位覆盖发丝到粗六档

应用 SHALL 在样式环、笔尖气泡与设置取值编辑器提供六个笔宽档位：发丝 0.15、极细 0.3、超细 0.5、细 1、中 2、粗 4；原有细/中/粗的数值与标签 MUST 保持不变。

#### Scenario: 三处入口档位一致

- **WHEN** 用户从样式环、笔尖气泡或设置的取值编辑器查看笔宽
- **THEN** 三处 MUST 显示同一组六档：发丝 / 极细 / 超细 / 细 / 中 / 粗
- **AND** 对应 `strokeWidth` MUST 依次为 0.15 / 0.3 / 0.5 / 1 / 2 / 4
- **AND** 细/中/粗 MUST 继续对应 1 / 2 / 4

#### Scenario: 细档写入生效

- **WHEN** 用户选中发丝、极细或超细档
- **THEN** 应用 MUST 把对应小于 1 的 `strokeWidth` 写入 `currentItemStrokeWidth`
- **AND** 对已选中图元 MUST 把该值写入元素的 `strokeWidth`
- **AND** 新落笔 MUST 按该值经 `strokeWidth × 4.25` 渲染出更细的线

#### Scenario: 命中与布局

- **WHEN** 样式环显示六档笔宽
- **THEN** 每档扇区 MUST 为 60° 且笔尖可稳定命中
- **AND** 笔尖气泡 MUST 在同一行容纳六个档位按钮

## MODIFIED Requirements

### Requirement: 布局配置的取值迁移

应用 SHALL 在加载已保存布局时，把出厂笔宽三档平滑升级为六档，且不得覆盖用户自定义取值。

#### Scenario: 出厂三档升级

- **WHEN** 已保存配置的 `values.strokeWidth` 恰好是出厂三档（"1"/"2"/"4"，`strokeWidth` 分别为 1/2/4）
- **THEN** 应用 MUST 用新的六档出厂值替换它
- **AND** 其它类别的取值 MUST 保持原样

#### Scenario: 自定义档位保留

- **WHEN** 已保存配置的 `values.strokeWidth` 不是出厂三档
- **THEN** 应用 MUST 保留用户自定义的项与顺序
- **AND** MUST 补齐出厂六档中用户尚未包含的档位
- **AND** MUST NOT 覆盖用户已有的同名 key 项

#### Scenario: 合法性过滤

- **WHEN** 任何配置被加载
- **THEN** 取值项 MUST 经过 key/label/patch 的类型校验、key 去重与 24 项上限过滤
- **AND** 非法项 MUST 被丢弃而非导致加载失败
