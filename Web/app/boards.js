// 画布文档层：主进程是索引与场景的唯一权威。
//
// 目录结构（app.getPath("userData")/boards）：
//   index.json          { version, activeId, boards: [{ id, name, updated, elements }] }
//   <board-id>.json     renderer serializeAsJSON 产出的场景字符串（整串原样保存）
//
// 原则：
//   1. 场景是字符串，主进程不解析其结构，避免与 Excalidraw 版本耦合。
//   2. 一切写入先写临时文件再 rename（原子替换），写失败保留旧文件。
//   3. 切换 / 新建 / 删除前先把当前场景落盘成功，再改索引。

const fsp = require("node:fs/promises");
const path = require("node:path");

const INDEX_VERSION = 1;

// 场景文件是 renderer serializeAsJSON 的字符串，主进程只需粗数元素个数做元信息展示；
// 解析失败时退回 0，绝不让元信息问题影响场景本体。
function countSceneElements(scene) {
  try {
    const parsed = JSON.parse(scene);
    if (!Array.isArray(parsed.elements)) return 0;
    return parsed.elements.filter((el) => el && !el.isDeleted).length;
  } catch {
    return 0;
  }
}

function boardsDir(userDataDir) {
  return path.join(userDataDir, "boards");
}

function indexPath(userDataDir) {
  return path.join(boardsDir(userDataDir), "index.json");
}

function scenePath(userDataDir, id) {
  // id 由本模块生成（board-<base36>），但旧 seed 可能带任意字符，做一次白名单
  const safe = String(id || "").replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80) || "default";
  return path.join(boardsDir(userDataDir), `${safe}.json`);
}

async function atomicWrite(file, content) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, content, "utf8");
  await fsp.rename(tmp, file);
}

