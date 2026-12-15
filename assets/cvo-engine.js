/* LeyBatt Pulse — CV fuel-mix outlook engine.
 * Re-implements the cost and market-share chain of the Excel model (the master).
 * Judgement inputs (scores, ceilings, scenario levers, demand) come pre-evaluated from the Excel export.
 * No storage, no network: pure functions over the exported data. */
(function (root) {
  'use strict';
  var FUELS = ['Diesel', 'CNG', 'LNG', 'BEV', 'H2-ICE', 'FCEV', 'Hybrid'];
  var SEGS = ['LCV', 'MCV', 'HCV'];
  var CM_KEY = { Diesel: 'Diesel', CNG: 'CNG', LNG: 'LNG', BEV: 'BEV', 'H2-ICE': 'H2-ICE', FCEV: 'FCEV', Hybrid: 'Hybrid' };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // Battery path rule from the Excel (07_TCO_IN row 38): inputs to 2026, linear 2027-2029 to the 2030 value, flat after.
  function batteryPath(base, usd2030) {
    var p = base.slice();
    if (usd2030 == null) return p;
    var y26 = p[8]; // 2026
    for (var k = 9; k <= 11; k++) p[k] = y26 + (usd2030 - y26) * (k - 8) / 4; // 2027-2029
    p[12] = usd2030;                                                            // 2030
    for (k = 13; k < p.length; k++) p[k] = p[k - 1];                            // flat after 2030
    return p;
  }

  function run(model, scenarioName, overrides) {
    var ov = overrides || {};
    var I = clone(model.inputs), S = model.scenarios[scenarioName || 'Base'];
    if (!S) throw new Error('Unknown scenario ' + scenarioName);
    ['fx', 'discount', 'inflation', 'theta', 'subRate', 'subStart', 'subEnd', 'fadeYears', 'costSens', 'parityMargin', 'lngLoss'].forEach(function (k) {
      if (ov[k] != null) I[k] = ov[k];
    });
    if (ov.fuelEsc) for (var f in ov.fuelEsc) I.fuelPrice[f].esc = ov.fuelEsc[f];
    if (ov.fuelBase) for (f in ov.fuelBase) I.fuelPrice[f].base = ov.fuelBase[f];
    var usd = batteryPath(I.batteryUSD, ov.battery2030);
    var Y = model.years, n = Y.length, by = I.baseYear, by_i = Y.indexOf(by);
    var r = I.discount;

    var batINR = usd.map(function (u, k) { return u * I.fx * S.batteryCostMult[k]; });
    var price = {};
    FUELS.forEach(function (f) {
      var fp = I.fuelPrice[f];
      price[f] = Y.map(function (y, k) {
        return fp.base * Math.pow(1 + fp.esc, y - by) / Math.pow(1 + I.inflation, y - by) * S.priceMult[f][k];
      });
    });

    var out = { tco: {}, score: {}, A: {}, share: {}, parity: {}, vol: {}, natShare: {}, gwh: [], netPrice: {}, parts: {}, inputs: I, batteryUSD: usd };
    SEGS.forEach(function (s) {
      var life = I.life[s], crf = r / (1 - Math.pow(1 + r, -life));
      var vd = I.veh[s].Diesel;
      out.tco[s] = {}; out.netPrice[s] = {}; out.parts[s] = {};
      FUELS.forEach(function (f) {
        var v = I.veh[s][f];
        var E = v.E;
        if (f === 'BEV') E = Math.min(v.L * I.subRate, 0.1 * v.D, v.P);   // PM E-DRIVE rule
        var tco = [], net = [], parts = [];
        for (var k = 0; k < n; k++) {
          var y = Y[k];
          var sub = E * S.subsidyMult[k] * (y >= I.subStart ? 1 : 0) * (y <= I.subEnd ? 1 : 0);
          var base;
          if (f === 'BEV') base = v.D - v.L * usd[by_i] * I.fx / 1e5 + v.L * batINR[k] / 1e5;
          else if (f === 'FCEV') base = vd.D + (v.D - vd.D) * S.costMult.FCEV[k];
          else base = v.D * S.costMult[CM_KEY[f]][k];
          var np = Math.max(0.1, base - sub);
          var fuel = v.H * price[f][k] / v.F / (f === 'LNG' ? 1 - (I.lngLoss || 0) : 1), rm = v.H * v.I, ins = np * 1e5 * v.J; // LNG: fuel bought, net of boil-off, venting and refuelling losses
          var resid = np * 1e5 * v.K / Math.pow(1 + r, life);
          var repl = 0;
          if (f === 'BEV' && v.M < life) repl = v.L * batINR[Math.min(k + v.M, n - 1)] / Math.pow(1 + r, v.M);
          tco.push((crf * (np * 1e5 - resid + repl) + fuel + rm + ins) / v.H / v.Q);
          // breakdown per km (display only; does not feed the model): vehicle before subsidy, subsidy saving, battery replacement, energy, maintenance, insurance
          var npG = Math.max(0.1, base), dq = v.H * v.Q, tot = tco[tco.length - 1];
          var pv = { vehicle: crf * (npG * 1e5 - npG * 1e5 * v.K / Math.pow(1 + r, life)) / dq, battery: crf * repl / dq, energy: fuel / dq, maintenance: rm / dq, insurance: npG * 1e5 * v.J / dq };
          pv.subsidy = tot - (pv.vehicle + pv.battery + pv.energy + pv.maintenance + pv.insurance);
          parts.push(pv);
          net.push(np);
        }
        out.tco[s][f] = tco; out.netPrice[s][f] = net; out.parts[s][f] = parts;
      });

      // attractiveness
      out.score[s] = {}; out.A[s] = {};
      FUELS.forEach(function (f) {
        out.score[s][f] = out.tco[s][f].map(function (t, k) { return 1 / (1 + Math.pow(t / out.tco[s].Diesel[k], I.costSens)); });
        out.A[s][f] = out.score[s][f].map(function (sc, k) { return Math.max(0.01, I.w.TCO * sc + S.attractRest[s][f][k]); });
      });
      var bp = {};
      FUELS.forEach(function (f) {
        bp[f] = out.A[s][f].map(function (a, k) { return Math.pow(a, I.theta) * S.avail[f][k] * S.grid[f][k]; });
      });
      // calibration to 2024 history
      var tot24 = FUELS.reduce(function (a, f) { return a + bp[f][by_i]; }, 0), kf = {};
      FUELS.forEach(function (f) {
        var c = tot24 > 0 ? bp[f][by_i] / tot24 : 0;
        kf[f] = c > 0 ? Math.max(I.hist2024[s][f], 0.001) / c : 1;
      });
      kf['H2-ICE'] = kf.BEV; kf.FCEV = kf.BEV;
      // parity year and barrier fade
      out.parity[s] = {};
      FUELS.forEach(function (f) {
        var P = 9999;
        if (I.eligible[s][f] === 1) for (var k = 0; k < n; k++) {
          if (Y[k] >= by && S.avail[f][k] > 0 && out.tco[s][f][k] <= out.tco[s].Diesel[k] * (1 - I.parityMargin)) { P = Y[k]; break; }
        }
        out.parity[s][f] = P;
      });
      var U = {};
      for (var k = 0; k < n; k++) {
        var props = FUELS.map(function (f) {
          var phi = I.fadeYears > 0 ? Math.min(1, Math.max(0, (Y[k] - out.parity[s][f]) / I.fadeYears)) : 0;
          return bp[f][k] * kf[f] * Math.pow(kf.Diesel / kf[f], phi);
        });
        var sum = props.reduce(function (a, b) { return a + b; }, 0);
        var u = props.map(function (p) { return sum > 0 ? p / sum : 0; });
        var m = FUELS.map(function (f) { return I.ceiling[s][f]; });
        for (var pass = 0; pass < 3; pass++) {
          var capped = 0, free = 0;
          for (var i = 0; i < 7; i++) { if (u[i] < m[i]) { capped += u[i]; free += u[i]; } else capped += m[i]; }
          u = u.map(function (x, i) { return x >= m[i] ? m[i] : x + (1 - capped) * x / Math.max(1e-9, free); });
        }
        FUELS.forEach(function (f, i) { (U[f] = U[f] || []).push(u[i]); });
      }
      out.share[s] = U;
      out.vol[s] = {};
      FUELS.forEach(function (f) {
        out.vol[s][f] = U[f].map(function (x, k) { return S.totalCV[k] * S.split[s][k] * x; });
      });
    });
    FUELS.forEach(function (f) {
      out.natShare[f] = Y.map(function (y, k) {
        return SEGS.reduce(function (a, s) { return a + out.vol[s][f][k]; }, 0) / S.totalCV[k];
      });
    });
    out.gwh = Y.map(function (y, k) {
      return SEGS.reduce(function (a, s) { return a + out.vol[s].BEV[k] * I.packKWh[s]; }, 0) / 1e6;
    });
    out.gwhBySeg = {};
    SEGS.forEach(function (s) { out.gwhBySeg[s] = out.vol[s].BEV.map(function (v) { return v * I.packKWh[s] / 1e6; }); });
    return out;
  }

  var api = { run: run, batteryPath: batteryPath, FUELS: FUELS, SEGS: SEGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LBPOutlook = api;
})(this);
