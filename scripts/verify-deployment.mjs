// Checks the chain against the config: price, receiving wallets, per-wallet limit, supply, per-box name/URI template.
// Dùng: npm run verify [-- --cluster devnet]
import fs from 'node:fs';
import path from 'node:path';
import { publicKey } from '@metaplex-foundation/umi';
import { fetchCandyMachine, fetchCandyGuard } from '@metaplex-foundation/mpl-core-candy-machine';
import { fetchCollection } from '@metaplex-foundation/mpl-core';
import { loadConfig, ROOT } from './lib/config-node.mjs';
import { makeUmi } from './lib/deploy.mjs';
import { cmKey, splitPrice, supplyPerSpecies, namePrefix, ID_TOKEN } from '../shared/sale.js';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const cfg = loadConfig();
const cluster = arg('cluster', cfg.cluster);
const dep = JSON.parse(fs.readFileSync(path.join(ROOT, 'deployments', `${cluster}.json`), 'utf8'));
const RPCS = { localnet: 'http://127.0.0.1:8899', devnet: 'https://api.devnet.solana.com' };
const rpc = process.env.RPC_URL || RPCS[cluster];
const umi = makeUmi(rpc);
const scale = dep.priceScale ?? 1;

let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('  ✗', msg); } };
if (!dep.publicBaseUrl) throw new Error('deployment has no publicBaseUrl');
const col = await fetchCollection(umi, publicKey(dep.collection));
console.log(`Collection ${dep.collection}: "${col.name}", minted ${col.numMinted}`);
for (const r of cfg.ranks) for (const sp of r.species) {
  const key = cmKey(r.id, sp.id);
  const m = dep.machines[key];
  if (!m) { console.log(`- ${key}: not deployed`); continue; }
  const scaled = { ...r, priceSol: Number((r.priceSol * scale).toFixed(9)) };
  const exp = splitPrice(cfg, scaled);
  const cm = await fetchCandyMachine(umi, publicKey(m.candyMachine));
  const cg = await fetchCandyGuard(umi, publicKey(m.candyGuard));
  const before = bad;
  check(Number(cm.data.itemsAvailable) === (dep.machines[key].itemsAvailable), `${key}: itemsAvailable`);
  const hs = cm.data.hiddenSettings;
  check(hs.__option === 'Some' && hs.value.name === `${namePrefix(r, sp)}${ID_TOKEN}`, `${key}: on-chain name template`);
  check(hs.__option === 'Some' && hs.value.uri === `${dep.publicBaseUrl.replace(/\/$/, '')}/metadata/${key}/${ID_TOKEN}.json`, `${key}: on-chain metadata URI template`);
  const g = cg.guards;
  check(g.solPayment.__option === 'Some' && BigInt(g.solPayment.value.lamports.basisPoints) === exp.liquidity, `${key}: liquidity price share`);
  check(g.solPayment.value.destination.toString() === dep.liquidityWallet, `${key}: liquidity wallet`);
  check(g.solFixedFee.__option === 'Some' && BigInt(g.solFixedFee.value.lamports.basisPoints) === exp.marketing, `${key}: marketing share`);
  check(g.solFixedFee.value.destination.toString() === dep.marketingWallet, `${key}: marketing wallet`);
  check(g.mintLimit.__option === 'Some' && g.mintLimit.value.limit === r.perWalletLimit, `${key}: per-wallet limit`);
  if (scale === 1) check(Number(cm.data.itemsAvailable) === supplyPerSpecies(r), `${key}: supply differs from config`);
  console.log(`${bad === before ? '✔' : '✗'} ${key}: ${cm.data.itemsAvailable} boxes, sold ${cm.itemsRedeemed}, price ${Number(exp.price) / 1e9} SOL (${Number(exp.liquidity) / 1e9} + ${Number(exp.marketing) / 1e9})`);
}
if (scale !== 1) console.log(`(Test deployment: prices scaled by ${scale}.)`);
console.log(bad ? `\n${bad} errors.` : '\nEverything matches the config.');
process.exit(bad ? 1 : 0);
