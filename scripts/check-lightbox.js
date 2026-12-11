#!/usr/bin/env node
// Every Hub page and every r/ review page opens pictures large on the same page: it loads the shared lightbox.js
// (or the Hub's own image-viewer.js, which lightbox.js yields to).
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.env.PUBLIC_SITE_ROOT || path.join(__dirname, '..'));
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'))
  .concat(fs.existsSync(path.join(root, 'r')) ? fs.readdirSync(path.join(root, 'r')).map((d) => `r/${d}/index.html`).filter((f) => fs.existsSync(path.join(root, f))) : []);
const missing = [];
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  if (!/<nav\b[^>]*id="nav-list"/.test(html) && !page.startsWith('r/')) continue;
  if (!/lightbox\.js|image-viewer\.js/.test(html)) missing.push(page);
}
if (missing.length) {
  console.error('Pages without lightbox.js (add <script src="…/lightbox.js" defer></script> before </body>):\n  ' + missing.join('\n  '));
  process.exit(1);
}
console.log(`image lightbox present on ${pages.length} pages checked.`);
