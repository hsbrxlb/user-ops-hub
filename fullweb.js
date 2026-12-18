// 全网讨论：加载 data/fullweb 下的分块数据，在浏览器内筛选和全文搜索。
(function () {
  const PAGE = 40;
  const KIND = { post: '帖子', comment: '评论', message: '私信', video: '视频', article: '文章', official: '官方账号' };
  const REL = { direct: '直接提到我们', context: '在聊这类产品', official: '我们自己发的' };
  // 我们怎么接的：data/fullweb/actions.json，由本机账本导出。页面上的字都是人话
  const MARK = { replied: '聊上了', reposted: '转发了', liked: '点了赞', product_lead: '记下了', material: '记下了', support: '交给客服了', skip: '放过', pending: '还在想', retry: '再试一次' };
  const PRI = ['replied', 'reposted', 'liked', 'product_lead', 'material', 'support', 'pending', 'retry', 'skip'];
  const TRACK_FROM = '2026-12-11';
  const primary = (a) => PRI.find((p) => a.acts.some((x) => x.st === p)) || a.acts[0].st;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const state = { q: '', type: new Set(['用户讨论']), brand: new Set(), source: new Set(), topic: new Set(), kind: new Set(), rel: new Set(), status: new Set(), from: '', to: '', undated: true, sort: 'new', shown: PAGE };
  let all = [];

  const dims = {
    type: { label: '谁在说', get: (i) => [i.y || '商家内容'] },
    brand: { label: '品牌', get: (i) => [i.b] },
    source: { label: '在哪里', get: (i) => [i.f || i.s] },
    topic: { label: '话题', get: (i) => i.g },
    kind: { label: '形式', get: (i) => [KIND[i.k] || i.k] },
    rel: { label: '提没提到我们', get: (i) => [REL[i.r] || i.r] },
    status: { label: '我们怎么接的', get: statusLabels }
  };
  function statusLabels(i) {
    if (i._a) return [MARK[primary(i._a)]];
    return [i.d && i.d >= TRACK_FROM ? '还没顾上' : '更早收录的'];
  }
  // 一条的“对方说了啥”引一小句原话，下面一行“我们怎么接的”
  function quoteHtml(a) {
    return a && a.q ? `<blockquote class="fw-quote">“${esc(a.q)}”${a.qz ? `<span>${esc(a.qz)}</span>` : ''}</blockquote>` : '';
  }
  function oursHtml(a) {
    if (!a) return '<p class="fw-ours"><span class="fw-mark fw-mark-open">还没顾上</span></p>';
    const p = primary(a);
    const link = (a.acts.find((x) => x.link) || {}).link;
    return `<p class="fw-ours"><span class="fw-mark fw-mark-${esc(p)}">${esc(MARK[p] || '')}</span>${esc(a.note || '')}${link ? ` <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">看我们的回复 <span aria-hidden="true">↗</span></a>` : ''}</p>`;
  }
  const hay = (i) => `${i.t || ''} ${i.x || ''} ${i.c || ''} ${i.s} ${i.b} ${i.g.join(' ')}`.toLowerCase();

  function matches(i, skip) {
    if (state.q) {
      const h = i._h;
      for (const w of state.q.toLowerCase().split(/\s+/).filter(Boolean)) if (!h.includes(w)) return false;
    }
    for (const k of Object.keys(dims)) {
      if (k === skip || !state[k].size) continue;
      if (!dims[k].get(i).some((v) => state[k].has(v))) return false;
    }
    if (skip !== 'date') {
      if (!i.d) { if (state.from || state.to ? !state.undated : false) return false; }
      else { if (state.from && i.d < state.from) return false; if (state.to && i.d > state.to) return false; }
    }
    return true;
  }
  function facet(k) {
    const m = new Map();
    for (const i of all) if (matches(i, k)) for (const v of dims[k].get(i)) m.set(v, (m.get(v) || 0) + 1);
    for (const v of state[k]) if (!m.has(v)) m.set(v, 0);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'));
  }
  function mark(text, q) {
    const words = q.split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const safe = esc(text);
    if (!words.length) return safe;
    return safe.replace(new RegExp(`(${words.map(esc).join('|')})`, 'gi'), '<mark>$1</mark>');
  }
  function fmtDate(d) { return d ? d : '日期未知'; }

  function render(root) {
    const list = all.filter((i) => matches(i)).sort((a, b) => {
      if (!a.d !== !b.d) return a.d ? -1 : 1;
      const c = state.sort === 'new' ? b.d.localeCompare(a.d) : a.d.localeCompare(b.d);
      return c || a.i - b.i;
    });
    const filtersHtml = Object.keys(dims).map((k) => {
      const rows = facet(k);
      return `<fieldset class="fw-facet"><legend>${dims[k].label}</legend>${rows.map(([v, n]) => `<label class="fw-opt${n ? '' : ' is-zero'}"><input type="checkbox" data-dim="${k}" value="${esc(v)}"${state[k].has(v) ? ' checked' : ''}><span class="fw-opt-name">${esc(v)}</span><span class="fw-opt-n">${n}</span></label>`).join('')}</fieldset>`;
    }).join('');
    const dateHtml = `<fieldset class="fw-facet"><legend>发帖日期</legend>
      <div class="fw-dates"><label>从<input type="date" id="fw-from" value="${state.from}" min="${root._meta.min_date}" max="${root._meta.max_date}"></label><label>到<input type="date" id="fw-to" value="${state.to}" min="${root._meta.min_date}" max="${root._meta.max_date}"></label></div>
      <div class="fw-presets">${[['近 30 天', 30], ['近 90 天', 90], ['全部', 0]].map(([l, n]) => `<button type="button" data-preset="${n}">${l}</button>`).join('')}</div>
      <label class="fw-opt"><input type="checkbox" id="fw-undated"${state.undated ? ' checked' : ''}><span class="fw-opt-name">也看没写日期的</span><span class="fw-opt-n">${all.filter((i) => !i.d && matches(i, 'date')).length}</span></label></fieldset>`;
    const chips = [];
    for (const k of Object.keys(dims)) for (const v of state[k]) chips.push(`<button type="button" class="fw-chip" data-rm="${k}" data-v="${esc(v)}">${esc(v)} <span aria-hidden="true">×</span><span class="sr-only">移除筛选</span></button>`);
    if (state.from || state.to) chips.push(`<button type="button" class="fw-chip" data-rm="date">${esc(state.from || '最早')} 至 ${esc(state.to || '最新')} <span aria-hidden="true">×</span><span class="sr-only">移除日期筛选</span></button>`);
    const shown = list.slice(0, state.shown);
    const rows = shown.map((i) => {
      const title = i.t || i.c || '';
      const body = i.c || i.x || '';
      const mc = i.b === 'Cozeware' ? 'cz' : 'oe';
      return `<article class="fw-item"><div class="fw-meta"><time${i.d ? ` datetime="${i.d}"` : ''}>${fmtDate(i.d)}</time><span>${esc(i.s)}</span><span class="fw-brand fw-brand-${mc}">${esc(i.b)}</span></div>
      <div class="fw-body">${title ? `<h2>${i.u ? `<a href="${esc(i.u)}" target="_blank" rel="noopener noreferrer">${mark(title, state.q)}</a>` : mark(title, state.q)}</h2>` : ''}${body && body !== title ? `<p>${mark(body, state.q)}</p>` : ''}${i.x && i.c ? `<p class="fw-orig">${mark(i.x, state.q)}</p>` : ''}
      ${i._a && i._a.zh ? `<p class="fw-zh">${esc(i._a.zh)}</p>` : ''}${i.g.length ? `<p class="fw-topics">聊到：${i.g.map(esc).join('、')}</p>` : ''}${i.y !== '商家内容' && (i._a || (i.d && i.d >= TRACK_FROM)) ? oursHtml(i._a) : ''}</div>
      ${i.u ? `<a class="fw-open" href="${esc(i.u)}" target="_blank" rel="noopener noreferrer" aria-label="去${esc(i.s)}看原帖：${esc((title || body).slice(0, 40))}">去原帖看 <span aria-hidden="true">↗</span></a>` : ''}</article>`;
    }).join('');
    const active = chips.length + (state.q ? 1 : 0);
    root.querySelector('.fw-rail-body').innerHTML = filtersHtml + dateHtml;
    root.querySelector('.fw-chips').innerHTML = chips.join('') + (chips.length ? '<button type="button" class="fw-clear">清除筛选</button>' : '');
    root.querySelector('.fw-count').innerHTML = `<strong>${list.length}</strong> 条，共 ${all.length} 条${state.q ? `，包含“${esc(state.q)}”` : ''}`;
    root.querySelector('.fw-toggle-n').textContent = chips.length ? `（${chips.length}）` : '';
    root.querySelector('.fw-list').innerHTML = rows || '<div class="fw-empty"><p>这样筛下来没有内容，放宽一点再试试。</p><button type="button" class="fw-clear">清除筛选</button></div>';
    const more = root.querySelector('.fw-more');
    more.hidden = list.length <= state.shown;
    more.textContent = `再看 ${Math.min(PAGE, list.length - state.shown)} 条`;
    root.querySelector('.fw-sheet-apply').textContent = `看这 ${list.length} 条`;
    return active;
  }

  // 近 7 天：库里的条目加上看过但没收进库的提及（如带折扣码的创作者帖）
  function weekly(actions, today) {
    const end = new Date(today + 'T00:00:00Z');
    const from = new Date(end.getTime() - 6 * 864e5).toISOString().slice(0, 10);
    const rows = [];
    const seen = new Set();
    for (const i of all) if (i.d && i.d >= from && i.d <= today) { rows.push({ d: i.d, s: i.s, b: i.b, u: i.u, text: (i._a && i._a.zh) || i.t || i.x || i.c || '', a: i._a }); seen.add(i.u); }
    for (const a of actions) if (!a.lib && a.d && a.d >= from && a.d <= today && !seen.has(a.u)) rows.push({ d: a.d, s: a.s, b: a.b, u: a.u, text: a.zh || a.x || '', a });
    rows.sort((x, y) => y.d.localeCompare(x.d));
    const hl = rows.filter((r) => r.a && r.a.hl).slice(0, 3).map((r) => r.a.hl);
    return { from, rows, hl };
  }
  function weeklyHtml(w) {
    const md = (d) => d.slice(5).replace('-', '/');
    const NUM = ['', '一', '两', '三'];
    const list = w.rows.map((r) => `<li class="fw-log-row"><div class="fw-log-meta"><time datetime="${r.d}">${md(r.d)}</time><span>${esc(r.s)}</span><span class="fw-brand fw-brand-${r.b === 'Cozeware' ? 'cz' : 'oe'}">${esc(r.b)}</span></div>
      <div class="fw-log-main"><a class="fw-log-text" href="${esc(r.u)}" target="_blank" rel="noopener noreferrer">${esc(r.text)}</a>${quoteHtml(r.a)}${oursHtml(r.a)}</div></li>`).join('');
    const hl = w.hl.length ? `最值得看的${NUM[w.hl.length]}件事：${w.hl.map(esc).join('；')}。` : '每一条我们是怎么接的，往下都写着。';
    return `<section class="fw-week" aria-label="这一周">
      <p class="fw-week-sum">这一周有 <strong>${w.rows.length}</strong> 条新提及。${hl}</p>
      <details class="fw-log" open><summary>展开这一周的 ${w.rows.length} 条，看我们是怎么接的</summary><ol class="fw-log-list">${list}</ol></details>
    </section>`;
  }

  async function init() {
    const main = document.querySelector('#content');
    const base = 'data/fullweb/';
    const meta = await (await fetch(base + 'index.json', { cache: 'no-store' })).json();
    const parts = await Promise.all(Array.from({ length: meta.chunks }, (_, n) => fetch(`${base}items-${n + 1}.json`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('数据加载失败'); return r.json(); })));
    all = parts.flat();
    const acted = await fetch(base + 'actions.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const actions = (acted && acted.items) || [];
    const byUrl = new Map(actions.filter((a) => a.lib).map((a) => [a.u, a]));
    for (const i of all) { i._h = hay(i); i._a = byUrl.get(i.u); }
    const today = (acted && acted.updated ? acted.updated : meta.max_date).slice(0, 10);
    main.innerHTML = `<header class="page-heading"><h1>全网讨论</h1><p>车友和用户最近在网上怎么聊 OEDRO 和 Cozeware，我们又是怎么接的。这里收了 ${meta.total} 条公开的帖子、评论、视频和文章，发帖日期从 ${meta.min_date} 到 ${meta.max_date}，每条都能点回原帖。一开始只列用户自己的讨论，想看用户视频、媒体评测或我们自己发的，到“谁在说”里换。</p>${actions.length ? weeklyHtml(weekly(actions, today)) : ''}</header>
    <div class="fw" id="fw">
      <div class="fw-bar">
        <label class="fw-search"><span class="sr-only">搜索</span><input type="search" id="fw-q" placeholder="搜点什么，比如 leak、fit、脚垫" autocomplete="off" enterkeyhint="search"></label>
        <label class="fw-sort"><span class="sr-only">排序</span><select id="fw-sort"><option value="new">新的在前</option><option value="old">旧的在前</option></select></label>
        <button type="button" class="fw-toggle" aria-controls="fw-rail">筛选<span class="fw-toggle-n"></span></button>
      </div>
      <div class="fw-layout">
        <aside class="fw-rail" id="fw-rail" aria-label="筛选"><div class="fw-sheet-head"><strong>筛选</strong><button type="button" class="fw-sheet-close" aria-label="关闭筛选">×</button></div><div class="fw-rail-body"></div><div class="fw-sheet-foot"><button type="button" class="fw-clear">清除</button><button type="button" class="fw-sheet-apply"></button></div></aside>
        <section class="fw-results" aria-live="polite"><div class="fw-status"><span class="fw-count"></span></div><div class="fw-chips"></div><div class="fw-list"></div><button type="button" class="fw-more" hidden></button></section>
      </div></div>`;
    const root = main.querySelector('#fw');
    root._meta = meta;
    const rerender = () => render(root);
    const reset = () => { state.shown = PAGE; rerender(); };
    root.querySelector('#fw-q').addEventListener('input', (e) => { state.q = e.target.value.trim(); reset(); });
    root.querySelector('#fw-sort').addEventListener('change', (e) => { state.sort = e.target.value; reset(); });
    const rail = root.querySelector('.fw-rail'), toggle = root.querySelector('.fw-toggle');
    toggle.setAttribute('aria-expanded', 'false');
    const setSheet = (open) => { rail.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); document.body.classList.toggle('fw-lock', open); if (open) rail.querySelector('input')?.focus(); else if (matchMedia('(max-width: 860px)').matches) toggle.focus(); };
    toggle.addEventListener('click', () => setSheet(!rail.classList.contains('is-open')));
    root.querySelector('.fw-sheet-close').addEventListener('click', () => setSheet(false));
    root.querySelector('.fw-sheet-apply').addEventListener('click', () => setSheet(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rail.classList.contains('is-open')) setSheet(false); });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.dim) { const s = state[t.dataset.dim]; t.checked ? s.add(t.value) : s.delete(t.value); reset(); }
      else if (t.id === 'fw-from') { state.from = t.value; reset(); }
      else if (t.id === 'fw-to') { state.to = t.value; reset(); }
      else if (t.id === 'fw-undated') { state.undated = t.checked; reset(); }
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.preset !== undefined) {
        const n = Number(b.dataset.preset);
        if (!n) { state.from = ''; state.to = ''; } else { const end = new Date(meta.max_date + 'T00:00:00Z'); const st = new Date(end.getTime() - n * 864e5); state.from = st.toISOString().slice(0, 10); state.to = meta.max_date; }
        reset();
      } else if (b.dataset.rm) {
        if (b.dataset.rm === 'date') { state.from = ''; state.to = ''; } else state[b.dataset.rm].delete(b.dataset.v);
        reset();
      } else if (b.classList.contains('fw-clear')) {
        for (const k of Object.keys(dims)) state[k].clear();
        state.from = state.to = ''; state.q = ''; state.undated = true; root.querySelector('#fw-q').value = ''; reset();
      } else if (b.classList.contains('fw-more')) { state.shown += PAGE; rerender(); }
    });
    rerender();
  }
  window.initFullweb = init;
})();
