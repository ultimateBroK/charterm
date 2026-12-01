import { mkdir, readdir, stat, copyFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SRC_DIR =
  process.env.BLOG_ARCHIVE_IMAGES_DIR ||
  "/home/ultimatebrok/Projects/chat-test-heritage-archive/images-blog";
const DEST_DIR = path.resolve(process.cwd(), "public/images/blog");
const MAX_WIDTH = 1600;

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

async function optimizeFile(srcPath: string): Promise<{ inBytes: number; outBytes: number }> {
  const rel = path.relative(SRC_DIR, srcPath);
  const destPath = path.join(DEST_DIR, rel);
  await mkdir(path.dirname(destPath), { recursive: true });

  const inBytes = (await stat(srcPath)).size;
  const ext = path.extname(srcPath).toLowerCase();

  try {
    if (ext === ".jpg" || ext === ".jpeg") {
      await sharp(srcPath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toFile(destPath);
    } else if (ext === ".png") {
      await sharp(srcPath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .png({ compressionLevel: 9, palette: true, quality: 80 })
        .toFile(destPath);
    } else if (ext === ".webp") {
      await sharp(srcPath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(destPath);
    } else {
      await copyFile(srcPath, destPath);
    }
  } catch {
    await copyFile(srcPath, destPath);
  }

  const outBytes = (await stat(destPath)).size;
  if (outBytes > inBytes) {
    await copyFile(srcPath, destPath);
    return { inBytes, outBytes: inBytes };
  }
  return { inBytes, outBytes };
}

async function main() {
  const files = await walk(SRC_DIR);
  let totalIn = 0;
  let totalOut = 0;
  for (const file of files) {
    const { inBytes, outBytes } = await optimizeFile(file);
    totalIn += inBytes;
    totalOut += outBytes;
  }
  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  console.log(
    `[optimize-blog-images] Processed ${files.length} files: ${mb(totalIn)} -> ${mb(totalOut)} (${Math.round((1 - totalOut / totalIn) * 100)}% saved)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
