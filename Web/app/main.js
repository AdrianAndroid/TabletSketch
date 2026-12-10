// TabletSketch 的 Electron 主进程。
//
// 现阶段只负责三件事：开窗口、加载 Excalidraw 产物、把笔数据转给渲染进程。
// 真正的 HID 读取在 Swift 小工具 tablet-sketch-hid 里，这里通过 spawn 拉起来，
// 逐行读 stdout 的 JSON（见 hid-bridge.js）。

const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  nativeImage,
  nativeTheme,
  dialog,
  shell
} = require("electron");
const path = require("node:path");
const fsp = require("node:fs/promises");
const { HidBridge } = require("./hid-bridge");
const { createProjectStore } = require("./projects");
const { socketPath, startSocket } = require("./draw-socket");
const { createBoard, fileName, projectPath, errorResult } = require("./project-files");

let boardStore = null;
let drawService = null;
function getBoards() {
  if (!boardStore) boardStore = createProjectStore({
    userData: app.getPath("userData"), defaultProject: sketchDir(), handwritingDefault: true,
    trash: (file) => shell.trashItem(file),
    changed: () => { if (win && !win.isDestroyed()) win.webContents.send("ts:boards:changed"); }
  });
  return boardStore;
}

// 开发时指向仓库里的构建产物；打包后 index.html 和本文件一起放在 Resources/app 下
const RENDERER = (() => {
  const packaged = path.join(__dirname, "sketch/index.html");
  const dev = path.join(__dirname, "../../Resources/Sketch/index.html");
  return require("node:fs").existsSync(packaged) ? packaged : dev;
})();
const DEV = !!process.env.TS_DEV;

let win = null;
let hid = null;
let tray = null;
let quitting = false;

// 默认保存位置按 AGENTS.md R4：~/Pictures/TabletSketch/Sketches
function sketchDir() {
  return path.join(app.getPath("pictures"), "TabletSketch", "Sketches");
}

function safeName(name) {
  return String(name || "未命名画布").replace(/[/\\:*?"<>|]/g, "-").slice(0, 60);
}

ipcMain.handle("ts:save-scene", async (_event, { name, scene } = {}) => {
  try {
    const dir = sketchDir();
    await fsp.mkdir(dir, { recursive: true });
    const root = await projectPath(dir);
    const base = safeName(name).replace(/^\.+/, "") || "未命名画布";
    for (let n = 1; ; n += 1) {
      const id = fileName(n === 1 ? base : `${base} ${n}`);
      try {
        await createBoard(root, id, JSON.stringify(scene, null, 2));
        return { ok: true, filePath: path.join(root, id) };
      } catch (error) {
        if (error.code !== "FILE_CONFLICT") throw error;
      }
    }
  } catch (error) {
    return { ok: false, message: error.message };
  }
});

ipcMain.handle("ts:open-scene", async () => {
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "打开画布",
      defaultPath: sketchDir(),
      properties: ["openFile"],
      filters: [{ name: "Excalidraw", extensions: ["excalidraw", "json"] }]
    });
    if (canceled || !filePaths?.length) return { ok: false, canceled: true };
    const raw = await fsp.readFile(filePaths[0], "utf8");
    return { ok: true, scene: JSON.parse(raw), filePath: filePaths[0] };
  } catch (error) {
    return { ok: false, message: error.message };
  }
});

ipcMain.handle("ts:reveal-sketches", () => {
  const { shell } = require("electron");
  const dir = sketchDir();
  fsp.mkdir(dir, { recursive: true }).then(() => shell.openPath(dir));
  return { ok: true, dir };
});

for (const method of ["list", "init", "save", "create", "switch", "rename", "delete", "refresh", "importLegacy", "handwriting"]) {
  ipcMain.handle(`ts:boards:${method}`, (event, payload) => {
    if (event.sender !== win?.webContents) return { ok: false, code: "ACCESS_DENIED", message: "不是当前画布窗口" };
    return getBoards().ui(method, payload);
  });
}

ipcMain.handle("ts:boards:openProject", async (event, payload) => {
  if (event.sender !== win?.webContents) return { ok: false, code: "ACCESS_DENIED", message: "不是当前画布窗口" };
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: "打开项目目录", properties: ["openDirectory"] });
    if (canceled || !filePaths.length) return { canceled: true };
    return getBoards().ui("open", { ...payload, directory: filePaths[0] });
  } catch (error) {
    return errorResult(error);
  }
});

// 导入一个外部 .excalidraw 到当前项目：选文件 → 复制成新画布 → 切到它。
ipcMain.handle("ts:boards:importFile", async (event, payload) => {
  if (event.sender !== win?.webContents) return { ok: false, code: "ACCESS_DENIED", message: "不是当前画布窗口" };
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: "导入画布",
      properties: ["openFile"],
      filters: [{ name: "Excalidraw", extensions: ["excalidraw"] }]
    });
    if (canceled || !filePaths?.length) return { canceled: true };
    return getBoards().ui("importFile", { ...payload, source: filePaths[0] });
  } catch (error) {
    return errorResult(error);
  }
});

