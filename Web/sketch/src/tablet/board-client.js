// 画布文档客户端：浮岛面板与左上角原生按钮共用的唯一入口。
//
// Electron 正式环境：window.tsBoards 由 preload 注入，主进程持有索引与场景文件。
// 离屏回归 / 纯浏览器：tsBoards 不存在时用 localStorage 兜底，语义保持一致——
// 新建 / 切换真实改变场景，而不是只改名字列表。
//
// 两种实现都返回 { boards, activeId, scene, ok?, message? }，调用方无需关心后端。

const LS_KEY = "tablet.boards.v2";
const LEGACY_KEY = "tablet.boards";

function hasNative() {
  return typeof window !== "undefined" && !!window.tsBoards;
}

function newId() {
  return `board-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeBoards(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((b) => b && typeof b.id === "string" && b.id)
    .map((b) => ({
      id: b.id,
      name: typeof b.name === "string" && b.name ? b.name : "未命名画布",
      elements: Number(b.elements) || 0,
      updated: Number(b.updated) || Date.now()
    }));
}

// ---------------- localStorage 兜底 ----------------

function lsRead() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LS_KEY) || "null");
    if (parsed && Array.isArray(parsed.boards) && parsed.boards.length) {
      return {
        boards: normalizeBoards(parsed.boards),
        activeId: parsed.activeId || parsed.boards[0].id,
        scenes: parsed.scenes || {}
      };
    }
  } catch {
    /* 损坏则重建 */
  }
  return null;
}

function lsWrite(state) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    /* 容量不足时忽略，场景仍在内存里 */
  }
}

function legacySeed() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null");
    if (parsed && Array.isArray(parsed.boards)) return parsed.boards;
  } catch {
    /* 忽略 */
  }
  return [];
}

function lsEnsure(seed, scene) {
  let state = lsRead();
  if (state) return { state, migrated: false };
  const incoming = Array.isArray(seed)
    ? seed.filter((s) => s && typeof s.name === "string" && s.name.trim()).slice(0, 50)
    : [];
  const boards = incoming.length
    ? incoming.map((s) => ({ id: newId(), name: s.name.trim(), elements: 0, updated: Date.now() }))
    : [{ id: newId(), name: "未命名画布", elements: 0, updated: Date.now() }];
  state = { boards, activeId: boards[0].id, scenes: {} };
  if (typeof scene === "string" && scene) state.scenes[boards[0].id] = scene;
  lsWrite(state);
  return { state, migrated: true };
}

function lsResult(state) {
  return {
    boards: state.boards.map((b) => ({ ...b })),
    activeId: state.activeId,
    scene: typeof state.scenes[state.activeId] === "string" ? state.scenes[state.activeId] : ""
  };
}

const localBackend = {
  async list() {
    const state = lsEnsure(legacySeed(), "");
    return lsResult(state.state);
  },
  async init({ seed, scene } = {}) {
    const { state } = lsEnsure(seed, scene);
    return lsResult(state);
  },
  async save({ scene, elements, id } = {}) {
    const state = lsRead() || lsEnsure(legacySeed(), "").state;
    const targetId = state.boards.some((b) => b.id === id) ? id : state.activeId;
    if (typeof scene === "string") state.scenes[targetId] = scene;
    if (Number.isFinite(elements)) {
      const board = state.boards.find((b) => b.id === targetId);
      if (board) {
        board.elements = Math.max(0, Math.floor(elements));
        board.updated = Date.now();
      }
    }
    lsWrite(state);
    return { ok: true };
  },
  async create({ scene } = {}) {
    const state = lsRead() || lsEnsure(legacySeed(), "").state;
    if (typeof scene === "string") state.scenes[state.activeId] = scene;
    const next = { id: newId(), name: `画布 ${state.boards.length + 1}`, elements: 0, updated: Date.now() };
    state.boards.push(next);
    state.activeId = next.id;
    state.scenes[next.id] = "";
    lsWrite(state);
    return { ...lsResult(state), ok: true };
  },
  async switch({ id, scene } = {}) {
    const state = lsRead() || lsEnsure(legacySeed(), "").state;
    if (!state.boards.some((b) => b.id === id)) return { ok: false, message: "画布不存在" };
    if (typeof scene === "string") state.scenes[state.activeId] = scene;
    state.activeId = id;
    lsWrite(state);
    return { ...lsResult(state), ok: true };
  },
  async rename({ id, name } = {}) {
    const state = lsRead() || lsEnsure(legacySeed(), "").state;
    const clean = String(name || "").trim().slice(0, 40);
    if (!clean) return { ok: false, message: "画布名称不能为空" };
    const board = state.boards.find((b) => b.id === id);
    if (!board) return { ok: false, message: "画布不存在" };
    board.name = clean;
    board.updated = Date.now();
    lsWrite(state);
    return { ...lsResult(state), ok: true };
  },
  async remove({ id, scene } = {}) {
    const state = lsRead() || lsEnsure(legacySeed(), "").state;
    if (state.boards.length <= 1) return { ok: false, message: "不能删除最后一张画布" };
    if (!state.boards.some((b) => b.id === id)) return { ok: false, message: "画布不存在" };
    if (typeof scene === "string") state.scenes[state.activeId] = scene;
    const pos = state.boards.findIndex((b) => b.id === id);
    const neighbor = state.boards[pos + 1] || state.boards[pos - 1];
    state.boards = state.boards.filter((b) => b.id !== id);
    delete state.scenes[id];
    state.activeId = state.activeId === id ? neighbor.id : state.activeId;
    lsWrite(state);
    return { ...lsResult(state), ok: true };
  }
};

function backend() {
  return hasNative() ? window.tsBoards : localBackend;
}

export function boardsChangedEvent(detail) {
  window.dispatchEvent(new CustomEvent("ts:boards:state", { detail }));
}

export const boardClient = {
  backend: () => (hasNative() ? "native" : "local"),
  projects: () => typeof window.tsBoards?.openProject === "function",
  handwriting: (payload) => window.tsBoards.handwriting(payload),
  openProject: (payload) => window.tsBoards.openProject(payload),
  refresh: (payload) => window.tsBoards.refresh(payload),
  importLegacy: (payload) => window.tsBoards.importLegacy(payload),
  importFile: (payload) => window.tsBoards.importFile(payload),
  list: () => backend().list(),
  init: (payload) => backend().init(payload),
  save: (payload) => backend().save(payload),
  create: (payload) => backend().create(payload),
  switch: (payload) => backend().switch(payload),
  rename: (payload) => backend().rename(payload),
  remove: (payload) => backend().remove(payload),
  // 原生后端由主进程广播；localStorage 后端无需广播（操作在同页同步完成）
  subscribe: (handler) => {
    if (hasNative()) return window.tsBoards.onChange(handler);
    return () => {};
  }
};

// 原生 UI 用的字段是 title / elementCount / modifiedAt，文档层用 name / elements / updated
export function toNativeBoards(boards) {
  return normalizeBoards(boards).map((b) => ({
    id: b.id,
    title: b.name,
    elementCount: b.elements,
    modifiedAt: b.updated
  }));
}
