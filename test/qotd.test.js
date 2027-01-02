import assert from "node:assert/strict";
import { once } from "node:events";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";

import { MessageFlags } from "discord.js";
import { getTasks } from "node-cron";

import { handleQotd, scheduleQotd } from "../build/qotd.js";

const FILE = "ignored_qotd.json";
const originalDirectory = process.cwd();
let directory;
let server;
let url;
let status;
let body;

before(async () => {
  console.log = () => {};
  console.error = () => {};
  directory = await mkdtemp(join(tmpdir(), "qotd-"));
  process.chdir(directory);
  server = createServer((_, response) => {
    response.statusCode = status;
    response.end(body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}/`;
});

after(async () => {
  server.closeAllConnections();
  server.close();
  process.chdir(originalDirectory);
  await rm(directory, { recursive: true });
});

beforeEach(async () => {
  status = 200;
  await rm(FILE, { force: true });
});

async function postQotd() {
  const posted = [];
  const channel = {
    send: async (message) =>
      posted.push(message.components[0].toJSON().components[1].content),
  };
  await handleQotd(channel, url);
  return posted;
}

async function usedQuestions() {
  return JSON.parse(await readFile(FILE, "utf8"));
}

test("creates the file if it is missing", async () => {
  body = "A";
  assert.deepEqual(await postQotd(), ["A"]);
  assert.deepEqual(await usedQuestions(), ["A"]);
});

test("sends a Components V2 message that pings nobody", async () => {
  body = "What would you ask @everyone?";
  const messages = [];
  await handleQotd({ send: async (message) => messages.push(message) }, url);
  assert.equal(messages.length, 1);
  const [{ components, flags, allowedMentions }] = messages;
  assert.equal(flags, MessageFlags.IsComponentsV2);
  assert.deepEqual(allowedMentions, { parse: [] });
  const container = components[0].toJSON();
  assert.equal(container.accent_color, 0xe75eff);
  assert.deepEqual(
    container.components.map((component) => component.content),
    ["## ❓❔ Question of the Day ❔❓", body],
  );
});

test("posts every question once per round and skips blank lines", async () => {
  body = "A\r\nB\n\n  \nC\n";
  for (let round = 0; round < 10; round++) {
    const posted = [];
    for (let i = 0; i < 3; i++) posted.push(...(await postQotd()));
    assert.equal(posted.length, 3);
    assert.deepEqual(new Set(posted), new Set(["A", "B", "C"]));
  }
});

test("starts over even if used questions were removed", async () => {
  await writeFile(FILE, '["removed", "A"]');
  body = "A";
  assert.deepEqual(await postQotd(), ["A"]);
  assert.deepEqual(await usedQuestions(), ["A"]);
});

test("posts nothing if the list is unavailable or empty", async () => {
  await writeFile(FILE, '["A"]');
  status = 404;
  body = "Not Found";
  assert.deepEqual(await postQotd(), []);
  status = 200;
  body = "\n\n";
  assert.deepEqual(await postQotd(), []);
  assert.deepEqual(await usedQuestions(), ["A"]);
});

test("is disabled without QOTD_LINK", async () => {
  for (const link of [undefined, ""]) {
    if (link === undefined) delete process.env.QOTD_LINK;
    else process.env.QOTD_LINK = link;
    scheduleQotd({});
    assert.equal(getTasks().size, 0);
  }
  await assert.rejects(access(FILE));
});
