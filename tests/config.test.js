// @vitest-environment node
import { describe, it, expect } from 'vitest';
import cfg from '../config/sale.config.json';
import { validateConfig, solToLamports, lamportsToSol, totalSupply, maxRaisedLamports, splitPrice, phaseAmounts, supplyPerSpecies, boxContents, buildMetadata, namePrefix, ID_TOKEN } from '../shared/sale.js';
import fs from 'node:fs';
import path from 'node:path';
import { boxSvg } from '../shared/art.js';
import { variantFor, variantLabel, VARIANT_SPACE, HUES, PATTERNS, AURAS } from '../shared/variants.js';
import { variantCardSvg } from '../shared/variantArt.js';
import { cmKey } from '../shared/sale.js';

describe('config', () => {
  it('is valid', () => expect(validateConfig(cfg)).toEqual([]));
  it('8 ranks E→SSS with the confirmed prices', () => {
    expect(cfg.ranks.map((r) => [r.letter, r.priceSol])).toEqual([['E', 0.1], ['D', 0.2], ['C', 0.5], ['B', 1], ['A', 2], ['S', 5], ['SS', 10], ['SSS', 20]]);
  });
  it('supply: SSS 50, SS 100, S 200, A–E 500; 2,850 boxes total; max 4,900 SOL', () => {
    const sup = Object.fromEntries(cfg.ranks.map((r) => [r.letter, r.supply]));
    expect(sup).toEqual({ E: 500, D: 500, C: 500, B: 500, A: 500, S: 200, SS: 100, SSS: 50 });
    expect(totalSupply(cfg)).toBe(2850);
    expect(lamportsToSol(maxRaisedLamports(cfg))).toBe('4900');
    for (const r of cfg.ranks) expect(supplyPerSpecies(r) * r.species.length).toBe(r.supply);
  });
  it('higher ranks are scarcer (supply does not increase)', () => {
    for (let i = 1; i < cfg.ranks.length; i++) expect(cfg.ranks[i].supply).toBeLessThanOrEqual(cfg.ranks[i - 1].supply);
  });
  it('90/10 split adds up to the price, exact in lamports', () => {
    expect(solToLamports('0.1')).toBe(100_000_000n);
    for (const r of cfg.ranks) {
      const s = splitPrice(cfg, r);
      expect(s.marketing + s.liquidity).toBe(s.price);
      expect(s.marketing * 10n).toBe(s.price);
    }
  });
  it('liquidity phases: 40/25/20/15, 12-month lock, example 4,410 SOL → 1,764 / 1,102.5 / 882 / 661.5', () => {
    expect(cfg.liquidity.phases.map((p) => p.pct)).toEqual([40, 25, 20, 15]);
    expect(cfg.liquidity.phases.map((p) => p.offsetDays)).toEqual([0, 30, 90, 180]);
    expect(cfg.liquidity.lockMonths).toBe(12);
    expect(cfg.allocation).toMatchObject({ marketingPct: 10, liquidityPct: 90 });
    const liq = 4410n * 1_000_000_000n;
    expect(phaseAmounts(cfg, liq).map((p) => lamportsToSol(p.lamports))).toEqual(['1764', '1102.5', '882', '661.5']);
    expect(phaseAmounts(cfg, 123_456_789n).reduce((s, p) => s + p.lamports, 0n)).toBe(123_456_789n);
  });
  it('every species has FIXED stats (integers), no random range', () => {
    for (const r of cfg.ranks) for (const sp of r.species) for (const k of ['hp', 'atk', 'def', 'spd']) expect(Number.isInteger(sp.stats[k])).toBe(true);
    const bad = structuredClone(cfg);
    bad.ranks[0].species[0].stats.hp = { min: 90, max: 110 };
    expect(validateConfig(bad).join()).toMatch(/fixed/);
    const bad2 = structuredClone(cfg);
    bad2.ranks[0].rarity = [0.5, 0.5];
    expect(validateConfig(bad2).join()).toMatch(/forbidden key/);
  });
  it('stats increase with rank within the same class', () => {
    const byEl = {};
    for (const r of cfg.ranks) for (const sp of r.species) (byEl[sp.element] ??= []).push(sp.stats.hp);
    for (const v of Object.values(byEl)) expect([...v]).toEqual([...v].sort((a, b) => a - b));
  });
  it('NFT name ≤ 32 bytes with the largest serial number', () => {
    for (const r of cfg.ranks) for (const sp of r.species) {
      // the Candy Machine name template is  prefix + "$ID+1$"  (the program swaps in the box number)
      expect(new TextEncoder().encode(namePrefix(r, sp)).length + ID_TOKEN.length).toBeLessThanOrEqual(32);
    }
  });
  it('config rejects allocation ≠ 100% and phase schedule ≠ 100%', () => {
    const a = structuredClone(cfg); a.allocation.marketingPct = 15;
    expect(validateConfig(a).join()).toMatch(/100%/);
    const b = structuredClone(cfg); b.liquidity.phases[0].pct = 50;
    expect(validateConfig(b).join()).toMatch(/phases/);
  });
  it('metadata of every box records the right rank/species/stats, fixed contents and its own look', () => {
    for (const r of cfg.ranks) for (const sp of r.species) for (const serial of [1, 2, supplyPerSpecies(r)]) {
      const m = buildMetadata(cfg, r, sp, 'https://x.test', serial);
      const at = Object.fromEntries(m.attributes.map((a) => [a.trait_type, a.value]));
      expect(at['Rank']).toBe(r.letter);
      expect(at['Species']).toBe(sp.name);
      expect(at['HP']).toBe(sp.stats.hp);
      expect(at['Box number']).toBe(serial);
      const v = variantFor(cmKey(r.id, sp.id), serial);
      expect(at['Look: pattern']).toBe(v.pattern.name);
      expect(at['Look: aura']).toBe(v.aura.name);
      expect(at['Look: hue shift (°)']).toBe(v.hue);
      expect(m.image).toBe(`https://x.test/art/nft/${r.id}-${sp.id}/${serial}.jpg`);
      expect(m.name).toBe(`Genesis Box ${r.letter} · ${sp.name} #${serial}`);
      expect(m.properties.contents.length).toBe(boxContents(r, sp).length);
      expect(JSON.stringify(m).toLowerCase()).not.toMatch(/mystery|rarity|rare variant|loot box|lottery/);
    }
  });
});

