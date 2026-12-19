import {
  AttachmentBuilder,
  Message,
  MessageReferenceType,
  MessageSnapshot,
  PermissionsBitField,
} from "discord.js";

const MAX_MESSAGE_LENGTH = 2000; // Discord limit for bot messages

// Label for the log if a message has no text
function describeMessageWithoutText(
  message: Message | MessageSnapshot,
): string {
  if (message.reference?.type === MessageReferenceType.Forward) {
    return "<Forwarded Message>";
  }
  if (message.stickers.size > 0) {
    const names = message.stickers.map((sticker) => sticker.name).join(", ");
    return `<Sticker: ${names}>`;
  }
  if (message.poll) {
    return `<Poll: ${message.poll.question.text ?? "Unknown question"}>`;
  }
  return "<No Content>";
}

export async function handleHoneypot(
  message: Message,
  honeypotChannelId: string,
  honeypotLogChannelId: string | null,
) {
  if (message.channelId == honeypotChannelId) {
    console.log("Honeypot post");
    if (
      message.member?.permissions.has(
        PermissionsBitField.Flags.Administrator,
        false,
      )
    ) {
      // Administrator
      return;
    }
    if (!message.member) return;
    await message.member
      .send({
        content: `You sent a message in the ${
          message.channel.isDMBased() ? "DM" : message.channel.name
        } channel. If you've been hacked, change your passwords and reset your operating system, for the case that you've gotten Malware on it. You were soft-banned/kicked.`,
      })
      .catch(console.error);
    const memberId = message.member.id;
    await message.member
      .ban({
        deleteMessageSeconds: 60 * 60 /*last hour*/,
        reason: "Honeypot triggered",
      })
      .then(console.log)
      .catch(console.error);
    if (!memberId) return;
    await message.guild?.members
      .unban(memberId, "Honeypot triggered")
      .then(console.log)
      .catch(console.error);
    if (honeypotLogChannelId !== null) {
      try {
        const channel =
          await message.guild?.channels.fetch(honeypotLogChannelId);
        if (channel?.isSendable()) {
          const header = `<@${message.author.id}> (${message.author.username}) triggered honeypot:\n`;
          // Forwards have no content themselves, only a copy of the original
          const forward =
            message.reference?.type === MessageReferenceType.Forward
              ? message.messageSnapshots.first()
              : undefined;
          const source = forward ?? message;
          const label = forward ? "Forwarded Message" : "Message";
          const text = source.content ?? "";
          const prefix = `${header}${label}:\n\`\`\`\n`;
          const suffix = "\n```";
          const maxLength = MAX_MESSAGE_LENGTH - prefix.length - suffix.length;
          const isTooLong = text.length > maxLength;
          const content = isTooLong ? `${text.slice(0, maxLength - 1)}…` : text;
          await channel.send({
            content: text
              ? `${prefix}${content}${suffix}`
              : `${header}${label}: ${describeMessageWithoutText(source)}`,
            // Show mentions without pinging anyone, as the text comes from the user
            allowedMentions: { parse: [] },
            files: isTooLong
              ? [
                  new AttachmentBuilder(Buffer.from(text), {
                    name: forward ? "full-forward.txt" : "full-message.txt",
                  }),
                ]
              : [],
          });
          // Sent separately, so the text is still logged if this fails and the
          // text file does not count towards the limit of 10 files per message
          if (source.attachments.size > 0) {
            await channel.send({
              content: `Attachments from ${message.author.username}:`,
              files: [...source.attachments.values()],
            });
          }
        }
      } catch (err) {
        // Should only happen if there are connectivity problems with Discord, permission problems or the channel can't be found
        console.error("Could not log honeypot trigger", err);
      }
    }
  }
}
