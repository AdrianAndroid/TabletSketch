// Tools/screenshots/main.js — 生成 README 功能截图。
//
// 复用 ui-test 的离屏方式：不显示窗口、不启动 HID、不抢焦点，用隔离的 userData。
// 页面里所有画面都由真实前端渲染，笔迹经 ts:hid 注入同一个事件源，不是贴图。
//
//   Web/app/node_modules/.bin/electron Tools/screenshots/main.js
//
// 输出：Docs/images/features/*.png

const { app, BrowserWindow, nativeTheme } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

// README 截图固定浅色；TS_THEME=dark 可生成深色版本做人工核对。
nativeTheme.themeSource = process.env.TS_THEME === "dark" ? "dark" : "light";

app.setPath("userData", "/tmp/ts-screenshots-profile");
if (app.dock) app.dock.hide();

const ROOT = path.resolve(__dirname, "../..");
const INDEX = path.join(ROOT, "Resources/Sketch/index.html");
const PRELOAD = path.join(ROOT, "Web/app/preload.js");
const OUT = path.join(ROOT, "Docs/images/features");

function waitFor(win, expression, timeoutMs = 20000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = async () => {
      try {
        const value = await win.webContents.executeJavaScript(expression, true);
        if (value) return resolve(value);
      } catch {
        /* 页面还没就绪 */
      }
      if (Date.now() - started > timeoutMs) return reject(new Error("timeout: " + expression));
      setTimeout(tick, 100);
    };
    tick();
  });
}

// 公共前置：清空画布、复位工具/面板、伪造「手写板已连接」，并画一笔示例笔迹。
const PREP = String.raw`
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const br = window.tabletSketch;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const demo = (what) => window.dispatchEvent(new CustomEvent("tablet:demo", { detail: what }));
  const hid = (detail) => document.dispatchEvent(new CustomEvent("ts:hid", { detail }));
  const pen = (ph, x, y, p = 0.5) => hid({ t: "pen", ph, x, y, p });
  const keys = (kind, list) => window.dispatchEvent(new CustomEvent("tablet:keys", { detail: { kind, keys: list, source: "pen" } }));
  const status = (state, message) => window.dispatchEvent(new CustomEvent("tablet:hid-status", { detail: { state, message } }));

  const stroke = async (points, p = 0.5) => {
    pen("began", points[0][0], points[0][1], p);
    for (let i = 1; i < points.length; i++) {
      pen("changed", points[i][0], points[i][1], p);
      await sleep(9);
    }
    pen("ended", points[points.length - 1][0], points[points.length - 1][1], 0);
    await sleep(60);
  };

  // 一段手写感的示例笔画（不同压力 => 不同粗细）
  const sampleInk = async () => {
    br.setTool("freedraw");
    await sleep(120);
    const wave = (x0, y0, len, amp, turns, n) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push([x0 + t * len, y0 + Math.sin(t * Math.PI * 2 * turns) * amp]);
      }
      return pts;
    };
    await stroke(wave(0.10, 0.30, 0.34, 0.055, 1.5, 34), 0.72);
    await stroke(wave(0.12, 0.48, 0.26, 0.040, 1.0, 26), 0.35);
    await stroke([[0.55, 0.26], [0.60, 0.33], [0.66, 0.40], [0.72, 0.47]], 0.50);
    await stroke([[0.52, 0.62], [0.58, 0.57], [0.65, 0.55], [0.72, 0.58], [0.78, 0.64]], 0.85);
    await sleep(120);
  };

  const reset = async () => {
    demo("none");
    // 样式环/面板会收起读数板，这里恢复它，保证每张图都显示压感读数
    $(".ts-tele-chip")?.click();
    br.clearSelection();
    br.clearCanvas();
    br.setTool("freedraw");
    // 每个场景都从默认超细开始，避免上一个场景的粗档串到下一张图
    br.setStyle({ strokeWidth: 2.08 });
    status("ready", "手写板已连接");
    await sleep(220);
  };
`;

