import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const mobileRequire = createRequire(new URL('../../../mobile-app/package.json', import.meta.url));
const tileWidth = 280;
const tileHeight = 470;

export async function createUiEvidence(directory) {
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}`;
  const runDir = resolve(directory, runId);
  await mkdir(runDir, { recursive: true });
  const tiles = [];

  async function record(index, result, png) {
    const { createCanvas, loadImage } = mobileRequire('@napi-rs/canvas');
    const image = await loadImage(png);
    const base = `${String(index + 1).padStart(2, '0')}-${result.scenario}-${result.theme}`;
    const paths = {};
    const full = `${base}.png`;
    await writeFile(join(runDir, full), png);
    paths.png = full;
    result.paths = paths;
    const scale = Math.min(1, (tileWidth - 20) / image.width, (tileHeight - 55) / image.height);
    const thumb = createCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
    thumb.getContext('2d').drawImage(image, 0, 0, thumb.width, thumb.height);
    const thumbnail = `${base}-thumb.png`;
    await writeFile(join(runDir, thumbnail), await thumb.encode('png'));
    paths.thumbnail = thumbnail;
    tiles.push({ result, thumb });
  }

  async function contactSheet() {
    if (!tiles.length) return null;
    const { createCanvas } = mobileRequire('@napi-rs/canvas');
    const columns = Math.min(3, tiles.length);
    const sheet = createCanvas(columns * tileWidth, Math.ceil(tiles.length / columns) * tileHeight);
    const context = sheet.getContext('2d');
    context.fillStyle = '#f1f3f5';
    context.fillRect(0, 0, sheet.width, sheet.height);
    context.fillStyle = '#161a20';
    context.font = '15px sans-serif';

    for (const [index, { result, thumb }] of tiles.entries()) {
      const x = (index % columns) * tileWidth;
      const y = Math.floor(index / columns) * tileHeight;
      context.fillText(`${result.scenario} / ${result.theme}`, x + 10, y + 18, tileWidth - 20);
      context.fillText(`${result.settings.width} dp / ${result.settings.fontScale}× text`, x + 10, y + 38);
      context.drawImage(thumb, x + Math.round((tileWidth - thumb.width) / 2), y + 50);
    }
    const path = 'contact-sheet.png';
    await writeFile(join(runDir, path), await sheet.encode('png'));
    return path;
  }

  return { runId, runDir, record, contactSheet,
    writeManifest: (manifest) => writeFile(join(runDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n'),
  };
}
