(function () {
  var end = new Date('2026-12-31T00:00:00+08:00');
  var left = Math.max(0, Math.ceil((end - new Date()) / 86400000));
  var d = document.getElementById('kp-days'); if (d) d.textContent = left;
  fetch('data/q4-kpi.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) {
    var f = function (n) { return (n == null) ? '未核' : Number(n).toLocaleString('en-US'); };
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k'), v = j.values && j.values[k];
      if (v == null) return;
      el.textContent = (k === 'dc_oedro') ? 'OEDRO 服务器现 ' + f(v) + ' 个账号' : f(v);
    });
    var a = document.getElementById('kp-asof'); if (a && j.asof) a.textContent = '更新于 ' + j.asof;
  }).catch(function () {});
})();
