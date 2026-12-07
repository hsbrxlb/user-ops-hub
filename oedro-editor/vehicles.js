// 车型管理: the truck cards under "Guides by truck" on the guides home page.
// The list lives in this browser until it is published with the package.
import * as A from './editor-lib/article.mjs';
import { blogPage } from './editor-lib/templates.mjs';
import { visibleIn } from './editor-lib/editorial.mjs';
import { truckCopies, canWriteWebp, WEBP_NEEDED } from './images.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = A.esc;
const STOCK_NAMES = { ford: 'Ford F-150', tacoma: 'Tacoma', tundra: 'Tundra', silverado: 'Silverado', ram: 'Ram 1500' };
const STOCK = Object.keys(STOCK_NAMES).map(name => `assets/figma-truck-${name}.webp`);

export function initVehicles({ data, drafts, load, save, toast }) {
  const D = data();
  let siteLinks = D.editorial.vehicleLinks || [];
  let base = JSON.stringify(siteLinks);
  let state = { base, list: siteLinks.map(A.vehicleFromLink), images: {} };
  let editing = null;   // key of the truck being edited, null when adding
  let picked = null;    // { image } for a stock photo, { imageId } for an upload

  const form = $('#truck-form');
  const thumb = v => v.imageId ? state.images[v.imageId]?.small : A.truckThumb(v.image);

  /* ---------- guides a truck can open ---------- */
  function guideOptions() {
    const site = D.catalog.filter(a => visibleIn(a, D.config.mode)).map(a => ({ value: `a:${a.id}`, title: a.title, ready: true }));
    const mine = drafts().filter(d => !d.sourceId && d.fields.title.trim()).map(d => {
      const result = A.buildRecord(d, { catalog: D.catalog });
      const ready = visibleIn(result.record, D.config.mode) && !A.publishProblems(d, result, { catalog: D.catalog, products: D.products }).length;
      return { value: `d:${d.id}`, title: result.record.title, ready, draft: true };
    });
    return [...mine, ...site];
  }
  const valueOf = v => v.draftId ? `d:${v.draftId}` : v.articleId ? `a:${v.articleId}` : '';
  const targetText = (v, options) => {
    if (v.kind === 'url') return `店铺页面：${v.url}`;
    const o = options.find(x => x.value === valueOf(v));
    return o ? `文章：${o.title}` : '文章：已经删掉了';
  };
  function problemOf(v, options = guideOptions()) {
    return A.vehicleProblem(v, { others: state.list.filter(x => x.key !== v.key), options, value: valueOf(v) });
  }

  /* ---------- list ---------- */
  function paintList() {
    const options = guideOptions();
    $('#truck-empty').hidden = Boolean(state.list.length);
    $('#truck-list').innerHTML = state.list.map((v, i) => {
      const problem = problemOf(v, options);
      return `<li data-key="${esc(v.key)}"${editing === v.key ? ' class="is-editing"' : ''}>
        <span class="truck-move">
          <button type="button" data-do="up" aria-label="${esc(v.label)} 往前移"${i ? '' : ' disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg></button>
          <button type="button" data-do="down" aria-label="${esc(v.label)} 往后移"${i < state.list.length - 1 ? '' : ' disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button>
        </span>
        <img src="${esc(thumb(v) || '')}" alt="">
        <div class="truck-text"><b>${esc(v.label)}</b><span>${esc(targetText(v, options))}</span>${problem ? `<em>${esc(problem)}</em>` : ''}</div>
        <div class="truck-act"><button type="button" class="link-btn" data-do="edit">改名称和链接</button><button type="button" class="link-btn" data-do="photo">换图</button><button type="button" class="link-btn" data-do="remove">移除</button></div>
      </li>`;
    }).join('');
  }

  /* ---------- add / edit form ---------- */
  const kind = () => form.elements.kind.value;
  function paintKind() {
    $('#truck-guide-field').hidden = kind() !== 'article';
    $('#truck-url-field').hidden = kind() !== 'url';
  }
  function paintGuides(selected = form.elements.guide.value) {
    form.elements.guide.innerHTML = '<option value="">选一篇文章</option>' + guideOptions()
      .map(o => `<option value="${esc(o.value)}"${o.ready || o.value === selected ? '' : ' disabled'}>${esc(o.title)}${o.draft ? (o.ready ? '（还没发布）' : '（还没写完）') : ''}</option>`).join('');
    form.elements.guide.value = selected;
  }
  function paintPhoto() {
    const src = picked ? thumb(picked) : '';
    $('#truck-photo-img').hidden = !src;
    $('#truck-photo-empty').hidden = Boolean(src);
    if (src) $('#truck-photo-img').src = src;
    for (const b of $('#truck-stock').children) b.setAttribute('aria-pressed', String(picked?.image === b.dataset.image && !picked.imageId));
  }
  function openForm(v = null) {
    editing = v?.key ?? null;
    form.reset();
    picked = v ? { image: v.image, imageId: v.imageId } : null;
    form.elements.label.value = v?.label || '';
    form.elements.kind.value = v?.kind || 'article';
    form.elements.url.value = v?.url || '';
    paintGuides(v ? valueOf(v) : '');
    $('#truck-form-title').textContent = v ? `修改 ${v.label}` : '添加车型';
    $('#truck-submit').textContent = v ? '保存修改' : '添加';
    $('#truck-cancel').hidden = !v;
    $('#truck-error').hidden = true;
    paintKind(); paintPhoto(); paintList();
  }
  form.addEventListener('change', e => { if (e.target.name === 'kind') paintKind(); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const [type, id] = form.elements.guide.value.split(/:(.*)/);
    const item = {
      key: editing || `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      label: form.elements.label.value.trim(), kind: kind(), image: picked?.image || '', imageId: picked?.imageId || '',
      articleId: kind() === 'article' && type === 'a' ? id : '', draftId: kind() === 'article' && type === 'd' ? id : '',
      url: kind() === 'url' ? form.elements.url.value.trim() : ''
    };
    if (item.imageId) item.image = A.truckFile(item.label, state.list.filter(x => x.key !== item.key).map(x => x.image), D.designFiles);
    const problem = problemOf(item);
    if (problem) { $('#truck-error').textContent = problem; $('#truck-error').hidden = false; return; }
    const at = state.list.findIndex(x => x.key === item.key);
    if (at >= 0) state.list[at] = item; else state.list.push(item);
    const added = at < 0;
    openForm(); commit();
    toast(added ? `已添加 ${item.label}` : `已保存 ${item.label}`);
  });
  $('#truck-cancel').addEventListener('click', () => openForm());

  /* ---------- photos ---------- */
  let photoFor = null;  // key of the row whose photo is being replaced, null for the form
  async function readPhoto(file) {
    if (!canWriteWebp()) throw new Error(WEBP_NEEDED);
    const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    state.images[id] = await truckCopies(file);
    return id;
  }
  async function takePhoto(file) {
    try {
      const imageId = await readPhoto(file);
      const v = state.list.find(x => x.key === photoFor);
      if (v) {
        v.imageId = imageId;
        v.image = A.truckFile(v.label, state.list.filter(x => x !== v).map(x => x.image), D.designFiles);
        if (editing === v.key) { picked = { image: v.image, imageId }; paintPhoto(); }
        commit(); toast(`${v.label} 的车图换好了`);
      } else { picked = { image: '', imageId }; paintPhoto(); }
    } catch (err) { toast(err.message); }
  }
  $('#truck-photo').addEventListener('click', () => { photoFor = null; $('#truck-file').click(); });
  for (const type of ['dragenter', 'dragover']) $('#truck-photo').addEventListener(type, e => e.preventDefault());
  $('#truck-photo').addEventListener('drop', e => { e.preventDefault(); photoFor = null; const f = e.dataTransfer?.files[0]; if (f) takePhoto(f); });
  $('#truck-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) takePhoto(f); });
  $('#truck-stock').innerHTML = [...new Set([...STOCK, ...siteLinks.map(v => v.image)])].map(image => {
    const name = STOCK_NAMES[image.match(/figma-truck-(\w+)\./)?.[1]] || siteLinks.find(v => v.image === image)?.label || '车图';
    return `<button type="button" data-image="${esc(image)}" aria-pressed="false"><img src="${esc(A.truckThumb(image))}" alt="" loading="lazy"><span>${esc(name)}</span></button>`;
  }).join('');
  $('#truck-stock').addEventListener('click', e => {
    const b = e.target.closest('[data-image]'); if (!b) return;
    picked = { image: b.dataset.image, imageId: '' }; paintPhoto();
  });

  $('#truck-list').addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const key = b.closest('[data-key]').dataset.key;
    const i = state.list.findIndex(x => x.key === key), v = state.list[i];
    if (b.dataset.do === 'edit') { openForm(v); form.scrollIntoView({ block: 'nearest' }); form.elements.label.focus(); return; }
    if (b.dataset.do === 'photo') { photoFor = key; $('#truck-file').click(); return; }
    if (b.dataset.do === 'remove') {
      if (!confirm(`从“Guides by truck”里移除 ${v.label}？`)) return;
      state.list.splice(i, 1);
      if (editing === key) openForm();
      commit(); toast(`已移除 ${v.label}`); return;
    }
    const to = i + (b.dataset.do === 'up' ? -1 : 1);
    [state.list[i], state.list[to]] = [state.list[to], state.list[i]];
    commit();
  });

  /* ---------- preview ---------- */
  const frame = $('#truck-preview'), viewport = $('#truck-viewport'), device = $('#truck-device');
  function previewHTML() {
    const visible = D.catalog.filter(a => visibleIn(a, D.config.mode));
    const mine = new Map(drafts().map(d => [d.id, d]));
    const vehicles = state.list.map(v => {
      let article = null;
      if (v.kind === 'article') article = v.draftId && mine.has(v.draftId) ? A.buildRecord(mine.get(v.draftId), { catalog: D.catalog }).record : D.catalog.find(a => a.id === v.articleId) || { slug: 'guide' };
      return { label: v.label, url: v.url, article, image: v.imageId ? `assets/__${v.key}__.webp` : v.image };
    });
    const lead = visible[0] || { slug: 'guide', title: '', description: '', category: 'ownership', bodyHtml: '', cover: { src: 'assets/logo.png', alt: '' } };
    const page = blogPage({ articles: visible.length ? visible : [lead], lead, vehicles, store: D.store });
    let section = new DOMParser().parseFromString(page.body, 'text/html').querySelector('.trucks').outerHTML;
    for (const v of state.list) if (v.imageId) section = section.replace(`assets/__${v.key}__-480.webp`, state.images[v.imageId]?.small || '');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="site.css"><style>.trucks{margin:32px 0}</style></head><body class="oedro-editorial"><div class="wrap">${section}</div></body></html>`;
  }
  function paintPreview() { frame.srcdoc = previewHTML(); }
  frame.addEventListener('load', () => frame.contentDocument.addEventListener('click', e => {
    if (e.target.closest('a')) { e.preventDefault(); toast('预览里的链接不跳转，发布后可以正常打开'); }
  }));
  function layout() {
    const width = viewport.clientWidth;
    if (!width) return;
    const w = viewport.dataset.device === 'mobile' ? 390 : 1200, s = Math.min(1, width / w);
    const h = viewport.dataset.device === 'mobile' ? 420 : 520;
    frame.style.width = `${w}px`; frame.style.height = `${h}px`;
    device.style.transform = `scale(${s})`; device.style.left = `${Math.max(0, (width - w * s) / 2)}px`;
    viewport.style.height = `${h * s + 2}px`;
  }
  new ResizeObserver(layout).observe(viewport);
  for (const b of document.querySelectorAll('[data-truck-device]')) b.addEventListener('click', () => {
    for (const x of document.querySelectorAll('[data-truck-device]')) x.setAttribute('aria-pressed', String(x === b));
    viewport.dataset.device = b.dataset.truckDevice; layout();
  });

  /* ---------- save ---------- */
  async function commit() {
    const used = new Set([...state.list.map(v => v.imageId), picked?.imageId].filter(Boolean));
    for (const id of Object.keys(state.images)) if (!used.has(id)) delete state.images[id];
    paintList(); paintGuides(); paintPreview();
    await save(JSON.parse(JSON.stringify(state)));
  }

  return {
    async restore() {
      const kept = await load();
      // A newer build of the site wins over an older local list.
      const local = kept && JSON.stringify(kept.list.map(A.vehicleLink));
      if (kept?.base === base) state = kept;
      else if (kept && local !== base && local !== kept.base) toast('网站上的车型更新过了，这里已换成网站现在的版本，之前没发布的车型改动需要重做');
      openForm(); paintPreview();
    },
    show() { paintGuides(); paintList(); paintPreview(); layout(); },
    /** The site's own list changed. Untouched local lists follow it; local edits stay. */
    rebase() {
      const local = JSON.stringify(state.list.map(A.vehicleLink));
      siteLinks = D.editorial.vehicleLinks || [];
      const next = JSON.stringify(siteLinks);
      if (local === base && !state.list.some(v => v.imageId || v.draftId)) state.list = siteLinks.map(A.vehicleFromLink);
      base = state.base = next;
      openForm(); paintPreview();
    },
    /** A draft a truck pointed to is now a guide on the site. */
    published(draftId, articleId) {
      for (const v of state.list) if (v.draftId === draftId) Object.assign(v, { draftId: '', articleId });
      commit();
    },
    get list() { return state.list; },
    get images() { return state.images; },
    problems() { const options = guideOptions(); return state.list.map(v => [v.label, problemOf(v, options)]).filter(([, p]) => p); }
  };
}