// 在访达中显示当前项目目录
ipcMain.handle("ts:reveal-project", async (event, payload) => {
  const { shell } = require("electron");
  if (typeof payload?.directory !== "string" || !payload.directory) return { ok: false, message: "当前不在项目中" };
  shell.showItemInFolder(payload.directory);
  return { ok: true, directory: payload.directory };
});


function buildMenu() {
  const template = [
    {
      label: "TabletSketch",
      submenu: [
        { role: "about", label: "关于 TabletSketch" },
        { type: "separator" },
        {
          label: "保存画布",
          accelerator: "CmdOrCtrl+S",
          click: () => win?.webContents.send("menu:save")
        },
        {
          label: "打开项目…",
          accelerator: "CmdOrCtrl+O",
          click: () => {
            const target = showBoard();
            const request = () => target.webContents.send("menu:open-project");
            if (target.webContents.isLoadingMainFrame()) target.webContents.once("did-finish-load", request);
            else request();
          }
        },
        {
          label: "在访达中显示当前项目",
          accelerator: "CmdOrCtrl+Shift+R",
          click: () => win?.webContents.send("menu:reveal-project")
        },
        { type: "separator" },
        {
          label: "设置…",
          accelerator: "CmdOrCtrl+,",
          click: () => win?.webContents.send("menu:settings")
        },
        { type: "separator" },
        { role: "hide", label: "隐藏" },
        { role: "hideOthers", label: "隐藏其他" },
        { type: "separator" },
        { role: "quit", label: "退出" }
      ]
    },
    {
      label: "编辑",
      submenu: [
        { role: "undo", label: "撤销" },
        { role: "redo", label: "重做" },
        { type: "separator" },
        { role: "cut", label: "剪切" },
        { role: "copy", label: "复制" },
        { role: "paste", label: "粘贴" },
        { role: "selectAll", label: "全选" }
      ]
    },
    {
      label: "视图",
      submenu: [
        {
          label: "样式环",
          click: () => win?.webContents.send("menu:style-ring")
        },
        { type: "separator" },
        { role: "togglefullscreen", label: "进入全屏" },
        { role: "resetZoom", label: "实际大小" },
        { type: "separator" },
        { role: "toggleDevTools", label: "开发者工具" }
      ]
    },
    {
      label: "窗口",
      submenu: [{ role: "minimize", label: "最小化" }, { role: "close", label: "关闭" }]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 760,
    minWidth: 900,
    minHeight: 560,
    // 画布是流式 px 布局（不按整窗比例缩放），所以最大化与全屏都可以放开。
    maximizable: true,
    fullscreenable: true,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#121212" : "#ffffff",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 14, y: 14 },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      // 一会儿要做"网页不吃事件"的输入拦截，先把默认手势关掉
      webgl: true
    }
  });

  // 窗口先出现、内容后填充，避免看到白屏加载过程
  // 启动不抢焦点（app-lifecycle）：窗口照常出现，但不激活应用、不打断当前前台应用。
  // 用户点状态栏图标 / Dock / Command+Tab 时才真正激活。
  win.once("ready-to-show", () => win.showInactive());

  // 双击按键带 = 在最大化与还原之间切换（自己实现，不依赖系统标题栏双击）
  ipcMain.on("ts:toggle-maximize", (event) => {
    if (event.sender !== win?.webContents) return;
    if (win.isFullScreen()) win.setFullScreen(false);
    else if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });

  win.loadFile(RENDERER);

  win.webContents.on("did-finish-load", () => {
    if (DEV) win.webContents.openDevTools({ mode: "detach" });
    // 压感链路自测：TS_SELFTEST=1 npm start
    // 全自动验收：TS_DEMO=1 逐个打开界面并截图，人不在也能核对
    if (process.env.TS_DEMO) runDemo(win);

    if (process.env.TS_SELFTEST) {
      setTimeout(() => win?.webContents.send("pen:selftest"), 3000);
      // 自测画完后抓一张窗口图，便于在无人值守时核对结果
      setTimeout(async () => {
        if (!win) return;
        const image = await win.webContents.capturePage();
        const fs = require("node:fs");
        fs.writeFileSync("/tmp/ts_shot.png", image.toPNG());
        console.log("[ts] 已截图 /tmp/ts_shot.png");
      }, 7000);
    }
  });

  // 独占会把整块板子从系统里拿走，切到别的应用时必须还回去，
  // 否则用户会以为鼠标/笔坏了。回焦再拿回来。
  let releaseTimer = null;
  // 页面里的 console.log 默认不会出现在终端里，排错时等于瞎子。
  win.webContents.on("console-message", (_event, level, message) => {
    console.log("[renderer]", message);
  });

  win.on("blur", () => {
    // 不再失焦即释放：用户要的是笔只在这个应用里生效，
    // 切一下别的窗口就把板子还回去会让她画到一半断掉。
    // 进程退出时系统会自动收回独占，不存在锁死的风险。
    clearTimeout(releaseTimer);
  });
  win.on("focus", () => {
    clearTimeout(releaseTimer);
    if (!hid) startHid();
  });

  // 关窗不是退出应用，页面一销毁就拿不到防抖中的最后一笔：先落盘再销毁。
  // 退出应用时 before-quit 已置 __tsBoardsFlushed，这里直接放行避免重复 flush。
  let closing = false;
  win.on("close", (event) => {
    if (global.__tsBoardsFlushed || !win || win.isDestroyed()) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    win.webContents
      .executeJavaScript("window.deckSketch?.flushScene?.()")
      .then((saved) => { if (saved !== false && win && !win.isDestroyed()) win.destroy(); })
      .catch((error) => console.error("[boards]", error))
      .finally(() => { closing = false; });
  });

  win.on("closed", () => {
    clearTimeout(releaseTimer);
    win = null;
    getBoards().release();
    // R3.6 / app-lifecycle：窗口关闭即停止采集，应用继续驻留菜单栏
    hid?.stop();
    hid = null;
  });

  return win;
}

