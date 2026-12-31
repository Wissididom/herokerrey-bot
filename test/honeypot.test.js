import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";

import { Collection, MessageReferenceType } from "discord.js";

import { handleHoneypot } from "../build/honeypot.js";

const HEADER = "<@9> (user) triggered honeypot:\n";
const LONG_TEXT = "äö🌞x".repeat(800);
let errors;

before(() => {
  console.log = () => {};
  console.error = (...args) => errors.push(args.map(String).join(" "));
});

beforeEach(() => {
  errors = [];
});

function attachments(count) {
  return new Collection(
    Array.from({ length: count }, (_, id) => [String(id), { id }]),
  );
}

function stickers(...names) {
  return new Collection(names.map((name, id) => [String(id), { name }]));
}

function forward(snapshot) {
  return {
    reference: { type: MessageReferenceType.Forward },
    messageSnapshots: new Collection(
      snapshot
        ? [
            [
              "1",
              {
                content: "",
                attachments: attachments(0),
                stickers: stickers(),
                ...snapshot,
              },
            ],
          ]
        : [],
    ),
  };
}

async function trigger(
  overrides,
  { administrator = false, channelId = "5", failAttachments = false } = {},
) {
  const actions = [];
  const sent = [];
  const logChannel = {
    isSendable: () => true,
    send: async (message) => {
      if (failAttachments && message.content.startsWith("Attachments")) {
        throw new Error("upload failed");
      }
      sent.push(message);
    },
  };
  const message = {
    author: { id: "9", username: "user" },
    channelId,
    channel: { isDMBased: () => false, name: "honeypot" },
    content: "",
    attachments: attachments(0),
    stickers: stickers(),
    poll: null,
    reference: null,
    guild: {
      members: { unban: async () => actions.push("unban") },
      channels: { fetch: async () => logChannel },
    },
    member: {
      id: "9",
      permissions: { has: () => administrator },
      send: async () => {},
      ban: async () => actions.push("ban"),
    },
    ...overrides,
  };
  const triggered = await handleHoneypot(message, {
    channelId: "5",
    logChannelId: "6",
  });
  for (const { content, files } of sent) {
    assert.ok(content.length <= 2000);
    assert.ok((files ?? []).length <= 10);
  }
  return { actions, sent, triggered };
}

test("soft-bans and logs the message", async () => {
  const { actions, sent, triggered } = await trigger({ content: "scam" });
  assert.equal(triggered, true);
  assert.deepEqual(actions, ["ban", "unban"]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].content, `${HEADER}Message:\n\`\`\`\nscam\n\`\`\``);
  assert.deepEqual(sent[0].files, []);
  assert.deepEqual(sent[0].allowedMentions, { parse: [] });
});

test("ignores administrators and other channels", async () => {
  for (const options of [{ administrator: true }, { channelId: "1" }]) {
    const { actions, sent, triggered } = await trigger(
      { content: "hi" },
      options,
    );
    assert.equal(triggered, false);
    assert.deepEqual(actions, []);
    assert.deepEqual(sent, []);
  }
});

test("only shortens messages that exceed the limit", async () => {
  const { sent: short } = await trigger({ content: "x" });
  const maxLength = 2000 - (short[0].content.length - 1);
  const { sent: fits } = await trigger({ content: "x".repeat(maxLength) });
  assert.equal(fits[0].content.length, 2000);
  assert.deepEqual(fits[0].files, []);
  const { sent: tooLong } = await trigger({
    content: "x".repeat(maxLength + 1),
  });
  assert.equal(tooLong[0].content.length, 2000);
  assert.equal(tooLong[0].files.length, 1);
});

for (const [type, file, message] of [
  ["messages", "full-message.txt", { attachments: attachments(10) }],
  ["forwards", "full-forward.txt", null],
]) {
  test(`attaches the full text of long ${type}`, async () => {
    const { sent } = await trigger(
      message
        ? { ...message, content: LONG_TEXT }
        : forward({ content: LONG_TEXT, attachments: attachments(10) }),
    );
    assert.equal(sent.length, 2);
    assert.equal(sent[0].files[0].name, file);
    assert.equal(sent[0].files[0].attachment.toString("utf8"), LONG_TEXT);
    assert.equal(sent[1].files.length, 10);
  });
}

test("still logs the text if the attachments fail", async () => {
  const { sent } = await trigger(
    { content: "scam", attachments: attachments(1) },
    { failAttachments: true },
  );
  assert.equal(sent.length, 1);
  assert.ok(errors.some((error) => error.includes("upload failed")));
});

for (const [expected, message] of [
  ["Message: <No Content>", {}],
  ["Message: <Sticker: A, B>", { stickers: stickers("A", "B") }],
  ["Message: <Poll: Nitro?>", { poll: { question: { text: "Nitro?" } } }],
  ["Message: <Forwarded Message>", forward()],
  ["Forwarded Message: <No Content>", forward({})],
  [
    "Forwarded Message: <Sticker: Wave>",
    forward({ stickers: stickers("Wave") }),
  ],
  ["Forwarded Message:\n```\nscam\n```", forward({ content: "scam" })],
]) {
  test(`logs ${JSON.stringify(expected)}`, async () => {
    const { sent } = await trigger(message);
    assert.equal(sent[0].content, HEADER + expected);
  });
}
