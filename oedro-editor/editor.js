// OEDRO Guides editor. Runs as static files; drafts stay in this browser (IndexedDB).
// The preview and the publish package use the same templates and render code as the site build.
import { Editor, Node, Extension, mergeAttributes, generateJSON, StarterKit, Link, Placeholder, Suggestion, PluginKey, zipSync, strToU8, marked } from './editor-lib/vendor.js';
import * as A from './editor-lib/article.mjs';
import { shell, articlePage, readingMinutes } from './editor-lib/templates.mjs';
import { renderSite, versionSite, productFor } from './editor-lib/site-render.mjs';
import { visibleIn } from './editor-lib/editorial.mjs';
import { dataURLBytes, coverCopies, canWriteWebp, WEBP_NEEDED } from './images.js';
import { initVehicles } from './vehicles.js';
import { repoClient, RepoError, blobId, base64, DATA_FILES, RENDERER_FILES } from './repo.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = A.esc;
const debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = () => { clearTimeout(t); fn(); }; return d; };
let unsaved = false;    // typed since the last save
const newId = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const timeLabel = t => new Date(t).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
const dayLabel = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? `今天 ${timeLabel(t)}` : `${d.getMonth() + 1}月${d.getDate()}日 ${timeLabel(t)}`; };
const PLACEHOLDER_COVER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#e9edf1"/><g fill="none" stroke="#9aa6b2" stroke-width="10"><rect x="480" y="360" width="240" height="180" rx="18"/><path d="M480 500l70-70 70 70 40-40 60 60"/></g></svg>');

let D = {};             // site data: catalog, faqs, editorial, store, products, provenance, designAssets, config, publish
let drafts = [];
let current = null;
let editor = null;
let storage = null;
let lastPreview = '';
let built = null;       // latest buildRecord result for the current draft
let vehicles = null;    // truck list (车型)

/* ================= storage ================= */
function openStore() {
  return new Promise(resolve => {
    try {
      const req = indexedDB.open('oedro-guides-editor', 2);
      req.onupgradeneeded = () => {
        const has = name => req.result.objectStoreNames.contains(name);
        if (!has('drafts')) req.result.createObjectStore('drafts', { keyPath: 'id' });
        if (!has('meta')) req.result.createObjectStore('meta', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}
const tx = (mode, fn) => new Promise((resolve, reject) => {
  const t = storage.transaction('drafts', mode); const s = t.objectStore('drafts');
  const r = fn(s); t.oncomplete = () => resolve(r?.result); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
});
async function loadDrafts() { if (!storage) return []; try { return (await tx('readonly', s => s.getAll())) || []; } catch { return []; } }
const savedEl = () => $('#saved');
const meta = (mode, fn) => new Promise((resolve, reject) => {
  const t = storage.transaction('meta', mode); const r = fn(t.objectStore('meta'));
  t.oncomplete = () => resolve(r?.result); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
});
const loadVehicles = async () => { if (!storage) return null; try { return (await meta('readonly', s => s.get('vehicles')))?.value || null; } catch { return null; } };
async function saveVehicles(value) {
  try { await meta('readwrite', s => s.put({ id: 'vehicles', value })); savedEl().textContent = `已保存 ${timeLabel(Date.now())}`; savedEl().dataset.state = 'ok'; }
  catch { savedEl().textContent = '没能保存到本机，关闭页面前请先下载'; savedEl().dataset.state = 'bad'; }
}
async function saveNow() {
  if (!current) return;
  unsaved = false;
  current.doc = editor.getJSON();
  current.updatedAt = Date.now();
  try { localStorage.setItem('oedro-guides-editor-current', current.id); } catch {}
  if (!storage) { savedEl().textContent = '浏览器不允许本机存储，关闭页面前请先下载'; savedEl().dataset.state = 'bad'; return; }
  try {
    await tx('readwrite', s => s.put(JSON.parse(JSON.stringify(current))));
    savedEl().textContent = `已保存 ${timeLabel(current.updatedAt)}`; savedEl().dataset.state = 'ok';
  } catch {
    savedEl().textContent = '没能保存到本机：浏览器空间不足'; savedEl().dataset.state = 'bad';
  }
}
const saveSoon = debounce(() => unsaved && saveNow(), 500);
const flushSave = () => unsaved ? saveNow() : null;
function dirty() { unsaved = true; savedEl().textContent = '正在保存…'; savedEl().dataset.state = ''; saveSoon(); }
async function removeDraft(id) { if (storage) try { await tx('readwrite', s => s.delete(id)); } catch {} }

function newDraft(fields = A.blankFields(), doc = { type: 'doc', content: [{ type: 'paragraph' }] }) {
  const now = Date.now();
  return { id: newId('d'), createdAt: now, updatedAt: now, sourceId: null, fields, doc, images: {} };
}

/* ================= editor schema ================= */
const HeadingId = Extension.create({
  name: 'headingId',
  addGlobalAttributes() {
    return [{ types: ['heading'], attributes: { id: { default: null, parseHTML: el => el.getAttribute('data-id') || el.getAttribute('id') || null, renderHTML: a => a.id ? { 'data-id': a.id } : {} } } }];
  }
});

// Text style: the block's look (PC/M size, colour, weight) lives in its own attributes, separate from the SEO tag.
// Published HTML carries it as class="ts" style="--ts-pc:…;--ts-m:…;color:…;font-weight:…" (see article.mjs).
const BlockStyle = Extension.create({
  name: 'blockStyle',
  addGlobalAttributes() {
    const fromEl = (el, key) => {
      const data = el.getAttribute(`data-${key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`);
      if (data !== null) return A.textStyle({ [key]: data })[key] ?? null;
      return A.parseStyleAttr(el.getAttribute('style'))[key] ?? null;
    };
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        sizePc: { default: null, parseHTML: el => fromEl(el, 'sizePc'), renderHTML: a => a.sizePc ? { 'data-size-pc': a.sizePc, style: `font-size:${a.sizePc}px` } : {} },
        sizeM: { default: null, parseHTML: el => fromEl(el, 'sizeM'), renderHTML: a => a.sizeM ? { 'data-size-m': a.sizeM } : {} },
        color: { default: null, parseHTML: el => fromEl(el, 'color'), renderHTML: a => a.color ? { 'data-color': a.color, style: `color:${a.color}` } : {} },
        weight: { default: null, parseHTML: el => fromEl(el, 'weight'), renderHTML: a => a.weight ? { 'data-weight': a.weight, style: `font-weight:${a.weight}` } : {} }
      }
    }];
  }
});

// On the clipboard an uploaded image travels as assets/draft-<id>.jpg; the picture itself stays in the draft.
function imageAttrs(img, caption) {
  const src = img.getAttribute('src') || '';
  const id = src.match(/^assets\/draft-(i[a-z0-9]+)\.jpg$/)?.[1];
  if (id) {
    const photo = current?.images?.[id] || drafts.find(d => d.images?.[id])?.images[id];
    if (!photo) return false;
    current.images[id] = photo;
    return { src: '', imageId: id, alt: img.getAttribute('alt') || '', caption: caption || '', width: photo.width, height: photo.height };
  }
  if (!/^assets\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|svg|webp)$/.test(src)) return false;
  return { src, imageId: '', alt: img.getAttribute('alt') || '', caption: caption || '', width: Number(img.getAttribute('width')) || 1200, height: Number(img.getAttribute('height')) || 800 };
}
const imageSrcFor = attrs => attrs.imageId && current?.images?.[attrs.imageId] ? current.images[attrs.imageId].data : attrs.src;

const Figure = Node.create({
  name: 'figure', group: 'block', atom: true, draggable: true, selectable: true,
  addAttributes() { return { src: { default: '' }, imageId: { default: '' }, alt: { default: '' }, caption: { default: '' }, width: { default: 0 }, height: { default: 0 } }; },
  parseHTML() {
    return [
      { tag: 'figure', getAttrs: el => { const img = el.querySelector('img'); return img ? imageAttrs(img, el.querySelector('figcaption')?.textContent?.trim()) : false; } },
      { tag: 'img[src]', getAttrs: img => imageAttrs(img, '') }
    ];
  },
  renderHTML({ node }) {
    const a = node.attrs;
    return ['figure', {}, ['img', mergeAttributes({ src: a.imageId ? `assets/draft-${a.imageId}.jpg` : a.src, alt: a.alt, width: a.width, height: a.height })], ...(a.caption ? [['figcaption', {}, a.caption]] : [])];
  },
  addNodeView() {
    return ({ node, getPos, editor: ed }) => {
      let attrs = node.attrs;
      const dom = document.createElement('figure');
      dom.className = 'fig';
      dom.innerHTML = `<div class="fig-media" data-drag-handle><img alt=""><button type="button" class="fig-remove" aria-label="删除这张图片"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></div>
        <label class="fig-line"><span>图片说明</span><input class="fig-alt" maxlength="200" placeholder="描述图片内容（必填，给看不到图片的读者）"></label>
        <label class="fig-line"><span>图注</span><input class="fig-caption" maxlength="240" placeholder="可选，显示在图片下方"></label>`;
      const img = $('img', dom), alt = $('.fig-alt', dom), cap = $('.fig-caption', dom);
      const paint = () => {
        img.src = imageSrcFor(attrs) || PLACEHOLDER_COVER;
        if (document.activeElement !== alt) alt.value = attrs.alt || '';
        if (document.activeElement !== cap) cap.value = attrs.caption || '';
        dom.classList.toggle('needs-alt', !String(attrs.alt || '').trim());
      };
      const set = patch => {
        const pos = getPos(); if (typeof pos !== 'number') return;
        ed.view.dispatch(ed.view.state.tr.setNodeMarkup(pos, undefined, { ...attrs, ...patch }));
      };
      alt.addEventListener('input', () => set({ alt: alt.value }));
      cap.addEventListener('input', () => set({ caption: cap.value }));
      for (const input of [alt, cap]) input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ed.commands.focus(); } });
      $('.fig-remove', dom).addEventListener('click', () => { const pos = getPos(); if (typeof pos === 'number') ed.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run(); });
      paint();
      return {
        dom,
        update(next) { if (next.type.name !== 'figure') return false; attrs = next.attrs; paint(); return true; },
        stopEvent: e => Boolean(e.target.closest?.('input,button')),
        ignoreMutation: () => true,
        selectNode() { dom.classList.add('is-selected'); },
        deselectNode() { dom.classList.remove('is-selected'); }
      };
    };
  }
});

