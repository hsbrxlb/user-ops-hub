/* Page table of contents for long pages (Oliver 2026-12-11).
   Shared by every Hub page and every r/ review page: one <script src="…/page-toc.js" defer></script> before </body>.
   When the page is taller than two screens it builds a contents list from the h2 headings (h3 too on short outlines),
   shows it in a fixed side rail on wide screens (the page makes room, nothing is covered), and as a "Contents" button with a
   drop-down panel on phones and narrow windows. The current section is highlighted while scrolling.
   Opt out of a heading with data-no-toc; rebuilds when the page content changes (Tracker, content pool). */
(() => {
  if (window.__pageToc) return;
  window.__pageToc = true;

  const MIN_SCREENS = 2;      // page must be taller than this many viewport heights
  const MIN_ITEMS = 3;
  const RAIL_WIDTH = 208;     // px, fixed rail on the right
  const GUTTER = RAIL_WIDTH + 28;
  const WIDE = 1100;          // viewport width from which the rail is used
  const OFFSET = 88;          // px kept above a heading after a jump

  const css = `
.ptoc-rail,.ptoc-panel{font:14px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif;color:#2a3340;box-sizing:border-box}
.ptoc-rail *,.ptoc-panel *,.ptoc-btn{box-sizing:border-box}
.ptoc-rail{position:fixed;top:92px;right:16px;width:${RAIL_WIDTH}px;max-height:calc(100vh - 124px);overflow-y:auto;overflow-x:hidden;padding:12px 6px 12px 0;background:transparent;z-index:40;overscroll-behavior:contain}
.ptoc-title{margin:0 0 8px;font-size:12px;font-weight:650;letter-spacing:.08em;color:#5b6677}
.ptoc-list{margin:0;padding:0;list-style:none}
.ptoc-list li{margin:0}
.ptoc-list a{display:block;white-space:normal;padding:6px 8px 6px 12px;border-left:3px solid rgba(40,50,70,.14);border-radius:0 8px 8px 0;color:#3a4556;text-decoration:none;overflow-wrap:anywhere}
.ptoc-list a:hover{background:rgba(40,70,140,.07);color:#12203a}
.ptoc-list a[aria-current="true"]{border-left-color:var(--accent,#2d47b0);background:rgba(40,70,140,.1);color:#12203a;font-weight:650}
.ptoc-list .ptoc-sub a{padding-left:24px;font-size:13px}
.ptoc-btn{position:fixed;top:10px;right:10px;z-index:60;min-height:44px;max-width:62vw;padding:0 16px;border:0;border-radius:22px;background:#fff;color:#1c2536;font:600 15px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;box-shadow:0 1px 3px rgba(20,30,50,.25),0 0 0 1px rgba(20,30,50,.1);cursor:pointer;display:flex;align-items:center;gap:8px}
.ptoc-btn span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;color:#5b6677;max-width:34vw}
.ptoc-btn::after{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);flex:none}
.ptoc-btn[aria-expanded="true"]::after{transform:rotate(-135deg) translateY(-2px)}
.ptoc-compact .ptoc-btn{top:8px;min-height:40px;padding:0 14px}
.ptoc-compact .ptoc-btn span{display:none}
.ptoc-panel{position:fixed;top:62px;right:10px;left:10px;max-width:420px;margin-left:auto;max-height:calc(100vh - 82px);overflow:auto;padding:12px 8px 10px 12px;border-radius:16px;background:#fff;box-shadow:0 10px 36px rgba(20,30,50,.28),0 0 0 1px rgba(20,30,50,.1);z-index:60;overscroll-behavior:contain}
.ptoc-panel[hidden]{display:none}
.ptoc-panel .ptoc-list a{padding:11px 10px 11px 14px;font-size:15px}
.ptoc-panel .ptoc-list .ptoc-sub a{padding-left:26px;font-size:14px}
.ptoc-target{scroll-margin-top:${OFFSET}px}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}}
@media print{.ptoc-rail,.ptoc-btn,.ptoc-panel{display:none!important}}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  let rail = null, btn = null, panel = null, items = [], mode = '', raf = 0, rebuildTimer = 0, signature = '';
  const root = () => document.querySelector('main, #content, [role="main"]') || document.body;

  const slug = (text, n) => {
    const base = text.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return 'toc-' + (base || 'section') + '-' + n;
  };

  const collect = () => {
    const scope = root();
    const visible = (h) => !h.closest('[hidden], [data-no-toc], nav, aside, .sidebar, .topbar, dialog, details:not([open]), noscript') && h.getClientRects().length && h.textContent.trim();
    let heads = [...scope.querySelectorAll('h2')].filter(visible);
    let useH3 = heads.length < 4;
    if (useH3) heads = [...scope.querySelectorAll('h2, h3')].filter(visible);
    if (!heads.length) return [];
    return heads.map((h, i) => {
      if (!h.id) h.id = slug(h.textContent, i + 1);
      h.classList.add('ptoc-target');
      const text = h.textContent.replace(/\s+/g, ' ').trim();
      return { el: h, id: h.id, text: text.length > 60 ? text.slice(0, 58) + '…' : text, level: h.tagName === 'H3' && useH3 ? 3 : 2 };
    });
  };

  const listHtml = () => '<ol class="ptoc-list">' + items.map((it) =>
    `<li${it.level === 3 ? ' class="ptoc-sub"' : ''}><a href="#${encodeURIComponent(it.id).replace(/%25/g, '%')}" data-id="${it.id}">${it.text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</a></li>`).join('') + '</ol>';

  const teardown = () => {
    rail?.remove(); btn?.remove(); panel?.remove();
    rail = btn = panel = null;
    document.documentElement.style.removeProperty('--ptoc-gutter');
    document.documentElement.classList.remove('ptoc-compact');
    document.body.style.paddingRight = document.body.dataset.ptocPad || '';
    delete document.body.dataset.ptocPad;
    mode = '';
  };

  const jump = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* sandboxed frames refuse history changes */ }
  };

  const bind = (container) => {
    container.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-id]');
      if (!a) return;
      e.preventDefault();
      jump(a.dataset.id);
      if (container === panel) setOpen(false);
    });
  };

  const setOpen = (open) => {
    if (!btn) return;
    btn.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    if (open) panel.querySelector('a[aria-current="true"]')?.scrollIntoView({ block: 'center' });
  };

  const current = () => {
    let cur = items[0];
    for (const it of items) {
      if (it.el.getBoundingClientRect().top <= OFFSET + 24) cur = it; else break;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = items[items.length - 1];
    return cur;
  };

  const highlight = () => {
    raf = 0;
    if (!items.length) return;
    const cur = current();
    for (const box of [rail, panel]) {
      if (!box) continue;
      let active = null;
      for (const a of box.querySelectorAll('a[data-id]')) {
        const on = a.dataset.id === cur.id;
        if (on) { a.setAttribute('aria-current', 'true'); active = a; } else a.removeAttribute('aria-current');
      }
      if (box === rail && active) {
        const r = rail.getBoundingClientRect(), a = active.getBoundingClientRect();
        if (a.top < r.top + 8 || a.bottom > r.bottom - 8) rail.scrollTop += a.top - r.top - r.height / 3;
      }
    }
    const label = btn?.querySelector('span');
    if (label) label.textContent = cur.text;
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(highlight); };

  const build = () => {
    const tall = document.documentElement.scrollHeight > window.innerHeight * MIN_SCREENS;
    const next = tall ? collect() : [];
    const sig = next.map((i) => i.id + '|' + i.text).join('\n') + '#' + (window.innerWidth >= WIDE ? 'wide' : 'narrow');
    if (next.length < MIN_ITEMS) { items = []; signature = ''; teardown(); return; }
    if (sig === signature && (rail || btn)) { schedule(); return; }
    signature = sig;
    items = next;
    teardown();
    if (window.innerWidth >= WIDE) {
      mode = 'rail';
      rail = document.createElement('div');
      rail.setAttribute('role', 'navigation');
      rail.className = 'ptoc-rail';
      rail.setAttribute('aria-label', 'Contents');
      rail.innerHTML = '<p class="ptoc-title">Contents</p>' + listHtml();
      document.body.appendChild(rail);
      bind(rail);
      // make room on the right so the rail never covers the text
      const rect = root().getBoundingClientRect();
      if (window.innerWidth - rect.right < GUTTER) {
        document.body.dataset.ptocPad = document.body.style.paddingRight || '';
        document.body.style.paddingRight = GUTTER + 'px';
      }
    } else {
      mode = 'button';
      document.documentElement.classList.toggle('ptoc-compact', !!document.querySelector('.topbar'));
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ptoc-btn';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'Show contents');
      btn.innerHTML = 'Contents <span></span>';
      panel = document.createElement('div');
      panel.setAttribute('role', 'navigation');
      panel.className = 'ptoc-panel';
      panel.setAttribute('aria-label', 'Contents');
      panel.hidden = true;
      panel.innerHTML = listHtml();
      document.body.append(btn, panel);
      btn.addEventListener('click', () => setOpen(panel.hidden));
      bind(panel);
      document.addEventListener('click', (e) => { if (panel && !panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) setOpen(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && !panel.hidden) { setOpen(false); btn.focus(); } });
    }
    highlight();
  };

  const rebuildSoon = () => { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(build, 250); };

  const start = () => {
    build();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', rebuildSoon);
    addEventListener('load', rebuildSoon);
    document.addEventListener('hub:content-updated', rebuildSoon);
    new MutationObserver((muts) => {
      if (muts.every((m) => [...m.addedNodes, ...m.removedNodes].every((n) => n.nodeType !== 1 || n.classList?.contains('ptoc-rail') || n.classList?.contains('ptoc-btn') || n.classList?.contains('ptoc-panel')))) return;
      rebuildSoon();
    }).observe(document.body, { childList: true, subtree: true });
    // images and late content change the page height; check again after the first settle
    setTimeout(build, 1200);
    if (location.hash) setTimeout(() => { const el = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) el.scrollIntoView(); }, 300);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
