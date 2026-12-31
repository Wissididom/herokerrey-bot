import { REST, Routes } from "discord.js";
import { commands } from "./commands.js";

const token: string | null = process.env.DISCORD_TOKEN ?? null;

if (!token) {
  throw new Error(
    "DISCORD_TOKEN not found! You must setup the DISCORD_TOKEN before running this bot.",
  );
}

const rest = new REST().setToken(token);

void (async () => {
  try {
    console.log(
      `Started refreshing ${commands.length} application (/) commands.`,
    );
    const userData = await rest.get(Routes.user());
    const userId = (userData as any).id;
    const data = await rest.put(Routes.applicationCommands(userId), {
      body: commands,
    });
    console.log(
      `Successfully reloaded ${(data as any[]).length} application (/) commands.`,
    );
  } catch (err) {
    console.error(err);
  }
})();