/* ---------- slash menu ---------- */
const SLASH = [
  { key: 'h2', label: '小标题', hint: '##', words: 'h2 heading title biaoti xiaobiaoti 标题 小标题', run: c => c.setNode('heading', { level: 2 }).run() },
  { key: 'h3', label: '子标题', hint: '###', words: 'h3 subheading zibiaoti 子标题', run: c => c.setNode('heading', { level: 3 }).run() },
  { key: 'p', label: '正文段落', hint: '', words: 'p paragraph text zhengwen 正文 段落', run: c => c.setParagraph().run() },
  { key: 'ul', label: '项目列表', hint: '-', words: 'ul list bullet liebiao 列表 项目', run: c => c.toggleBulletList().run() },
  { key: 'ol', label: '编号列表', hint: '1.', words: 'ol ordered number bianhao 编号 列表 步骤', run: c => c.toggleOrderedList().run() },
  { key: 'quote', label: '引用', hint: '>', words: 'quote blockquote yinyong 引用 提示', run: c => c.toggleBlockquote().run() },
  { key: 'img', label: '图片', hint: '', words: 'image img picture tupian 图片 照片', run: c => { c.run(); pickImage(); } },
  { key: 'guide', label: '链接到其他指南', hint: '', words: 'link guide lianjie 链接 指南 文章', run: c => { c.run(); openLink({ insert: true }); } }
];
const ICONS = {
  h2: '<b>H2</b>', h3: '<b>H3</b>', p: '<b>¶</b>',
  ul: '<svg viewBox="0 0 20 20"><path d="M8 5h9M8 10h9M8 15h9"/><circle cx="4" cy="5" r="1.2"/><circle cx="4" cy="10" r="1.2"/><circle cx="4" cy="15" r="1.2"/></svg>',
  ol: '<svg viewBox="0 0 20 20"><path d="M8 5h9M8 10h9M8 15h9M3 3.5h1.5V7M3 12.5c.4-.6 2.4-.8 2 .6L3 16h2.5"/></svg>',
  quote: '<svg viewBox="0 0 20 20"><path d="M4 4v12M8 6h8M8 10h8M8 14h5"/></svg>',
  img: '<svg viewBox="0 0 20 20"><rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M2.5 13l4-4 4 4 2-2 5 5"/></svg>',
  guide: '<svg viewBox="0 0 20 20"><path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.8-2.8a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-2.8 2.8a3 3 0 0 0 4.2 4.2l1-1"/></svg>'
};
function slashRenderer() {
  const box = $('#slash');
  let items = [], active = 0, props = null;
  const draw = () => {
    box.innerHTML = items.length
      ? items.map((it, i) => `<button type="button" role="option" class="slash-item" data-i="${i}" aria-selected="${i === active}"><span class="slash-icon" aria-hidden="true">${ICONS[it.key]}</span><span>${it.label}</span>${it.hint ? `<kbd>${it.hint}</kbd>` : ''}</button>`).join('')
      : '<p class="slash-empty">没有匹配的内容</p>';
    box.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  const place = () => {
    const r = props.clientRect?.(); if (!r) return;
    box.hidden = false;
    const h = box.offsetHeight, w = box.offsetWidth;
    const below = r.bottom + 6 + h < innerHeight;
    box.style.top = `${Math.max(8, below ? r.bottom + 6 : r.top - h - 6)}px`;
    box.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
  };
  box.onmousedown = e => e.preventDefault();
  box.onclick = e => { const b = e.target.closest('[data-i]'); if (b) props.command(items[Number(b.dataset.i)]); };
  return {
    onStart: p => { props = p; items = p.items; active = 0; draw(); place(); },
    onUpdate: p => { props = p; items = p.items; active = Math.min(active, Math.max(0, items.length - 1)); draw(); place(); },
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowDown') { active = (active + 1) % Math.max(1, items.length); draw(); return true; }
      if (event.key === 'ArrowUp') { active = (active - 1 + items.length) % Math.max(1, items.length); draw(); return true; }
      if (event.key === 'Enter' || event.key === 'Tab') { if (items[active]) props.command(items[active]); return true; }
      if (event.key === 'Escape') { box.hidden = true; return true; }
      return false;
    },
    onExit: () => { box.hidden = true; box.innerHTML = ''; }
  };
}
const Slash = Extension.create({
  name: 'slash',
  addProseMirrorPlugins() {
    return [Suggestion({
      editor: this.editor, char: '/', pluginKey: new PluginKey('slash'), allowSpaces: false,
      allow: ({ state, range }) => state.doc.resolve(range.from).parent.type.name === 'paragraph',
      items: ({ query }) => { const q = query.toLowerCase().trim(); return SLASH.filter(it => !q || it.words.includes(q) || it.label.includes(q)); },
      command: ({ editor: ed, range, props: item }) => item.run(ed.chain().focus().deleteRange(range)),
      render: slashRenderer
    })];
  },
  addKeyboardShortcuts() { return { 'Mod-k': () => { openLink(); return true; } }; }
});

/* ---------- paste and drop ---------- */
let pasteNote = '';
function cleanPastedHTML(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let cleaned = 0, dropped = 0;
  doc.querySelectorAll('style,script,meta,link,title,noscript,iframe,object,svg,video,audio,canvas,button,input,select,textarea').forEach(n => { n.remove(); cleaned++; });
  doc.querySelectorAll('b[id^="docs-internal-guid"]').forEach(b => b.replaceWith(...b.childNodes));
  doc.querySelectorAll('span[style],font[style],p[style] > span').forEach(s => {
    const st = s.getAttribute('style') || '';
    const bold = /font-weight:\s*(bold|[6-9]00)/i.test(st), italic = /font-style:\s*italic/i.test(st);
    let inner = s;
    if (bold) { const b = doc.createElement('strong'); b.append(...inner.childNodes); inner.append(b); inner = b; }
    if (italic) { const i = doc.createElement('em'); i.append(...inner.childNodes); inner.append(i); }
  });
  // Google Docs marks ordinary text as <b style="font-weight:normal">.
  doc.querySelectorAll('b[style*="font-weight:normal"],b[style*="font-weight: normal"],strong[style*="font-weight:normal"]').forEach(b => b.replaceWith(...b.childNodes));
  doc.querySelectorAll('h1').forEach(h => { const n = doc.createElement('h2'); n.append(...h.childNodes); h.replaceWith(n); cleaned++; });
  doc.querySelectorAll('h4,h5,h6').forEach(h => { const n = doc.createElement('h3'); n.append(...h.childNodes); h.replaceWith(n); cleaned++; });
  doc.querySelectorAll('img').forEach(img => { if (!/^assets\//.test(img.getAttribute('src') || '')) { img.remove(); dropped++; } });
  doc.querySelectorAll('*').forEach(el => {
    for (const a of [...el.attributes]) {
      if (['href', 'src', 'alt', 'width', 'height'].includes(a.name) && ['A', 'IMG'].includes(el.tagName)) continue;
      if ((el.tagName === 'H2' || el.tagName === 'H3') && a.name === 'id') continue;
      // text style copied inside the editor
      if (/^(P|H[1-6])$/.test(el.tagName) && ['data-size-pc', 'data-size-m', 'data-color', 'data-weight'].includes(a.name)) continue;
      el.removeAttribute(a.name); cleaned++;
    }
  });
  pasteNote = dropped ? `已整理格式；${dropped} 张网络图片没有带过来，请把图片文件直接拖进正文` : cleaned ? '已整理粘贴内容的格式' : '';
  return doc.body.innerHTML;
}
const looksLikeMarkdown = t => /^(#{1,6} |[-*+] |\d+\. |> )/m.test(t) || /\*\*[^*\n]+\*\*/.test(t) || /\[[^\]\n]+\]\([^)\s]+\)/.test(t);

async function readImage(file) {
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)) throw new Error('type');
  if (file.size > 25 * 1024 * 1024) throw new Error('size');
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * s)); canvas.height = Math.max(1, Math.round(bmp.height * s));
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return { data: canvas.toDataURL('image/jpeg', 0.84), width: canvas.width, height: canvas.height, name: file.name || 'image.jpg' };
}
const imageFiles = list => [...(list || [])].filter(f => f.type?.startsWith('image/'));
async function insertImages(files, pos) {
  for (const file of files) {
    try {
      const img = await readImage(file);
      const id = newId('i');
      current.images[id] = img;
      const node = { type: 'figure', attrs: { imageId: id, src: '', alt: '', caption: '', width: img.width, height: img.height } };
      if (typeof pos === 'number') editor.chain().focus().insertContentAt(pos, node).run();
      else editor.chain().focus().insertContent(node).run();
      toast('图片已加入，请在图片下方写一句图片说明');
    } catch (e) {
      toast(e.message === 'size' ? '图片超过 25 MB，请换一张小一点的' : '这个文件不是可用的图片（支持 JPG、PNG、WebP）');
    }
  }
}
let imageTarget = null;
function pickImage() { imageTarget = editor.state.selection.from; $('#image-file').click(); }

/* ================= editor ================= */
const EXTENSIONS = [
      StarterKit.configure({
        heading: { levels: [2, 3, 4, 5, 6] }, code: false, codeBlock: false, horizontalRule: false, strike: false, underline: false, link: false
      }),
      // typing right after a link must not extend it
      Link.extend({ inclusive: () => false }).configure({ openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: 'https', protocols: ['https'], HTMLAttributes: { rel: null, target: null } }),
      HeadingId, BlockStyle, Figure, Slash,
      Placeholder.configure({ placeholder: ({ node }) => node.type.name === 'heading' ? '小标题' : '输入正文，或输入 / 插入标题、列表、图片', includeChildren: false })
];
function makeEditor() {
  editor = new Editor({
    element: $('#body'),
    extensions: EXTENSIONS,
    content: '',
    editorProps: {
      attributes: { class: 'prose', 'aria-label': '正文', 'aria-multiline': 'true', role: 'textbox', spellcheck: 'true', lang: 'en' },
      transformPastedHTML: cleanPastedHTML,
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData?.files);
        if (files.length) { insertImages(files); return true; }
        const html = event.clipboardData?.getData('text/html');
        const text = event.clipboardData?.getData('text/plain') || '';
        if (!html && looksLikeMarkdown(text)) {
          editor.chain().focus().insertContent(cleanPastedHTML(marked.parse(text)), { parseOptions: { preserveWhitespace: false } }).run();
          toast('已把 Markdown 转成文章格式'); return true;
        }
        if (html) setTimeout(() => { if (pasteNote) toast(pasteNote); pasteNote = ''; }, 0);
        return false;
      },
      handleDrop: (view, event, slice, moved) => {
        const files = imageFiles(event.dataTransfer?.files);
        if (moved || !files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        insertImages(files, pos);
        return true;
      }
    },
    onUpdate: () => { refresh(); dirty(); },
    onSelectionUpdate: paintToolbar,
    onTransaction: paintToolbar
  });
}

/* ---------- toolbar ---------- */
const CMDS = {
  paragraph: c => c.setParagraph(), h2: c => c.toggleHeading({ level: 2 }), h3: c => c.toggleHeading({ level: 3 }),
  bold: c => c.toggleBold(), italic: c => c.toggleItalic(), bullet: c => c.toggleBulletList(), ordered: c => c.toggleOrderedList(),
  quote: c => c.toggleBlockquote(), undo: c => c.undo(), redo: c => c.redo()
};
$('#toolbar').addEventListener('mousedown', e => { if (e.target.closest('button[data-cmd]')) e.preventDefault(); });
$('#toolbar').addEventListener('click', e => {
  const b = e.target.closest('[data-cmd]'); if (!b) return;
  const cmd = b.dataset.cmd;
  if (cmd === 'link') return openLink();
  if (cmd === 'image') return pickImage();
  if (cmd === 'style') return toggleStyle();
  CMDS[cmd](editor.chain().focus()).run();
});
function paintToolbar() {
  if (!editor) return;
  const is = {
    paragraph: editor.isActive('paragraph') && !editor.isActive('bulletList') && !editor.isActive('orderedList') && !editor.isActive('blockquote'),
    h2: editor.isActive('heading', { level: 2 }), h3: editor.isActive('heading', { level: 3 }), bold: editor.isActive('bold'), italic: editor.isActive('italic'),
    link: editor.isActive('link'), bullet: editor.isActive('bulletList'), ordered: editor.isActive('orderedList'), quote: editor.isActive('blockquote')
  };
  for (const b of $$('#toolbar [data-cmd]')) {
    const c = b.dataset.cmd;
    if (c in is) b.setAttribute('aria-pressed', String(is[c]));
    if (c === 'undo') b.disabled = !editor.can().undo();
    if (c === 'redo') b.disabled = !editor.can().redo();
  }
  paintStyle();
}

