import { readFile, writeFile } from "node:fs/promises";
import {
  ContainerBuilder,
  MessageFlags,
  TextChannel,
  TextDisplayBuilder,
} from "discord.js";
import { schedule } from "node-cron";

export function scheduleQotd(channel: TextChannel) {
  const qotdLink = process.env.QOTD_LINK;
  if (!qotdLink) {
    console.log("QOTD_LINK is not set, QOTD is disabled");
    return;
  }
  const cron: string = `${process.env.QOTD_SECOND ?? "0"} ${
    process.env.QOTD_MINUTE ?? "0"
  } ${process.env.QOTD_HOUR ?? "0"} * * *`;
  console.log(
    `Scheduled QOTD using cron "${cron}" (Timezone: ${
      process.env.QOTD_TIMEZONE
    })`,
  );
  schedule(
    cron,
    async () => {
      await handleQotd(channel, qotdLink);
    },
    {
      timezone: process.env.QOTD_TIMEZONE,
    },
  );
}

export async function handleQotd(channel: TextChannel, qotdLink: string) {
  if (await ensureIgnoredQotdFile()) {
    let ignoredQotd: string[] = parseIgnoredQotd(
      await readFile("./ignored_qotd.json", "utf8"),
    );
    try {
      const response = await fetch(qotdLink, {
        headers: {
          "User-Agent": "Wissididom/herokerrey-bot",
        },
      });
      if (!response.ok) {
        throw new Error(`Could not fetch QOTD list: HTTP ${response.status}`);
      }
      const questions: string[] = (await response.text())
        .split(/\r?\n/g)
        .filter((line) => line.trim() !== "");
      if (questions.length < 1) throw new Error("QOTD list is empty");
      let unused = questions.filter((line) => !ignoredQotd.includes(line));
      if (unused.length < 1) {
        // Every question has been used, start over
        ignoredQotd = [];
        unused = questions;
      }
      const chosenLine = unused[Math.floor(Math.random() * unused.length)];
      ignoredQotd.push(chosenLine);
      console.log(chosenLine);
      await channel.send({
        components: [
          new ContainerBuilder()
            .setAccentColor(0xe75eff)
            .addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                "## ❓❔ Question of the Day ❔❓",
              ),
              new TextDisplayBuilder().setContent(chosenLine),
            ),
        ],
        flags: MessageFlags.IsComponentsV2,
        // Unlike in an embed, mentions in components would ping
        allowedMentions: { parse: [] },
      });
      await writeFile("./ignored_qotd.json", JSON.stringify(ignoredQotd));
    } catch (err) {
      console.error(err);
    }
  }
}

// Starts over with an empty list if the file is damaged, e.g. after a crash
// while saving. Otherwise, no QOTD would be posted until it is fixed manually.
function parseIgnoredQotd(json: string): string[] {
  try {
    const ignoredQotd = JSON.parse(json);
    if (Array.isArray(ignoredQotd)) return ignoredQotd;
    console.error("ignored_qotd.json is not a list, starting over");
  } catch (err) {
    console.error("ignored_qotd.json is damaged, starting over", err);
  }
  return [];
}

// Creates the file with an empty list if it does not exist yet.
// Returns false if that fails, as used questions could not be tracked then.
async function ensureIgnoredQotdFile(): Promise<boolean> {
  try {
    await writeFile("./ignored_qotd.json", "[]", { flag: "wx" });
    return true;
  } catch (err: any) {
    if (err.code === "EEXIST") return true;
    console.error("Could not create ignored_qotd.json, skipping QOTD", err);
    return false;
  }
}
