/* 社媒/社群每日看板 · Apple Minimalist 极简清晰版（零 AI、纯静态 JSON 渲染） */
(() => {
  const DATA_URL = 'data/daily-ops-board.json';
  const els = {
    clock: document.getElementById('dob-clock'),
    dates: document.getElementById('dob-dates'),
    brands: document.getElementById('dob-brands'),
    error: document.getElementById('dob-error'),
    app: document.getElementById('dob-app'),
    strip: document.getElementById('dob-strip'),
    groups: document.getElementById('dob-groups'),
    heatmap: document.getElementById('dob-heatmap'),
  };

  const state = {
    data: null,
    selectedDate: '',
    selectedBrand: 'OEDRO',
  };

  const esc = (v) => String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  // Clean MM-DD only (never "昨日" / "今日")
  const cleanDate = (d) => String(d || '').slice(5);

  const platName = (plat) => {
    if (plat === 'Instagram') return 'Instagram 主页';
    if (plat === 'IG Story') return 'IG Story 快拍';
    if (plat === 'Facebook') return 'Facebook 主页';
    if (plat === 'FB Story') return 'FB Story 快拍';
    return plat;
  };

  const badgeStatus = (cnt, target, maxCap = 0) => {
    if (maxCap > 0 && cnt > maxCap) return 'st-over';
    if (target > 0) {
      if (cnt >= target) return 'st-ok';
      if (cnt > 0) return 'st-low';
      return 'st-miss';
    }
    return cnt > 0 ? 'st-ok' : 'st-idle';
  };

  const badgeLabel = (prefix, cnt, target, maxCap = 0) => {
    const p = prefix ? `${prefix} ` : '';
    if (maxCap > 0 && cnt > maxCap) return `${p}${cnt}/${maxCap} 超限`;
    if (target > 0) return `${p}${cnt}/${target}`;
    return cnt > 0 ? `${p}${cnt} 条` : `${p}0`;
  };

  function getRecentDates(data, count = 7) {
    return (data.dates || []).slice(-count).reverse();
  }

  function renderDateBar() {
    const data = state.data;
    const recent = getRecentDates(data, 7);
    els.dates.innerHTML = recent.map((d) => {
      const day = data.days[d];
      const hasGap = day.brands.OEDRO.gaps.some((g) => g.status === 'miss' || g.status === 'over');
      const active = d === state.selectedDate;
      return `<button type="button" class="dob-date-btn" data-date="${esc(d)}" aria-pressed="${active}">
        ${hasGap ? '<span class="dob-dot" aria-hidden="true"></span>' : ''}
        <span>${esc(cleanDate(d))}</span>
      </button>`;
    }).join('');
  }

  function renderBrandSwitch() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    els.brands.innerHTML = data.brands.map((brand) => {
      const bdata = day.brands[brand];
      const bmeta = (data.brand_meta && data.brand_meta[brand]) || {};
      const active = brand === state.selectedBrand;
      const sub = bmeta.status === 'handoff'
        ? `交接期 · ${bdata.total} 条`
        : `${bdata.total} 条`;
      return `<button type="button" class="dob-seg-btn" data-brand="${esc(brand)}" aria-pressed="${active}">
        <span>${esc(brand)}</span>
        <span class="dob-seg-count">${esc(sub)}</span>
      </button>`;
    }).join('');
  }

  function renderCompletionStrip() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    const brand = state.selectedBrand;
    const bdata = day.brands[brand];
    const bmeta = (data.brand_meta && data.brand_meta[brand]) || {};
    const isHandoff = bmeta.status === 'handoff';

    if (isHandoff) {
      const fwPending = day.duty_checklist?.cozeware_handoff?.fullweb_pending || 0;
      els.strip.innerHTML = `
        <div class="dob-strip-top">
          <div class="dob-strip-headline">
            <span class="dob-strip-date">${esc(cleanDate(state.selectedDate))}</span>
            <strong>${bdata.total} 条实录</strong>
            <span class="dob-pill st-idle">月底交出 · 不计日常缺口</span>
          </div>
          ${fwPending > 0 ? `<span class="dob-pill st-low">全网待审 ${fwPending} 条</span>` : ''}
        </div>`;
      return;
    }

    // Count required OEDRO duties (excluding optional/on-demand idle items)
    const groups = day.duty_checklist?.oedro_groups || [];
    const reqItems = [];
    groups.forEach((g) => {
      (g.items || []).forEach((it) => {
        if (['ig-story', 'fb-story', 'dc-qa', 'dc-study', 'fullweb-mention'].includes(it.id)) return;
        reqItems.push(it);
      });
    });
    const doneCnt = reqItems.filter((i) => i.status === 'ok').length;
    const totalReq = reqItems.length || 1;
    const pct = Math.round((doneCnt / totalReq) * 100);

    const SHORT_DUTY = {
      'ig-feed': 'IG 主页',
      'fb-feed': 'FB 主页',
      'x-post': 'X 发帖',
      'x-outbound': 'X 出站',
      'th-post': 'Threads 发帖',
      'th-outbound': 'Threads 出站',
      'yt-all': 'YouTube',
      'dc-share': 'Discord 分享',
      'dc-poll': 'Discord 投票',
    };

    const missingPills = reqItems
      .filter((i) => i.status !== 'ok')
      .map((i) => {
        const anchor = `plat-${i.platform.toLowerCase().replace(/\s+/g, '-')}`;
        const label = SHORT_DUTY[i.id] || i.label;
        const val = String(i.value || '').replace(/^评\s*/, '');
        return `<button type="button" class="dob-gap-pill st-${esc(i.status)}" data-jump="${esc(anchor)}">
          <span>${esc(label)}</span>
          <strong>${esc(val)}</strong>
        </button>`;
      }).join('');

    const statusSummary = missingPills
      ? `<div class="dob-strip-gaps" aria-label="未达标项">${missingPills}</div>`
      : '<div class="dob-strip-gaps"><span class="dob-pill st-ok">当日必做项已全部达标</span></div>';

    els.strip.innerHTML = `
      <div class="dob-strip-top">
        <div class="dob-strip-headline">
          <span class="dob-strip-date">${esc(cleanDate(state.selectedDate))}</span>
          <strong>${doneCnt} / ${totalReq} 项达标</strong>
        </div>
        <span class="dob-strip-total">共 ${bdata.total} 条实录</span>
      </div>
      <div class="dob-progress" aria-hidden="true">
        <div class="dob-progress-fill" style="width:${pct}%"></div>
      </div>
      ${statusSummary}`;
  }

  function renderPostRow(item, platLabel, actionTag) {
    const hasShot = Boolean(item.screenshot);
    const altText = `${state.selectedBrand} ${platLabel} ${item.time || ''} · ${item.summary}`;
    const dimAttrs = item.screenshot_w && item.screenshot_h
      ? ` width="${item.screenshot_w}" height="${item.screenshot_h}"`
      : '';
    const shotHtml = hasShot
      ? `<div class="dob-post-media">
          <img class="dob-post-shot" src="${esc(item.screenshot)}" alt="${esc(altText)}" loading="lazy" decoding="async"${dimAttrs}>
        </div>`
      : '';
    const missingShotTag = !hasShot
      ? '<span class="dob-no-shot">未附截图</span>'
      : '';
    const linkHtml = item.url
      ? `<a class="dob-post-link" href="${esc(item.url)}" target="_blank" rel="noopener">原帖 ↗</a>`
      : '';

    return `<article class="dob-post${hasShot ? ' has-shot' : ''}">
      ${shotHtml}
      <div class="dob-post-body">
        <div class="dob-post-head">
          <time class="dob-post-time">${esc(item.time || '--:--')}</time>
          ${actionTag ? `<span class="dob-post-tag">${esc(actionTag)}</span>` : ''}
          ${missingShotTag}
          ${linkHtml}
        </div>
        <p class="dob-post-text">${esc(item.summary)}</p>
      </div>
    </article>`;
  }

  function renderCompactDrawer(label, items) {
    if (!items.length) return '';
    const rows = items.map((it) => {
      const link = it.url
        ? `<a class="dob-line-link" href="${esc(it.url)}" target="_blank" rel="noopener">原帖 ↗</a>`
        : '';
      return `<li class="dob-line-row">
        <time class="dob-line-time">${esc(it.time || '--:--')}</time>
        <span class="dob-line-text">${esc(it.summary)}</span>
        ${link}
      </li>`;
    }).join('');
    return `<details class="dob-drawer">
      <summary class="dob-drawer-sum">${esc(label)}（${items.length} 条）</summary>
      <ul class="dob-line-list">${rows}</ul>
    </details>`;
  }

  function renderPlatformCard(plat, pdata, ruleText, extraNotes = []) {
    const id = `plat-${plat.toLowerCase().replace(/\s+/g, '-')}`;
    const c = pdata.counts;
    const t = pdata.targets;
    const m = pdata.max_targets || {};

    // Build clean status pills for this platform
    const pills = [];
    if (plat === 'X' || plat === 'Threads') {
      pills.push(`<span class="dob-pill ${badgeStatus(c.post, t.post, m.post)}">${esc(badgeLabel('发帖', c.post, t.post, m.post))}</span>`);
      pills.push(`<span class="dob-pill ${badgeStatus(c.outbound, t.outbound, m.outbound)}">${esc(badgeLabel('出站', c.outbound, t.outbound, m.outbound))}</span>`);
    } else if (plat === 'YouTube') {
      pills.push(`<span class="dob-pill ${badgeStatus(c.outbound, t.outbound, m.outbound)}">${esc(badgeLabel('评论', c.outbound, t.outbound, m.outbound))}</span>`);
      if (c.post > 0) pills.push(`<span class="dob-pill st-ok">Shorts ${c.post}</span>`);
    } else if (plat === 'Discord') {
      if (t.community > 0 || c.community > 0) {
        pills.push(`<span class="dob-pill ${badgeStatus(c.community, t.community)}">${esc(badgeLabel('投票', c.community, t.community))}</span>`);
      }
      if (t.share > 0 || c.share > 0) {
        pills.push(`<span class="dob-pill ${badgeStatus(c.share, t.share)}">${esc(badgeLabel('分享', c.share, t.share))}</span>`);
      }
      if (c.post > 0) pills.push(`<span class="dob-pill st-ok">公告 ${c.post}</span>`);
      if (c.reply > 0) pills.push(`<span class="dob-pill st-idle">工单 ${c.reply}</span>`);
    } else {
      pills.push(`<span class="dob-pill ${badgeStatus(c.post, t.post, m.post)}">${esc(badgeLabel('', c.post, t.post, m.post))}</span>`);
    }

    // Gather published posts (screenshot-eligible actions ONLY)
    const visualPosts = [];
    const pushPosts = (arr, tag) => (arr || []).forEach((it) => visualPosts.push({ it, tag }));
    pushPosts(pdata.items.post, plat === 'Discord' ? '公告' : '');
    pushPosts(pdata.items.community, '原生投票');
    pushPosts(pdata.items.share, '生活分享');
    visualPosts.sort((a, b) => (b.it.time || '').localeCompare(a.it.time || ''));

    // Gather screenshot-free 1-line comments/likes/replies
    const outboundItems = [...(pdata.items.outbound || [])].sort((a, b) => (b.time || '').localeCompare(a.time || ''));
    const replyItems = [...(pdata.items.reply || [])].sort((a, b) => (b.time || '').localeCompare(a.time || ''));

    const postsHtml = visualPosts.length
      ? `<div class="dob-post-list">${visualPosts.map((x) => renderPostRow(x.it, platName(plat), x.tag)).join('')}</div>`
      : '';
    const drawersHtml = [
      renderCompactDrawer('出站互动明细', outboundItems),
      renderCompactDrawer('回复与工单明细', replyItems),
    ].filter(Boolean).join('');

    const extrasHtml = extraNotes.length
      ? `<div class="dob-extra-row">${extraNotes.join('')}</div>`
      : '';

    const hasBody = Boolean(postsHtml || drawersHtml || extrasHtml);
    return `<section class="dob-plat${hasBody ? '' : ' is-compact'}" id="${esc(id)}">
      <div class="dob-plat-head">
        <div class="dob-plat-title-wrap">
          <h3>${esc(platName(plat))}</h3>
          ${ruleText ? `<span class="dob-plat-rule">${esc(ruleText)}</span>` : ''}
        </div>
        <div class="dob-plat-pills">${pills.join('')}</div>
      </div>
      ${postsHtml}
      ${drawersHtml}
      ${extrasHtml}
    </section>`;
  }

  function renderGroups() {
    const data = state.data;
    const day = data.days[state.selectedDate];
    const brand = state.selectedBrand;
    const plats = day.brands[brand].platforms;
    const isOe = brand === 'OEDRO';

    if (!isOe) {
      // Cozeware handoff view: show only platforms that have activity on this date (plus clean empty message)
      const activePlats = data.platforms.filter((p) => plats[p].total > 0);
      if (!activePlats.length) {
        els.groups.innerHTML = '<div class="dob-empty">该日期无 Cozeware 实录动作。</div>';
        return;
      }
      els.groups.innerHTML = `<div class="dob-group">
        <h2 class="dob-group-title">Cozeware 实录</h2>
        <div class="dob-group-stack">
          ${activePlats.map((p) => renderPlatformCard(p, plats[p], '')).join('')}
        </div>
      </div>`;
      return;
    }

    // Lookup supplementary duties from duty_checklist (rolling 7d #oedro-study + fullweb status + wave warnings)
    const dutyMap = {};
    (day.duty_checklist?.oedro_groups || []).forEach((g) => {
      (g.items || []).forEach((it) => { dutyMap[it.id] = it; });
    });

    const dcExtras = [];
    if (dutyMap['dc-study']) {
      const st = dutyMap['dc-study'];
      dcExtras.push(`<span class="dob-extra-item"><span>#oedro-study 周度研究卡</span><strong class="dob-pill st-${esc(st.status)}">${esc(st.value)}</strong></span>`);
    }
    if (dutyMap['fullweb-mention']) {
      const fw = dutyMap['fullweb-mention'];
      dcExtras.push(`<span class="dob-extra-item"><span>全网品牌提及</span><strong class="dob-pill st-${esc(fw.status)}">${esc(fw.value)}</strong></span>`);
    }
    if (dutyMap['dc-poll']?.rule?.includes('未发')) {
      dcExtras.push('<span class="dob-extra-warn">自动投票波次未发出</span>');
    }
    if (dutyMap['dc-share']?.rule?.includes('未发')) {
      dcExtras.push('<span class="dob-extra-warn">自动分享波次未发出</span>');
    }

    const sections = [
      {
        title: '主页与快拍',
        items: [
          ['Instagram', '每日 1 条 · 上限 1'],
          ['IG Story', '不占主页名额'],
          ['Facebook', '每日 1 条'],
          ['FB Story', '按需同步'],
        ],
      },
      {
        title: '高频发文与互动',
        items: [
          ['X', '每日 ≥5 发帖 + ≥5 出站'],
          ['Threads', '每日 ≥5 发帖 + ≥5 出站'],
          ['YouTube', '每日 ≥1 评论'],
        ],
      },
      {
        title: '社群与全网提及',
        items: [
          ['Discord', '每日 1 原生投票 + 2 生活分享', dcExtras],
        ],
      },
    ];

    els.groups.innerHTML = sections.map((sec) => `
      <div class="dob-group">
        <h2 class="dob-group-title">${esc(sec.title)}</h2>
        <div class="dob-group-stack">
          ${sec.items.map(([p, rule, extras]) => renderPlatformCard(p, plats[p], rule, extras || [])).join('')}
        </div>
      </div>
    `).join('');
  }

  function renderHeatmap() {
    const data = state.data;
    const brand = state.selectedBrand;
    const dates = data.dates.slice(-7);
    const ths = dates.map((d) => `<th>${esc(cleanDate(d))}</th>`).join('');
    const trs = data.platforms.map((plat) => {
      const tds = dates.map((d) => {
        const p = data.days[d].brands[brand].platforms[plat];
        const sel = d === state.selectedDate ? ' is-selected' : '';
        const hmSt = p.status === 'idle' && p.total > 0 ? 'extra' : p.status;
        return `<td>
          <button type="button" class="dob-hm-cell st-${esc(hmSt)}${sel}"
            data-hm-date="${esc(d)}"
            title="${esc(`${cleanDate(d)} ${platName(plat)}：${p.total}/${p.target_total}`)}">
            ${p.total}
          </button>
        </td>`;
      }).join('');
      return `<tr><td>${esc(platName(plat))}</td>${tds}</tr>`;
    }).join('');

    els.heatmap.innerHTML = `<div class="dob-hm-scroll">
      <table class="dob-hm-table">
        <thead><tr><th>平台</th>${ths}</tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>`;
  }

  function renderAll() {
    renderDateBar();
    renderBrandSwitch();
    renderCompletionStrip();
    renderGroups();
    renderHeatmap();
  }

  function bindEvents() {
    els.dates.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-date]');
      if (!btn) return;
      state.selectedDate = btn.dataset.date;
      renderAll();
    });

    els.brands.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-brand]');
      if (!btn) return;
      state.selectedBrand = btn.dataset.brand;
      renderAll();
    });

    els.strip.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-jump]');
      if (!btn) return;
      const target = document.getElementById(btn.dataset.jump);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('is-flash');
        setTimeout(() => target.classList.remove('is-flash'), 900);
      }
    });

    els.heatmap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hm-date]');
      if (!btn) return;
      state.selectedDate = btn.dataset.hmDate;
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  async function init() {
    try {
      const res = await fetch(`${DATA_URL}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.data = data;
      // ALWAYS default to the latest available date
      state.selectedDate = (data.dates && data.dates[data.dates.length - 1]) || data.today || data.default_date;
      const gen = String(data.generated_at || '').replace('T', ' ').slice(5, 16);
      els.clock.textContent = `更新于 ${gen}（北京时间） · 自动同步`;
      els.app.hidden = false;
      bindEvents();
      renderAll();
    } catch (err) {
      els.clock.textContent = '数据读取失败';
      els.error.textContent = `无法加载社媒/社群每日看板数据（${err.message}），请刷新重试。`;
      els.error.hidden = false;
    }
  }

  init();
})();
