import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";

import { handleQotd } from "../build/qotd.js";

const originalDirectory = process.cwd();
let directory;

before(async () => {
  console.log = () => {};
  console.error = () => {};
  directory = await mkdtemp(join(tmpdir(), "qotd-"));
  process.chdir(directory);
});

after(async () => {
  process.chdir(originalDirectory);
  await rm(directory, { recursive: true });
});

async function postQotd(fileContent) {
  await writeFile("ignored_qotd.json", fileContent);
  const posted = [];
  const channel = {
    send: async (message) =>
      posted.push(message.components[0].toJSON().components[1].content),
  };
  await handleQotd(channel, "data:text/plain,A%0AB");
  return posted;
}

for (const content of ["", '["A"', "null", "{}"]) {
  test(`starts over if the file contains ${JSON.stringify(content)}`, async () => {
    const posted = await postQotd(content);
    assert.equal(posted.length, 1);
    assert.deepEqual(
      JSON.parse(await readFile("ignored_qotd.json", "utf8")),
      posted,
    );
  });
}

test("keeps the used questions of a valid file", async () => {
  assert.deepEqual(await postQotd('["A"]'), ["B"]);
});
