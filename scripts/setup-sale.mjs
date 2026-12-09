// Triển khai trang bán: sinh tranh/metadata, tạo collection + máy bán cho mọi (hạng, loài).
// Ví dụ:
//   node scripts/setup-sale.mjs --cluster localnet --fund
//   node scripts/setup-sale.mjs --cluster devnet [--ranks e,d] [--items-per-species 3]
//   LIQUIDITY_WALLET=… MARKETING_WALLET=… RPC_URL=… node scripts/setup-sale.mjs --cluster mainnet-beta
import fs from 'node:fs';
import path from 'node:path';
import { publicKey } from '@metaplex-foundation/umi';
import { loadConfig, ROOT } from './lib/config-node.mjs';
import { loadOrCreateKeypair } from './lib/keys.mjs';
import { makeUmi, deploySale, ensureWalletFunded, MIN_WALLET_LAMPORTS } from './lib/deploy.mjs';
import { generate } from './generate-art.mjs';
import { lamportsToSol } from '../shared/sale.js';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? (process.argv[i + 1]?.startsWith('--') ? true : process.argv[i + 1] ?? true) : d; };
const cluster = arg('cluster', 'devnet');
const RPCS = { localnet: 'http://127.0.0.1:8899', devnet: 'https://api.devnet.solana.com' };
const rpc = process.env.RPC_URL || RPCS[cluster];
if (!rpc) throw new Error('Mainnet needs RPC_URL (a dedicated RPC with a key).');
const isMain = cluster === 'mainnet-beta';

const cfg = loadConfig();
cfg.cluster = cluster;
// CHỈ để thử trên devnet khi ít SOL: nhân giá với hệ số (vd 0.01). Mainnet không cho phép.
const priceScale = arg('price-scale', undefined);
if (priceScale) {
  if (isMain) throw new Error('--price-scale cannot be used on mainnet.');
  for (const r of cfg.ranks) r.priceSol = Number((Number(r.priceSol) * Number(priceScale)).toFixed(9));
  console.log(`⚠ Prices scaled by ${priceScale} (testing ${cluster} only).`);
}
const baseUrl = process.env.PUBLIC_BASE_URL || 'http://localhost:5173';

const authority = loadOrCreateKeypair(cluster, 'authority');
let liq = process.env.LIQUIDITY_WALLET, mkt = process.env.MARKETING_WALLET;
if (isMain && (!liq || !mkt)) throw new Error('Mainnet: LIQUIDITY_WALLET and MARKETING_WALLET must be set (public addresses of your wallets; no keys are created automatically).');
if (!liq) liq = loadOrCreateKeypair(cluster, 'liquidity-treasury').publicKey.toBase58();
if (!mkt) mkt = loadOrCreateKeypair(cluster, 'marketing-treasury').publicKey.toBase58();

const umi = makeUmi(rpc, authority.secretKey);
console.log(`Cluster: ${cluster} · RPC: ${rpc.replace(/api-key=[^&]+/, 'api-key=***')}`);
console.log(`Admin wallet (authority, public): ${authority.publicKey.toBase58()}`);
console.log(`Liquidity wallet (90%): ${liq}\nMarketing wallet (10%): ${mkt}`);

if (arg('fund', false) && cluster === 'localnet') {
  const sig = await umi.rpc.airdrop(publicKey(authority.publicKey.toBase58()), { basisPoints: 2000n * 1_000_000_000n, identifier: 'SOL', decimals: 9 });
  console.log('Airdropped 2000 SOL (local) to the authority.');
}
const bal = BigInt((await umi.rpc.getBalance(umi.identity.publicKey)).basisPoints);
console.log(`Authority balance: ${lamportsToSol(bal)} SOL`);
if (bal === 0n) { console.error('The authority has no SOL. Fund the authority address above and rerun.'); process.exit(2); }

if (!isMain) {
  await ensureWalletFunded(umi, liq);
  await ensureWalletFunded(umi, mkt);
} else {
  for (const [n, a] of [['liquidity', liq], ['marketing', mkt]]) {
    const b = BigInt((await umi.rpc.getBalance(publicKey(a))).basisPoints);
    if (b < MIN_WALLET_LAMPORTS) console.warn(`⚠ The ${n} wallet is empty. Send at least 0.001 SOL to ${a} before opening the sale (an empty wallet cannot receive transfers below the minimum rent).`);
  }
}
// Per-box images + metadata are generated at BUILD time (scripts/use-deployment.mjs) from the same deterministic rule;
// only the local test network needs them right now.
if (cluster === 'localnet' || arg('art', false)) await generate({ baseUrl, cfg });
const outFile = path.join(ROOT, 'deployments', `${cluster}.json`);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : undefined;
const save = (d) => {
  if (priceScale) d.priceScale = Number(priceScale);
  fs.writeFileSync(outFile, JSON.stringify(d, null, 2) + '\n');
  fs.writeFileSync(path.join(ROOT, 'web/public/deployment.json'), JSON.stringify({ ...d, rpc: isMain ? undefined : rpc }, null, 2) + '\n');
};
const ipsArg = arg('items-per-species', undefined);
const onlyRanks = typeof arg('ranks', undefined) === 'string' ? arg('ranks').split(',') : undefined;
const dep = await deploySale({
  umi, cfg, liquidityWallet: liq, marketingWallet: mkt, baseUrl,
  itemsPerSpecies: ipsArg ? Number(ipsArg) : undefined, onlyRanks, existing, onProgress: save,
});
save(dep);
const left = BigInt((await umi.rpc.getBalance(umi.identity.publicKey)).basisPoints);
console.log(`Done. Used ${lamportsToSol(bal - left)} SOL in fees/rent. Wrote ${path.relative(ROOT, outFile)} and web/public/deployment.json (public addresses only).`);