/* ---------- text style panel ---------- */
const stylePop = $('#stylepop'), styleBtn = $('#style-btn');
const isText = n => n.type.name === 'paragraph' || n.type.name === 'heading';
/** Blocks the panel edits: every paragraph or heading touched by the selection, except text inside lists. */
function styleTargets() {
  const { state } = editor, { from, to, $from } = state.selection;
  const list = [];
  let inList = false;
  state.doc.nodesBetween(from, to, (node, pos, parent) => {
    if (isText(node)) { if (parent?.type.name === 'listItem') inList = true; else list.push({ node, pos }); return false; }
    return node.type.name !== 'figure';
  });
  if (!list.length && !inList && isText($from.parent) && $from.depth === 1) list.push({ node: $from.parent, pos: $from.before() });
  return { list, inList };
}
/** Other blocks with the same tag (outside lists), for “同步到本页其他同类元素”. */
function sameKind(tag, skip) {
  const out = [];
  editor.state.doc.descendants((node, pos, parent) => {
    if (isText(node)) { if (parent?.type.name !== 'listItem' && A.textTag(node.toJSON()) === tag && !skip.has(pos) && node.textContent.trim()) out.push({ node, pos }); return false; }
    return node.type.name !== 'figure';
  });
  return out;
}
function setStyle(patch, list = styleTargets().list) {
  if (!list.length) return;
  const tr = editor.state.tr;
  for (const { node, pos } of list) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...patch });
  editor.view.dispatch(tr);
}
function setTag(tag) {
  const { list } = styleTargets(); if (!list.length) return;
  const { heading, paragraph } = editor.schema.nodes;
  const tr = editor.state.tr;
  for (const { node, pos } of list) {
    const keep = Object.fromEntries(A.STYLE_KEYS.map(k => [k, node.attrs[k] ?? null]));
    if (tag === 'p') tr.setNodeMarkup(pos, paragraph, keep);
    else tr.setNodeMarkup(pos, heading, { ...keep, level: Number(tag.slice(1)), id: node.type === heading ? node.attrs.id : null });
  }
  editor.view.dispatch(tr);
}
const TAG_NAMES = { p: '正文段落', h2: '小标题', h3: '子标题', h4: '四级标题', h5: '五级标题', h6: '六级标题' };
function paintStyle() {
  if (!editor || stylePop.hidden) return;
  const { list, inList } = styleTargets();
  const first = list[0]?.node;
  const disabled = !first;
  $('#sp-body').classList.toggle('is-off', disabled);
  for (const el of $$('button,input', $('#sp-body'))) el.disabled = disabled;
  $('#sp-reset').disabled = disabled;
  const note = $('#sp-note');
  note.hidden = !disabled;
  note.textContent = inList ? '列表里的文字跟随列表样式。把光标放到段落或标题上再调整。' : '把光标放到正文的段落或标题上，就可以调整它的样式。';
  if (disabled) { $('#sp-what').textContent = ''; return; }
  const json = first.toJSON();
  const tag = A.textTag(json), d = A.TEXT_DEFAULTS[tag], st = A.textStyle(first.attrs);
  $('#sp-what').textContent = list.length > 1 ? `· 已选 ${list.length} 段` : `· ${TAG_NAMES[tag]}`;
  for (const b of $$('[data-tag]', stylePop)) b.setAttribute('aria-checked', String(b.dataset.tag === tag));
  for (const box of $$('[data-size]', stylePop)) {
    const key = box.dataset.size, value = st[key], input = $('input', box), def = key === 'sizePc' ? d.pc : d.m;
    if (document.activeElement !== input) input.value = String(value ?? def);
    input.classList.toggle('is-default', value === undefined);
    for (const c of $$('[data-preset]', box)) c.setAttribute('aria-pressed', String(c.dataset.preset === '' ? value === undefined : Number(c.dataset.preset) === value));
    $('[data-preset=""]', box).textContent = '默认';
    $('[data-preset=""]', box).title = `默认 ${def}px`;
  }
  const color = st.color || '';
  for (const b of $$('[data-color]', stylePop)) b.setAttribute('aria-pressed', String(b.dataset.color === color));
  const custom = color && !$$('[data-color]', stylePop).some(b => b.dataset.color === color);
  $('.sp-custom', stylePop).classList.toggle('is-on', Boolean(custom));
  $('.sp-custom', stylePop).style.setProperty('--c', custom ? color : '');
  $('#sp-picker').value = color || A.TEXT_COLOR_DEFAULT;
  if (document.activeElement !== $('#sp-hex')) $('#sp-hex').value = color.toUpperCase();
  const weight = st.weight ?? d.weight;
  for (const b of $$('[data-weight]', stylePop)) b.setAttribute('aria-checked', String(Number(b.dataset.weight) === weight));
  const others = sameKind(tag, new Set(list.map(t => t.pos))).length;
  const sync = $('#sp-sync');
  sync.textContent = `同步到本页其他同类元素（${others} 处）`;
  sync.disabled = !others;
  $('#sp-reset').disabled = !Object.keys(st).length && list.every(t => !Object.keys(A.textStyle(t.node.attrs)).length);
}
function placeStyle() {
  if (stylePop.hidden) return;
  const paper = $('.paper');
  paper.style.paddingRight = '';
  if (innerWidth <= 640) { stylePop.style.left = stylePop.style.top = ''; return; }
  const write = $('#write').getBoundingClientRect(), bar = $('#toolbar').getBoundingClientRect();
  const w = stylePop.offsetWidth, left = Math.max(8, Math.min(write.right - w - 12, innerWidth - w - 8));
  stylePop.style.left = `${left}px`;
  stylePop.style.top = `${bar.bottom + 8}px`;
  // keep the text being styled visible beside the panel
  const pr = paper.getBoundingClientRect(), pad = parseFloat(getComputedStyle(paper).paddingRight) || 0;
  const overlap = pr.right - pad - (left - 16);
  if (overlap > 0) paper.style.paddingRight = `${pad + overlap}px`;
}
function toggleStyle(open = stylePop.hidden) {
  stylePop.hidden = !open;
  styleBtn.setAttribute('aria-expanded', String(open));
  styleBtn.setAttribute('aria-pressed', String(open));
  if (open) { paintStyle(); placeStyle(); $('#sp-tags [aria-checked=true]')?.focus({ preventScroll: true }); }
  else $('.paper').style.paddingRight = '';
}
addEventListener('resize', placeStyle);
new ResizeObserver(() => placeStyle()).observe($('#write'));
$('#sp-close').addEventListener('click', () => { toggleStyle(false); editor.commands.focus(); });
stylePop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); toggleStyle(false); styleBtn.focus(); } });
// clicking a control must not move the text selection the panel is editing (Safari moves it on mousedown)
stylePop.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
stylePop.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  if (t.dataset.tag) { if (t.dataset.tag === 'h1') toast('文章标题已经是 H1，一页只用一个 H1；正文请从 H2 开始'); else setTag(t.dataset.tag); return; }
  if (t.dataset.preset !== undefined) { setStyle({ [t.closest('[data-size]').dataset.size]: t.dataset.preset ? Number(t.dataset.preset) : null }); return; }
  if (t.dataset.step) {
    const box = t.closest('[data-size]'), key = box.dataset.size;
    const now = Number($('input', box).value) || 0;
    setStyle({ [key]: Math.min(A.SIZE_MAX, Math.max(A.SIZE_MIN, now + Number(t.dataset.step))) }); return;
  }
  if (t.dataset.color !== undefined) { setStyle({ color: t.dataset.color || null }); return; }
  if (t.dataset.weight) {
    const { list } = styleTargets(), tag = list[0] && A.textTag(list[0].node.toJSON());
    const w = Number(t.dataset.weight);
    setStyle({ weight: tag && A.TEXT_DEFAULTS[tag].weight === w ? null : w }); return;
  }
  if (t.id === 'sp-reset') { setStyle(Object.fromEntries(A.STYLE_KEYS.map(k => [k, null]))); toast('已恢复默认样式'); return; }
  if (t.id === 'sp-sync') {
    const { list } = styleTargets(); if (!list.length) return;
    const src = list[0].node, tag = A.textTag(src.toJSON());
    const others = sameKind(tag, new Set(list.map(x => x.pos)));
    setStyle(Object.fromEntries(A.STYLE_KEYS.map(k => [k, src.attrs[k] ?? null])), others);
    toast(`已同步到其他 ${others.length} 处${TAG_NAMES[tag]}`);
  }
});
for (const box of $$('[data-size]', stylePop)) {
  const input = $('input', box), key = box.dataset.size;
  const commit = () => { const v = A.cleanSize(input.value); if (v !== null) setStyle({ [key]: v }); else paintStyle(); };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = (Number(input.value) || 0) + (e.key === 'ArrowUp' ? 1 : -1); input.value = String(Math.min(A.SIZE_MAX, Math.max(A.SIZE_MIN, v))); commit(); }
  });
}
$('#sp-picker').addEventListener('input', e => setStyle({ color: A.cleanColor(e.target.value) }));
$('#sp-hex').addEventListener('input', e => { const c = A.cleanColor(e.target.value); if (c && /^#?[0-9a-f]{6}$/i.test(e.target.value.trim())) setStyle({ color: c }); });
$('#sp-hex').addEventListener('change', e => { const v = e.target.value.trim(); if (!v) setStyle({ color: null }); else { const c = A.cleanColor(v); if (c) setStyle({ color: c }); } paintStyle(); });

/* ---------- link popover ---------- */
const linkPop = $('#linkpop'), linkInput = $('#link-input');
let linkMode = { insert: false };
function guideList(q) {
  const t = q.toLowerCase().trim();
  return D.catalog.filter(a => a.status !== 'draft' && a.slug !== built?.record.slug && (!t || a.title.toLowerCase().includes(t) || a.slug.includes(t))).slice(0, 6);
}
function paintSuggest() {
  const v = linkInput.value;
  const show = !/^https?:/i.test(v);
  const list = show ? guideList(v) : [];
  $('#link-suggest').innerHTML = list.map(a => `<li><button type="button" data-guide="${esc(a.slug)}"><b>${esc(a.title)}</b><span>${esc(a.slug)}.html</span></button></li>`).join('');
}
function openLink({ insert = false } = {}) {
  linkMode = { insert };
  const href = editor.getAttributes('link').href || '';
  linkInput.value = href;
  $('#link-error').hidden = true;
  $('#link-remove').hidden = !href;
  paintSuggest();
  const { from } = editor.state.selection;
  const c = editor.view.coordsAtPos(from);
  linkPop.hidden = false;
  const w = linkPop.offsetWidth;
  linkPop.style.left = `${Math.max(8, Math.min(c.left, innerWidth - w - 8))}px`;
  linkPop.style.top = `${Math.min(c.bottom + 8, innerHeight - linkPop.offsetHeight - 8)}px`;
  linkInput.focus(); linkInput.select();
}
function closeLink() { linkPop.hidden = true; }
function applyLink(href, text) {
  href = href.trim();
  if (/^http:\/\//i.test(href)) href = href.replace(/^http:/i, 'https:');
  if (/^www\./i.test(href)) href = `https://${href}`;
  const problem = A.linkProblem(href);
  if (problem) { $('#link-error').textContent = problem; $('#link-error').hidden = false; return; }
  const chain = editor.chain().focus();
  if (editor.state.selection.empty && !editor.isActive('link')) {
    chain.insertContent({ type: 'text', text: text || href, marks: [{ type: 'link', attrs: { href } }] }).run();
  } else chain.extendMarkRange('link').setLink({ href }).run();
  closeLink();
}
linkInput.addEventListener('input', paintSuggest);
linkInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); const first = $('#link-suggest [data-guide]'); if (first && linkInput.value && !/^https?:|\.html/.test(linkInput.value)) first.click(); else applyLink(linkInput.value); }
  if (e.key === 'Escape') { closeLink(); editor.commands.focus(); }
});
$('#link-suggest').addEventListener('click', e => {
  const b = e.target.closest('[data-guide]'); if (!b) return;
  const a = D.catalog.find(x => x.slug === b.dataset.guide);
  applyLink(`${a.slug}.html`, a.title);
});
$('#link-apply').addEventListener('click', () => applyLink(linkInput.value));
$('#link-remove').addEventListener('click', () => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); closeLink(); });

