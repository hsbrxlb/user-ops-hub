(() => {
  // Interactive cohort view toggle (all 229 vs verified 53 vs side-by-side)
  document.querySelectorAll('[data-cohort-scope]').forEach((section) => {
    const btns = section.querySelectorAll('[data-cohort-btn]');
    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextView = btn.dataset.cohortBtn || 'both';
        section.dataset.cohortView = nextView;
        btns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    });
  });

  const root = document.getElementById('sv-explorer-root');
  if (!root) return;

  const mode = root.dataset.mode;
  const srcUrl = root.dataset.src;
  const PAGE_SIZE = mode === 'tonneau' ? 5 : 8;

  let allItems = [];
  let filtered = [];
  let page = 1;
  let scope = 'all';
  let catA = 'all';
  let catB = 'all';
  let query = '';

  const esc = (v) => String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  const renderQuoteBlock = (label, zhText, enText) => {
    const zh = (zhText || '').trim();
    const en = (enText || '').trim();
    if (!zh && !en) return '';
    if (zh && en && zh !== en) {
      return `
        <div class="sv-resp-quote">
          <span class="sv-resp-quote-label">${esc(label)}</span>
          <div class="sv-resp-quote-zh">${esc(zh)}</div>
          <div class="sv-resp-quote-en" lang="en">${esc(en)}</div>
        </div>`;
    }
    return `
      <div class="sv-resp-quote">
        <span class="sv-resp-quote-label">${esc(label)}</span>
        <div class="sv-resp-quote-zh">${esc(zh || en)}</div>
      </div>`;
  };

  const controlsHtml = () => {
    if (mode === 'tonneau') {
      return `
        <div class="sv-toolbar">
          <div class="sv-pills" role="group" aria-label="样本范围筛选">
            <button type="button" class="sv-pill" data-scope="all" aria-pressed="true">全部车主 (229)</button>
            <button type="button" class="sv-pill" data-scope="verified" aria-pressed="false"><i class="sv-pill-dot is-sage" aria-hidden="true"></i>老客及自然来源 (53)</button>
            <button type="button" class="sv-pill" data-scope="quoted" aria-pressed="false">有文字留言</button>
          </div>
          <div class="sv-controls">
            <select id="sv-filter-a" class="sv-select" aria-label="按皮卡品牌筛选">
              <option value="all">全部皮卡品牌</option>
              <option value="Ford">Ford</option>
              <option value="Toyota">Toyota</option>
              <option value="Chevrolet">Chevrolet</option>
              <option value="Ram/Dodge">Ram / Dodge</option>
              <option value="GMC">GMC</option>
              <option value="Nissan">Nissan</option>
              <option value="Honda">Honda</option>
              <option value="Jeep">Jeep</option>
              <option value="Other">其他品牌</option>
            </select>
            <select id="sv-filter-b" class="sv-select" aria-label="按偏好款式筛选">
              <option value="all">全部偏好款式</option>
              <option value="windows">齐平固定玻璃硬顶盖</option>
              <option value="side">全金属侧开门硬顶盖</option>
              <option value="raised">半高上掀一体式硬盖</option>
              <option value="soft">可折叠软顶篷盖</option>
              <option value="keep">维持现有 / 不选</option>
            </select>
            <input id="sv-search" class="sv-search" type="search" placeholder="搜中英文关键词（如 漏水、侧门、Tacoma、leak）" aria-label="搜索车型或中英文原话"/>
            <button type="button" id="sv-reset" class="sv-btn-reset">重置</button>
          </div>
        </div>`;
    }
    return `
      <div class="sv-toolbar">
        <div class="sv-pills" role="group" aria-label="样本范围筛选">
          <button type="button" class="sv-pill" data-scope="all" aria-pressed="true">全部买家 (132)</button>
          <button type="button" class="sv-pill" data-scope="friction" aria-pressed="false"><i class="sv-pill-dot is-crimson" aria-hidden="true"></i>遇到卡点 (43)</button>
          <button type="button" class="sv-pill" data-scope="feedback" aria-pressed="false">有改站建议 (66)</button>
        </div>
        <div class="sv-controls">
          <select id="sv-filter-a" class="sv-select" aria-label="按卡点类型筛选">
            <option value="all">全部卡点</option>
            <option value="fit">确认车型适配 (16)</option>
            <option value="details">找商品详情 (8)</option>
            <option value="other">其他卡点 (7)</option>
            <option value="checkout">结账步骤 (6)</option>
            <option value="discount">使用折扣码 (4)</option>
            <option value="arrival">预计到货日 (2)</option>
            <option value="none">全程顺畅 (89)</option>
          </select>
          <select id="sv-filter-b" class="sv-select" aria-label="按核心下单原因筛选">
            <option value="all">全部下单原因</option>
            <option value="明确适配车型">明确适配车型 (67)</option>
            <option value="价格性价比">价格性价比 (35)</option>
            <option value="预期做工材质">预期做工材质 (21)</option>
            <option value="其他">其他原因 (9)</option>
          </select>
          <input id="sv-search" class="sv-search" type="search" placeholder="搜中英文关键词（如 说明书、垫片、PayPal、Torx）" aria-label="搜索买家反馈"/>
          <button type="button" id="sv-reset" class="sv-btn-reset">重置</button>
        </div>
      </div>`;
  };

  root.innerHTML = `
    <div class="sv-explorer">
      ${controlsHtml()}
      <div class="sv-status-bar">
        <span id="sv-count" aria-live="polite">正在加载填答记录…</span>
        <span id="sv-page-info"></span>
      </div>
      <div id="sv-list" class="sv-resp-grid"></div>
      <div id="sv-pager" class="sv-pager" hidden>
        <div class="sv-pager-btns">
          <button type="button" id="sv-prev" class="sv-page-btn">上一页</button>
          <button type="button" id="sv-next" class="sv-page-btn">下一页</button>
        </div>
        <span id="sv-pager-label" class="sv-pager-label"></span>
      </div>
    </div>`;

  const listEl = document.getElementById('sv-list');
  const countEl = document.getElementById('sv-count');
  const pageInfoEl = document.getElementById('sv-page-info');
  const pagerEl = document.getElementById('sv-pager');
  const pagerLabelEl = document.getElementById('sv-pager-label');
  const prevBtn = document.getElementById('sv-prev');
  const nextBtn = document.getElementById('sv-next');
  const selA = document.getElementById('sv-filter-a');
  const selB = document.getElementById('sv-filter-b');
  const searchEl = document.getElementById('sv-search');
  const resetBtn = document.getElementById('sv-reset');

  const renderCardTonneau = (it) => {
    const sourceBadge = it.verified
      ? `<span class="sv-resp-badge is-verified">老客/自然来源（${esc(it.channel)}）</span>`
      : `<span class="sv-resp-badge is-direct">${esc(it.channel)}</span>`;

    const wtpParts = [];
    if (it.conceptPrice) wtpParts.push(`<span>款型愿付<strong>${esc(it.conceptPrice)}</strong></span>`);
    if (it.budget) wtpParts.push(`<span>总预算<strong>${esc(it.budget)}</strong></span>`);

    const prioHtml = (it.priorities && it.priorities.length)
      ? `<div class="sv-resp-tags">${it.priorities.map((p) => `<span class="sv-mini-tag">${esc(p)}</span>`).join('')}</div>`
      : '';

    let quotesHtml = '';
    const qs = it.quotes || [];
    if (qs.length) {
      const qTerm = query.trim().toLowerCase();
      let primary = [];
      let extra = [];
      if (qTerm) {
        const matched = qs.filter((x) => `${x.k} ${x.zh || ''} ${x.t || ''}`.toLowerCase().includes(qTerm));
        const rest = qs.filter((x) => !matched.includes(x));
        primary = matched.length ? matched : qs.slice(0, 2);
        extra = matched.length ? rest : qs.slice(2);
      } else {
        const priorityKeys = ['选款原因', '补充建议', '核心顾虑', '实际不便'];
        const sorted = [...qs].sort((a, b) => {
          const ia = priorityKeys.indexOf(a.k);
          const ib = priorityKeys.indexOf(b.k);
          return (ia === -1 ? 9 : ia) - (ib === -1 ? 9 : ib);
        });
        primary = sorted.slice(0, 2);
        extra = sorted.slice(2);
      }
      const primaryHtml = primary.map((q) => renderQuoteBlock(q.k, q.zh, q.t)).join('');
      const extraHtml = extra.length
        ? `<div class="sv-resp-quotes-more" hidden>${extra.map((q) => renderQuoteBlock(q.k, q.zh, q.t)).join('')}</div>
           <button type="button" class="sv-more-btn" data-more-count="${extra.length}">展开其余 ${extra.length} 条问答</button>`
        : '';
      quotesHtml = `<div class="sv-resp-quotes">${primaryHtml}${extraHtml}</div>`;
    }

    return `
      <article class="sv-resp-card">
        <div class="sv-resp-head">
          <div class="sv-resp-title-group">
            <span class="sv-resp-id">${esc(it.id)}</span>
            <span class="sv-resp-subject">${esc(it.vehicle || it.make)}</span>
          </div>
          ${sourceBadge}
        </div>
        <div class="sv-resp-facts">
          <span>货箱<strong>${esc(it.bed)}</strong></span>
          <span>现装<strong>${esc(it.setup)}</strong></span>
          <span>偏好<strong>${esc(it.conceptLabel)}</strong></span>
          ${wtpParts.join('')}
        </div>
        ${prioHtml}
        ${quotesHtml}
      </article>`;
  };

  const renderCardShopping = (it) => {
    const statusBadge = it.hitFriction
      ? `<span class="sv-resp-badge is-friction">遇阻：${esc(it.frictionLabel)}</span>`
      : '<span class="sv-resp-badge is-smooth">全程顺畅</span>';
    const sourcesHtml = (it.sources && it.sources.length)
      ? `<div class="sv-resp-tags">${it.sources.map((s) => `<span class="sv-mini-tag">${esc(s)}</span>`).join('')}</div>`
      : '';
    const quotes = [];
    if (it.detail) {
      quotes.push(renderQuoteBlock('卡点说明', it.detailZh || it.detail, it.detailZh ? it.detail : ''));
    }
    if (it.feedback) {
      quotes.push(renderQuoteBlock('买家建议', it.feedbackZh || it.feedback, it.feedback));
    }
    return `
      <article class="sv-resp-card">
        <div class="sv-resp-head">
          <div class="sv-resp-title-group">
            <span class="sv-resp-id">${esc(it.id)}</span>
            <span class="sv-resp-subject">${esc(it.driver)}</span>
          </div>
          ${statusBadge}
        </div>
        <div class="sv-resp-facts">
          <span>临门影响<strong>${esc(it.influence)}</strong></span>
          <span>来源入口<strong>${esc(it.channel)}</strong></span>
        </div>
        ${sourcesHtml}
        ${quotes.length ? `<div class="sv-resp-quotes">${quotes.join('')}</div>` : ''}
      </article>`;
  };

  const applyFilters = (resetPage = true) => {
    const q = query.trim().toLowerCase();
    filtered = allItems.filter((it) => {
      if (mode === 'tonneau') {
        if (scope === 'verified' && !it.verified) return false;
        if (scope === 'quoted' && (!it.quotes || it.quotes.length === 0)) return false;
        if (catA !== 'all' && it.make !== catA) return false;
        if (catB !== 'all') {
          if (catB === 'keep') {
            if (it.concept !== 'keep' && it.concept !== 'none') return false;
          } else if (it.concept !== catB) {
            return false;
          }
        }
        if (q) {
          const hay = [
            it.id, it.vehicle, it.make, it.bed, it.setup, it.conceptLabel,
            it.channel, ...(it.priorities || []),
            ...(it.quotes || []).map((x) => `${x.k} ${x.zh || ''} ${x.t || ''}`),
          ].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }

      if (scope === 'friction' && !it.hitFriction) return false;
      if (scope === 'feedback' && !it.feedback) return false;
      if (catA !== 'all' && it.friction !== catA) return false;
      if (catB !== 'all') {
        if (catB === '其他') {
          if (['明确适配车型', '价格性价比', '预期做工材质'].includes(it.driver)) return false;
        } else if (it.driver !== catB) {
          return false;
        }
      }
      if (q) {
        const hay = [
          it.id, it.channel, it.driver, it.influence, it.frictionLabel,
          it.detail, it.detailZh || '', it.feedback, it.feedbackZh || '',
          ...(it.sources || []),
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (resetPage) page = 1;
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page > totalPages) page = totalPages;

    const start = (page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);

    countEl.textContent = `显示 ${filtered.length} / ${allItems.length} 条（中英对照）`;
    pageInfoEl.textContent = filtered.length ? `第 ${page} / ${totalPages} 页` : '';

    if (!slice.length) {
      listEl.innerHTML = '<div class="sv-empty">没有符合条件的记录，点「重置」查看全部。</div>';
      pagerEl.hidden = true;
      return;
    }

    listEl.innerHTML = slice.map(mode === 'tonneau' ? renderCardTonneau : renderCardShopping).join('');
    pagerEl.hidden = totalPages <= 1;
    pagerLabelEl.textContent = `第 ${page} / ${totalPages} 页（每页 ${PAGE_SIZE} 条）`;
    prevBtn.disabled = page <= 1;
    nextBtn.disabled = page >= totalPages;
  };

  listEl.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.sv-more-btn');
    if (!btn) return;
    const box = btn.previousElementSibling;
    if (!box) return;
    const willOpen = box.hidden;
    box.hidden = !willOpen;
    const n = btn.dataset.moreCount || '';
    btn.textContent = willOpen ? '收起其余问答' : `展开其余 ${n} 条问答`;
  });

  root.querySelectorAll('.sv-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      scope = btn.dataset.scope;
      root.querySelectorAll('.sv-pill').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      applyFilters(true);
    });
  });

  selA.addEventListener('change', () => { catA = selA.value; applyFilters(true); });
  selB.addEventListener('change', () => { catB = selB.value; applyFilters(true); });
  searchEl.addEventListener('input', () => { query = searchEl.value; applyFilters(true); });

  resetBtn.addEventListener('click', () => {
    scope = 'all';
    catA = 'all';
    catB = 'all';
    query = '';
    selA.value = 'all';
    selB.value = 'all';
    searchEl.value = '';
    root.querySelectorAll('.sv-pill').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scope === 'all')));
    applyFilters(true);
  });

  prevBtn.addEventListener('click', () => {
    if (page > 1) {
      page -= 1;
      applyFilters(false);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  nextBtn.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (page < totalPages) {
      page += 1;
      applyFilters(false);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  fetch(srcUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((payload) => {
      allItems = Array.isArray(payload.items) ? payload.items : [];
      applyFilters(true);
    })
    .catch(() => {
      countEl.textContent = '数据加载失败，请刷新重试。';
      listEl.innerHTML = '<div class="sv-empty">未能读取数据文件，请刷新页面重试。</div>';
    });
})();
