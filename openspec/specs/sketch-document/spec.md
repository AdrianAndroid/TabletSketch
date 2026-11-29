# sketch-document 变更（bootstrap-tablet-sketch）

## Purpose

定义画布的离线运行、多画布文档模型、默认路径与原子写入、草稿恢复、导入导出互操作、素材库与文件安全边界。

## Requirements

### Requirement: 离线 Excalidraw 画布

TabletSketch SHALL 使用本地打包的 Excalidraw 0.18.1 资源，不依赖网络。

#### Scenario: 启动加载

- **WHEN** 应用打开画板窗口
- **THEN** MUST 从本地 `Resources/Sketch` 加载 `index.html` 与静态资源
- **AND** MUST NOT 请求 Excalidraw CDN、云服务、协作后端
- **AND** 素材库、字体、图标 MUST 离线可用

#### Scenario: 网络断开

- **WHEN** 设备完全断网
- **THEN** 画布 MUST 正常打开、绘制、保存、导出
- **AND** 不得出现空白页或资源 404

### Requirement: 多画布文档

应用 SHALL 支持多个独立画布，并以 `.excalidraw` 保存场景。

#### Scenario: 新建画布

- **WHEN** 用户新建画布
- **THEN** MUST 创建一个空白 `.excalidraw`
- **AND** MUST 在 `index.json` 增加元信息
- **AND** 新画布 MUST 成为当前画布

#### Scenario: 切换画布

- **WHEN** 用户切换画布
- **THEN** 当前画布 MUST 先落盘
- **AND** 目标画布 MUST 加载自己的场景与视口
- **AND** 切换失败 MUST 恢复原画布并提示

#### Scenario: 重命名

- **WHEN** 用户重命名画布
- **THEN** `index.json` 的标题 MUST 更新
- **AND** 空标题 MUST 被拒绝
- **AND** 文件名/ID MUST NOT 因重命名而变化

#### Scenario: 删除

- **WHEN** 用户删除画布
- **THEN** 必须二次确认
- **AND** 删除后 MUST 选中相邻画布或新建空白画布
- **AND** 不得删除最后一个画布导致应用无画布可用

### Requirement: 默认路径与原子写入

应用 SHALL 使用独立目录保存文档，并以原子方式写入。

#### Scenario: 默认目录

- **WHEN** 首次启动
- **THEN** 画布目录 MUST 为 `~/Pictures/TabletSketch/Sketches`
- **AND** 草稿目录 MUST 为 `~/Library/Application Support/TabletSketch`
- **AND** 不得写入 `~/Pictures/MacAppControlDeck`

#### Scenario: 自动保存

- **WHEN** 场景发生变化
- **THEN** 应用 MUST 在约 1 秒防抖后保存
- **AND** 关闭窗口或切换画布时 MUST 立即 flush
- **AND** 保存失败 MUST 提示，不得静默丢数据

#### Scenario: 原子替换

- **WHEN** 写入 `.excalidraw`
- **THEN** MUST 先写临时文件，再原子替换
- **AND** 写入失败 MUST 保留旧文件
- **AND** 不得覆盖用户原文件

### Requirement: 草稿恢复

应用 SHALL 在异常退出后恢复最近草稿。

#### Scenario: 崩溃恢复

- **WHEN** 应用上次异常退出且存在草稿
- **THEN** 下次启动 MUST 提示恢复
- **AND** 用户可选择恢复或丢弃
- **AND** 恢复不得覆盖已有正式画布

### Requirement: 导入与互操作

应用 SHALL 支持打开现有 `.excalidraw` 文件，并与主项目格式兼容。

#### Scenario: 打开主项目草图

- **WHEN** 用户选择一个 `MacAppControlDeck` 的 `.excalidraw`
- **THEN** 应用 MUST 先复制到 TabletSketch 目录
- **AND** 只编辑副本
- **AND** 不得直接写回主项目目录

#### Scenario: 格式兼容

- **WHEN** 导出 `.excalidraw`
- **THEN** MUST 保持 Excalidraw 0.18 场景结构
- **AND** 主项目 UI 草图 SHOULD 能重新打开
- **AND** 图片二进制未内嵌时 MUST 在 JSON 中提示

### Requirement: 导出与剪贴板

应用 SHALL 支持 PNG/JSON 导出和剪贴板复制。

#### Scenario: 复制 PNG

- **WHEN** 用户复制画板或选中内容
- **THEN** 有选中时 MUST 只复制选中
- **AND** 无选中时 MUST 复制整板
- **AND** 剪贴板 MUST 包含 PNG

#### Scenario: 复制 JSON

- **WHEN** 用户复制 JSON
- **THEN** MUST 输出带 `isDiagram` / `ai.kind=diagram` 说明的场景 JSON
- **AND** MUST 包含元素、文本摘要、边界
- **AND** 含图片时 MUST 提示不包含二进制