/* ================= title, intro, cover ================= */
const titleEl = $('#title'), introEl = $('#intro');
const autosize = el => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
for (const [el, key, next] of [[titleEl, 'title', () => introEl.focus()], [introEl, 'intro', () => editor.commands.focus('start')]]) {
  el.addEventListener('input', () => { el.value = el.value.replace(/\n/g, ' '); current.fields[key] = el.value; autosize(el); refresh(); dirty(); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); next(); } });
}

const coverDrop = $('#cover-drop');
function paintCover() {
  const c = current.fields.cover;
  const src = c ? (c.kind === 'upload' ? c.data : c.src) : '';
  $('#cover-img').hidden = !src; $('#cover-tools').hidden = !src; $('#cover-empty').hidden = Boolean(src);
  if (src) $('#cover-img').src = src; else $('#cover-img').removeAttribute('src');
  coverDrop.classList.toggle('has-image', Boolean(src));
  coverDrop.setAttribute('aria-label', src ? '封面图：可以更换或移除' : '添加封面图：点击选择、拖入或粘贴图片');
  $('#f-coverAlt').value = c?.alt || ''; $('#f-coverCaption').value = c?.caption || '';
  $('#f-coverAlt').disabled = $('#f-coverCaption').disabled = !c;
}
async function setCoverFile(file) {
  try {
    const img = await readImage(file);
    const old = current.fields.cover;
    const staleAlt = old?.kind === 'library' && old.alt === D.catalog.find(a => a.cover.src === old.src)?.cover.alt;
    current.fields.cover = { kind: 'upload', ...img, alt: staleAlt ? '' : old?.alt || '', caption: old?.caption || '' };
    paintCover(); refresh(); dirty();
    toast(current.fields.cover.alt ? `封面已更新（${img.width}×${img.height}）` : '封面已更新，请到“设置”里写一句图片说明');
  } catch (e) { toast(e.message === 'size' ? '图片超过 25 MB，请换一张小一点的' : '这个文件不是可用的图片（支持 JPG、PNG、WebP）'); }
}
coverDrop.addEventListener('click', e => {
  if (e.target.closest('#cover-library-btn')) { e.stopPropagation(); return openLibrary(); }
  if (e.target.closest('#cover-remove')) { current.fields.cover = null; paintCover(); refresh(); dirty(); return; }
  if (e.target.closest('#cover-change') || !current.fields.cover) $('#cover-file').click();
});
coverDrop.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === coverDrop) { e.preventDefault(); $('#cover-file').click(); } });
coverDrop.addEventListener('paste', e => { const f = imageFiles(e.clipboardData?.files)[0]; if (f) { e.preventDefault(); setCoverFile(f); } });
for (const type of ['dragenter', 'dragover']) coverDrop.addEventListener(type, e => { e.preventDefault(); coverDrop.classList.add('is-over'); });
for (const type of ['dragleave', 'drop']) coverDrop.addEventListener(type, () => coverDrop.classList.remove('is-over'));
coverDrop.addEventListener('drop', e => { e.preventDefault(); const f = imageFiles(e.dataTransfer?.files)[0]; if (f) setCoverFile(f); });
$('#cover-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) setCoverFile(f); });
$('#image-file').addEventListener('change', e => {
  const picked = e.target.files.length, files = imageFiles(e.target.files); e.target.value = '';
  if (picked && !files.length) return toast('这个文件不是可用的图片（支持 JPG、PNG、WebP）');
  insertImages(files, imageTarget);
});

function openLibrary() {
  const seen = new Set();
  $('#library-grid').innerHTML = D.catalog.filter(a => a.cover && !seen.has(a.cover.src) && seen.add(a.cover.src))
    .map(a => `<button type="button" data-src="${esc(a.cover.src)}" aria-label="${esc(a.cover.alt)}"><img src="${esc(a.cover.src)}" alt="" loading="lazy"></button>`).join('');
  $('#library').showModal();
}
$('#library-grid').addEventListener('click', e => {
  const b = e.target.closest('[data-src]'); if (!b) return;
  const a = D.catalog.find(x => x.cover.src === b.dataset.src);
  const old = current.fields.cover;
  current.fields.cover = { kind: 'library', src: a.cover.src, width: a.cover.width, height: a.cover.height, alt: old?.alt && old.kind !== 'library' ? old.alt : a.cover.alt, caption: old?.caption || '' };
  $('#library').close(); paintCover(); refresh(); dirty();
});

/* ================= settings ================= */
const form = $('#settings');
function rowsHTML(list) {
  return list.map((l, i) => `<li class="row" data-i="${i}">
    <label><span class="sr-only">名称</span><input data-k="title" value="${esc(l.title)}" placeholder="来源名称，例如 Ford: 2024 F-150 specifications"></label>
    <label><span class="sr-only">网址</span><input data-k="url" value="${esc(l.url)}" placeholder="https://…" inputmode="url" spellcheck="false"></label>
    <button type="button" class="icon-btn" data-remove aria-label="删除这一条"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></li>`).join('');
}
function paintRows() { $('#sources').innerHTML = rowsHTML(current.fields.sources); }
const seenPrices = new Map();   // SKU -> today's store price, for the list and the preview
const catalogByUrl = () => new Map(D.products.map(p => [p.url, p]));
function paintProducts() {
  const catalog = catalogByUrl();
  $('#products').innerHTML = current.fields.productLinks.map((l, i) => {
    const card = productFor(l, catalog);
    const price = l.price || seenPrices.get(l.sku);
    return `<li data-i="${i}">${card?.image ? `<img src="${esc(card.image)}" alt="" referrerpolicy="no-referrer">` : '<span class="picked-blank"></span>'}
      <div><b>${esc(l.title || card?.name || l.url)}</b><span>${[l.sku ? `SKU ${esc(l.sku)}` : '', price ? esc(price) : ''].filter(Boolean).join(' · ') || esc(l.url)}</span></div>
      <button type="button" class="icon-btn" data-drop aria-label="删掉这个产品"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></li>`;
  }).join('');
}
async function storeProduct(sku) {
  const res = await fetch(A.PRODUCT_API + encodeURIComponent(sku));
  const info = (await res.json())?.data?.product_info;
  if (info?.format_sale_price) seenPrices.set(sku, info.format_sale_price);
  return A.productFromStore(info);
}
/** Fill in today's prices for the open draft's products. */
async function loadPrices() {
  const missing = current.fields.productLinks.filter(l => l.sku && !seenPrices.has(l.sku)).map(l => l.sku);
  if (!missing.length) return;
  await Promise.allSettled(missing.map(storeProduct));
  paintProducts(); refresh();
}
function addProduct(link) {
  if (current.fields.productLinks.some(l => l.url === link.url)) return false;
  current.fields.productLinks.push(link);
  paintProducts(); refresh(); dirty();
  return true;
}
const skuFail = (message, manual = true) => { $('#sku-error').textContent = message; $('#sku-error').hidden = false; if (manual) $('#sku-manual').open = true; };
async function addBySku() {
  const typed = $('#f-sku').value.trim();
  $('#sku-error').hidden = true;
  if (!typed) return skuFail('先填 SKU 或商品页网址', false);
  const sku = A.skuFromInput(typed, D.skuIndex);
  if (!sku) return skuFail(`编辑器里没有「${typed}」这个编码。可以贴商品页网址，或在下面手动填。`);
  const draft = current, button = $('#sku-btn');
  button.disabled = true; button.textContent = '查询中…';
  let product = null, offline = false;
  try { product = await storeProduct(sku); } catch { offline = true; }
  button.disabled = false; button.textContent = '添加';
  if (draft !== current) return;
  if (offline) return skuFail('现在连不上商城。过一会儿再点，或在下面手动填。');
  if (!product) return skuFail(`商城里查不到 SKU ${sku}。核对一下，或在下面手动填。`);
  if (!addProduct(product)) return skuFail('这个产品已经在列表里了', false);
  $('#f-sku').value = '';
}
$('#sku-btn').addEventListener('click', addBySku);
$('#f-sku').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addBySku(); } });
$('#m-add').addEventListener('click', () => {
  const [title, url, image, price] = ['#m-title', '#m-url', '#m-image', '#m-price'].map(s => $(s).value.trim());
  $('#sku-error').hidden = true;
  if (!title || !url || !image) return skuFail('手动添加要填名称、商品页网址和主图网址');
  if (![url, image].every(v => /^https:\/\//i.test(v) && !A.linkProblem(v))) return skuFail('两个网址都要是 https:// 开头的完整网址');
  if (!addProduct({ title, url, image, ...(price ? { price } : {}) })) return skuFail('这个产品已经在列表里了', false);
  for (const s of ['#m-title', '#m-url', '#m-image', '#m-price']) $(s).value = '';
  $('#sku-manual').open = false;
});
$('#products').addEventListener('click', e => {
  const row = e.target.closest('[data-drop]')?.closest('[data-i]'); if (!row) return;
  current.fields.productLinks.splice(Number(row.dataset.i), 1);
  paintProducts(); refresh(); dirty();
});
function paintRelated() {
  const f = current.fields, slug = built?.record.slug;
  const options = D.catalog.filter(a => a.status !== 'draft' && a.slug !== slug && a.id !== current.sourceId);
  $('#related').innerHTML = options.map(a => `<label class="rel"><input type="checkbox" value="${esc(a.slug)}"${f.related.includes(a.slug) ? ' checked' : ''}${!f.related.includes(a.slug) && f.related.length >= 3 ? ' disabled' : ''}><span>${esc(a.title)}<small>${esc(A.CATEGORIES.find(([id]) => id === a.category)?.[2] || '')}</small></span></label>`).join('');
}
function fillSettings() {
  const f = current.fields;
  $('#f-category').value = f.category;
  $('#f-slug').value = f.slug; $('#f-slugAuto').checked = f.slugAuto; $('#f-slugAuto').closest('.check').hidden = Boolean(current.sourceId);
  for (const k of ['seoTitle', 'description', 'publishedAt', 'approvalRef', 'rightsNote']) $(`#f-${k}`).value = f[k] || '';
  $('#f-rights').value = f.rights; $('#f-pinTop').checked = f.pinTop;
  $('#pin-field').hidden = Boolean(current.sourceId);
  const original = originalRecord();
  $('#status-legacy').hidden = original?.status !== 'legacy-demo';
  for (const r of form.elements.status) r.checked = r.value === f.status;
  paintRows(); paintProducts(); paintCover(); paintRelated(); paintStatus();
}
function paintStatus() {
  const f = current.fields;
  $('#approval-field').hidden = f.status !== 'approved';
  $('#rights-note-field').hidden = f.rights !== 'licensed';
}
form.addEventListener('input', e => {
  const el = e.target, f = current.fields;
  const row = el.closest('.row');
  if (row) { const list = f[row.parentElement.dataset.list]; list[Number(row.dataset.i)][el.dataset.k] = el.value; }
  else if (el.name === 'slug') { el.value = el.value.toLowerCase().replace(/\s+/g, '-'); f.slug = el.value; f.slugAuto = false; $('#f-slugAuto').checked = false; }
  else if (el.name === 'slugAuto') { f.slugAuto = el.checked; if (el.checked) { f.slug = A.slugify(f.title); el.form.elements.slug.value = f.slug; } }
  else if (el.name === 'coverAlt' && f.cover) f.cover.alt = el.value;
  else if (el.name === 'coverCaption' && f.cover) f.cover.caption = el.value;
  else if (el.name === 'status') { f.status = el.value; paintStatus(); }
  else if (el.name === 'pinTop') f.pinTop = el.checked;
  else if (el.closest('.sku-add, .sku-manual')) return;   // saved when the product is added
  else if (el.closest('#related')) {
    f.related = $$('#related input:checked').map(i => i.value);
    paintRelated();
  } else if (el.name in f) { f[el.name] = el.value; if (el.name === 'rights') paintStatus(); }
  refresh(); dirty();
});
form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('click', e => {
  const add = e.target.closest('[data-add]');
  if (add) {
    const name = add.dataset.add; current.fields[name].push({ title: '', url: '' }); paintRows();
    $(`#${name} .row:last-child input`).focus(); dirty(); return;
  }
  const rm = e.target.closest('[data-remove]');
  if (rm) { const row = rm.closest('.row'); current.fields[row.parentElement.dataset.list].splice(Number(row.dataset.i), 1); paintRows(); refresh(); dirty(); }
});

/* ================= derived state, preview, checks ================= */
const originalRecord = () => current?.sourceId ? D.catalog.find(a => a.id === current.sourceId) || null : null;
function refresh() {
  const original = originalRecord();
  current.doc = editor.getJSON();
  built = A.buildRecord(current, { catalog: D.catalog, original, preview: true, previewSrc: id => current.images[id]?.data });
  const f = current.fields, rec = built.record;
  if (f.slugAuto && !original) { f.slug = rec.slug; if (document.activeElement !== $('#f-slug')) $('#f-slug').value = rec.slug; }
  $('#kicker').textContent = rec.categoryLabel;
  $('#docs-name').textContent = rec.title || '未命名文章';
  document.title = `${rec.title || '未命名文章'} · OEDRO 文章编辑器`;
  const minutes = readingMinutes(rec);
  $('#word-count').textContent = `${built.words.toLocaleString('en-US')} 词 · ${minutes} 分钟`;
  $('#reading').textContent = `${minutes} 分钟`;
  paintPreview(rec);
  paintChecks(rec);
}
const refreshSoon = debounce(() => refresh(), 150);

function previewHTML(rec) {
  const c = current.fields.cover;
  // The templates ask for web-sized copies, which do not exist yet for a new photo: show the photo itself.
  const fresh = !rec.cover || c.kind === 'upload';
  const cover = fresh ? { src: 'assets/__cover__.jpg', alt: rec.cover?.alt || '', width: rec.cover?.width || 1200, height: rec.cover?.height || 900 } : rec.cover;
  const shown = { ...rec, title: rec.title || 'Untitled guide', description: rec.description || 'Your intro answers the reader’s question in one or two sentences.', cover };
  const visible = D.catalog.filter(a => visibleIn(a, D.config.mode) && a.id !== rec.id);
  const related = (rec.related.length ? rec.related.map(s => visible.find(a => a.slug === s)).filter(Boolean)
    : visible.filter(a => a.category === rec.category)).slice(0, D.editorial.relatedLimit);
  const footer = D.editorial.footerArticleIds.map(id => D.catalog.find(a => a.id === id)).filter(Boolean);
  const catalog = catalogByUrl();
  const products = rec.productLinks.map(l => productFor(l, catalog)).filter(p => p?.available);
  const page = articlePage({ article: shown, relatedArticles: related, products, store: D.store });
  const html = shell({ ...page, active: 'blog', assetPrefix: '', footerArticles: footer, store: D.store, head: '<meta name="robots" content="noindex">' })
    .replace(/data-price-sku="(\d+)"><\/span>/g, (m, sku) => `data-price-sku="${sku}">${esc(seenPrices.get(sku) || '')}</span>`);
  if (!fresh) return html;
  const src = rec.cover ? c.data : PLACEHOLDER_COVER;
  return html.replace(/ srcset="assets\/__cover__[^"]*"/g, '').replace(/assets\/__cover__-(?:640|1280)\.webp/g, () => src);
}
const frame = $('#preview');
function paintPreview(rec) {
  const html = previewHTML(rec);
  if (html === lastPreview) return;
  lastPreview = html;
  const doc = frame.contentDocument;
  if (frame.dataset.ready && doc?.querySelector('main')) {
    const next = new DOMParser().parseFromString(html, 'text/html');
    doc.title = next.title;
    doc.querySelector('main').innerHTML = next.querySelector('main').innerHTML;
  } else frame.srcdoc = html;
}
frame.addEventListener('load', () => {
  frame.dataset.ready = '1';
  frame.contentDocument.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    const href = a.getAttribute('href') || '';
    e.preventDefault();
    if (href.startsWith('#')) { frame.contentDocument.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ behavior: 'smooth' }); return; }
    toast('预览里的链接不跳转，发布后可以正常打开');
  });
});

