const fs = require('fs');
const path = require('path');
const root = process.env.PUBLIC_SITE_ROOT ? path.resolve(process.env.PUBLIC_SITE_ROOT) : path.resolve(__dirname, '..');
const library = path.join(root, 'data/product-library');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const manifest = read(path.join(library, 'latest-manifest.json'));
const privateText = /\/Users\/|file:\/\/|\.html\.gz|raw_snapshot/;
if (!manifest.updatedAt) throw Error('Missing update date');
let total = 0;
for (const [brandKey, brand] of Object.entries(manifest.brands)) {
  const index = read(path.join(library, brand.index));
  if (index.brandKey !== brandKey || index.products.length !== brand.count) throw Error(`Bad brand index: ${brandKey}`);
  const domain = brandKey === 'cozeware' ? 'www.cozeware.com' : 'www.oedro.com';
  const files = {};
  for (const entry of index.products) {
    files[entry.file] ||= read(path.join(root, entry.file)).products;
    const product = files[entry.file].find(item => item.id === entry.id && item.url === entry.url);
    if (!product) throw Error(`Index points to a missing record ${brandKey}:${entry.id}`);
    if (new URL(product.url).hostname !== domain || !product.capturedAt) throw Error(`Bad provenance ${entry.id}`);
    total++;
  }
  if (privateText.test(JSON.stringify(index))) throw Error(`Private data in index ${brandKey}`);
}
if (!manifest.brands.oedro || !manifest.brands.cozeware) throw Error('Both brands must exist');
const summaries = read(path.join(library, 'brand-summaries/manifest.json'));
for (const [family, document] of Object.entries(summaries.documents)) {
  const bytes = fs.readFileSync(path.join(library, document.file));
  if (bytes.length !== document.byteSize || privateText.test(bytes.toString('utf8'))) throw Error(`Bad summary ${family}`);
}
console.log(`Public product facts passed: ${total} records; updated ${manifest.updatedAt}`);