describe('cosmetic variants: every NFT looks different, without any chance', () => {
  const species = cfg.ranks.flatMap((r) => r.species.map((sp) => ({ r, sp, key: cmKey(r.id, sp.id) })));
  it('there are enough distinct looks for the largest supply per species', () => {
    expect(VARIANT_SPACE).toBe(HUES.length * PATTERNS.length * AURAS.length);
    for (const { r } of species) expect(supplyPerSpecies(r)).toBeLessThanOrEqual(VARIANT_SPACE);
  });
  it('no two boxes of the same species share a look (checked for the FULL supply of all 16 species)', () => {
    let total = 0;
    for (const { r, key } of species) {
      const seen = new Set();
      for (let n = 1; n <= supplyPerSpecies(r); n++) {
        const v = variantFor(key, n);
        const code = `${v.hue}|${v.pattern.id}|${v.aura.id}`;
        expect(seen.has(code), `${key} #${n} repeats a look`).toBe(false);
        seen.add(code);
        total++;
      }
    }
    expect(total).toBe(totalSupply(cfg));
  });
  it('the formula is a permutation of the whole look space (provably collision-free)', () => {
    for (const key of ['e-stone-mouse', 'sss-phoenix']) {
      const seen = new Set();
      for (let n = 1; n <= VARIANT_SPACE; n++) seen.add(variantFor(key, n).code);
      expect(seen.size).toBe(VARIANT_SPACE);
    }
  });
  it('deterministic: the same species + box number always gives the same look (no randomness anywhere)', () => {
    for (const { key } of species) for (const n of [1, 2, 17]) expect(variantFor(key, n)).toEqual(variantFor(key, n));
    const src = ['variants.js', 'variantArt.js'].map((f) => fs.readFileSync(path.join(__dirname, '../shared', f), 'utf8')).join('\n');
    expect(src).not.toMatch(/Math\.random|crypto\.getRandom|randomUUID|Date\.now|new Date/);
  });
  it('the look is shown as plain description and never as a rarity', () => {
    const label = variantLabel(variantFor('sss-phoenix', 3));
    expect(label).toMatch(/aura/);
    for (const v of [...PATTERNS.map((x) => x.name), ...AURAS.map((x) => x.name)]) expect(v.toLowerCase()).not.toMatch(/rare|epic|legend|mythic|common|lucky/);
    const bad = structuredClone(cfg); bad.ranks[0].species[0].note = 'rare variant';
    expect(validateConfig(bad).join()).toMatch(/forbidden phrase/);
  });
  it('the card image is a deterministic SVG that embeds the look (pattern, aura colour, hue, number)', () => {
    const r = cfg.ranks[7]; const sp = r.species[0]; const key = cmKey(r.id, sp.id);
    const v = variantFor(key, 7);
    const svg = variantCardSvg({ variant: v, rank: r, href: 'x.webp', supply: 50 });
    expect(svg).toBe(variantCardSvg({ variant: v, rank: r, href: 'x.webp', supply: 50 }));
    expect(svg).toContain(v.aura.color);
    expect(svg).toContain(`values="${v.hue}"`);
    expect(svg).toContain('No. 07');
    expect(variantCardSvg({ variant: variantFor(key, 8), rank: r, href: 'x.webp', supply: 50 })).not.toBe(svg);
  });
  it('16 species have their own illustration file, all different', () => {
    const files = species.map(({ key }) => fs.readFileSync(path.join(__dirname, '../web/public/art/base', `${key}.webp`)));
    expect(new Set(files.map((b) => b.toString('base64'))).size).toBe(16);
    for (const f of files) expect(f.length).toBeGreaterThan(20_000);
  });
});

describe('box art', () => {
  it('each rank has its own box', () => {
    expect(new Set(cfg.ranks.map((r) => boxSvg(r))).size).toBe(8);
  });
  it('100% refund: both wallets must be held until launch (config rejects otherwise)', () => {
    expect(cfg.refund.refundPct).toBe(100);
    expect(cfg.refund.marketingHeldUntilLaunch).toBe(true);
    expect(cfg.refund.liquidityHeldUntilLaunch).toBe(true);
    const a = structuredClone(cfg); a.refund.marketingHeldUntilLaunch = false;
    expect(validateConfig(a).join()).toMatch(/100% refund/);
    const b = structuredClone(cfg); delete b.refund.liquidityHeldUntilLaunch;
    expect(validateConfig(b).join()).toMatch(/100% refund/);
  });
});
