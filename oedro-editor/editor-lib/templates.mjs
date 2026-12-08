import { publicationMetadata } from './editorial.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const categories = [ ['bed-covers', 'Bed covers'], ['running-boards', 'Running boards'], ['floor-mats', 'Floor mats'], ['bumpers', 'Bumpers'], ['ownership', 'Ownership'] ];
const href = article => `${esc(article.slug)}.html`;
const date = value => new Intl.DateTimeFormat('en-US', { month:'long', day:'numeric', year:'numeric', timeZone:'UTC' }).format(new Date(value));
const topic = article => article.categoryLabel || categories.find(([id]) => id === article.category)?.[1] || article.category;
const slugify = value => String(value).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sourceTitle = title => String(title).replace(/,\s*product \d+$/i, '');
const text = html => String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
export const readingMinutes = article => Math.max(2, Math.round(text(article.bodyHtml).split(' ').length / 220));
const stem = src => String(src).replace(/^assets\//, '').replace(/\.[a-z0-9]+$/i, '');
export const derivedImages = image => [`assets/${stem(image.src)}-640.webp`, `assets/${stem(image.src)}-1280.webp`, `assets/${stem(image.src)}-og.jpg`];
export const ogImage = image => `assets/${stem(image.src)}-og.jpg`;
export const truckImage = src => `assets/${stem(src)}-480.webp`;

function picture(image, { alt = image.alt, sizes = '(min-width: 1100px) 33vw, (min-width: 700px) 50vw, 100vw', eager = false, className = '' } = {}) {
  const base = stem(image.src);
  return `<img class="${className}" src="assets/${esc(base)}-640.webp" srcset="assets/${esc(base)}-640.webp 640w, assets/${esc(base)}-1280.webp 1280w" sizes="${esc(sizes)}" alt="${esc(alt)}" width="1280" height="853"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
}

const paths = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  shipping: '<path d="M3 6.5h11v9H3zM14 9.5h3.6l3.4 3.4v2.6h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  returns: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4.5v4.1h4.1"/><path d="M9.5 12.5h5"/>',
  fitment: '<path d="M12 3 4 7v10l8 4 8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/>',
  warranty: '<path d="M12 3 5 6v5.5c0 4.4 3 8.1 7 9.5 4-1.4 7-5.1 7-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4-2 1.2a11 11 0 0 0 6.3 6.3l1.2-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  facebook: '<path d="M14 8.5h2.5V5H14c-2.2 0-3.5 1.5-3.5 3.7V11H8v3.4h2.5V21H14v-6.6h2.4l.6-3.4h-3V9.2c0-.4.3-.7.7-.7z" fill="currentColor" stroke="none"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>',
  youtube: '<rect x="2.8" y="6" width="18.4" height="12.4" rx="3.5"/><path d="m10.4 9.4 4.4 2.8-4.4 2.8z" fill="currentColor"/>',
  discord: '<path d="M8.2 6.3a14 14 0 0 0-3.4 1.1C2.7 10.6 2.1 13.7 2.4 16.8a13.8 13.8 0 0 0 4.2 2.1l.9-1.4M15.8 6.3a14 14 0 0 1 3.4 1.1c2.1 3.2 2.7 6.3 2.4 9.4a13.8 13.8 0 0 1-4.2 2.1l-.9-1.4M6.8 16.6c3.4 1.6 7 1.6 10.4 0M7.2 7.8c3.1-1.2 6.5-1.2 9.6 0"/><circle cx="9" cy="12.8" r="1.3" fill="currentColor"/><circle cx="15" cy="12.8" r="1.3" fill="currentColor"/>'
};
const svg = (name, className = 'icon') => `<svg class="${className}" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name]}</svg>`;
const storeIcon = name => `<img src="assets/figma-store-${name}.svg" alt="" aria-hidden="true">`;

function header(active, store, assetPrefix) {
  const current = name => active === name ? ' aria-current="page"' : '';
  return `<div class="announce"><a href="${esc(store.announcement.url)}">${esc(store.announcement.text)}</a></div>
