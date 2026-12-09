// Chạy solana-test-validator với 3 chương trình Metaplex (dump từ devnet, nằm ở programs/).
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { ROOT } from './lib/config-node.mjs';

export const PROGRAMS = {
  CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d: 'mpl_core.so',
  CMACYFENjoBMHzapRXyo1JZkVS6EtaDDzkjMrmQLvr4J: 'mpl_core_candy_machine_core.so',
  CMAGAKJ67e9hRZgfC5SFTbZH8MgEmtqazKXjmkaJjWTJ: 'mpl_core_candy_guard.so',
};

export function validatorBin() {
  if (process.env.SOLANA_TEST_VALIDATOR) return process.env.SOLANA_TEST_VALIDATOR;
  const local = path.join(ROOT, '.tools/solana-release/bin/solana-test-validator');
  return fs.existsSync(local) ? local : 'solana-test-validator';
}

export function startValidator({ ledger, rpcPort = 8899, faucetPort = 9900, quiet = true } = {}) {
  const args = ['--reset', '--quiet', '--ledger', ledger, '--rpc-port', String(rpcPort), '--faucet-port', String(faucetPort), '--ticks-per-slot', '16'];
  for (const [id, so] of Object.entries(PROGRAMS)) args.push('--bpf-program', id, path.join(ROOT, 'programs', so));
  const p = spawn(validatorBin(), args, { stdio: quiet ? 'ignore' : 'inherit' });
  return p;
}

export async function waitForRpc(url, timeoutMs = 90_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' });
      const j = await r.json();
      if (j.result === 'ok') return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('solana-test-validator did not start');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ledger = path.join(ROOT, '.localnet-ledger');
  const p = startValidator({ ledger, quiet: false });
  console.log('Local validator running at http://127.0.0.1:8899 (Ctrl+C to stop)');
  process.on('SIGINT', () => { p.kill(); process.exit(0); });
}
