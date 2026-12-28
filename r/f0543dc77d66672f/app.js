(() => {
  const UNPURCHASED = 286558;
  const ONE_TIME = 197805;

  const firstInput = document.getElementById('sim-first-rate');
  const repeatInput = document.getElementById('sim-repeat-rate');
  const firstVal = document.getElementById('sim-first-val');
  const repeatVal = document.getElementById('sim-repeat-val');

  const outTotalGmv = document.getElementById('sim-total-gmv');
  const outTotalOrders = document.getElementById('sim-total-orders');
  const outFirstOrders = document.getElementById('sim-first-orders');
  const outFirstGmv = document.getElementById('sim-first-gmv');
  const outRepeatOrders = document.getElementById('sim-repeat-orders');
  const outRepeatGmv = document.getElementById('sim-repeat-gmv');
  const aovButtons = Array.from(document.querySelectorAll('.aov-btn'));

  if (!firstInput || !repeatInput || !outTotalGmv) return;

  let currentAov = 150;

  function fmtInt(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  function fmtWanUsd(usd) {
    return '$' + (usd / 10000).toFixed(2) + ' 万';
  }

  function render() {
    const rFirst = parseFloat(firstInput.value) || 1;
    const rRepeat = parseFloat(repeatInput.value) || 1;

    const firstOrders = Math.round(UNPURCHASED * (rFirst / 100));
    const repeatOrders = Math.round(ONE_TIME * (rRepeat / 100));
    const totalOrders = firstOrders + repeatOrders;

    const firstGmv = firstOrders * currentAov;
    const repeatGmv = repeatOrders * currentAov;
    const totalGmv = totalOrders * currentAov;

    firstVal.textContent = '+' + rFirst.toFixed(1) + '%';
    repeatVal.textContent = '+' + rRepeat.toFixed(1) + '%';

    outFirstOrders.textContent = fmtInt(firstOrders) + ' 笔首单';
    outFirstGmv.textContent = fmtWanUsd(firstGmv);
    outRepeatOrders.textContent = fmtInt(repeatOrders) + ' 笔复购单';
    outRepeatGmv.textContent = fmtWanUsd(repeatGmv);
    outTotalOrders.textContent = '合计增量 ' + fmtInt(totalOrders) + ' 笔订单（参考单价 $' + currentAov + '）';
    outTotalGmv.textContent = fmtWanUsd(totalGmv);
  }

  firstInput.addEventListener('input', render);
  repeatInput.addEventListener('input', render);

  aovButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = parseInt(btn.dataset.aov || '150', 10);
      if (!Number.isFinite(next) || next <= 0) return;
      currentAov = next;
      aovButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      render();
    });
  });

  render();
})();
