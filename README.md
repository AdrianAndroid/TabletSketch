# TabletSketch

<img src="Docs/images/app-icon.png" alt="TabletSketch 应用图标" width="128" />

**产品主页（中文）：[https://adriandroid.github.io/TabletSketch/](https://adriandroid.github.io/TabletSketch/)**

面向 **XP-Pen Deco 640** 的独立 macOS 压感草图应用。

窗口本身就是板面：上方一排是手写板 8 个板载键的按键带，下方是 16:9 手写区。笔的坐标只映射到手写区，悬停有跟随圆圈，轻触即出墨，压力控制粗细。

![TabletSketch 主界面](Docs/images/features/01-overview.png)

*窗口即板面：上方是 8 个板载键的按键带，下方是 16:9 手写区；右上角绿点是板子连接状态，右侧是自绘浮岛，下方悬浮的是压感 / 倾角读数板。*

## 它现在能做什么

| 能力 | 状态 |
|---|---|
| 笔悬停圆圈跟随 | ✅ 悬停 14pt 空心环，落笔收成 8pt 实心 |
| 轻触出墨 | ✅ 压力下限 0.35，不需要使劲压 |
| 压感控制粗细 | ✅ 0–16383 级压力，整形后映射到线宽；默认中档，笔画与图形同宽 |
| 笔迹限制在手写区 | ✅ 坐标只映射到 `.ts-stage`，手指不会画出界 |
| 板载 8 键识别 | ✅ 按键带上对应位置亮起 |
| 笔侧键 2 个 | ✅ 侧键 1 呼出两级样式环，侧键 2 弹样式气泡 |
| 鼠标当笔用 | ✅ 左键出墨、右键 / `\` 开样式环，系统箭头与小圆点并存 |
| 压感 / 倾斜读数 | ✅ 右上角实时显示原始压力与倾角 |
| 窗口即板面 | ✅ 上按键带 64pt + 下手写区，比例按真机 |
| 样式环 / 浮岛 / 素材库 | ✅ 两级同心环调样式，不依赖 Excalidraw 原生 chrome |
| 项目画布 | ✅ 按目录管理可编辑的 `.excalidraw` 文件；`⌘S` 保存，画布面板可切换、改名、移到废纸篓 |
| 状态栏图标 | ✅ 常驻菜单栏，左键开画板、右键菜单、关窗驻留 |
| 深色模式 | ✅ 跟随系统，也可在设置 → 外观切换浅色/深色，即时生效 |

## 功能截图

以下画面由离屏渲染生成（脚本 `Tools/screenshots/main.js`）：页面是真实前端，笔迹经 `ts:hid` 注入同一个事件源，不是贴图。

### 笔迹与压感

| 压感控制粗细 | 压感 / 倾角读数 |
|---|---|
| ![三档压力对应的线宽](Docs/images/features/02-pressure.png) | ![压感与倾角读数板](Docs/images/features/12-telemetry.png) |
| 同一支笔，轻触到重压，线宽连续变化 | 原始压力 `12800 / 16383`，整形后 `0.91`，倾角 `25°` |

![真机实拍笔迹](Docs/images/app-window.png)

*真机实拍：笔尖在板上走过的每一笔，粗细都来自压力值。*

### 板载键

| 常亮与按下反馈 |
|---|
| ![板载键 7 自由书写常亮，按下时瞬时高亮](Docs/images/features/03-pad-band.png) |
| 按键带常驻显示 1–8：选择 / 矩形 / 菱形 / 椭圆 / 箭头 / 线条 / 自由书写 / 橡皮；当前工具对应的键实色常亮，按下那一刻整卡再亮一层。 |

### 样式环（笔侧键 1）

| 一级：样式类别 | 二级：具体取值 |
|---|---|
| ![样式环一级类别](Docs/images/features/04-style-ring-l1.png) | ![样式环二级取值](Docs/images/features/05-style-ring-l2.png) |
| 描边 / 背景 / 透明度 / 宽度，中心为取消 | 选中描边后展开颜色，中心为返回 |

| 悬停高亮（侧键确认） | 笔尖拾取 |
|---|---|
| ![样式环悬停扇区高亮](Docs/images/features/07-style-hover-confirm.png) | ![笔尖下的图元自动拾取](Docs/images/features/08-pick-under-pen.png) |
| 笔尖停在扇区上会高亮，再按侧键 1 即执行该扇区 | 无选中时把笔尖压在图元上按侧键 1，自动选中并开环 |

### 工具环（笔侧键 2）

| 工具环 |
|---|
| ![工具环](Docs/images/features/06-tool-ring.png) |
| 画笔 / 橡皮 / 矩形 / 箭头等工具扇区；悬停高亮后按侧键 2 确认切换，与笔尖点击等价。 |

### 面板

| 更多菜单 | 素材库 |
|---|---|
| ![更多菜单面板](Docs/images/features/09-panels.png) | ![素材库面板](Docs/images/features/10-library.png) |
| 撤销 / 重做 / 全选 / 图层 / 保存等 | 16 组内置素材，按线框、组件、表单等分类 |

### 设置

![设置面板](Docs/images/features/11-settings.png)

*启动模式、交互开关，以及左 / 右浮岛、笔侧键 1 / 2、板载键、配置档与日志等分区；修改板载键绑定时顶部预览实时跟随。*

## 目标设备

- 型号：XP-Pen Deco 640
- VID / PID：`0x28bd` / `0x2904`
- 有效区：`160 × 90 mm`，原生 **16:9**
- 压感：16384 级（`0..16383`）
- 板载虚拟快捷键：**8 个**
- 笔侧键：**2 个**，可自定义
- 连接：USB HID；不需要 KEXT、DriverKit，也不需要关闭 SIP

本项目**只服务这一台板子**：VID/PID、报文布局、坐标范围、按键数量都按真机硬编码，不做型号探测和多设备兼容（见 `AGENTS.md` R9）。要接第二台设备，属于新需求。

## 为什么单独建仓库

- 不影响既有 `MacAppControlDeck` 的 UI 草图功能。
- 手写板输入、压感、画布锁定、板载键都是高耦合改动，放在独立仓库里迭代更安全。
- 复用宿主项目的 `.excalidraw` 文件格式，未来可择机合并，也可独立发布。

## 怎么跑起来

依赖：macOS、Xcode Command Line Tools（`swift`）、Node.js 18+。

```bash
swift build -c release                 # 编译 Swift HID 采集器
(cd Web/sketch && npm install && npm run build)   # 构建前端到 Resources/Sketch
Scripts/make-app.sh                    # 组装 Build/TabletSketch.app（未签名）
Scripts/install-local.sh               # 固定身份签名 + 覆盖安装到 /Applications 并启动
```

签名身份固定为钥匙串里的 `MacAppControlDeck Self-Signed`（与主项目同一张本机自签证书），不签名不安装。找不到证书会直接失败，不会悄悄降级成 ad-hoc——否则每次重建「输入监控」授权都要重新点一遍。安装后可用 `codesign -d --requirements - /Applications/TabletSketch.app` 确认 designated requirement 是 `certificate root`，不是 `cdhash`。

首次运行需要给 App 授权「输入监控」（系统设置 → 隐私与安全性 → 输入监控）。

## 项目画布与 AI 后台绘图

启动默认进入「手写工作区」，直接显示原来的画布和笔迹，不需要导入。目录项目和 AI 绘图是可选的辅助功能；进入项目后，可以在画布面板点「返回手写工作区」。

- 点右侧浮岛的「画布 → 打开项目」，或按 `⌘O`，选择现有目录。应用只列出直属且有效的 `.excalidraw`；需求文档、图片和子目录不会被导入。空目录可点「新建画布」。每个项目记住上次选中的画布。
- 手动复制或移走文件后，点「画布 → 刷新」，或重新打开项目。损坏、不可读或存在名称歧义的文件会在画布面板给出提示。
- 画布约 1 秒自动保存，也可按 `⌘S`。切换前会保存当前编辑；外部改动或删除导致保存失败时，编辑内容仍留在当前窗口，不会覆盖外部版本。重命名会改变磁盘文件名，删除会移到系统废纸篓。
- 旧版画布不会自动混入已有目录。先打开想接收旧画布的项目，再点「导入旧画布」；应用复制旧数据，不修改旧版文件，重试不覆盖已导入的画布。

### 本机绘图 CLI

先手动运行 TabletSketch。CLI 不会启动或激活应用，不需要联网；可直接写指定的其他项目。`--board` 使用 `list` 返回的 `id`（包括 `.excalidraw` 后缀，重命名后须重新查询）。需要 Node.js 22+；亦可使用应用包内 `Contents/Resources/app/draw-cli.js`。`--scene` 接受文件，或用 `-` 从标准输入读取。

```bash
CLI="$PWD/Web/app/draw-cli.js"  # 在仓库根目录运行
PROJECT="$HOME/Desktop/弹窗治理需求-doc"  # 替换成你已有的项目目录
node "$CLI" list --project "$PROJECT"
node "$CLI" create --project "$PROJECT" --name '准备与入队' --scene Tools/ui-test/example-flow.excalidraw
node "$CLI" get --project "$PROJECT" --board '准备与入队.excalidraw'
```

更新已有画布时，把 `get` 返回的 `revision` 传给 `update`。下面的示例替换整张画布；若要修改局部元素，请先用 `get` 读出 `scene` 后再修改，保留其他元素和 `files`。

```bash
REVISION="$(node "$CLI" get --project "$PROJECT" --board '准备与入队.excalidraw' | node -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).revision')"
node "$CLI" update --project "$PROJECT" --board '准备与入队.excalidraw' --revision "$REVISION" --scene Tools/ui-test/example-flow.excalidraw
```

[示例场景](Tools/ui-test/example-flow.excalidraw) 包含两个步骤框、可编辑文字和连接箭头。CLI 始终输出单行 JSON；失败退出码为 `1`，可识别 `APP_NOT_RUNNING`、`INVALID_PROJECT`、`BOARD_NOT_FOUND`、`FILE_CONFLICT`、`REVISION_CONFLICT` 和 `BOARD_IN_USE` 等。遇到版本冲突先重新读取，遇到 `BOARD_IN_USE` 先在应用里切走。AI 新建当前项目的文件只刷新列表，不切换正在编辑的画布。

### 装到另一台 Mac

Apple Silicon 上执行 `Scripts/make-dist.sh`，产物在 `dist/`：`.dmg`（拖入 Applications，
含《安装说明.txt》）、`.zip` 与 `.sha256`。分发包使用 ad-hoc 签名：首次打开需在
系统设置 → 隐私与安全性 里放行，并手动授予「输入监控」；覆盖安装后可能需重新授权。
未使用 Developer ID、未公证，属本地构建分发。固定签名后这个授权可以长期复用。

调试开关：

| 环境变量 | 作用 |
|---|---|
| `TS_FAKE=1` | 注入正弦笔迹，没有板子也能看界面 |
| `TS_DUMP=1` | 把 HID 原始报文打到日志 |
| `TS_NO_GRAB=1` | 关闭独占尝试 |
| `TS_DEV=1` | 打开 DevTools |
| `TS_NO_ANIM=1` | 关闭样式环动画，方便截图与验收 |

## 架构

```text
Electron 主进程 (Web/app/main.js)
  ├── spawn → tablet-sketch-hid（Swift，HID 采集）
  │     ├── Digitizer 接口 → 笔坐标 / 压力 / 倾斜 / 悬停
  │     └── Generic Desktop 接口 → 板载 8 键（Report ID 6 键盘报告）
  └── BrowserWindow → Excalidraw 画板 (Web/sketch)
        ├── tablet-sketch.js  笔事件路由、压力整形、工具切换
        └── tablet/*          自绘 chrome：按键带、浮岛、样式环、设置
```

- 前端基于 Excalidraw 0.18.1（`Web/vendor/excalidraw`，submodule，未改源码），原生 UI 由 CSS 隐藏，交互全部自绘。
- 打包产物 `Build/TabletSketch.app` 为手工组装；日常版本由 `Scripts/install-local.sh` 用固定身份 `MacAppControlDeck Self-Signed` 签名后覆盖安装到 `/Applications`。
- 画板默认存到 `~/Pictures/TabletSketch/Sketches/`。

## 仓库结构

```text
TabletSketch/
├── AGENTS.md                  # 开发规则（R0–R9）
├── Sources/
│   ├── TabletSketchHID/       # Swift HID 采集器可执行文件
│   └── TabletSketchCore/      # 报文解析、笔状态机
├── Web/
│   ├── app/                   # Electron 外壳、preload、HID 桥
│   ├── sketch/                # 前端包装层源码
│   └── vendor/excalidraw/     # Excalidraw 0.18.1 submodule
├── Resources/Sketch/          # 前端构建产物（由 vite 输出）
├── Scripts/make-app.sh        # 组装 .app
├── openspec/
│   ├── specs/                 # 稳定能力规格（当前实现行为）
│   └── changes/archive/       # 已完成变更
├── Docs/
│   ├── HANDOFF.md             # 交接文档：做过什么、还剩什么、踩过哪些坑
│   ├── research/              # Deco 640 协议预研
│   └── images/features/       # README 功能截图（12 张）
├── Tools/DecoProbe.swift      # 只读 HID 探针
├── Tools/make-icon.swift      # 自绘应用图标（生成 Resources/AppIcon.icns）
├── Tools/ui-test/main.js      # 离屏 UI 回归（不显示窗口、不启动 HID）
└── Tools/screenshots/main.js  # 离屏生成 README 功能截图
```

## OpenSpec 工作流

任何需求先建变更，再动手：

```text
openspec/changes/<change-id>/     proposal.md / design.md / tasks.md / specs/<capability>/spec.md
        ↓ 完成后
openspec/changes/archive/YYYY-MM-DD-<change-id>/
        ↓ 同步
openspec/specs/<capability>/spec.md
```

已归档 61 个变更，稳定规格 9 份：`pen-input`、`canvas-mapping`、`pen-first-ui`、`sketch-document`、`app-settings`、`express-keys`、`app-lifecycle`、`app-icon`、`site-pages`。索引见 `openspec/specs/README.md`。

## 已知限制

这些是实现边界，不是 bug 列表，写在这里免得误解：

1. **板载键会漏到前台应用**。这 8 个键在固件层就是真键盘快捷键，切到浏览器按 7 号键，浏览器也会撤销。
2. **笔仍然驱动系统光标**。Digitizer 与 Generic Desktop 接口的独占在用户态始终返回 `kIOReturnExclusiveAccess`，系统内核 HID 驱动先占。
3. 签名是本机自签（`MacAppControlDeck Self-Signed`），未公证；换机器需要重新信任并授权「输入监控」。
4. 字体仍从 CDN 拉取，与「完全离线」目标有差距。

第 1、2 条的解法与代价见 `Docs/HANDOFF.md` 末尾。

## 路线图

- **P0 / P1 已完成**：只读 HID、压感、轻触起笔、16:9 画布、笔迹限界、板载键、两级样式环、鼠标虚拟笔、浮岛、窗口即板面
- **下一步**：板载键改写成 F13–F20 防外泄、冻结系统光标、签名与图标
- **更远**：压感曲线预设、掌压过滤、平滑与预测、模板

## 不做

系统全局指针接管、KEXT、DriverKit、OCR 手写识别、云同步、多人协作、支持其他型号手写板。

## 许可

沿用 GPL-3.0（见 `LICENSE`）。Excalidraw、React、Vite、字体与素材库的许可见 `THIRD_PARTY_NOTICES.md`。
