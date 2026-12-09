// @vitest-environment node
// On-chain tests on a local solana-test-validator (port 18899) running the real Metaplex programs
// (Core, Core Candy Machine, Core Candy Guard, dumped from devnet).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Keypair } from '@solana/web3.js';
import { publicKey, generateSigner, some } from '@metaplex-foundation/umi';
import { fetchAsset, fetchCollection } from '@metaplex-foundation/mpl-core';
import { loadConfig } from '../scripts/lib/config-node.mjs';
import { startValidator, waitForRpc } from '../scripts/start-validator.mjs';
import { makeUmi, deploySale } from '../scripts/lib/deploy.mjs';
import { generate } from '../scripts/generate-art.mjs';
import { buildMintTx, mintBox, readMachines, readBalances, readWalletMinted, summarize } from '../shared/chain.js';
import { solToLamports, cmKey, boxContents, splitPrice } from '../shared/sale.js';
import { variantFor } from '../shared/variants.js';

const RPC = 'http://127.0.0.1:18899';
const SOL = 1_000_000_000n;
// Hand-written price table, independent of the config, to catch any price drift.
const EXPECTED_PRICES = { e: '0.1', d: '0.2', c: '0.5', b: '1', a: '2', s: '5', ss: '10', sss: '20' };

const cfg = loadConfig();
let validator, server, tmp, dep, base;
const wallets = {}; // label -> {kp, umi}

const bal = async (umi, addr) => BigInt((await umi.rpc.getBalance(publicKey(addr))).basisPoints);

async function newBuyer(label, solAmount = 200n) {
  const kp = Keypair.generate();
  const umi = makeUmi(RPC, kp.secretKey);
  await umi.rpc.airdrop(umi.identity.publicKey, { basisPoints: solAmount * SOL, identifier: 'SOL', decimals: 9 });
  wallets[label] = { kp, umi };
  return umi;
}

