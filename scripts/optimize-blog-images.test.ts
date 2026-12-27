import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { optimizeFile } from "./optimize-blog-images.mts";

describe("optimizeFile", () => {
  test("shrinks an oversized PNG in place while keeping the exact filename", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-img-opt-"));
    try {
      const target = path.join(dir, "big.png");
      // Build a large noisy 2000x1200 uncompressed PNG so resizing + palette quantization strictly shrinks it.
      const width = 2000;
      const height = 1200;
      const raw = Buffer.alloc(width * height * 3);
      for (let i = 0; i < raw.length; i += 3) {
        const y = Math.floor(i / 3 / width);
        raw[i] = (y * 2) % 256;
        raw[i + 1] = 120;
        raw[i + 2] = (i % 64) + 100;
      }
      await sharp(raw, { raw: { width, height, channels: 3 } })
        .png({ compressionLevel: 0 })
        .toFile(target);

      const beforeSize = fs.statSync(target).size;
      const result = await optimizeFile(target, dir, dir);
      expect(result.inBytes).toBe(beforeSize);
      expect(result.replaced).toBe(true);
      expect(result.outBytes).toBeLessThan(result.inBytes);
      expect(fs.existsSync(target)).toBe(true);
      expect(fs.existsSync(`${target}.tmp`)).toBe(false);
      const meta = await sharp(target).metadata();
      expect(meta.width).toBe(1600);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("preserves original bytes when recompression does not shrink the file", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "charterm-img-keep-"));
    try {
      const target = path.join(dir, "tiny.webp");
      await sharp({
        create: { width: 16, height: 16, channels: 3, background: { r: 10, g: 20, b: 30 } },
      })
        .webp({ lossless: true })
        .toFile(target);

      const beforeBuf = fs.readFileSync(target);
      const result = await optimizeFile(target, dir, dir);
      expect(result.replaced).toBe(false);
      expect(result.outBytes).toBe(beforeBuf.length);
      expect(fs.readFileSync(target).equals(beforeBuf)).toBe(true);
      expect(fs.existsSync(`${target}.tmp`)).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
