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

### Requirement: 默认手写工作区

应用 SHALL 启动时打开手写工作区，直接加载原有画布与笔迹，不要求导入或选择项目。

#### Scenario: 目录项目是可选辅助功能

- **WHEN** 用户显式打开目录项目或从项目返回手写工作区
- **THEN** 必须先保存当前编辑，再切换视图；项目与原手写数据互不迁移、互不覆盖

### Requirement: 多画布文档

应用 SHALL 将打开的真实目录作为项目，以其中直属、有效的 `.excalidraw` 文件为画布列表和内容的唯一来源。

#### Scenario: 打开、扫描和恢复项目

- **WHEN** 用户打开或重新打开项目，或主动刷新
- **THEN** MUST 从磁盘扫描，忽略其他资料和子目录，并报告坏文件、不可读文件和名称歧义
- **AND** 再次打开项目时 MUST 恢复上次选中的画布；其不存在时按稳定顺序选第一张
- **AND** 空目录 MUST 可用，不得创建私有项目索引

#### Scenario: 新建、重命名和删除

- **WHEN** 用户新建、重命名或删除画布
- **THEN** 新建 MUST 在项目创建空白 `.excalidraw` 并选中，重命名 MUST 修改文件名且不得覆盖现有文件
- **AND** 删除 MUST 二次确认并移入废纸篓，允许删到空项目
- **AND** 单个文件和写入目标 MUST 限定在项目真实路径下，不得经过符号链接逃出项目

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
- **AND** 新建不得覆盖已存在的文件；更新须匹配读取时的 revision，禁止重建被外部移除的画布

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
- **THEN** MUST 将当前画布保存为标准 `.excalidraw`，保留元素与图片资源
- **AND** 只有当目标版本与读取时一致才允许原子替换
- **AND** 首次未选择项目时的默认项目目录为 `~/Pictures/TabletSketch/Sketches`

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

### Requirement: 画布文档由主进程统一持有

应用 SHALL 在 Electron 主进程扫描项目文件、维护选择与版本，renderer 的画布面板 MUST 共用同一份数据。

#### Scenario: 同一份数据

- **WHEN** 画布列表或画布场景被写入
- **THEN** 画布面板 MUST 立刻显示最新列表与当前画布

#### Scenario: 单一入口

- **WHEN** 用户切换 / 新建 / 重命名 / 删除画布
- **THEN** MUST 全部在浮岛「画布」面板内完成
- **AND** 操作成功后 MUST 刷新顶部条与面板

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

应用 SHALL 仅在用户明确选择「导入旧画布」时，将旧版数据复制到当前项目，不得覆盖已有项目文件或删除旧数据。

#### Scenario: 重试旧版复制

- **WHEN** 用户重复执行导入，或此前在文件发布后、复制记录写入前中断
- **THEN** 对同一来源不得重复创建或覆盖，冲突必须提示

### Requirement: 本机后台绘图

应用 SHALL 通过当前用户独享目录下的 Unix socket 支持 `list/get/create/update`。命令始终要求明确的真实项目路径，不能启动或激活窗口，也不能执行任意命令。

#### Scenario: 当前项目后台更新

- **WHEN** CLI 在当前项目新建画布或更新非当前画布
- **THEN** MUST 更新列表，不重新加载当前场景
- **AND** 更新当前画布 MUST 返回 `BOARD_IN_USE`，其他更新 MUST 校验 `revision`

## 新增 Requirement

### Requirement: 导入单个画布文件到项目

用户 SHALL 能把一个外部 `.excalidraw` 文件复制成当前项目里的一张新画布。

#### Scenario: 正常导入

- **WHEN** 在项目模式下选择「导入 .excalidraw」并选中一个有效文件
- **THEN** 系统 MUST 在该项目目录内创建一张新画布，内容是所选文件
- **AND** 原文件 MUST 保持原样，不被移动或修改
- **AND** 当前画布 MUST 切换到新导入的那张

#### Scenario: 文件名冲突

- **WHEN** 项目里已存在同名画布
- **THEN** 系统 MUST 自动追加序号（「名字 2」「名字 3」…），不得覆盖已有画布

#### Scenario: 文件无效

- **WHEN** 所选文件不是有效的 Excalidraw v2 场景或超过 20 MiB
- **THEN** 系统 MUST 拒绝导入并给出错误提示
- **AND** 当前画布与项目内容 MUST 保持不变

#### Scenario: 未打开项目

- **WHEN** 处于手写工作区且未打开任何项目
- **THEN** 「导入 .excalidraw」MUST 不可用
- **AND** 系统 MUST NOT 把文件写到手写画布目录

### Requirement: 打开项目扫描一级目录

打开项目 SHALL 收录项目根目录下所有 `.excalidraw` 文件，不递归子目录。

#### Scenario: 扫描范围

- **WHEN** 打开一个含 `.excalidraw` 文件、子文件夹与其它类型文件的目录
- **THEN** 只有根目录下的 `.excalidraw` MUST 出现在画布列表
- **AND** 子文件夹内的画布 MUST NOT 被收录
- **AND** 非 `.excalidraw` 文件与以 `.` 开头的隐藏文件 MUST 被忽略

#### Scenario: 单个文件损坏

- **WHEN** 根目录中某个 `.excalidraw` 无法解析
- **THEN** 该文件 MUST 被跳过并在面板顶部给出警告
- **AND** 其余画布 MUST 正常列出
