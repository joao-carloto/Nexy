// Generates the Microsoft Store (AppX/MSIX) visual assets in build/appx/, which
// electron-builder's "appx" target packs into the package. Without them it
// falls back to Electron's generic sample logos, which the Store would show on
// the Start menu, taskbar and app list.
//
// Sources:
//   - public/images/logo.png (1024x1024) for the tiles, extended with its own
//     near-white background ("appx.backgroundColor" in package.json matches it,
//     for anything Windows paints behind the assets);
//   - build/icon.ico for the "unplated" Square44x44 icons (taskbar, Start list,
//     title bar), reusing the exact hand-sized frames the .exe icon already uses.
//
// The generated PNGs are committed, so this only needs re-running when the logo
// changes. Run with: npm run build:appx-assets
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const LOGO = path.join(REPO_ROOT, 'public', 'images', 'logo.png');
const ICO = path.join(REPO_ROOT, 'build', 'icon.ico');
const OUT_DIR = path.join(REPO_ROOT, 'build', 'appx');

const SCALES = [100, 200, 400];

// Base size (at scale-100) of each tile, and how much of the tile's height the
// logo fills. Smaller logos get relatively more room so they stay legible.
const TILES = [
  { name: 'StoreLogo', width: 50, height: 50, fill: 1 },
  { name: 'Square44x44Logo', width: 44, height: 44, fill: 1 },
  { name: 'SmallTile', width: 71, height: 71, fill: 0.9 },
  { name: 'Square150x150Logo', width: 150, height: 150, fill: 0.8 },
  { name: 'Wide310x150Logo', width: 310, height: 150, fill: 0.8 },
  { name: 'LargeTile', width: 310, height: 310, fill: 0.7 },
];

// Exact sizes present in build/icon.ico, used as Square44x44Logo.targetsize-N.
const ICON_TARGET_SIZES = [16, 24, 32, 48, 256];

async function renderTile({ width, height, fill }, scale, outFile) {
  const w = Math.round((width * scale) / 100);
  const h = Math.round((height * scale) / 100);
  const logoSize = Math.round(Math.min(w, h) * fill);
  const logo = await sharp(LOGO).resize(logoSize, logoSize, { kernel: 'lanczos3' }).png().toBuffer();
  // Grow the canvas by repeating the logo's own edge pixels rather than painting
  // a flat colour: logo.png's background isn't perfectly uniform, and a flat fill
  // leaves a faintly visible square around the bird.
  const left = Math.floor((w - logoSize) / 2);
  const top = Math.floor((h - logoSize) / 2);
  await sharp(logo)
    .extend({ left, right: w - logoSize - left, top, bottom: h - logoSize - top, extendWith: 'copy' })
    .png({ compressionLevel: 9 })
    .toFile(outFile);
}

// Returns the PNG frames stored in an .ico file, keyed by pixel size.
function readIcoFrames(file) {
  const buf = fs.readFileSync(file);
  const count = buf.readUInt16LE(4);
  const frames = new Map();
  for (let i = 0; i < count; i++) {
    const entry = 6 + i * 16;
    const size = buf[entry] || 256;
    const length = buf.readUInt32LE(entry + 8);
    const offset = buf.readUInt32LE(entry + 12);
    frames.set(size, buf.subarray(offset, offset + length));
  }
  return frames;
}

async function main() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const tile of TILES) {
    for (const scale of SCALES) {
      await renderTile(tile, scale, path.join(OUT_DIR, `${tile.name}.scale-${scale}.png`));
    }
  }

  const frames = readIcoFrames(ICO);
  for (const size of ICON_TARGET_SIZES) {
    let png = frames.get(size);
    if (!png) {
      png = await sharp(frames.get(256)).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer();
    }
    // Both variants: "unplated" is drawn as-is on the taskbar, the plain one is
    // used where Windows would otherwise add a coloured plate behind it.
    for (const suffix of ['', '_altform-unplated']) {
      fs.writeFileSync(path.join(OUT_DIR, `Square44x44Logo.targetsize-${size}${suffix}.png`), png);
    }
  }

  console.log(`Wrote ${fs.readdirSync(OUT_DIR).length} assets to ${path.relative(REPO_ROOT, OUT_DIR)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