// ---- 状态栏图标：常驻入口（R0 / app-lifecycle）----
// 左键直接显示窗口，右键才出菜单。macOS 上一旦 setContextMenu，左键就只会弹菜单，
// 所以这里不设置上下文菜单，改用 popUpContextMenu。
function buildTray() {
  if (tray) return;
  const iconPath = path.join(__dirname, "tray", "TrayIconTemplate.png");
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) console.log("[tray] 图标缺失：", iconPath);
  else icon.setTemplateImage(true);

  tray = new Tray(icon);
  tray.setToolTip("TabletSketch");

  const menu = Menu.buildFromTemplate([
    { label: "显示 TabletSketch", click: () => showBoard() },
    {
      label: "打开手写画布文件夹",
      click: () => {
        const dir = sketchDir();
        fsp.mkdir(dir, { recursive: true }).then(() => shell.openPath(dir));
      }
    },
    { type: "separator" },
    { label: "退出 TabletSketch", role: "quit" }
  ]);

  tray.on("click", () => showBoard());
  tray.on("right-click", () => tray.popUpContextMenu(menu));
  console.log("[tray] 已创建菜单栏图标", tray.getBounds());
}

function showBoard() {
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    return win;
  }
  return createWindow();
}

app.whenReady().then(() => {
  startSocket(socketPath(), (data) => getBoards().command(data))
    .then((service) => { drawService = service; })
    .catch((error) => console.error("[draw]", error.message));
  buildMenu();
  buildTray();
  createWindow();
  startHid();
  if (process.env.TS_FAKE) runFakePen();

  app.on("activate", () => {
    showBoard();
  });
});

app.on("window-all-closed", () => {
  // 关窗不退应用：状态栏图标是常驻入口，再打开时重新拉起窗口与 HID。
  // 只有在没有状态栏图标（开发态裸跑）时才跟随窗口退出，避免留下僵尸进程。
  if (!tray) app.quit();
});

app.on("before-quit", async (event) => {
  if (win && !win.isDestroyed() && !global.__tsBoardsFlushed) {
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    try {
      if (await win.webContents.executeJavaScript("window.deckSketch?.flushScene?.()") === false) return;
      global.__tsBoardsFlushed = true;
      await drawService?.close();
      app.quit();
    } catch (error) {
      console.error("[boards]", error);
    } finally {
      quitting = false;
    }
    return;
  }
  drawService?.close();
  hid?.stop();
  hid = null;
});

