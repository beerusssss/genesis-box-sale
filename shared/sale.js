// Shared logic for scripts, web and tests. Depends on neither Node nor the browser.
// Concept: each RANK (E…SSS) has several creature SPECIES. The buyer picks rank + species at purchase.
// Each (rank, species) pair is its own Candy Machine; contents are fixed, nothing is random.
// Every NFT also gets its own cosmetic look from a fixed formula (see variants.js); no chance, no rarity.
import { variantFor, variantLabel, serialText, VARIANT_SPACE } from './variants.js';

export const LAMPORTS_PER_SOL = 1_000_000_000n;

export function solToLamports(sol) {
  const [i, f = ''] = String(sol).split('.');
  const frac = (f + '000000000').slice(0, 9);
  return BigInt(i) * LAMPORTS_PER_SOL + BigInt(frac);
}

export function lamportsToSol(lamports) {
  const n = BigInt(lamports);
  const i = n / LAMPORTS_PER_SOL;
  const f = (n % LAMPORTS_PER_SOL).toString().padStart(9, '0').replace(/0+$/, '');
  return f ? `${i}.${f}` : `${i}`;
}

export const cmKey = (rankId, speciesId) => `${rankId}-${speciesId}`;

export function getRank(cfg, id) {
  const r = cfg.ranks.find((x) => x.id === id);
  if (!r) throw new Error(`No such rank ${id}`);
  return r;
}
export function getSpecies(rank, id) {
  const s = rank.species.find((x) => x.id === id);
  if (!s) throw new Error(`No such species ${id} in ${rank.name}`);
  return s;
}

export const rankPriceLamports = (rank) => solToLamports(rank.priceSol);
/** Total boxes of a rank (fixed in config). */
export const rankSupply = (rank) => rank.supply;
/** Boxes per species = rank total / number of species (must divide evenly). */
export const supplyPerSpecies = (rank) => rank.supply / rank.species.length;
/** Splits the box price into (marketing, liquidity) per allocation. The parts always add up to the price. */
export function splitPrice(cfg, rank) {
  const price = rankPriceLamports(rank);
  const marketing = (price * BigInt(cfg.allocation.marketingPct)) / 100n;
  return { price, marketing, liquidity: price - marketing };
}
/** Lamports per liquidity phase from the liquidity total (the last phase gets the remainder). */
export function phaseAmounts(cfg, liquidityLamports) {
  let left = BigInt(liquidityLamports);
  const ph = cfg.liquidity.phases;
  return ph.map((p, i) => {
    const amt = i === ph.length - 1 ? left : (BigInt(liquidityLamports) * BigInt(p.pct)) / 100n;
    left -= amt;
    return { ...p, lamports: amt };
  });
}
export const totalSupply = (cfg) => cfg.ranks.reduce((s, r) => s + r.supply, 0);
export const maxRaisedLamports = (cfg) => cfg.ranks.reduce((s, r) => s + rankPriceLamports(r) * BigInt(r.supply), 0n);

const byteLen = (s) => new TextEncoder().encode(s).length;

/** On-chain NFT name, e.g. "GBox SSS Golden Dragon #17" (Metaplex limit: 32 bytes). */
export const namePrefix = (rank, sp) => `GBox ${rank.letter} ${sp.name} #`;
/** Placeholder the Candy Machine replaces with the box number (1, 2, 3 …) in the NFT name and metadata URL. */
export const ID_TOKEN = '$ID+1$';