#### Scenario: 保存文件

- **WHEN** 用户保存
- **THEN** MUST 生成同名 PNG 与 `.excalidraw`
- **AND** 默认目录为 `~/Pictures/TabletSketch/Sketches`
- **AND** 文件名不得覆盖已有文件，除非用户确认

### Requirement: 素材库

应用 SHALL 离线提供现有 16 组 Excalidraw 素材库，并在面板中显示可辨认的预览。

#### Scenario: 首次载入

- **WHEN** 用户首次打开「精选素材」
- **THEN** MUST 从本地资源载入 16 组素材
- **AND** 不得请求 `libraries.excalidraw.com`
- **AND** 载入后 MUST 可在 Excalidraw 素材库侧栏使用

#### Scenario: 重复载入

- **WHEN** 用户再次载入已载入的素材组
- **THEN** MUST 去重，不重复插入
- **AND** 提示「已在素材库中」

#### Scenario: 缩略图

- **WHEN** 用户打开某个素材库的详情
- **THEN** 每个素材项 MUST 显示基于自身 `elements` 渲染的缩略图
- **AND** 缩略图 MUST 离线生成，不得请求网络
- **AND** 渲染失败时 MUST 显示可读的失败提示，不得留空白

#### Scenario: 点击插入

- **WHEN** 用户点击素材项
- **THEN** 素材 MUST 直接贴到当前画布中心
- **AND** 插入后 MUST 处于选中态
- **AND** MUST 不依赖 Excalidraw 素材侧栏是否已合并
- **AND** 插入失败时 MUST 提示，不得静默无反应
# sketch-document 变更增量（connect-multi-board-documents）

## 新增需求

### Requirement: 画布文档由主进程统一持有

应用 SHALL 在 Electron 主进程维护画布索引与每画布独立场景，作为多画布的唯一权威；renderer 的两套入口 MUST 共用同一份数据。

#### Scenario: 文档落点与原子写入

- **WHEN** 画布列表或画布场景被写入
- **THEN** 应用 MUST 把索引与场景写到 `app.getPath("userData")/boards/` 下
- **AND** 每次写入 MUST 先写临时文件再原子替换
- **AND** 场景 MUST 以 renderer `serializeAsJSON` 产出的字符串原样保存，主进程 MUST NOT 解析其结构

#### Scenario: 两套入口一致

- **WHEN** 用户从浮岛画布面板或左上角原生画布按钮新建 / 切换 / 重命名 / 删除画布
- **THEN** 两侧 MUST 调用同一组 `ts:boards:*` 通道
- **AND** 任一侧操作成功后 MUST 通知两侧刷新，显示同一份列表与当前画布
- **AND** MUST NOT 存在只改 localStorage 名称、不改变实际场景的伪切换

### Requirement: 切换画布先落盘再加载

应用 SHALL 在切换 / 新建 / 删除画布前先把当前场景落盘，成功后才加载目标场景。

#### Scenario: 切换保留两边内容

- **WHEN** 用户在画布 A 画了内容后切换到画布 B，再切回 A
- **THEN** 切换到 B 前 MUST 把 A 的场景原子写入 A 的文件
- **AND** B MUST 加载自己的场景与视口
- **AND** 切回 A 时 MUST 恢复 A 的场景

#### Scenario: 失败不切换

- **WHEN** 落盘或读取目标场景失败
- **THEN** 应用 MUST 返回错误、保持当前画布不变、给出提示
- **AND** MUST NOT 用空白场景覆盖原画布

### Requirement: 场景自动保存

应用 SHALL 在场景变化后自动保存，不依赖用户手动点保存。

#### Scenario: 防抖保存

- **WHEN** Excalidraw 场景发生变化
- **THEN** 应用 MUST 在约 1 秒防抖后把当前场景写入当前画布文件
- **AND** 新变化 MUST 重置防抖计时

#### Scenario: 切换前 flush

- **WHEN** 自动保存计时未到就发生切换 / 新建 / 删除 / 关闭窗口
- **THEN** 应用 MUST 立即取消计时并同步提交当前场景
- **AND** MUST NOT 让旧计时器把新画布场景写回旧画布

### Requirement: 旧数据迁移

应用 SHALL 在首次启动新文档层时迁移旧画布条目，不丢用户已有内容。

#### Scenario: 空壳条目迁移

- **WHEN** `index.json` 不存在且 renderer 传入旧 `localStorage["tablet.boards"]` 的条目作为 seed
- **THEN** 应用 MUST 逐条建立画布（名称保留、元素数为 0）
- **AND** 若同时传入当前场景，MUST 写入第一张画布，保住内存中已有的笔迹

#### Scenario: 幂等初始化

- **WHEN** `index.json` 已存在
- **THEN** 应用 MUST 直接加载，MUST NOT 用 seed 覆盖任何已有画布或场景