// 场景：每个脚本在 PREP 之后执行，返回时截图。
const SCENES = [
  {
    name: "01-overview",
    code: String.raw`
      await reset();
      await sampleInk();
      // 笔悬停：显示跟随光标与读数板
      pen("hover", 0.42, 0.42, 0.62);
      await sleep(180);
    `
  },
  {
    name: "02-pressure",
    code: String.raw`
      await reset();
      br.setTool("freedraw");
      // 默认已是超细（0.5），压感对比用「中」档才看得出手感
      br.setStyle({ strokeWidth: 4 });
      await sleep(100);
      await stroke([[0.10, 0.22], [0.28, 0.22], [0.46, 0.22], [0.64, 0.22], [0.82, 0.22]], 0.01);
      await stroke([[0.10, 0.42], [0.28, 0.42], [0.46, 0.42], [0.64, 0.42], [0.82, 0.42]], 0.20);
      await stroke([[0.10, 0.64], [0.28, 0.64], [0.46, 0.64], [0.64, 0.64], [0.82, 0.64]], 1.0);
      await sleep(120);
    `
  },
  {
    name: "03-pad-band",
    code: String.raw`
      await reset();
      await sampleInk();
      // 画笔为当前工具 => 板载键 7（自由书写）常亮；再按下该键触发瞬时高亮
      br.setTool("freedraw");
      await sleep(140);
      keys("aux", [6]);
      await sleep(70);
    `
  },
  {
    name: "04-style-ring-l1",
    code: String.raw`
      await reset();
      await sampleInk();
      br.selectAll();
      await sleep(140);
      pen("hover", 0.50, 0.48, 0.5);
      await sleep(80);
      demo("radial");
      await sleep(320);
    `
  },
  {
    name: "05-style-ring-l2",
    code: String.raw`
      await reset();
      await sampleInk();
      br.selectAll();
      await sleep(140);
      pen("hover", 0.50, 0.48, 0.5);
      await sleep(80);
      demo("radial");
      await sleep(300);
      // 先悬停到一级「描边」扇区（正上方），再用侧键确认进入二级取值
      const ring = $(".ts-radial");
      if (ring) {
        const r = ring.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const rr = Math.min(r.width, r.height) * 0.31;
        window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { source: "pen", x: cx, y: cy - rr, p: 0.5 } }));
      }
      await sleep(220);
      keys("side", [0]);
      await sleep(320);
    `
  },
  {
    name: "06-tool-ring",
    code: String.raw`
      await reset();
      await sampleInk();
      pen("hover", 0.50, 0.48, 0.5);
      await sleep(80);
      demo("toolring");
      await sleep(320);
    `
  },
  {
    name: "07-style-hover-confirm",
    code: String.raw`
      await reset();
      await sampleInk();
      br.selectAll();
      await sleep(140);
      demo("radial");
      await sleep(300);
      // 把笔尖移到第一个扇区中心，制造悬停高亮（侧键确认的前一帧）
      const ring = $(".ts-radial");
      if (ring) {
        const r = ring.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const rr = Math.min(r.width, r.height) * 0.31;
        window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { source: "pen", x: cx + rr, y: cy, p: 0.5 } }));
      }
      await sleep(220);
    `
  },
  {
    name: "08-pick-under-pen",
    code: String.raw`
      await reset();
      await sampleInk();
      // 笔尖压在一条笔迹上（第三条斜线中段），侧键 1 无选中时自动拾取该图元并开样式环
      pen("hover", 0.63, 0.365, 0.5);
      await sleep(140);
      hid({ t: "side", keys: [0] });
      await sleep(420);
    `
  },
  {
    name: "09-panels",
    code: String.raw`
      await reset();
      await sampleInk();
      demo("more");
      await sleep(300);
    `
  },
  {
    name: "10-library",
    code: String.raw`
      await reset();
      await sampleInk();
      demo("library");
      await sleep(320);
    `
  },
  {
    name: "11-settings",
    code: String.raw`
      await reset();
      await sampleInk();
      demo("settings");
      await sleep(380);
    `
  },
  {
    name: "12-telemetry",
    code: String.raw`
      await reset();
      await sampleInk();
      // 连续笔位让读数板显示压力 / 倾角
      for (let i = 0; i < 12; i++) {
        pen("hover", 0.32 + i * 0.012, 0.44 + Math.sin(i / 2) * 0.02, 0.45 + i * 0.03);
        await sleep(24);
      }
      // payload 的 tx/ty/px 会被 applyHidEvent 合成到 tablet:penpos
      hid({ t: "pen", ph: "hover", x: 0.46, y: 0.44, p: 0.78, px: 12800, tx: 22, ty: -14 });
      await sleep(200);
    `
  }
];

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    show: false,
    width: 1200,
    height: 760,
    deviceScaleFactor: 2,
    webPreferences: { preload: PRELOAD, nodeIntegration: false, contextIsolation: true }
  });
  await win.loadFile(INDEX);
  await waitFor(win, "!!window.tabletSketch?.ready && !!document.querySelector('.ts-stage')");

  for (const scene of SCENES) {
    const expression = `(async () => { ${PREP}\n ${scene.code}\n return true; })()`;
    await win.webContents.executeJavaScript(expression, true);
    await new Promise((r) => setTimeout(r, 180));
    const image = await win.webContents.capturePage();
    const target = path.join(OUT, scene.name + ".png");
    fs.writeFileSync(target, image.toPNG());
    console.log("saved", path.relative(ROOT, target));
  }

  app.quit();
}).catch((error) => {
  console.error("screenshot failed:", error);
  app.exit(1);
});
