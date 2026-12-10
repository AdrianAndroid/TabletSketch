// ui-test/main.js — 离屏浮岛回归测试。
//
// 不显示窗口、不启动 HID、不抢焦点。用隔离的 userData，避免和正在运行的应用打架。
// 用法：
//   Web/app/node_modules/.bin/electron Tools/ui-test/main.js
//
// 结果打印到 stdout，临时项目与独立 profile 在结束时清理。

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { createProjectStore } = require("../../Web/app/projects");
const { emptyScene } = require("../../Web/app/project-files");
const { startSocket, request } = require("../../Web/app/draw-socket");

const temp = fs.mkdtempSync("/tmp/ts-ui-");
const projectA = path.join(temp, "A");
const projectB = path.join(temp, "B");
fs.mkdirSync(projectA);
fs.mkdirSync(projectB);
fs.writeFileSync(path.join(projectA, "00 起始.excalidraw"), emptyScene);
fs.mkdirSync(path.join(temp, "profile"));
app.setPath("userData", path.join(temp, "profile"));
if (app.dock) app.dock.hide();

let win;
const boards = createProjectStore({ userData: app.getPath("userData"), defaultProject: projectA, handwritingDefault: true,
  changed: () => win?.webContents.send("ts:boards:changed") });
for (const method of ["list", "init", "save", "create", "switch", "rename", "delete", "refresh", "importLegacy"]) {
  ipcMain.handle(`ts:boards:${method}`, (_event, payload) => boards.ui(method, payload));
}
ipcMain.handle("ts:boards:handwriting", (_event, payload) => boards.ui("handwriting", payload));
ipcMain.handle("ts:boards:openProject", (_event, payload) => boards.ui("open", { ...payload, directory: payload.project ? projectB : projectA }));

const ROOT = path.resolve(__dirname, "../..");
const INDEX = path.join(ROOT, "Resources/Sketch/index.html");
const PRELOAD = path.join(ROOT, "Web/app/preload.js");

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
      setTimeout(tick, 120);
    };
    tick();
  });
}

