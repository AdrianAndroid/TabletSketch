import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Excalidraw,
  exportToCanvas,
  restoreElements,
  restoreAppState,
  serializeAsJSON
} from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import "./sketch.css";
import libraryBundle from "./libraries.generated.json";
import { installTabletSketch } from "./tablet-sketch.js";
import { TabletShell } from "./tablet/Shell.jsx";
import { boardClient, boardsChangedEvent, toNativeBoards } from "./tablet/board-client.js";
import { DEFAULT_STROKE_WIDTH } from "./tablet/stroke-widths.js";

const MESSAGE_HANDLER = "deckSketch";

function post(type, payload = {}) {
  try {
    window.webkit?.messageHandlers?.[MESSAGE_HANDLER]?.postMessage({ type, ...payload });
  } catch (error) {
    console.warn("native bridge unavailable", error);
  }
}

let toastSetter = null;
function showToast(text, kind = "ok") {
  toastSetter?.({ id: Date.now(), text, kind });
}

let excalidrawAPI = null;

// 自绘界面（shell 侧面板）通过这个全局读素材库列表
window.__tsLibraries = libraryBundle;
let hydrated = false;
let pendingScene = null;
let saveTimer = null;
let boardUI = { boards: [], activeID: "" };
let boardDetail = null;
let projectState = null;
let operation = null;
let saveQueue = Promise.resolve(true);
let savedScene = null;
let loadGeneration = 0;
let refreshPending = false;
let subscribed = false;
let boardUISetter = null;
let switchingSetter = null;
let switchStartedAt = 0;

const LIBRARY_SEED_KEY = `deck.librarySeed.v${libraryBundle.version}`;
const LIBRARY_LOADED_KEY = `deck.libraryLoaded.v${libraryBundle.version}`;

function loadedLibraryIDs() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LIBRARY_LOADED_KEY) || "[]");
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markLibrariesLoaded(entries) {
  const ids = new Set([...loadedLibraryIDs(), ...entries.map((entry) => entry.id)]);
  localStorage.setItem(LIBRARY_LOADED_KEY, JSON.stringify([...ids]));
}

function libraryItemsFor(entries) {
  return entries.flatMap((library) => library.items || []);
}

async function mergeSelectedLibraries(entries, openLibraryMenu = false) {
  if (!excalidrawAPI) throw new Error("画布还没有准备好");
  const libraryItems = libraryItemsFor(entries);
  if (libraryItems.length === 0) throw new Error("素材库为空");
  await excalidrawAPI.updateLibrary({
    libraryItems,
    merge: true,
    openLibraryMenu,
    defaultStatus: "published"
  });
  return libraryItems.length;
}

async function seedLibraries() {
  if (!excalidrawAPI) return;
  try {
    if (localStorage.getItem(LIBRARY_SEED_KEY) === "done") return;
    await mergeSelectedLibraries(libraryBundle.libraries);
    localStorage.setItem(LIBRARY_SEED_KEY, "done");
    markLibrariesLoaded(libraryBundle.libraries);
  } catch (error) {
    console.warn("seed libraries failed", error);
  }
}

function openLibrarySidebar() {
  excalidrawAPI?.updateScene({
    appState: { openSidebar: { name: "default", tab: "library" } }
  });
}

function getNonDeletedElements(elements) {
  return elements.filter((element) => !element.isDeleted);
}

function selectedElementsWithBindings(elements, selectedIDs) {
  const selected = new Set(Object.keys(selectedIDs || {}).filter((id) => selectedIDs[id]));
  if (selected.size === 0) return [];
  const byID = new Map(elements.map((element) => [element.id, element]));
  for (const id of Array.from(selected)) {
    const element = byID.get(id);
    if (!element) continue;
    if (element.containerId) selected.add(element.containerId);
    for (const bound of element.boundElements || []) selected.add(bound.id);
  }
  return elements.filter((element) => selected.has(element.id) && !element.isDeleted);
}

