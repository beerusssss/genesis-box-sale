// Quản lý keypair: chỉ lưu trong .secrets/<cluster>/ (đã gitignore). KHÔNG BAO GIỜ in khoá bí mật.
import fs from 'node:fs';
import path from 'node:path';
import { generateKeyPairSync } from 'node:crypto';
import { Keypair } from '@solana/web3.js';
import { ROOT } from './config-node.mjs';

export const secretsDir = (cluster) => path.join(ROOT, '.secrets', cluster);

export function loadOrCreateKeypair(cluster, name, { create = true } = {}) {
  const dir = secretsDir(cluster);
  const file = path.join(dir, `${name}.json`);
  if (fs.existsSync(file)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, 'utf8'))));
  if (!create) return null;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const kp = Keypair.generate();
  fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
  return kp;
}