const SCENARIO = String.raw`(async () => {
  const results = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail: String(detail) });
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
  const topAt = (x, y) => document.elementFromPoint(x, y);
  const inClosest = (x, y, sel) => !!topAt(x, y)?.closest?.(sel);
  const cell = (i) => $$(".ts-cell")[i];
  // 浮岛顺序用户可自定义，回归一律按动作 id 找格子，不写死下标
  const currentLayout = () =>
    window.__tsLayout || JSON.parse(localStorage.getItem("tablet.layout.v2") || "{}");
  const islandIds = () => currentLayout()?.surfaces?.rightIsland?.ids || [];
  const cellFor = (id) => cell(islandIds().indexOf(id));
  const panelTitle = () => $(".ts-panel-title")?.textContent?.trim() || null;
  const click = (el) => el?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  const closePanel = () => click($(".ts-panel-close"));
  const pointer = (type, x, y, target, button = 0) =>
    (target || window).dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, clientX: x, clientY: y,
      button, buttons: type === "pointerup" ? 0 : (button === 0 ? 1 : 2),
      pointerId: 77, pointerType: "mouse", isPrimary: true
    }));

  // 用 ts:hid 模拟真实笔报告，client 坐标转归一化后送进同一个事件源
  const penClient = (phase, clientX, clientY) => {
    const s = $(".ts-stage")?.getBoundingClientRect();
    if (!s) return;
    document.dispatchEvent(new CustomEvent("ts:hid", {
      detail: {
        t: "pen", ph: phase,
        x: (clientX - s.left) / Math.max(1, s.width),
        y: (clientY - s.top) / Math.max(1, s.height),
        p: 0.5
      }
    }));
  };

  // ---------- 结构 ----------
  const island = $(".ts-island");
  log("浮岛存在", !!island);
  const cells = $$(".ts-cell");
  log("浮岛格数 = 配置项 + 更多", cells.length === islandIds().length + 1,
      cells.length + " vs " + islandIds().length + "+1");
  const grip = $(".ts-island-grip");
  const gr = grip ? grip.getBoundingClientRect() : null;
  log("拖动手柄可命中（≥12px 高）", !!gr && gr.height >= 12 && gr.width >= 12, gr ? Math.round(gr.width) + "x" + Math.round(gr.height) : "missing");
  if (gr) {
    const g = center(grip);
    log("手柄中心命中手柄", inClosest(g.x, g.y, ".ts-island-grip"), topAt(g.x, g.y)?.className || "");
  }

  // ---------- 读数板避让 ----------
  const tele = $(".ts-tele");
  if (tele) {
    const a = $(".ts-island").getBoundingClientRect();
    const b = tele.getBoundingClientRect();
    const overlap = !(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top);
    log("读数板与浮岛不重叠", !overlap, Math.round(b.left) + ".." + Math.round(b.right) + " vs " + Math.round(a.left) + ".." + Math.round(a.right));
    log("读数板固定在右上", b.left > window.innerWidth / 2 && b.top < 120,
        Math.round(b.left) + "," + Math.round(b.top));
  } else {
    log("读数板与浮岛不重叠", false, "读数板不存在");
  }

  // ---------- 拖动换边 ----------
  if (gr) {
    const before = island.className;
    let g = center($(".ts-island-grip"));
    const r0 = $(".ts-island").getBoundingClientRect();
    pointer("pointerdown", g.x, g.y, $(".ts-island-grip"));
    pointer("pointermove", g.x - 150, g.y, window);
    await sleep(160);
    const r1 = $(".ts-island").getBoundingClientRect();
    log("拖动实时跟手", Math.abs(r1.left - (r0.left - 150)) < 8,
        Math.round(r1.left - r0.left) + "," + Math.round(r1.top - r0.top));
    pointer("pointerup", g.x - 150, g.y, window);
    await sleep(280);
    log("跟手后仍吸附到右侧", $(".ts-island").className.includes("ts-island--right"), $(".ts-island").className);

    g = center($(".ts-island-grip"));
    pointer("pointerdown", g.x, g.y, $(".ts-island-grip"));
    pointer("pointermove", 70, g.y, window);
    pointer("pointerup", 70, g.y, window);
    await sleep(280);
    const afterLeftDrag = $(".ts-island").getBoundingClientRect();
    log("拖动被禁在右半区", afterLeftDrag.left >= window.innerWidth * 0.55 - 2,
        Math.round(afterLeftDrag.left) + " vs " + Math.round(window.innerWidth * 0.55));
    log("浮岛不吸附到左侧", !$(".ts-island").className.includes("ts-island--left"), before + " -> " + $(".ts-island").className);
    log("位置已持久化", !!localStorage.getItem("tablet.island.pos"), localStorage.getItem("tablet.island.pos") || "null");

    g = center($(".ts-island-grip"));
    pointer("pointerdown", g.x, g.y, $(".ts-island-grip"));
    pointer("pointermove", window.innerWidth - 70, g.y, window);
    pointer("pointerup", window.innerWidth - 70, g.y, window);
    await sleep(260);
    log("拖动回到右侧", $(".ts-island").className.includes("ts-island--right"), $(".ts-island").className);

    // 读数板固定右上，不随工具岛换边
    const t2 = $(".ts-tele");
    if (t2) {
      const bi = t2.getBoundingClientRect();
      log("读数板固定右上", bi.left > window.innerWidth / 2 && bi.top < 120,
          Math.round(bi.left) + "," + Math.round(bi.top));
    }
    // 双击把手复位
    const gg = center($(".ts-island-grip"));
    $(".ts-island-grip").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: gg.x, clientY: gg.y }));
    await sleep(300);
    const rr = $(".ts-island").getBoundingClientRect();
    log("双击把手复位到右侧", $(".ts-island").className.includes("ts-island--right"), $(".ts-island").className);
    log("复位后垂直居中", Math.abs((rr.top + rr.bottom) / 2 - window.innerHeight / 2) < 20,
        Math.round((rr.top + rr.bottom) / 2) + " vs " + Math.round(window.innerHeight / 2));

    // 非选择工具下，笔必须能直接拖动把手（把手本身就是拖动入口）
    click(cellFor("eraser"));
    await sleep(120);
    const toolBeforeDrag = window.tabletSketch?.getTool?.();
    g = center($(".ts-island-grip"));
    const smallX = g.x - Math.min(8, gr.width / 4);
    const beforeSmall = $(".ts-island").getBoundingClientRect().left;
    penClient("began", g.x, g.y);
    penClient("changed", smallX, g.y);
    await sleep(160);
    const duringSmall = $(".ts-island").getBoundingClientRect().left;
    log("笔在把手内小幅移动即跟手", Math.abs(duringSmall - beforeSmall) > 4,
        Math.round(duringSmall - beforeSmall) + "px, hit=" + (topAt(smallX, g.y)?.className || ""));
    penClient("ended", smallX, g.y);
    await sleep(120);

    const inkBeforeDrag = window.tabletSketch?.getSceneElements?.().length || 0;
    g = center($(".ts-island-grip"));
    penClient("began", g.x, g.y);
    penClient("changed", g.x - 120, g.y);
    penClient("changed", 70, g.y);
    penClient("ended", 70, g.y);
    await sleep(300);
    const penDragged = $(".ts-island").getBoundingClientRect();
    log("非选择工具下笔可拖动浮岛且禁左", penDragged.left >= window.innerWidth * 0.55 - 2,
        toolBeforeDrag + " left=" + Math.round(penDragged.left));
    log("拖浮岛不在画布落笔", (window.tabletSketch?.getSceneElements?.().length || 0) === inkBeforeDrag,
        "before=" + inkBeforeDrag + " after=" + (window.tabletSketch?.getSceneElements?.().length || 0));
    log("笔拖浮岛不改写工具", window.tabletSketch?.getTool?.() === toolBeforeDrag,
        window.tabletSketch?.getTool?.());

    // 复位到右侧，避免影响后续断言
    g = center($(".ts-island-grip"));
    pointer("pointerdown", g.x, g.y, $(".ts-island-grip"));
    pointer("pointermove", window.innerWidth - 70, g.y, window);
    pointer("pointerup", window.innerWidth - 70, g.y, window);
    await sleep(260);
  }

  // ---------- 面板遮挡 ----------
  closePanel();
  click(cellFor("menu"));
  await sleep(160);
  log("点「菜单」打开面板", panelTitle() === "菜单", panelTitle());
  const panel = $(".ts-panel");
  if (panel) {
    const p = center(panel);
    const top = topAt(p.x, p.y);
    log("面板中心在最上层", inClosest(p.x, p.y, ".ts-panel"), top?.className || top?.tagName || "null");
    const c = center(cells[3]);
    log("面板打开时浮岛仍可点", inClosest(c.x, c.y, ".ts-island"), topAt(c.x, c.y)?.className || "null");
  } else {
    log("面板中心在最上层", false, "面板没出现");
  }

  // ---------- 面板内按钮 ----------
  const rows = $$(".ts-panel .ts-row");
  log("菜单含「设置…」", rows.some((r) => r.textContent.includes("设置")), rows.map((r) => r.textContent.trim()).join(" | "));
  const settingsRow = rows.find((r) => r.textContent.includes("设置"));
  if (settingsRow) {
    const sr = center(settingsRow);
    const hit = topAt(sr.x, sr.y);
    log("「设置…」在最上层可点", !!hit?.closest?.(".ts-row"), hit?.className || hit?.tagName || "null");
    click(hit);
    await sleep(220);
    log("设置窗打开", !!$(".ts-card"), $(".ts-card-title")?.textContent || "");
    const navTexts = $$(".ts-nav-item").map((n) => n.textContent.trim());
    log("设置含「布局」分组四页", ["左浮动岛", "右浮动岛", "手写笔键 1", "手写笔键 2"].every((label) => navTexts.includes(label)), navTexts.join(" | "));
    log("板载键重复入口已移除", !navTexts.includes("板载键"), navTexts.join(" | "));
    log("设置含「配置档」页", navTexts.includes("配置档"), "");
    log("设置含「图形样式」页", navTexts.includes("图形样式"), navTexts.join(" | "));
    log("旧死设置页已删除", !navTexts.includes("样式环") && !navTexts.includes("更多") && !navTexts.includes("气泡"), "");

    // 关闭按钮必须排除窗口拖动区，否则鼠标点击被 Electron 吞掉。
    const closeBtn = $(".ts-settings-head .ts-panel-close");
    log("设置 X 按钮排除拖动区", !!closeBtn && getComputedStyle(closeBtn).webkitAppRegion === "no-drag",
        closeBtn ? getComputedStyle(closeBtn).webkitAppRegion : "missing");

    // 右岛布局页：候选池、顺序列表、预览、排布参数。
    const rightNav = $$(".ts-nav-item").find((n) => n.textContent.includes("右浮动岛"));
    click(rightNav);
    await sleep(180);
    log("右岛页有界面预览", !!$(".ts-lp[data-geometry='grid']"), "");
    log("右岛预览为图标网格", $$(".ts-lp-grid .ts-lp-cell").length > 0, String($$(".ts-lp-grid .ts-lp-cell").length));
    log("右岛预览尾部有更多", !!$(".ts-lp-grid .ts-lp-cell[data-ts-id='more']"), "");
    log("右岛页有顺序列表", $$(".ts-layout-chip").length > 0, String($$(".ts-layout-chip").length));
    log("右岛页有候选池", $$(".ts-layout-pool-item").length > 0, String($$(".ts-layout-pool-item").length));
    log("右岛候选池排除样式类别", !$$(".ts-layout-pool-label").some((n) => n.textContent.includes("样式类别")), "");

    // 笔键 1 页：样式取值可编辑。
    const key1Nav = $$(".ts-nav-item").find((n) => n.textContent.includes("手写笔键 1"));
    click(key1Nav);
    await sleep(180);
    log("键1页有界面预览", !!$(".ts-lp[data-geometry='ring']"), "");
    log("键1预览为 SVG 扇区环", $$(".ts-lp-ring .ts-lp-sector").length > 0, String($$(".ts-lp-ring .ts-lp-sector").length));
    log("键1预览含更多扇区", !!$(".ts-lp-ring .ts-lp-sector[data-ts-id='more']"), "");
    log("键1页有样式取值编辑", !!$(".ts-values-block"), "");
    const valuesHead = $(".ts-values-head");
    if (valuesHead) {
      click(valuesHead);
      await sleep(120);
      log("样式取值可展开编辑", !!$(".ts-values-body"), "");
    }

    click($(".ts-settings-head .ts-panel-close"));
    await sleep(120);
  }
  closePanel();
  await sleep(80);

  // ---------- 每个工具格 ----------
  const toolCases = [
    ["pen", "freedraw", "笔"], ["eraser", "eraser", "擦"], ["hand", "hand", "手"],
    ["select", "selection", "选"], ["rectangle", "rectangle", "矩"], ["ellipse", "ellipse", "椭"],
    ["arrow", "arrow", "箭"], ["text", "text", "字"], ["diamond", "diamond", "菱"],
    ["line", "line", "线"], ["image", "image", "图"]
  ];
  for (const [id, tool, label] of toolCases) {
    const c = cellFor(id);
    if (!c) { log("工具 " + label, false, "格子不存在"); continue; }
    const r = center(c);
    const hit = topAt(r.x, r.y);
    if (!hit?.closest?.(".ts-cell")) { log("工具 " + label, false, "被遮挡: " + (hit?.className || hit?.tagName)); continue; }
    click(hit);
    await sleep(90);
    const got = window.tabletSketch?.getTool?.();
    log("工具 " + label + " 生效", got === tool, "got=" + got);
    closePanel();
    await sleep(40);
  }

  // ---------- 笔点浮岛工具格：工具保持 ----------
  const stage = $(".ts-stage");
  const penAt = (el, phase, nx, ny) => {
    const s = stage?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    const x = r ? (r.left + r.width / 2 - s.left) / s.width : nx;
    const y = r ? (r.top + r.height / 2 - s.top) / s.height : ny;
    document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "pen", ph: phase, x, y, p: 0.5 } }));
  };
  const penClickCell = (el) => { penAt(el, "began"); penAt(el, "ended"); };

  click(cellFor("select"));
  await sleep(120);
  log("笔测试前置：选工具已生效", window.tabletSketch?.getTool?.() === "selection", window.tabletSketch?.getTool?.());

  penClickCell(cellFor("eraser"));
  await sleep(150);
  log("笔点浮岛工具格生效", window.tabletSketch?.getTool?.() === "eraser", window.tabletSketch?.getTool?.());
  await sleep(200);
  log("笔点后工具保持不跳回画笔", window.tabletSketch?.getTool?.() === "eraser", window.tabletSketch?.getTool?.());

  if (stage) {
    const s = stage.getBoundingClientRect();
    const probe = topAt(s.left + s.width * 0.45, s.top + s.height * 0.55);
    log("画布空白落点未被 UI 遮挡", !probe?.closest?.("[data-ts-ui]"), probe?.className || probe?.tagName || "null");

    // 选矩形后用笔落画布：began 阶段工具不应被改写成画笔
    click(cellFor("rectangle"));
    await sleep(120);
    penAt(null, "began", 0.45, 0.55);
    await sleep(30);
    const penToolOnBegan = window.tabletSketch?.getTool?.();
    penAt(null, "ended", 0.45, 0.55);
    await sleep(180);
    log("笔落画布不改写工具", penToolOnBegan === "rectangle", "began=" + penToolOnBegan);

    // 鼠标走同样流程，对比 began 阶段是否一致
    click(cellFor("rectangle"));
    await sleep(120);
    const mx = s.left + s.width * 0.55;
    const my = s.top + s.height * 0.55;
    pointer("pointerdown", mx, my, topAt(mx, my));
    await sleep(30);
    const mouseToolOnDown = window.tabletSketch?.getTool?.();
    pointer("pointerup", mx, my, window);
    await sleep(180);
    log("笔与鼠标落笔工具一致", penToolOnBegan === mouseToolOnDown,
        "pen=" + penToolOnBegan + " mouse=" + mouseToolOnDown);
  } else {
    log("画布空白落点未被 UI 遮挡", false, ".ts-stage 不存在");
    log("笔落画布不改写工具", false, ".ts-stage 不存在");
    log("笔与鼠标落笔工具一致", false, ".ts-stage 不存在");
  }

  // ---------- 面板：画布 / 素材 ----------
  closePanel();
  click(cellFor("canvas"));
  await sleep(140);
  log("点「画布」打开面板", (panelTitle() || "").startsWith("画布"), panelTitle());
  closePanel();

  click(cellFor("library"));
  await sleep(400);
  log("点「素材」打开面板", (panelTitle() || "").startsWith("素材"), panelTitle());

  // 素材详情：缩略图 + 点击直接贴到画布
  const firstLibrary = $$(".ts-lib")[0];
  if (firstLibrary) {
    click(firstLibrary);
    let waited = 0;
    while (waited < 6000 && !$$(".ts-lib-thumb svg").length) {
      await sleep(200);
      waited += 200;
    }
    log("素材缩略图渲染", $$(".ts-lib-thumb svg").length > 0, $$(".ts-lib-thumb svg").length + " / " + $$(".ts-lib-item").length);
    const beforeElements = window.tabletSketch?.getSceneElements?.() || [];
    const beforeCount = beforeElements.length;
    const beforeIds = new Set(beforeElements.map((element) => element.id));
    const toolBeforeInsert = window.tabletSketch?.getTool?.();
    const firstItem = $(".ts-lib-item");
    if (firstItem) {
      const r = center(firstItem);
      const hit = topAt(r.x, r.y);
      log("素材项在最上层可点", !!hit?.closest?.(".ts-lib-item"), hit?.className || hit?.tagName || "null");
      click(hit || firstItem);
      await sleep(600);
      const afterElements = window.tabletSketch?.getSceneElements?.() || [];
      const afterCount = afterElements.length;
      log("点击素材贴到画布", afterCount > beforeCount, beforeCount + " -> " + afterCount);
      log("插入后进入选中态", (window.tabletSketch?.getContext?.().selectedCount || 0) > 0, "");
      log("插入后素材面板关闭", !$(".ts-panel") && !$(".ts-lib-detail"),
          "panel=" + !!$(".ts-panel") + " detail=" + !!$(".ts-lib-detail"));
      log("插入后分类高亮清除", !$(".ts-lib.is-on"), $(".ts-lib.is-on")?.textContent || "none");
      log("插入后工具恢复", window.tabletSketch?.getTool?.() === toolBeforeInsert,
          toolBeforeInsert + " -> " + window.tabletSketch?.getTool?.());
      const added = afterElements.filter((element) => !beforeIds.has(element.id));
      const commonGroups = added.length
        ? added.reduce((acc, element) =>
            acc.filter((id) => (element.groupIds || []).includes(id)), added[0].groupIds || [])
        : [];
      log("多元素素材作为一个组", added.length > 1 && commonGroups.length > 0,
          added.length + " 个元素 / 共同组 " + commonGroups.length);
    } else {
      log("点击素材贴到画布", false, "详情里没有素材项");
    }
  } else {
    log("素材缩略图渲染", false, "素材库列表为空");
  }
  closePanel();

  // ---------- 更多面板 ----------
  closePanel();
  // 清掉刚才插入素材的选中，验证「无选中置灰」
  window.tabletSketch?.clearSelection?.();
  await sleep(180);
  log("清空选中", (window.tabletSketch?.getContext?.().selectedCount || 0) === 0,
      window.tabletSketch?.getContext?.().selectedCount);
  click($(".ts-cell--more"));
  await sleep(160);
  log("点「更多」打开面板", panelTitle() === "更多", panelTitle());
  const moreRows = $$(".ts-panel .ts-row").map((r) => ({
    text: r.textContent.replace(/\s+/g, " ").trim(),
    disabled: r.classList.contains("is-disabled")
  }));
  const has = (t) => moreRows.some((r) => r.text.includes(t));
  log("更多含 撤销/重做", has("撤销") && has("重做"), "");
  log("更多含 样式环", has("样式环"), "");
  log("更多含 副本/删除/全选", has("副本") && has("删除") && has("全选"), "");
  log("更多含 图层与链接", has("图层与链接"), "");
  log("更多含 保存/适应", has("保存画布") && has("适应画布"), "");
  const styleRow = $$(".ts-panel .ts-row").find((r) => r.textContent.includes("样式环"));
  log("无选中时「样式环」置灰", !!styleRow && styleRow.classList.contains("is-disabled"), styleRow?.className || "missing");
  closePanel();

  // ---------- 统一光标 ----------
  window.dispatchEvent(new CustomEvent("tablet:mousepos", { detail: { x: 500, y: 600, down: false } }));
  await sleep(150);
  const mouseTransform = $(".ts-pen-cursor")?.style.transform || "";
  log("鼠标带动同一个指示器", mouseTransform.includes("500") && mouseTransform.includes("600"), mouseTransform || "missing");
  log("没有鼠标专属小点", !$(".ts-mouse-dot"), $(".ts-mouse-dot") ? "still present" : "removed");

  click(cellFor("rectangle"));
  await sleep(250);
  log("矩形工具显示十字", !!$(".ts-pen-cursor.is-cross"), $(".ts-pen-cursor")?.className || "missing");
  log("系统光标未被隐藏", getComputedStyle(document.body).cursor !== "none", getComputedStyle(document.body).cursor);

  click(cellFor("select"));
  await sleep(250);
  log("选择工具回到圆环", !$(".ts-pen-cursor.is-cross"), $(".ts-pen-cursor")?.className || "missing");

  // ---------- 样式环扇区必须不透明 ----------
  const probeSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  probeSvg.setAttribute("width", "20");
  probeSvg.setAttribute("height", "20");
  probeSvg.innerHTML = '<path class="ts-radial-path" d="M0 0 L10 0 L10 10 Z"></path>' +
    '<path class="ts-radial-path is-hover" d="M0 0 L10 0 L10 10 Z"></path>';
  document.body.appendChild(probeSvg);
  const radialFills = Array.from(probeSvg.querySelectorAll("path")).map((p) => getComputedStyle(p).fill);
  const isSolidFill = (value) => /^rgb\(/.test(value || "") && !/^rgba\(/.test(value || "");
  log("样式环普通扇区实色", isSolidFill(radialFills[0]), radialFills[0] || "missing");
  log("样式环高亮扇区实色", isSolidFill(radialFills[1]), radialFills[1] || "missing");
  probeSvg.remove();

  // ---------- 笔侧键 2 工具环 ----------
  window.dispatchEvent(new CustomEvent("tablet:keys", { detail: { kind: "side", keys: [1], source: "pen" } }));
  await sleep(180);
  log("侧键2打开环形菜单", !!$(".ts-radial"), $(".ts-radial") ? "shown" : "missing");
  log("工具环内圈9槽", $$(".ts-radial-inner .ts-radial-slot").length === 9,
      $$(".ts-radial-inner .ts-radial-slot").length + " 槽");
  log("侧键2不再弹样式气泡", !$(".ts-bubble"), $(".ts-bubble") ? "still shown" : "hidden");
  const moreSlot = $('.ts-radial [data-ts-radial-key="more"]');
  log("工具环含更多入口", !!moreSlot, moreSlot ? "found" : "missing");
  if (moreSlot) {
    click(moreSlot);
    await sleep(180);
    log("更多展开5个外圈槽位", $$(".ts-radial-outer .ts-radial-slot").length === 5,
        $$(".ts-radial-outer .ts-radial-slot").length + " 槽");
    const arrowSlot = $('.ts-radial [data-ts-radial-key="arrow"]');
    if (arrowSlot) {
      click(arrowSlot);
      await sleep(180);
      log("工具环点选切换工具", window.tabletSketch?.getTool?.() === "arrow",
          window.tabletSketch?.getTool?.() || "missing");
      log("点选后工具环关闭", !$(".ts-radial"), $(".ts-radial") ? "still shown" : "closed");
    }
  }

  // ---------- 锁槽：工具锁而非元素锁 ----------
  const getLockCell = () => cellFor("lock");
  const lockCell = getLockCell();
  log("浮岛锁槽存在", !!lockCell && lockCell.title.includes("锁"), lockCell?.title || "missing");
  if (lockCell) {
    const beforeAllLocked = window.tabletSketch?.getContext?.().allLocked;
    click(lockCell);
    await sleep(520);
    log("点锁槽开启工具锁", window.tabletSketch?.getToolLocked?.() === true,
        String(window.tabletSketch?.getToolLocked?.()));
    log("锁槽开启显示当前态", !!getLockCell()?.classList.contains("is-on"), getLockCell()?.className || "missing");
    log("点锁槽不改元素锁定态", window.tabletSketch?.getContext?.().allLocked === beforeAllLocked,
        String(beforeAllLocked) + " -> " + String(window.tabletSketch?.getContext?.().allLocked));
    click(getLockCell());
    await sleep(520);
    log("再点锁槽关闭工具锁", window.tabletSketch?.getToolLocked?.() === false,
        String(window.tabletSketch?.getToolLocked?.()));
    log("锁槽关闭取消当前态", !getLockCell()?.classList.contains("is-on"), getLockCell()?.className || "missing");
  }

  // ---------- 左侧样式浮动岛 ----------
  window.tabletSketch?.clearSelection?.();
  await sleep(500);
  log("无选中时左侧样式岛隐藏", !$(".ts-left-style"), $(".ts-left-style") ? "still shown" : "hidden");

  // 造一个矩形并选中，等 400ms 轮询刷新左岛上下文
  const beforeRect = window.tabletSketch?.getSceneElements?.().length || 0;
  click(cellFor("rectangle")); // 矩形
  await sleep(100);
  const rs = $(".ts-stage")?.getBoundingClientRect();
  if (rs) {
    const rx = rs.left + rs.width * 0.32;
    const ry = rs.top + rs.height * 0.38;
    pointer("pointerdown", rx, ry, topAt(rx, ry));
    pointer("pointermove", rx + 90, ry + 60, window);
    pointer("pointerup", rx + 90, ry + 60, window);
  }
  await sleep(200);
  window.tabletSketch?.selectAll?.();
  await sleep(520);
  const rectCount = window.tabletSketch?.getSceneElements?.().length || 0;
  log("左岛测试前置：已有选中图元", rectCount > beforeRect && (window.tabletSketch?.getContext?.().selectedCount || 0) > 0,
      beforeRect + " -> " + rectCount + " sel=" + (window.tabletSketch?.getContext?.().selectedCount || 0));
  log("有选中时左侧样式岛显示", !!$(".ts-left-style"), $(".ts-left-style") ? "shown" : "missing");

  const styleBtns = $$(".ts-left-style [data-ts-style-key]");
  log("左岛显示类别按钮", styleBtns.length > 0, styleBtns.length + " 类");
  const strokeBtn = styleBtns.find((b) => b.getAttribute("data-ts-style-key") === "stroke");
  log("左岛含描边类别", !!strokeBtn, styleBtns.map((b) => b.getAttribute("data-ts-style-key")).join(","));

  if (strokeBtn) {
    const sr = center(strokeBtn);
    // 快速掠过：停留不足 100ms 不展开
    window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { x: sr.x, y: sr.y, down: false } }));
    await sleep(45);
    window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { x: sr.x + 500, y: sr.y, down: false } }));
    await sleep(150);
    log("笔掠过不展开取值条", !$(".ts-left-style-values"), $(".ts-left-style-values") ? "expanded" : "collapsed");

    // 悬停 100ms：高亮并自动展开取值条（笔位置经 tablet:penpos，与真实笔同一事件源）
    window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { x: sr.x, y: sr.y, down: false } }));
    await sleep(340);
    // 重新取节点：悬停会触发展开与重渲染，旧引用可能不是当前按钮。
    const hoveredBtn = $$(".ts-left-style [data-ts-style-key]").find(
      (b) => b.getAttribute("data-ts-style-key") === "stroke"
    );
    log("笔悬停类别按钮高亮", !!hoveredBtn?.classList.contains("is-hover"), hoveredBtn?.className || "missing");
    const values = $(".ts-left-style-values");
    log("悬停即展开取值条", !!values, values ? "expanded" : "missing");

    // 点击已展开的类别：幂等保持展开，不收起
    click(strokeBtn);
    await sleep(120);
    log("点击类别保持展开", !!$(".ts-left-style-values"), $(".ts-left-style-values") ? "expanded" : "collapsed");
    if (values) {
      const vals = $$(".ts-left-style-value");
      log("取值条用现有预设", vals.length >= 6, vals.length + " 项");
      const bg = getComputedStyle(values).backgroundColor;
      log("取值条背景不透明", /^rgb\(/.test(bg || "") && !/^rgba\(/.test(bg || ""), bg);
      log("取值条在 data-ts-ui 内", !!values.closest("[data-ts-ui]"), "");

      // 笔悬停取值项应高亮（笔位置经 tablet:penpos，不靠 CSS :hover）
      const hoverTarget = vals.find((v) => !v.classList.contains("is-current")) || vals[0];
      const hr = center(hoverTarget);
      window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { x: hr.x, y: hr.y, down: false } }));
      await sleep(120);
      log("笔悬停取值项高亮", hoverTarget.classList.contains("is-hover"), hoverTarget.className);
      // 笔移回类别按钮，取值项高亮应清除
      window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { x: sr.x, y: sr.y, down: false } }));
      await sleep(120);
      log("笔移开取值项清除高亮", !hoverTarget.classList.contains("is-hover"), hoverTarget.className);

      // 点击一个与当前颜色不同的取值，样式应改变且取值条收起。
      // （stroke 预设里「黑」可能正好等于当前色，必须挑真正不同的值）
      const strokeBefore = window.tabletSketch?.getContext?.().style?.strokeColor;
      const target = vals.find((v) => {
        const swatch = v.querySelector(".ts-left-style-swatch");
        const color = swatch ? getComputedStyle(swatch).backgroundColor : "";
        if (!color || color === "rgba(0, 0, 0, 0)") return false;
        // 把 #1e1e1e 转成 rgb(30,30,30) 比较
        const hex = /^#([0-9a-f]{6})$/i.exec(strokeBefore || "");
        if (!hex) return true;
        const rgb = "rgb(" + parseInt(hex[1].slice(0,2),16) + ", " + parseInt(hex[1].slice(2,4),16) + ", " + parseInt(hex[1].slice(4,6),16) + ")";
        return color !== rgb;
      }) || vals.find((v) => !v.classList.contains("is-current")) || vals[0];
      click(target);
      // 点击后立即把笔移出左岛，避免残留悬停定时器在收起后重新展开。
      window.dispatchEvent(new CustomEvent("tablet:penpos", { detail: { x: 6, y: 6, down: false } }));
      await sleep(320);
      const strokeAfter = window.tabletSketch?.getContext?.().style?.strokeColor;
      log("点击取值应用样式", strokeAfter !== strokeBefore, strokeBefore + " -> " + strokeAfter);
      log("点击取值后收起", !$(".ts-left-style-values"), $(".ts-left-style-values") ? "still expanded" : "collapsed");
      // 后续样式环测试依赖初始黑，恢复原值避免测试间串味
      if (strokeBefore && strokeAfter !== strokeBefore) {
        window.tabletSketch.setStyle({ strokeColor: strokeBefore });
      }
    }
  }

  // 无选中再隐藏，验证 hover 订阅随组件卸载
  window.tabletSketch?.clearSelection?.();
  await sleep(520);
  log("清空选中后左岛隐藏", !$(".ts-left-style"), $(".ts-left-style") ? "still shown" : "hidden");

  document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "pen", ph: "hover", x: 0.5, y: 0.5 } }));
  await sleep(160);
  const penTransform = $(".ts-pen-cursor")?.style.transform || "";
  log("手写笔驱动同一指示器", penTransform.length > 0 && penTransform !== mouseTransform, penTransform || "missing");

  // 让鼠标重新成为最后活动源，再移出
  window.dispatchEvent(new CustomEvent("tablet:mousepos", { detail: { x: 420, y: 520, down: false } }));
  await sleep(100);
  window.dispatchEvent(new CustomEvent("tablet:mousepos", { detail: null }));
  await sleep(120);
  // 光标 DOM 常驻，靠 display 控制显隐（避免高频挂载/卸载）
  const hiddenCursor = $(".ts-pen-cursor");
  log(
    "鼠标移出隐藏指示器",
    !hiddenCursor || hiddenCursor.style.display === "none",
    hiddenCursor ? "display=" + (hiddenCursor.style.display || "visible") : "no dom"
  );
  window.dispatchEvent(new CustomEvent("tablet:mousepos", { detail: { x: 430, y: 530, down: false } }));
  await sleep(120);
  const shownCursor = $(".ts-pen-cursor");
  log(
    "鼠标移入恢复指示器",
    !!shownCursor && shownCursor.style.display !== "none" && shownCursor.style.transform.includes("430"),
    shownCursor?.style.transform || "missing"
  );

  // ---------- 双排布局不溢出 ----------
  const ir = $(".ts-island").getBoundingClientRect();
  log("浮岛在窗口内", ir.top >= 0 && ir.bottom <= window.innerHeight && ir.left >= 0 && ir.right <= window.innerWidth,
      Math.round(ir.top) + ".." + Math.round(ir.bottom) + " / " + window.innerHeight);

  // ---------- 图形样式页（独立打开，避免打乱工具测试流程） ----------
  window.dispatchEvent(new Event("tablet:open-settings"));
  await sleep(220);
  const shapeNav = $$(".ts-nav-item").find((n) => n.textContent.includes("图形样式"));
  log("设置含图形样式页", !!shapeNav, "");
  if (shapeNav) {
    click(shapeNav);
    await sleep(180);
    const blocks = $$(".ts-shape-block");
    log("图形样式页列出图元", blocks.length >= 9, String(blocks.length));
    const rectBlock = blocks.find((b) => b.querySelector(".ts-shape-head")?.textContent.includes("矩"));
    if (rectBlock) {
      const options = Array.from(rectBlock.querySelectorAll(".ts-shape-option"));
      const strokeOption = options.find((o) => o.textContent.includes("描边"));
      log("矩形样式含描边勾选", !!strokeOption && strokeOption.querySelector("input")?.checked === true,
          strokeOption?.querySelector("input")?.checked);
      log("图形样式用勾选框", options.length > 0 && options.every((o) => !!o.querySelector("input[type=checkbox]")),
          options.length + " 项");
    }
  }
  click($(".ts-settings-head .ts-panel-close"));
  await sleep(120);
  log("图形样式测试后设置窗已关闭", !$(".ts-settings"), $(".ts-settings") ? "still open" : "closed");

  // ---------- 拖拽排序：实时预览 + 落坑保存 + 取消回退（独立打开） ----------
  window.dispatchEvent(new Event("tablet:open-settings"));
  await sleep(220);
  const dragNav = $$(".ts-nav-item").find((n) => n.textContent.includes("右浮动岛"));
  if (dragNav) {
    click(dragNav);
    await sleep(180);
    const labels = () => $$(".ts-layout-chip").map((c) => c.getAttribute("data-ts-id") || c.querySelector("span")?.textContent || "");
    const previewItems = () =>
      $$(".ts-lp-grid .ts-lp-cell")
        .map((x) => x.getAttribute("data-ts-id"))
        .filter((id) => id && id !== "more");
    const stored = () => JSON.parse(localStorage.getItem("tablet.layout.v2") || "{}")?.surfaces?.rightIsland?.ids || [];
    const fireDrag = (el, type) => {
      const dt = typeof DataTransfer === "function" ? new DataTransfer() : null;
      el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    };

    const before = labels();
    const storedBefore = stored().join(",");
    if (before.length >= 3) {
      // 拖动中：列表与形态预览都实时重排，但配置尚未写入。
      const chips = $$(".ts-layout-chip");
      fireDrag(chips[0], "dragstart");
      await sleep(80);
      fireDrag(chips[2], "dragover");
      await sleep(140);
      const during = labels();
      log("拖动中列表实时重排", during.join("|") !== before.join("|"), before.join(",") + " -> " + during.join(","));
      log("拖动中形态预览同步更新", previewItems().join("|") === during.join("|"), previewItems().join(","));
      log("拖动中源项有拖动态", $$(".ts-layout-chip.is-dragging").length === 1, String($$(".ts-layout-chip.is-dragging").length));
      log("拖动中落坑位有标记", $$(".ts-layout-chip.is-drop-target").length === 1, String($$(".ts-layout-chip.is-drop-target").length));
      log("拖动中尚未写入配置", stored().join(",") === storedBefore, stored().join(","));

      // 落坑：drop 后才写入配置，且写入结果与预览一致。
      fireDrag($(".ts-layout-list"), "drop");
      await sleep(160);
      const storedAfter = stored().join(",");
      log("落坑后配置已写入", storedAfter !== storedBefore, storedBefore + " -> " + storedAfter);
      log("落坑后列表与预览一致", labels().join("|") === previewItems().join("|"), labels().join(","));
      log("落坑后拖动态已清除", $$(".ts-layout-chip.is-dragging").length === 0, String($$(".ts-layout-chip.is-dragging").length));

      // 再拖一次但取消：列表回退，配置不变。
      const beforeCancel = labels();
      const storedCancel = stored().join(",");
      const chips2 = $$(".ts-layout-chip");
      fireDrag(chips2[0], "dragstart");
      await sleep(80);
      fireDrag(chips2[2], "dragover");
      await sleep(140);
      const duringCancel = labels();
      log("取消前拖动确实改变了顺序", duringCancel.join("|") !== beforeCancel.join("|"), duringCancel.join(","));
      fireDrag(chips2[2], "dragend");
      await sleep(140);
      log("取消拖动后列表回退", labels().join("|") === beforeCancel.join("|"), beforeCancel.join(",") + " -> " + labels().join(","));
      log("取消拖动不写入配置", stored().join(",") === storedCancel, stored().join(","));
    }

    // 在预览网格上直接拖动：预览自身既是拖动源，也是落坑目标。
    const beforePreviewDrag = previewItems();
    const storedPreviewDrag = stored().join(",");
    const cells = $$(".ts-lp-grid .ts-lp-cell[data-ts-id]").filter((c) => c.getAttribute("data-ts-id") !== "more");
    if (cells.length >= 3) {
      fireDrag(cells[0], "dragstart");
      await sleep(80);
      fireDrag(cells[2], "dragover");
      await sleep(140);
      log("预览上拖动实时重排", previewItems().join("|") !== beforePreviewDrag.join("|"), beforePreviewDrag.join(",") + " -> " + previewItems().join(","));
      log("预览拖动中列表同步", labels().join("|") === previewItems().join("|"), labels().join(","));
      log("预览拖动中源项有拖动态", $$(".ts-lp-cell.is-dragging").length === 1, String($$(".ts-lp-cell.is-dragging").length));
      log("预览拖动中未写配置", stored().join(",") === storedPreviewDrag, stored().join(","));
      fireDrag($(".ts-lp-grid"), "drop");
      await sleep(160);
      log("预览落坑后配置已写入", stored().join(",") !== storedPreviewDrag, storedPreviewDrag + " -> " + stored().join(","));
      log("预览落坑后列表与预览一致", labels().join("|") === previewItems().join("|"), labels().join(","));
    }
  }
  click($(".ts-settings-head .ts-panel-close"));
  await sleep(120);
  log("拖拽测试后设置窗已关闭", !$(".ts-settings"), $(".ts-settings") ? "still open" : "closed");

  // ---------- 键位统一：键位页下拉 + 顶部图标（独立打开） ----------
  window.dispatchEvent(new Event("tablet:open-settings"));
  await sleep(220);
  const keysNav = $$(".ts-nav-item").find((n) => n.textContent.trim() === "键位");
  log("设置含「键位」页", !!keysNav, "");
  if (keysNav) {
    click(keysNav);
    await sleep(180);
    const selects = $$(".ts-field-control select");
    log("键位页 8 行下拉", selects.length === 8, String(selects.length));
    log("下拉含全部动作组", $$(".ts-field-control select optgroup").length >= 3, String($$(".ts-field-control select optgroup").length));
    log("键位页有恢复默认", $$(".ts-btn").some((b) => b.textContent.includes("恢复板载键默认")), "");

    // 顶部 8 键等距平分、每键含编号与图标。
    const bandKeys = $$(".ts-band-key");
    log("顶部 8 键卡片", bandKeys.length === 8, String(bandKeys.length));
    log("每键含圆形编号+图标", bandKeys.every((k) => !!k.querySelector(".ts-band-key-num") && !!k.querySelector(".ts-band-key-icon svg")), "");
    if (bandKeys.length === 8) {
      const centers = bandKeys.map((k) => { const r = k.getBoundingClientRect(); return r.left + r.width / 2; });
      const gaps = centers.slice(1).map((c, i) => c - centers[i]);
      const even = gaps.every((g) => Math.abs(g - gaps[0]) < 2);
      log("8 键等距平分宽度", even && Math.abs(centers[0] - centers[7]) > 100, gaps.map((g) => Math.round(g)).join(","));
    }

    // 改第 1 个下拉的绑定：写入 onboardKeys.ids，顶部图标随之变化。
    const first = selects[0];
    const beforeIcon = $(".ts-band-key .ts-band-key-icon")?.innerHTML || "";
    const target = Array.from(first.options).find((o) => o.value === "undo");
    if (target) {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      setter?.call(first, "undo");
      first.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(180);
      const ids = JSON.parse(localStorage.getItem("tablet.layout.v2") || "{}")?.surfaces?.onboardKeys?.ids || [];
      log("下拉改绑定写入配置", ids[0] === "undo", ids[0]);
      const afterIcon = $(".ts-band-key .ts-band-key-icon")?.innerHTML || "";
      log("顶部图标随绑定变化", afterIcon !== beforeIcon, "changed=" + (afterIcon !== beforeIcon));
      // 恢复默认，避免污染后续。
      const restoreBtn = $$(".ts-btn").find((b) => b.textContent.includes("恢复板载键默认"));
      if (restoreBtn) { click(restoreBtn); await sleep(120); }
    }
  }
  click($(".ts-settings-head .ts-panel-close"));
  await sleep(120);
  log("键位测试后设置窗已关闭", !$(".ts-settings"), $(".ts-settings") ? "still open" : "closed");

  // ---------- 浮岛列数自动：默认双列、按列填充、更多末尾 ----------
  const grid = $(".ts-island-grid");
  log("浮岛默认双列（16 格）", grid?.getAttribute("data-columns") === "2", grid?.getAttribute("data-columns"));
  const gridStyle = grid ? getComputedStyle(grid) : null;
  log("双列为按列填充", gridStyle?.gridAutoFlow === "column", gridStyle?.gridAutoFlow);
  const rowTrack = (gridStyle?.gridTemplateRows || "").trim().split(/\s+/).filter(Boolean).length;
  log("双列第一列固定 10 行", rowTrack === 10, String(rowTrack));
  const gridCells = $$(".ts-island-grid .ts-cell");
  const moreCell = $(".ts-cell--more");
  log("更多按钮固定在最后一格", gridCells.length > 0 && gridCells[gridCells.length - 1] === moreCell,
      gridCells.indexOf(moreCell) + 1 + "/" + gridCells.length);
  if (gridCells.length >= 12) {
    const c0 = gridCells[0].getBoundingClientRect();
    const c1 = gridCells[1].getBoundingClientRect();
    const c9 = gridCells[9].getBoundingClientRect();
    const c10 = gridCells[10].getBoundingClientRect();
    log("按列填充：前两格同列纵向排列", Math.abs(c0.left - c1.left) < 2 && c1.top > c0.top,
        Math.round(c0.left) + "," + Math.round(c0.top) + " / " + Math.round(c1.left) + "," + Math.round(c1.top));
    log("按列填充：第 11 格换到右列", c10.left - c9.left > 20,
        Math.round(c9.left) + " -> " + Math.round(c10.left));
  }

  // 用布局广播把可见格数减到 10（9 内容格 + 更多），验证自动切单列，再恢复。
  const layoutRaw = JSON.parse(localStorage.getItem("tablet.layout.v2") || "null");
  if (layoutRaw?.surfaces?.rightIsland) {
    const originalLimit = layoutRaw.surfaces.rightIsland.limit;
    layoutRaw.surfaces.rightIsland.limit = 9;
    localStorage.setItem("tablet.layout.v2", JSON.stringify(layoutRaw));
    window.dispatchEvent(new CustomEvent("tablet:layout", { detail: layoutRaw }));
    await sleep(180);
    const singleGrid = $(".ts-island-grid");
    const singleCells = $$(".ts-island-grid .ts-cell");
    log("格数减到 10 自动切单列", singleGrid?.getAttribute("data-columns") === "1", singleGrid?.getAttribute("data-columns"));
    log("单列共 10 格（9+更多）", singleCells.length === 10, String(singleCells.length));
    log("单列更多仍在最后", singleCells[singleCells.length - 1] === $(".ts-cell--more"), "tail=" + (singleCells[singleCells.length - 1]?.className || ""));
    log("单列为按行填充", getComputedStyle(singleGrid).gridAutoFlow === "row", getComputedStyle(singleGrid).gridAutoFlow);
    // 恢复默认配置，避免污染后续缩放段。必须构造新对象引用，否则 setLayout 会跳过重渲染。
    const restored = JSON.parse(JSON.stringify(layoutRaw));
    restored.surfaces.rightIsland.limit = originalLimit;
    localStorage.setItem("tablet.layout.v2", JSON.stringify(restored));
    window.dispatchEvent(new CustomEvent("tablet:layout", { detail: restored }));
    await sleep(180);
    log("恢复后回到双列", $(".ts-island-grid")?.getAttribute("data-columns") === "2", $(".ts-island-grid")?.getAttribute("data-columns"));
  }

  // 设置面板不再提供手动列数选项。
  window.dispatchEvent(new Event("tablet:open-settings"));
  await sleep(200);
  const rightNavForColumns = $$(".ts-nav-item").find((n) => n.textContent.includes("右浮动岛"));
  if (rightNavForColumns) {
    click(rightNavForColumns);
    await sleep(180);
    const allLabels = $$(".ts-field-label, label, .ts-field").map((n) => n.textContent).join(" ");
    log("设置已移除手动列数选项", !allLabels.includes("列数") && !allLabels.includes("单列") && !allLabels.includes("双列"),
        allLabels.slice(0, 120));
  }

  // 设置 → 应用 → 外观：浅色 / 深色 / 跟随系统
  const appearanceNav = $$(".ts-nav-item").find((n) => n.textContent.includes("外观"));
  log("设置含外观页", !!appearanceNav, appearanceNav?.textContent || "missing");
  if (appearanceNav) {
    click(appearanceNav);
    await sleep(180);
    const segment = (label) => $$(".ts-segment").find((b) => b.textContent.trim() === label);
    const bodyBg = () => getComputedStyle(document.body).backgroundColor;
    click(segment("浅色"));
    await sleep(220);
    log("设置切浅色即时生效", bodyBg() === "rgb(255, 255, 255)" && localStorage.getItem("tablet.theme.mode") === "light",
        bodyBg() + " / " + localStorage.getItem("tablet.theme.mode"));
    click(segment("深色"));
    await sleep(220);
    log("设置切深色即时生效", bodyBg() === "rgb(18, 18, 18)" && localStorage.getItem("tablet.theme.mode") === "dark",
        bodyBg() + " / " + localStorage.getItem("tablet.theme.mode"));
    click(segment("跟随系统"));
    await sleep(220);
    log("可恢复跟随系统", localStorage.getItem("tablet.theme.mode") === "system",
        localStorage.getItem("tablet.theme.mode"));
  }
  click($(".ts-settings-head .ts-panel-close"));
  await sleep(120);
  log("列数测试后设置窗已关闭", !$(".ts-settings"), $(".ts-settings") ? "still open" : "closed");

  // 板载键常亮态跟随当前工具（与右浮岛同语义）
  const bandOn = () => $$(".ts-band-key").map((el) => el.classList.contains("is-on"));
  const padIds = () => currentLayout()?.surfaces?.onboardKeys?.ids || [];
  const penIndex = padIds().indexOf("pen");
  const eraserIndex = padIds().indexOf("eraser");
  log("出厂顺序：自由书写在 7、橡皮在 8", penIndex === 6 && eraserIndex === 7, padIds().join(","));
  window.tabletSketch?.setTool?.("freedraw");
  await sleep(520);
  let onFlags = bandOn();
  log("板载键画笔格常亮", onFlags[penIndex] === true, JSON.stringify(onFlags));
  window.tabletSketch?.setTool?.("eraser");
  await sleep(520);
  onFlags = bandOn();
  log("切到橡皮后仅橡皮格常亮", onFlags[eraserIndex] === true && onFlags[penIndex] === false, JSON.stringify(onFlags));

  // 侧键 1 样式环：无选中时按笔尖坐标拾取图元
  const pickCanvas = document.querySelector("canvas.excalidraw__canvas.interactive") || document.querySelector("canvas.excalidraw__canvas");
  const pr = pickCanvas?.getBoundingClientRect();
  if (pr) {
    const px = Math.round(pr.left + pr.width * 0.5);
    const py = Math.round(pr.top + pr.height * 0.5);
    const sideKey1 = () => document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "side", keys: [0] } }));
    const closeRadial = () => $(".ts-radial-center")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    const br = window.tabletSketch;
    br.loadScene({ elements: [] });
    br.setTool("freedraw");
    await sleep(180);
    penClient("began", px - 140, py);
    await sleep(90);
    penClient("changed", px - 70, py);
    await sleep(90);
    penClient("changed", px, py);
    await sleep(90);
    penClient("changed", px + 70, py);
    await sleep(90);
    penClient("changed", px + 140, py);
    await sleep(90);
    penClient("ended", px + 140, py);
    await sleep(280);
    log("拾取测试前置有笔迹", (br.getSceneElements?.().length || 0) > 0, String(br.getSceneElements?.().length));
    br.clearSelection();
    await sleep(120);
    sideKey1();
    await sleep(750);
    log("笔尖命中后自动选中", br.getContext?.()?.selectedCount === 1, String(br.getContext?.()?.selectedCount));
    log("命中后样式环打开", !!$(".ts-radial"), $(".ts-radial") ? "open" : ($(".ts-toast")?.textContent || ""));
    log("拾取后工具已恢复", br.getTool?.() === "freedraw", br.getTool?.());
    closeRadial();
    await sleep(200);

    // 笔尖下无图元：保持原 toast，不打开样式环
    br.clearSelection();
    await sleep(120);
    penClient("hover", px - 400, py + 260);
    await sleep(120);
    sideKey1();
    await sleep(650);
    log("空白处不自动选中", br.getContext?.()?.selectedCount === 0, String(br.getContext?.()?.selectedCount));
    log("空白处保持原提示", ($(".ts-toast")?.textContent || "").includes("先选中图形"), $(".ts-toast")?.textContent || "");
    log("空白处不打开样式环", !$(".ts-radial"), $(".ts-radial") ? "open" : "closed");

    // 笔尖压在右浮岛 UI 上：不拾取它下面的图元
    const uiCell = $(".ts-cell")?.getBoundingClientRect();
    if (uiCell) {
      penClient("hover", uiCell.left + uiCell.width / 2, uiCell.top + uiCell.height / 2);
      await sleep(120);
      sideKey1();
      await sleep(650);
      log("笔尖在浮岛上不误选", br.getContext?.()?.selectedCount === 0, String(br.getContext?.()?.selectedCount));
    }

    // 笔已离板：不按最后落点拾取
    document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "pen", ph: "leave" } }));
    await sleep(120);
    sideKey1();
    await sleep(450);
    log("离板后不自动选中", br.getContext?.()?.selectedCount === 0, String(br.getContext?.()?.selectedCount));
    log("离板后保持原提示", ($(".ts-toast")?.textContent || "").includes("先选中图形"), $(".ts-toast")?.textContent || "");

    // 已有选中时，也要改选指针下的另一个图元
    br.loadScene({ elements: [] });
    br.setTool("freedraw");
    await sleep(160);
    const strokeAt = async (y) => {
      penClient("began", px - 120, y);
      await sleep(50);
      for (let i = 1; i <= 6; i++) {
        penClient("changed", px - 120 + i * 40, y);
        await sleep(35);
      }
      penClient("ended", px + 120, y);
      await sleep(220);
    };
    const y1 = py - 140;
    const y2 = py + 140;
    await strokeAt(y1);
    const id1 = br.getSceneElements()[0]?.id;
    await strokeAt(y2);
    const id2 = br.getSceneElements()[1]?.id;
    penClient("hover", px, y1);
    await sleep(160);
    sideKey1();
    await sleep(650);
    const picked1 = br.getSelectedIds?.() || [];
    closeRadial();
    await sleep(200);
    penClient("hover", px, y2);
    await sleep(160);
    sideKey1();
    await sleep(650);
    const picked2 = br.getSelectedIds?.() || [];
    closeRadial();
    await sleep(200);
    log(
      "已选中时改选指针下图元",
      !!picked1[0] && !!picked2[0] && picked1[0] !== picked2[0] && picked1[0] === id1 && picked2[0] === id2,
      String(picked1[0]) + " -> " + String(picked2[0]) + " (expect " + String(id1) + " -> " + String(id2) + ")"
    );
  }

  // 侧键确认环悬停扇区：键1样式环 / 键2工具环
  const wheelCanvas = document.querySelector("canvas.excalidraw__canvas.interactive") || document.querySelector("canvas.excalidraw__canvas");
  const wr = wheelCanvas?.getBoundingClientRect();
  if (wr) {
    const brW = window.tabletSketch;
    const wx = Math.round(wr.left + wr.width * 0.5);
    const wy = Math.round(wr.top + wr.height * 0.5);
    const sideW = (n) => document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "side", keys: [n] } }));
    const keysW = () => $$(".ts-radial-slot").map((g) => g.getAttribute("data-ts-radial-key"));
    const hoverKey = () => $$(".ts-radial-slot").find((g) => g.querySelector(".ts-radial-path.is-hover"))?.getAttribute("data-ts-radial-key");
    const hoverArea = async (i) => {
      const count = keysW().length;
      const step = 360 / count;
      const rad = (45 + Math.max(240, 180 + 15 * count) / 2) / 2;
      const a = (-90 + i * step) * Math.PI / 180;
      penClient("hover", wx + rad * Math.cos(a), wy + rad * Math.sin(a));
      await sleep(220);
    };

    brW.loadScene({ elements: [] });
    brW.setTool("freedraw");
    await sleep(150);
    penClient("began", wx - 140, wy); await sleep(80);
    penClient("changed", wx, wy); await sleep(80);
    penClient("changed", wx + 140, wy); await sleep(80);
    penClient("ended", wx + 140, wy); await sleep(250);
    brW.selectAll();
    await sleep(150);
    const colorBefore = brW.getContext()?.style?.strokeColor;
    penClient("hover", wx, wy); await sleep(120);
    sideW(0); await sleep(300);
    log("侧键1弹出样式环", !!$(".ts-radial"));
    await hoverArea(0);
    log("一级描边扇区悬停", hoverKey() === "stroke", String(hoverKey()));
    sideW(0); await sleep(300);
    log("按键1确认进入二级", keysW().some((k) => k && k.includes(":")), keysW().join(","));
    await hoverArea(1);
    sideW(0); await sleep(300);
    log("按键1确认写入取值", brW.getContext()?.style?.strokeColor !== colorBefore,
        colorBefore + " -> " + brW.getContext()?.style?.strokeColor);
    log("确认后样式环关闭", !$(".ts-radial"));

    // 笔宽七档：样式环二级含发丝/极细/超细/细/中/粗/最粗，发丝档写入 0.15
    penClient("hover", wx, wy); await sleep(120);
    sideW(0); await sleep(300);
    const widthCat = $$(".ts-radial-slot").find((g) => g.dataset.tsRadialKey === "strokeWidth")
      || $$(".ts-radial-slot").find((g) => (g.dataset.tsRadialKey || "").startsWith("strokeWidth:"));
    if (!widthCat) {
      // 一级类别较多时宽度可能在「更多」外环，先展开
      const moreSlot = $$(".ts-radial-slot").find((g) => g.dataset.tsRadialKey === "more");
      if (moreSlot) { click(moreSlot); await sleep(260); }
    }
    const widthSlot = $$(".ts-radial-slot").find((g) => g.dataset.tsRadialKey === "strokeWidth");
    log("一级样式环含宽度类别", !!widthSlot, keysW().join(","));
    if (widthSlot) {
      click(widthSlot); await sleep(300);
      const widthKeys = keysW().filter((k) => k && k.startsWith("strokeWidth:"));
      log("宽度二级为七档", widthKeys.length === 7, widthKeys.join(","));
      log(
        "宽度含发丝/极细/超细",
        ["0.15", "0.29", "0.56", "7.72"].every((k) => widthKeys.includes("strokeWidth:" + k)),
        widthKeys.join(",")
      );
      const widthSvg = $$(".ts-radial-slot svg").map((svg) => svg.innerHTML.trim());
      log(
        "宽度七档图标互不相同",
        widthSvg.length === 7 && new Set(widthSvg).size === 7,
        widthSvg.length + " / " + new Set(widthSvg).size + " unique"
      );
      const hairline = $$(".ts-radial-slot").find((g) => g.dataset.tsRadialKey === "strokeWidth:0.15");
      if (hairline) {
        click(hairline); await sleep(300);
        const widthNow = brW.getContext?.()?.style?.strokeWidth;
        log("发丝档写入 0.15", Math.abs(Number(widthNow) - 0.15) < 0.005, String(widthNow));
      }
    }
    if ($(".ts-radial")) {
      $(".ts-radial-center")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      await sleep(200);
    }

    // 悬停中心 / 环外按键，等同点中心
    penClient("hover", wx, wy); await sleep(120);
    sideW(0); await sleep(300);
    log("中心测试环已打开", !!$(".ts-radial"));
    penClient("hover", wx, wy); await sleep(220);
    sideW(0); await sleep(300);
    log("悬停中心按键1关闭环", !$(".ts-radial"));

    // 交叉键：样式环里按键2无动作
    penClient("hover", wx, wy); await sleep(120);
    sideW(0); await sleep(300);
    await hoverArea(0);
    const colorCross = brW.getContext()?.style?.strokeColor;
    sideW(1); await sleep(300);
    log("样式环里按键2无动作", !!$(".ts-radial") && brW.getContext()?.style?.strokeColor === colorCross,
        "open=" + !!$(".ts-radial") + " color=" + brW.getContext()?.style?.strokeColor);
    $(".ts-radial-center")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await sleep(200);

    // 工具环：按键2开 → 悬停 → 按键2确认
    const toolBefore = brW.getTool();
    penClient("hover", wx, wy); await sleep(120);
    sideW(1); await sleep(300);
    log("侧键2弹出工具环", !!$(".ts-radial") && keysW().includes("more"), keysW().join(","));
    await hoverArea(1);
    sideW(1); await sleep(300);
    log("按键2确认工具并关环", !$(".ts-radial"), toolBefore + " -> " + brW.getTool());

    // 笔已离板：不响应确认
    penClient("hover", wx, wy); await sleep(120);
    sideW(1); await sleep(300);
    log("离板测试环已打开", !!$(".ts-radial"));
    document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "pen", ph: "leave" } }));
    await sleep(120);
    sideW(1); await sleep(300);
    log("离板后按键2不确认", !!$(".ts-radial"));
    penClient("hover", wx, wy); await sleep(120);
    $(".ts-radial-center")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await sleep(200);

    // 鼠标入口打开的环，笔键仍可确认鼠标高亮的扇区
    penClient("hover", wx, wy); await sleep(120);
    brW.selectAll();
    await sleep(200);
    window.dispatchEvent(new Event("tablet:open-style-ring"));
    await sleep(700);
    log("鼠标入口样式环打开", !!$(".ts-radial"), "selected=" + brW.getContext()?.selectedCount);
    const svgEl = $(".ts-radial-svg");
    const paths = $$(".ts-radial-slot path");
    if (svgEl && paths.length > 1) {
      const path = paths[1];
      const pt = path.getPointAtLength(path.getTotalLength() * 0.25);
      const m = path.getScreenCTM();
      const sx = m.a * pt.x + m.c * pt.y + m.e;
      const sy = m.b * pt.x + m.d * pt.y + m.f;
      svgEl.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: sx, clientY: sy }));
      await sleep(240);
      log("鼠标高亮扇区", !!hoverKey(), String(hoverKey()));
      const colorMouse = brW.getContext()?.style?.strokeColor;
      sideW(0); await sleep(300);
      log("笔键确认鼠标环", !$(".ts-radial") || keysW().some((k) => k && k.includes(":")),
          colorMouse + " -> " + brW.getContext()?.style?.strokeColor);
    }
  }

  // ==== 笔迹按帧批量派发回归 ====
  // 验证同帧多个 changed 全部按序派发（不丢点）、began/ended 即时、鼠标路径不受影响。
  {
    const brB = window.tabletSketch;
    const canvas = $("canvas.excalidraw__canvas.interactive") || $("canvas.excalidraw__canvas");
    const stage = $(".ts-stage");
    brB.clearSelection();
    brB.clearCanvas();
    brB.setTool("freedraw");
    closePanel();
    // 关掉上一组遗留的任意浮层（scrim 点击 = closeAll），再重置 strokeSource
    $(".ts-scrim")?.click();
    document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "pen", ph: "leave" } }));
    await sleep(200);

    const r = stage.getBoundingClientRect();
    const norm = (i) => ({ x: 0.12 + 0.1 * i, y: 0.3 + 0.05 * i });
    const seen = [];
    const onMove = (e) => {
      if (e.pointerType === "pen" && e.pointerId === 8801) {
        seen.push({ x: e.clientX, y: e.clientY, p: e.pressure });
      }
    };
    canvas.addEventListener("pointermove", onMove);

    // 起笔即时：began 派发后立刻应有 pointerdown（这里只统计 move，单独记 down）
    const downs = [];
    const ups = [];
    const onDown = (e) => { if (e.pointerId === 8801) downs.push(e.clientX); };
    const onUp = (e) => { if (e.pointerId === 8801) ups.push(e.clientX); };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);

    const send = (ph, pt, p = 0.5) => document.dispatchEvent(new CustomEvent("ts:hid", {
      detail: { t: "pen", ph, x: pt.x, y: pt.y, p }
    }));

    send("began", norm(0));
    // began 必须即刻派发 down，不等帧：同步检查
    log("起笔即时派发 down", downs.length === 1, "downs=" + downs.length);

    // 同一帧内连发 4 个 changed，压力各不相同
    for (let i = 1; i <= 4; i++) send("changed", norm(i), 0.2 + 0.1 * i);
    // 帧边界前：changed 应仍在队列里（尚未派发）
    const beforeFrame = seen.length;
    await sleep(60); // 跨过至少一帧
    log("changed 按帧批量派发", seen.length === 4 && beforeFrame === 0,
        "beforeFrame=" + beforeFrame + " after=" + seen.length);

    // 顺序与坐标：派发顺序须与注入顺序一致
    let orderOk = seen.length === 4;
    if (orderOk) {
      for (let i = 0; i < 4; i++) {
        const pt = norm(i + 1);
        const ex = r.left + pt.x * r.width;
        const ey = r.top + pt.y * r.height;
        if (Math.abs(seen[i].x - ex) > 1 || Math.abs(seen[i].y - ey) > 1) orderOk = false;
      }
    }
    log("批量派发不丢点且顺序正确", orderOk,
        seen.map((s) => Math.round(s.x)).join(","));

    send("ended", norm(5));
    log("收笔即时派发 up", ups.length === 1, "ups=" + ups.length);

    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointerup", onUp);
    brB.clearCanvas();
    await sleep(120);
  }

  // ---------- 多画布文档：新建/切换真实改变场景，刷新后恢复 ----------
  {
    // 关掉上一段可能残留的浮层，并重置笔状态
    $(".ts-scrim")?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    document.dispatchEvent(new CustomEvent("ts:hid", { detail: { t: "pen", ph: "leave" } }));
    await sleep(180);

    const boardCount = async () => {
      const list = await window.tsBoards.list();
      return (list.boards || []).length;
    };
    // 先注册监听器，再主动同步一次，保证两侧入口拿到同一份列表
    window.__tsBoardsForTest = [];
    window.addEventListener("ts:boards:state", (e) => { window.__tsBoardsForTest = e.detail.boards; });
    window.deckSketch?.getBoardState?.();
    await sleep(120);
    const nativeCount = () => (window.__tsBoardsForTest || []).length;
    const openCanvasPanel = async () => {
      window.dispatchEvent(new CustomEvent("tablet:demo", { detail: "canvas" }));
      await sleep(180);
      return !!$(".ts-panel");
    };

    // 先确保有一条真实笔迹：从当前画布加载一个带矩形的场景
    const seedScene = {
      type: "excalidraw", version: 2, source: "tablet-sketch",
      elements: [{
        id: "board-doc-rect", type: "rectangle", version: 1, versionNonce: 1, isDeleted: false,
        x: 100, y: 100, width: 80, height: 60, angle: 0, strokeColor: "#000000",
        backgroundColor: "transparent", fillStyle: "solid", strokeWidth: 1, strokeStyle: "solid",
        roughness: 1, opacity: 100, groupIds: [], boundElements: [], updated: Date.now(),
        strokeSharpness: "sharp", seed: 1
      }],
      appState: { viewBackgroundColor: "#f5f7fa" }, files: {}
    };
    window.tabletSketch.loadScene(seedScene);
    await sleep(200);
    const beforeSwitchElements = window.tabletSketch.getSceneElements().length;
    const beforeSwitchCount = await boardCount();
    log("画布文档：起始画布有笔迹", beforeSwitchElements > 0, String(beforeSwitchElements));

    // 打开浮岛画布面板 → 新建画布
    await openCanvasPanel();
    const createBtn = $$(".ts-panel button").find((b) => (b.textContent || "").includes("新建画布"));
    log("画布文档：找到新建按钮", !!createBtn, createBtn?.textContent || "未找到");
    click(createBtn);
    await sleep(400);
    const afterCreateCount = await boardCount();
    const afterCreateElements = window.tabletSketch.getSceneElements().length;
    log("画布文档：新建后列表+1", afterCreateCount === beforeSwitchCount + 1,
        beforeSwitchCount + " -> " + afterCreateCount);
    log("画布文档：新建后场景变空", afterCreateElements === 0, String(afterCreateElements));
    log("画布文档：两处入口列表一致", nativeCount() === afterCreateCount,
        nativeCount() + " vs " + afterCreateCount);

    // 给新画布加一条笔迹，再切回第一张
    window.tabletSketch.loadScene({
      ...seedScene,
      elements: [{ ...seedScene.elements[0], id: "board-doc-second" }]
    });
    await sleep(180);
    const secondElements = window.tabletSketch.getSceneElements().length;

    await openCanvasPanel();
    const boardRows = $$(".ts-board");
    log("画布文档：画布列表行数", boardRows.length === afterCreateCount,
        boardRows.length + " vs " + afterCreateCount);
    click(boardRows[0]);
    await sleep(400);
    const backElements = window.tabletSketch.getSceneElements().length;
    log("画布文档：切回原画布恢复笔迹", backElements === beforeSwitchElements,
        secondElements + " -> " + backElements + " (expect " + beforeSwitchElements + ")");
    const finalCount = await boardCount();
    log("画布文档：切换不改变画布数", finalCount === afterCreateCount,
        afterCreateCount + " -> " + finalCount);

    // 持久化验证：从主进程文档层重新 list（跨渲染进程读取，等价于刷新后恢复）
    const listed = await window.tsBoards.list();
    const project = listed.project;
    const active = listed.activeId;
    const onDisk = listed.boards.find((board) => board.id === active);
    const persistedInfo = { count: listed.boards.length, hasActive: !!active, sceneElements: onDisk?.elements };
    log("画布文档：刷新后可恢复列表", persistedInfo.count === finalCount && persistedInfo.hasActive, JSON.stringify(persistedInfo));
    log("画布文档：当前画布场景已落盘", persistedInfo.sceneElements === beforeSwitchElements, JSON.stringify(persistedInfo));

    const marker = { project, active, scene: window.deckSketch.getScene() };
    return { results, marker };
  }

  return results;
})()`;