function sceneJSON() {
  if (!excalidrawAPI) return "";
  return serializeAsJSON(
    getNonDeletedElements(excalidrawAPI.getSceneElements()),
    excalidrawAPI.getAppState(),
    excalidrawAPI.getFiles(),
    "local"
  );
}

function loadScene(json) {
  const generation = ++loadGeneration;
  hydrated = false;
  pendingScene = json;
  if (!excalidrawAPI) {
    hydrated = true;
    return;
  }
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  // 空场景字符串表示「新建的空白画布」，必须真的清空，不能因为 !json 直接返回
  // （否则新建画布后旧笔迹还在，看起来像没切换）
  if (!json) {
    excalidrawAPI.updateScene({
      elements: [],
      appState: { selectedElementIds: {}, editingElement: null, openDialog: null, openSidebar: null }
    });
    excalidrawAPI.history.clear();
    pendingScene = null;
    hydrated = true;
    savedScene = sceneJSON();
    return;
  }
  try {
    const scene = JSON.parse(json);
    const elements = restoreElements(scene.elements || [], null, {
      refreshDimensions: true,
      repairBindings: true
    });
    const restoredAppState = restoreAppState(scene.appState || null, null);
    const savedCamera =
      scene.appState &&
      Number(scene.appState.zoom?.value) > 0 &&
      Number.isFinite(scene.appState.scrollX) &&
      Number.isFinite(scene.appState.scrollY);
    excalidrawAPI.updateScene({
      elements,
      appState: {
        ...restoredAppState,
        viewBackgroundColor: CANVAS_BG,
        theme: currentTheme,
        selectedElementIds: {},
        editingElement: null,
        openDialog: null,
        openSidebar: null,
        ...(savedCamera ? {} : elements.length === 0 ? { zoom: { value: 1 }, scrollX: 0, scrollY: 0 } : {})
      }
    });
    if (scene.files && Object.keys(scene.files).length > 0) {
      excalidrawAPI.addFiles(Object.values(scene.files));
    }
    excalidrawAPI.history.clear();
    if (!savedCamera && elements.length > 0) {
      setTimeout(() => {
        if (generation === loadGeneration && sceneJSON() === savedScene) {
          excalidrawAPI?.scrollToContent(elements, { fitToContent: true });
          savedScene = sceneJSON();
        }
      }, 60);
    }
  } catch (error) {
    console.error("load scene failed", error);
    showToast("画布读取失败，已暂停保存", "error");
    return false;
  }
  pendingScene = null;
  savedScene = sceneJSON();
  hydrated = true;
  return true;
}

function publishBoards(activeID, boardsJson) {
  let next = [];
  try {
    const parsed = JSON.parse(boardsJson || "[]");
    if (Array.isArray(parsed)) next = parsed;
  } catch (error) {
    console.warn("board list parse failed", error);
  }
  boardUI = { boards: next, activeID: activeID || "" };
  boardUISetter?.(boardUI);
}

function beginSwitch() {
  switchStartedAt = performance.now();
  if (switchingSetter) switchingSetter(true);
  const stage = document.querySelector(".ts-stage");
  if (stage) stage.inert = true;
}

function finishSwitch() {
  const started = switchStartedAt;
  const elapsed = performance.now() - started;
  const delay = Math.max(0, 180 - elapsed);
  setTimeout(() => { if (switchStartedAt === started && !operation) endSwitch(); }, delay);
}

function endSwitch() {
  switchingSetter?.(false);
  const stage = document.querySelector(".ts-stage");
  if (stage) stage.inert = false;
}

function clearSaveTimer() {
  clearTimeout(saveTimer);
  saveTimer = null;
}

function saveCurrent() {
  clearSaveTimer();
  if (!hydrated || !boardUI.activeID) return Promise.resolve(true);
  const target = projectState;
  const id = boardUI.activeID;
  const scene = sceneJSON();
  const elements = excalidrawAPI.getSceneElements().filter((element) => !element.isDeleted).length;
  saveQueue = saveQueue.then(async () => {
    if (scene === savedScene) return true;
    try {
      const result = await boardClient.save({ project: target?.project, id, revision: target?.revision, scene, elements });
      if (!result?.ok) throw new Error(result?.message || "画布保存失败");
      if (target === projectState && id === boardUI.activeID) {
        if (target) target.revision = result.revision;
        savedScene = scene;
      }
      return true;
    } catch (error) {
      showToast(error.message, "error");
      return false;
    }
  });
  return saveQueue;
}

