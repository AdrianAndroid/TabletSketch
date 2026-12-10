const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const net = require("node:net");
const { MAX_SCENE, fail, errorResult } = require("./project-files");

const LIMIT = MAX_SCENE * 6 + 65536;
const socketPath = () => process.env.TS_SOCKET || path.join(os.homedir(), ".tabletsketch", "draw.sock");

async function privateDirectory(file, create) {
  if (!path.isAbsolute(file)) fail("INVALID_SOCKET", "socket 路径必须是绝对路径");
  const dir = path.dirname(file);
  if (create) await fs.mkdir(dir, { mode: 0o700 }).catch((error) => { if (error.code !== "EEXIST") throw error; });
  const stat = await fs.lstat(dir);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o077)) {
    fail("INVALID_SOCKET", "socket 目录必须归当前用户所有且仅本人可访问");
  }
}

async function socketIdentity(file) {
  const stat = await fs.lstat(file);
  if (!stat.isSocket() || stat.uid !== process.getuid()) fail("INVALID_SOCKET", "不是当前用户的 socket");
  return `${stat.dev}:${stat.ino}`;
}

function readJSON(socket) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    socket.on("data", (chunk) => {
      size += chunk.length;
      if (size > LIMIT) {
        reject(Object.assign(new Error("请求或响应过大"), { code: "MESSAGE_TOO_LARGE" }));
        socket.destroy();
      } else chunks.push(chunk);
    });
    socket.once("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch { reject(Object.assign(new Error("无效的 JSON 消息"), { code: "INVALID_MESSAGE" })); }
    });
    socket.once("error", reject);
    socket.once("close", () => reject(Object.assign(new Error("连接中断"), { code: "CONNECTION_CLOSED" })));
    socket.setTimeout(30000, () => socket.destroy(Object.assign(new Error("连接超时"), { code: "TIMEOUT" })));
  });
}

async function request(file, data) {
  try {
    await privateDirectory(file, false);
    await socketIdentity(file);
    const socket = net.createConnection({ path: file });
    const response = readJSON(socket);
    socket.once("connect", () => socket.end(JSON.stringify(data)));
    return await response;
  } catch (error) {
    if (["ENOENT", "ECONNREFUSED"].includes(error.code)) fail("APP_NOT_RUNNING", "找不到 TabletSketch 绘图服务，请先手动运行应用");
    throw error;
  }
}

async function startSocket(file, command) {
  await privateDirectory(file, true);
  let previous;
  try { previous = await socketIdentity(file); } catch (error) { if (error.code !== "ENOENT") throw error; }
  if (previous) {
    try {
      await new Promise((resolve, reject) => {
        const probe = net.createConnection({ path: file });
        probe.once("connect", () => { probe.destroy(); resolve(); });
        probe.once("error", reject);
      });
      fail("SOCKET_IN_USE", "TabletSketch 绘图服务已运行");
    } catch (error) {
      if (error.code !== "ECONNREFUSED") throw error;
      if (await socketIdentity(file) !== previous) fail("SOCKET_IN_USE", "绘图服务已变化");
      await fs.unlink(file);
    }
  }
  const clients = new Set();
  const server = net.createServer({ allowHalfOpen: true }, async (socket) => {
    clients.add(socket);
    socket.once("close", () => clients.delete(socket));
    try {
      const result = await command(await readJSON(socket));
      socket.end(JSON.stringify(result));
    } catch (error) {
      if (!socket.destroyed) socket.end(JSON.stringify(errorResult(error)));
    }
  });
  server.maxConnections = 16;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(file, resolve);
  });
  try { await fs.chmod(file, 0o600); } catch (error) { server.close(); throw error; }
  return {
    close: () => new Promise((resolve) => {
      for (const client of clients) client.destroy();
      server.close(resolve);
    })
  };
}

module.exports = { socketPath, startSocket, request };
