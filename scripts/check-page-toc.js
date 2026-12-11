#!/usr/bin/env node
// Every Hub page and every r/ review page loads the shared contents rail (page-toc.js), so long pages always get a jump list.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.env.PUBLIC_SITE_ROOT || path.join(__dirname, '..'));
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => f)
  .concat(fs.existsSync(path.join(root, 'r')) ? fs.readdirSync(path.join(root, 'r')).map((d) => `r/${d}/index.html`).filter((f) => fs.existsSync(path.join(root, f))) : []);
const missing = [];
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  if (!/<nav\b[^>]*id="nav-list"/.test(html) && !page.startsWith('r/')) continue;
  if (!/page-toc\.js/.test(html)) missing.push(page);
}
if (missing.length) {
  console.error('Pages without page-toc.js (add <script src="…/page-toc.js" defer></script> before </body>):\n  ' + missing.join('\n  '));
  process.exit(1);
}
console.log(`page-toc.js present on ${pages.length} pages checked.`);
