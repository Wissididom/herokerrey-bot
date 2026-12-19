import {
  ApplicationIntegrationType,
  InteractionContextType,
  REST,
  Routes,
  SlashCommandBuilder,
} from "discord.js";

const token: string | null = process.env.DISCORD_TOKEN ?? null;

if (!token) {
  throw new Error(
    "DISCORD_TOKEN not found! You must setup the DISCORD_TOKEN before running this bot.",
  );
}

const rest = new REST().setToken(token);

void (async () => {
  const registerArray = [
    new SlashCommandBuilder()
      .setName("timestamp")
      .setDescription(
        "Generate Discord timestamps based on a given time and timezone",
      )
      .addIntegerOption((option) =>
        option.setName("day").setDescription("Day (1 - 31)").setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("month")
          .setDescription("Month (1 - 12)")
          .setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("year")
          .setDescription("Year (min. 1970)")
          .setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("hour")
          .setDescription("Hour (0 - 23)")
          .setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("minute")
          .setDescription("Minute (0 - 59)")
          .setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName("timezone")
          .setDescription("Timezone (Format: continent/city)")
          .setRequired(true)
          .setAutocomplete(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("second")
          .setDescription("Second (0 - 59)")
          .setRequired(false),
      )
      .addBooleanOption((option) =>
        option
          .setName("prefer_usability")
          .setDescription('"preview: code" (true); "code: preview" (false)')
          .setRequired(false),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("currenttimestamp")
      .setDescription("Generate Discord timestamps based on the current time")
      .addBooleanOption((option) =>
        option
          .setName("prefer_usability")
          .setDescription('"preview: code" (true); "code: preview" (false)')
          .setRequired(false),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("converttime")
      .setDescription("Convert a date and time between timezones")
      .addIntegerOption((option) =>
        option.setName("day").setDescription("Day (1 - 31)").setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("month")
          .setDescription("Month (1 - 12)")
          .setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("year")
          .setDescription("Year (min. 1970)")
          .setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("hour")
          .setDescription("Hour (0 - 23)")
          .setRequired(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("minute")
          .setDescription("Minute (0 - 59)")
          .setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName("src")
          .setDescription("Source Timezone (Format: continent/city)")
          .setRequired(true)
          .setAutocomplete(true),
      )
      .addStringOption((option) =>
        option
          .setName("dst")
          .setDescription("Destination Timezone (Format: continent/city)")
          .setRequired(true)
          .setAutocomplete(true),
      )
      .addIntegerOption((option) =>
        option
          .setName("second")
          .setDescription("Second (0 - 59)")
          .setRequired(false),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("convertcurrenttime")
      .setDescription("Convert the current date and time to another timezone")
      .addStringOption((option) =>
        option
          .setName("timezone")
          .setDescription("Timezone (Format: continent/city)")
          .setRequired(true)
          .setAutocomplete(true),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("temperature")
      .setDescription("Convert different temperature formats")
      .addStringOption((option) =>
        option
          .setName("source")
          .setDescription("Source temperature format")
          .setRequired(true)
          .addChoices(
            { name: "°C", value: "c" },
            { name: "°F", value: "f" },
            { name: "K", value: "k" },
            { name: "°R", value: "r" },
            { name: "°Ré", value: "é" },
          ),
      )
      .addStringOption((option) =>
        option
          .setName("target")
          .setDescription("Target temperature format")
          .setRequired(true)
          .addChoices(
            { name: "°C", value: "c" },
            { name: "°F", value: "f" },
            { name: "K", value: "k" },
            { name: "°R", value: "r" },
            { name: "°Ré", value: "é" },
          ),
      )
      .addNumberOption((option) =>
        option
          .setName("value")
          .setDescription("The temperature value")
          .setRequired(true),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("lengths")
      .setDescription("Convert different length formats")
      .addStringOption((option) =>
        option
          .setName("source")
          .setDescription("Source length format")
          .setRequired(true)
          .addChoices(
            { name: "millimeter", value: "mm" },
            { name: "centimeter", value: "cm" },
            { name: "decimeter", value: "dm" },
            { name: "meter", value: "m" },
            { name: "kilometer", value: "km" },
            { name: "inch", value: "in" },
            { name: "feet", value: "ft" },
            { name: "mile", value: "mi" },
            { name: "yard", value: "yd" },
          ),
      )
      .addStringOption((option) =>
        option
          .setName("target")
          .setDescription("Target length format")
          .setRequired(true)
          .addChoices(
            { name: "millimeter", value: "mm" },
            { name: "centimeter", value: "cm" },
            { name: "decimeter", value: "dm" },
            { name: "meter", value: "m" },
            { name: "kilometer", value: "km" },
            { name: "inch", value: "in" },
            { name: "feet", value: "ft" },
            { name: "mile", value: "mi" },
            { name: "yard", value: "yd" },
          ),
      )
      .addNumberOption((option) =>
        option
          .setName("value")
          .setDescription("The length value")
          .setRequired(true),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("weights")
      .setDescription("Convert different weight formats")
      .addStringOption((option) =>
        option
          .setName("source")
          .setDescription("Source weight format")
          .setRequired(true)
          .addChoices(
            { name: "gram", value: "g" },
            { name: "kilogram", value: "kg" },
            { name: "ounce", value: "oz" },
            { name: "pound", value: "lb" },
          ),
      )
      .addStringOption((option) =>
        option
          .setName("target")
          .setDescription("Target weight format")
          .setRequired(true)
          .addChoices(
            { name: "gram", value: "g" },
            { name: "kilogram", value: "kg" },
            { name: "ounce", value: "oz" },
            { name: "pound", value: "lb" },
          ),
      )
      .addNumberOption((option) =>
        option
          .setName("value")
          .setDescription("The weight value")
          .setRequired(true),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
    new SlashCommandBuilder()
      .setName("volumes")
      .setDescription("Convert different volume formats")
      .addStringOption((option) =>
        option
          .setName("source")
          .setDescription("Source volume format")
          .setRequired(true)
          .addChoices(
            { name: "milliliter", value: "ml" },
            { name: "liter", value: "l" },
            { name: "gallon", value: "gal" },
          ),
      )
      .addStringOption((option) =>
        option
          .setName("target")
          .setDescription("Target volume format")
          .setRequired(true)
          .addChoices(
            { name: "milliliter", value: "ml" },
            { name: "liter", value: "l" },
            { name: "gallon", value: "gal" },
          ),
      )
      .addNumberOption((option) =>
        option
          .setName("value")
          .setDescription("The volume value")
          .setRequired(true),
      )
      .addBooleanOption((option) =>
        option
          .setName("public")
          .setDescription(
            "Should the response be visible to everyone? (Default: False)",
          )
          .setRequired(false),
      ),
  ];
  try {
    console.log(
      `Started refreshing ${registerArray.length} application (/) commands.`,
    );
    // TODO: Put inside if, if or when there ever will be commands that can only be run on a server
    for (let i = 0; i < registerArray.length; i++) {
      registerArray[i].setIntegrationTypes(
        ApplicationIntegrationType.GuildInstall,
        ApplicationIntegrationType.UserInstall,
      );
      registerArray[i].setContexts(
        InteractionContextType.Guild,
        InteractionContextType.BotDM,
        InteractionContextType.PrivateChannel,
      );
    }
    const userData = await rest.get(Routes.user());
    const userId = (userData as any).id;
    const data = await rest.put(Routes.applicationCommands(userId), {
      body: registerArray,
    });
    console.log(
      `Successfully reloaded ${(data as any[]).length} application (/) commands.`,
    );
  } catch (err) {
    console.error(err);
  }
})();
