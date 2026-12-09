// Render static site has no SPA rewrite configured via the API, so copy dist/index.html into each
// client-side route folder. Direct links and refreshes of /transparency, /faq, /terms then work.
import fs from 'node:fs';
import path from 'node:path';
const dist = path.resolve('dist');
const routes = ['transparency', 'faq', 'terms', 'minh-bach', 'hoi-dap', 'dieu-khoan'];
const index = path.join(dist, 'index.html');
if (!fs.existsSync(index)) { console.error('dist/index.html missing – run the build first'); process.exit(1); }
for (const r of routes) {
  fs.mkdirSync(path.join(dist, r), { recursive: true });
  fs.copyFileSync(index, path.join(dist, r, 'index.html'));
}
fs.copyFileSync(index, path.join(dist, '404.html'));
console.log(`SPA fallback written for: ${routes.join(', ')} (+ 404.html)`);
