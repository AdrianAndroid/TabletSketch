## ADDED Requirements

### Requirement: 站点源码独立且纯静态

仓库 SHALL 提供独立的静态站点源码目录 `site/`，作为对外产品展示页，且不得依赖构建工具、框架或第三方 CDN。

#### Scenario: 站点构成

- **WHEN** 检视 `site/` 目录
- **THEN** MUST 包含 `index.html`、`styles.css`、`app.js`
- **AND** MUST NOT 包含 `package.json`、`node_modules` 或外部 CDN 脚本/样式/字体链接
- **AND** 页面 MUST 为中文内容

#### Scenario: 图片来源

- **WHEN** 站点需要功能截图或应用图标
- **THEN** MUST 通过 `Scripts/sync-site-images.sh` 从 `Docs/images/` 同步到 `site/images/`
- **AND** 截图内容 MUST 与 README 使用的截图一致
- **AND** 站点源码目录 MUST NOT 提交重复的截图二进制

### Requirement: 页面内容覆盖产品全貌

产品展示页 SHALL 向首次访问的访客说明设备定位、核心能力、真实截图、输入理念与上手步骤。

#### Scenario: 必备区块

- **WHEN** 打开站点首页
- **THEN** MUST 展示导航、Hero、设备定位、核心能力、截图画廊、输入理念、快速开始、页脚
- **AND** Hero MUST 明确写出目标设备 XP-Pen Deco 640
- **AND** 设备定位 MUST 写出 VID/PID、16:9、16384 级压感、8 板载键、2 侧键
- **AND** 核心能力 MUST 只使用 README 中已标记为可用的能力

#### Scenario: 截图画廊

- **WHEN** 访客浏览截图画廊
- **THEN** MUST 展示 `Docs/images/features/` 中 12 张截图
- **AND** MUST 提供按类别筛选或全部查看的入口
- **AND** 点击截图 MUST 可放大查看

#### Scenario: 输入理念

- **WHEN** 访客阅读输入理念区块
- **THEN** MUST 明确「笔为准、鼠标是应用内模拟层」
- **AND** MUST 写明左键模拟笔点击、右键模拟板载键 1
- **AND** MUST NOT 把该模拟约定描述为系统级或跨应用能力

### Requirement: 响应式与可访问性

站点 SHALL 在桌面与手机宽度下都可用，且不依赖动画才能阅读内容。

#### Scenario: 布局

- **WHEN** 在桌面宽度访问
- **THEN** 内容区 MUST 有最大宽度约束并居中
- **WHEN** 在手机宽度访问
- **THEN** 多列布局 MUST 退化为单列
- **AND** 文本 MUST NOT 溢出视口

#### Scenario: 动效偏好

- **WHEN** 系统开启减少动态效果
- **THEN** 滚动显现与装饰动画 MUST 关闭
- **AND** 所有内容 MUST 保持可见

### Requirement: 自动发布到 GitHub Pages

仓库 SHALL 通过 GitHub Actions 把 `site/` 部署到 GitHub Pages，访客无需构建即可访问。

#### Scenario: 部署触发

- **WHEN** `main` 分支推送或手动触发工作流
- **THEN** 工作流 MUST 先同步图片，再上传 `site/` 并部署到 Pages
- **AND** 工作流权限 MUST 包含 `contents: read`、`pages: write`、`id-token: write`

#### Scenario: 仓库入口

- **WHEN** 访客打开 GitHub 仓库首页
- **THEN** README 顶部 MUST 提供在线站点链接
- **AND** 链接 MUST 指向该仓库的 GitHub Pages 地址

#### Scenario: 在线可访问

- **WHEN** 部署完成
- **THEN** Pages 地址 MUST 返回成功状态
- **AND** 页面 HTML MUST 包含产品名称与设备型号