async function readIndex(userDataDir) {
  try {
    const raw = await fsp.readFile(indexPath(userDataDir), "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.boards) || parsed.boards.length === 0) return null;
    const boards = parsed.boards
      .filter((b) => b && typeof b.id === "string" && b.id)
      .map((b) => ({
        id: b.id,
        name: typeof b.name === "string" && b.name ? b.name : "未命名画布",
        updated: Number(b.updated) || Date.now(),
        elements: Number(b.elements) || 0
      }));
    if (!boards.length) return null;
    const activeId = boards.some((b) => b.id === parsed.activeId)
      ? parsed.activeId
      : boards[0].id;
    return { version: INDEX_VERSION, activeId, boards };
  } catch {
    return null;
  }
}

async function writeIndex(userDataDir, index) {
  await atomicWrite(indexPath(userDataDir), JSON.stringify(index, null, 2));
}

async function readScene(userDataDir, id) {
  try {
    return await fsp.readFile(scenePath(userDataDir, id), "utf8");
  } catch {
    return "";
  }
}

async function writeScene(userDataDir, id, scene) {
  await atomicWrite(scenePath(userDataDir, id), typeof scene === "string" ? scene : "");
}

function snapshot(index) {
  return {
    boards: index.boards.map((b) => ({ ...b })),
    activeId: index.activeId
  };
}

function newId() {
  return `board-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createBoardStore(userDataDir, sketchesDir) {
  // 迁移时尽量保住用户已保存的正式画板：优先 renderer 传入的内存场景，
  // 其次读 Sketches 目录下与第一张画布同名的 .excalidraw。
  async function legacySceneFor(name, provided) {
    if (typeof provided === "string" && provided) return provided;
    if (!sketchesDir) return "";
    try {
      const file = path.join(sketchesDir, `${String(name || "未命名画板").replace(/[/\\:*?"<>|]/g, "-")}.excalidraw`);
      return await fsp.readFile(file, "utf8");
    } catch {
      return "";
    }
  }

  async function ensureIndex(seed, scene) {
    let index = await readIndex(userDataDir);
    if (index) return { index, migrated: false };

    // 首次：用 renderer 传入的旧条目 seed 建立画布；第一张写入当前内存场景
    const incoming = Array.isArray(seed)
      ? seed
          .filter((s) => s && typeof s.name === "string" && s.name.trim())
          .slice(0, 50)
          .map((s) => ({ id: newId(), name: s.name.trim(), updated: Date.now(), elements: 0 }))
      : [];
    const boards = incoming.length
      ? incoming
      : [{ id: newId(), name: "未命名画板", updated: Date.now(), elements: 0 }];
    const firstScene = await legacySceneFor(boards[0].name, scene);
    if (firstScene) boards[0].elements = countSceneElements(firstScene);
    index = { version: INDEX_VERSION, activeId: boards[0].id, boards };
    await writeIndex(userDataDir, index);
    if (firstScene) await writeScene(userDataDir, boards[0].id, firstScene);
    return { index, migrated: true };
  }

  async function list() {
    const index = await readIndex(userDataDir);
    if (!index) {
      const { index: created } = await ensureIndex([], "");
      return { ...snapshot(created), scene: "" };
    }
    return { ...snapshot(index), scene: await readScene(userDataDir, index.activeId) };
  }

  async function init({ seed, scene } = {}) {
    const { index } = await ensureIndex(seed, scene);
    return { ...snapshot(index), scene: await readScene(userDataDir, index.activeId) };
  }

  async function save({ scene, elements, id } = {}) {
    let index = await readIndex(userDataDir);
    if (!index) index = (await ensureIndex([], "")).index;
    // 带上 id 的 save 写指定画布，避免切换时在途的旧防抖把内容写到新画布
    const boardId = index.boards.some((b) => b.id === id) ? id : index.activeId;
    if (typeof scene === "string") await writeScene(userDataDir, boardId, scene);
    if (Number.isFinite(elements)) {
      const board = index.boards.find((b) => b.id === boardId);
      if (board) {
        board.elements = Math.max(0, Math.floor(elements));
        board.updated = Date.now();
        await writeIndex(userDataDir, index);
      }
    }
    return { ok: true };
  }

  async function create({ scene } = {}) {
    let index = await readIndex(userDataDir);
    if (!index) index = (await ensureIndex([], "")).index;
    // 先把当前画布落盘
    if (typeof scene === "string") await writeScene(userDataDir, index.activeId, scene);
    const next = {
      id: newId(),
      name: `画布 ${index.boards.length + 1}`,
      updated: Date.now(),
      elements: 0
    };
    const updated = { ...index, activeId: next.id, boards: [...index.boards, next] };
    await writeIndex(userDataDir, updated);
    // 新画布场景为空
    await writeScene(userDataDir, next.id, "");
    return { ...snapshot(updated), scene: "" };
  }

  async function switchTo({ id, scene } = {}) {
    let index = await readIndex(userDataDir);
    if (!index) index = (await ensureIndex([], "")).index;
    if (!index.boards.some((b) => b.id === id)) return { ok: false, message: "画布不存在" };
    if (typeof scene === "string") await writeScene(userDataDir, index.activeId, scene);
    const updated = { ...index, activeId: id };
    await writeIndex(userDataDir, updated);
    return { ...snapshot(updated), scene: await readScene(userDataDir, id), ok: true };
  }

  async function rename({ id, name } = {}) {
    const index = await readIndex(userDataDir);
    if (!index) return { ok: false, message: "画布索引不存在" };
    const clean = String(name || "").trim().slice(0, 40);
    if (!clean) return { ok: false, message: "画布名称不能为空" };
    const board = index.boards.find((b) => b.id === id);
    if (!board) return { ok: false, message: "画布不存在" };
    board.name = clean;
    board.updated = Date.now();
    await writeIndex(userDataDir, index);
    return { ...snapshot(index), ok: true };
  }

  async function remove({ id, scene } = {}) {
    let index = await readIndex(userDataDir);
    if (!index) return { ok: false, message: "画布索引不存在" };
    if (index.boards.length <= 1) return { ok: false, message: "不能删除最后一张画布" };
    const target = index.boards.find((b) => b.id === id);
    if (!target) return { ok: false, message: "画布不存在" };
    // 删的是当前画布时，先把它的最新场景落盘再换到相邻画布；删的不是当前画布时保留当前场景
    if (typeof scene === "string") await writeScene(userDataDir, index.activeId, scene);
    const pos = index.boards.findIndex((b) => b.id === id);
    const neighbor = index.boards[pos + 1] || index.boards[pos - 1];
    const boards = index.boards.filter((b) => b.id !== id);
    const activeId = index.activeId === id ? neighbor.id : index.activeId;
    const updated = { ...index, activeId, boards };
    await writeIndex(userDataDir, updated);
    // 尽力删掉场景文件，失败不影响切换
    await fsp.unlink(scenePath(userDataDir, id)).catch(() => {});
    return { ...snapshot(updated), scene: await readScene(userDataDir, activeId), ok: true };
  }

  async function readLegacy() {
    const index = await readIndex(userDataDir);
    return Promise.all((index?.boards || []).map(async (board) => {
      let scene;
      try {
        scene = await fsp.readFile(scenePath(userDataDir, board.id), "utf8");
      } catch (error) {
        if (error.code !== "ENOENT" || board.elements) return { ...board, scene: null };
        scene = "";
      }
      return { ...board, scene };
    }));
  }

  return { list, init, save, create, switchTo, rename, remove, readLegacy, indexPath: indexPath(userDataDir) };
}

module.exports = { createBoardStore, boardsDir };