function selection() {
  return { project: projectState?.project, activeId: boardUI.activeID };
}

async function runBoardAction(action, { flush = true } = {}) {
  if (operation) return false;
  beginSwitch();
  operation = (async () => {
    try {
      if (flush && !await saveCurrent()) return false;
      return applyBoardResult(await action());
    } catch (error) {
      showToast(error.message, "error");
      return false;
    }
  })();
  try { return await operation; } finally {
    operation = null;
    endSwitch();
    if (refreshPending) refreshBoardList();
  }
}

async function refreshBoardList() {
  refreshPending = true;
  if (operation || !projectState) return;
  refreshPending = false;
  const target = projectState;
  try {
    const result = await boardClient.list();
    if (target === projectState && !operation && result.project === target.project && result.activeId === boardUI.activeID) applyBoardResult(result);
    else if (operation) refreshPending = true;
  } catch (error) { showToast(error.message, "error"); }
}

async function exportPNG(scale = 2, padding = 24, background = "white") {
  if (!excalidrawAPI) throw new Error("画布还没有准备好");
  const all = getNonDeletedElements(excalidrawAPI.getSceneElements());
  if (all.length === 0) throw new Error("画布还是空的，先画点内容");

  const appState = excalidrawAPI.getAppState();
  const selected = selectedElementsWithBindings(all, appState.selectedElementIds);
  const elements = selected.length > 0 ? selected : all;

  const canvas = await exportToCanvas({
    elements,
    appState: {
      ...appState,
      exportBackground: background !== "transparent",
      viewBackgroundColor: background === "transparent" ? "transparent" : "#ffffff",
      exportWithDarkMode: false,
      exportScale: Number(scale) || 2,
      exportEmbedScene: false
    },
    files: excalidrawAPI.getFiles(),
    exportPadding: Number(padding) || 24,
    maxWidthOrHeight: 3000
  });

  const dataURL = canvas.toDataURL("image/png");
  return {
    base64: dataURL.slice(dataURL.indexOf(",") + 1),
    width: canvas.width,
    height: canvas.height,
    selected: selected.length > 0
  };
}

