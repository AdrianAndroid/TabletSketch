# sketch-document 变更（refine-project-chrome）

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