const viewport = $('#viewport'), device = $('#device');
function layout() {
  const vw = viewport.clientWidth, vh = viewport.clientHeight;
  if (!vw || !vh) return;
  if (viewport.dataset.device !== 'mobile') {
    const w = viewport.dataset.device === 'wide' ? 1920 : 1280, s = Math.min(1, vw / w);
    frame.style.width = `${w}px`; frame.style.height = `${Math.max(400, vh / s)}px`;
    device.style.transform = `scale(${s})`; device.style.left = `${Math.max(0, (vw - w * s) / 2)}px`;
  } else {
    const w = 390, h = 844, s = Math.min(1, (vh - 24) / (h + 24), (vw - 16) / (w + 24));
    frame.style.width = `${w}px`; frame.style.height = `${h}px`;
    device.style.transform = `scale(${s})`; device.style.left = `${Math.max(0, (vw - (w + 24) * s) / 2)}px`;
  }
}
new ResizeObserver(layout).observe(viewport);
$$('button[data-device]').forEach(b => b.addEventListener('click', () => {
  $$('button[data-device]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  viewport.dataset.device = b.dataset.device; layout();
}));

function audit(rec) {
  const checks = [];
  const add = (weight, level, title, detail, field) => checks.push({ weight, level, title, detail, field });
  const t = rec.seoTitle.length;
  add(20, !t ? 'bad' : t >= 30 && t <= 60 ? 'ok' : t >= 20 && t <= 70 ? 'warn' : 'bad', `SEO 标题 ${t} 字符`, t >= 30 && t <= 60 ? '长度合适，搜索结果里能完整显示' : t > 60 ? '超过 60 字符，搜索结果可能截断' : '偏短，建议 30–60 字符，写清主题', 'seoTitle');
  const d = rec.description.length;
  add(20, !d ? 'bad' : d >= 70 && d <= 160 ? 'ok' : (d >= 50 && d < 70) || (d > 160 && d <= 180) ? 'warn' : 'bad', `SEO 描述 ${d} 字符`, d >= 70 && d <= 160 ? '长度合适' : d > 160 ? '超过 160 字符，可能被截断' : '建议 70–160 字符，说明读者能得到什么', 'description');
  const slug = rec.slug, dup = D.catalog.some(a => a.slug === slug && a.id !== current.sourceId);
  const slugOk = A.isSlug(slug) && !A.RESERVED_SLUGS.has(slug) && !dup && slug.length <= 60;
  add(15, slugOk ? 'ok' : 'bad', '文章网址', !slug ? '还没有网址' : dup ? '和已有文章的网址重复' : A.RESERVED_SLUGS.has(slug) ? '这是站点保留的网址，请换一个' : slug.length > 60 ? '超过 60 字符，建议精简' : slugOk ? `/guides/${slug}.html` : '只用小写字母、数字和单个连字符', 'slug');
  const missingAlt = built.body.images.filter(i => !i.alt).length, coverAlt = rec.cover?.alt?.length || 0;
  add(15, !rec.cover ? 'bad' : coverAlt < 5 || missingAlt ? 'warn' : 'ok', '图片说明', !rec.cover ? '还没有封面' : coverAlt < 5 ? '封面缺少图片说明' : missingAlt ? `正文有 ${missingAlt} 张图片缺少说明` : `封面${built.body.images.length ? `和正文 ${built.body.images.length} 张图片` : ''}都有说明`, rec.cover ? 'coverAlt' : 'cover');
  const h2 = built.body.headings.filter(x => x === 2).length;
  let skip = false, prev = 1; for (const lv of built.body.headings) { if (lv > prev + 1) skip = true; prev = lv; }
  add(15, skip || h2 < 2 ? (h2 ? 'warn' : 'bad') : 'ok', '小节结构', skip ? '子标题前面要先有小标题' : h2 < 2 ? '至少用 2 个小标题，会自动生成文章目录' : `${h2} 个小节，结构清楚`, 'body');
  const w = built.words;
  add(10, w >= 300 ? 'ok' : w >= 150 ? 'warn' : 'bad', `正文 ${w} 词`, w >= 300 ? '内容量足够' : '建议至少 300 词，把问题回答完整', 'body');
  const internal = built.body.links.some(h => /^[a-z0-9-]+\.html/.test(h));
  add(5, internal ? 'ok' : 'warn', '站内链接', internal ? '已链接到其他指南' : '链接一篇相关指南，方便读者继续看（输入 / 选“链接到其他指南”）', 'body');
  const score = Math.round(checks.reduce((s, c) => s + (c.level === 'ok' ? c.weight : c.level === 'warn' ? c.weight / 2 : 0), 0));
  return { checks, score };
}
function paintChecks(rec) {
  const { checks, score } = audit(rec);
  $$('[data-score]').forEach(el => { el.textContent = score; el.dataset.level = score >= 85 ? 'ok' : score >= 60 ? 'warn' : 'bad'; });
  const meter = $('#score-meter');
  meter.style.strokeDashoffset = String(119.4 * (1 - score / 100));
  meter.style.stroke = score >= 85 ? 'var(--ok)' : score >= 60 ? 'var(--warn)' : 'var(--bad)';
  $('#score').setAttribute('aria-label', `SEO 得分 ${score} / 100`);
  $('#checks').innerHTML = checks.map(c => `<li class="${c.level}"><button type="button" data-field="${c.field}"><b>${esc(c.title)}</b><span>${esc(c.detail)}</span></button></li>`).join('');
  const cut = (s, n) => s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
  $('#serp-url').textContent = `www.oedro.com › guides › ${rec.slug || '…'}`;
  $('#serp-title').textContent = cut(rec.seoTitle || '页面标题', 60);
  $('#serp-desc').textContent = cut(rec.description || '页面描述会显示在这里。', 160);
  const counter = (name, len, lo, hi) => { const el = $(`[data-count=${name}]`); el.textContent = `${len} / ${hi}`; el.className = len >= lo && len <= hi ? 'is-ok' : len > hi ? 'is-bad' : ''; };
  counter('seoTitle', rec.seoTitle.length, 30, 60);
  counter('description', rec.description.length, 70, 160);
  const problems = A.publishProblems(current, built, { catalog: D.catalog, originalId: current.sourceId, products: D.products });
  $('#problems').innerHTML = problems.length
    ? problems.map(p => `<li><button type="button" data-field="${p.field}">${esc(p.text)}</button></li>`).join('')
    : '<li class="done">都齐了，可以发布</li>';
  $('#publish-btn').dataset.ready = String(!problems.length);
}

/* ---------- jump to a field ---------- */
const FIELD_TARGETS = {
  title: ['write', '#title'], intro: ['write', '#intro'], body: ['write', null], cover: ['write', '#cover-drop'],
  slug: ['settings', '#f-slug'], seoTitle: ['settings', '#f-seoTitle'], description: ['settings', '#f-description'], coverAlt: ['settings', '#f-coverAlt'],
  sources: ['settings', '#sources'], productLinks: ['settings', '#products'], approvalRef: ['settings', '#f-approvalRef'], rights: ['settings', '#f-rightsNote']
};
function goField(field) {
  const [view, sel] = FIELD_TARGETS[field] || ['write', null];
  setView(view);
  requestAnimationFrame(() => {
    if (field === 'body') return editor.commands.focus();
    if (field === 'sources' && !current.fields.sources.length) { $('[data-add=sources]').click(); return; }
    const el = $(sel); const input = el?.matches('input,textarea,select,[tabindex]') ? el : el?.querySelector('input');
    (input || el)?.scrollIntoView({ block: 'center' }); (input || el)?.focus();
  });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-field]'); if (b && !b.closest('#publish')) goField(b.dataset.field); });

/* ================= views ================= */
const desk = $('.desk');
const wide = matchMedia('(min-width: 1100px)');
function setView(view) {
  if (wide.matches && view === 'write') view = desk.dataset.panel || 'preview';
  desk.dataset.view = view;
  if (view !== 'write') desk.dataset.panel = view;
  const panel = desk.dataset.panel || 'preview';
  for (const b of $$('.views [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  for (const b of $$('.panel-tabs [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === panel));
  for (const name of ['preview', 'settings', 'checks']) $(`#pane-${name}`).hidden = (wide.matches ? panel : view) !== name;
  requestAnimationFrame(layout);
}
$$('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
wide.addEventListener('change', () => setView(desk.dataset.view));

/* ================= 文章 / 车型 ================= */
function setSection(section) {
  document.body.dataset.section = section;
  for (const b of $$('[data-section-tab]')) b.setAttribute('aria-pressed', String(b.dataset.sectionTab === section));
  $('.desk').hidden = section !== 'articles';
  $('#trucks').hidden = section !== 'trucks';
  $('.docs').hidden = $('.views').hidden = section !== 'articles';
  if (section === 'trucks') { toggleStyle(false); vehicles.show(); }
  else requestAnimationFrame(() => { layout(); autosize(titleEl); autosize(introEl); });
  try { history.replaceState(null, '', section === 'trucks' ? '#trucks' : location.pathname + location.search); } catch {}
}
for (const b of $$('[data-section-tab]')) b.addEventListener('click', () => setSection(b.dataset.sectionTab));

/* ================= drafts menu ================= */
const docsBtn = $('#docs-btn'), docsMenu = $('#docs-menu');
function paintDocs() {
  const sorted = [...drafts].sort((a, b) => b.updatedAt - a.updatedAt);
  $('#doc-list').innerHTML = sorted.map(d => `<li class="${d.id === current.id ? 'is-current' : ''}"><button type="button" data-open="${d.id}"><b>${esc(d.fields.title.trim() || '未命名文章')}</b><span>${d.sourceId ? '修改已有文章 · ' : ''}${dayLabel(d.updatedAt)}</span></button><button type="button" class="icon-btn" data-delete="${d.id}" aria-label="删除草稿：${esc(d.fields.title.trim() || '未命名文章')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 6h10M8 6V4h4v2M6.5 6l.7 10h5.6l.7-10"/></svg></button></li>`).join('');
  $('#site-list').innerHTML = D.catalog.map(a => `<li><button type="button" data-edit="${esc(a.id)}"><b>${esc(a.title)}</b><span>${esc(a.slug)}.html</span></button></li>`).join('');
}
function toggleDocs(open = docsMenu.hidden) {
  docsMenu.hidden = !open; docsBtn.setAttribute('aria-expanded', String(open));
  if (open) { paintDocs(); $('#new-doc').focus(); }
}
docsBtn.addEventListener('click', e => { e.stopPropagation(); toggleDocs(); });
document.addEventListener('click', e => {
  if (!docsMenu.hidden && !e.target.closest('.docs')) toggleDocs(false);
  if (!linkPop.hidden && !e.target.closest('#linkpop') && !e.target.closest('[data-cmd=link]')) closeLink();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!docsMenu.hidden) { toggleDocs(false); docsBtn.focus(); }
  if (!linkPop.hidden) { closeLink(); editor.commands.focus(); }
  else if (!stylePop.hidden && e.target.closest?.('.prose')) toggleStyle(false);
});
async function switchTo(d) {
  await flushSave();
  current = d; lastPreview = '';
  editor.commands.setContent(d.doc, { emitUpdate: false });
  editor.view.updateState(editor.state.constructor.create({ doc: editor.state.doc, plugins: editor.state.plugins }));
  titleEl.value = d.fields.title; introEl.value = d.fields.intro;
  requestAnimationFrame(() => { autosize(titleEl); autosize(introEl); });
  refresh(); fillSettings(); paintToolbar(); loadPrices();
  try { localStorage.setItem('oedro-guides-editor-current', d.id); } catch {}
}
$('#new-doc').addEventListener('click', async () => {
  const d = newDraft(); drafts.push(d); toggleDocs(false); await switchTo(d); await saveNow(); setView('write'); titleEl.focus();
});
docsMenu.addEventListener('click', async e => {
  const open = e.target.closest('[data-open]'), del = e.target.closest('[data-delete]'), edit = e.target.closest('[data-edit]');
  if (open) { toggleDocs(false); await switchTo(drafts.find(d => d.id === open.dataset.open)); }
  if (del) {
    const d = drafts.find(x => x.id === del.dataset.delete);
    if (!confirm(`删除草稿“${d.fields.title.trim() || '未命名文章'}”？删除后无法恢复。`)) return;
    drafts = drafts.filter(x => x !== d); await removeDraft(d.id);
    if (d === current) { if (!drafts.length) drafts.push(newDraft()); current = null; await switchTo(drafts.sort((a, b) => b.updatedAt - a.updatedAt)[0]); }
    paintDocs(); toast('草稿已删除');
  }
  if (edit) {
    toggleDocs(false);
    const existing = drafts.find(d => d.sourceId === edit.dataset.edit);
    if (existing) { await switchTo(existing); toast('已打开这篇文章的修改稿'); return; }
    const d = draftFromRecord(D.catalog.find(a => a.id === edit.dataset.edit));
    drafts.push(d); await switchTo(d); await saveNow(); toast('已打开，修改后在“发布”里生成新文件');
  }
});
$('#backup-doc').addEventListener('click', async () => {
  toggleDocs(false); await flushSave();
  const name = A.slugify(current.fields.title) || 'draft';
  download(`${name}.oedro-draft.json`, new Blob([JSON.stringify({ kind: 'oedro-guides-draft', draft: current })], { type: 'application/json' }));
  toast('草稿备份已下载');
});
$('#import-md').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; toggleDocs(false);
  if (!file) return;
  if (file.name.endsWith('.json')) {
    try {
      const { kind, draft } = JSON.parse(await file.text());
      if (kind !== 'oedro-guides-draft' || !draft?.fields || !draft.doc) throw new Error();
      const d = { ...newDraft({ ...A.blankFields(), ...draft.fields }, draft.doc), images: draft.images || {}, sourceId: draft.sourceId || null };
      drafts.push(d); await switchTo(d); await saveNow(); toast('草稿备份已导入');
    } catch { toast('这个文件不是编辑器的草稿备份'); }
    return;
  }
  if (file.size > 1024 * 1024) return toast('文件超过 1 MB，请拆分后导入');
  const d = draftFromMarkdown(await file.text()); drafts.push(d); await switchTo(d); await saveNow(); toast(`已导入 ${file.name}`);
});

