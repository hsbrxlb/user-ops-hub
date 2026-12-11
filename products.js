(() => {
  const PAGE_SIZE = 24;
  const state = { manifest: null, category: null, products: [], brand: '全部', quality: '全部', page: 1, requestId: 0, family: 'oedro', familyRequestId: 0, exportReady: false };

  const h = (value) => String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#039;');

  const plainText = (value) => new DOMParser().parseFromString(String(value ?? ''), 'text/html')
    .body.textContent.replace(/\s+/g, ' ').trim();

  const money = (value, currency = 'USD') => {
    if (value === '' || value == null) return '价格未显示';
    const number = Number(String(value).replaceAll(',', ''));
    return Number.isFinite(number) ? new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(number) : '价格未显示';
  };

  const dateText = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '日期未知' : date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  function categoryButtons() {
    return state.manifest.categories.map((item) => `
      <button class="category-cell${item.id === state.category?.id ? ' active' : ''}" type="button" data-category="${h(item.id)}" aria-pressed="${item.id === state.category?.id}">
        <span>${h(item.name)}</span><strong>${item.count}</strong>
      </button>`).join('');
  }

  function shellMarkup() {
    const m = state.manifest;
    const cozeware = state.family === 'cozeware';
    const brand = cozeware ? 'Cozeware' : 'OEDRO';
    const title = `${brand} 产品知识库`;
    const doc = m.summary;
    const docSize = doc.byteSize >= 1e6 ? `${(doc.byteSize / 1e6).toFixed(2)} MB` : `${(doc.byteSize / 1000).toFixed(1)} KB`;
    return `
      <nav class="family-nav" aria-label="产品品牌目录"><a href="products.html"${cozeware ? '' : ' aria-current="page"'}>OEDRO</a><a href="products-cozeware.html"${cozeware ? ' aria-current="page"' : ''}>Cozeware</a><a href="product-library.html">分享产品库</a></nav><header class="catalog-hero">
        <div><h1>${title}</h1><p class="catalog-cadence">每天北京时间 09:00 自动核对官网，有变化才更新；每周一整站重抓。</p></div>
        <dl class="catalog-stats">
          <div><dt>商品</dt><dd>${m.productCount.toLocaleString('zh-CN')}</dd></div>
          <div><dt>分类</dt><dd>${m.categories.length}</dd></div>
          <div><dt>品牌</dt><dd>${Object.keys(m.brandCounts).length}</dd></div>
          <div><dt>更新于</dt><dd>${h(m.updatedAt)}</dd></div>
        </dl>
      </header>
      <nav class="catalog-downloads" aria-label="品牌资料总稿">
        <a href="data/product-library/brand-summaries/${encodeURIComponent(doc.name)}" download="${h(doc.name)}" data-download-bytes="${doc.byteSize}"><span class="download-icon" aria-hidden="true">⤓</span> 下载 ${brand} 总稿（MD，${docSize}）</a>
        ${(state.guides || []).map((guide) => `<a href="${h(guide.file)}" download="${h(guide.name)}" title="${h(guide.description)}"><span class="download-icon" aria-hidden="true">⤓</span> ${h(guide.title)}（MD，${guide.byteSize >= 1e6 ? (guide.byteSize / 1e6).toFixed(2) + ' MB' : Math.round(guide.byteSize / 1000) + ' KB'}）</a>`).join('')}
        <a href="#policies">售后政策</a>
        ${cozeware ? '<a href="freshflow.html">FreshFlow 新风机</a>' : ''}
      </nav>
      <section class="catalog-section change-section" aria-labelledby="change-heading">
        <div class="catalog-section-head"><div><h2 id="change-heading">和上一版比</h2></div><span>${h(m.previousDate)} → ${h(m.updatedAt)}</span></div>
        <div id="change-list" class="policy-list"><p class="catalog-loading">正在载入…</p></div>
      </section>
      <form id="product-search" class="product-search"><label for="sku-query">查商品名称或 SKU</label><input id="sku-query" type="search" autocomplete="off"><button type="submit">查找</button></form>
      <section class="catalog-section category-section" aria-labelledby="category-heading">
        <div class="catalog-section-head"><div><span class="index-number">01</span><h2 id="category-heading">按官网分类浏览</h2></div><a href="${h(m.sourceUrl)}" target="_blank" rel="noreferrer">打开${state.family === 'cozeware' ? ' Cozeware ' : ' OEDRO '}官网 ↗</a></div>
        <div class="category-matrix" id="category-matrix">${categoryButtons()}</div>
      </section>
      <section class="catalog-section product-section" aria-labelledby="products-heading">
        <div class="catalog-section-head"><div><span class="index-number">02</span><h2 id="products-heading">商品</h2></div><span id="catalog-status" role="status" aria-live="polite">正在加载…</span></div>
        <div class="catalog-toolbar" id="catalog-toolbar"></div><p><button type="button" id="download-products" class="load-policies">下载当前筛选的完整资料</button></p>
        <div id="resource-results"></div><div class="product-grid" id="product-grid" aria-busy="true"></div>
        <nav class="catalog-pagination" id="catalog-pagination" aria-label="商品分页"></nav>
      </section>
      <section class="catalog-section policy-section" id="policies" aria-labelledby="policy-heading">
        <div class="catalog-section-head"><div><span class="index-number">03</span><h2 id="policy-heading">售后政策（官网原文）</h2></div><span>更新于 ${h(m.updatedAt)}</span></div>
        <div id="policy-list"><p class="catalog-loading">正在载入官网政策…</p></div>
      </section>
      <p class="catalog-footnote">${h(m.coverageText || `${m.uncoveredSitemapUrls || 0} 条链接未形成商品记录。`)} ${m.notes.map(h).join(' ')}</p>`;
  }

  function visibleProducts() {
    return state.products.filter((item) => {
      const brandMatch = state.brand === '全部' || item.brand === state.brand;
      const qualityMatch = state.quality === '全部' || (state.quality === '需复核' ? item.warnings.length : !item.warnings.length);
      return brandMatch && qualityMatch;
    });
  }

  function toolbarMarkup() {
    const brands = Object.keys(state.category.brands);
    const brandButtons = ['全部', ...brands].map((brand) => `<button type="button" data-brand="${h(brand)}" aria-pressed="${state.brand === brand}">${h(brand)}${brand === '全部' ? '' : ` · ${state.category.brands[brand]}`}</button>`).join('');
    const qualityButtons = ['全部', '无解析警告', '需复核'].map((value) => `<button type="button" data-quality="${h(value)}" aria-pressed="${state.quality === value}">${h(value)}</button>`).join('');
    return `<div class="filter-group"><span>品牌</span><div>${brandButtons}</div></div><div class="filter-group"><span>资料状态</span><div>${qualityButtons}</div></div>`;
  }

  function productCard(item, index) {
    const image = item.media.images[0];
    const review = item.review.score ? `${item.review.score} / 5 · ${Number(item.review.count || 0).toLocaleString('zh-CN')} 条评价` : '暂无评分';
    return `<article class="product-card">
      <a class="product-image" href="${h(item.url)}" target="_blank" rel="noreferrer" aria-label="在官网查看 ${h(item.name)}">
        ${image ? `<img src="${h(image)}" alt="${h(item.name)}" width="640" height="640" loading="${index === 0 ? 'eager' : 'lazy'}" decoding="async">` : '<span class="image-missing">官网暂无图片</span>'}
      </a>
      <div class="product-copy">
        <div class="product-meta"><span>${h(item.brand)}</span><span>SKU ${h(item.sku || item.id)}</span></div>
        <h3><a href="${h(item.url)}" target="_blank" rel="noreferrer">${h(item.name)}</a></h3>
        <p class="fitment">${h(item.fitment || (state.family === 'cozeware' ? '' : "官网未单独提供适配说明"))}</p>
        <div class="commercial-line"><strong>${h(money(item.price.sale, item.price.currency))}</strong><span>${h(item.price.discount)}</span></div>
        <p class="stock-line">${h(plainText(item.price.stock) || "未显示库存状态")} · ${h(review)}</p>
        ${item.warnings.length ? `<ul class="warning-list">${item.warnings.map((warning) => `<li>${h(warning)}</li>`).join('')}</ul>` : ''}
        <details class="product-detail"><summary>查看完整资料</summary><div class="product-detail-body" data-detail-id="${h(item.id)}"></div></details>
      </div>
    </article>`;
  }

  function definitionList(values) {
    const entries = Object.entries(values || {});
    return entries.length ? `<dl class="spec-list">${entries.map(([key, value]) => `<div><dt>${h(key)}</dt><dd>${h(value)}</dd></div>`).join('')}</dl>` : '<p class="detail-empty">官网快照没提供这一项。</p>';
  }

  function detailMarkup(item) {
    const images = item.media.images || [];
    const documents = item.installation.documents || [];
    const warranty = item.policies.productWarranty || [];
    const variants = item.variants.skus || [];
    const imageReview = item.imageReview || item.image_review || {};
    const imageFacts = [...(item.image_facts || []), ...(item.document_image_facts || [])].filter(fact => !['photo_or_video_cover', 'product_photo', 'decorative'].includes(fact.classification));
    const usage = item.usage_conditions?.official_sections || item.use_conditions || [];
    return `
      ${item.description ? `<section><h4>产品说明</h4><p>${h(item.description)}</p></section>` : ''}
      ${item.highlights?.length ? `<section><h4>产品卖点</h4><ul>${item.highlights.map((value) => `<li>${h(value)}</li>`).join('')}</ul></section>` : ''}
      ${usage.length ? `<section><h4>使用条件</h4><ul>${usage.map(value => `<li>${h(typeof value === 'string' ? value : value.official_text)}</li>`).join('')}</ul></section>` : ''}
      ${item.conflicts?.length ? `<section><h4>官网写法不一致的地方</h4>${item.conflicts.map(conflict => `<ul>${(conflict.claims || []).map(claim => `<li>${h(claim.value)} <a href="${h(claim.url)}" target="_blank" rel="noreferrer">${h(claim.location || '来源')} ↗</a></li>`).join('')}</ul>`).join('')}</section>` : ''}
      <section><h4>规格</h4>${definitionList(item.specifications)}</section>
      ${item.package.length ? `<section><h4>包装清单</h4><ul>${item.package.map((value) => `<li>${h(value.name)}${value.num ? ` × ${h(value.num)}` : ''}</li>`).join('')}</ul></section>` : ''}
      <section><h4>安装与文档</h4>${item.installation.notes ? `<p>${h(item.installation.notes)}</p>` : ''}${documents.length ? `<ul>${documents.map((doc) => `<li><a href="${h(doc.url)}" target="_blank" rel="noreferrer">${h(doc.name || '安装文件')} ↗</a></li>`).join('')}</ul>` : "<p class=\"detail-empty\">官网上没有安装文件。</p>"}</section>
      ${(item.faq || []).length ? `<section><h4>官网问答</h4><p>答复可能涉及多个型号，参数请对照本条规格和冲突内容。</p><dl class="product-faq">${item.faq.map(faq => `<div><dt>${h(faq.question)}</dt><dd>${h(faq.answer)}</dd></div>`).join('')}</dl></section>` : ''}
      ${warranty.length ? `<section><h4>商品页的质保说明</h4><ul>${warranty.map((value) => `<li>${h(value.label)}：${h(value.value)}</li>`).join('')}</ul></section>` : ''}
      ${variants.length > 1 ? `<section><h4>版本</h4><p>官网快照记录 ${variants.length} 个 SKU 选项。</p></section>` : ''}
      ${imageFacts.length ? `<section><h4>图片里已核对的事实</h4><ul>${imageFacts.flatMap(fact => (fact.facts || []).map(text => `<li>${h(text)}${(fact.limitations || []).length ? `<p>${fact.limitations.map(h).join(' ')}</p>` : ''} <a href="${h(fact.url || fact.image_url)}" target="_blank" rel="noreferrer">图片来源 ↗</a></li>`)).join('')}</ul></section>` : ''}
      <section><h4>图片文字核对范围</h4><p>${h(imageReview.reviewed_urls?.length || 0)} 张已核对；${h(imageReview.unreviewed_urls?.length ?? images.length)} 张未逐张核对。</p></section>
      ${images.length ? `<section><h4>官网图片 · ${images.length}</h4><div class="media-strip">${images.map((url, imageIndex) => `<a href="${h(url)}" target="_blank" rel="noreferrer"><img src="${h(url)}" alt="${h(item.name)} · 图片 ${imageIndex + 1}" width="320" height="320" loading="lazy" decoding="async"></a>`).join('')}</div></section>` : ''}
      <p><a href="${h(item.url)}" target="_blank" rel="noreferrer">查看官网商品 ↗</a></p>
      <p class="snapshot-note">资料快照：${h(dateText(item.capturedAt))}。价格、库存、评价和适配以官网当前页面为准。</p>`;
  }

  function invalidateProducts() {
    state.exportReady = false;
    state.products = [];
    const download = document.querySelector('#download-products');
    if (download) {
      download.disabled = true;
      download.onclick = null;
      download.removeAttribute('title');
      download.textContent = '下载当前筛选的完整资料';
    }
    for (const id of ['catalog-toolbar', 'catalog-pagination', 'resource-results']) {
      const element = document.querySelector('#' + id);
      if (element) element.replaceChildren();
    }
    const grid = document.querySelector('#product-grid');
    if (grid) {
      grid.setAttribute('aria-busy', 'true');
      grid.innerHTML = '<p class="catalog-loading" role="status">正在载入商品资料…</p>';
    }
  }

  function renderProducts() {
    if (!state.exportReady) return;
    const products = visibleProducts();
    const pages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * PAGE_SIZE;
    const current = products.slice(start, start + PAGE_SIZE);
    document.querySelector('#catalog-toolbar').innerHTML = toolbarMarkup();
    document.querySelector('#product-grid').innerHTML = current.map(productCard).join('') || "<p class=\"catalog-empty\">当前筛选结果中没有商品。</p>";
    document.querySelector('#product-grid').setAttribute('aria-busy', 'false');
    document.querySelector('#catalog-status').textContent = `${state.category.name} · ${products.length} 件 · 第 ${state.page}/${pages} 页`;
    document.querySelector('#catalog-pagination').innerHTML = `<button type="button" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>上一页</button><span>第 ${state.page} / ${pages} 页</span><button type="button" data-page="${state.page + 1}" ${state.page === pages ? 'disabled' : ''}>下一页</button>`;

    const downloadButton = document.querySelector('#download-products');
    const downloadBytes = new Blob([downloadContent()], {type:'text/markdown;charset=utf-8'}).size;
    downloadButton.innerHTML = '<span class="download-icon" aria-hidden="true">⤓</span> 下载当前筛选的完整资料（MD，' + (downloadBytes / 1000).toFixed(1) + ' KB）';
    downloadButton.title = downloadBytes.toLocaleString('en-US') + ' 字节';
    downloadButton.disabled = products.length === 0;
    downloadButton.onclick = downloadProducts;
    document.querySelectorAll('[data-brand]').forEach((button) => button.addEventListener('click', () => { state.brand = button.dataset.brand; state.page = 1; renderProducts(); }));
    document.querySelectorAll('[data-quality]').forEach((button) => button.addEventListener('click', () => { state.quality = button.dataset.quality; state.page = 1; renderProducts(); }));
    document.querySelectorAll('#catalog-pagination [data-page]').forEach((button) => button.addEventListener('click', () => { state.page = Number(button.dataset.page); renderProducts(); document.querySelector('#products-heading').scrollIntoView({ behavior: 'smooth' }); }));
    document.querySelectorAll('.product-detail').forEach((details) => details.addEventListener('toggle', () => {
      if (!details.open) return;
      const target = details.querySelector('[data-detail-id]');
      if (target.dataset.rendered) return;
      const item = state.products.find((product) => String(product.id) === target.dataset.detailId);
      target.innerHTML = detailMarkup(item);
      target.dataset.rendered = 'true';
    }));
  }

  async function loadCategory(categoryId) {
    const requestId = ++state.requestId;
    invalidateProducts();
    const category = state.manifest.categories.find((item) => item.id === categoryId) || state.manifest.categories[0];
    state.category = category;
    document.querySelector('#resource-results').innerHTML = '';
    state.brand = '全部'; state.quality = '全部'; state.page = 1;
    document.querySelector('#category-matrix').innerHTML = categoryButtons();
    document.querySelector('#product-grid').setAttribute('aria-busy', 'true');
    document.querySelector('#product-grid').innerHTML = '<p class="catalog-loading" role="status">正在载入商品资料…</p>';
    document.querySelector('#catalog-status').textContent = `${category.name} · 正在加载`;
    document.querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => loadCategory(button.dataset.category)));
    try {
      const response = await fetch(category.file, { cache: 'no-store' });
      if (!response.ok) throw new Error('商品分类数据加载失败');
      const data = await response.json();
      if (requestId !== state.requestId) return;
      state.products = data.products;
      state.exportReady = true;
      const url = new URL(location.href); url.searchParams.set('category', category.id); history.replaceState(null, '', url);
      renderProducts();
    } catch (error) {
      if (requestId !== state.requestId) return;
      document.querySelector('#product-grid').setAttribute('aria-busy', 'false');
      document.querySelector('#product-grid').innerHTML = "<div class=\"catalog-load-error\" role=\"alert\"><strong>这组商品暂时未载入</strong><p>检查连接后可以重试。</p><button type=\"button\" id=\"retry-category\">重试</button></div>";
      document.querySelector('#catalog-toolbar').innerHTML = '';
      document.querySelector('#catalog-pagination').innerHTML = '';
      document.querySelector('#catalog-status').textContent = `${category.name} · 加载失败`;
      document.querySelector('#retry-category').addEventListener('click', () => loadCategory(category.id));
      console.error(error);
    }
  }

  const link = (url, text) => `<a href="${h(url)}" target="_blank" rel="noreferrer">${h(text)} ↗</a>`;

  const policyItem = (item) => `<details class="catalog-policy"><summary><span>${h(item.title)}</span><span class="meta">${h(dateText(item.capturedAt))}</span></summary><div><p>${h(item.officialText)}</p>${link(item.url, '打开官网原页')}</div></details>`;

  async function loadPolicies() {
    const target = document.querySelector('#policy-list');
    target.innerHTML = '<p class="catalog-loading">正在载入官网政策…</p>';
    try {
      const policyFamily = state.family;
      const response = await fetch(state.manifest.policyFile, { cache: 'no-store' });
      if (!response.ok) throw new Error('官网政策加载失败');
      const data = await response.json();
      if (policyFamily !== state.family) return;
      const groups = [...new Set(data.policies.filter(item => item.group).map(item => item.group))];
      const others = data.policies.filter(item => !item.group);
      target.innerHTML = groups.map(group => `<h3>${h(group)}</h3><div class="policy-list">${data.policies.filter(item => item.group === group).map(policyItem).join('')}</div>`).join('')
        + `<h3>各页原句对照</h3><div class="policy-list">${(data.quotes || []).map(block => `<details class="catalog-policy"><summary><span>${h(block.topic)}</span><span class="meta">${block.rows.length} 句</span></summary><div><ul class="quote-list">${block.rows.map(row => `<li>${h(row.text)}<br>${row.sources.map(source => link(source.url, source.title)).join(' ')}</li>`).join('')}</ul></div></details>`).join('')}</div>`
        + (others.length ? `<h3>其他官网资料</h3><details class="catalog-policy other-policies"><summary><span>安装、故障、博客与其他页面</span><span class="meta">${others.length} 页</span></summary><div class="policy-list"></div></details>` : '');
      target.querySelector('.other-policies')?.addEventListener('toggle', (event) => {
        const list = event.currentTarget.querySelector('.policy-list');
        if (event.currentTarget.open && !list.childElementCount) list.innerHTML = others.map(policyItem).join('');
      });
    } catch (error) {
      target.innerHTML = "<div class=\"catalog-load-error\" role=\"alert\"><strong>官网政策暂时未载入</strong><p>检查连接后可以重试。</p><button type=\"button\" id=\"retry-policies\">重试</button></div>";
      document.querySelector('#retry-policies').addEventListener('click', loadPolicies);
      console.error(error);
    }
  }

  const CHANGE_LABELS = [['added', '新增'], ['removed', '下架'], ['moved', '换链接'], ['priceChanged', '改价'], ['factChanged', '适配或质保改动'], ['stockChanged', '供货状态改动'], ['infoChanged', '其他资料改动'], ['policyChanged', '政策改动']];

  function changeRow(key, item) {
    if (key === 'policyChanged') {
      const lines = (label, values) => (values || []).map(value => `<br><span class="meta">${label}</span>${h(value)}`).join('');
      return `<li>${h(item.kind)}：${link(item.url, item.title)}${lines('删掉：', item.removed)}${lines('新写：', item.added)}</li>`;
    }
    const note = key === 'priceChanged' ? `${money(item.old)} → ${money(item.new)}`
      : key === 'factChanged' ? `${item.field}：${item.old || '无'} → ${item.new || '无'}`
      : key === 'stockChanged' ? `${item.old} → ${item.new}`
      : key === 'infoChanged' ? `${item.fields}有改动`
      : key === 'removed' ? item.reason : money(item.price);
    return `<li>${h(item.brand)} ${h(item.sku || item.id)} · ${link(item.url, item.name)}<br><span class="meta">${h(note)}</span></li>`;
  }

  const changeGroups = (run, index) => CHANGE_LABELS.map(([key, label]) => run[key]?.length
    ? `<details class="catalog-policy" data-change="${key}" data-run="${index}"><summary><span>${label}</span><span class="meta">${run[key].length} 项</span></summary><div><ul class="quote-list"></ul></div></details>`
    : index === 0 ? `<p class="change-none"><span>${label}</span><span class="meta">0</span></p>` : '').join('');

  async function loadChanges() {
    const target = document.querySelector('#change-list');
    try {
      const family = state.family;
      const response = await fetch(state.manifest.changesFile, { cache: 'no-store' });
      if (!response.ok) throw new Error('变化清单加载失败');
      const runs = (await response.json()).runs;
      if (family !== state.family) return;
      target.innerHTML = changeGroups(runs[0], 0) + (runs.length > 1
        ? `<details class="catalog-policy earlier-changes"><summary><span>更早的变化</span><span class="meta">${runs.length - 1} 次</span></summary><div>${runs.slice(1).map((run, i) => `<h3>${h(run.previousDate)} → ${h(run.date)}</h3><div class="policy-list">${changeGroups(run, i + 1)}</div>`).join('')}</div></details>`
        : '');
      target.querySelectorAll('[data-change]').forEach(details => details.addEventListener('toggle', () => {
        const list = details.querySelector('ul');
        const key = details.dataset.change;
        if (details.open && !list.childElementCount) list.innerHTML = runs[Number(details.dataset.run)][key].map(item => changeRow(key, item)).join('');
      }));
    } catch (error) {
      target.innerHTML = '<p role="alert">变化清单未载入。</p>';
      console.error(error);
    }
  }

  async function searchProducts(event) {
    event.preventDefault();
    const query = document.querySelector('#sku-query').value.trim();
    if (!query) return loadCategory(state.category.id);
    const requestId = ++state.requestId;
    invalidateProducts();
    const families = state.family === 'cozeware' ? ['cozeware'] : ['oedro', 'oedro-pro', 'yitamotor'];
    document.querySelector('#catalog-status').textContent = '正在查找…';
    try {
      const indexes = await Promise.all(families.map(async (brand) => {
        const response = await fetch(`data/product-library/${brand}/index.json`, {cache:'no-store'});
        if (!response.ok) throw new Error('品牌索引加载失败');
        return response.json();
      }));
      const matches = indexes.flatMap(index => index.products.filter(product =>
        `${product.name} ${product.sku} ${product.id}`.toLowerCase().includes(query.toLowerCase()) ||
        (index.skuLookup[query] || []).includes(product.id) || (index.relatedSkuLookup[query] || []).includes(product.id)));
      const files = {};
      const products = await Promise.all(matches.map(async product => {
        const response = await (files[product.file] ||= fetch(product.file, {cache:'no-store'}).then(result => {
          if (!result.ok) throw new Error("产品事实信息加载失败");
          return result.json();
        }));
        return response.products.find(item => String(item.id) === String(product.id) && item.url === product.url);
      }));
      if (requestId !== state.requestId) return;
      state.exportReady = true;
      state.products = products; state.brand = '全部'; state.quality = '全部'; state.page = 1;
      state.category = {id:'search', name:`“${query}”`, brands:Object.fromEntries([...new Set(products.map(p=>p.brand))].map(brand=>[brand,products.filter(p=>p.brand===brand).length]))};
      renderProducts();
    } catch (error) {
      if (requestId !== state.requestId) return;
      document.querySelector('#product-grid').setAttribute('aria-busy', 'false');
      document.querySelector('#product-grid').replaceChildren();
      document.querySelector('#catalog-status').textContent = "查询失败，请再次查找。";
      console.error(error);
    }
  }

  function downloadContent() {
    return visibleProducts().map(product => `# ${product.brand} — ${product.name}\n\n来源：${product.url}\n快照：${product.capturedAt}\n\n` + '```json\n' + JSON.stringify(product,null,2) + '\n```').join('\n\n');
  }

  function downloadProducts() {
    if (!state.exportReady || !visibleProducts().length) return;
    const content = downloadContent();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], {type:'text/markdown;charset=utf-8'}));
    link.download = `${state.family}-products.md`; link.click(); URL.revokeObjectURL(link.href);
  }

  async function loadFamily(family) {
    const familyRequestId = ++state.familyRequestId;
    ++state.requestId;
    invalidateProducts();
    state.family = family;
    const response = await fetch(family === 'cozeware' ? 'data/cozeware-products/manifest.json' : 'data/products/manifest.json', {cache:'no-store'});
    if (!response.ok) throw new Error('产品资料库清单加载失败');
    const manifest = await response.json();
    if (familyRequestId !== state.familyRequestId) return;
    // 速查指南清单读不到不影响页面
    state.guides = await fetch('data/product-library/guides/manifest.json', {cache:'no-store'})
      .then((result) => result.ok ? result.json() : null).then((data) => (data?.guides || []).filter((guide) => guide.family === family)).catch(() => []);
    if (familyRequestId !== state.familyRequestId) return;
    state.manifest = manifest; state.category = null;
    document.title = `${manifest.title}｜产品资料库`;
    document.querySelector('#content').innerHTML = shellMarkup();
    document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => loadCategory(button.dataset.category)));
    loadChanges();
    loadPolicies();
    document.querySelector('#product-search').addEventListener('submit', searchProducts);
    const url = new URL(location.href); url.searchParams.set('brand', family); history.replaceState(null,'',url);
    const requested = url.searchParams.get('category');
    await loadCategory(requested || (family === 'oedro' ? '995' : manifest.categories[0].id));
  }

  async function startFamily(family) {
    try { await loadFamily(family); }
    catch (error) {
      document.querySelector('#content').innerHTML = '<p role="alert">产品资料未载入。</p><button class="load-policies" id="retry-manifest">重试</button>';
      document.querySelector('#retry-manifest').onclick = () => startFamily(family);
      console.error(error);
    }
  }
  let initialization;
  window.initProducts = () => {
    const route = document.body.dataset.page;
    const params = new URLSearchParams(location.search);
    if (route === 'products' && params.get('brand') === 'cozeware') {
      location.replace(`products-cozeware.html?${params}${location.hash}`);
      return;
    }
    return initialization ||= startFamily(route === 'products-cozeware' ? 'cozeware' : 'oedro');
  };
  document.addEventListener('DOMContentLoaded', () => window.initProducts());
})();