/** Fixed contents list of a box (rank + species). Used by the UI, metadata and tests. */
export function boxContents(rank, sp) {
  const p = rank.perks;
  const list = [
    { key: 'creature', label: 'Pet', value: `${sp.name} (${sp.element} class), rank ${rank.letter}` },
    {
      key: 'stats',
      label: 'Base stats (fixed)',
      value: `HP ${sp.stats.hp} · ATK ${sp.stats.atk} · DEF ${sp.stats.def} · SPD ${sp.stats.spd}`,
    },
    { key: 'skill', label: 'Signature skill', value: sp.skill },
    { key: 'skin', label: 'Exclusive skin', value: p.skin },
    { key: 'early', label: 'Early access', value: `Wave ${p.earlyAccessWave} (wave 1 is the earliest)` },
    { key: 'fee', label: 'Marketplace fee discount', value: `${p.marketFeeDiscountPct}% off the marketplace fee for in-game trades` },
  ];
  if (p.extraBuildSlots > 0) list.push({ key: 'slots', label: 'Extra build slots', value: `+${p.extraBuildSlots} character build save slots` });
  if (p.title) list.push({ key: 'title', label: 'Title', value: `“${p.title}” shown in game` });
  return list;
}

const FORBIDDEN_KEYS = ['rarity', 'random', 'weights', 'weight', 'probability', 'odds', 'mystery', 'reveal', 'lootTable', 'statRange', 'minStats', 'maxStats'];

export function validateConfig(cfg) {
  const errs = [];
  const seen = new Set();
  if (!cfg.ranks?.length) errs.push('Missing box ranks (ranks)');
  for (const r of cfg.ranks || []) {
    if (seen.has(r.id)) errs.push(`Duplicate rank id ${r.id}`);
    seen.add(r.id);
    if (!(Number(r.priceSol) > 0)) errs.push(`${r.name}: price must be > 0`);
    if (!Number.isInteger(r.supply) || r.supply < 1) errs.push(`${r.name}: supply must be an integer ≥ 1`);
    if (!r.species?.length) errs.push(`${r.name}: must have at least 1 species`);
    else if (r.supply % r.species.length !== 0) errs.push(`${r.name}: supply ${r.supply} must be divisible by the number of species ${r.species.length}`);
    if (!Number.isInteger(r.perWalletLimit) || r.perWalletLimit < 1) errs.push(`${r.name}: perWalletLimit must be an integer ≥ 1`);
    if (!r.perks) errs.push(`${r.name}: missing perks`);
    const ids = new Set();
    for (const sp of r.species || []) {
      if (ids.has(sp.id)) errs.push(`${r.name}: duplicate species ${sp.id}`);
      ids.add(sp.id);
      for (const k of ['hp', 'atk', 'def', 'spd']) {
        if (!Number.isInteger(sp.stats?.[k])) errs.push(`${r.name}/${sp.name}: stat ${k} must be a single fixed number (no random range)`);
      }
      const n = byteLen(namePrefix(r, sp)) + Math.max(ID_TOKEN.length, String(supplyPerSpecies(r)).length);
      if (n > 32) errs.push(`${r.name}/${sp.name}: NFT name template is ${n} bytes (> 32)`);
      if (supplyPerSpecies(r) > VARIANT_SPACE) errs.push(`${r.name}/${sp.name}: ${supplyPerSpecies(r)} boxes per species exceeds the ${VARIANT_SPACE} distinct looks, so looks could repeat`);
      for (const k of Object.keys(sp)) if (FORBIDDEN_KEYS.includes(k)) errs.push(`${sp.name}: forbidden key "${k}"`);
    }
    for (const k of Object.keys(r)) if (FORBIDDEN_KEYS.includes(k)) errs.push(`${r.name}: forbidden key "${k}" (contents must be fixed)`);
  }
  const al = cfg.allocation || {};
  if (!Number.isInteger(al.marketingPct) || al.marketingPct < 0 || al.marketingPct + al.liquidityPct !== 100) {
    errs.push(`Marketing + liquidity allocation must add up to 100% (currently ${al.marketingPct}% + ${al.liquidityPct}%)`);
  }
  for (const r of cfg.ranks || []) {
    if ((rankPriceLamports(r) * BigInt(al.marketingPct ?? 0)) % 100n !== 0n) errs.push(`${r.name}: marketing share is not a whole number of lamports`);
  }
  const phases = cfg.liquidity?.phases || [];
  if (!phases.length) errs.push('Missing liquidity.phases (liquidity phases)');
  if (phases.reduce((a, p) => a + p.pct, 0) !== 100) errs.push('Liquidity phases must add up to 100%');
  if (!Number.isInteger(cfg.refund?.refundPct) || cfg.refund.refundPct < 0 || cfg.refund.refundPct > 100) errs.push('refund.refundPct must be an integer 0–100');
  if (cfg.refund?.refundPct === 100 && (cfg.refund.marketingHeldUntilLaunch !== true || cfg.refund.liquidityHeldUntilLaunch !== true)) {
    errs.push('A 100% refund requires both the marketing and liquidity wallets to be held untouched until launch (marketingHeldUntilLaunch and liquidityHeldUntilLaunch = true)');
  }
  if (!cfg.refund?.launchDeadline) errs.push('Missing refund.launchDeadline');
  else if (Number.isNaN(Date.parse(cfg.refund.launchDeadline))) errs.push('refund.launchDeadline is not a valid date');
  const json = JSON.stringify(cfg).toLowerCase();
  for (const bad of ['mystery', 'loot box odds', 'drop rate', 'rare variant', 'ultra rare', 'rarity']) {
    if (json.includes(bad)) errs.push(`Config contains a forbidden phrase: ${bad}`);
  }
  return errs;
}

