// Page rendering shared by the build command and the browser editor, so both produce the same files.
import { validateCollections, validateEditorial, bodyImages } from './validate.mjs';
import { selectEditorial, publicationMetadata } from './editorial.mjs';
import { shell, blogPage, faqPage, articlePage, notFoundPage, derivedImages, ogImage, truckImage } from './templates.mjs';

/** The card for one product link: from its own fields, or from content/products.json. */
export function productFor(link, catalog) {
  if (!link.image) return catalog.get(link.url);
  return { kind: 'product', available: true, name: link.title, url: link.url, image: link.image, sku: link.sku, price: link.price, width: 600, height: 600 };
}

export function renderSite({ articles: sourceArticles, faqs: sourceFaqs, config, store, products: catalog, provenance, designAssets, mode, origin, base }) {
const allArticles = structuredClone(sourceArticles);
const allFaqs = structuredClone(sourceFaqs);
const catalogByUrl = new Map(catalog.map(item => [item.url, item]));
for (const article of allArticles) for (const link of article.productLinks || []) if (!link.image && !catalogByUrl.has(link.url)) throw new Error(`Product link missing from content/products.json: ${article.slug} -> ${link.url}`);
const productsFor = article => (article.productLinks || []).map(link => productFor(link, catalogByUrl)).filter(item => item.available);
validateCollections(allArticles, allFaqs);
validateEditorial(config, allArticles);
const selected = selectEditorial(allArticles, allFaqs, config, mode);
const {articles, faqs, footerArticles} = selected;
for (const article of articles) if (!provenance.some(item => item.src === article.cover.src)) throw new Error(`Missing cover provenance: ${article.slug}`);
if (!Array.isArray(designAssets.files) || designAssets.files.some(path => !/^assets\/[a-zA-Z0-9_-]+\.(?:svg|png|jpg|jpeg|webp|woff2|ttf|txt)$/.test(path))) throw new Error('Design asset manifest contains an unsafe public path.');
for (const article of articles) for (const src of bodyImages(article.bodyHtml)) if (!provenance.some(item => item.src === src)) throw new Error(`Missing body image provenance: ${article.slug} -> ${src}`);
const publicAssets = new Set(['assets/logo.png', 'assets/bed-measurement.svg', 'assets/fitment-decision.svg', ...articles.flatMap(article => [article.cover, ...(article.featureImage ? [article.featureImage] : [])].flatMap(derivedImages)), ...articles.flatMap(article => bodyImages(article.bodyHtml)), ...selected.vehicles.map(v=>truckImage(v.image)), ...articles.flatMap(article => productsFor(article).map(item => item.image).filter(src => !src.startsWith('https://'))), ...designAssets.files]);
for (const article of articles) {
  if (article.slug === 'how-to-measure-truck-bed-for-tonneau-cover') {
    article.bodyHtml = article.bodyHtml.replace('<h2 id="measure-the-bed">', '<span id="measure-between-the-two-inside-faces"></span><h2 id="measure-the-bed">');
    article.bodyHtml = article.bodyHtml.replace('<h2 id="understand-size-labels">', '<figure class="article-diagram"><img src="assets/bed-measurement.svg" alt="Top view of a truck bed with a straight measurement arrow from A at the front wall to B at the closed tailgate" width="360" height="360" loading="lazy"><figcaption>A: Inside front wall (bulkhead). B: Inside of closed tailgate. Top view, not to scale. Follow the selected cover instructions for mounting measurements.</figcaption></figure><h2 id="understand-size-labels">');
  }
  if (article.slug === 'ford-f150-accessory-fitment-guide') {
    let headings = 0;
    article.bodyHtml = article.bodyHtml.replace(/<h2 /g, match => ++headings === 2 ? '<figure class="article-diagram"><img src="assets/fitment-decision.svg" alt="Check vehicle, configuration, exact product, instructions and exclusions" width="360" height="340" loading="lazy"><figcaption>Resolve any mismatch before ordering. The sections below explain the cab, bed, seating and storage details for each accessory.</figcaption></figure>' + match : match);
  }
}
const absolute = path => new URL(base + path, origin).href;
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jsonLD = value => JSON.stringify(value).replace(/</g,'\\u003c');
function head(page, path, article) {
  const image = absolute(ogImage(article?.cover || selected.lead.featureImage || selected.lead.cover));
  const graph = [{ '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement:[
    { '@type':'ListItem', position:1, name:'OEDRO', item:'https://www.oedro.com/' },
    { '@type':'ListItem', position:2, name:article ? 'Blog' : path === 'faq.html' ? 'FAQ' : 'Blog', item:absolute(article ? 'blog.html' : path) },
    ...(article ? [{ '@type':'ListItem', position:3, name:article.title, item:absolute(path) }] : [])
  ] }];
  if (article) graph.push({'@context':'https://schema.org','@type':'BlogPosting',headline:article.title,description:article.description,url:absolute(path),mainEntityOfPage:absolute(path),image,publisher:{'@type':'Organization',name:'OEDRO',url:store.storeOrigin+'/',logo:{'@type':'ImageObject',url:absolute('assets/logo.png')}},articleSection:article.categoryLabel||article.category,...publicationMetadata(article)});
  if (path === 'faq.html') graph.push({'@context':'https://schema.org','@type':'FAQPage',url:absolute(path),mainEntity:faqs.map(faq=>({'@type':'Question',name:faq.question,acceptedAnswer:{'@type':'Answer',text:faq.answerHtml.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()}}))});
  return `<link rel="canonical" href="${escape(absolute(path))}"><meta property="og:type" content="${article ? 'article' : 'website'}"><meta property="og:site_name" content="OEDRO"><meta property="og:title" content="${escape(page.title)}"><meta property="og:description" content="${escape(page.description)}"><meta property="og:url" content="${escape(absolute(path))}"><meta property="og:image" content="${escape(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escape(article?.cover.alt || selected.lead.cover.alt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(page.title)}"><meta name="twitter:description" content="${escape(page.description)}"><meta name="twitter:image" content="${escape(image)}"><meta name="twitter:image:alt" content="${escape(article?.cover.alt || selected.lead.cover.alt)}"><script type="application/ld+json">${jsonLD(graph)}</script>`;
}
// All local attributes use the same mount prefix; external URLs and fragments remain intact.
function mountedHTML(html) {
  return html.replace(/\b(href|src)=("[^"]*"|'[^']*')/g, (whole,key,quoted) => {
    const ref=quoted.slice(1,-1);
    if (!ref || ref.startsWith('#') || ref.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(ref)) return whole;
    return `${key}=${quoted[0]}${base}${ref.replace(/^\.\//,'')}${quoted[0]}`;
  });
}
const pages = [['blog.html', blogPage({...selected, store}), 'blog'], ['faq.html', faqPage({...selected, store}), 'faq'], ...articles.map(article => [`${article.slug}.html`, articlePage({article,relatedArticles:selected.relatedFor(article),products:productsFor(article),store}), 'blog', article])];
const rendered=pages.map(([path,page,active,article]) => [path,mountedHTML(shell({...page, active, assetPrefix:base, footerArticles, store, head:head(page,path,article)}))]);
rendered.push(['404.html',mountedHTML(shell({...notFoundPage({articles, store, assetPrefix:base}), active:'', assetPrefix:base, footerArticles, store}))]);
const files = new Map(rendered);
files.set('index.html', files.get('blog.html'));
files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(([path,,,article])=>`<url><loc>${escape(absolute(path))}</loc>${article && publicationMetadata(article).dateModified ? `<lastmod>${publicationMetadata(article).dateModified}</lastmod>` : ''}</url>`).join('')}</urlset>`);
return { files, publicAssets, routes: ['index.html', ...pages.map(([path]) => path), '404.html'], articleCount: articles.length, faqCount: faqs.length };
}

/**
 * Puts a content id into the name of every stylesheet, script and asset, so a CDN or browser cache never
 * serves an old copy. Pages and sitemap.xml keep their addresses and must not be cached.
 * ids holds the git blob id of site.js and of each asset; hash(text) returns the same id for the stylesheet.
 */
export async function versionSite({ files, publicAssets }, { css, ids, hash, origin, base }) {
  const names = new Map();
  const rename = (path, id) => {
    if (!id) throw new Error(`Missing file: public/${path}`);
    names.set(path, path.replace(/\.[a-z0-9]+$/i, ext => `.${id.slice(0, 8)}${ext}`));
  };
  for (const path of ['site.js', ...publicAssets]) rename(path, ids.get(path));
  const styles = css.replace(/url\((["']?)([^"')]+)\1\)/g, (whole, quote, ref) => names.has(ref) ? `url(${quote}${names.get(ref)}${quote})` : whole);
  rename('site.css', await hash(styles));
  const refs = new Map();
  for (const [path, versioned] of names) {
    refs.set(base + path, base + versioned);
    if (path.startsWith('assets/')) refs.set(path, versioned);   // srcset entries are relative
  }
  const literal = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keys = [...refs.keys()].sort((a, b) => b.length - a.length).map(literal).join('|');
  const pattern = new RegExp(`(["'\\s,(]|${literal(origin)})(${keys})(?=["'\\s,?#)<])`, 'g');
  const pages = new Map([...files].map(([path, text]) => [path, text.replace(pattern, (whole, before, ref) => before + refs.get(ref))]));
  return { files: pages, css: styles, names };
}
