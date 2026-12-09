// Generates, for every (rank, species) and every box number:
//   - the NFT image   art/nft/<rank>-<species>/<n>.jpg   (creature cut-out + its own look + serial badge)
//   - the metadata    metadata/<rank>-<species>/<n>.json
// plus the box icons and the collection files. Fully deterministic (same input → same files).
// Usage: node scripts/generate-art.mjs [--base-url https://…] [--counts all|deployment|N]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { boxSvg } from '../shared/art.js';
import { variantCardSvg } from '../shared/variantArt.js';
import { variantFor } from '../shared/variants.js';
import { buildMetadata, assertValidConfig, cmKey, supplyPerSpecies } from '../shared/sale.js';
import { loadConfig, ROOT } from './lib/config-node.mjs';

const SIZE = 512;
const baseCache = new Map();
async function baseDataUri(key) {
  if (!baseCache.has(key)) {
    const png = await sharp(path.join(ROOT, 'web/public/art/base', `${key}.webp`)).resize(SIZE, SIZE).png({ compressionLevel: 3 }).toBuffer();
    baseCache.set(key, `data:image/png;base64,${png.toString('base64')}`);
  }
  return baseCache.get(key);
}

export async function renderNftJpeg({ cfg, rank, sp, serial }) {
  const key = cmKey(rank.id, sp.id);
  const svg = variantCardSvg({ variant: variantFor(key, serial), rank, href: await baseDataUri(key), supply: supplyPerSpecies(rank), frame: true });
  return sharp(Buffer.from(svg)).resize(SIZE, SIZE).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

/** counts: number of boxes to generate per species key (default: the full supply from the config). */
export async function generate({ baseUrl, outDir = path.join(ROOT, 'web/public'), cfg = loadConfig(), counts = {}, concurrency = 6 } = {}) {
  assertValidConfig(cfg);
  const art = path.join(outDir, 'art');
  const meta = path.join(outDir, 'metadata');
  fs.mkdirSync(art, { recursive: true });
  fs.mkdirSync(meta, { recursive: true });
  const jobs = [];
  for (const rank of cfg.ranks) {
    fs.writeFileSync(path.join(art, `box-${rank.id}.svg`), boxSvg(rank));
    for (const sp of rank.species) {
      const key = cmKey(rank.id, sp.id);
      const n = counts[key] ?? supplyPerSpecies(rank);
      fs.mkdirSync(path.join(art, 'nft', key), { recursive: true });
      fs.mkdirSync(path.join(meta, key), { recursive: true });
      for (let serial = 1; serial <= n; serial++) jobs.push({ rank, sp, key, serial });
    }
  }
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      fs.writeFileSync(path.join(art, 'nft', j.key, `${j.serial}.jpg`), await renderNftJpeg({ cfg, rank: j.rank, sp: j.sp, serial: j.serial }));
      fs.writeFileSync(path.join(meta, j.key, `${j.serial}.json`), JSON.stringify(buildMetadata(cfg, j.rank, j.sp, baseUrl, j.serial), null, 2));
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  // collection cover
  const top = cfg.ranks[cfg.ranks.length - 1];
  fs.writeFileSync(path.join(art, 'collection.jpg'), await renderNftJpeg({ cfg, rank: top, sp: top.species[0], serial: 1 }));
  fs.writeFileSync(path.join(meta, 'collection.json'), JSON.stringify({
    name: cfg.project.product, symbol: cfg.project.symbol, description: cfg.project.description,
    image: `${baseUrl.replace(/\/$/, '')}/art/collection.jpg`, external_url: baseUrl,
  }, null, 2));
  return jobs.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
  const baseUrl = arg('base-url', process.env.PUBLIC_BASE_URL || 'http://localhost:5173');
  const limit = arg('limit', undefined);
  const cfg = loadConfig();
  const counts = {};
  if (limit) for (const r of cfg.ranks) for (const sp of r.species) counts[cmKey(r.id, sp.id)] = Math.min(Number(limit), supplyPerSpecies(r));
  const t0 = Date.now();
  const n = await generate({ baseUrl, counts });
  console.log(`Generated ${n} NFT images + metadata in ${((Date.now() - t0) / 1000).toFixed(1)}s (base URL: ${baseUrl}).`);
}
