const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { createProjectStore } = require("../../Web/app/projects");
const { emptyScene } = require("../../Web/app/project-files");
const { startSocket } = require("../../Web/app/draw-socket");

const cli = path.join(__dirname, "../../Web/app/draw-cli.js");
const sample = (id) => JSON.stringify({ ...JSON.parse(emptyScene), elements: [{ id, type: "rectangle", x: 10, y: 10, width: 40, height: 40 }] });
const selection = (state) => ({ project: state.project, activeId: state.activeId });
const board = (state, id = state.activeId) => state.boards.find((item) => item.id === id);

async function setup(t) {
  const root = await fs.mkdtemp("/tmp/ts-project-");
  t.after(() => fs.rm(root, { force: true, recursive: true }));
  const [a, b, userData] = ["A", "B", "profile"].map((name) => path.join(root, name));
  await Promise.all([a, b, userData].map((dir) => fs.mkdir(dir)));
  const changes = [];
  const options = { userData, defaultProject: a, changed: (dir) => changes.push(dir), trash: (file) => fs.rename(file, path.join(root, "trash.excalidraw")) };
  return { root, a: await fs.realpath(a), b: await fs.realpath(b), userData, options, changes, store: createProjectStore(options) };
}

function runCLI(file, args, input = "") {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], { env: { ...process.env, TS_SOCKET: file }, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (exit) => {
      try { resolve({ exit, ...JSON.parse(stdout) }); } catch (error) { reject(new Error(`${error.message}: ${stderr}`)); }
    });
    child.stdin.on("error", reject);
    child.stdin.end(input);
  });
}

test("生产默认工作区原位恢复旧笔迹，项目与后台写入互不干扰", async (t) => {
  const { a, b, userData, options } = await setup(t);
  const dir = path.join(userData, "boards");
  await fs.mkdir(dir);
  await fs.writeFile(path.join(dir, "index.json"), JSON.stringify({ boards: [{ id: "old", name: "手写", elements: 1 }], activeId: "old" }));
  await fs.writeFile(path.join(dir, "old.json"), sample("handwriting"));
  const store = createProjectStore({ ...options, handwritingDefault: true });
  const manual = await store.ui("init");
  assert.equal(manual.project, null);
  assert.equal(manual.scene, sample("handwriting"));
  const opened = await store.ui("open", { ...selection(manual), directory: b });
  assert.equal(opened.boards.length, 0);
  assert.equal((await store.command({ command: "create", project: b, name: "辅助图", scene: emptyScene })).ok, true);
  const back = await store.ui("handwriting", selection(opened));
  assert.equal(back.scene, sample("handwriting"));
  const edited = sample("new-stroke");
  assert.equal((await store.ui("save", { project: null, id: back.activeId, scene: edited, elements: 1 })).ok, true);
  const restart = createProjectStore({ ...options, handwritingDefault: true });
  assert.equal((await restart.ui("init")).scene, edited);
  assert.equal((await fs.readdir(a)).length, 0);
  assert.deepEqual(await fs.readdir(b), ["辅助图.excalidraw"]);
});

test("磁盘扫描、坏文件诊断、重开恢复选择及空目录", async (t) => {
  const { a, b, store, options } = await setup(t);
  await Promise.all([
    fs.writeFile(path.join(a, "甲 画布.excalidraw"), sample("one")),
    fs.writeFile(path.join(a, "乙 画布.excalidraw"), sample("two")),
    fs.writeFile(path.join(a, "坏.excalidraw"), "{"),
    fs.writeFile(path.join(a, "需求.md"), "需求"),
    fs.mkdir(path.join(a, "图片")),
    fs.symlink(path.join(b, "外部.excalidraw"), path.join(a, "链接.excalidraw"))
  ]);
  await fs.writeFile(path.join(a, "图片", "忽略.excalidraw"), emptyScene);
  const initial = await store.ui("init");
  assert.deepEqual(initial.boards.map(({ id }) => id), ["乙 画布.excalidraw", "甲 画布.excalidraw"]);
  assert.deepEqual(initial.warnings.map(({ id }) => id), ["坏.excalidraw", "链接.excalidraw"]);
  const selected = await store.ui("switch", { ...selection(initial), id: "甲 画布.excalidraw" });
  await fs.unlink(path.join(a, "乙 画布.excalidraw"));
  await fs.writeFile(path.join(a, "外部新增.excalidraw"), emptyScene);
  const reopened = createProjectStore(options);
  const state = await reopened.ui("init");
  assert.equal(state.activeId, selected.activeId);
  assert.deepEqual(state.boards.map(({ id }) => id), ["外部新增.excalidraw", "甲 画布.excalidraw"]);
  const empty = await reopened.ui("open", { ...selection(state), directory: b });
  assert.equal(empty.activeId, "");
  const created = await reopened.ui("create", selection(empty));
  assert.equal(created.activeId, "画布 1.excalidraw");
  const renamed = await reopened.ui("rename", { ...selection(created), id: created.activeId, revision: created.revision, name: "流程 图" });
  assert.equal(renamed.activeId, "流程 图.excalidraw");
  const removed = await reopened.ui("delete", { ...selection(renamed), id: renamed.activeId, revision: renamed.revision });
  assert.deepEqual(removed.boards, []);
});

