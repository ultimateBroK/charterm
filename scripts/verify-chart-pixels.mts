// Pixel-level sanity check: black bg, candle colors, text pixels present.
import sharp from "sharp";

const buf = await sharp("/tmp/position-chart-demo.png")
  .raw()
  .toBuffer({ resolveWithObject: true });
const { data, info } = buf;
const { width, height, channels } = info;
let black = 0, emerald = 0, rose = 0, white = 0, blue = 0, amber = 0;
const step = 4; // sample every 4th pixel for speed
for (let y = 0; y < height; y += step) {
  for (let x = 0; x < width; x += step) {
    const i = (y * width + x) * channels;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r < 8 && g < 8 && b < 8) black++;
    else if (r > 200 && g < 110 && b < 110) rose++;
    else if (g > 140 && r < 90 && b > 90 && b < 160) emerald++;
    else if (r > 200 && g > 200 && b > 200) white++;
    else if (b > 180 && r < 130 && g < 170) blue++;
    else if (r > 200 && g > 130 && g < 190 && b < 90) amber++;
  }
}
console.log("size:", width, "x", height, "channels:", channels);
console.log("black px:", black, "| emerald(candle/TP):", emerald, "| rose(SL):", rose, "| white(text):", white, "| blue(entry):", blue, "| amber(NOW):", amber);
const total = (width / step) * (height / step);
console.log("black ratio:", (black / total * 100).toFixed(1) + "%");
if (white > 0 && emerald > 0 && rose > 0 && black / total > 0.5) {
  console.log("OK: text + candles + black bg all present");
} else {
  console.log("SUSPICIOUS: missing elements — text may not have rendered");
}