function runDemo(win) {
  if (!win) return;
  const fs = require("node:fs");
  const steps = [
    { name: "01-shell", code: "document.dispatchEvent(new CustomEvent('ts:selftest'))" },
    { name: "02-menu", code: "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'menu'}))" },
    { name: "03-canvas", code: "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'canvas'}))" },
    { name: "04-library", code: "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'library'}))" },
    {
      name: "04b-library-detail",
      code: "document.querySelector('.ts-lib')?.click()"
    },
    {
      name: "05-radial",
      code: "window.tabletSketch.selectAll(); window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'radial'}))"
    },
    { name: "06-bubble", code: "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'bubble'}))" },
    {
      name: "07-settings",
      code: "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'settings'}))"
    },
    {
      name: "08-sidekey",
      code:
        "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'none'}));" +
        "document.dispatchEvent(new CustomEvent('ts:hid',{detail:{t:'side',keys:[0]}}))"
    },
    {
      name: "09-save",
      code:
        "window.dispatchEvent(new CustomEvent('tablet:demo',{detail:'none'}));" +
        "window.dispatchEvent(new Event('tablet:save'))"
    },
    {
      name: "11-light",
      code: `(() => {
        const send = (ph, x, y, pr) => document.dispatchEvent(new CustomEvent('ts:hid', { detail: { t: 'pen', ph, x, y, p: pr } }));
        window.tabletSketch?.setTool('freedraw');
        setTimeout(() => {
          // 极轻的一笔：压力只有 0.02~0.06，用来验证"轻触也看得见"
          send('began', 0.28, 0.72, 0.02);
          for (let i = 1; i <= 40; i++) {
            const x = 0.28 + i * 0.006;
            const pr = 0.02 + (i / 40) * 0.04;
            setTimeout(() => send('changed', x, 0.72 + Math.sin(i / 6) * 0.02, pr), i * 8);
          }
          setTimeout(() => send('ended', 0.52, 0.72, 0), 40 * 8 + 40);
        }, 200);
      })()`
    },
    {
      name: "10-cursor",
      code:
        "document.dispatchEvent(new CustomEvent('ts:hid',{detail:{t:'pen',ph:'hover',x:0.62,y:0.38}}))"
    }
  ];
  let at = 2800;
  for (const step of steps) {
    at += step.name === "01-shell" ? 1200 : 800;
    setTimeout(() => {
      win?.webContents.executeJavaScript(step.code).catch((error) => {
        console.log("[demo] 步骤失败", step.name, error.message);
      });
    }, at);
    at += 600;
    setTimeout(async () => {
      if (!win) return;
      const image = await win.webContents.capturePage();
      const target = `/tmp/ts_demo_${step.name}.png`;
      fs.writeFileSync(target, image.toPNG());
      console.log("[demo] 截图", target);
    }, at);
  }
}

let penFrameCount = 0;
setInterval(() => {
  if (penFrameCount) {
    console.log("[hid] pen frames/s:", penFrameCount);
    penFrameCount = 0;
  }
}, 1000);

function startHid() {
  if (hid) return;
  hid = new HidBridge({
    onEvent: (payload) => {
      if (payload?.t === "pen") penFrameCount += 1;
      // 原始报文与按键报告一定要落日志，否则按键编码无处对拍
      else if (payload && (payload.t === "raw" || payload.t === "auxraw" || payload.t === "interface" || payload.t === "grabif" || payload.t === "aux" || payload.t === "side" || payload.t === "dflags")) {
        console.log("[hid:raw]", JSON.stringify(payload));
      }
      win?.webContents.send("pen:event", payload);
    },
    onStatus: (status) => {
      console.log("[hid]", status.state, status.message || "");
      win?.webContents.send("pen:status", status);
    }
  });
  hid.start();
}

// 开发用：不碰板子也能验证"采集器之后到画面"这一段
function runFakePen() {
  setTimeout(() => {
    let i = 0;
    const timer = setInterval(() => {
      const t = i / 60;
      const x = 0.2 + t * 0.6;
      const y = 0.5 + Math.sin(t * 6.28) * 0.15;
      const send = (p) => win?.webContents.send("pen:event", p);
      if (i < 10) send({ t: "pen", ph: "hover", x, y, p: 0 });
      else if (i === 10) {
        send({ t: "pen", ph: "began", x, y, p: 0.3 });
        send({ t: "aux", keys: [3] });
      }
      else if (i < 60) send({ t: "pen", ph: "changed", x, y, p: 0.3 + 0.5 * Math.abs(Math.sin(i / 8)) });
      else if (i === 60) { send({ t: "pen", ph: "ended", x, y, p: 0 }); clearInterval(timer); }
      i += 1;
    }, 16);
  }, 3500);

  // 连续"按住"板载键，方便截图确认高亮位置与真机是否对得上
  setInterval(() => {
    win?.webContents.send("pen:event", { t: "aux", keys: [3] });
  }, 220);
}

// 自测：进入手写板模式、切到手写工具、注入一条压力渐变的笔迹。
// 用来验证"HID 数据能否变成带压感的线条"，这是整条链路唯一的真风险点。
ipcMain.on("ts:log", (_event, message) => {
  console.log("[renderer]", message);
});

// 顶栏「缺少输入监控权限」点击后，直接把系统设置开到对应页面
ipcMain.on("ts:open-input-monitoring", () => {
  shell.openExternal(
    "x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent"
  );
});

ipcMain.handle("pen:selftest", async () => {
  if (!win) return false;
  win.webContents.send("pen:selftest");
  return true;
});
