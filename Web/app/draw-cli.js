const fs = require("node:fs");
const { MAX_SCENE, fail, errorResult } = require("./project-files");
const { socketPath, request } = require("./draw-socket");

async function readScene(file) {
  const stream = file === "-" || file === "stdin" ? process.stdin : fs.createReadStream(file);
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > MAX_SCENE) fail("INVALID_SCENE", "场景超过 20 MiB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function main([command, ...args]) {
  const required = { list: ["project"], get: ["project", "board"], create: ["project", "name", "scene"], update: ["project", "board", "revision", "scene"] };
  if (!Object.hasOwn(required, command)) fail("INVALID_COMMAND", "用法：list|get|create|update --project <绝对路径>");
  const fields = required[command];
  const data = { command };
  for (let i = 0; i < args.length; i += 2) {
    const field = args[i].slice(2);
    if (!args[i].startsWith("--") || !fields.includes(field) || Object.hasOwn(data, field) || !args[i + 1]) fail("INVALID_ARGUMENT", `无效参数：${args[i]}`);
    data[field] = args[i + 1];
  }
  for (const field of fields) if (!data[field]) fail("INVALID_ARGUMENT", `缺少 --${field}`);
  if (data.scene) data.scene = await readScene(data.scene);
  return request(socketPath(), data);
}

main(process.argv.slice(2)).catch(errorResult).then((result) => {
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (result.ok !== true) process.exitCode = 1;
});