function docFromHTML(html) { return generateJSON(html || '<p></p>', EXTENSIONS); }
function draftFromMarkdown(text) {
  const { fields, markdown } = A.parseMarkdownFile(text);
  let md = markdown;
  const tail = md.match(/\n##\s+(Sources|Sources & further reading|References|参考来源)\s*\n([\s\S]*)$/i);
  if (tail) {
    const links = [...tail[2].matchAll(/\[([^\]]+)\]\((https:[^)\s]+)\)/g)].map(m => ({ title: m[1], url: m[2] }));
    if (links.length) { fields.sources = links; md = md.slice(0, tail.index) + '\n'; }
  }
  return newDraft(fields, docFromHTML(cleanPastedHTML(marked.parse(md))));
}
function draftFromRecord(a) {
  const f = A.blankFields();
  Object.assign(f, {
    title: a.title, intro: a.intro, category: a.category, slug: a.slug, slugAuto: false,
    seoTitle: a.seoTitle === `${a.title} | OEDRO` ? '' : a.seoTitle, description: a.description === a.intro ? '' : a.description,
    publishedAt: a.publishedAt || '', status: a.status, approvalRef: a.approval?.reference || '', pinTop: false,
    cover: a.cover ? { kind: 'library', src: a.cover.src, alt: a.cover.alt, caption: a.cover.caption || '', width: a.cover.width, height: a.cover.height } : null,
    sources: structuredClone(a.sources || []), productLinks: structuredClone(a.productLinks || []), related: [...(a.related || [])]
  });
  const d = newDraft(f, docFromHTML(a.bodyHtml));
  d.sourceId = a.id;
  return d;
}
function migrateV1() {
  try {
    const raw = localStorage.getItem('oedro-guides-editor-v1');
    if (!raw || localStorage.getItem('oedro-guides-editor-v1-moved')) return [];
    const old = JSON.parse(raw).drafts || [];
    localStorage.setItem('oedro-guides-editor-v1-moved', '1');
    return old.filter(o => o.fields?.title || o.fields?.body).map(o => {
      const f = A.blankFields(), of = o.fields;
      Object.assign(f, { title: of.title || '', intro: of.intro || '', category: of.category || 'ownership', slug: of.slug || '', slugAuto: of.slugAuto !== false, seoTitle: of.seoTitle || '', description: of.description || '', publishedAt: of.publishedAt || '', status: 'draft' });
      if (of.coverData) f.cover = { kind: 'upload', data: of.coverData, width: of.coverW, height: of.coverH, alt: of.coverAlt || '', caption: '', name: 'cover.jpg' };
      else if (of.coverSrc) { const c = D.catalog.find(a => a.cover.src === of.coverSrc)?.cover; if (c) f.cover = { kind: 'library', src: c.src, width: c.width, height: c.height, alt: of.coverAlt || c.alt, caption: '' }; }
      return newDraft(f, docFromHTML(cleanPastedHTML(marked.parse(of.body || ''))));
    });
  } catch { return []; }
}

/* ================= publish ================= */
async function sha256(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); }
const kb = n => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
// The files behind a download: the editor's own copy, or the repository for pictures published after it was set up.
function localSource() {
  const cache = new Map();
  const load = async path => {
    const res = await fetch(path);
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
    const target = D.publish.targets.find(t => t.branch);
    if (token() && target) return repoClient({ ...D.publish.gitlab, token: token() }).bytes(`public/${path}`, target.branch);
    throw new RepoError(`编辑器里没有 ${path} 这个文件。请把这句话发给网站同事，让编辑器更新一次。`);
  };
  const read = path => { if (!cache.has(path)) cache.set(path, load(path)); return cache.get(path); };
  return { read, id: async path => blobId(await read(path)), has: () => false };
}

/**
 * One package for the whole site: the open article (if any), guides the trucks point to, and the truck list.
 * data is what the site currently holds. source gives the id and bytes of its public files and says which
 * dist files the destination already has; without one the package only lists what would change.
 */
