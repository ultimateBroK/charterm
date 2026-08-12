// Live render+send verification for the position chart feature.
// Reads credentials from .data (gitignored), renders a real XAUUSD chart,
// sends it to the configured Telegram chat, and reports result + file size.
import { readFileSync, writeFileSync } from "node:fs";
import { renderPositionChartPng, buildDemoPosition } from "../lib/telegram/chart-renderer.ts";
import { loadRuntimeMcpConfig } from "../lib/mt5/runtime-config.ts";

const cfg = loadRuntimeMcpConfig();
const tgRaw = JSON.parse(readFileSync(".data/mt5-server-config.json", "utf-8")).telegramConfig;

const symbol = "XAUUSD";
const png = await renderPositionChartPng(
  symbol,
  buildDemoPosition(symbol, 0, { type: "BUY", ticket: 1000001 }),
  { language: "vi", mtMarketDataKey: cfg.mtMarketDataKey }
);

if (!png) {
  console.error("RENDER FAILED — no bars");
  process.exit(1);
}

writeFileSync("/tmp/position-chart-demo.png", png);
console.log("PNG bytes:", png.length);

const { Bot, InputFile } = await import("grammy");
const bot = new Bot(tgRaw.botToken);
const caption =
  `📈 <b>MỞ VỊ THẾ MUA (LONG)</b>\n` +
  `<b>Symbol:</b> XAUUSD | <b>Type:</b> 🟢 <b>BUY (LONG)</b>\n` +
  `<b>Volume:</b> 0.1 Lot\n` +
  `<b>Open Price:</b> 4402.23\n` +
  `<b>Stop Loss:</b> 4390.00\n` +
  `<b>Take Profit:</b> 4430.00\n` +
  `<b>Ticket ID:</b> #1000001 (DEMO)`;

try {
  const res = await bot.api.sendPhoto(tgRaw.chatId, new InputFile(png), {
    caption,
    parse_mode: "HTML",
  });
  console.log("SENT message_id:", res.message_id);
} catch (e: any) {
  console.error("SEND FAILED:", e?.message || e);
  process.exit(1);
}
