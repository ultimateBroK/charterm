import { mkdir, readdir, stat, copyFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const DEFAULT_SRC_DIR =
  process.env.BLOG_ARCHIVE_IMAGES_DIR ||
  "/home/ultimatebrok/Projects/chat-test-heritage-archive/images-blog";
const DEFAULT_DEST_DIR = path.resolve(process.cwd(), "public/images/blog");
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

export async function optimizeFile(
  srcPath: string,
  srcRoot: string = DEFAULT_SRC_DIR,
  destRoot: string = DEFAULT_DEST_DIR,
): Promise<{ inBytes: number; outBytes: number; replaced: boolean }> {
  const rel = path.relative(srcRoot, srcPath);
  const destPath = path.join(destRoot, rel);
  const tmpPath = `${destPath}.tmp`;
  await mkdir(path.dirname(destPath), { recursive: true });

  const inBytes = (await stat(srcPath)).size;
  const ext = path.extname(srcPath).toLowerCase();
  const samePath = path.resolve(srcPath) === path.resolve(destPath);

  if (ext !== ".jpg" && ext !== ".jpeg" && ext !== ".png" && ext !== ".webp") {
    if (!samePath) await copyFile(srcPath, destPath);
    return { inBytes, outBytes: inBytes, replaced: !samePath };
  }

  try {
    if (ext === ".jpg" || ext === ".jpeg") {
      await sharp(srcPath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toFile(tmpPath);
    } else if (ext === ".png") {
      await sharp(srcPath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .png({ compressionLevel: 9, palette: true, quality: 80 })
        .toFile(tmpPath);
    } else {
      await sharp(srcPath)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(tmpPath);
    }

    const tmpBytes = (await stat(tmpPath)).size;
    if (tmpBytes > 0 && tmpBytes < inBytes) {
      await rename(tmpPath, destPath);
      return { inBytes, outBytes: tmpBytes, replaced: true };
    }
    await rm(tmpPath, { force: true });
    if (!samePath) await copyFile(srcPath, destPath);
    return { inBytes, outBytes: inBytes, replaced: false };
  } catch {
    await rm(tmpPath, { force: true });
    if (!samePath) await copyFile(srcPath, destPath);
    return { inBytes, outBytes: inBytes, replaced: false };
  }
}

function parseCliArgs(argv: string[]): { srcDir: string; destDir: string } {
  let srcDir = DEFAULT_SRC_DIR;
  let destDir = DEFAULT_DEST_DIR;
  let inPlace = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--in-place") {
      inPlace = true;
    } else if (arg === "--src" && argv[i + 1]) {
      srcDir = path.resolve(argv[i + 1]!);
      i += 1;
    } else if (arg === "--dest" && argv[i + 1]) {
      destDir = path.resolve(argv[i + 1]!);
      i += 1;
    }
  }
  if (inPlace) {
    destDir = srcDir;
  }
  return { srcDir, destDir };
}

async function main() {
  const { srcDir, destDir } = parseCliArgs(process.argv.slice(2));
  const files = await walk(srcDir);
  let totalIn = 0;
  let totalOut = 0;
  let replacedCount = 0;
  for (const file of files) {
    const { inBytes, outBytes, replaced } = await optimizeFile(file, srcDir, destDir);
    totalIn += inBytes;
    totalOut += outBytes;
    if (replaced) replacedCount += 1;
  }
  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  const pct = totalIn > 0 ? Math.round((1 - totalOut / totalIn) * 100) : 0;
  console.log(
    `[optimize-blog-images] Processed ${files.length} files (${replacedCount} shrunk): ${mb(totalIn)} -> ${mb(totalOut)} (${pct}% saved)`,
  );
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
