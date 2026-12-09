// Closes the Candy Machines + Candy Guards of an OLD deployment file to reclaim their rent to the authority.
// Usage: node scripts/devnet-reclaim.mjs <path-to-old-deployment.json>   (devnet/localnet only)
import fs from 'node:fs';
import { publicKey, transactionBuilder } from '@metaplex-foundation/umi';
import { unwrap, deleteCandyGuard, deleteCandyMachine } from '@metaplex-foundation/mpl-core-candy-machine';
import { loadOrCreateKeypair } from './lib/keys.mjs';
import { makeUmi } from './lib/deploy.mjs';
import { usePlugins } from '../shared/chain.js';

const dep = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
if (dep.cluster === 'mainnet-beta') throw new Error('Refusing to run on mainnet.');
const authority = loadOrCreateKeypair(dep.cluster, 'authority', { create: false });
const umi = usePlugins(makeUmi(dep.cluster === 'devnet' ? 'https://api.devnet.solana.com' : 'http://127.0.0.1:8899', authority.secretKey));
const bal = async () => BigInt((await umi.rpc.getBalance(umi.identity.publicKey)).basisPoints);
const before = await bal();
let n = 0;
for (const [key, m] of Object.entries(dep.machines)) {
  const cm = publicKey(m.candyMachine), cg = publicKey(m.candyGuard);
  try {
    const exists = await umi.rpc.getAccount(cm);
    if (!exists.exists) { console.log('gone already', key); continue; }
    await transactionBuilder()
      .add(unwrap(umi, { candyMachine: cm, candyGuard: cg }))
      .add(deleteCandyGuard(umi, { candyGuard: cg }))
      .add(deleteCandyMachine(umi, { candyMachine: cm }))
      .sendAndConfirm(umi, { confirm: { commitment: 'confirmed' } });
    n++; console.log('closed', key);
  } catch (e) { console.log('could not close', key, String(e.message || e).slice(0, 160)); }
}
console.log(`closed ${n} machines, reclaimed ${Number((await bal()) - before) / 1e9} SOL`);
