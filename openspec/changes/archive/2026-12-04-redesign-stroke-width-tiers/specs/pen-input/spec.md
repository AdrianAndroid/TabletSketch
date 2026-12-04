# pen-input 变更（redesign-stroke-width-tiers）

## MODIFIED Requirements

### Requirement: 笔宽档位覆盖发丝到粗六档

应用 SHALL 提供六个等比的笔宽档位，并让所有取值入口共用同一份定义：发丝 0.15、极细 0.29、超细 0.56、细 1.08、中 2.08、粗 4；默认档位 MUST 为超细。档位按图形语义定义，自由笔 MUST 换算成自身量纲后再存储。

#### Scenario: 三处入口档位一致

- **WHEN** 用户从样式环、笔尖气泡或设置的取值编辑器查看笔宽
- **THEN** 三处 MUST 显示同一组六档：发丝 / 极细 / 超细 / 细 / 中 / 粗
- **AND** 对应档位值 MUST 依次为 0.15 / 0.29 / 0.56 / 1.08 / 2.08 / 4
- **AND** 相邻档位比值 MUST 保持在 1.9 左右（等比排布）
- **AND** 新启动 MUST 默认停在超细 0.56

#### Scenario: 单一来源

- **WHEN** 任一入口渲染笔宽档位
- **THEN** 档位 MUST 来自 `Web/sketch/src/tablet/stroke-widths.js`
- **AND** 该文件以外的代码 MUST NOT 硬编码笔宽档位数值

#### Scenario: 档位可自定义

- **WHEN** 用户在设置里修改某一档的粗细或标签
- **THEN** 保存后 MUST 在样式环与笔尖气泡生效
- **AND** 未修改的档位 MUST 保持出厂等比排布

#### Scenario: 笔画与图形同宽

- **WHEN** 用户在同一档位下分别画自由笔与矩形
- **THEN** 两者渲染宽度 MUST 一致（同一档位下像素宽度相同）
- **AND** 自由笔元素存储的 `strokeWidth` MUST 为档位值 ÷ 7.4（按正常书写压力校准）
- **AND** 样式界面读取到的档位 MUST 仍等于用户选择的档位

#### Scenario: 历史配置迁移

- **WHEN** 加载保存了旧档位（三档 1/2/4 或旧六档 0.15/0.3/0.5/1/2/4）的布局
- **THEN** 若档位未被用户改动，MUST 自动替换为新的等比六档
- **AND** 用户自定义过的档位 MUST 保留并补齐缺失的新档
