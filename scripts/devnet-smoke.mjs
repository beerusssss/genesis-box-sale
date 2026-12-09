// Test purchase on devnet with a test wallet (.secrets/<cluster>/test-buyer.json); checks the amounts landing in both wallets.
// Usage: node scripts/devnet-smoke.mjs --cluster devnet --boxes e:stone-mouse,d:blue-fox
import fs from 'node:fs';
import path from 'node:path';
import { publicKey, sol, transactionBuilder } from '@metaplex-foundation/umi';
import { transferSol } from '@metaplex-foundation/mpl-toolbox';
import { fetchAsset } from '@metaplex-foundation/mpl-core';
import { loadConfig, ROOT } from './lib/config-node.mjs';
import { loadOrCreateKeypair } from './lib/keys.mjs';
import { makeUmi, ensureWalletFunded } from './lib/deploy.mjs';
import { mintBox } from '../shared/chain.js';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const cluster = arg('cluster', 'devnet');
const dep = JSON.parse(fs.readFileSync(path.join(ROOT, 'deployments', `${cluster}.json`), 'utf8'));
const rpc = process.env.RPC_URL || { localnet: 'http://127.0.0.1:8899', devnet: 'https://api.devnet.solana.com' }[cluster];
const boxes = (arg('boxes', 'e:stone-mouse')).split(',').map((s) => s.split(':'));
const fund = BigInt(Math.round(Number(arg('fund', '0.03')) * 1e9));

const authority = makeUmi(rpc, loadOrCreateKeypair(cluster, 'authority').secretKey);
const buyerKp = loadOrCreateKeypair(cluster, 'test-buyer');
const buyer = makeUmi(rpc, buyerKp.secretKey);
const bal = async (a) => BigInt((await buyer.rpc.getBalance(publicKey(a))).basisPoints);
console.log(`Test buyer wallet (public): ${buyer.identity.publicKey}`);
if ((await bal(buyer.identity.publicKey)) < fund) {
  await transactionBuilder().add(transferSol(authority, { source: authority.identity, destination: buyer.identity.publicKey, amount: { basisPoints: fund, identifier: 'SOL', decimals: 9 } })).sendAndConfirm(authority);
}
await ensureWalletFunded(authority, dep.liquidityWallet);
await ensureWalletFunded(authority, dep.marketingWallet);
for (const [rankId, spId] of boxes) {
  const m = dep.machines[`${rankId}-${spId}`];
  const l0 = await bal(dep.liquidityWallet), k0 = await bal(dep.marketingWallet);
  const { signature, asset, serial } = await mintBox(buyer, dep, rankId, spId);
  const l1 = await bal(dep.liquidityWallet), k1 = await bal(dep.marketingWallet);
  const a = await fetchAsset(buyer, publicKey(asset));
  const sigB58 = (await import('bs58')).default?.encode?.(signature) ?? Buffer.from(signature).toString('hex');
  console.log(`✔ ${rankId}/${spId}: asset ${asset} · name "${a.name}" (box #${serial}) · uri ${a.uri} · liquidity wallet +${Number(l1 - l0) / 1e9} SOL (expected ${Number(m.liquidityLamports) / 1e9}) · marketing wallet +${Number(k1 - k0) / 1e9} SOL (expected ${Number(m.marketingLamports) / 1e9}) · tx ${sigB58}`);
  if (l1 - l0 !== BigInt(m.liquidityLamports) || k1 - k0 !== BigInt(m.marketingLamports)) { console.error('✗ AMOUNTS DO NOT MATCH'); process.exitCode = 1; }
}
