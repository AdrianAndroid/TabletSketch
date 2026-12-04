# pen-input 变更（default-hairline-equal-stroke）

## MODIFIED Requirements

### Requirement: 笔宽档位覆盖发丝到粗六档

应用 SHALL 在样式环、笔尖气泡与设置取值编辑器提供六个笔宽档位：发丝 0.15、极细 0.3、超细 0.5、细 1、中 2、粗 4；默认档位 MUST 为超细。档位按图形语义定义，自由笔 MUST 换算成自身量纲后再存储。

#### Scenario: 三处入口档位一致

- **WHEN** 用户从样式环、笔尖气泡或设置的取值编辑器查看笔宽
- **THEN** 三处 MUST 显示同一组六档：发丝 / 极细 / 超细 / 细 / 中 / 粗
- **AND** 对应档位值 MUST 依次为 0.15 / 0.3 / 0.5 / 1 / 2 / 4
- **AND** 新启动 MUST 默认停在超细 0.5

#### Scenario: 笔画与图形同宽

- **WHEN** 用户在同一档位下分别画自由笔与矩形
- **THEN** 两者渲染宽度 MUST 一致（同一档位下像素宽度相同）
- **AND** 自由笔元素存储的 `strokeWidth` MUST 为档位值 ÷ 4.25
- **AND** 样式界面读取到的档位 MUST 仍等于用户选择的档位

#### Scenario: 工具切换与场景加载

- **WHEN** 用户从图形工具切到自由笔，或加载已保存画布
- **THEN** `currentItemStrokeWidth` MUST 按当前工具重新换算
- **AND** MUST NOT 让画笔继承图形的档位数值

#### Scenario: 命中与布局

- **WHEN** 样式环显示六档笔宽
- **THEN** 每档扇区 MUST 为 60° 且笔尖可稳定命中
- **AND** 笔尖气泡 MUST 在同一行容纳六个档位按钮
