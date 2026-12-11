(() => {
  const BRANDS = [['oedro', 'OEDRO'], ['cozeware', 'Cozeware']];
  const PLATFORMS = [['all', '全部'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['x', 'X'], ['threads', 'Threads']];
  const PNAME = { instagram: 'Instagram', facebook: 'Facebook', x: 'X', threads: 'Threads' };
  const KIND = { reel: 'Reel', story: '快拍', reply: '回复' };
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const root = document.querySelector('#tracker-days');
  const brandBox = document.querySelector('.tracker-brands');
  const platBox = document.querySelector('.tracker-platforms');
  const status = document.querySelector('.tracker-status');
  const state = { brand: new URLSearchParams(location.search).get('brand') || 'oedro', platform: 'all', data: null };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => (n >= 10000 ? (n / 1000).toFixed(0) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n));
  const etToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

  const metrics = (p) => {
    const parts = [['views', '看'], ['likes', '赞'], ['comments', '评'], ['shares', '转']]
      .filter(([k]) => p[k] != null).map(([k, l]) => `<li>${l}<b>${fmt(p[k])}</b></li>`);
    return parts.length ? parts.join('') : '<li class="tk-none">互动数暂无</li>';
  };

  const card = (p) => {
    const flags = p.flags || [];
    const title = esc(PNAME[p.platform] + ' ' + p.et_time);
    const media = p.image
      ? `<button class="feed-large" type="button" aria-label="查看大图" data-title="${title}" data-pages="${esc(p.image)}"><img src="${esc(p.image)}" alt="${esc((p.caption || '').slice(0, 80))}" loading="lazy" decoding="async"></button>`
      : `<div class="tk-textart"><span>${esc(p.caption)}</span></div>`;
    return `<article class="tk-card" data-platform="${p.platform}">${media}
<div class="tk-top"><span class="tk-plat">${PNAME[p.platform]}</span><span class="tk-time">${esc(p.et_time)}</span>${KIND[p.kind] ? `<span class="tk-kind">${KIND[p.kind]}</span>` : ''}${flags.length ? `<span class="tk-flag" aria-label="有 ${flags.length} 项待看">⚑ ${flags.length}</span>` : ''}</div>
<p class="tk-cap">${esc(p.caption)}</p>
<ul class="tk-metrics">${metrics(p)}</ul>
${flags.map((f) => `<p class="tk-flagtext">${esc(f)}</p>`).join('')}
<a class="tk-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">原帖 ↗</a></article>`;
  };

  const render = () => {
    const brand = state.data.brands[state.brand];
    const all = (brand?.posts || []).filter((p) => state.platform === 'all' || p.platform === state.platform);
    const byDay = new Map();
    for (const p of all) (byDay.get(p.et_date) || byDay.set(p.et_date, []).get(p.et_date)).push(p);
    const today = etToday();
    const days = [...byDay.keys()].sort().reverse();
    root.innerHTML = days.length ? days.map((d) => {
      const list = byDay.get(d).sort((a, b) => (b.et_time > a.et_time ? 1 : -1));
      const dt = new Date(d + 'T12:00:00Z');
      const [, m, dd] = d.split('-').map(Number);
      return `<section class="tracker-day" id="day-${d}" aria-labelledby="t-${d}"><div class="tracker-day-head"><h2 id="t-${d}">${m}月${dd}日</h2><span class="tk-week">${WEEK[dt.getUTCDay()]}</span>${d === today ? '<span class="tk-live">进行中</span>' : ''}<span class="tk-count">${list.length} 条</span></div><div class="tracker-grid">${list.map(card).join('')}</div></section>`;
    }).join('') : '<p class="tracker-empty">这个筛选下还没有已发出的帖子。</p>';
    const total = all.length;
    const upd = state.data.updated ? '，最近更新 ' + state.data.updated : '';
    status.textContent = `共 ${total} 条，${days.length} 天（美东时间）${upd}`;
    for (const b of brandBox.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === state.brand);
    for (const b of platBox.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === state.platform);
    document.dispatchEvent(new CustomEvent('hub:content-updated'));
  };

  brandBox.innerHTML = BRANDS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="false">${l}</button>`).join('');
  platBox.innerHTML = PLATFORMS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="false">${l}</button>`).join('');
  brandBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.brand = b.dataset.k; render(); } });
  platBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.platform = b.dataset.k; render(); } });

  fetch('data/post-tracker.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => {
    state.data = d;
    if (!d.brands[state.brand]) state.brand = 'oedro';
    render();
  }).catch(() => { root.innerHTML = '<p class="tracker-empty">Tracker 数据暂时没加载出来，稍后刷新再看。</p>'; });
})();
