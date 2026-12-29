(() => {
  'use strict';

  function formatUsd(amount) {
    return '$' + Math.round(amount).toLocaleString('en-US');
  }

  function initStepFocus() {
    const buttons = Array.from(document.querySelectorAll('[data-lch-step]'));
    const frame = document.getElementById('lch-flow-frame');
    const cards = Array.from(document.querySelectorAll('[data-lch-step-card]'));
    if (!buttons.length || !frame) return;

    const selectStep = (step) => {
      frame.setAttribute('data-focus', step);
      buttons.forEach((btn) => {
        const active = btn.getAttribute('data-lch-step') === step;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      cards.forEach((card) => {
        const match = step !== 'all' && card.getAttribute('data-lch-step-card') === step;
        card.classList.toggle('is-focused', match);
      });
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        selectStep(btn.getAttribute('data-lch-step') || 'all');
      });
    });
  }

  function initCheckoutAndAdmin() {
    const creditBtns = Array.from(document.querySelectorAll('[data-credit-use]'));
    const promoCheck = document.getElementById('lch-promo-stack');
    const creditValEl = document.getElementById('lch-checkout-credit-val');
    const promoRowEl = document.getElementById('lch-checkout-promo-row');
    const remainEl = document.getElementById('lch-checkout-remain-val');
    const totalEl = document.getElementById('lch-checkout-total-val');

    let selectedCredits = 100;
    const ITEM_PRICE = 260;
    const WALLET_TOTAL = 340;
    const PROMO_OFF = 15;

    const renderCheckout = () => {
      const creditDollars = selectedCredits / 10;
      const promoApplied = promoCheck ? promoCheck.checked : false;
      const promoDollars = promoApplied ? PROMO_OFF : 0;
      const finalTotal = ITEM_PRICE - creditDollars - promoDollars;

      if (creditValEl) {
        creditValEl.textContent = creditDollars > 0 ? '-$' + creditDollars.toFixed(2) : '$0.00';
      }
      if (promoRowEl) {
        promoRowEl.hidden = !promoApplied;
      }
      if (remainEl) {
        remainEl.textContent = (WALLET_TOTAL - selectedCredits) + ' Credits';
      }
      if (totalEl) {
        totalEl.textContent = '$' + finalTotal.toFixed(2);
      }
    };

    if (creditBtns.length) {
      creditBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedCredits = Number(btn.getAttribute('data-credit-use') || '0');
          creditBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          renderCheckout();
        });
      });
    }
    if (promoCheck) {
      promoCheck.addEventListener('change', renderCheckout);
    }
    renderCheckout();

    const gearBtns = Array.from(document.querySelectorAll('[data-lch-gear]'));
    const weeklyEl = document.getElementById('lch-admin-weekly');
    const featuredEl = document.getElementById('lch-admin-featured');
    const capEl = document.getElementById('lch-admin-cap');
    const stackEl = document.getElementById('lch-admin-stack');
    const orderCapEl = document.getElementById('lch-admin-ordercap');
    const modeStatusEl = document.getElementById('lch-admin-mode-status');

    const presets = {
      standard: {
        weekly: '20–30 Credits / 次',
        featured: '50 Credits / 次',
        cap: '100 Credits（$10）',
        stack: '允许叠加单张折扣码',
        orderCap: '单笔最高 300 Credits（$30）',
        statusText: '日常标准档运行中',
        strict: false
      },
      peak: {
        weekly: '20 Credits / 次',
        featured: '50 Credits / 次',
        cap: '100 Credits（$10）',
        stack: '大促期暂停与折扣码叠加',
        orderCap: '单笔限 100 Credits（$10）',
        statusText: '大促管控档生效中',
        strict: true
      }
    };

    if (gearBtns.length) {
      gearBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const cfg = presets[btn.getAttribute('data-lch-gear')];
          if (!cfg) return;
          gearBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle('is-active', active);
            b.setAttribute('aria-pressed', String(active));
          });
          if (weeklyEl) weeklyEl.textContent = cfg.weekly;
          if (featuredEl) featuredEl.textContent = cfg.featured;
          if (capEl) capEl.textContent = cfg.cap;
          if (stackEl) stackEl.textContent = cfg.stack;
          if (orderCapEl) orderCapEl.textContent = cfg.orderCap;
          if (modeStatusEl) {
            modeStatusEl.textContent = cfg.statusText;
            modeStatusEl.classList.toggle('is-strict', cfg.strict);
          }
        });
      });
    }
  }

  function initCalculator() {
    const ownersInput = document.getElementById('lch-calc-owners');
    const rateInput = document.getElementById('lch-calc-rate');
    const ownersVal = document.getElementById('lch-calc-owners-val');
    const rateVal = document.getElementById('lch-calc-rate-val');
    const costRangeEl = document.getElementById('lch-kpi-cost-range');
    const costMidEl = document.getElementById('lch-kpi-cost-mid');
    const ordersEl = document.getElementById('lch-kpi-orders');
    const revenueEl = document.getElementById('lch-kpi-revenue');
    const ratioPctEl = document.getElementById('lch-ratio-pct');
    const revBarVal = document.getElementById('lch-ratio-rev-val');
    const costBarVal = document.getElementById('lch-ratio-cost-val');
    const costBarFill = document.getElementById('lch-ratio-cost-fill');
    const leverageEl = document.getElementById('lch-ratio-summary');
    const presetBtns = Array.from(document.querySelectorAll('[data-lch-preset]'));

    if (!ownersInput || !rateInput) return;

    const AOV = 260;
    const LOW_PER_OWNER = 7.5;
    const HIGH_PER_OWNER = 10.0;

    const update = () => {
      const owners = Number(ownersInput.value);
      const ratePct = Number(rateInput.value);
      const rate = ratePct / 100;

      const orders = Math.round(owners * rate);
      const revenue = orders * AOV;
      const costLow = Math.round(owners * LOW_PER_OWNER * rate);
      const costHigh = Math.round(owners * HIGH_PER_OWNER * rate);
      const costMid = Math.round((costLow + costHigh) / 2);

      const lowPct = revenue > 0 ? ((costLow / revenue) * 100).toFixed(1) : '0.0';
      const highPct = revenue > 0 ? ((costHigh / revenue) * 100).toFixed(1) : '0.0';
      const highPctNum = revenue > 0 ? (costHigh / revenue) * 100 : 0;
      const multLow = costHigh > 0 ? Math.round(revenue / costHigh) : 0;
      const multHigh = costLow > 0 ? Math.round(revenue / costLow) : 0;

      ownersVal.textContent = owners + ' 人';
      rateVal.textContent = ratePct + '%';
      costRangeEl.textContent = formatUsd(costLow) + ' – ' + formatUsd(costHigh);
      costMidEl.textContent = '中位估算 ' + formatUsd(costMid) + ' / 月，未下单积分零现金支出';
      ordersEl.textContent = orders + ' 笔 / 月';
      revenueEl.textContent = formatUsd(revenue);
      ratioPctEl.textContent = '让利占销售额 ' + lowPct + '% – ' + highPct + '%';
      revBarVal.textContent = formatUsd(revenue);
      costBarVal.textContent = formatUsd(costLow) + ' – ' + formatUsd(costHigh);
      costBarFill.style.width = Math.max(3, Math.min(100, highPctNum)).toFixed(1) + '%';
      leverageEl.textContent = '每支出 $1 实际折扣，对应约 $' + multLow + ' – $' + multHigh + ' 官网复购成交额。';

      presetBtns.forEach((btn) => {
        const pOwners = Number(btn.getAttribute('data-owners'));
        const pRate = Number(btn.getAttribute('data-rate'));
        const active = pOwners === owners && pRate === ratePct;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    };

    ownersInput.addEventListener('input', update);
    rateInput.addEventListener('input', update);

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ownersInput.value = btn.getAttribute('data-owners') || '100';
        rateInput.value = btn.getAttribute('data-rate') || '40';
        update();
      });
    });

    update();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initStepFocus();
    initCheckoutAndAdmin();
    initCalculator();
  });
})();