async function preparePackage(article, { data = D, config = D.config, source = localSource() } = {}) {
  const list = vehicles.list;
  const wanted = new Map(list.filter(v => v.draftId).map(v => [v.draftId, drafts.find(d => d.id === v.draftId)]));
  if (article) wanted.set(article.id, article);
  const entries = [];
  for (const draft of wanted.values()) {
    if (!draft) continue;
    const original = draft.sourceId ? data.catalog.find(a => a.id === draft.sourceId) || null : null;
    const result = A.buildRecord(draft, { catalog: data.catalog, original });
    const problems = A.publishProblems(draft, result, { catalog: data.catalog, originalId: draft.sourceId, products: data.products });
    if (problems.length) return { problems, result, draftId: draft.id };
    if (entries.some(e => e.result.record.slug === result.record.slug)) return { error: `有两篇草稿的网址都是 ${result.record.slug}，请到“设置”里改掉一篇` };
    entries.push({ draft, result, isNew: !original });
  }
  const truckProblems = vehicles.problems();
  if (truckProblems.length) return { truckProblems };

  const uploads = new Map();   // public path -> bytes
  const photos = [];           // originals that get a provenance line
  const keep = async (src, bytes, info) => { uploads.set(src, bytes); photos.push({ src, bytes, entry: A.provenanceEntry({ ...info, src, bytes: bytes.length, sha256: await sha256(bytes) }) }); };
  let articles = data.catalog;
  for (const { draft, result } of entries) {
    const { record, plan, body } = result;
    for (const [key, src] of plan) {
      const img = key === 'cover' ? draft.fields.cover : draft.images[key];
      if (key === 'cover') {
        if (!canWriteWebp()) throw new Error(WEBP_NEEDED);
        for (const [suffix, url] of Object.entries(await coverCopies(img.data))) uploads.set(src.replace(/\.jpg$/, suffix), dataURLBytes(url));
      }
      const alt = key === 'cover' ? record.cover.alt : (body.images.find(i => i.src === src)?.alt || '');
      await keep(src, dataURLBytes(img.data), { slug: record.slug, name: img.name, alt, caption: key === 'cover' ? record.cover.caption : '', rights: draft.fields.rights, rightsNote: draft.fields.rightsNote });
    }
    articles = A.mergeArticles(articles, record);
  }
  const links = [];
  for (const v of list) {
    const record = v.draftId ? entries.find(e => e.draft.id === v.draftId)?.result.record : null;
    links.push(A.vehicleLink(record ? { ...v, articleId: record.id } : v));
    const photo = v.imageId && vehicles.images[v.imageId];
    if (!photo) continue;
    uploads.set(A.truckThumb(v.image), dataURLBytes(photo.small));
    await keep(v.image, dataURLBytes(photo.data), { slug: 'guides-by-truck', name: photo.name, alt: v.label, rights: 'official', transform: 'Resized to at most 1000px and exported as WebP by the OEDRO Guides editor' });
  }
  let editorial = { ...data.editorial, vehicleLinks: links };
  const trucksChanged = JSON.stringify(links) !== JSON.stringify(data.editorial.vehicleLinks) || list.some(v => v.imageId);
  const provenance = A.mergeProvenance(data.provenance, photos.map(p => p.entry));
  let saved = articles;   // what goes into content/articles.json
  if (config.mode === 'release') {
    if (entries.some(e => e.result.record.status !== 'approved')) return { error: '正式站只发“审核通过”的文章，请到“设置”里改状态' };
    const release = A.releaseData(articles, editorial);
    if (release.hiddenTrucks.length) return { error: `这些车型指向的文章不会上正式站：${release.hiddenTrucks.join('、')}。请到“车型”里换一个链接` };
    saved = release.articles; editorial = release.editorial;
  }
  const site = renderSite({ articles: saved, faqs: data.faqs, config: editorial, store: data.store, products: data.products, provenance, designAssets: data.designAssets, mode: config.mode, origin: config.origin, base: config.base });

  const files = new Map();
  if (entries.length) files.set('content/articles.json', strToU8(A.jsonFile(saved)));
  if (trucksChanged || config.mode === 'release') files.set('content/editorial.json', strToU8(A.jsonFile(editorial)));
  if (photos.length) files.set('internal/asset-provenance.json', strToU8(A.jsonFile(provenance)));
  for (const [src, bytes] of uploads) files.set(`public/${src}`, bytes);
  const pkg = { entries, photos, files, site, links, trucksChanged, data: { catalog: saved, editorial, provenance } };
  if (!source) return pkg;

  const paths = ['site.js', ...site.publicAssets];
  const ids = new Map(await Promise.all(paths.map(async path => [path, uploads.has(path) ? await blobId(uploads.get(path)) : await source.id(path)])));
  const css = new TextDecoder().decode(await source.read('site.css'));
  const built = await versionSite(site, { css, ids, hash: text => blobId(strToU8(text)), origin: config.origin, base: config.base });
  for (const [path, content] of built.files) files.set(`dist/${path}`, strToU8(content));
  files.set(`dist/${built.names.get('site.css')}`, strToU8(built.css));
  const missing = paths.filter(path => !source.has(built.names.get(path)));
  const loaded = await Promise.all(missing.map(async path => uploads.get(path) || source.read(path)));
  missing.forEach((path, i) => files.set(`dist/${built.names.get(path)}`, loaded[i]));
  pkg.dist = new Set([...built.files.keys(), ...built.names.values()].map(path => `dist/${path}`));
  return pkg;
}

const publishDlg = $('#publish');
const onTrucks = () => document.body.dataset.section === 'trucks';

/* ---------- direct publish ---------- */
const TOKEN_KEY = 'oedro-guides-token';
// On a public demo address other pages share the browser storage: keep the token only while the page is open.
const PUBLIC_HOST = location.hostname.endsWith('github.io');
const tokenStore = () => PUBLIC_HOST ? sessionStorage : localStorage;
const token = () => { try { return tokenStore().getItem(TOKEN_KEY) || ''; } catch { return ''; } };
const setToken = value => { try { value ? tokenStore().setItem(TOKEN_KEY, value) : tokenStore().removeItem(TOKEN_KEY); } catch {} };

async function readRepo(repo, ref) {
  const entries = await Promise.all(Object.entries(DATA_FILES).map(async ([key, path]) => [key, await repo.json(path, ref)]));
  return Object.fromEntries(entries);
}
/** Replace the editor's copy of the site with what the repository holds now. */
function adopt(data) {
  Object.assign(D, data, { designFiles: data.designAssets?.files || D.designFiles });
  vehicles.rebase();
  paintRelated(); paintProducts(); refresh();
}
async function syncFromRepo() {
  const target = D.publish.targets.find(t => t.branch);
  if (!token() || !target) return;
  try {
    const repo = repoClient({ ...D.publish.gitlab, token: token() });
    adopt(await readRepo(repo, await repo.head(target.branch)));
    savedEl().textContent = '已读到仓库最新内容'; savedEl().dataset.state = 'ok';
  } catch (err) { toast(`${err.message} 现在用的是编辑器自带的内容。`); }
}

async function publishTo(target, article) {
  const repo = repoClient({ ...D.publish.gitlab, token: token() });
  const head = await repo.head(target.branch);
  const [data, tree] = await Promise.all([readRepo(repo, head), repo.tree(head)]);
  // An editor older than the repository would put the old page design back.
  for (const file of RENDERER_FILES) {
    const own = new Uint8Array(await (await fetch(`editor-lib/${file}`, { cache: 'no-store' })).arrayBuffer());
    if (tree.get(file) !== await blobId(own)) throw new RepoError('编辑器和仓库里的网页版本对不上，先别发布。请把这句话发给网站同事，让编辑器更新一次。');
  }
  // A versioned name already in dist/ holds the same bytes, so only new files are fetched.
  const known = async path => {
    if (!tree.has(`public/${path}`)) throw new RepoError(`仓库里没有 public/${path} 这个文件，请把这句话发给网站同事。`);
    return tree.get(`public/${path}`);
  };
  const source = { id: known, read: path => repo.bytes(`public/${path}`, head), has: name => tree.has(`dist/${name}`) };
  const pkg = await preparePackage(article, { data, config: target, source });
  if (!pkg.files) return { pkg };

  const actions = [];
  for (const [path, bytes] of pkg.files) {
    if (tree.get(path) === await blobId(bytes)) continue;
    actions.push({ action: tree.has(path) ? 'update' : 'create', file_path: path, content: base64(bytes), encoding: 'base64' });
  }
  // pages of guides that no longer show, and replaced file versions, are removed with the same commit
  for (const path of tree.keys()) if (path.startsWith('dist/') && !pkg.dist.has(path)) actions.push({ action: 'delete', file_path: path });
  if (!actions.length) return { pkg, unchanged: true };
  if (await repo.head(target.branch) !== head) throw new RepoError('刚刚有人改过仓库，请再点一次发布。');
  const titles = pkg.entries.map(e => e.result.record.title).join(', ') || 'truck list';
  const commit = await repo.commit(target.branch, `Guides editor: ${titles}`, actions);

  // The drafts are now guides on the site: the next publish updates them.
  for (const { draft, result } of pkg.entries) {
    const stored = drafts.find(d => d.id === draft.id);
    stored.sourceId = result.record.id; stored.fields.slug = result.record.slug; stored.fields.slugAuto = false;
    vehicles.published(stored.id, result.record.id);
    if (storage) try { await tx('readwrite', s => s.put(JSON.parse(JSON.stringify(stored)))); } catch {}
  }
  if (target.id === D.publish.targets[0].id) adopt({ ...data, ...pkg.data });
  return { pkg, commit, count: actions.length };
}

