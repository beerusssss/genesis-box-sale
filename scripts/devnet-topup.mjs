// Free devnet top-up: asks the public 0tx faucet for 0.1 devnet SOL for a FRESH throw-away address,
// then sweeps it into the authority. Keys stay in .secrets/ (gitignored); nothing secret is printed.
import { Keypair, Connection, SystemProgram, Transaction, PublicKey } from '@solana/web3.js';
import { loadOrCreateKeypair } from './lib/keys.mjs';
const RPC = 'https://api.devnet.solana.com';
const conn = new Connection(RPC, 'confirmed');
const authority = loadOrCreateKeypair('devnet', 'authority');
const name = `faucet-${Date.now()}`;
const tmp = loadOrCreateKeypair('devnet', name);
const r = await fetch('https://0tx.io/drip/v1/sol', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ devnet_address: tmp.publicKey.toBase58() }) });
const j = await r.json();
console.log('drip response:', JSON.stringify(j).slice(0, 200));
let bal = 0;
for (let i = 0; i < 20 && bal === 0; i++) { await new Promise((s) => setTimeout(s, 2000)); bal = await conn.getBalance(tmp.publicKey); }
console.log('fresh address balance (lamports):', bal);
if (bal > 5000) {
  const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: tmp.publicKey, toPubkey: authority.publicKey, lamports: bal - 5000 }));
  const sig = await conn.sendTransaction(tx, [tmp]);
  await conn.confirmTransaction(sig, 'confirmed');
  console.log('swept to authority:', bal - 5000, 'lamports');
}
console.log('authority balance (lamports):', await conn.getBalance(authority.publicKey));
