import { Bot } from "grammy";
import Database from "better-sqlite3";

const BOT_TOKEN = "9203163950:AAEnzVVnEvUYuCEWpOGUHrbe9M4Ye1Vz_mo";

const bot = new Bot(BOT_TOKEN);
const db = new Database("bot_database.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    telegram_id INTEGER PRIMARY KEY,
    username TEXT
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    message_text TEXT NOT NULL,
    is_sent INTEGER DEFAULT 0
  );
`);

const insertUserStmt = db.prepare(
  "INSERT OR IGNORE INTO users (telegram_id, username) VALUES (?, ?)"
);
const getUnsentStmt = db.prepare(
  "SELECT id, user_id, message_text FROM notifications WHERE is_sent = 0"
);
const updateStatusStmt = db.prepare(
  "UPDATE notifications SET is_sent = ? WHERE id = ?"
);

bot.command("start", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username || null;

  insertUserStmt.run(userId, username);

  await ctx.reply(
    `Привет! Вы подписаны на уведомления.\nВаш ID в базе: \`${userId}\``,
    { parse_mode: "Markdown" }
  );
});

async function checkAndSendMessages() {
  try {
    const rows = getUnsentStmt.all();

    for (const row of rows) {
      try {
        await bot.api.sendMessage(row.user_id, row.message_text);
        console.log(`Сообщение #${row.id} отправлено пользователю ${row.user_id}`);

        updateStatusStmt.run(1, row.id);
      } catch (err) {
        if (err.error_code === 403) {
          console.warn(`Пользователь ${row.user_id} заблокировал бота.`);
        } else {
          console.error(`Ошибка отправки пользователю ${row.user_id}:`, err.description || err);
        }
        updateStatusStmt.run(-1, row.id);
      }
    }
  } catch (dbErr) {
    console.error("Ошибка при чтении из БД:", dbErr);
  }
}

setInterval(checkAndSendMessages, 5000);

bot.catch((err) => {
  console.error("Ошибка в работе бота:", err);
});

console.log("Бот запускается...");
bot.start();