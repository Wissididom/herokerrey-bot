import { strict as assert } from "node:assert";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  InteractionContextType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";
import { changedCommands, syncCommands } from "../build/command-sync.js";

const { log, error } = console;

function commands() {
  return [
    new SlashCommandBuilder()
      .setName("ban")
      .setDescription("Bans someone ") // Discord trims it
      .setDescriptionLocalizations({ de: "Bannt jemanden" })
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption((option) =>
        option.setName("user").setDescription("Who").setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName("reason")
          .setDescription("Why")
          .addChoices({ name: "Spam", value: "s" }, { name: "Ad", value: "a" }),
      )
      .toJSON(),
    new SlashCommandBuilder().setName("ping").setDescription("Pong").toJSON(),
  ];
}

/** What Discord returns after `value` was registered. */
function stored(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(stored);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, field]) => {
        if (key === "options") return field.length > 0;
        return field !== undefined && !(key === "required" && field === false);
      })
      .map(([key, field]) => [key, stored(field)]),
  );
}

function registeredAs(list) {
  return list.map((command, i) => ({
    integration_types: [0],
    contexts: null,
    default_member_permissions: null,
    description_localizations: null,
    ...stored(command),
    id: String(i),
    application_id: "app",
    version: String(i),
    nsfw: false,
    dm_permission: true,
  }));
}

function fakeRest(registered, failing) {
  const gets = [];
  const puts = [];
  const rest = {
    get: (route, { query }) => {
      gets.push(`${route}?${query.toString()}`);
      if (failing === "get") return Promise.reject(new Error("offline"));
      return Promise.resolve(registered);
    },
    put: (_route, { body }) => {
      if (failing === "put") return Promise.reject(new Error("rate limit"));
      puts.push(body);
      return Promise.resolve([]);
    },
  };
  return { rest, gets, puts };
}

describe("changedCommands", () => {
  const changed = (change) => {
    const list = commands();
    change(list);
    return changedCommands(registeredAs(commands()), list);
  };

  it("finds nothing in what Discord stores for the same commands", () => {
    assert.deepEqual(
      changed(() => {}),
      [],
    );
    assert.deepEqual(
      changed((list) => list.reverse()),
      [],
    );
  });

  it("ignores defaults of the app, but not explicit settings", () => {
    const registered = registeredAs(commands()).map((command) => ({
      ...command,
      integration_types: [0, 1],
      contexts: [0, 1, 2],
    }));
    assert.deepEqual(changedCommands(registered, commands()), []);
    const list = commands();
    list[1].contexts = [InteractionContextType.Guild];
    assert.deepEqual(changedCommands(registered, list), ["ping"]);
  });

  it("finds new, removed and changed commands", () => {
    assert.deepEqual(
      changed((list) => list.push({ ...list[1], name: "new" })),
      ["new"],
    );
    assert.deepEqual(
      changed((list) => list.pop()),
      ["ping"],
    );
    for (const [from, to] of [
      ["Bans someone", "Kicks someone"],
      ["Bannt jemanden", "Kickt jemanden"],
      ['"default_member_permissions":"4"', '"default_member_permissions":null'],
      ['"required":false', '"required":true'],
      ['"value":"s"', '"value":"x"'],
    ]) {
      const json = JSON.stringify(commands());
      assert.ok(json.includes(from), from);
      const list = JSON.parse(json.replace(from, to));
      assert.deepEqual(
        changedCommands(registeredAs(commands()), list),
        ["ban"],
        from,
      );
    }
  });

  it("notices a different order of options", () => {
    assert.deepEqual(
      changed((list) => list[0].options.reverse()),
      ["ban"],
    );
  });
});

describe("syncCommands", () => {
  let errors;

  beforeEach(() => {
    errors = 0;
    console.log = () => {};
    console.error = () => errors++;
  });

  afterEach(() => {
    Object.assign(console, { log, error });
  });

  it("only reads if nothing changed", async () => {
    const { rest, gets, puts } = fakeRest(registeredAs(commands()));
    assert.equal(await syncCommands(rest, "app", commands()), "unchanged");
    assert.deepEqual(gets, [
      "/applications/app/commands?with_localizations=true",
    ]);
    assert.deepEqual(puts, []);
  });

  it("replaces the whole list if something changed", async () => {
    for (const registered of [[], registeredAs(commands().slice(1))]) {
      const { rest, puts } = fakeRest(registered);
      assert.equal(await syncCommands(rest, "app", commands()), "updated");
      assert.deepEqual(puts, [commands()]);
    }
  });

  it("logs errors instead of throwing", async () => {
    for (const failing of ["get", "put"]) {
      const { rest } = fakeRest([], failing);
      assert.equal(await syncCommands(rest, "app", commands()), "failed");
    }
    assert.equal(errors, 2);
  });
});
