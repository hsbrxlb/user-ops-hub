(() => {
  'use strict';

  // Custom desktop/mobile TOC and lightbox already manage navigation and image preview on this page.
  window.__pageToc = true;
  window.__hubLightbox = true;

  function formatUsd(amount) {
    return '$' + Math.round(amount).toLocaleString('en-US');
  }

  function initToc() {
    const sections = Array.from(document.querySelectorAll('main section[id]'));
    const desktopList = document.getElementById('desktop-toc-list');
    const mobileList = document.getElementById('mobile-toc-list');
    const mobileCurrent = document.getElementById('mobile-toc-current');
    const mobileToggle = document.getElementById('mobile-toc-toggle');
    const mobileDrawer = document.getElementById('mobile-toc-drawer');

    if (!sections.length || !desktopList || !mobileList) return;

    const linksById = new Map();

    sections.forEach((sec) => {
      const heading = sec.querySelector('h2, h1');
      if (!heading) return;
      const title = sec.getAttribute('data-toc') || heading.textContent.trim();

      const buildItem = (isMobile) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#' + sec.id;
        a.textContent = title;
        if (isMobile) {
          a.addEventListener('click', () => {
            if (mobileDrawer && mobileToggle) {
              mobileDrawer.hidden = true;
              mobileToggle.setAttribute('aria-expanded', 'false');
            }
          });
        }
        li.appendChild(a);
        return { li, a };
      };

      const dItem = buildItem(false);
      const mItem = buildItem(true);
      desktopList.appendChild(dItem.li);
      mobileList.appendChild(mItem.li);
      linksById.set(sec.id, { title, links: [dItem.a, mItem.a] });
    });

    if (mobileToggle && mobileDrawer) {
      mobileToggle.addEventListener('click', () => {
        const expanded = mobileToggle.getAttribute('aria-expanded') === 'true';
        mobileToggle.setAttribute('aria-expanded', String(!expanded));
        mobileDrawer.hidden = expanded;
      });
    }

    const setActive = (id) => {
      linksById.forEach((entry, key) => {
        const active = key === id;
        entry.links.forEach((link) => {
          link.classList.toggle('is-active', active);
          if (active) {
            link.setAttribute('aria-current', 'location');
          } else {
            link.removeAttribute('aria-current');
          }
        });
        if (active && mobileCurrent) {
          mobileCurrent.textContent = entry.title;
        }
      });
    };

    const initialHash = window.location.hash.replace(/^#/, '');
    if (initialHash && linksById.has(initialHash)) {
      setActive(initialHash);
    } else {
      setActive(sections[0].id);
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible.length) {
            setActive(visible[0].target.id);
          }
        },
        { rootMargin: '-18% 0px -65% 0px', threshold: 0.05 }
      );
      sections.forEach((sec) => observer.observe(sec));
    }
  }

  function initStepFocus() {
    const buttons = Array.from(document.querySelectorAll('[data-step-select]'));
    const frame = document.getElementById('flow-diagram-frame');
    const cards = Array.from(document.querySelectorAll('[data-step-card]'));
    if (!buttons.length || !frame) return;

    const selectStep = (step) => {
      frame.setAttribute('data-focus', step);
      buttons.forEach((btn) => {
        const active = btn.getAttribute('data-step-select') === step;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      cards.forEach((card) => {
        const match = step !== 'all' && card.getAttribute('data-step-card') === step;
        card.classList.toggle('is-focused', match);
      });
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectStep(btn.getAttribute('data-step-select') || 'all');
      });
    });
  }

  function initPreviewDemos() {
    const toggle = document.getElementById('checkout-credit-toggle');
    const discountEl = document.getElementById('checkout-discount-val');
    const totalEl = document.getElementById('checkout-total-val');
    const remainEl = document.getElementById('checkout-remain-val');

    if (toggle && discountEl && totalEl && remainEl) {
      const renderCheckout = () => {
        const applied = toggle.checked;
        discountEl.textContent = applied ? '-$10.00' : '$0.00';
        totalEl.textContent = applied ? '$250.00' : '$260.00';
        remainEl.textContent = applied ? '240 Credits' : '340 Credits';
      };
      toggle.addEventListener('change', renderCheckout);
      renderCheckout();
    }

    const gearButtons = Array.from(document.querySelectorAll('[data-admin-gear]'));
    const weeklyEl = document.getElementById('admin-weekly-val');
    const featuredEl = document.getElementById('admin-featured-val');
    const capEl = document.getElementById('admin-cap-val');
    const stackEl = document.getElementById('admin-stack-val');

    const gearPresets = {
      conservative: {
        weekly: '20–30 Credits / 次',
        featured: '50 Credits / 次',
        cap: '100 Credits（$10）',
        stack: '可叠单张码 · 限 300 分'
      },
      campaign: {
        weekly: '20 Credits / 次',
        featured: '50 Credits / 次',
        cap: '100 Credits（$10）',
        stack: '暂不叠加 · 限 100 分'
      }
    };

    if (gearButtons.length && weeklyEl && featuredEl && capEl) {
      gearButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-admin-gear');
          const cfg = gearPresets[key];
          if (!cfg) return;
          gearButtons.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          weeklyEl.textContent = cfg.weekly;
          featuredEl.textContent = cfg.featured;
          capEl.textContent = cfg.cap;
          if (stackEl) stackEl.textContent = cfg.stack;
        });
      });
    }
  }

  function initCalculator() {
    const ownersInput = document.getElementById('calc-owners');
    const rateInput = document.getElementById('calc-rate');
    const ownersVal = document.getElementById('calc-owners-val');
    const rateVal = document.getElementById('calc-rate-val');
    const costRangeEl = document.getElementById('kpi-cost-range');
    const costMidEl = document.getElementById('kpi-cost-mid');
    const ordersEl = document.getElementById('kpi-orders');
    const revenueEl = document.getElementById('kpi-revenue');
    const ratioLabelEl = document.getElementById('ratio-pct-label');
    const costBarFill = document.getElementById('ratio-cost-fill');
    const revBarVal = document.getElementById('ratio-rev-val');
    const costBarVal = document.getElementById('ratio-cost-val');
    const leverageEl = document.getElementById('ratio-leverage-note');
    const presetButtons = Array.from(document.querySelectorAll('[data-calc-preset]'));

    if (!ownersInput || !rateInput) return;

    const AOV = 260;
    const LOW_DOLLARS_PER_OWNER = 7.5;
    const HIGH_DOLLARS_PER_OWNER = 10.0;

    const update = () => {
      const owners = Number(ownersInput.value);
      const ratePct = Number(rateInput.value);
      const rate = ratePct / 100;

      const orders = Math.round(owners * rate);
      const revenue = orders * AOV;
      const costLow = Math.round(owners * LOW_DOLLARS_PER_OWNER * rate);
      const costHigh = Math.round(owners * HIGH_DOLLARS_PER_OWNER * rate);
      const costMid = Math.round((costLow + costHigh) / 2);

      const lowPct = revenue > 0 ? ((costLow / revenue) * 100).toFixed(1) : '0.0';
      const highPct = revenue > 0 ? ((costHigh / revenue) * 100).toFixed(1) : '0.0';
      const highPctNum = revenue > 0 ? (costHigh / revenue) * 100 : 0;
      const multipleLow = costHigh > 0 ? Math.round(revenue / costHigh) : 0;
      const multipleHigh = costLow > 0 ? Math.round(revenue / costLow) : 0;

      ownersVal.textContent = owners + ' 人';
      rateVal.textContent = ratePct + '%';
      costRangeEl.textContent = formatUsd(costLow) + ' – ' + formatUsd(costHigh);
      costMidEl.textContent = '中位估算 ' + formatUsd(costMid) + ' / 月，未下单积分零现金支出';
      ordersEl.textContent = orders + ' 笔 / 月';
      revenueEl.textContent = formatUsd(revenue);
      ratioLabelEl.textContent = '让利占销售额 ' + lowPct + '% – ' + highPct + '%';
      revBarVal.textContent = formatUsd(revenue);
      costBarVal.textContent = formatUsd(costLow) + ' – ' + formatUsd(costHigh);
      costBarFill.style.width = Math.max(3, Math.min(100, highPctNum)).toFixed(1) + '%';
      leverageEl.textContent = '每支出 $1 实际折扣，对应约 $' + multipleLow + ' – $' + multipleHigh + ' 官网复购成交额。';

      presetButtons.forEach((btn) => {
        const pOwners = Number(btn.getAttribute('data-owners'));
        const pRate = Number(btn.getAttribute('data-rate'));
        const active = pOwners === owners && pRate === ratePct;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    };

    ownersInput.addEventListener('input', update);
    rateInput.addEventListener('input', update);

    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        ownersInput.value = btn.getAttribute('data-owners') || '100';
        rateInput.value = btn.getAttribute('data-rate') || '40';
        update();
      });
    });

    update();
  }

  function initLightbox() {
    const triggers = Array.from(document.querySelectorAll('[data-lightbox-src]'));
    const modal = document.getElementById('photo-lightbox');
    const modalImg = document.getElementById('lightbox-img');
    const modalCaption = document.getElementById('lightbox-caption');
    const prevBtn = document.getElementById('lightbox-prev');
    const nextBtn = document.getElementById('lightbox-next');
    const closeBtn = document.getElementById('lightbox-close');

    if (!triggers.length || !modal || !modalImg) return;

    let currentIndex = 0;
    let savedScrollY = 0;
    let lastTrigger = null;

    const showIndex = (idx) => {
      currentIndex = (idx + triggers.length) % triggers.length;
      const el = triggers[currentIndex];
      modalImg.src = el.getAttribute('data-lightbox-src') || '';
      modalImg.alt = el.getAttribute('data-lightbox-alt') || '';
      if (modalCaption) {
        modalCaption.textContent = (currentIndex + 1) + ' / ' + triggers.length + '  ' + (el.getAttribute('data-lightbox-caption') || '');
      }
    };

    const open = (idx, triggerEl) => {
      savedScrollY = window.scrollY;
      lastTrigger = triggerEl;
      showIndex(idx);
      modal.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    };

    const close = () => {
      if (modal.hidden) return;
      modal.hidden = true;
      document.documentElement.style.overflow = '';
      window.scrollTo(0, savedScrollY);
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus({ preventScroll: true });
      }
    };

    triggers.forEach((el, idx) => {
      el.addEventListener('click', () => open(idx, el));
    });

    if (prevBtn) prevBtn.addEventListener('click', () => showIndex(currentIndex - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => showIndex(currentIndex + 1));
    if (closeBtn) closeBtn.addEventListener('click', close);

    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });

    document.addEventListener('keydown', (event) => {
      if (modal.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft') {
        showIndex(currentIndex - 1);
      } else if (event.key === 'ArrowRight') {
        showIndex(currentIndex + 1);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initToc();
    initStepFocus();
    initPreviewDemos();
    initCalculator();
    initLightbox();
  });
})();