function aiJSON() {
  if (!excalidrawAPI) throw new Error("画布还没有准备好");
  const all = getNonDeletedElements(excalidrawAPI.getSceneElements());
  if (all.length === 0) throw new Error("画布还是空的，先画点内容");

  const appState = excalidrawAPI.getAppState();
  const selected = selectedElementsWithBindings(all, appState.selectedElementIds);
  const elements = selected.length > 0 ? selected : all;
  const selectedOnly = selected.length > 0;

  const scene = JSON.parse(
    serializeAsJSON(
      elements,
      { ...appState, selectedElementIds: {} },
      {},
      "local"
    )
  );

  const typeCounts = elements.reduce((counts, element) => {
    const type = element.type || "unknown";
    counts[type] = (counts[type] || 0) + 1;
    return counts;
  }, {});

  const textElements = elements.filter(
    (element) => element.type === "text" && typeof element.text === "string"
  );
  const texts = textElements
    .map((element) => element.text.trim())
    .filter(Boolean)
    .slice(0, 100);

  const bounds = elements.reduce(
    (box, element) => {
      const x = Number(element.x) || 0;
      const y = Number(element.y) || 0;
      const width = Number(element.width) || 0;
      const height = Number(element.height) || 0;
      box.minX = Math.min(box.minX, x);
      box.minY = Math.min(box.minY, y);
      box.maxX = Math.max(box.maxX, x + width);
      box.maxY = Math.max(box.maxY, y + height);
      return box;
    },
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  );

  const hasImages = elements.some((element) => element.type === "image");

  return JSON.stringify(
    {
      format: "macapp-controldeck/ui-sketch",
      schemaVersion: 1,
      contentType: "application/vnd.macappcontroldeck.ui-sketch+json",
      isDiagram: true,
      diagramType: "ui-sketch",
      ai: {
        kind: "diagram",
        isDiagram: true,
        title: "UI 草图",
        message:
          "这是一个图形/示意图（UI 草图），不是普通文本。请把 scene.elements 当作画布上的图形元素来理解，而不是把坐标、颜色、尺寸当作文本内容。",
        howToRead: [
          "scene.elements 是 Excalidraw 图形元素数组；type 表示 rectangle / ellipse / diamond / arrow / line / freedraw / text / image 等。",
          "x、y 是元素左上角坐标，width、height 是尺寸；arrow、line、freedraw 的 points 是相对路径点。",
          "text 元素的 text 字段是画面上的文字；containerId 表示文字绑定在某个形状内。",
          "backgroundColor 为 transparent 表示无填充；strokeColor 是描边颜色。",
          "groupIds 相同的元素属于同一组；boundElements 表示箭头或文字与该元素的绑定关系。"
        ],
        selectedOnly
      },
      summary: {
        elementCount: elements.length,
        typeCounts,
        textCount: textElements.length,
        texts,
        bounds: {
          x: Number.isFinite(bounds.minX) ? bounds.minX : 0,
          y: Number.isFinite(bounds.minY) ? bounds.minY : 0,
          width: Number.isFinite(bounds.maxX - bounds.minX) ? bounds.maxX - bounds.minX : 0,
          height: Number.isFinite(bounds.maxY - bounds.minY) ? bounds.maxY - bounds.minY : 0
        },
        hasImages
      },
      notes: hasImages
        ? ["JSON 不包含图片二进制；image 元素只保留 fileId，纯文本无法还原位图。"]
        : [],
      scene
    },
    null,
    2
  );
}

// 画布操作统一走 board-client：正式环境落主进程文档层，离屏/浏览器落 localStorage。
// 两套入口（浮岛面板、原生按钮）共用这里，任一侧操作后广播 ts:boards:state 让两侧一起刷新。
function applyBoardResult(result) {
  if (result?.canceled) return false;
  if (!result || result.ok === false) {
    showToast(result?.message || "画布操作失败，已保持原画布", "error");
    return false;
  }
  if (typeof result.scene === "string") {
    projectState = result.project ? { project: result.project, revision: result.revision } : null;
  }
  publishBoards(result.activeId, JSON.stringify(toNativeBoards(result.boards)));
  boardDetail = { boards: result.boards, activeId: result.activeId, project: result.project, warnings: result.warnings };
  boardsChangedEvent(boardDetail);
  if (typeof result.scene === "string") loadScene(result.scene);
  if (result.imported !== undefined) showToast(`已导入 ${result.imported} 张旧画布`);
  if (result.warnings?.length) showToast(`${result.warnings[0].id}：${result.warnings[0].message}`, "error");
  return true;
}

function legacySeed() {
  try {
    const parsed = JSON.parse(localStorage.getItem("tablet.boards") || "null");
    if (Array.isArray(parsed?.boards)) return parsed.boards;
  } catch {
    return [];
  }
  return [];
}

async function initBoards() {
  if (!subscribed && boardClient.projects()) {
    subscribed = true;
    boardClient.subscribe(refreshBoardList);
    document.addEventListener("ts:menu-open-project", () => window.deckSketch.requestOpenProject());
    document.addEventListener("ts:menu-reveal-project", () => window.deckSketch.requestRevealProject());
  }
  return runBoardAction(() => boardClient.init({ seed: legacySeed(), scene: pendingScene || "" }), { flush: hydrated });
}