function repoSection() {
  const open = D.publish.targets.filter(t => t.branch);
  return `<section class="repo" aria-label="直接发布">
    <label class="field" id="token-field"${token() ? ' hidden' : ''}><span>访问令牌 <small>网站同事给的一串字符，${PUBLIC_HOST ? '关掉这个页面就清掉' : '只存在这台电脑的浏览器里'}</small></span><input type="password" id="repo-token" autocomplete="off" spellcheck="false"></label>
    <div class="repo-actions">${D.publish.targets.map((t, i) => `<button type="button" class="${i ? 'btn-secondary' : 'btn-primary'}" data-publish="${t.id}"${t.branch ? '' : ' disabled'}>发布到${/^[a-z]/i.test(t.label) ? ' ' : ''}${t.label}${t.branch ? '' : '（还没开通）'}</button>`).join('')}</div>
    ${token() && open.length ? '<button type="button" class="link-btn" id="token-reset">换一个访问令牌</button>' : ''}
    <p class="publish-error" id="repo-error" role="alert" hidden></p>
  </section>`;
}
async function onRepoClick(e) {
  if (e.target.closest('#token-reset')) { setToken(''); $('#token-field').hidden = false; $('#repo-token').focus(); return; }
  const button = e.target.closest('[data-publish]'); if (!button) return;
  const target = D.publish.targets.find(t => t.id === button.dataset.publish);
  const fail = message => { $('#repo-error').textContent = message; $('#repo-error').hidden = false; };
  const typed = $('#repo-token').value.trim();
  if (typed) setToken(typed);
  if (!token()) { fail('先粘贴访问令牌'); $('#token-field').hidden = false; $('#repo-token').focus(); return; }
  const buttons = $$('[data-publish]'), label = button.textContent;
  buttons.forEach(b => { b.disabled = true; }); button.textContent = '正在发布…'; $('#repo-error').hidden = true;
  try {
    const done = await publishTo(target, onTrucks() ? null : current);
    if (done.pkg.error) fail(done.pkg.error);
    else if (done.pkg.problems) fail(`还不能发：${done.pkg.problems.map(p => p.text).join('；')}`);
    else if (done.pkg.truckProblems) fail(`车型还不能发：${done.pkg.truckProblems.map(([l, p]) => `${l}：${p}`).join('；')}`);
    else {
      const next = done.unchanged ? '网站内容和现在一样，不用发。' : target.auto ? '网站几分钟后自动更新。' : `已经存进仓库。${target.label}现在还要网站同事点一下更新才会变。`;
      $('#publish-body').innerHTML = `<p class="publish-lede">${done.unchanged ? '没有新改动' : `已发布到${target.label}`}</p><p>${next}</p>${target.view ? `<p><a href="${esc(target.view)}" target="_blank" rel="noopener noreferrer">打开${target.label}</a></p>` : ''}`;
      return;
    }
  } catch (err) {
    fail(err.message);
    if (/令牌/.test(err.message)) { setToken(''); $('#token-field').hidden = false; }
  }
  button.textContent = label;
  buttons.forEach(b => { b.disabled = !D.publish.targets.find(t => t.id === b.dataset.publish).branch; });
}
async function openPublish() {
  await flushSave();
  const article = onTrucks() ? null : current;
  let pkg;
  try { pkg = await preparePackage(article, { source: null }); }
  catch (err) { pkg = { error: err.message }; }
  const body = $('#publish-body');
  if (pkg.error) {
    body.innerHTML = `<p class="publish-lede">生成站点文件时没有通过检查：</p><p class="publish-error">${esc(pkg.error)}</p><p class="muted">请检查正文里的链接和图片，或把这段提示发给网站同事。</p>`;
  } else if (pkg.problems) {
    body.innerHTML = `<p class="publish-lede">「${esc(pkg.result.record.title || '未命名文章')}」还差 ${pkg.problems.length} 项：</p><ul class="problems in-dialog">${pkg.problems.map(p => `<li><button type="button" data-goto="${p.field}" data-draft="${pkg.draftId}">${esc(p.text)}</button></li>`).join('')}</ul>
      ${article ? exportLinks(pkg.result.record) : ''}`;
  } else if (pkg.truckProblems) {
    body.innerHTML = `<p class="publish-lede">车型这几张还上不了线：</p><ul class="problems in-dialog">${pkg.truckProblems.map(([label, p]) => `<li><button type="button" data-goto="trucks">${esc(label)}：${esc(p)}</button></li>`).join('')}</ul>`;
  } else if (!article && !pkg.trucksChanged && !pkg.entries.length) {
    body.innerHTML = '<p class="publish-lede">车型和网站上现在的一样，没有要发布的改动。</p>';
  } else {
    const r = article ? pkg.entries.find(e => e.draft.id === article.id).result.record : null;
    const distPages = pkg.site.files.size;
    const statusText = !r ? '' : r.status === 'approved' ? '审核通过，生成后站点会显示这篇文章' : r.status === 'legacy-demo' ? '演示状态：测试站显示，正式站不显示' : '草稿：文件里保留这篇文章，站点暂不显示';
    const truckLine = pkg.links.length ? `车型这一排：${pkg.links.map(l => l.label).join('、')}` : '车型这一排：显示 “Guides for your truck are on the way.”';
    const rows = [
      ...(pkg.entries.length ? [['content/articles.json', pkg.entries.map(e => `${e.isNew ? '新增' : '更新'}「${e.result.record.title}」`).join('，')]] : []),
      ...(pkg.trucksChanged ? [['content/editorial.json', r ? truckLine : '车型配置']] : []),
      ...(pkg.photos.length ? [['internal/asset-provenance.json', `登记 ${pkg.photos.length} 张图片的来源`]] : []),
      ...pkg.photos.map(i => [`public/${i.src}`, `新图片 · ${kb(i.bytes.length)}`]),
      ['dist/', `重新生成的整个站点（${distPages} 个页面文件和图片、样式）`]
    ];
    const name = r ? r.slug : 'trucks';
    body.innerHTML = `
      ${r ? `<div class="publish-card">
        <img src="${esc(current.fields.cover?.kind === 'upload' ? current.fields.cover.data : r.cover?.src || PLACEHOLDER_COVER)}" alt="">
        <div><p class="publish-cat">${esc(r.categoryLabel)}</p><h3>${esc(r.title)}</h3><p class="publish-url">/guides/${esc(r.slug)}.html</p><p class="publish-status" data-status="${r.status}">${statusText}</p></div>
      </div>` : `<p class="publish-lede">${esc(truckLine)}</p>`}
      ${repoSection()}
      <details class="more-exports"><summary>不直接发布，下载文件包</summary>
        <ul class="manifest">${rows.map(([p, d]) => `<li><code>${esc(p)}</code><span>${esc(d)}</span></li>`).join('')}</ul>
        <div class="publish-actions">
          <button type="button" class="btn-secondary" id="download-pack">下载发布包</button>
          <p class="muted">下载后发给网站同事放上去。</p>
        </div>
      </details>
      ${r ? exportLinks(r) : ''}`;
    $('#download-pack').addEventListener('click', async e => {
      const button = e.currentTarget;
      button.disabled = true; button.textContent = '正在打包…';
      try {
        const full = await preparePackage(article);
        const entries = {}; for (const [p, bytes] of full.files) entries[p] = [bytes, { level: /\.(jpe?g|png|webp|woff2)$/.test(p) ? 0 : 6 }];
        const stamp = A.today().replace(/-/g, '');
        download(`oedro-guides-${name}-${stamp}.zip`, new Blob([zipSync(entries, { mtime: new Date() })], { type: 'application/zip' }));
        toast('发布包已下载');
      } catch (err) { toast(err instanceof RepoError ? err.message : '打包没成功，请检查网络后再点一次'); }
      button.disabled = false; button.textContent = '下载发布包';
    });
  }
  publishDlg.showModal();
}
function exportLinks(rec) {
  if (!rec.title || !rec.slug) return '';
  return `<details class="more-exports"><summary>其他导出</summary><div><button type="button" class="link-btn" data-export="json">只下载这篇文章的数据（.json）</button><button type="button" class="link-btn" data-export="md">导出 Markdown（.md）</button></div></details>`;
}
publishDlg.addEventListener('click', onRepoClick);
publishDlg.addEventListener('click', async e => {
  const go = e.target.closest('[data-goto]');
  if (go) {
    publishDlg.close();
    if (go.dataset.goto === 'trucks') return setSection('trucks');
    setSection('articles');
    const other = drafts.find(d => d.id === go.dataset.draft);
    if (other && other !== current) await switchTo(other);
    goField(go.dataset.goto); return;
  }
  const ex = e.target.closest('[data-export]');
  if (!ex) return;
  const { record } = A.buildRecord(current, { catalog: D.catalog, original: originalRecord() });
  if (ex.dataset.export === 'json') { download(`${record.slug}.json`, new Blob([A.jsonFile(record)], { type: 'application/json' })); toast('已下载文章数据'); }
  else { download(`${record.slug}.md`, new Blob([toMarkdown(record)], { type: 'text/markdown' })); toast('已导出 Markdown'); }
});
$('#publish-btn').addEventListener('click', openPublish);

function toMarkdown(r) {
  const q = v => JSON.stringify(v ?? '');
  const inline = html => html.replace(/<strong>(.*?)<\/strong>/g, '**$1**').replace(/<em>(.*?)<\/em>/g, '*$1*')
    .replace(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/g, '[$2]($1)').replace(/<br>/g, '  \n').replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const body = r.bodyHtml
    .replace(/<figure><img src="([^"]+)" alt="([^"]*)"[^>]*>(?:<figcaption>(.*?)<\/figcaption>)?<\/figure>/g, (m, s, a, c) => `![${a}](${s})${c ? `\n*${c}*` : ''}\n\n`)
    .replace(/<h([2-6])[^>]*>(.*?)<\/h\1>/g, (m, n, x) => `${'#'.repeat(Number(n))} ${x}\n\n`)
    .replace(/<blockquote>(.*?)<\/blockquote>/gs, (m, x) => x.replace(/<p[^>]*>(.*?)<\/p>/g, '> $1\n') + '\n')
    .replace(/<ul>(.*?)<\/ul>/gs, (m, x) => x.replace(/<li>(.*?)<\/li>/g, '- $1\n') + '\n')
    .replace(/<ol>(.*?)<\/ol>/gs, (m, x) => { let n = 0; return x.replace(/<li>(.*?)<\/li>/g, (mm, y) => `${++n}. ${y}\n`) + '\n'; })
    .replace(/<p[^>]*>(.*?)<\/p>/g, '$1\n\n');
  const front = ['---', `status: ${r.status}`, `proposed_slug: ${r.slug}`, `seo_title: ${q(r.seoTitle)}`, `meta_description: ${q(r.description)}`, `category: ${r.category}`, `published_at: ${r.publishedAt || 'null'}`, '---', ''];
  const sources = r.sources.length ? `\n## Sources\n\n${r.sources.map(s => `- [${s.title}](${s.url})`).join('\n')}\n` : '';
  return `${front.join('\n')}\n# ${r.title}\n\n${r.intro}\n\n${inline(body).replace(/\n{3,}/g, '\n\n').trim()}\n${sources}`;
}
function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ================= dialogs, keys, toast ================= */
for (const dlg of $$('dialog')) {
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
}
$('#keys-btn').addEventListener('click', () => $('#keys').showModal());
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); flushSave(); toast('已保存到本机'); }
});
let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}
addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });

/* ================= images published from the editor ================= */
// A photo published after this editor was set up is not in its folder: show the copy on the test site.
function fromSite(e) {
  const img = e.target, view = D.publish?.targets.find(t => t.view)?.view;
  const path = img.tagName === 'IMG' && !img.dataset.fromSite && img.getAttribute('src')?.match(/^(assets\/[\w.-]+)$/)?.[1];
  if (path && view) { img.dataset.fromSite = '1'; img.removeAttribute('srcset'); img.src = view + path; }
}
document.addEventListener('error', fromSite, true);
for (const id of ['#preview', '#truck-preview']) $(id).addEventListener('load', () => $(id).contentDocument.addEventListener('error', fromSite, true));

/* ================= start ================= */
new ResizeObserver(([entry]) => document.documentElement.style.setProperty('--head', `${Math.round(entry.target.getBoundingClientRect().height)}px`)).observe($('.top'));

async function start() {
  const get = async name => {
    for (let attempt = 0; ; attempt++) {
      try { const r = await fetch(`editor-lib/data/${name}.json`); if (r.ok) return await r.json(); throw new Error(r.status); }
      catch (err) { if (attempt >= 2) throw err; await new Promise(r => setTimeout(r, 400 * (attempt + 1))); }
    }
  };
  const [catalog, faqs, editorial, store, products, provenance, designAssets, config, publish, skuIndex] = await Promise.all(['articles', 'faqs', 'editorial', 'store', 'products', 'asset-provenance', 'design-assets', 'site-config', 'publish', 'sku-index'].map(get));
  D = { catalog, faqs, editorial, store, products, provenance, designAssets, designFiles: designAssets.files, config, publish, skuIndex };
  $('#f-category').innerHTML = A.CATEGORIES.map(([id, en, zh]) => `<option value="${id}">${zh}（${en}）</option>`).join('');
  makeEditor();
  storage = await openStore();
  drafts = await loadDrafts();
  const moved = migrateV1();
  drafts.push(...moved);
  if (storage) for (const d of moved) try { await tx('readwrite', s => s.put(JSON.parse(JSON.stringify(d)))); } catch {}
  let id = null; try { id = localStorage.getItem('oedro-guides-editor-current'); } catch {}
  let first = drafts.find(d => d.id === id) || [...drafts].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (!first) { first = newDraft(); drafts.push(first); }
  // forget body images no longer used by the draft
  for (const d of drafts) {
    const used = new Set(); const walk = n => { if (n.attrs?.imageId) used.add(n.attrs.imageId); (n.content || []).forEach(walk); }; walk(d.doc || {});
    for (const k of Object.keys(d.images || {})) if (!used.has(k)) delete d.images[k];
    d.images ||= {};
  }
  await switchTo(first);
  await saveNow();
  vehicles = initVehicles({ data: () => D, drafts: () => drafts, load: loadVehicles, save: saveVehicles, toast });
  await vehicles.restore();
  savedEl().textContent = storage ? (drafts.length > 1 || first.updatedAt < Date.now() - 2000 ? '已恢复本机草稿' : '草稿会自动保存在这台电脑') : '浏览器不允许本机存储，关闭页面前请先下载';
  setView(wide.matches ? 'preview' : 'write');
  if (!wide.matches) { $$('[data-device=mobile]')[0].click(); }
  setSection(location.hash === '#trucks' ? 'trucks' : 'articles');
  document.body.dataset.ready = '1';
  syncFromRepo();
}
start().catch(err => { console.error(err); document.body.dataset.ready = 'error'; toast('编辑器没有启动，请刷新页面'); });
