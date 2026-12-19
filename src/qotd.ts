import { readFile, writeFile } from "node:fs/promises";
import { EmbedBuilder, TextChannel } from "discord.js";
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

async function handleQotd(channel: TextChannel, qotdLink: string) {
  if (await ensureIgnoredQotdFile()) {
    let ignoredQotd: string[] = JSON.parse(
      await readFile("./ignored_qotd.json", "utf8"),
    );
    try {
      const response: string = await fetch(qotdLink, {
        headers: {
          "User-Agent": "Wissididom/herokerrey-bot",
        },
      }).then((res) => res.text());
      const lines: string[] = fisherYatesShuffle(response.split(/\r?\n/g));
      let chosenLine: string | null = null;
      for (const line of lines) {
        if (!ignoredQotd.includes(line)) {
          chosenLine = line;
          ignoredQotd.push(line);
          break;
        }
      }
      if (lines.length == ignoredQotd.length + 1) ignoredQotd = [];
      console.log(chosenLine);
      await channel.send({
        embeds: [
          new EmbedBuilder()
            .setTitle("❓❔ Question of the Day ❔❓")
            .setDescription(chosenLine)
            .setColor(0xe75eff),
        ],
      });
      await writeFile("./ignored_qotd.json", JSON.stringify(ignoredQotd));
    } catch (err) {
      console.error(err);
    }
  }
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

function fisherYatesShuffle(array: string[]) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
