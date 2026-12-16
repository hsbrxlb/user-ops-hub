/* Shared image lightbox for every Hub page and r/ review page (Oliver 2026-12-11).
   One <script src="…/lightbox.js" defer></script> before </body>. Click any content picture and it opens large in an overlay on
   the same page: click the empty area around it, press Esc or the close button and you are back exactly where you were.
   Pictures in the same group (a post's carousel, a row of photos, a gallery) switch with the arrow buttons, the arrow keys
   or a swipe. A picture wrapped in a link to the image file no longer jumps to the file. Pages that already load
   image-viewer.js (the Hub's own viewer) keep it, and this script stays quiet there.
   Opt a picture out with data-no-lightbox; give a picture a larger file with data-full="…". */
(() => {
  if (window.__hubLightbox) return;
  window.__hubLightbox = true;
  if (document.querySelector('script[src*="image-viewer.js"]')) return;

  const MIN = 90;                               // ignore icons and logos smaller than this (px)
  const GROUPS = '[data-lightbox-group], .pc-media, .strip, .pics, .gal, .gallery, .gal-row';
  const SKIP = 'nav, header, aside, button, dialog, .lightbox, .ptoc-rail, .ptoc-panel, .sidebar, .topbar, [data-no-lightbox], .brand-mark, .brand-logo';
  const IMG_URL = /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i;

  const css = `
.lb{position:fixed;inset:0;z-index:2147483000;display:none;background:rgba(10,12,16,.94);color:#fff;font:15px/1.4 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif;touch-action:pinch-zoom;user-select:none;-webkit-user-select:none}
.lb[data-open="true"]{display:block}
.lb *{box-sizing:border-box}
.lb-stage{position:absolute;inset:0;display:grid;place-items:center;padding:56px 56px 64px}
.lb-img{max-width:calc(100vw - 112px);max-height:calc(100vh - 120px);width:auto;height:auto;object-fit:contain;border-radius:6px;background:#111;box-shadow:0 8px 40px rgba(0,0,0,.5);cursor:default}
.lb-close,.lb-nav{position:absolute;display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;cursor:pointer;font-size:0;-webkit-tap-highlight-color:transparent}
.lb-close:hover,.lb-nav:hover{background:rgba(255,255,255,.28)}
.lb-close{top:10px;right:10px}
.lb-nav{top:50%;transform:translateY(-50%)}
.lb-prev{left:10px}.lb-next{right:10px}
.lb-nav[hidden]{display:none}
.lb svg{width:22px;height:22px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.lb-count{position:absolute;top:18px;left:50%;transform:translateX(-50%);padding:2px 12px;border-radius:14px;background:rgba(255,255,255,.14);font-variant-numeric:tabular-nums}
.lb-count[hidden]{display:none}
.lb-cap{position:absolute;left:0;right:0;bottom:12px;padding:0 64px;text-align:center;color:rgba(255,255,255,.82);font-size:14px;max-height:3em;overflow:hidden}
.lb-lock{overflow:hidden!important}
@media (max-width:700px){.lb-img{max-width:calc(100vw - 16px);max-height:calc(100vh - 116px)}.lb-stage{padding:60px 8px 56px}.lb-nav{width:44px;height:44px;opacity:.9}.lb-prev{left:4px}.lb-next{right:4px}.lb-cap{padding:0 12px}}
@media (prefers-reduced-motion:no-preference){.lb[data-open="true"] .lb-img{animation:lbin .18s ease-out}@keyframes lbin{from{opacity:.4;transform:scale(.98)}to{opacity:1;transform:none}}}
img[data-lb-ready]{cursor:zoom-in}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const root = document.createElement('div');
  root.className = 'lb';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Image preview');
  root.innerHTML = `<div class="lb-stage"><img class="lb-img" alt=""></div>
<span class="lb-count" aria-live="polite" hidden></span>
<button class="lb-close" type="button" aria-label="Close">${arrow('M6 6l12 12M18 6 6 18')}</button>
<button class="lb-nav lb-prev" type="button" aria-label="Previous image">${arrow('m15 5-7 7 7 7')}</button>
<button class="lb-nav lb-next" type="button" aria-label="Next image">${arrow('m9 5 7 7-7 7')}</button>
<p class="lb-cap"></p>`;
  document.body.appendChild(root);
  const stage = root.querySelector('.lb-stage');
  const big = root.querySelector('.lb-img');
  const count = root.querySelector('.lb-count');
  const cap = root.querySelector('.lb-cap');
  const prev = root.querySelector('.lb-prev');
  const next = root.querySelector('.lb-next');
  const closeBtn = root.querySelector('.lb-close');

  let items = [], index = 0, opener = null;

  const eligible = (img) => {
    if (!(img instanceof HTMLImageElement) || img.closest(SKIP)) return false;
    const r = img.getBoundingClientRect();
    return (r.width >= MIN && r.height >= MIN) || (img.naturalWidth >= 300 && img.naturalHeight >= 200);
  };
  const srcOf = (img) => {
    const a = img.closest('a[href]');
    if (a && IMG_URL.test(a.getAttribute('href'))) return a.href;
    return img.dataset.full || img.currentSrc || img.src;
  };
  const groupOf = (img) => {
    const box = img.closest(GROUPS);
    const list = box ? [...box.querySelectorAll('img')].filter(eligible) : [img];
    return list.length ? list : [img];
  };

  const show = (i) => {
    index = (i + items.length) % items.length;
    const it = items[index];
    big.src = srcOf(it);
    big.alt = it.alt || '';
    cap.textContent = it.alt || '';
    const many = items.length > 1;
    prev.hidden = next.hidden = !many;
    count.hidden = !many;
    count.textContent = (index + 1) + ' / ' + items.length;
    big.style.animation = 'none'; void big.offsetWidth; big.style.animation = '';
    // warm the neighbours
    if (many) for (const k of [index + 1, index - 1]) { const n = items[(k + items.length) % items.length]; if (n) new Image().src = srcOf(n); }
  };
  const open = (img) => {
    opener = img;
    items = groupOf(img);
    root.dataset.open = 'true';
    document.documentElement.classList.add('lb-lock');
    show(Math.max(0, items.indexOf(img)));
    closeBtn.focus({ preventScroll: true });
  };
  const close = () => {
    if (root.dataset.open !== 'true') return;
    root.dataset.open = 'false';
    document.documentElement.classList.remove('lb-lock');
    big.removeAttribute('src');
    if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) { /* not focusable */ } }
  };

  document.addEventListener('click', (e) => {
    if (root.dataset.open === 'true') return;
    const img = e.target instanceof Element ? e.target.closest('img') : null;
    if (!img || !eligible(img) || e.defaultPrevented) return;
    const link = img.closest('a[href]');
    if (link && !IMG_URL.test(link.getAttribute('href')) && !link.hasAttribute('download')) return; // a real page link stays a link
    e.preventDefault();
    e.stopPropagation();
    open(img);
  }, true);

  // empty space, close button, nav buttons
  root.addEventListener('click', (e) => {
    if (e.target.closest('.lb-close')) return close();
    if (e.target.closest('.lb-prev')) return show(index - 1);
    if (e.target.closest('.lb-next')) return show(index + 1);
    if (e.target === big) return;          // a click on the picture itself keeps it open
    close();                               // anywhere else (the dark area around it) closes
  });
  document.addEventListener('keydown', (e) => {
    if (root.dataset.open !== 'true') return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const f = [closeBtn, prev, next].filter((b) => !b.hidden);
      const i = f.indexOf(document.activeElement);
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  // swipe: left and right switch, a long pull down closes
  let sx = 0, sy = 0, t0 = 0, tracking = false;
  stage.addEventListener('touchstart', (e) => { if (e.touches.length !== 1) { tracking = false; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); tracking = true; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (!tracking) return; tracking = false;
    const t = e.changedTouches[0]; const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - t0 > 900) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 && items.length > 1) show(index + (dx < 0 ? 1 : -1));
    else if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.6) close();
  }, { passive: true });

  // mark pictures so the zoom cursor shows (cheap, runs once and on later content)
  const mark = () => { for (const img of document.images) if (!img.dataset.lbReady && eligible(img)) img.dataset.lbReady = '1'; };
  mark(); addEventListener('load', mark); setTimeout(mark, 1500);
  new MutationObserver(() => { clearTimeout(mark.t); mark.t = setTimeout(mark, 300); }).observe(document.body, { childList: true, subtree: true });
})();