// UI 等比缩放：主进程改变窗口尺寸后，断言缩放变量、控件像素与笔映射解耦。
const SCALE_SCENARIO = String.raw`(async () => {
  const results = [];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const log = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail: String(detail) });
  const $ = (s) => document.querySelector(s);
  const scale = Number(document.documentElement.style.getPropertyValue("--ts-ui-scale"));
  log("窗口放大后缩放比例 > 1", scale > 1, String(scale));
  const band = $(".ts-band");
  const bandH = band?.getBoundingClientRect().height || 0;
  log("按键带随缩放变高", bandH > 64, Math.round(bandH) + "px");
  const key = $(".ts-band-key");
  const keyW = key?.getBoundingClientRect().width || 0;
  log("按键卡片随缩放变宽", keyW > 64, Math.round(keyW) + "px");
  const cell = $(".ts-cell");
  const cellW = cell?.getBoundingClientRect().width || 0;
  log("浮岛格随缩放变大", cellW > 44, Math.round(cellW) + "px");

  // 笔映射：归一化 (0.5,0.5) 应仍落在画布中心，与 UI 缩放无关。
  const stage = $(".ts-stage")?.getBoundingClientRect();
  if (stage) {
    document.dispatchEvent(new CustomEvent("ts:hid", {
      detail: { t: "pen", ph: "hover", x: 0.5, y: 0.5, p: 0.5 }
    }));
    await sleep(260);
    const cursor = $(".ts-pen-cursor");
    const tr = cursor?.style.transform || "";
    const m = tr.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px/);
    const cx = m ? Number(m[1]) : NaN;
    const cy = m ? Number(m[2]) : NaN;
    const wantX = stage.left + stage.width * 0.5;
    const wantY = stage.top + stage.height * 0.5;
    log("笔尖仍按画布 rect 映射", Math.abs(cx - wantX) < 2 && Math.abs(cy - wantY) < 2,
        Math.round(cx) + "," + Math.round(cy) + " vs " + Math.round(wantX) + "," + Math.round(wantY));
  }
  return results;
})()`;