<header class="site-header">
  <div class="header-bar wrap">
    <button class="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-menu">${storeIcon('menu')}</button>
    <a class="brand" href="${esc(store.storeOrigin)}/"><img src="assets/figma-store-logo.svg" alt="OEDRO" width="150" height="40"></a>
    <form class="header-search" action="${esc(assetPrefix)}blog.html" method="get" role="search">
      <label class="sr-only" for="site-search">Search guides</label>
      <input id="site-search" name="q" type="search" placeholder="Search guides" autocomplete="off">
      <button type="submit" aria-label="Search guides">${svg('search')}</button>
    </form>
    <a class="vehicle-button" href="${esc(store.vehicleSelectorUrl)}">${storeIcon('vehicle')}<span>Select Your Vehicle</span></a>
    <div class="header-icons">
      <a href="${esc(store.accountUrl)}" aria-label="Account">${storeIcon('user')}</a>
      <a href="${esc(store.cartUrl)}" aria-label="Cart">${storeIcon('cart')}</a>
    </div>
  </div>
  <nav id="site-menu" class="main-nav" aria-label="Main">
    <ul class="wrap">${store.navigation.map(item => `<li><a href="${esc(item.url)}">${esc(item.label)}</a></li>`).join('')}<li><a href="blog.html"${current('blog')}>Guides</a></li><li><a href="faq.html"${current('faq')}>FAQ</a></li></ul>
  </nav>
</header>`;
}

function footer(store, footerArticles) {
  const f = store.footer;
  const list = items => `<ul>${items.map(item => `<li><a href="${esc(item.url)}">${esc(item.label)}</a></li>`).join('')}</ul>`;
  return `<footer class="site-footer">
  <div class="wrap">
    <ul class="trust">${store.trust.map(item => `<li>${svg(item.icon, 'trust-icon')}<span><strong>${esc(item.title)}</strong>${esc(item.body)}</span></li>`).join('')}</ul>
    <div class="footer-news"><h2>${esc(store.offers.newsletter.title)}</h2><a class="btn" href="${esc(store.offers.newsletter.url)}">${esc(store.offers.newsletter.cta)}</a></div>
    <div class="footer-cols">
      <div class="footer-col footer-contact"><h2>Contact Us</h2><ul>
        <li><a href="${esc(f.contact.phoneUrl)}">${svg('phone')}${esc(f.contact.phoneLabel)}</a></li>
        <li><a href="mailto:${esc(f.contact.email)}">${svg('mail')}${esc(f.contact.email)}</a></li>
        <li class="hours">${svg('clock')}<span>${f.contact.hours.map(esc).join('<br>')}</span></li></ul>
        <a class="footer-discord" href="${esc(store.offers.discord.url)}">${svg('discord')}<span><strong>${esc(store.offers.discord.title)}</strong>Join OEDRO Discord</span></a>
      </div>
      <div class="footer-col"><h2>Customer Service</h2>${list(f.customerService)}</div>
      <div class="footer-col"><h2>Information</h2>${list(f.information)}</div>
      <div class="footer-col"><h2>Guides</h2><ul><li><a href="blog.html">All guides</a></li><li><a href="faq.html">FAQ</a></li>${footerArticles.map(article => `<li><a href="${href(article)}">${esc(article.navigationLabel || article.title)}</a></li>`).join('')}</ul>
        <h2 class="follow-title">Follow Us</h2><ul class="social">${f.social.map(item => `<li><a href="${esc(item.url)}" aria-label="${esc(item.label)}">${svg(item.network)}</a></li>`).join('')}</ul></div>
    </div>
  </div>
  <div class="footer-bottom"><p class="wrap">${esc(f.copyright)}</p></div>
