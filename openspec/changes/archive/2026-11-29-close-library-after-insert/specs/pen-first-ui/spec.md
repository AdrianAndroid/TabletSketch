# pen-first-ui · delta（close-library-after-insert）

## MODIFIED Requirements

### Requirement: 素材面板

应用 SHALL 提供一个两态的素材面板，替代原来的「精选素材」按钮。

#### Scenario: 两个状态

- **WHEN** 用户单击「素材」格
- **THEN** 面板 MUST 先列出素材分组
- **WHEN** 用户点中某个分组
- **THEN** 同一面板 MUST 原地切换为该组的缩略图网格
- **AND** MUST 提供返回、搜索、分页
- **AND** MUST NOT 再弹出第三个浮层

#### Scenario: 插入是一次性动作

- **WHEN** 用户点中一个缩略图且插入成功
- **THEN** 素材 MUST 插入到视口中心
- **AND** 素材面板与分组详情 MUST 关闭，分类高亮 MUST 清除
- **AND** 工具 MUST 恢复到插入前的状态（含锁定态），不得强制停在 `selection`
- **AND** 新插入素材 MUST 处于选中态，方便立即移动或缩放
- **AND** 若素材含多个元素，它们 MUST 属于同一个组，作为一个整体选中
- **AND** 插入失败时面板 MUST 保持打开并提示，不得静默无反应

#### Scenario: 连续插入

- **WHEN** 用户插入后还需要再插一个素材
- **THEN** 用户 MUST 通过再次点「素材」格显式重新打开面板
- **AND** 工具高亮 MUST 继续表示当前工具，不得被素材动作改写成一次性状态

#### Scenario: 尺寸与位置

- **WHEN** 面板展开
- **THEN** 尺寸 SHOULD 约为 320×380pt
- **AND** MUST 贴浮岛内侧展开，不得遮挡浮岛格子
- **AND** 长按「素材」格 MUST 直接打开上次用过的分组
