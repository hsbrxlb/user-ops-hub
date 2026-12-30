/* 每日社媒社群动作看板交互脚本（零 AI、纯静态 JSON 渲染） */
(() => {
  const DATA_URL = 'data/daily-ops-board.json';
  const els = {
    clock: document.getElementById('dob-clock'),
    dates: document.getElementById('dob-dates'),
    error: document.getElementById('dob-error'),
    app: document.getElementById('dob-app'),
    dateLabel: document.getElementById('dob-active-date-label'),
    alerts: document.getElementById('dob-alerts'),
    dutiesSummary: document.getElementById('dob-duties-summary'),
    duties: document.getElementById('dob-duties'),
    handoffBar: document.getElementById('dob-handoff-bar'),
    galleryFilters: document.getElementById('dob-gallery-filters'),
    gallery: document.getElementById('dob-gallery'),
    oeTotal: document.getElementById('dob-oedro-total'),
    czTotal: document.getElementById('dob-cozeware-total'),
    oeMatrix: document.getElementById('dob-matrix-oedro'),
    czMatrix: document.getElementById('dob-matrix-cozeware'),
    detailSection: document.getElementById('dob-detail-section'),
    detailFilters: document.getElementById('dob-detail-filters'),
    detailList: document.getElementById('dob-detail-list'),
    heatmap: document.getElementById('dob-heatmap'),
  };

  const state = {
    data: null,
    selectedDate: '',
    filterBrand: 'ALL',
    filterPlatform: 'ALL',
    filterAction: 'ALL',
    galleryBrand: 'ALL',
  };

  const esc = (v) => String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  const shortDate = (d) => d.slice(5).replace('-', '/');

  const dateCaption = (data, d) => {
    if (d === data.yesterday) return `${shortDate(d)} 昨日`;
    if (d === data.today) return `${shortDate(d)} 今日`;
    return shortDate(d);
  };

  const cellState = (count, target, maxCap = 0) => {
    if (maxCap > 0 && count > maxCap) return 'st-over';
    if (target > 0) {
      if (count >= target) return 'st-ok';
      if (count > 0) return 'st-low';
      return 'st-miss';
    }
    return count > 0 ? 'st-extra' : 'st-idle';
  };

  const cellText = (count, target, maxCap = 0) => {
    if (maxCap > 0 && count > maxCap) return `${count}/${maxCap} 超限`;
    if (target > 0) {
      if (count === 0) return '0 缺';
      return `${count}/${target}`;
    }
    return count > 0 ? String(count) : '—';
  };

  const platDisplayName = (plat, compact = false) => {
    if (plat === 'Instagram') return compact ? 'IG 主页' : 'Instagram 主页';
    if (plat === 'IG Story') return compact ? 'IG 快拍' : 'IG Story 快拍';
    if (plat === 'FB Story') return compact ? 'FB 快拍' : 'FB Story 快拍';
    return plat;
  };

  const statusText = (st) => {
    if (st === 'over') return '超限';
    if (st === 'ok') return '达标';
    if (st === 'low') return '偏少';
    if (st === 'miss') return '漏做';
    return '按需';
  };

  function getRecentDates(data, count = 8) {
    const all = data.dates || [];
    return all.slice(-count).reverse();
  }

  function renderDateBar() {
    const data = state.data;
    const recent = getRecentDates(data, 8);
    els.dates.innerHTML = recent.map((d) => {
      const day = data.days[d];
      const hasAlert = data.brands.some((b) =>
        day.brands[b].gaps.some((g) => g.status === 'miss' || g.status === 'over')
      );
      const pressed = d === state.selectedDate;
      return `<button type="button" class="dob-date-btn" data-date="${esc(d)}" aria-pressed="${pressed}">
        ${hasAlert ? '<span class="dob-gap-dot" aria-hidden="true"></span>' : ''}
        <span>${esc(dateCaption(data, d))}</span>
        <span class="dob-day-count">${day.total}条</span>
      </button>`;
    }).join('');
  }

  function renderAlerts() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    const suffix = state.selectedDate === data.yesterday
      ? '（昨日完整日）'
      : state.selectedDate === data.today
        ? '（今日进行中）'
        : '';
    els.dateLabel.textContent = `${state.selectedDate} ${suffix}`.trim();

    els.alerts.innerHTML = data.brands.map((brand) => {
      const bdata = day.brands[brand];
      const bmeta = (data.brand_meta && data.brand_meta[brand]) || {};
      const isHandoff = bmeta.status === 'handoff';
      const isOe = brand === 'OEDRO';
      let okCnt = 0;
      let lowCnt = 0;
      let missCnt = 0;
      let overCnt = 0;
      data.platforms.forEach((p) => {
        const st = bdata.platforms[p].status;
        if (st === 'ok') okCnt += 1;
        else if (st === 'low') lowCnt += 1;
        else if (st === 'miss') missCnt += 1;
        else if (st === 'over') overCnt += 1;
      });

      const chips = isHandoff
        ? `<span class="dob-gap-chip is-handoff">${esc(bmeta.badge || '月底交出 · 不计日常缺口')}</span>`
        : bdata.gaps.length
          ? bdata.gaps.map((g) => {
              const parts = [];
              (g.over || []).forEach((o) => parts.push(`${o.label} ${o.actual}/${o.max} 超限`));
              (g.missing || []).forEach((m) => parts.push(`${m.label} 0/${m.target}`));
              (g.low || []).forEach((l) => parts.push(`${l.label} ${l.actual}/${l.target}`));
              const cls = g.status === 'over' ? 'is-over' : g.status === 'miss' ? 'is-miss' : 'is-low';
              const tag = statusText(g.status);
              return `<button type="button" class="dob-gap-chip ${cls}" data-jump-brand="${esc(brand)}" data-jump-plat="${esc(g.platform)}">
                <span>${esc(platDisplayName(g.platform, true))}</span>
                <span>${esc(parts.join(' · ') || tag)}</span>
              </button>`;
            }).join('')
          : '<span class="dob-gap-chip is-ok">全部平台达成目标</span>';

      const scoreHtml = isHandoff
        ? `<span class="dob-kpi-num">${bdata.total}</span>
           <span>条实录</span>
           <span class="dob-stat-handoff">不计缺口</span>`
        : `<span class="dob-kpi-num">${bdata.total}</span>
           <span>条实录</span>
           <span class="dob-stat-ok">${okCnt}达标</span>
           <span class="dob-stat-low">${lowCnt}偏少</span>
           <span class="dob-stat-miss">${missCnt}漏做</span>
           ${overCnt > 0 ? `<span class="dob-stat-over">${overCnt}超限</span>` : ''}`;

      return `<article class="dob-alert-panel ${isOe ? 'is-oe' : 'is-cz'}">
        <div class="dob-alert-top">
          <span class="dob-alert-brand">${esc(brand)}</span>
          <div class="dob-alert-score">${scoreHtml}</div>
        </div>
        <div class="dob-gap-chips">${chips}</div>
      </article>`;
    }).join('');
  }

  function renderDuties() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    const dc = day.duty_checklist;
    if (!dc || !els.duties) return;

    const groups = dc.oedro_groups || [];
    const flat = groups.flatMap((g) => g.items || []);
    const okN = flat.filter((i) => i.status === 'ok').length;
    const warnN = flat.filter((i) => i.status === 'miss' || i.status === 'low' || i.status === 'over').length;
    els.dutiesSummary.textContent = `OEDRO 共 ${flat.length} 项日常/周度职责 · ${okN} 项达标 · ${warnN} 项缺口或超限`;

    els.duties.innerHTML = groups.map((grp) => {
      const rows = (grp.items || []).map((it) => `
        <button type="button" class="dob-duty-row"
          data-duty-plat="${esc(it.platform)}" data-duty-act="${esc(it.action)}">
          <span class="dob-duty-info">
            <span class="dob-duty-name">${esc(it.label)}</span>
            <span class="dob-duty-rule">${esc(it.rule)}</span>
          </span>
          <span class="dob-duty-pill st-${esc(it.status)}">${esc(it.value)}</span>
        </button>`).join('');
      return `<article class="dob-duty-card">
        <h3>${esc(grp.title)}</h3>
        <div class="dob-duty-list">${rows}</div>
      </article>`;
    }).join('');

    const cz = dc.cozeware_handoff || {};
    const pendingHtml = cz.fullweb_pending > 0
      ? `<span class="dob-duty-pill st-low">全网待审 ${cz.fullweb_pending} 条</span>`
      : '<span class="dob-duty-pill st-idle">全网待审 0</span>';
    els.handoffBar.innerHTML = `
      <div class="dob-handoff-left">
        <span class="dob-handoff-title">Cozeware 交接期可见性</span>
        <span class="dob-duty-pill st-idle">${esc(cz.badge || '月底交出 · 不计日常缺口')}</span>
      </div>
      <div class="dob-handoff-stats">
        <span>当日发帖 ${cz.posts_count || 0} 条</span>
        <span>Discord ${cz.discord_count || 0} 条</span>
        <span>合计实录 ${cz.total_count || 0} 条</span>
        ${pendingHtml}
      </div>`;
  }

  function renderGallery() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    if (!els.gallery) return;
    const actionMap = Object.fromEntries(data.actions.map((a) => [a.id, a.short]));
    const allowed = new Set((data.shots_policy && data.shots_policy.eligible_actions) || ['post', 'community', 'share']);

    const shots = [];
    data.brands.forEach((brand) => {
      data.platforms.forEach((plat) => {
        const itemsObj = day.brands[brand].platforms[plat].items;
        data.actions.forEach((a) => {
          if (!allowed.has(a.id)) return;
          (itemsObj[a.id] || []).forEach((it) => {
            if (!it.screenshot) return;
            const w = Number(it.screenshot_w || 0);
            const h = Number(it.screenshot_h || 0);
            const ratio = w > 0 && h > 0 ? w / h : 1.33;
            shots.push({
              ...it,
              brand,
              platform: plat,
              action: a.id,
              actionLabel: actionMap[a.id],
              ratio,
            });
          });
        });
      });
    });
    shots.sort((a, b) => (b.time || '').localeCompare(a.time || ''));

    const filtered = shots.filter((s) => state.galleryBrand === 'ALL' || s.brand === state.galleryBrand);
    const oeCnt = shots.filter((s) => s.brand === 'OEDRO').length;
    const czCnt = shots.filter((s) => s.brand === 'Cozeware').length;

    els.galleryFilters.innerHTML = `
      <button type="button" class="dob-filter-btn" data-gbrand="ALL" aria-pressed="${state.galleryBrand === 'ALL'}">全部预览（${shots.length}）</button>
      <button type="button" class="dob-filter-btn" data-gbrand="OEDRO" aria-pressed="${state.galleryBrand === 'OEDRO'}">OEDRO（${oeCnt}）</button>
      <button type="button" class="dob-filter-btn" data-gbrand="Cozeware" aria-pressed="${state.galleryBrand === 'Cozeware'}">Cozeware（${czCnt}）</button>
    `;

    if (!filtered.length) {
      els.gallery.innerHTML = '<div class="dob-empty">当日暂无已归档的发帖或快拍预览图（单行评论、点赞与工单回复按规范省去截图）。</div>';
      return;
    }

    // Separate landscape vs portrait/square visuals so aspect ratios stay balanced per row
    const land = filtered.filter((s) => s.ratio >= 1.15);
    const port = filtered.filter((s) => s.ratio < 1.15);

    const cardHtml = (it) => {
      const bCls = it.brand === 'OEDRO' ? 'is-oe' : 'is-cz';
      const altText = `${it.brand} ${platDisplayName(it.platform, true)} ${it.time} · ${it.summary}`;
      const dimAttrs = it.screenshot_w && it.screenshot_h
        ? ` width="${it.screenshot_w}" height="${it.screenshot_h}"`
        : '';
      const extLink = it.url
        ? `<a class="dob-shot-ext" href="${esc(it.url)}" target="_blank" rel="noopener">打开原帖 ↗</a>`
        : '<span class="dob-shot-zoom-hint">快拍/站内预览</span>';
      return `<article class="dob-shot-card">
        <div class="dob-shot-matte">
          <img class="dob-shot-img" src="${esc(it.screenshot)}" alt="${esc(altText)}" loading="lazy" decoding="async" data-lightbox="1"${dimAttrs}>
        </div>
        <div class="dob-shot-body">
          <div class="dob-shot-meta">
            <div class="dob-shot-badges">
              <span class="dob-tag-brand ${bCls}">${esc(it.brand)}</span>
              <span class="dob-tag-plat">${esc(platDisplayName(it.platform, true))}</span>
              <span class="dob-tag-act">${esc(it.actionLabel)}</span>
            </div>
            <time class="dob-shot-time">${esc(it.time || '--:--')}</time>
          </div>
          <p class="dob-shot-cap">${esc(it.summary)}</p>
          <div class="dob-shot-foot">
            <span class="dob-shot-zoom-hint">点图放大 · 键盘左右切图</span>
            ${extLink}
          </div>
        </div>
      </article>`;
    };

    const blocks = [];
    if (land.length) {
      blocks.push(`<div class="dob-gal-group">
        <div class="dob-gal-group-head">
          <h3 class="dob-gal-group-title">横幅图文与主帖（${land.length} 张）</h3>
        </div>
        <div class="dob-gal-grid is-land">${land.map(cardHtml).join('')}</div>
      </div>`);
    }
    if (port.length) {
      blocks.push(`<div class="dob-gal-group">
        <div class="dob-gal-group-head">
          <h3 class="dob-gal-group-title">竖版帖、快拍与社群卡片（${port.length} 张）</h3>
        </div>
        <div class="dob-gal-grid is-port">${port.map(cardHtml).join('')}</div>
      </div>`);
    }
    els.gallery.innerHTML = blocks.join('');
  }

  function renderBrandMatrix(brand, container, totalEl) {
    const data = state.data;
    const bdata = data.days[state.selectedDate].brands[brand];
    const bmeta = (data.brand_meta && data.brand_meta[brand]) || {};
    const isHandoff = bmeta.status === 'handoff';
    totalEl.textContent = isHandoff
      ? `实录 ${bdata.total} 条 · ${bmeta.badge || '月底交出 · 不计日常缺口'}`
      : `实录 ${bdata.total} 条 / 日目标 ${bdata.target_total} 条`;

    const headers = `<tr>
      <th>平台</th>
      ${data.actions.map((a) => `<th>${esc(a.label)}</th>`).join('')}
      <th>合计 / 目标</th>
    </tr>`;

    const rows = data.platforms.map((plat) => {
      const p = bdata.platforms[plat];
      const pmax = p.max_targets || {};
      const cells = data.actions.map((a) => {
        const cnt = p.counts[a.id];
        const tgt = p.targets[a.id];
        const cap = pmax[a.id] || 0;
        const st = cellState(cnt, tgt, cap);
        const clickable = cnt > 0;
        const selected = state.filterBrand === brand && state.filterPlatform === plat && state.filterAction === a.id;
        return `<td>
          <button type="button" class="dob-cell-btn ${st}${clickable ? ' is-clickable' : ''}"
            data-brand="${esc(brand)}" data-plat="${esc(plat)}" data-action="${esc(a.id)}"
            aria-pressed="${selected}" ${clickable ? '' : 'disabled'}>
            ${esc(cellText(cnt, tgt, cap))}
          </button>
        </td>`;
      }).join('');

      const rowStatus = `st-${p.status}`;
      const rowLabel = p.target_total > 0
        ? `${p.total}/${p.target_total} ${statusText(p.status)}`
        : p.total > 0 ? `${p.total} 条（另算）` : '0 条';

      return `<tr data-row="${esc(brand)}-${esc(plat)}">
        <td>
          <button type="button" class="dob-plat-btn" data-brand="${esc(brand)}" data-plat="${esc(plat)}" data-action="ALL">
            ${esc(platDisplayName(plat))}
          </button>
        </td>
        ${cells}
        <td><span class="dob-row-sum ${rowStatus}">${esc(rowLabel)}</span></td>
      </tr>`;
    }).join('');

    const mobileCards = data.platforms.map((plat) => {
      const p = bdata.platforms[plat];
      const pmax = p.max_targets || {};
      const rowStatus = `st-${p.status}`;
      const rowLabel = p.target_total > 0
        ? `${p.total}/${p.target_total} ${statusText(p.status)}`
        : p.total > 0 ? `${p.total} 条（另算）` : '0 条';
      const mCells = data.actions.map((a) => {
        const cnt = p.counts[a.id];
        const tgt = p.targets[a.id];
        const cap = pmax[a.id] || 0;
        const st = cellState(cnt, tgt, cap);
        const clickable = cnt > 0;
        return `<button type="button" class="dob-m-cell ${st}"
          data-brand="${esc(brand)}" data-plat="${esc(plat)}" data-action="${esc(a.id)}"
          ${clickable ? '' : 'disabled'}>
          <span>${esc(a.short)}</span>
          <strong>${esc(cellText(cnt, tgt, cap))}</strong>
        </button>`;
      }).join('');

      return `<article class="dob-m-card" data-row="${esc(brand)}-${esc(plat)}">
        <div class="dob-m-head">
          <button type="button" class="dob-plat-btn" data-brand="${esc(brand)}" data-plat="${esc(plat)}" data-action="ALL">
            ${esc(platDisplayName(plat))}
          </button>
          <span class="dob-row-sum ${rowStatus}">${esc(rowLabel)}</span>
        </div>
        <div class="dob-m-grid">${mCells}</div>
      </article>`;
    }).join('');

    const ruleHtml = bmeta.discord_rule
      ? `<p class="dob-rule-note">${esc(bmeta.discord_rule)}</p>`
      : '';

    container.innerHTML = `${ruleHtml}<table class="dob-table"><thead>${headers}</thead><tbody>${rows}</tbody></table>
      <div class="dob-mobile-list">${mobileCards}</div>`;
  }

  function renderDetails() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    const actionMap = Object.fromEntries(data.actions.map((a) => [a.id, a.short]));

    const allItems = [];
    data.brands.forEach((brand) => {
      data.platforms.forEach((plat) => {
        const itemsObj = day.brands[brand].platforms[plat].items;
        data.actions.forEach((a) => {
          (itemsObj[a.id] || []).forEach((it) => {
            allItems.push({ ...it, brand, platform: plat, action: a.id, actionLabel: actionMap[a.id] });
          });
        });
      });
    });
    allItems.sort((a, b) => (b.time || '').localeCompare(a.time || ''));

    const filtered = allItems.filter((it) => {
      if (state.filterBrand !== 'ALL' && it.brand !== state.filterBrand) return false;
      if (state.filterPlatform !== 'ALL' && it.platform !== state.filterPlatform) return false;
      if (state.filterAction !== 'ALL' && it.action !== state.filterAction) return false;
      return true;
    });

    const isAll = state.filterBrand === 'ALL' && state.filterPlatform === 'ALL' && state.filterAction === 'ALL';
    const isOe = state.filterBrand === 'OEDRO' && state.filterPlatform === 'ALL' && state.filterAction === 'ALL';
    const isCz = state.filterBrand === 'Cozeware' && state.filterPlatform === 'ALL' && state.filterAction === 'ALL';

    let activeChip = '';
    if (state.filterPlatform !== 'ALL' || state.filterAction !== 'ALL') {
      const parts = [
        state.filterBrand !== 'ALL' ? state.filterBrand : '',
        state.filterPlatform !== 'ALL' ? state.filterPlatform : '',
        state.filterAction !== 'ALL' ? actionMap[state.filterAction] : '',
      ].filter(Boolean).join(' · ');
      activeChip = `<button type="button" class="dob-filter-btn" data-reset="1" aria-pressed="true">${esc(parts)}（${filtered.length}）× 重置</button>`;
    }

    els.detailFilters.innerHTML = `
      <button type="button" class="dob-filter-btn" data-fbrand="ALL" aria-pressed="${isAll}">全部（${allItems.length}）</button>
      <button type="button" class="dob-filter-btn" data-fbrand="OEDRO" aria-pressed="${isOe}">OEDRO（${allItems.filter((x) => x.brand === 'OEDRO').length}）</button>
      <button type="button" class="dob-filter-btn" data-fbrand="Cozeware" aria-pressed="${isCz}">Cozeware（${allItems.filter((x) => x.brand === 'Cozeware').length}）</button>
      ${activeChip}
    `;

    if (!filtered.length) {
      els.detailList.innerHTML = '<div class="dob-empty">该筛选条件下暂无实录动作。</div>';
      return;
    }

    els.detailList.innerHTML = filtered.map((it) => {
      const bCls = it.brand === 'OEDRO' ? 'is-oe' : 'is-cz';
      const linkHtml = it.url
        ? `<a class="dob-item-link" href="${esc(it.url)}" target="_blank" rel="noopener">打开原帖 ↗</a>`
        : '<span class="dob-tag-act">无公开链接</span>';
      const thumbHtml = it.screenshot
        ? `<div class="dob-item-thumb-box"><img class="dob-item-thumb" src="${esc(it.screenshot)}" alt="${esc(`${it.brand} ${platDisplayName(it.platform, true)} ${it.time} · ${it.summary}`)}" loading="lazy" decoding="async"></div>`
        : '';
      return `<div class="dob-item${thumbHtml ? ' has-thumb' : ''}">
        <time class="dob-item-time">${esc(it.time || '--:--')}</time>
        <div class="dob-item-tags">
          <span class="dob-tag-brand ${bCls}">${esc(it.brand)}</span>
          <span class="dob-tag-plat">${esc(platDisplayName(it.platform, true))}</span>
          <span class="dob-tag-act">${esc(it.actionLabel)}</span>
        </div>
        ${thumbHtml}
        <div class="dob-item-summary">${esc(it.summary)}</div>
        ${linkHtml}
      </div>`;
    }).join('');
  }

  function renderHeatmap() {
    const data = state.data;
    // Last 7 complete days ending yesterday (plus today if fewer)
    const dates = data.dates.filter((d) => d <= data.yesterday).slice(-7);
    els.heatmap.innerHTML = data.brands.map((brand) => {
      const ths = dates.map((d) => `<th>${esc(shortDate(d))}</th>`).join('');
      const trs = data.platforms.map((plat) => {
        const tds = dates.map((d) => {
          const p = data.days[d].brands[brand].platforms[plat];
          const sel = d === state.selectedDate ? ' is-selected' : '';
          const hmSt = p.status === 'idle' && p.total > 0 ? 'extra' : p.status;
          return `<td>
            <button type="button" class="dob-hm-cell st-${esc(hmSt)}${sel}"
              data-hm-date="${esc(d)}" data-hm-brand="${esc(brand)}" data-hm-plat="${esc(plat)}"
              title="${esc(`${d} ${brand} ${platDisplayName(plat)}：${p.total}/${p.target_total}（${statusText(p.status)}）`)}">
              ${p.total}
            </button>
          </td>`;
        }).join('');
        return `<tr><td>${esc(platDisplayName(plat, true))}</td>${tds}</tr>`;
      }).join('');
      return `<div class="dob-hm-card">
        <h3>${esc(brand)} 近 7 个完整日</h3>
        <table class="dob-hm-table">
          <thead><tr><th>平台</th>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      </div>`;
    }).join('');
  }

  function renderAll() {
    renderDateBar();
    renderAlerts();
    renderDuties();
    renderGallery();
    renderBrandMatrix('OEDRO', els.oeMatrix, els.oeTotal);
    renderBrandMatrix('Cozeware', els.czMatrix, els.czTotal);
    renderDetails();
    renderHeatmap();
  }

  function bindEvents() {
    els.dates.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-date]');
      if (!btn) return;
      state.selectedDate = btn.dataset.date;
      state.filterBrand = 'ALL';
      state.filterPlatform = 'ALL';
      state.filterAction = 'ALL';
      state.galleryBrand = 'ALL';
      renderAll();
    });

    if (els.duties) {
      els.duties.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-duty-plat]');
        if (!btn) return;
        state.filterBrand = 'OEDRO';
        state.filterPlatform = btn.dataset.dutyPlat || 'ALL';
        state.filterAction = btn.dataset.dutyAct || 'ALL';
        renderAll();
        els.detailSection?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }

    if (els.galleryFilters) {
      els.galleryFilters.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-gbrand]');
        if (!btn) return;
        state.galleryBrand = btn.dataset.gbrand || 'ALL';
        renderGallery();
      });
    }

    els.alerts.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-jump-brand]');
      if (!btn) return;
      const brand = btn.dataset.jumpBrand;
      const plat = btn.dataset.jumpPlat;
      state.filterBrand = brand;
      state.filterPlatform = plat;
      state.filterAction = 'ALL';
      renderAll();
      const target = document.getElementById(brand === 'OEDRO' ? 'sec-oedro' : 'sec-cozeware');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const onMatrixClick = (e) => {
      const btn = e.target.closest('button[data-brand]');
      if (!btn || btn.disabled) return;
      const { brand, plat, action } = btn.dataset;
      if (
        state.filterBrand === brand &&
        state.filterPlatform === plat &&
        state.filterAction === action
      ) {
        state.filterBrand = 'ALL';
        state.filterPlatform = 'ALL';
        state.filterAction = 'ALL';
      } else {
        state.filterBrand = brand;
        state.filterPlatform = plat;
        state.filterAction = action;
      }
      renderAll();
      els.detailSection?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    els.oeMatrix.addEventListener('click', onMatrixClick);
    els.czMatrix.addEventListener('click', onMatrixClick);

    els.detailFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.reset) {
        state.filterBrand = 'ALL';
        state.filterPlatform = 'ALL';
        state.filterAction = 'ALL';
      } else if (btn.dataset.fbrand) {
        state.filterBrand = btn.dataset.fbrand;
        state.filterPlatform = 'ALL';
        state.filterAction = 'ALL';
      }
      renderAll();
    });

    els.heatmap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hm-date]');
      if (!btn) return;
      state.selectedDate = btn.dataset.hmDate;
      state.filterBrand = btn.dataset.hmBrand;
      state.filterPlatform = btn.dataset.hmPlat;
      state.filterAction = 'ALL';
      renderAll();
      els.detailSection?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  async function init() {
    try {
      const res = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.data = data;
      state.selectedDate = data.default_date || data.yesterday || data.dates[data.dates.length - 1];
      const gen = String(data.generated_at || '').replace('T', ' ').slice(0, 16);
      const okSources = (data.sources || []).filter((s) => s.ok).length;
      els.clock.textContent = `数据更新于 ${gen}（北京时间） · 已汇总 ${okSources} 路实录记录 · IG 主页与快拍分开统计`;
      els.app.hidden = false;
      bindEvents();
      renderAll();
    } catch (err) {
      els.clock.textContent = '数据读取失败';
      els.error.textContent = `无法加载每日动作数据（${err.message}），请刷新重试。`;
      els.error.hidden = false;
    }
  }

  init();
})();
