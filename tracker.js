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

  const media = (c) => {
    if (!c.images.length) return '';
    const ratio = Math.max(c.ratio || 0.8, 0.8);
    const imgs = c.images.map((src) => `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`).join('');
    const many = c.images.length > 1;
    return `<div class="tk-media${many ? ' tk-multi' : ''}" style="aspect-ratio:${ratio}">
<div class="tk-track" data-lightbox-group>${imgs}</div>${c.video ? '<span class="tk-play" aria-hidden="true"></span>' : ''}
${many ? `<button class="tk-arrow tk-prev" type="button" aria-label="上一张" hidden></button><button class="tk-arrow tk-next" type="button" aria-label="下一张"></button>
<div class="tk-dots">${c.images.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>`;
  };

  const line = (p) => {
    const nums = METRICS.filter(([k]) => p[k] != null).map(([k, l]) => `${l} ${p[k]}`);
    return `<p class="tk-line">${[PNAME[p.platform], ...nums].map(esc).join(' · ')} · <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">原帖↗</a></p>`;
  };

  const card = (c) => {
    const [, , handle, logo] = brandInfo();
    const when = c.et_date.slice(5) + (c.et_time ? ' ' + c.et_time : '');
    const plats = c.platforms.filter((p) => state.platform === 'all' || p.platform === state.platform);
    return `<article class="tk-card">
<div class="tk-head"><img class="tk-avatar" src="${logo}" alt="" data-no-lightbox><span class="tk-name">${handle}</span><span class="tk-time">${when}</span></div>
${media(c)}${c.caption ? `<div class="tk-body"><p class="tk-cap">${esc(c.caption)}</p></div>` : ''}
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
    root.querySelectorAll('.tk-cap').forEach((p) => {
      if (p.scrollHeight > p.clientHeight + 2) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'tk-more'; b.textContent = '展开';
        b.addEventListener('click', () => { const open = p.classList.toggle('open'); b.textContent = open ? '收起' : '展开'; });
        p.after(b);
      }
    });
    document.dispatchEvent(new CustomEvent('hub:content-updated'));
  };

  // carousel: buttons, swipe (native scroll-snap) and dots
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.tk-arrow');
    if (!btn) return;
    const t = btn.parentElement.querySelector('.tk-track');
    t.scrollBy({ left: (btn.classList.contains('tk-next') ? 1 : -1) * t.clientWidth, behavior: 'smooth' });
  });
  root.addEventListener('scroll', (e) => {
    const t = e.target;
    if (!t.classList || !t.classList.contains('tk-track')) return;
    const i = Math.round(t.scrollLeft / t.clientWidth);
    t.parentElement.querySelectorAll('.tk-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    const p = t.parentElement.querySelector('.tk-prev'), n = t.parentElement.querySelector('.tk-next');
    if (p) { p.hidden = i === 0; n.hidden = i >= t.children.length - 1; }
  }, true);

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
