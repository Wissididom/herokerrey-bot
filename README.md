# herokerrey-bot

Discord bot for the community of [twitch.tv/herokerrey](https://twitch.tv/herokerrey), written in TypeScript with [discord.js](https://discord.js.org/).

## Features

- **Slash commands** for Discord timestamps, timezones and unit conversion (see [Commands](#commands))
- **Question of the Day**: posts a random question from a text file every day, without repeats until the list is used up
- **Yuh channel**: only "yuh" or the configured emote is allowed in this channel. Anything else, including edited messages, gets deleted
- **Auto responder**: has a 20% chance of replying to messages that contain certain keywords
- **Honeypot channel**: soft-bans (bans, then immediately unbans) anyone who posts in it, deleting their messages from the last hour. Administrators are exempt
- **Birthday mentions**: posts the usernames of the users mentioned in the birthday bot's messages

## Commands

| Command               | Description                                                   |
| --------------------- | ------------------------------------------------------------- |
| `/timestamp`          | Generate Discord timestamps for a given time and timezone     |
| `/currenttimestamp`   | Generate Discord timestamps for the current time              |
| `/converttime`        | Convert a date and time between timezones                     |
| `/convertcurrenttime` | Show the current time in another timezone                     |
| `/temperature`        | Convert between °C, °F, K, °R and °Ré                         |
| `/lengths`            | Convert between mm, cm, dm, m, km, inches, feet, miles, yards |
| `/weights`            | Convert between grams, kilograms, ounces and pounds           |
| `/volumes`            | Convert between milliliters, liters and gallons               |

Responses are only visible to you unless you set the `public` option to `True`.

## Setup

You need [Node.js](https://nodejs.org/) (CI uses version 26) and a [Discord application](https://discord.com/developers/applications) with a bot user.

1. In the Developer Portal, enable the **Server Members** and **Message Content** privileged intents.
2. Invite the bot to your server. Depending on the features you use, it needs these permissions: View Channels, Send Messages, Send Messages in Threads, Embed Links, Attach Files, Manage Messages, Manage Webhooks and Ban Members.
3. Install the dependencies and create your configuration:

   ```sh
   git clone https://github.com/Wissididom/herokerrey-bot.git
   cd herokerrey-bot
   npm ci
   cp example.env .env
   ```

4. Edit `.env` (see [Configuration](#configuration)). The values in `example.env` are placeholders, so remove the lines you don't need.
5. Start the bot:

   ```sh
   npm run start:dotenv
   ```

   Use `npm start` instead if the environment variables are already set.

The bot registers its slash commands itself: at every start it compares them with the ones Discord has and updates them if they differ. If that fails, it logs the error and keeps running with the existing commands. To register them by hand, run `npm run setupCommands:dotenv`.

The commands are global for the bot application, so use a separate application for testing. Otherwise a test instance replaces the commands of the real bot.

## Configuration

Only `DISCORD_TOKEN` is required.

| Variable                               | Description                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `DISCORD_TOKEN`                        | Discord bot token                                                                                 |
| `YUH_CHANNEL`                          | ID of the yuh channel                                                                             |
| `YUH_EMOTE_CODE`                       | Emote for the yuh channel, e.g. `<:yuh:1221579351384915968>`. Set this if you use `YUH_CHANNEL`   |
| `YUH_LOG_THREAD`                       | ID of the thread where violations are logged                                                      |
| `AUTO_RESPONDER_EXCLUSION_CHANNEL_IDS` | Comma-separated IDs (no spaces) of channels the auto responder ignores                            |
| `QOTD_CHANNEL`                         | ID of the Question of the Day channel. Disabled if unset                                          |
| `QOTD_LINK`                            | URL of a plain text file with one question per line. The Question of the Day is disabled if unset |
| `QOTD_TIMEZONE`                        | Timezone of the posting time, e.g. `Europe/Berlin`                                                |
| `QOTD_HOUR`                            | Hour to post at (default: `0`)                                                                    |
| `QOTD_MINUTE`                          | Minute to post at (default: `0`)                                                                  |
| `QOTD_SECOND`                          | Second to post at (default: `0`)                                                                  |
| `HONEYPOT_CHANNEL`                     | ID of the honeypot channel. Disabled if unset                                                     |
| `HONEYPOT_LOG_CHANNEL`                 | ID of the channel where honeypot triggers are logged                                              |

Used questions are tracked in `ignored_qotd.json` in the working directory. The bot creates this file if it does not exist and starts over with an empty list if it is damaged. If it cannot be created, no question is posted.

The auto responder is always on, and its keywords and replies are defined in [`src/autoresponder.ts`](src/autoresponder.ts). The birthday bot's user ID is set in [`src/main.ts`](src/main.ts).

## Development

| Script                         | Description                                    |
| ------------------------------ | ---------------------------------------------- |
| `npm start`                    | Compile and start the bot                      |
| `npm run start:dotenv`         | Same, but load variables from `.env`           |
| `npm run setupCommands`        | Compile and register the slash commands        |
| `npm run setupCommands:dotenv` | Same, but load variables from `.env`           |
| `npm run build:js`             | Compile to `build/`                            |
| `npm run format`               | Format the code with Prettier                  |
| `npm run check-format`         | Check the formatting without changing anything |

Run the tests with `npm test` and the linter with `npm run lint`. The tests use mocked Discord objects, so they need neither a bot token nor a connection to Discord.

CI checks the build, tests, formatting and linting on every pull request.

## License

[MIT](LICENSE)
