(() => {
  const BRANDS = [['oedro', 'OEDRO', '@oedroautoparts', 'assets/brand/oedro-logo-official.png'], ['cozeware', 'Cozeware', '@cozeware', 'assets/brand/cozeware-logo-official.webp']];
  const PLATFORMS = [['all', '全部'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['x', 'X'], ['threads', 'Threads']];
  const PNAME = { instagram: 'Instagram', facebook: 'Facebook', x: 'X', threads: 'Threads' };
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const METRICS = [['views', '看'], ['likes', '赞'], ['comments', '评'], ['shares', '转']];
  const root = document.querySelector('#tracker-days');
  const brandBox = document.querySelector('.tracker-brands');
  const platBox = document.querySelector('.tracker-platforms');
  const q = new URLSearchParams(location.search);
  const state = { brand: q.get('brand') || 'oedro', platform: 'all', data: null };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brandInfo = () => BRANDS.find((b) => b[0] === state.brand) || BRANDS[0];

  const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    heart: ic('<path d="M12 20s-7-4.6-9.2-9A5.3 5.3 0 0 1 12 6.3 5.3 5.3 0 0 1 21.2 11c-2.2 4.4-9.2 9-9.2 9z"/>'),
    comment: ic('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    repost: ic('<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="m7 22-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'),
    upload: ic('<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
    send: ic('<path d="m21 3-9.5 18-2.3-7.7L1.5 11z"/><path d="M21 3 9.2 13.3"/>'),
    save: ic('<path d="M6 3h12v18l-6-4.5L6 21z"/>'),
    chart: ic('<path d="M5 21V11"/><path d="M12 21V4"/><path d="M19 21v-7"/>'),
    prev: ic('<path d="m15 5-7 7 7 7"/>'), next: ic('<path d="m9 5 7 7-7 7"/>'),
  };
  const CLASS = { instagram: 'pc-ig', facebook: 'pc-fb', x: 'pc-x', threads: 'pc-th' };
  // account names per brand and platform (display name, handle)
  const ACCOUNT = {
    oedro: { instagram: ['oedroautoparts'], facebook: ['OEDRO Office'], x: ['OEDRO', '@oedroautoparts'], threads: ['oedroautoparts'] },
    cozeware: { instagram: ['cozeware'], facebook: ['Cozeware'], x: ['Cozeware', '@cozewareac'], threads: ['cozeware'] },
  };
  const BRAND_COLOR = { oedro: '#0d4d95', cozeware: '#1c2a31' };

  // which platform's look a card takes: the filter if one is picked, else photo posts look like Instagram and text posts like Threads, X or Facebook
  const lookOf = (c) => {
    const has = (p) => c.platforms.some((x) => x.platform === p);
    if (state.platform !== 'all') return state.platform;
    const order = c.images.length ? ['instagram', 'facebook', 'x', 'threads'] : ['threads', 'x', 'facebook', 'instagram'];
    return order.find(has) || c.platforms[0].platform;
  };

  const media = (c) => {
    if (!c.images.length) return '';
    const many = c.images.length > 1;
    const imgs = c.images.map((src) => `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`).join('');
    return `<div class="pc-media" style="--ar:${Math.max(c.ratio || 0.8, 0.8)}"><div class="pc-track" data-lightbox-group tabindex="0">${imgs}</div>${c.video ? '<span class="tk-play" aria-hidden="true"></span>' : ''}${many ? `<button class="pc-nav pc-prev" type="button" aria-label="上一张">${I.prev}</button><button class="pc-nav pc-next" type="button" aria-label="下一张">${I.next}</button><span class="pc-count">1/${c.images.length}</span>` : ''}</div>${many ? `<div class="pc-pager" aria-hidden="true">${c.images.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}`;
  };

  const actionsOf = (look) => ({
    instagram: `<div class="pc-actions" aria-hidden="true">${I.heart}${I.comment}${I.send}<span class="sp">${I.save}</span></div>`,
    x: `<div class="pc-actions" aria-hidden="true">${I.comment}${I.repost}${I.heart}${I.chart}${I.upload}</div>`,
    threads: `<div class="pc-actions" aria-hidden="true">${I.heart}${I.comment}${I.repost}${I.upload}</div>`,
    facebook: '<div class="pc-fbbar" aria-hidden="true"><span>Like</span><span>Comment</span><span>Share</span></div>',
  }[look]);

  const line = (p) => {
    const nums = METRICS.filter(([k]) => p[k] != null).map(([k, l]) => `${l} ${p[k]}`);
    return `<p class="tk-line">${[PNAME[p.platform], ...nums].map(esc).join(' · ')} · <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">原帖↗</a></p>`;
  };

  const card = (c) => {
    const look = lookOf(c);
    const logo = (BRANDS.find((b) => b[0] === state.brand) || BRANDS[0])[3];
    const when = c.et_date.slice(5) + (c.et_time ? ' ' + c.et_time : '');
    const acc = ACCOUNT[state.brand][look];
    const id = look === 'x' ? `<b>${acc[0]}</b><small>${acc[1]} · ${when}</small>`
      : look === 'threads' ? `<b>${acc[0]}</b><small>${when}</small>`
      : `<b>${acc[0]}</b><small>${look === 'facebook' ? when : when}</small>`;
    const short = look === 'facebook' && !c.images.length && c.caption.length <= 140 ? ' pc-big' : '';
    const plats = c.platforms.filter((p) => state.platform === 'all' || p.platform === state.platform);
    const vtag = c.video && !c.images.length ? '<p class="tk-vtag">视频</p>' : '';
    return `<article class="tk-card"><div class="pc ${CLASS[look]}${short}" style="--pc-brand:${BRAND_COLOR[state.brand]}">
<header class="pc-head"><span class="pc-avatar"><img src="${logo}" alt="" data-no-lightbox></span><span class="pc-id">${id}</span><span class="pc-more" aria-hidden="true">···</span></header>
${media(c)}${vtag}${look === 'instagram' ? actionsOf(look) : ''}${c.caption ? `<div class="pc-body"><p class="pc-caption">${esc(c.caption)}</p></div>` : ''}${look === 'instagram' ? '' : actionsOf(look)}</div>
<div class="tk-foot">${plats.map(line).join('')}${c.flags.map((f) => `<p class="tk-warn">需要注意：${esc(f)}</p>`).join('')}</div></article>`;
  };

  const render = () => {
    const cards = (state.data.brands[state.brand]?.cards || []).filter((c) => state.platform === 'all' || c.platforms.some((p) => p.platform === state.platform));
    const byDay = new Map();
    for (const c of cards) (byDay.get(c.et_date) || byDay.set(c.et_date, []).get(c.et_date)).push(c);
    root.innerHTML = [...byDay.keys()].sort().reverse().map((d) => {
      const list = byDay.get(d);
      const [, m, dd] = d.split('-').map(Number);
      const wk = WEEK[new Date(d + 'T12:00:00Z').getUTCDay()];
      return `<section class="tracker-day" id="day-${d}"><h2 data-count="${list.length} 条">${m}月${dd}日 ${wk}</h2><div class="tracker-grid">${list.map(card).join('')}</div></section>`;
    }).join('');
    for (const b of brandBox.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === state.brand);
    for (const b of platBox.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.k === state.platform);
    root.querySelectorAll('.pc-caption').forEach((p) => {
      if (p.scrollHeight > p.clientHeight + 2) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'tk-more'; b.textContent = '展开';
        b.addEventListener('click', () => { const open = p.classList.toggle('open'); b.textContent = open ? '收起' : '展开'; });
        p.after(b);
      }
    });
    document.dispatchEvent(new CustomEvent('hub:content-updated'));  // post-card.js wires the carousels, page-toc.js rebuilds the contents
  };

  brandBox.innerHTML = BRANDS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="false">${l}</button>`).join('');
  platBox.innerHTML = PLATFORMS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="false">${l}</button>`).join('');
  brandBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.brand = b.dataset.k; render(); } });
  platBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.platform = b.dataset.k; render(); } });

  fetch('data/post-tracker.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => {
    state.data = d;
    if (!d.brands[state.brand]) state.brand = 'oedro';
    render();
  }).catch(() => {});
})();
