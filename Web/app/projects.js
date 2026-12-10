const fs = require("node:fs/promises");
const path = require("node:path");
const { createBoardStore } = require("./boards");
const { emptyScene, digest, fail, errorResult, fileName, boardPath, projectPath, scan, readBoard, createBoard, replaceBoard, atomicPublish, parseScene, MAX_SCENE } = require("./project-files");

function createProjectStore({ userData, defaultProject, trash, changed = () => {}, handwritingDefault = false }) {
  const prefsFile = path.join(userData, "projects.json");
  const legacy = createBoardStore(userData, defaultProject);
  let tail = Promise.resolve();
  let prefs;
  let editing = null;
  let handwriting = false;
  const opened = new Set();

  async function useHandwriting(payload) {
    const result = await legacy.init(payload);
    editing = null;
    handwriting = true;
    return { ...result, project: null };
  }

  function run(task) {
    const next = tail.then(task);
    tail = next.catch(() => {});
    return next.catch(errorResult);
  }

  async function preferences() {
    if (prefs) return prefs;
    let data;
    try { data = JSON.parse(await fs.readFile(prefsFile, "utf8")); } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    }
    return prefs = {
      last: typeof data?.last === "string" ? data.last : null,
      selected: Object.assign(Object.create(null), data?.selected),
      imported: Object.assign(Object.create(null), data?.imported)
    };
  }

  async function persist(next) {
    await fs.mkdir(userData, { recursive: true });
    await atomicPublish(prefsFile, JSON.stringify(next), async () => {});
    prefs = next;
  }

  async function choose(root, preferred, listing = null) {
    const info = listing || await scan(root);
    const activeId = info.boards.find((board) => board.id === preferred)?.id || info.boards[0]?.id || "";
    const board = activeId ? await readBoard(root, activeId) : null;
    const data = await preferences();
    await persist({ ...data, last: root, selected: { ...data.selected, [root]: activeId } });
    opened.add(root);
    handwriting = false;
    editing = { project: root, id: activeId, revision: board?.revision || null };
    return { ok: true, project: root, ...info, activeId, scene: board?.scene || "", revision: board?.revision || null };
  }

  function checkEditing(payload) {
    if (!editing || payload.project !== editing.project || (payload.activeId !== undefined && payload.activeId !== editing.id)) {
      fail("STALE_SELECTION", "项目或画布已切换，请重试");
    }
    return editing.project;
  }

  function info(root) {
    return scan(root).then((result) => ({ ok: true, project: root, activeId: editing?.project === root ? editing.id : "", ...result }));
  }

  async function createNamed(root, name, scene) {
    const id = fileName(name);
    const key = id.normalize("NFC").toLowerCase();
    if ((await fs.readdir(root)).some((entry) => entry.normalize("NFC").toLowerCase() === key)) {
      fail("FILE_CONFLICT", `文件已存在：${id}`);
    }
    return createBoard(root, id, scene);
  }

  const operations = {
    async init() {
      const data = await preferences();
      let root;
      let warning;
      if (data.last) {
        try { root = await projectPath(data.last); } catch (error) { warning = { id: data.last, message: error.message }; }
      }
      if (!root) {
        await fs.mkdir(defaultProject, { recursive: true });
        root = await projectPath(defaultProject);
      }
      const result = await choose(root, data.selected[root]);
      if (warning) result.warnings.unshift(warning);
      return result;
    },
    async open(payload) {
      if (editing) checkEditing(payload);
      const root = await projectPath(payload.directory);
      return choose(root, (await preferences()).selected[root]);
    },
    async list() {
      return editing ? info(editing.project) : { ok: true, project: null, activeId: "", boards: [], warnings: [] };
    },
    async refresh(payload) {
      const root = checkEditing(payload);
      const result = await info(root);
      const current = result.boards.find((board) => board.id === result.activeId);
      if (current && current.revision === editing.revision) return result;
      if (current) return choose(root, current.id, result);
      return choose(root, null, result);
    },
    async switch(payload) {
      const root = checkEditing(payload);
      const listing = await scan(root);
      if (!listing.boards.some((board) => board.id === payload.id)) fail("BOARD_NOT_FOUND", `找不到画布：${payload.id}`);
      return choose(root, payload.id, listing);
    },
    async save({ project, id, revision, scene }) {
      const root = await projectPath(project);
      if (root !== project || !opened.has(root)) fail("INVALID_PROJECT", "保存目标不是已打开的项目路径");
      const next = await replaceBoard(root, id, revision, scene);
      if (editing?.project === root && editing.id === id) editing.revision = next.revision;
      return { ok: true, revision: next.revision };
    },
    async create(payload) {
      const root = checkEditing(payload);
      let board;
      for (let n = 1; !board; n += 1) {
        try { board = await createNamed(root, `画布 ${n}`, emptyScene); } catch (error) {
          if (error.code !== "FILE_CONFLICT") throw error;
        }
      }
      return choose(root, board.id);
    },
    async rename(payload) {
      const root = checkEditing(payload);
      const board = await readBoard(root, payload.id);
      if (board.revision !== payload.revision) fail("REVISION_CONFLICT", "文件已变化，刷新后再重命名");
      const id = fileName(payload.name);
      if (id === board.id) return info(root);
      const file = boardPath(root, board.id);
      const target = boardPath(root, id);
      const key = id.normalize("NFC").toLowerCase();
      const names = await fs.readdir(root);
      if (names.some((entry) => entry !== board.id && entry.normalize("NFC").toLowerCase() === key)) {
        fail("FILE_CONFLICT", `文件已存在：${id}`);
      }
      if ((await readBoard(root, board.id)).revision !== board.revision) fail("REVISION_CONFLICT", "画布已变化，未重命名");
      try { await fs.link(file, target); } catch (error) {
        if (error.code === "EEXIST") fail("FILE_CONFLICT", `文件已存在：${id}`);
        throw error;
      }
      try { await fs.unlink(file); } catch (error) {
        await fs.unlink(target).catch(() => {});
        throw error;
      }
      return editing.id === board.id ? choose(root, id) : info(root);
    },
    async delete(payload) {
      const root = checkEditing(payload);
      const board = await readBoard(root, payload.id);
      if (board.revision !== payload.revision) fail("REVISION_CONFLICT", "文件已变化，刷新后再删除");
      if (!trash) fail("ACCESS_DENIED", "当前环境没有废纸篓接口");
      const { boards } = await scan(root);
      const index = boards.findIndex(({ id }) => id === board.id);
      if ((await readBoard(root, board.id)).revision !== board.revision) fail("REVISION_CONFLICT", "画布已变化，未删除");
      await trash(boardPath(root, board.id));
      return editing.id === board.id ? choose(root, boards[index + 1]?.id || boards[index - 1]?.id) : info(root);
    },
    async importLegacy(payload) {
      const root = checkEditing(payload);
      const sources = await legacy.readLegacy();
      const seed = Array.isArray(payload.seed) ? payload.seed.slice(0, 50) : [];
      if (!sources.length) {
        for (const [index, entry] of seed.entries()) {
          if (typeof entry?.name === "string" && entry.name.trim()) {
            sources.push({ id: `browser-${entry.id || index}`, name: entry.name, scene: "" });
          }
        }
      }
      const importWarnings = [];
      let count = 0;
      for (const source of sources) {
        const data = await preferences();
        const key = digest(JSON.stringify([root, source.id]));
        if (data.imported[key]) continue;
        let id;
        try {
          const title = source.name.replace(/[\/\\\u0000-\u001f\u007f]/gu, "_").replace(/^\.+/u, "").trim();
          id = fileName(`${[...(title || "旧画布")].slice(0, 44).join("")}（旧版 ${key.slice(0, 12)}）`);
          const scene = source.scene === "" ? emptyScene : source.scene;
          try { await createBoard(root, id, scene); } catch (error) {
            if (error.code !== "FILE_CONFLICT" || (await readBoard(root, id)).scene !== scene) throw error;
          }
          await persist({ ...data, imported: { ...data.imported, [key]: id } });
          count += 1;
        } catch (error) {
          importWarnings.push({ id: source.name, message: error.message });
        }
      }
      const result = editing.id ? await info(root) : await choose(root);
      return { ...result, imported: count, warnings: [...result.warnings, ...importWarnings] };
    },
    // 把一个外部 .excalidraw 复制成当前项目里的一张新画布；重名自动加序号，导入后直接切过去。
    async importFile(payload) {
      const root = checkEditing(payload);
      const source = await fs.realpath(payload.source);
      const stat = await fs.stat(source);
      if (!stat.isFile()) fail("INVALID_SCENE", "选择的不是文件");
      if (stat.size > MAX_SCENE) fail("INVALID_SCENE", "文件超过 20 MiB");
      const raw = await fs.readFile(source, "utf8");
      parseScene(raw);
      const base = path.basename(source).replace(/\.excalidraw$/i, "").trim() || "导入的画布";
      let board;
      for (let n = 1; !board; n += 1) {
        try { board = await createNamed(root, n === 1 ? base : `${base} ${n}`, raw); } catch (error) {
          if (error.code !== "FILE_CONFLICT") throw error;
        }
      }
      const { ...result } = await choose(root, board.id);
      return { ...result, imported: 1 };
    }
  };

  return {
    ui: (method, data = {}) => run(async () => {
      if (method === "init" && handwritingDefault) return useHandwriting(data);
      if (method === "handwriting") {
        if (editing) checkEditing(data);
        return useHandwriting(data);
      }
      if (method === "save" && data.project == null && handwritingDefault) {
        if (!(await legacy.list()).boards.some((board) => board.id === data.id)) fail("BOARD_NOT_FOUND", "手写画布不存在");
        return legacy.save(data);
      }
      const action = method === "switch" ? "switchTo" : method === "delete" ? "remove" : method;
      if (handwriting && ["list", "create", "switch", "rename", "delete"].includes(method)) {
        if (method !== "list" && data.project != null) fail("STALE_SELECTION", "已返回手写工作区，请重试");
        return { ...await legacy[action](data), project: null };
      }
      return operations[method](data);
    }),
    release: () => run(() => { editing = null; handwriting = false; }),
    command: (data) => run(async () => {
      if (!["list", "get", "create", "update"].includes(data?.command)) fail("INVALID_COMMAND", "未知命令");
      const root = await projectPath(data.project);
      if (data.command === "list") {
        const listing = await info(root);
        return { ok: true, project: root, boards: listing.boards, warnings: listing.warnings };
      }
      if (data.command === "get") return { ok: true, project: root, ...await readBoard(root, data.board) };
      if (data.command === "update" && editing?.project === root && editing.id) {
        const [active, target] = await Promise.all([readBoard(root, editing.id).catch(() => null), readBoard(root, data.board)]);
        if (editing.id === data.board || active?.revision === target.revision) fail("BOARD_IN_USE", "画布正在编辑，请先切走再重试");
      }
      const board = data.command === "create"
        ? await createNamed(root, data.name, data.scene)
        : await replaceBoard(root, data.board, data.revision, data.scene);
      if (editing?.project === root) {
        try { changed(root); } catch (error) { console.error("[boards]", error); }
      }
      const { scene, ...metadata } = board;
      return { ok: true, project: root, ...metadata };
    })
  };
}

module.exports = { createProjectStore };
