const english = new Map();
for (const target of document.querySelectorAll('[data-text]')) {
  english.set(target.dataset.text, target.textContent);
}
const chinese = {
  title: '团队素材库',
  czArchive: 'Cozeware 素材归档',
  oeArchive: 'OEDRO 素材归档',
  retired: '此素材已从旧版素材库下架。',
  openLibrary: '打开 Cozeware 团队素材库',
  core: 'FreshFlow Core · 图片素材（4 张）',
  pro: 'FreshFlow Pro · 视频与实验素材（6 条）',
  miniSplit: '12,000 BTU 分体式空调',
  eSave: 'E-Save 系列分体式空调',
  enduring: 'Enduring 系列分体式空调',
  coreModel: 'FreshFlow Core',
  proModel: 'FreshFlow Pro',
  official: '官网商品页',
  original: '下载原图',
  gallery: '下载素材库图片',
  full: '查看高清原图',
};
const interfaceLabels = {
  en: { language: 'Language', collections: 'FreshFlow collections', toc: 'Contents', showToc: 'Show contents', image: 'Full-size image', close: 'Close', previous: 'Previous image', next: 'Next image' },
  zh: { language: '语言选择', collections: 'FreshFlow 专项素材', toc: '本页目录', showToc: '展开本页目录', image: '查看原图', close: '关闭', previous: '上一张', next: '下一张' },
};
const storageKey = 'kamHubLang';
const languageLinks = [...document.querySelectorAll('[data-lang]')];
const isLanguage = (value) => value === 'en' || value === 'zh';
function readLanguage() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}
function rememberLanguage(next) {
  try { localStorage.setItem(storageKey, next); } catch { /* The page can still switch languages. */ }
}

const requested = new URLSearchParams(location.search).get('lang');
const saved = readLanguage();
let language = isLanguage(requested) ? requested : isLanguage(saved) ? saved : 'en';
if (isLanguage(requested)) rememberLanguage(requested);

function localizeControls() {
  const labels = interfaceLabels[language];
  const btn = document.querySelector('.ptoc-btn');
  if (btn?.firstChild?.nodeType === Node.TEXT_NODE && btn.firstChild.nodeValue !== labels.toc + ' ') {
    btn.firstChild.nodeValue = labels.toc + ' ';
  }
  btn?.setAttribute('aria-label', labels.showToc);
  for (const nav of document.querySelectorAll('.ptoc-rail, .ptoc-panel')) {
    nav.setAttribute('aria-label', labels.toc);
    const title = nav.querySelector('.ptoc-title');
    if (title && title.textContent !== labels.toc) title.textContent = labels.toc;
  }
  const controls = {'.lb': 'image', '.lb-close': 'close', '.lb-prev': 'previous', '.lb-next': 'next'};
  for (const [selector, key] of Object.entries(controls)) document.querySelector(selector)?.setAttribute('aria-label', labels[key]);
}

function showLanguage(next) {
  language = next;
  const lang = new URLSearchParams({lang: language});
  const label = (key) => next === 'zh' ? chinese[key] : english.get(key);
  document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en';
  document.title = next === 'zh' ? 'Cozeware 团队素材库' : 'Cozeware Content Library';
  document.querySelector('.languages').setAttribute('aria-label', interfaceLabels[next].language);
  for (const button of languageLinks) {
    if (button.dataset.lang === next) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
  for (const target of document.querySelectorAll('[data-text]')) target.textContent = label(target.dataset.text);
  for (const target of document.querySelectorAll('[data-alt]')) target.alt = label(target.dataset.alt);
  for (const target of document.querySelectorAll('[data-label]')) target.setAttribute('aria-label', interfaceLabels[next][target.dataset.label]);
  for (const link of document.querySelectorAll('[data-collection]')) link.href = '../' + link.dataset.collection + '/?' + lang;
  for (const link of document.querySelectorAll('[data-return]')) link.href = './?' + lang;
  localizeControls();
  document.dispatchEvent(new Event('hub:content-updated'));
}

function updateLanguageLinks() {
  for (const link of languageLinks) {
    const url = new URL(location.href);
    url.searchParams.set('lang', link.dataset.lang);
    link.href = url;
  }
}

for (const link of languageLinks) {
  link.addEventListener('click', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set('lang', link.dataset.lang);
    try { history.replaceState(null, '', url); } catch { /* Language still updates if history is unavailable. */ }
    rememberLanguage(link.dataset.lang);
    showLanguage(link.dataset.lang);
  });
}
addEventListener('hashchange', updateLanguageLinks);

let previewOrigin;
for (const link of document.querySelectorAll('.preview-image')) {
  const image = link.querySelector('img');
  image.tabIndex = -1;
  link.addEventListener('click', (event) => {
    if (event.detail !== 0 || !document.querySelector('.lb')) return;
    event.preventDefault();
    image.click();
  });
}
document.addEventListener('click', (event) => {
  const anchor = event.target.closest('.preview-image');
  if (anchor && document.querySelector('.lb')) previewOrigin = anchor;
}, true);
document.addEventListener('DOMContentLoaded', () => {
  const lightbox = document.querySelector('.lb');
  if (!lightbox) return;
  new MutationObserver(() => {
    if (lightbox.dataset.open === 'false' && previewOrigin) {
      previewOrigin.focus({preventScroll: true});
      previewOrigin = null;
    }
  }).observe(lightbox, {attributes: true, attributeFilter: ['data-open']});
});
new MutationObserver(localizeControls).observe(document.body, {childList: true, subtree: true});
updateLanguageLinks();
showLanguage(language);