</footer>`;
}

export function shell({ title, description, body, active = '', head = '', assetPrefix = './', embedded = false, footerArticles = [], store }) {
  if (embedded) return `<div class="oedro-editorial">${body}</div>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#0d4d95">${head}<link rel="icon" href="${esc(assetPrefix)}assets/logo.png"><link rel="preload" href="${esc(assetPrefix)}assets/roboto-var.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${esc(assetPrefix)}site.css"><script type="module" src="${esc(assetPrefix)}site.js"></script></head><body class="oedro-editorial">
<a class="skip-link" href="#main">Skip to content</a>
${header(active, store, assetPrefix)}
<main id="main" tabindex="-1">${body}</main>
${footer(store, footerArticles)}
</body></html>`;
}

function card(article, { filter = false, sizes } = {}) {
  const search = filter ? ` data-filter-item data-category="${esc(article.category)}" data-search="${esc([article.title, article.description, topic(article), text(article.bodyHtml)].join(' ').toLowerCase())}"` : '';
  return `<article class="card"${search}>
  <div class="card-media">${picture(article.cover, { alt:'', sizes: sizes || '(max-width: 899px) 112px, (min-width: 1100px) 390px, 50vw' })}</div>
  <div class="card-copy"><p class="card-meta"><span>${esc(topic(article))}</span><span>${readingMinutes(article)} min read</span></p><h3><a href="${href(article)}">${esc(article.title)}</a></h3><p class="card-dek">${esc(article.description)}</p></div>