beforeAll(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gbox-test-'));
  validator = startValidator({ ledger: path.join(tmp, 'ledger'), rpcPort: 18899, faucetPort: 19900 });
  await waitForRpc(RPC);
  // static server that serves the metadata so the test can read back the on-chain URI
  const pub = path.join(tmp, 'public');
  server = http.createServer((req, res) => {
    const f = path.join(pub, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(pub) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const ITEMS = { e: 4, d: 2, c: 2, b: 2, a: 2, s: 2, ss: 2, sss: 2 };
  const counts = {};
  for (const r of cfg.ranks) for (const sp of r.species) counts[cmKey(r.id, sp.id)] = ITEMS[r.id];
  await generate({ baseUrl: base, outDir: pub, cfg, counts });

  const authority = Keypair.generate();
  const umi = makeUmi(RPC, authority.secretKey);
  await umi.rpc.airdrop(umi.identity.publicKey, { basisPoints: 500n * SOL, identifier: 'SOL', decimals: 9 });
  const liq = Keypair.generate().publicKey.toBase58();
  const mkt = Keypair.generate().publicKey.toBase58();
  // All 8 ranks, 2 boxes per species (rank E: 4 boxes to test the 2-per-wallet limit)
  dep = await deploySale({ umi, cfg, liquidityWallet: liq, marketingWallet: mkt, baseUrl: base, itemsPerSpecies: ITEMS, log: () => {} });
}, 240_000);

afterAll(() => {
  validator?.kill();
  server?.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

describe('config matches the confirmed price table', () => {
  it('8 ranks, exact SOL prices', () => {
    expect(cfg.ranks.map((r) => r.id)).toEqual(Object.keys(EXPECTED_PRICES));
    for (const r of cfg.ranks) expect(String(r.priceSol)).toBe(EXPECTED_PRICES[r.id]);
  });
  it('on-chain machines match the config (price, split, wallet limit)', () => {
    for (const r of cfg.ranks) for (const sp of r.species) {
      const m = dep.machines[cmKey(r.id, sp.id)];
      const s = splitPrice(cfg, r);
      expect(BigInt(m.priceLamports)).toBe(solToLamports(EXPECTED_PRICES[r.id]));
      expect(BigInt(m.liquidityLamports) + BigInt(m.marketingLamports)).toBe(s.price);
      expect(m.limit).toBe(r.perWalletLimit);
    }
  });
});

describe('correct payment per rank, money lands in the 2 wallets (90/10)', () => {
  for (const r of cfg.ranks) {
    it(`Box ${r.letter}: ${EXPECTED_PRICES[r.id]} SOL`, async () => {
      const buyer = await newBuyer(`buyer-${r.id}`);
      const sp = r.species[0];
      const price = solToLamports(EXPECTED_PRICES[r.id]);
      const before = { l: await bal(buyer, dep.liquidityWallet), m: await bal(buyer, dep.marketingWallet), b: await bal(buyer, buyer.identity.publicKey) };
      const { signature, asset } = await mintBox(buyer, dep, r.id, sp.id);
      expect(signature).toBeTruthy();
      const after = { l: await bal(buyer, dep.liquidityWallet), m: await bal(buyer, dep.marketingWallet), b: await bal(buyer, buyer.identity.publicKey) };
      expect(after.l - before.l).toBe((price * 90n) / 100n); // liquidity wallet receives exactly 90%
      expect(after.m - before.m).toBe((price * 10n) / 100n); // marketing wallet receives exactly 10%
      expect(after.l - before.l + (after.m - before.m)).toBe(price); // total equals the price
      const spent = before.b - after.b;
      expect(spent).toBeGreaterThanOrEqual(price);
      expect(spent - price).toBeLessThan(SOL / 100n); // only network fee + NFT rent on top (< 0.01 SOL)
      const a = await fetchAsset(buyer, publicKey(asset));
      expect(a.owner.toString()).toBe(buyer.identity.publicKey.toString());
    });
  }
});

describe('the chosen species and the box look are recorded in the NFT and its metadata; contents are fixed', () => {
  for (const [rid, idx] of [['e', 1], ['s', 1], ['ss', 1]]) {
    it(`rank ${rid}, species #${idx + 1}`, async () => {
      const r = cfg.ranks.find((x) => x.id === rid);
      const sp = r.species[idx];
      const key = cmKey(rid, sp.id);
      const buyer = await newBuyer(`pick-${rid}-${idx}`);
      const { asset, serial } = await mintBox(buyer, dep, rid, sp.id);
      expect(serial).toBe(1); // first box of this machine
      const a = await fetchAsset(buyer, publicKey(asset));
      expect(a.name).toBe(`GBox ${r.letter} ${sp.name} #1`);
      expect(a.uri).toBe(`${base}/metadata/${key}/1.json`);
      expect(a.updateAuthority.address.toString()).toBe(dep.collection);
      const meta = await (await fetch(a.uri)).json();
      const attr = Object.fromEntries(meta.attributes.map((x) => [x.trait_type, x.value]));
      expect(attr['Rank']).toBe(r.letter);
      expect(attr['Species']).toBe(sp.name);
      expect(attr['HP']).toBe(sp.stats.hp);
      expect(attr['ATK']).toBe(sp.stats.atk);
      expect(attr['Marketplace fee discount (%)']).toBe(r.perks.marketFeeDiscountPct);
      expect(attr['Box number']).toBe(1);
      const v = variantFor(key, 1); // the look is the pure function of (species, box number)
      expect(attr['Look: pattern']).toBe(v.pattern.name);
      expect(attr['Look: aura']).toBe(v.aura.name);
      expect(attr['Look: hue shift (°)']).toBe(v.hue);
      expect(meta.properties.species).toBe(sp.id);
      expect(meta.properties.contents).toEqual(boxContents(r, sp).map((c) => ({ label: c.label, value: c.value })));
      expect(meta.image).toBe(`${base}/art/nft/${key}/1.jpg`);
      const img = await fetch(meta.image);
      expect(img.status).toBe(200);
      expect(img.headers.get('content-type') ?? 'image/jpeg').toMatch(/image|octet|jpeg/);
      // same species, next buyer: box #2 → its own metadata URL, same contents, a DIFFERENT look
      const other = await newBuyer(`pick2-${rid}-${idx}`);
      const again = await mintBox(other, dep, rid, sp.id);
      expect(again.serial).toBe(2);
      const a2 = await fetchAsset(other, publicKey(again.asset));
      expect(a2.name).toBe(`GBox ${r.letter} ${sp.name} #2`);
      expect(a2.uri).toBe(`${base}/metadata/${key}/2.json`);
      const meta2 = await (await fetch(a2.uri)).json();
      const v2 = variantFor(key, 2);
      const lookOf = (m) => m.attributes.filter((x) => x.trait_type.startsWith('Look:')).map((x) => x.value).join('|');
      expect(lookOf(meta2)).not.toBe(lookOf(meta));
      expect(`${v2.pattern.name}|${v2.aura.name}`).toBe(`${meta2.attributes.find((x) => x.trait_type === 'Look: pattern').value}|${meta2.attributes.find((x) => x.trait_type === 'Look: aura').value}`);
      expect(meta2.properties.contents).toEqual(meta.properties.contents); // contents identical, only the look differs
    });
  }
  it('the next box number is readable before paying (machine redeemed count + 1)', async () => {
    const r = cfg.ranks.find((x) => x.id === 'd');
    const sp = r.species[0];
    const w = await newBuyer('next-d');
    const before = (await readMachines(w, dep))[cmKey('d', sp.id)];
    const { serial } = await mintBox(w, dep, 'd', sp.id);
    expect(serial).toBe(before.redeemed + 1);
  });
  it('the collection contains the boxes', async () => {
    const umi = wallets['buyer-e'].umi;
    const col = await fetchCollection(umi, publicKey(dep.collection));
    expect(col.name).toBe(cfg.project.product);
    expect(col.numMinted).toBeGreaterThan(0);
  });
});

describe('per-wallet limit', () => {
  it('rank E: 2 purchases allowed, the 3rd is rejected; another wallet can still buy', async () => {
    const r = cfg.ranks[0];
    expect(r.perWalletLimit).toBe(2);
    const sp = r.species[0];
    const w = await newBuyer('limit-e');
    await mintBox(w, dep, r.id, sp.id);
    expect(await readWalletMinted(w, dep, r.id, sp.id, w.identity.publicKey)).toBe(1);
    await mintBox(w, dep, r.id, sp.id);
    expect(await readWalletMinted(w, dep, r.id, sp.id, w.identity.publicKey)).toBe(2);
    const before = await bal(w, dep.liquidityWallet);
    const redeemedBefore = (await readMachines(w, dep))[cmKey(r.id, sp.id)].redeemed;
    await expect(mintBox(w, dep, r.id, sp.id)).rejects.toThrow(/MintLimitReached|limit/i);
    expect(await bal(w, dep.liquidityWallet)).toBe(before); // a rejected purchase takes no money
    expect((await readMachines(w, dep))[cmKey(r.id, sp.id)].redeemed).toBe(redeemedBefore);
  });
  it('rank B: limit 1 per wallet', async () => {
    const r = cfg.ranks.find((x) => x.id === 'b');
    const w = await newBuyer('limit-b');
    await mintBox(w, dep, 'b', r.species[0].id);
    await expect(mintBox(w, dep, 'b', r.species[0].id)).rejects.toThrow(/MintLimitReached|limit/i);
  });
});

describe('supply cap', () => {
  it('no more boxes once sold out (SSS: 2 boxes per species)', async () => {
    const r = cfg.ranks.find((x) => x.id === 'sss');
    const sp = r.species[0];
    const key = cmKey('sss', sp.id);
    let m = (await readMachines(wallets['buyer-sss'].umi, dep))[key];
    // 'buyer-sss' already bought 1 box of this species
    expect(m).toMatchObject({ total: 2, redeemed: 1, remaining: 1 });
    const w2 = await newBuyer('sss-2');
    await mintBox(w2, dep, 'sss', sp.id);
    m = (await readMachines(w2, dep))[key];
    expect(m).toMatchObject({ redeemed: 2, remaining: 0 });
    const w3 = await newBuyer('sss-3');
    const before = await bal(w3, w3.identity.publicKey);
    const liqBefore = await bal(w3, dep.liquidityWallet);
    await expect(mintBox(w3, dep, 'sss', sp.id)).rejects.toThrow(/empty|sold|CandyMachineEmpty|MissingRemaining/i);
    expect(await bal(w3, dep.liquidityWallet)).toBe(liqBefore);
    expect(before - (await bal(w3, w3.identity.publicKey))).toBeLessThan(SOL / 1000n); // at most a few network fees, not 20 SOL
    // the other species of the rank can still be sold
    await mintBox(w3, dep, 'sss', r.species[1].id).catch((e) => { throw e; });
  });
  it('rank total = sum of its species; sold counts add up', async () => {
    const umi = wallets['buyer-e'].umi;
    const ms = await readMachines(umi, dep);
    const s = summarize(cfg, dep, ms);
    for (const r of cfg.ranks) {
      const sum = r.species.reduce((a, sp) => a + ms[cmKey(r.id, sp.id)].total, 0);
      expect(s.ranks[r.id].total).toBe(sum);
      expect(s.ranks[r.id].remaining).toBe(s.ranks[r.id].total - s.ranks[r.id].redeemed);
    }
  });
});

describe('payment cannot be bypassed', () => {
  it('changing the receiving wallet → rejected', async () => {
    const w = await newBuyer('cheat');
    const r = cfg.ranks[0];
    const { tx } = buildMintTx(w, { ...dep, liquidityWallet: Keypair.generate().publicKey.toBase58() }, r.id, r.species[0].id);
    await expect(tx.sendAndConfirm(w)).rejects.toThrow();
  });
  it('not enough SOL → rejected, nothing minted', async () => {
    const poor = await newBuyer('poor', 1n);
    await expect(mintBox(poor, dep, 'sss', cfg.ranks.find((x) => x.id === 'sss').species[1].id)).rejects.toThrow();
  });
  it('both wallet balances match the total sold (read on-chain)', async () => {
    const umi = wallets['buyer-e'].umi;
    const ms = await readMachines(umi, dep);
    const s = summarize(cfg, dep, ms);
    const b = await readBalances(umi, dep);
    expect(b.liquidity).toBe(s.liquidityRaised);
    expect(b.marketing).toBe(s.marketingRaised);
    expect(b.liquidity + b.marketing).toBe(s.raised);
  });
});