app.whenReady().then(async () => {
  win = new BrowserWindow({
    show: false,
    focusable: false,
    width: 1200,
    height: 760,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  let results = [];
  let service;
  try {
    const socket = path.join(temp, "draw.sock");
    service = await startSocket(socket, boards.command);
    await win.loadFile(INDEX);
    await waitFor(win, "!!document.querySelector('.ts-stage') && window.deckSketch?.getBoardState()");
    await new Promise((r) => setTimeout(r, 600));
    const scenario = await win.webContents.executeJavaScript(SCENARIO, true);
    results = scenario.results;
    await win.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent('tablet:demo', { detail: 'canvas' }))`);
    await waitFor(win, "document.querySelector('.ts-topbar-project')?.textContent === '手写工作区'");
    await win.webContents.executeJavaScript("window.deckSketch.requestOpenProject()");
    await waitFor(win, "document.querySelector('.ts-topbar-project')?.textContent === 'A'");
    const marker = await win.webContents.executeJavaScript(`(async () => ({ active: (await window.tsBoards.list()).activeId, scene: window.deckSketch.getScene() }))()`);
    const flow = fs.readFileSync(path.join(__dirname, "example-flow.excalidraw"), "utf8");
    const created = await request(socket, { command: "create", project: projectA, name: "后台绘图", scene: flow });
    if (!created.ok) throw new Error(`${created.code}: ${created.message}`);
    await waitFor(win, "Array.from(document.querySelectorAll('.ts-board-name')).some(el => el.textContent === '后台绘图')");
    const preserved = await win.webContents.executeJavaScript(`window.deckSketch.getScene() === ${JSON.stringify(marker.scene)}`);
    const current = await boards.ui("list");
    results.push({ name: "后台绘图：实时列表更新，当前场景不变且窗口未聚焦", ok: created.ok && preserved && current.activeId === marker.active && !win.isFocused() });
    await win.webContents.executeJavaScript(`window.deckSketch.requestSwitchBoard(${JSON.stringify(created.id)})`);
    const types = await win.webContents.executeJavaScript("window.tabletSketch.getSceneElements().map(el => el.type).sort()");
    results.push({ name: "后台绘图：示例恢复为矩形、文本和箭头", ok: JSON.stringify(types) === JSON.stringify(["arrow", "rectangle", "rectangle", "text", "text"]) });
    await win.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent('tablet:demo', { detail: 'canvas' }))`);
    await waitFor(win, "!!document.querySelector('.ts-canvas-tools button[title=\"返回手写工作区\"]')");
    await win.webContents.executeJavaScript(`document.querySelector('.ts-canvas-tools button[title="返回手写工作区"]').click()`);
    await waitFor(win, "document.querySelector('.ts-topbar-project')?.textContent === '手写工作区'");
    const handwriting = await win.webContents.executeJavaScript("window.tabletSketch.getSceneElements().some(el => el.id === 'board-doc-rect')");
    results.push({ name: "手写工作区：退出辅助项目后恢复原来的笔迹", ok: handwriting });
    // 从手写工作区先进 A，再在 A 里打开 B：stub 按 payload.project 是否存在决定目标
    await win.webContents.executeJavaScript("window.deckSketch.requestOpenProject()");
    await waitFor(win, "document.querySelector('.ts-topbar-project')?.textContent === 'A'");
    await win.webContents.executeJavaScript("window.deckSketch.requestOpenProject()");
    await waitFor(win, "document.querySelector('.ts-topbar-project')?.textContent === 'B'");
    results.push({ name: "项目面板：点击入口切换到空项目", ok: (await boards.ui("list")).project.endsWith('/B') });
    await win.webContents.executeJavaScript("window.deckSketch.requestCreateBoard()");
    const editing = await boards.ui("list");
    await win.webContents.executeJavaScript(`window.tabletSketch.loadScene(${flow})`);
    const diskFile = path.join(projectB, editing.activeId);
    fs.writeFileSync(diskFile, flow.replace('"source": "TabletSketch"', '"source": "外部修改"'));
    const blocked = await win.webContents.executeJavaScript(`(async () => {
      const expected = window.deckSketch.getScene();
      const result = await window.deckSketch.requestOpenProject();
      return result === false && window.deckSketch.getScene() === expected;
    })()`);
    results.push({ name: "项目切换：保存冲突保留内存编辑和外部磁盘文件", ok: blocked && fs.readFileSync(diskFile, "utf8").includes('"外部修改"') });

    // 放大窗口再验证 UI 等比缩放；基准是启动时的 1200×760。
    win.setSize(1600, 1013);
    await new Promise((r) => setTimeout(r, 700));
    const scaleResults = await win.webContents.executeJavaScript(SCALE_SCENARIO, true);
    results = results.concat(scaleResults);
  } catch (error) {
    results.push({ name: "测试中断", ok: false, detail: error.message });
  }

  const failed = results.filter((r) => !r.ok);
  console.log("\n===== 浮岛回归 =====");
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? "  [" + r.detail + "]" : ""}`);
  }
  console.log(`\n${results.length - failed.length}/${results.length} 通过`);

  win.destroy();
  await service?.close();
  fs.rmSync(temp, { recursive: true, force: true });
  app.exit(failed.length ? 1 : 0);
});
