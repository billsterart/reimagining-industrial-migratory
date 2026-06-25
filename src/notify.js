// Push notifications to your phone via a Telegram bot.
//
// Setup (one time):
//   1. In Telegram, message @BotFather -> /newbot -> follow prompts.
//      It gives you a bot token like 123456:ABC-DEF...
//   2. Message your new bot once (say "hi") so it's allowed to message you.
//   3. Get your chat id: open
//      https://api.telegram.org/bot<TOKEN>/getUpdates and read result[].message.chat.id
//   4. Put TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID into the repo's
//      GitHub Actions secrets.
//
// If the env vars are missing, we just log to the console (handy for local dry runs).

export async function notify(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.log("[notify — no Telegram configured]\n" + text);
    return;
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`Telegram notify failed: ${res.status} ${body}`);
  }
}
