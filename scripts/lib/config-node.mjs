import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const loadConfig = (file = path.join(ROOT, 'config/sale.config.json')) => JSON.parse(fs.readFileSync(file, 'utf8'));
