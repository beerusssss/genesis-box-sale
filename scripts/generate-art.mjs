// Sinh tranh placeholder (SVG + PNG) và metadata cố định cho mọi (hạng, loài).
// Dùng: node scripts/generate-art.mjs [--base-url http://localhost:5173]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { creatureSvg, boxSvg } from '../shared/art.js';
import { buildMetadata, assertValidConfig } from '../shared/sale.js';
import { loadConfig, ROOT } from './lib/config-node.mjs';

export async function generate({ baseUrl, outDir = path.join(ROOT, 'web/public'), cfg = loadConfig() } = {}) {
  assertValidConfig(cfg);
  const art = path.join(outDir, 'art');
  const meta = path.join(outDir, 'metadata');
  fs.mkdirSync(art, { recursive: true });
  fs.mkdirSync(meta, { recursive: true });
  const files = [];
  for (const rank of cfg.ranks) {
    fs.writeFileSync(path.join(art, `box-${rank.id}.svg`), boxSvg(rank));
    for (const sp of rank.species) {
      const svg = creatureSvg(rank, sp);
      const base = `${rank.id}-${sp.id}`;
      fs.writeFileSync(path.join(art, `${base}.svg`), svg);
      await sharp(Buffer.from(svg)).resize(800, 800).png().toFile(path.join(art, `${base}.png`));
      fs.writeFileSync(path.join(meta, `${base}.json`), JSON.stringify(buildMetadata(cfg, rank, sp, baseUrl), null, 2));
      files.push(base);
    }
  }
  // ảnh bìa bộ sưu tập: ghép tất cả hạng cao nhất
  const top = cfg.ranks[cfg.ranks.length - 1];
  await sharp(Buffer.from(creatureSvg(top, top.species[0]))).resize(800, 800).png().toFile(path.join(art, 'collection.png'));
  fs.writeFileSync(path.join(meta, 'collection.json'), JSON.stringify({
    name: cfg.project.product, symbol: cfg.project.symbol, description: cfg.project.description,
    image: `${baseUrl.replace(/\/$/, '')}/art/collection.png`, external_url: baseUrl,
  }, null, 2));
  return files;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--base-url');
  const baseUrl = i > 0 ? process.argv[i + 1] : process.env.PUBLIC_BASE_URL || 'http://localhost:5173';
  const files = await generate({ baseUrl });
  console.log(`Generated ${files.length} artworks + metadata (base URL: ${baseUrl}).`);
}
