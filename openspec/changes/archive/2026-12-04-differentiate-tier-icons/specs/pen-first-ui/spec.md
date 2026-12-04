# pen-first-ui 变更（differentiate-tier-icons）

## 新增 Requirement

### Requirement: 二级档位图标必须可区分

样式环、笔尖气泡与左侧样式岛的同一类别内，每一档 MUST 有能直接看出差异的图标，不得共用一枚类别图标。

#### Scenario: 线宽七档

- **WHEN** 用户进入「宽度」二级
- **THEN** 七个扇区 MUST 显示粗细不同的横线图标，粗细随档位单调增加
- **AND** 任意两档的图标 MUST NOT 完全相同

#### Scenario: 其它多档类别

- **WHEN** 用户进入「透明度」「字号」「线条（粗糙度）」二级
- **THEN** 图标 MUST 分别体现填充浓度、字母大小与线条形态的差异

#### Scenario: 自定义档位

- **WHEN** 用户在设置里自定义某档的数值或标签
- **THEN** 只要该档 key 仍是预设之一，图标 MUST 继续按档位生成
- **AND** 无法识别的自定义 key MUST 回落到类别图标，不得报错或缺图标

#### Scenario: 单一映射来源

- **WHEN** 任一入口渲染二级档位图标
- **THEN** MUST 走 `style-wheel.js` 的 `optionIcon(category, option)` 与 `icons.jsx` 的参数化图标
- **AND** MUST NOT 在各组件里重复判断类别
