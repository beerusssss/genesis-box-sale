// @vitest-environment node
import { describe, it, expect } from 'vitest';
import cfg from '../config/sale.config.json';
import { validateConfig, solToLamports, lamportsToSol, totalSupply, maxRaisedLamports, splitPrice, phaseAmounts, supplyPerSpecies, boxContents, buildMetadata, namePrefix } from '../shared/sale.js';
import { creatureSvg, boxSvg } from '../shared/art.js';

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
      expect(new TextEncoder().encode(namePrefix(r, sp)).length + String(supplyPerSpecies(r)).length).toBeLessThanOrEqual(32);
    }
  });
  it('config rejects allocation ≠ 100% and phase schedule ≠ 100%', () => {
    const a = structuredClone(cfg); a.allocation.marketingPct = 15;
    expect(validateConfig(a).join()).toMatch(/100%/);
    const b = structuredClone(cfg); b.liquidity.phases[0].pct = 50;
    expect(validateConfig(b).join()).toMatch(/phases/);
  });
  it('metadata of each (rank, species) records the right rank/species/stats and fixed contents', () => {
    for (const r of cfg.ranks) for (const sp of r.species) {
      const m = buildMetadata(cfg, r, sp, 'https://x.test');
      const at = Object.fromEntries(m.attributes.map((a) => [a.trait_type, a.value]));
      expect(at['Rank']).toBe(r.letter);
      expect(at['Species']).toBe(sp.name);
      expect(at['HP']).toBe(sp.stats.hp);
      expect(m.properties.contents.length).toBe(boxContents(r, sp).length);
      expect(JSON.stringify(m).toLowerCase()).not.toMatch(/mystery|rarity roll|loot box/);
    }
  });
});

describe('tranh placeholder', () => {
  it('deterministic (same input → same image) and higher ranks are fancier', () => {
    const size = (r) => creatureSvg(r, r.species[0]).length;
    for (const r of cfg.ranks) expect(creatureSvg(r, r.species[0])).toBe(creatureSvg(r, r.species[0]));
    const sizes = cfg.ranks.map(size);
    expect(sizes[7]).toBeGreaterThan(sizes[0] * 1.5);
    expect(sizes[5]).toBeGreaterThan(sizes[2]);
    // decoration (element count) increases with rank
    const count = (r) => (creatureSvg(r, r.species[0]).match(/<(path|circle|rect|ellipse)/g) || []).length;
    expect(count(cfg.ranks[7])).toBeGreaterThan(count(cfg.ranks[4]));
    expect(count(cfg.ranks[4])).toBeGreaterThan(count(cfg.ranks[0]));
  });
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