test("旧画布显式复制，重试不覆盖已编辑的导入文件", async (t) => {
  const { a, userData, options } = await setup(t);
  const old = path.join(userData, "boards");
  await fs.mkdir(old);
  await fs.writeFile(path.join(old, "index.json"), JSON.stringify({ boards: [{ id: "old", name: "历史画布", elements: 1 }], activeId: "old" }));
  await fs.writeFile(path.join(old, "old.json"), sample("legacy"));
  let store = createProjectStore(options);
  const initial = await store.ui("init");
  assert.equal(initial.boards.length, 0);
  const imported = await store.ui("importLegacy", selection(initial));
  assert.equal(imported.imported, 1);
  const file = path.join(a, imported.activeId);
  assert.equal(await fs.readFile(file, "utf8"), sample("legacy"));
  const prefsFile = path.join(userData, "projects.json");
  const prefs = JSON.parse(await fs.readFile(prefsFile, "utf8"));
  await fs.writeFile(prefsFile, JSON.stringify({ ...prefs, imported: {} }));
  store = createProjectStore(options);
  const reopened = await store.ui("init");
  const retry = await store.ui("importLegacy", selection(reopened));
  assert.equal(retry.boards.length, 1);
  await fs.writeFile(file, sample("edited"));
  assert.equal((await store.ui("importLegacy", selection(reopened))).imported, 0);
  assert.equal(await fs.readFile(file, "utf8"), sample("edited"));
  assert.equal(await fs.readFile(path.join(old, "old.json"), "utf8"), sample("legacy"));
});

test("并发保存、迟到保存、外部修改、删除与权限拒绝保护原文件", async (t) => {
  const { a, b, store, options } = await setup(t);
  const id = "A.excalidraw";
  const file = path.join(a, id);
  await fs.writeFile(file, sample("start"));
  await fs.writeFile(path.join(b, id), sample("other"));
  const state = await store.ui("init");
  const save = (revision, scene) => store.ui("save", { project: a, id, revision, scene });
  const [first, second] = await Promise.all([save(state.revision, sample("last-stroke")), save(state.revision, sample("stale"))]);
  assert.equal(first.ok, true);
  assert.equal(second.code, "REVISION_CONFLICT");
  const opened = await store.ui("open", { ...selection(state), directory: b });
  assert.equal(opened.scene, sample("other"));
  assert.equal((await save(first.revision, sample("late"))).ok, true);
  assert.equal(await fs.readFile(path.join(b, id), "utf8"), sample("other"));
  const back = await store.ui("open", { ...selection(opened), directory: a });
  await fs.writeFile(file, sample("external"));
  assert.equal((await save(back.revision, sample("unsaved"))).code, "REVISION_CONFLICT");
  assert.equal(await fs.readFile(file, "utf8"), sample("external"));
  const refreshed = await store.ui("refresh", selection(back));
  await fs.chmod(a, 0o500);
  try {
    if (process.getuid() !== 0) assert.equal((await save(refreshed.revision, sample("unsaved"))).code, "ACCESS_DENIED");
    assert.equal(await fs.readFile(file, "utf8"), sample("external"));
  } finally { await fs.chmod(a, 0o700); }
  const deniedStore = createProjectStore({ ...options, trash: async () => { throw Object.assign(new Error("不可删除"), { code: "EACCES" }); } });
  const deniedState = await deniedStore.ui("init");
  assert.equal((await deniedStore.ui("delete", { ...selection(deniedState), id, revision: deniedState.revision })).code, "ACCESS_DENIED");
  assert.equal((await deniedStore.ui("list")).activeId, id);
  await fs.unlink(file);
  assert.equal((await save(refreshed.revision, sample("unsaved"))).code, "BOARD_NOT_FOUND");
  await assert.rejects(fs.stat(file), { code: "ENOENT" });
});

