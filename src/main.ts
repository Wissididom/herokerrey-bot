import {
  ActivityType,
  Channel,
  Client,
  ContainerComponent,
  Events,
  GatewayIntentBits,
  Message,
  Partials,
  TextChannel,
  TextDisplayComponent,
} from "discord.js";

import { handleYuh } from "./yuh.js";
import { handleAutoResponder } from "./autoresponder.js";
import { handleTimezoneGenerator } from "./timezonegenerator.js";
import { handleTemperatureConverter } from "./temperatureconverter.js";
import { handleLengthConverter } from "./lengthconverter.js";
import { handleWeightConverter } from "./weightconverter.js";
import { handleVolumeConverter } from "./volumeconverter.js";
import { handleHoneypot } from "./honeypot.js";
import { scheduleQotd } from "./qotd.js";

const client = new Client({
  intents: [
    GatewayIntentBits.AutoModerationConfiguration,
    GatewayIntentBits.AutoModerationExecution,
    GatewayIntentBits.DirectMessageReactions,
    GatewayIntentBits.DirectMessageTyping, // Probably not needed and removed later
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildIntegrations,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildMessageTyping, // Probably not needed and removed later
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildScheduledEvents,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.Guilds,
    GatewayIntentBits.MessageContent,
  ],
  partials: [
    Partials.User,
    Partials.Channel,
    Partials.GuildMember,
    Partials.Message,
    Partials.Reaction,
  ],
});

// Also receives errors thrown in the async event handlers below. Without this
// listener, a single failed Discord request would crash the bot.
client.on(Events.Error, (err) => {
  console.error("Discord client error:", err);
});

client.on(Events.ClientReady, async () => {
  console.log(`Logged in as ${client.user?.tag}!`);
  client.user?.setActivity({
    name: "twitch.tv/herokerrey",
    type: ActivityType.Watching,
  });
  if (process.env.QOTD_CHANNEL) {
    const channel: Channel | null = await client.channels.fetch(
      process.env.QOTD_CHANNEL!,
    );
    if (channel) {
      scheduleQotd(channel as TextChannel);
    }
  }
});

client.on(Events.MessageCreate, async (msg: Message) => {
  if (msg.author.id == "656621136808902656" && msg.components.length > 0) {
    const componentContent = (
      (msg.components[0] as ContainerComponent)
        ?.components[0] as TextDisplayComponent
    )?.content;
    if (!componentContent) return;
    const userRegex = /<@!?(\d+)>/g;
    const userIds = [...componentContent.matchAll(userRegex)].map((m) => m[1]);
    const users = await Promise.all(
      userIds.map(async (id) => {
        try {
          return await client.users.fetch(id);
        } catch {
          return null;
        }
      }),
    );
    const usernames = users
      .filter((u): u is NonNullable<typeof u> => u !== null)
      .map((u) => `\`\`${u.username}\`\``);
    if (usernames.length < 1) return;
    try {
      if (msg.channel.isSendable()) {
        await msg.channel.send({ content: usernames.join(", ") });
      } else {
        console.error(
          "Could not send message for resolving birthday bot mentions (channel is not sendable)",
        );
      }
    } catch (err) {
      console.error(
        "Could not send message for resolving birthday bot mentions (exception occured)",
        err,
      );
    }
    return;
  }
  if (msg.author.system) return; // skip system messages
  if (msg.author.bot) return; // skip messages by bots
  const honeypotTriggered = await handleHoneypot(msg, {
    channelId: process.env.HONEYPOT_CHANNEL,
    logChannelId: process.env.HONEYPOT_LOG_CHANNEL,
    dmMessage: (channelName) =>
      `You sent a message in the ${channelName} channel. If you've been hacked, change your passwords and reset your operating system, for the case that you've gotten Malware on it. You were soft-banned/kicked.`,
  });
  if (honeypotTriggered) return; // Don't respond to the message
  await handleYuh(msg, false);
  await handleAutoResponder(msg);
});

client.on(Events.MessageUpdate, async (msg) => {
  if (msg.author?.bot) return; // skip messages by bots
  await handleYuh(msg, true);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!(interaction.isChatInputCommand() || interaction.isAutocomplete())) {
    return;
  }
  switch (interaction.commandName) {
    case "temperature":
      await handleTemperatureConverter(interaction);
      break;
    case "lengths":
      await handleLengthConverter(interaction);
      break;
    case "weights":
      await handleWeightConverter(interaction);
      break;
    case "volumes":
      await handleVolumeConverter(interaction);
      break;
    default:
      await handleTimezoneGenerator(interaction);
      break;
  }
});

if (!process.env.DISCORD_TOKEN) {
  console.log(
    "DISCORD_TOKEN not found! You must specify your Discord bot token as DISCORD_TOKEN environment variable or put it in a `.env` file and use the `--env` command line switch",
  );
} else {
  void client.login(process.env.DISCORD_TOKEN);
}
