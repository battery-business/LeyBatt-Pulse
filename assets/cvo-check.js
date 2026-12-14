/* LeyBatt Pulse: CV outlook check — the model's base case against the latest published figures.
   Display only: nothing here changes the model. Used by the page and by scripts/cvo_check.js. */
(function (root) {
  'use strict';
  var BAND = { ok: 0.10, watch: 0.20 }; // within 10%: in line; 10-20%: watch; over 20%: review
  var DRIFT_MONTHS = 3;                 // a gap over 20% in this many consecutive monthly readings is passed to the model owners

  function modelValue(M, B, m, year) {
    var I = M.inputs, k = M.years.indexOf(year != null ? year : m.year);
    if (k < 0) return null;
    switch (m.kind) {
      case 'battery': return I.batteryUSD[k];
      case 'fuelNominal': return I.fuelPrice[m.fuel].base * Math.pow(1 + I.fuelPrice[m.fuel].esc, (year != null ? year : m.year) - I.baseYear);
      case 'totalCV': return M.scenarios.Base.totalCV[k];
      case 'natShare': return B.natShare[m.fuel][k];
      case 'tcoRatio': return B.tco[m.seg][m.fuel][k] / B.tco[m.seg].Diesel[k];
      default: return null;
    }
  }
  function level(gap) { var a = Math.abs(gap); return a <= BAND.ok ? 'ok' : a <= BAND.watch ? 'watch' : 'review'; }
  function monthIndex(s) { var p = String(s).split('-'); return (+p[0]) * 12 + (+p[1]) - 1; }

  // rows: [{id, label, when, url, fmt, mv, ov, obsLabel, gap, level, drift, hist:[{m, v, mv, gap}]}]
  function evaluate(M, O, B) {
    var out = [];
    (O && O.rows || []).forEach(function (r) {
      var hist = null, ov, mv, when = r.when, url = r.url;
      if (r.history && r.history.length) {
        hist = r.history.slice().sort(function (a, b) { return monthIndex(a.m) - monthIndex(b.m); }).map(function (h) {
          var y = +String(h.m).slice(0, 4), m = modelValue(M, B, r.model, y);
          return { m: h.m, v: h.v, url: h.url, mv: m, gap: m == null ? null : m / h.v - 1 };
        });
        var last = hist[hist.length - 1];
        ov = last.v; mv = last.mv; url = last.url || url;
        when = (r.when ? r.when + ', ' : '') + monthName(last.m);
      } else { ov = r.obs; mv = modelValue(M, B, r.model); }
      if (mv == null || ov == null) return;
      var gap = mv / ov - 1, drift = false;
      if (hist && hist.length >= DRIFT_MONTHS) {
        var t = hist.slice(-DRIFT_MONTHS);
        drift = t.every(function (h, i) { return h.gap != null && Math.abs(h.gap) > BAND.watch && (i === 0 || monthIndex(h.m) - monthIndex(t[i - 1].m) === 1); });
      }
      out.push({ id: r.id, label: r.label, when: when, url: url, fmt: r.fmt, mv: mv, ov: ov, obsLabel: r.obsLabel || null, also: r.also || null,
        gap: gap, level: level(gap), drift: drift, hist: hist });
    });
    return out;
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthName(s) { var p = String(s).split('-'); return MON[(+p[1]) - 1] + ' ' + p[0]; }
  function status(row) { return row.drift ? 'review-drift' : row.level; }
  function statusText(row) { return row.drift ? 'Review: ' + DRIFT_MONTHS + ' months running' : row.level === 'ok' ? 'In line' : row.level === 'watch' ? 'Watch' : 'Review'; }

  var api = { evaluate: evaluate, modelValue: modelValue, status: status, statusText: statusText, monthName: monthName, BAND: BAND, DRIFT_MONTHS: DRIFT_MONTHS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LBPCheck = api;
})(typeof self !== 'undefined' ? self : this);