window.deckSketch = {
  exportPNG,
  getAIJSON: aiJSON,
  getScene: sceneJSON,
  loadScene,
  flushScene: async () => {
    if (operation && !await operation) return false;
    return saveCurrent();
  },
  initBoards: () => initBoards(),
  getBoardState: () => {
    if (!boardDetail) return false;
    boardsChangedEvent(boardDetail);
    return true;
  },
  activateBoard: (activeID, boardsJson, scene) => {
    beginSwitch();
    publishBoards(activeID, boardsJson);
    loadScene(scene);
    finishSwitch();
    return true;
  },
  updateBoards: (activeID, boardsJson) => {
    publishBoards(activeID, boardsJson);
    return true;
  },
  endSwitch,
  requestHandwriting: () => runBoardAction(() => boardClient.handwriting(selection())),
  requestOpenProject: () => runBoardAction(() => boardClient.openProject(selection())),
  requestRefreshProject: () => runBoardAction(() => boardClient.refresh({ ...selection(), dirty: sceneJSON() !== savedScene })),
  requestImportLegacy: () => runBoardAction(() => boardClient.importLegacy({ ...selection(), seed: legacySeed() })),
  requestImportFile: () => runBoardAction(() => boardClient.importFile(selection())),
  requestRevealProject: () => {
    const dir = boardUI.project?.directory;
    if (!dir) return false;
    window.tsSystem?.revealProject?.(dir);
    return true;
  },
  requestSwitchBoard: (id) => {
    if (!id || id === boardUI.activeID) return false;
    return runBoardAction(() => boardClient.switch({ ...selection(), id }));
  },
  requestCreateBoard: () => runBoardAction(() => boardClient.create(selection())),
  requestRenameBoard: (id, name) => runBoardAction(() => boardClient.rename({
    ...selection(), id, name, revision: id === boardUI.activeID ? projectState?.revision : boardDetail?.boards.find((board) => board.id === id)?.revision
  })),
  requestDeleteBoard: (id) => runBoardAction(() => boardClient.remove({
    ...selection(), id, revision: id === boardUI.activeID ? projectState?.revision : boardDetail?.boards.find((board) => board.id === id)?.revision
  })),
  clear: () => {
    excalidrawAPI?.updateScene({
      elements: [],
      appState: { selectedElementIds: {}, editingElement: null }
    });
    excalidrawAPI?.history.clear();
    showToast("已清空当前画布");
  },
  hasContent: () =>
    !!excalidrawAPI && getNonDeletedElements(excalidrawAPI.getSceneElements()).length > 0,
  showToast
};

function Toast() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    toastSetter = setToast;
    return () => {
      toastSetter = null;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  return <div className={`deck-toast ${toast.kind === "error" ? "is-error" : ""}`}>{toast.text}</div>;
}

function LibraryIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="2.5" width="5" height="5" rx="1" />
      <rect x="9" y="2.5" width="5" height="5" rx="1" />
      <rect x="2" y="8.5" width="5" height="5" rx="1" />
      <rect x="9" y="8.5" width="5" height="5" rx="1" />
    </svg>
  );
}

