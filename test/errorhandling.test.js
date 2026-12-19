import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { before, beforeEach, mock, test } from "node:test";

import { Client } from "discord.js";

const author = { id: "9", username: "user", bot: false, system: false };
const fail = async () => {
  throw new Error("Missing Permissions");
};
let client;
let errors;
let handleYuh;
let logged;

before(async () => {
  console.log = () => {};
  console.error = (...args) => {
    errors.push(args.map(String).join(" "));
    logged.emit("error-logged");
  };
  delete process.env.DISCORD_TOKEN; // Never connect to Discord
  delete process.env.HONEYPOT_CHANNEL;
  delete process.env.YUH_LOG_THREAD;
  process.env.YUH_CHANNEL = "1";
  process.env.YUH_EMOTE_CODE = "<:yuh:2>";
  // main.ts does not export its client, so get it when it adds its listeners
  const on = mock.method(Client.prototype, "on", function (...args) {
    client = this;
    return EventEmitter.prototype.on.apply(this, args);
  });
  await import("../build/main.js");
  on.mock.restore();
  ({ handleYuh } = await import("../build/yuh.js"));
});

beforeEach(() => {
  errors = [];
  logged = new EventEmitter();
});

test("logs errors in event handlers instead of crashing", async () => {
  const errorLogged = once(logged, "error-logged");
  client.emit("messageCreate", {
    author,
    channelId: "1",
    components: [],
    content: "no",
    channel: { fetchWebhooks: fail },
  });
  await errorLogged;
  assert.match(errors[0], /Missing Permissions/);
});

test("logs errors when deleting the yuh reply", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const webhook = { name: "yuh-bot", send: async () => ({ delete: fail }) };
  await handleYuh(
    {
      author,
      channelId: "1",
      content: "no",
      delete: async () => {},
      channel: { fetchWebhooks: async () => [webhook] },
    },
    false,
  );
  assert.deepEqual(errors, []);
  const errorLogged = once(logged, "error-logged");
  t.mock.timers.tick(10000);
  await errorLogged;
  assert.match(errors[0], /Missing Permissions/);
});
