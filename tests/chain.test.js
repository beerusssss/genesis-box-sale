// @vitest-environment node
// Kiểm thử on-chain trên solana-test-validator local (cổng 18899) với chính các chương trình Metaplex thật
// (Core, Core Candy Machine, Core Candy Guard dump từ devnet).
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

const RPC = 'http://127.0.0.1:18899';
const SOL = 1_000_000_000n;
// Bảng giá viết tay, độc lập với config, để bắt lỗi lệch giá.
const EXPECTED_PRICES = { e: '0.1', d: '0.2', c: '0.5', b: '1', a: '2', s: '5', ss: '10', sss: '20' };

const cfg = loadConfig();
let validator, server, tmp, dep, base;
const wallets = {}; // nhãn -> {kp, umi}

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
  // máy chủ tĩnh phục vụ metadata để test đọc lại URI trên chuỗi
  const pub = path.join(tmp, 'public');
  server = http.createServer((req, res) => {
    const f = path.join(pub, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(pub) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  await generate({ baseUrl: base, outDir: pub, cfg });

  const authority = Keypair.generate();
  const umi = makeUmi(RPC, authority.secretKey);
  await umi.rpc.airdrop(umi.identity.publicKey, { basisPoints: 500n * SOL, identifier: 'SOL', decimals: 9 });
  const liq = Keypair.generate().publicKey.toBase58();
  const mkt = Keypair.generate().publicKey.toBase58();
  // Cả 8 hạng, mỗi loài 2 box (riêng hạng E: 4 box để thử giới hạn 2/ví)
  dep = await deploySale({ umi, cfg, liquidityWallet: liq, marketingWallet: mkt, baseUrl: base, itemsPerSpecies: { e: 4, d: 2, c: 2, b: 2, a: 2, s: 2, ss: 2, sss: 2 }, log: () => {} });
}, 240_000);

afterAll(() => {
  validator?.kill();
  server?.close();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

describe('cấu hình khớp bảng giá chốt', () => {
  it('8 hạng, đúng giá SOL', () => {
    expect(cfg.ranks.map((r) => r.id)).toEqual(Object.keys(EXPECTED_PRICES));
    for (const r of cfg.ranks) expect(String(r.priceSol)).toBe(EXPECTED_PRICES[r.id]);
  });
  it('máy bán on-chain khớp config (giá, chia tiền, giới hạn ví)', () => {
    for (const r of cfg.ranks) for (const sp of r.species) {
      const m = dep.machines[cmKey(r.id, sp.id)];
      const s = splitPrice(cfg, r);
      expect(BigInt(m.priceLamports)).toBe(solToLamports(EXPECTED_PRICES[r.id]));
      expect(BigInt(m.liquidityLamports) + BigInt(m.marketingLamports)).toBe(s.price);
      expect(m.limit).toBe(r.perWalletLimit);
    }
  });
});

describe('thanh toán đúng số tiền cho từng hạng, tiền vào đúng 2 ví (90/10)', () => {
  for (const r of cfg.ranks) {
    it(`Box ${r.letter}: ${EXPECTED_PRICES[r.id]} SOL`, async () => {
      const buyer = await newBuyer(`buyer-${r.id}`);
      const sp = r.species[0];
      const price = solToLamports(EXPECTED_PRICES[r.id]);
      const before = { l: await bal(buyer, dep.liquidityWallet), m: await bal(buyer, dep.marketingWallet), b: await bal(buyer, buyer.identity.publicKey) };
      const { signature, asset } = await mintBox(buyer, dep, r.id, sp.id);
      expect(signature).toBeTruthy();
      const after = { l: await bal(buyer, dep.liquidityWallet), m: await bal(buyer, dep.marketingWallet), b: await bal(buyer, buyer.identity.publicKey) };
      expect(after.l - before.l).toBe((price * 90n) / 100n); // ví thanh khoản nhận đúng 90%
      expect(after.m - before.m).toBe((price * 10n) / 100n); // ví marketing nhận đúng 10%
      expect(after.l - before.l + (after.m - before.m)).toBe(price); // tổng đúng bằng giá
      const spent = before.b - after.b;
      expect(spent).toBeGreaterThanOrEqual(price);
      expect(spent - price).toBeLessThan(SOL / 100n); // chỉ cộng phí mạng + rent của NFT (< 0.01 SOL)
      const a = await fetchAsset(buyer, publicKey(asset));
      expect(a.owner.toString()).toBe(buyer.identity.publicKey.toString());
    });
  }
});

describe('loài đã chọn được ghi trong NFT và metadata; nội dung cố định', () => {
  for (const [rid, idx] of [['e', 1], ['s', 1], ['ss', 1]]) {
    it(`hạng ${rid}, chọn loài thứ ${idx + 1}`, async () => {
      const r = cfg.ranks.find((x) => x.id === rid);
      const sp = r.species[idx];
      const buyer = await newBuyer(`pick-${rid}-${idx}`);
      const { asset } = await mintBox(buyer, dep, rid, sp.id);
      const a = await fetchAsset(buyer, publicKey(asset));
      expect(a.name.startsWith(`GBox ${r.letter} ${sp.name} #`)).toBe(true);
      expect(a.uri).toBe(`${base}/metadata/${rid}-${sp.id}.json`);
      expect(a.updateAuthority.address.toString()).toBe(dep.collection);
      const meta = await (await fetch(a.uri)).json();
      const attr = Object.fromEntries(meta.attributes.map((x) => [x.trait_type, x.value]));
      expect(attr['Rank']).toBe(r.letter);
      expect(attr['Species']).toBe(sp.name);
      expect(attr['HP']).toBe(sp.stats.hp);
      expect(attr['ATK']).toBe(sp.stats.atk);
      expect(attr['Marketplace fee discount (%)']).toBe(r.perks.marketFeeDiscountPct);
      expect(meta.properties.species).toBe(sp.id);
      expect(meta.properties.contents).toEqual(boxContents(r, sp).map((c) => ({ label: c.label, value: c.value })));
      expect(meta.image).toBe(`${base}/art/${rid}-${sp.id}.png`);
      expect((await fetch(meta.image)).status).toBe(200);
      // chọn loài khác thì metadata khác (không có ngẫu nhiên): hai box cùng loài có cùng uri
      const other = await newBuyer(`pick2-${rid}-${idx}`);
      const again = await mintBox(other, dep, rid, sp.id);
      expect((await fetchAsset(other, publicKey(again.asset))).uri).toBe(a.uri);
    });
  }
  it('collection chứa các box', async () => {
    const umi = wallets['buyer-e'].umi;
    const col = await fetchCollection(umi, publicKey(dep.collection));
    expect(col.name).toBe(cfg.project.product);
    expect(col.numMinted).toBeGreaterThan(0);
  });
});

describe('giới hạn mỗi ví', () => {
  it('hạng E: mua được 2 lần, lần thứ 3 bị từ chối; ví khác vẫn mua được', async () => {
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
    expect(await bal(w, dep.liquidityWallet)).toBe(before); // bị từ chối thì không thu tiền
    expect((await readMachines(w, dep))[cmKey(r.id, sp.id)].redeemed).toBe(redeemedBefore);
  });
  it('hạng B: giới hạn 1/ví', async () => {
    const r = cfg.ranks.find((x) => x.id === 'b');
    const w = await newBuyer('limit-b');
    await mintBox(w, dep, 'b', r.species[0].id);
    await expect(mintBox(w, dep, 'b', r.species[0].id)).rejects.toThrow(/MintLimitReached|limit/i);
  });
});

describe('giới hạn nguồn cung', () => {
  it('hết box thì không mua được nữa (SSS: 2 box/loài)', async () => {
    const r = cfg.ranks.find((x) => x.id === 'sss');
    const sp = r.species[0];
    const key = cmKey('sss', sp.id);
    let m = (await readMachines(wallets['buyer-sss'].umi, dep))[key];
    // 'buyer-sss' đã mua 1 box loài này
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
    expect(before - (await bal(w3, w3.identity.publicKey))).toBeLessThan(SOL / 1000n); // tối đa vài phí mạng, không mất 20 SOL
    // loài còn lại của hạng vẫn bán được
    await mintBox(w3, dep, 'sss', r.species[1].id).catch((e) => { throw e; });
  });
  it('tổng hạng = tổng các loài; số đã bán cộng khớp', async () => {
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

describe('không thể lách thanh toán', () => {
  it('đổi ví nhận tiền → từ chối', async () => {
    const w = await newBuyer('cheat');
    const r = cfg.ranks[0];
    const { tx } = buildMintTx(w, { ...dep, liquidityWallet: Keypair.generate().publicKey.toBase58() }, r.id, r.species[0].id);
    await expect(tx.sendAndConfirm(w)).rejects.toThrow();
  });
  it('không đủ SOL → từ chối, không đúc', async () => {
    const poor = await newBuyer('poor', 1n);
    await expect(mintBox(poor, dep, 'sss', cfg.ranks.find((x) => x.id === 'sss').species[1].id)).rejects.toThrow();
  });
  it('số dư hai ví khớp tổng số đã bán (đọc on-chain)', async () => {
    const umi = wallets['buyer-e'].umi;
    const ms = await readMachines(umi, dep);
    const s = summarize(cfg, dep, ms);
    const b = await readBalances(umi, dep);
    expect(b.liquidity).toBe(s.liquidityRaised);
    expect(b.marketing).toBe(s.marketingRaised);
    expect(b.liquidity + b.marketing).toBe(s.raised);
  });
});