function LibraryPicker() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [busyID, setBusyID] = useState("");
  const rootRef = React.useRef(null);
  const searchRef = React.useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    requestAnimationFrame(() => searchRef.current?.focus());
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const needle = query.trim().toLowerCase();
  const loaded = loadedLibraryIDs();
  const visible = needle
    ? libraryBundle.libraries.filter((library) =>
        `${library.label} ${library.name} ${library.description || ""}`
          .toLowerCase()
          .includes(needle)
      )
    : libraryBundle.libraries;

  const importLibraries = async (entries) => {
    if (busyID) return;
    const alreadyLoaded = loadedLibraryIDs();
    const pending = entries.filter((entry) => !alreadyLoaded.has(entry.id));
    if (pending.length === 0) {
      setOpen(false);
      openLibrarySidebar();
      showToast("该素材已在素材库中，直接打开素材库");
      return;
    }
    const key = entries.length === libraryBundle.libraries.length ? "all" : entries[0]?.id;
    setBusyID(key);
    try {
      const count = await mergeSelectedLibraries(pending, true);
      markLibrariesLoaded(pending);
      setOpen(false);
      showToast(
        pending.length === entries.length
          ? `已载入 ${pending.length} 组素材库 · ${count} 个组件`
          : `已补充 ${pending.length} 组素材库 · ${count} 个组件`
      );
    } catch (error) {
      console.error("load library failed", error);
      showToast("素材库载入失败", "error");
    } finally {
      setBusyID("");
    }
  };

  return (
    <div className="deck-library-picker" ref={rootRef}>
      <button
        type="button"
        className={`deck-action deck-library-trigger${open ? " is-open" : ""}`}
        title="浏览内置的精选素材库"
        onClick={() => setOpen((value) => !value)}
      >
        <LibraryIcon />
        精选素材
        <span className="deck-library-badge">{libraryBundle.totalItems}</span>
      </button>

      {open ? (
        <div className="deck-library-panel" role="dialog" aria-label="精选素材库">
          <div className="deck-library-head">
            <div>
              <div className="deck-library-title">精选素材库</div>
              <div className="deck-library-subtitle">
                {libraryBundle.libraries.length} 组 / {libraryBundle.totalItems} 个组件 · 离线可用
              </div>
            </div>
            <button
              type="button"
              className="deck-library-collapse"
              title="关闭"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>

          <div className="deck-library-search">
            <span className="deck-library-search-glyph" aria-hidden="true">
              ⌕
            </span>
            <input
              ref={searchRef}
              value={query}
              placeholder="搜索素材类别"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <button type="button" title="清空搜索" onClick={() => setQuery("")}>
                ×
              </button>
            ) : null}
          </div>

          <div className="deck-library-list">
            {visible.length === 0 ? (
              <div className="deck-library-empty">没有匹配的素材库</div>
            ) : (
              visible.map((library) => (
                <button
                  type="button"
                  className="deck-library-row"
                  key={library.id}
                  disabled={!!busyID}
                  onClick={() => importLibraries([library])}
                >
                  <span className="deck-library-row-main">
                    <span className="deck-library-row-title">
                      {library.label}
                      <span className="deck-library-row-count">{library.itemCount}</span>
                    </span>
                    <span className="deck-library-row-desc">
                      {library.name}
                      {library.author ? ` · ${library.author}` : ""}
                    </span>
                  </span>
                  <span className="deck-library-row-action">
                    {busyID === library.id ? "载入中" : loaded.has(library.id) ? "已载入" : "载入"}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="deck-library-foot">
            <button
              type="button"
              className="deck-library-open"
              onClick={() => {
                setOpen(false);
                openLibrarySidebar();
              }}
            >
              打开素材库
            </button>
            <button
              type="button"
              className="deck-library-load-all"
              disabled={!!busyID}
              onClick={() => importLibraries(libraryBundle.libraries)}
            >
              {busyID === "all" ? "载入中" : "全部载入"}
            </button>
          </div>
          <div className="deck-library-source">
            素材来自 libraries.excalidraw.com · MIT License
          </div>
        </div>
      ) : null}
    </div>
  );
}

function isEditingText() {
  const active = document.activeElement;
  return (
    active &&
    (active.tagName === "TEXTAREA" ||
      active.tagName === "INPUT" ||
      active.getAttribute("contenteditable") === "true")
  );
}

// 深色模式：跟随系统。Excalidraw 的深色是「画布填浅色 + CSS invert 滤镜」，
// 所以 viewBackgroundColor 两种主题都保持浅色；给成深色会被滤镜再翻成浅灰。
const CANVAS_BG = "#f5f7fa";
const systemTheme = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)")?.matches
    ? "dark"
    : "light";