</article>`;
}

function discordBand(store) {
  const offer = store.offers.discord;
  return `<section class="band-discord" aria-labelledby="discord-title"><div class="wrap band-inner">${svg('discord', 'band-icon')}<div><h2 id="discord-title">${esc(offer.title)}</h2><p>${esc(offer.body)}</p></div><a class="btn btn--light" href="${esc(offer.url)}">${esc(offer.cta)}</a></div></section>`;
}

function productCard(product, { compact = false } = {}) {
  const collection = product.kind === 'collection';
  return `<a class="product${compact ? ' product--compact' : ''}" href="${esc(product.url)}"><span class="product-media"><img src="${esc(product.image)}" alt="" width="${product.width}" height="${product.height}" loading="lazy" decoding="async"></span><span class="product-copy"><span class="product-name">${esc(collection ? `OEDRO ${product.name.toLowerCase()}` : product.name)}</span>${product.price ? `<span class="product-price">${esc(product.price)}</span>` : product.sku ? `<span class="product-price" data-price-sku="${esc(product.sku)}"></span>` : ''}<span class="product-cta">${collection ? 'Shop the collection' : 'View on OEDRO'}${svg('arrow')}</span></span></a>`;
}

export function blogPage({ articles, lead = articles[0], secondary, vehicles = [], faqs = [], categoryOptions = categories, store }) {
  const image = lead.featureImage || lead.cover;
  const options = [['all', 'All'], ...categoryOptions.filter(([id]) => articles.some(article => article.category === id))];
  return {
    title:'Truck Buying, Installation & Care Guides | OEDRO Blog',
    description:'Explore practical guides to truck bed covers, running boards, floor mats and bumpers. Search by topic to plan your next project.',
    body:`<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${esc(store.storeOrigin)}/">OEDRO</a><span aria-hidden="true">/</span><span>Guides</span></nav>
  <header class="masthead"><h1>Guides</h1><p>Measure, choose, install and care for the parts on your truck.</p></header>
  <section class="feature" data-editorial-feature aria-label="Featured guide">
    <a class="feature-media" href="${href(lead)}" tabindex="-1" aria-hidden="true">${picture(image, { alt:'', sizes:'(min-width: 1100px) 720px, 100vw', eager:true })}</a>
    <div class="feature-copy">
      <p class="card-meta"><span>${esc(topic(lead))}</span><span>${readingMinutes(lead)} min read</span></p>
      <h2><a href="${href(lead)}">${esc(lead.title)}</a></h2>
      <p>${esc(lead.description)}</p>
      <a class="btn" href="${href(lead)}">${esc(lead.featuredLinkLabel || 'Read the guide')}</a>
      ${secondary ? `<p class="feature-next"><span>Next read</span><a href="${href(secondary)}">${esc(secondary.title)}</a></p>` : ''}
    </div>
  </section>
  <section class="trucks" data-editorial-feature aria-labelledby="trucks-title"><h2 id="trucks-title">Guides by truck</h2>${vehicles.length ? `<ul>${vehicles.map(({article, url, label, image}) => `<li><a href="${article ? href(article) : esc(url)}"><span class="truck-plate"><img src="${esc(truckImage(image))}" alt="" width="480" height="480" loading="lazy" decoding="async"></span><span class="truck-label">${esc(label)}</span></a></li>`).join('')}</ul>` : '<p class="trucks-empty">Guides for your truck are on the way.</p>'}</section>
  <section class="library" aria-labelledby="library-title" data-filter-root data-filter-kind="guides">
    <div class="library-head"><h2 id="library-title">All guides</h2>
      <div class="filters"><div class="chips" role="group" aria-label="Filter by topic">${options.map(([id, label], index) => `<button type="button" class="chip" data-filter="${esc(id)}" aria-pressed="${index === 0}">${esc(label)}</button>`).join('')}</div>
      <label class="field-search"><span class="sr-only">Search guides</span>${svg('search')}<input type="search" data-search-input placeholder="Search guides" autocomplete="off"></label></div>
    </div>
    <p class="sr-only" data-filter-status aria-live="polite" aria-atomic="true"></p>
    <div class="card-grid">${articles.map(article => card(article, { filter:true })).join('')}</div>
    <div class="empty-state" data-empty-state hidden><h3>No guides match that search.</h3><p>Try a shorter phrase or another topic.</p><button class="btn btn--ghost" type="button" data-reset-filters>Show all guides</button></div>
  </section>
  ${faqs.length ? `<section class="quick" data-editorial-feature aria-labelledby="quick-title"><div class="quick-head"><h2 id="quick-title">Quick answers</h2><a class="link-arrow" href="faq.html">All questions${svg('arrow')}</a></div><ul>${faqs.slice(0, 6).map(faq => `<li><a href="faq.html#${esc(faq.id)}">${esc(faq.question)}${svg('arrow')}</a></li>`).join('')}</ul></section>` : ''}
