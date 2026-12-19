import assert from "node:assert/strict";
import { before, test } from "node:test";

import { handleTimezoneGenerator } from "../build/timezonegenerator.js";

const VALID = { day: 19, month: 12, year: 2026, hour: 12, minute: 0 };
const INVALID = { ...VALID, day: 31, month: 2 };
const ERROR = /is invalid/;

before(() => {
  console.log = () => {};
});

async function run(commandName, options) {
  let response;
  await handleTimezoneGenerator({
    commandName,
    isCommand: () => true,
    deferReply: async () => {},
    editReply: async ({ content }) => {
      response = content;
    },
    options: {
      getBoolean: () => null,
      getInteger: (name) => options[name] ?? null,
      getString: (name) => options[name] ?? null,
    },
  });
  return response;
}

test("/timestamp uses the given timezone", async () => {
  const unix = Date.UTC(2026, 11, 19, 11) / 1000;
  const response = await run("timestamp", {
    ...VALID,
    timezone: "Europe/Berlin",
  });
  assert.ok(response.includes(`<t:${unix}:F>`), response);
});

test("/timestamp rejects invalid dates and timezones", async () => {
  assert.match(
    await run("timestamp", { ...INVALID, timezone: "Europe/Berlin" }),
    ERROR,
  );
  assert.match(await run("timestamp", { ...VALID, timezone: "Nope" }), ERROR);
});

test("/converttime converts between timezones", async () => {
  assert.match(
    await run("converttime", {
      ...VALID,
      second: 0,
      src: "Europe/Berlin",
      dst: "America/New_York",
    }),
    /12:00:00.*6:00:00/,
  );
});

test("/converttime rejects invalid dates and timezones", async () => {
  const zones = { src: "Europe/Berlin", dst: "UTC" };
  assert.match(await run("converttime", { ...INVALID, ...zones }), ERROR);
  assert.match(
    await run("converttime", { ...VALID, ...zones, src: "Nope" }),
    ERROR,
  );
  assert.match(
    await run("converttime", { ...VALID, ...zones, dst: "Nope" }),
    ERROR,
  );
});

test("/convertcurrenttime checks the timezone", async () => {
  assert.match(
    await run("convertcurrenttime", { timezone: "Asia/Tokyo" }),
    /The current time in/,
  );
  assert.match(await run("convertcurrenttime", { timezone: "Nope" }), ERROR);
});
