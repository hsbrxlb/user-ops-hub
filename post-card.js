/* Carousel for the simulated post cards (post-card.css): swipe or scroll, arrow buttons, count and dots. Picture clicks open lightbox.js. */
(() => {
  const init = (media) => {
    if (media.dataset.pcReady) return;
    media.dataset.pcReady = '1';
    const track = media.querySelector('.pc-track');
    const imgs = [...track.querySelectorAll('img')];
    const prev = media.querySelector('.pc-prev');
    const next = media.querySelector('.pc-next');
    const count = media.querySelector('.pc-count');
    const pager = media.closest('.pc')?.querySelector('.pc-pager');
    const dots = pager ? [...pager.querySelectorAll('i')] : [];
    const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const sync = () => {
      const i = Math.min(imgs.length - 1, Math.max(0, at()));
      if (count) count.textContent = (i + 1) + '/' + imgs.length;
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === imgs.length - 1;
    };
    const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    prev?.addEventListener('click', (e) => { e.stopPropagation(); go(at() - 1); });
    next?.addEventListener('click', (e) => { e.stopPropagation(); go(at() + 1); });
    track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(at() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(at() - 1); }
    });
    addEventListener('resize', sync);
    sync();
  };
  const start = () => document.querySelectorAll('.pc-media').forEach(init);
  document.addEventListener('hub:content-updated', start);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