</div>
${discordBand(store)}`
  };
}

function faqItem(faq, articles) {
  const related = (faq.related || []).map(slug => articles.find(article => article.slug === slug)).filter(Boolean);
  const search = [faq.question, text(faq.answerHtml), faq.category].join(' ').toLowerCase();
  return `<details class="faq-item" id="${esc(faq.id)}" data-filter-item data-search="${esc(search)}"><summary><span>${esc(faq.question)}</span>${svg('plus', 'faq-toggle')}</summary><div class="faq-answer">${externalLinks(faq.answerHtml)}${related.length ? `<p class="faq-related">${related.map(article => `<a class="link-arrow" href="${href(article)}">${esc(article.title)}${svg('arrow')}</a>`).join('')}</p>` : ''}${faq.sources?.length ? `<p class="faq-sources"><span>Sources</span>${faq.sources.map(source => `<a href="${esc(source.url)}" rel="nofollow noopener">${esc(sourceTitle(source.title))}</a>`).join('')}</p>` : ''}</div></details>`;
}

function helpCard(store) {
  const c = store.footer.contact;
  return `<aside class="help-card" aria-labelledby="help-title"><h2 id="help-title">Need help with an order?</h2><p>Have your order number and vehicle details ready.</p><ul><li><a href="${esc(c.phoneUrl)}">${svg('phone')}${esc(c.phoneLabel)}</a></li><li><a href="mailto:${esc(c.email)}">${svg('mail')}${esc(c.email)}</a></li><li>${svg('clock')}<span>${c.hours.map(esc).join('<br>')}</span></li></ul><a class="btn btn--ghost" href="${esc(store.footer.customerService[0].url)}">Visit the Help Center</a></aside>`;
}

export function faqPage({ faqs, articles, store }) {
  const groups = [...new Set(faqs.map(faq => faq.category))].map(name => ({ name, id:`topic-${slugify(name)}`, items:faqs.filter(faq => faq.category === name) }));
  return {
    title:'Truck Accessories FAQ: Fitment, Installation & Care | OEDRO',
    description:'Answers to common questions about truck accessory fitment, installation, maintenance, shipping and support. Search the OEDRO FAQ.',
    body:`<div class="wrap" data-filter-root data-filter-kind="questions">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="${esc(store.storeOrigin)}/">OEDRO</a><span aria-hidden="true">/</span><a href="blog.html">Guides</a><span aria-hidden="true">/</span><span>FAQ</span></nav>
  <header class="masthead masthead--faq"><h1>Frequently asked questions</h1><p>Fitment, measuring, installation, orders, shipping and returns.</p>
    <label class="field-search field-search--large"><span class="sr-only">Search questions</span>${svg('search')}<input type="search" data-search-input placeholder="Search questions" autocomplete="off"></label></header>
  <p class="sr-only" data-filter-status aria-live="polite" aria-atomic="true"></p>
  <div class="faq-layout">
    <nav class="faq-index" aria-label="Question topics"><ul>${groups.map(group => `<li><a href="#${group.id}" data-group-link="${esc(group.name)}">${esc(group.name)}<span>${group.items.length}</span></a></li>`).join('')}</ul></nav>
    <div class="faq-groups">${groups.map(group => `<section class="faq-group" id="${group.id}" data-group="${esc(group.name)}" aria-labelledby="${group.id}-title"><h2 id="${group.id}-title">${esc(group.name)}</h2>${group.items.map(faq => faqItem(faq, articles)).join('')}</section>`).join('')}
      <div class="empty-state" data-empty-state hidden><h3>No questions match that search.</h3><p>Try a product name such as “floor mats”.</p><button class="btn btn--ghost" type="button" data-reset-filters>Show all questions</button></div>
    </div>
    ${helpCard(store)}
  </div>
</div>
${discordBand(store)}`
  };
}

// Outbound links in reference copy do not pass ranking credit; store links stay plain.
function externalLinks(html) {
  return String(html).replace(/<a href="(https?:\/\/[^"]+)"([^>]*)>/g, (whole, url, rest) => {
    if (/^https:\/\/(www\.)?oedro\.com\//.test(url)) return whole;
    // Links written in the editor already carry a rel; keep one attribute, not two.
    const own = rest.match(/ rel="([^"]*)"/)?.[1].split(/\s+/) || [];
    const rel = [...new Set(['nofollow', 'noopener', ...own])].join(' ');
    return `<a href="${url}" rel="${rel}"${rest.replace(/ rel="[^"]*"/, '')}>`;
  });
}

function withInlineProduct(html, product) {
  if (!product) return externalLinks(html);
  let count = 0;
  return externalLinks(html).replace(/<h2 /g, match => ++count === 3 ? `<div class="inline-product">${productCard(product, { compact:true })}</div>${match}` : match);
}

