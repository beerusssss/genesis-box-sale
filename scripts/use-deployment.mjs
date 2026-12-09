// Chép deployments/<cluster>.json (chỉ địa chỉ công khai) thành web/public/deployment.json để web đọc.
// cluster lấy từ biến môi trường CLUSTER hoặc config/sale.config.json.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig } from './lib/config-node.mjs';
import { generate } from './generate-art.mjs';

const cluster = process.env.CLUSTER || loadConfig().cluster;
const src = path.join(ROOT, 'deployments', `${cluster}.json`);
const dst = path.join(ROOT, 'web/public/deployment.json');
if (!fs.existsSync(src)) {
  console.warn(`⚠ No deployments/${cluster}.json – run: npm run setup:${cluster === 'mainnet-beta' ? 'mainnet' : cluster}`);
  process.exit(0);
}
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.copyFileSync(src, dst);
const dep = JSON.parse(fs.readFileSync(src, 'utf8'));
// Metadata trên chuỗi trỏ tới publicBaseUrl lúc setup → sinh lại đúng URL đó (kết quả xác định).
if (dep.publicBaseUrl) await generate({ baseUrl: dep.publicBaseUrl });
console.log(`web/public/deployment.json ← deployments/${cluster}.json`);