export function assertValidConfig(cfg) {
  const errs = validateConfig(cfg);
  if (errs.length) throw new Error('Invalid config:\n- ' + errs.join('\n- '));
}

/** Metadata JSON of ONE box: fixed contents (rank + species) plus its cosmetic look, derived from its box number. */
export function buildMetadata(cfg, rank, sp, baseUrl, serial) {
  const base = baseUrl.replace(/\/$/, '');
  const key = cmKey(rank.id, sp.id);
  const supply = supplyPerSpecies(rank);
  const v = variantFor(key, serial);
  const image = `${base}/art/nft/${key}/${serial}.jpg`;
  const p = rank.perks;
  return {
    name: `${cfg.project.product} ${rank.letter} · ${sp.name} #${serial}`,
    symbol: cfg.project.symbol,
    description:
      `${rank.name} – ${cfg.project.name}. Species chosen at purchase: ${sp.name}. Fixed contents, no randomness: ` +
      boxContents(rank, sp).map((c) => `${c.label}: ${c.value}`).join('; ') +
      `. Cosmetic look of this box (fixed by its box number, anyone can compute it in advance): ${variantLabel(v)}. ` +
      `Looks are purely visual and change no stats or perks. An in-game item, not an investment product; no profit is promised.`,
    image,
    external_url: base,
    attributes: [
      { trait_type: 'Rank', value: rank.letter },
      { trait_type: 'Species', value: sp.name },
      { trait_type: 'Class', value: sp.element },
      { trait_type: 'HP', value: sp.stats.hp },
      { trait_type: 'ATK', value: sp.stats.atk },
      { trait_type: 'DEF', value: sp.stats.def },
      { trait_type: 'SPD', value: sp.stats.spd },
      { trait_type: 'Skin', value: p.skin },
      { trait_type: 'Early access wave', value: p.earlyAccessWave },
      { trait_type: 'Marketplace fee discount (%)', value: p.marketFeeDiscountPct },
      { trait_type: 'Extra build slots', value: p.extraBuildSlots },
      ...(p.title ? [{ trait_type: 'Title', value: p.title }] : []),
      { trait_type: 'Box number', value: serial },
      { trait_type: 'Look: pattern', value: v.pattern.name },
      { trait_type: 'Look: aura', value: v.aura.name },
      { trait_type: 'Look: hue shift (°)', value: v.hue },
      { trait_type: 'Contents', value: 'Fixed' },
    ],
    properties: {
      category: 'image',
      files: [{ uri: image, type: 'image/jpeg' }],
      rank: rank.id,
      species: sp.id,
      serial,
      look: v.code,
      contents: boxContents(rank, sp).map((c) => ({ label: c.label, value: c.value })),
    },
  };
}

export function formatDateEn(iso) {
  return new Intl.DateTimeFormat('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Australia/Sydney' }).format(new Date(iso));
}