export function articlePage({ article, relatedArticles = [], products = [], store }) {
  const sections = article.sections || [];
  const confirmed = publicationMetadata(article);
  const contents = `<ol>${sections.map(section => `<li><a href="#${esc(section.id)}">${esc(section.title)}</a></li>`).join('')}</ol>`;
  const meta = [`<span>${readingMinutes(article)} min read</span>`,
    confirmed.author ? `<span>${esc(confirmed.author.name)}</span>` : '',
    confirmed.datePublished ? `<span>Published <time datetime="${esc(confirmed.datePublished)}">${date(confirmed.datePublished)}</time></span>` : '',
    confirmed.dateModified ? `<span>Updated <time datetime="${esc(confirmed.dateModified)}">${date(confirmed.dateModified)}</time></span>` : ''].join('');
  const shop = store.topicShopLinks[article.category];
  const [first] = products;
  return {
    title:article.seoTitle || `${article.title} | OEDRO`, description:article.description,
    body:`<article class="article">
  <header class="article-hero wrap">
    <figure class="article-hero-media">${picture(article.cover, { sizes:'(min-width: 1100px) 600px, 100vw', eager:true })}</figure>
    <div class="article-hero-copy">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="blog.html">Guides</a><span aria-hidden="true">/</span><a href="blog.html?topic=${esc(article.category)}">${esc(topic(article))}</a></nav>
      <h1>${esc(article.title)}</h1>
      <p class="dek">${esc(article.description)}</p>
      <p class="article-meta">${meta}</p>
    </div>
  </header>
  <div class="article-grid wrap">
    <nav class="toc" aria-label="In this guide"><p class="toc-title">In this guide</p>${contents}</nav>
    <div class="article-main">
      <details class="toc-mobile"><summary>In this guide</summary>${contents}</details>
      ${article.intro ? `<aside class="answer" aria-label="The short answer"><p class="answer-title">The short answer</p><p>${esc(article.intro)}</p></aside>` : ''}
      <div class="prose">${withInlineProduct(article.bodyHtml, products.length > 1 ? products[1] : null)}</div>
      ${products.length ? `<section class="shop" aria-labelledby="shop-title"><div class="shop-head"><h2 id="shop-title">Parts in this guide</h2>${shop ? `<a class="link-arrow" href="${esc(shop.url)}">${esc(shop.label)}${svg('arrow')}</a>` : ''}</div><div class="product-grid">${products.map(product => productCard(product)).join('')}</div></section>` : ''}
      ${article.sources?.length ? `<details class="sources"><summary>Sources (${article.sources.length})</summary><ul>${article.sources.map(source => `<li><a href="${esc(source.url)}" rel="nofollow noopener">${esc(sourceTitle(source.title))}</a></li>`).join('')}</ul></details>` : ''}
    </div>
    <aside class="rail" aria-label="Shop and save">
      ${first ? productCard(first, { compact:true }) : ''}
      <a class="rail-offer" href="${esc(store.offers.discord.url)}">${svg('discord')}<span><strong>${esc(store.offers.discord.title)}</strong>${esc(store.offers.discord.body)}</span></a>
    </aside>
  </div>
</article>
${relatedArticles.length ? `<section class="related" aria-labelledby="related-title"><div class="wrap"><h2 id="related-title">Keep reading</h2><div class="card-grid card-grid--three">${relatedArticles.map(item => card(item)).join('')}</div></div></section>` : ''}
${discordBand(store)}`
  };
}

export function notFoundPage({ articles, store, assetPrefix }) {
  return {
    title:'Page not found | OEDRO',
    description:'Search the OEDRO Blog or FAQ.',
    body:`<div class="wrap"><header class="masthead masthead--404"><h1>This page took a wrong turn</h1><p>The guide may have moved. Search the guides or start from one of these.</p>
  <form class="field-search field-search--large" action="${esc(assetPrefix)}blog.html" method="get" role="search"><label class="sr-only" for="notfound-search">Search guides</label>${svg('search')}<input id="notfound-search" name="q" type="search" placeholder="Search guides"></form>
  <p class="masthead-actions"><a class="btn" href="blog.html">All guides</a><a class="btn btn--ghost" href="faq.html">FAQ</a></p></header>
  <div class="card-grid card-grid--three">${articles.slice(0, 3).map(item => card(item)).join('')}</div></div>
${discordBand(store)}`
  };
}