// 外观设置：system / light / dark，存 localStorage；设置窗通过 tablet:set-theme 下发改动。
const THEME_MODE_KEY = "tablet.theme.mode";
export function readThemeMode() {
  try {
    const value = localStorage.getItem(THEME_MODE_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}
const resolveTheme = (mode) => (mode === "system" ? systemTheme() : mode);
let currentTheme = resolveTheme(readThemeMode());

function App() {
  const [boardState, setBoardState] = useState(boardUI);
  const [switching, setSwitching] = useState(false);
  const [themeMode, setThemeMode] = useState(readThemeMode);
  const [theme, setTheme] = useState(() => resolveTheme(readThemeMode()));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const applyThemeMode = (mode) => {
    const normalized = mode === "light" || mode === "dark" ? mode : "system";
    try {
      localStorage.setItem(THEME_MODE_KEY, normalized);
    } catch {
      /* 隐私模式写不进去时至少本次生效 */
    }
    const next = resolveTheme(normalized);
    currentTheme = next;
    setThemeMode(normalized);
    setTheme(next);
    if (typeof document !== "undefined") document.documentElement.dataset.theme = next;
    excalidrawAPI?.updateScene?.({
      appState: { theme: next, viewBackgroundColor: CANVAS_BG }
    });
  };

  useEffect(() => {
    const onThemeRequest = (event) => applyThemeMode(event.detail);
    window.addEventListener("tablet:set-theme", onThemeRequest);
    return () => window.removeEventListener("tablet:set-theme", onThemeRequest);
  }, [themeMode]);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return;
    const sync = () => {
      if (readThemeMode() !== "system") return;
      const next = media.matches ? "dark" : "light";
      currentTheme = next;
      setTheme(next);
      excalidrawAPI?.updateScene?.({
        appState: { theme: next, viewBackgroundColor: CANVAS_BG }
      });
    };
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    boardUISetter = setBoardState;
    switchingSetter = setSwitching;
    setBoardState(boardUI);
    return () => {
      boardUISetter = null;
      switchingSetter = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (!event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        post("saveRequested");
      } else if (key === "c" && event.shiftKey) {
        event.preventDefault();
        post("copyRequested");
      } else if (key === "n" && !event.shiftKey && !isEditingText()) {
        event.preventDefault();
        post("newRequested");
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  return (
    <div className="deck-shell">
      <div className="ts-stage">
      <Excalidraw
        langCode="zh-CN"
        theme={theme}
        name="UI 草图"
        aiEnabled={false}
        showDeprecatedFonts={false}
        validateEmbeddable={() => false}
        renderEmbeddable={() => null}
        handleKeyboardGlobally={false}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: false,
            export: false,
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: false,
            saveAsImage: false
          },
          tools: { image: true }
        }}
        initialData={{
          elements: [],
          appState: {
            viewBackgroundColor: CANVAS_BG,
            theme: currentTheme,
            currentItemFontFamily: 1,
            // 默认线宽：超细。画笔由 tablet-sketch.js 换算成 freedraw 量纲。
            currentItemStrokeWidth: DEFAULT_STROKE_WIDTH
          }
        }}
        excalidrawAPI={(api) => {
          excalidrawAPI = api;
          installTabletSketch(api);
          initBoards();
          setTimeout(() => {
            seedLibraries();
            post("ready");
          }, 80);
        }}
        onChange={() => {
          if (!hydrated || operation || !boardUI.activeID) return;
          clearSaveTimer();
          const target = projectState;
          const id = boardUI.activeID;
          saveTimer = setTimeout(() => {
            if (target === projectState && id === boardUI.activeID && !operation) saveCurrent();
          }, 1000);
        }}
        viewModeEnabled={(!!boardDetail?.project && !boardUI.activeID) || switching}
        renderTopRightUI={() => (
          <div className="deck-actions">
            <LibraryPicker />
            <button
              type="button"
              className="deck-action"
              title="复制画布或选中内容为 PNG（⌘⇧C）"
              onClick={() => post("copyRequested")}
            >
              复制图片
            </button>
            <button
              type="button"
              className="deck-action"
              title="复制带图形说明的 JSON，直接粘贴给 AI"
              onClick={() => post("jsonCopyRequested")}
            >
              复制 JSON
            </button>
            <button
              type="button"
              className="deck-action is-primary"
              title="保存 PNG 与 .excalidraw（⌘S）"
              onClick={() => post("saveRequested")}
            >
              保存
            </button>
          </div>
        )}
      />
      </div>
      <div className={`deck-switch-veil${switching ? " is-on" : ""}`} aria-hidden={!switching}>
        <span className="deck-switch-spinner" />
      </div>
      <TabletShell />
      <Toast />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
