const fs = require("node:fs/promises");
const { constants } = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");

const MAX_SCENE = 20 * 1024 * 1024;
const emptyScene = JSON.stringify({ type: "excalidraw", version: 2, source: "TabletSketch", elements: [], appState: {}, files: {} });
const digest = (value) => createHash("sha256").update(value).digest("hex");

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

function errorResult(error) {
  const code = ["EACCES", "EPERM", "EROFS"].includes(error.code) ? "ACCESS_DENIED" : error.code || "IO_ERROR";
  return { ok: false, code, message: error.message };
}

function parseScene(scene) {
  if (typeof scene !== "string" || Buffer.byteLength(scene) > MAX_SCENE) fail("INVALID_SCENE", "场景必须为 JSON 文本且不超过 20 MiB");
  let data;
  try { data = JSON.parse(scene); } catch { fail("INVALID_SCENE", "场景不是有效 JSON"); }
  const record = (value) => value && typeof value === "object" && !Array.isArray(value);
  if (data?.type !== "excalidraw" || data.version !== 2 || !Array.isArray(data.elements) ||
      data.elements.some((el) => !record(el) || typeof el.id !== "string" || !el.id || typeof el.type !== "string") ||
      (data.appState != null && !record(data.appState)) || (data.files != null && !record(data.files))) {
    fail("INVALID_SCENE", "不是有效的 Excalidraw v2 场景");
  }
  return data;
}

async function projectPath(input) {
  if (typeof input !== "string" || !path.isAbsolute(input) || input.includes("\0") || input.split(path.sep).includes("..")) {
    fail("INVALID_PROJECT", "项目必须为不含目录穿越的绝对路径");
  }
  try {
    const root = await fs.realpath(input);
    if (!(await fs.stat(root)).isDirectory()) fail("INVALID_PROJECT", "项目不是目录");
    return root;
  } catch (error) {
    if (error.code === "INVALID_PROJECT") throw error;
    fail("INVALID_PROJECT", `无法访问项目目录：${input}（${error.code || "IO_ERROR"}）`);
  }
}

function boardPath(root, id) {
  if (typeof id !== "string" || !/\.excalidraw$/i.test(id) || id.startsWith(".") || /[\/\\\u0000-\u001f\u007f]/u.test(id) || Buffer.byteLength(id) > 255) {
    fail("INVALID_BOARD", "画布标识必须为项目直属的 .excalidraw 文件名");
  }
  return path.join(root, id);
}

function fileName(name) {
  if (typeof name !== "string") fail("INVALID_BOARD", "请输入画布名称");
  const title = name.trim().replace(/\.excalidraw$/i, "").trim();
  if (!title) fail("INVALID_BOARD", "画布名称不能为空");
  const id = `${title}.excalidraw`;
  boardPath("/", id);
  return id;
}

async function readBoard(root, id) {
  const file = boardPath(root, id);
  if (await fs.realpath(root) !== root) fail("INVALID_PROJECT", "项目目录已变化");
  let handle;
  try {
    handle = await fs.open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const before = await handle.stat({ bigint: true });
    if (!before.isFile() || before.size > MAX_SCENE) fail("INVALID_SCENE", "不是普通画布文件或文件超过 20 MiB");
    const buffer = Buffer.alloc(Number(before.size) + 1);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await handle.read(buffer, size, buffer.length - size, size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    const after = await handle.stat({ bigint: true });
    const identity = (s) => `${s.dev}:${s.ino}:${s.ctimeNs}:${s.mtimeNs}:${s.size}`;
    if (size !== Number(before.size) || identity(before) !== identity(after) || identity(after) !== identity(await fs.lstat(file, { bigint: true }))) {
      fail("REVISION_CONFLICT", "画布在读取期间已修改");
    }
    const raw = buffer.subarray(0, size);
    const scene = raw.toString("utf8");
    const data = parseScene(scene);
    return {
      id, name: id.replace(/\.excalidraw$/i, ""), scene,
      revision: digest(`${identity(after)}:${digest(raw)}`),
      updated: Number(after.mtimeMs), elements: data.elements.filter((el) => !el.isDeleted).length
    };
  } catch (error) {
    if (error.code === "ENOENT") fail("BOARD_NOT_FOUND", `画布已移除或不存在：${id}`);
    if (error.code === "ELOOP") fail("INVALID_BOARD", `拒绝符号链接：${id}`);
    throw error;
  } finally {
    await handle?.close();
  }
}

async function scan(root) {
  if (await fs.realpath(root) !== root) fail("INVALID_PROJECT", "项目目录已变化");
  const boards = [];
  const warnings = [];
  const names = new Set();
  for (const id of (await fs.readdir(root)).filter((name) => !name.startsWith(".") && /\.excalidraw$/i.test(name)).sort()) {
    try {
      const { scene, ...board } = await readBoard(root, id);
      const key = id.normalize("NFC").toLowerCase();
      if (names.has(key)) warnings.push({ id, message: "存在仅大小写或 Unicode 表示不同的同名画布" });
      names.add(key);
      boards.push(board);
    } catch (error) {
      warnings.push({ id, message: error.message });
    }
  }
  return { boards, warnings };
}

async function atomicPublish(file, content, verify) {
  const tmp = path.join(path.dirname(file), `.tabletsketch-${randomUUID()}.tmp`);
  try {
    await fs.writeFile(tmp, content, { flag: "wx", mode: 0o600 });
    if (verify) {
      await verify();
      await fs.rename(tmp, file);
    } else {
      await fs.link(tmp, file);
    }
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
}

async function createBoard(root, id, scene) {
  parseScene(scene);
  const file = boardPath(root, id);
  if (await fs.realpath(root) !== root) fail("INVALID_PROJECT", "项目目录已变化");
  try { await atomicPublish(file, scene); } catch (error) {
    if (error.code === "EEXIST") fail("FILE_CONFLICT", `文件已存在：${id}`);
    throw error;
  }
  return readBoard(root, id);
}

async function replaceBoard(root, id, revision, scene) {
  parseScene(scene);
  const check = async () => {
    let current;
    try { current = await readBoard(root, id); } catch (error) {
      if (["INVALID_SCENE", "INVALID_BOARD"].includes(error.code)) fail("REVISION_CONFLICT", `画布已被外部替换：${id}`);
      throw error;
    }
    if (current.revision !== revision) fail("REVISION_CONFLICT", `画布已被修改，未覆盖磁盘文件：${id}`);
    return current;
  };
  const current = await check();
  if (current.scene === scene) return current;
  await atomicPublish(boardPath(root, id), scene, check);
  return readBoard(root, id);
}

module.exports = { MAX_SCENE, emptyScene, digest, fail, errorResult, fileName, boardPath, parseScene, projectPath, scan, readBoard, createBoard, replaceBoard, atomicPublish };