test("导入外部画布：复制为新画布、重名加序号、导入后切过去", async (t) => {
  const { root, a, store } = await setup(t);
  await fs.writeFile(path.join(a, "已有.excalidraw"), sample("local"));
  const state = await store.ui("init");
  const src = path.join(root, "外部图.excalidraw");
  await fs.writeFile(src, sample("imported"));
  const first = await store.ui("importFile", { ...selection(state), source: src });
  assert.equal(first.activeId, "外部图.excalidraw");
  assert.equal(await fs.readFile(path.join(a, "外部图.excalidraw"), "utf8"), sample("imported"));
  // 源文件是复制，不是移动
  assert.equal(await fs.readFile(src, "utf8"), sample("imported"));
  const second = await store.ui("importFile", { ...selection(first), source: src });
  assert.equal(second.activeId, "外部图 2.excalidraw");
  const bad = path.join(root, "坏.excalidraw");
  await fs.writeFile(bad, "{");
  assert.equal((await store.ui("importFile", { ...selection(second), source: bad })).code, "INVALID_SCENE");
});

test("真实 socket 与独立 CLI：跨项目、版本、当前画布和错误退出", async (t) => {
  const { root, a, b, store, changes } = await setup(t);
  const file = path.join(root, "draw.sock");
  assert.equal((await runCLI(file, ["list", "--project", a])).code, "APP_NOT_RUNNING");
  await fs.writeFile(path.join(a, "当前.excalidraw"), emptyScene);
  const state = await store.ui("init");
  const service = await startSocket(file, store.command);
  try {
    assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
    const call = (cmd, project, args = [], input) => runCLI(file, [cmd, "--project", project, ...args], input);
    assert.equal((await call("list", a)).boards.length, 1);
    const diagram = JSON.stringify({ ...JSON.parse(emptyScene), elements: [{ id: "text", type: "text", text: "一个标签" }, { id: "arrow", type: "arrow", points: [[0, 0], [50, 0]] }, { id: "image", type: "image", fileId: "file" }], files: { file: { id: "file", dataURL: "data:image/png;base64,AA==" } } });
    const created = await call("create", b, ["--name", "步骤 图", "--scene", "-"], diagram);
    assert.equal(created.exit, 0);
    assert.equal((await store.ui("list")).activeId, state.activeId);
    assert.deepEqual(changes, []);
    const get = await call("get", b, ["--board", created.id]);
    assert.equal(get.scene, diagram);
    const fileInput = path.join(root, "input.json");
    await fs.writeFile(fileInput, sample("new"));
    const updateArgs = ["--board", created.id, "--revision", get.revision, "--scene", fileInput];
    assert.equal((await call("update", b, updateArgs)).exit, 0);
    assert.equal((await call("update", b, updateArgs)).code, "REVISION_CONFLICT");
    const protectedBoard = await call("update", a, ["--board", state.activeId, "--revision", board(state).revision, "--scene", "-"], diagram);
    assert.equal(protectedBoard.exit, 1);
    assert.equal(protectedBoard.code, "BOARD_IN_USE");
    const currentProject = await call("create", a, ["--name", "后台", "--scene", "-"], diagram);
    assert.equal(currentProject.exit, 0);
    assert.deepEqual(changes, [a]);
    assert.equal((await call("create", a, ["--name", "后台", "--scene", "-"], diagram)).code, "FILE_CONFLICT");
    assert.equal((await call("list", path.join(root, "missing"))).code, "INVALID_PROJECT");
    assert.equal((await call("get", a, ["--board", "../missing.excalidraw"])).code, "INVALID_BOARD");
    assert.equal((await call("get", a, ["--board", "missing.excalidraw"])).code, "BOARD_NOT_FOUND");
    await fs.symlink(path.join(b, created.id), path.join(a, "外部.excalidraw"));
    assert.equal((await call("get", a, ["--board", "外部.excalidraw"])).code, "INVALID_BOARD");
    assert.equal((await call("create", a, ["--name", "无效", "--scene", "-"], "{}")).code, "INVALID_SCENE");
  } finally { await service.close(); }
});
