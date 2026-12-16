(() => {
  'use strict';
  const FILES = ['cellmakers', 'cellmodels', 'plants', 'vehicles', 'standards', 'safety', 'live', 'markets', 'profile', 'meta', 'latest', 'lithium', 'cell314', 'systems', 'rawmats', 'news', 'weekly', 'forecasts', 'costmodel', 'evcells', 'events', 'risk', 'regulations', 'tenders', 'landed', 'indiastorage', 'packmodel', 'stocks', 'stocknotes'];
  const VAT = 1.13;
  const RANGES = [['1M', 31], ['3M', 92], ['6M', 183], ['1Y', 366], ['3Y', 1096], ['5Y', 1827], ['All', 0]];
  const TABS = ['overview', 'materials', 'news', 'rules', 'bid', 'calculator', 'storage', 'stocks', 'risk', 'cvo', 'chain'];
  const SUBS = ['all', 'lithium', 'cells', 'systems'];
  const LEGACY = { power: 'overview', brief: 'overview', lithium: 'chain/mining', cells: 'chain/cells', systems: 'chain/systems', 'materials/lithium': 'chain/mining', 'materials/cells': 'chain/cells', 'materials/systems': 'chain/systems', calculator: 'calculator', storage: 'storage' };
  const LAYER_COLOR = { lithium: '--amber', cathode: '--plum', cell314: '--blue', cell587: '--teal', evcell: '--magenta', pack: '--green', system: '--indigo', system_award: '--indigo' };
  const CAT_COLOR = { 'E-buses & e-trucks': '--teal', 'Indian cell & pack makers': '--magenta', 'Lithium & materials': '--amber', 'Cell makers & competitors': '--blue', 'Packs & BMS': '--orange', 'R&D & new products': '--teal', 'Energy storage': '--indigo', 'EV market': '--green', 'India BESS': '--rose', 'India EV & battery makers': '--magenta', 'Regulation & trade': '--plum' };
  const catColor = (c) => css(CAT_COLOR[c] || '--slate');
  const CARD_TAB = { lithium: 'chain/mining', cathode: 'chain/materials', cell314: 'chain/cells', cell587: 'chain/cells', evcell: 'chain/cells', pack: 'chain/systems', system: 'chain/systems', system_award: 'chain/systems' };

  const D = {};
  const S = {
    tab: 'overview',
    range: { lithium: 1827, cell: 0, sysweekly: 0, chain: 1827, metals: 1827, outlook: 0 },
    hidden: { lithium: new Set(), sys: new Set() },
    news: { q: '', cat: '', seg: '', high: false, today: false, old: false },
    sub: 'all',
    raw: { q: '', key: null, dir: 1, stage: '' },
    gapFrom: '2026-04-20',
    calc: null, calcBase: null, scen: 'latest',
  };

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const link = (name, url) => { const a = el('a', null, name); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const parse = (s) => new Date(s + 'T00:00:00Z');
  const fmtUsd0 = d3.format('$,.0f');
  const fmtUsd1 = d3.format('$,.1f');
  const pctS = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%';
  const dayFmt = d3.utcFormat('%-d %b %Y');
  const shortDay = d3.utcFormat('%-d %b');
  const dirClass = (d) => (d === 'down' ? ' is-down' : d === 'up' ? ' is-up' : '');
  // Nothing is stored in the reader's browser (IT security review, 8 Dec 2026): settings last for the visit only.
  // Clear what earlier versions saved (theme and the 'new since your last visit' snapshot).
  try { ['bmi-theme', 'lbp-visit', 'lbp-prev'].forEach((k) => window.localStorage.removeItem(k)); } catch (e) { /* ignore */ }
  const MEM = new Map();
  const store = { get: (k) => (MEM.has(k) ? MEM.get(k) : null), set: (k, v) => { MEM.set(k, v); } };

  // ---------- tooltip ----------
  const tipEl = $('#tip');
  function showTip(ev, build) {
    tipEl.replaceChildren(); build(tipEl); tipEl.hidden = false;
    const pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = ev.clientX + pad, y = ev.clientY - h - pad;
    if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
    if (y < 8) y = ev.clientY + pad;
    tipEl.style.left = Math.max(8, x) + 'px'; tipEl.style.top = y + 'px';
  }
  const hideTip = () => { tipEl.hidden = true; };
  const tipRow = (t, color, label, value) => { const r = el('div', 'row'); if (color) { const s = el('span', 'sw'); s.style.background = color; r.appendChild(s); } if (label) r.appendChild(el('span', 'k', label)); if (value) r.appendChild(el('b', null, value)); t.appendChild(r); };
  const tipNote = (t, text) => t.appendChild(el('div', 'note', text));
  // On a phone a tap or drag shows the reading; it stays until the next tap or a scroll (a finger "leaves" as soon as it lifts)
  let heldLeave = null;
  const onLeave = (fn) => (ev) => { if (ev && ev.pointerType === 'touch') { heldLeave = fn; return; } fn(ev); };
  const flushLeave = () => { if (heldLeave) { const f = heldLeave; heldLeave = null; f(); } };
  document.addEventListener('pointerdown', flushLeave, true);
  window.addEventListener('scroll', () => { flushLeave(); hideTip(); }, { passive: true });

  const fail = (box, msg = 'Failed to load') => box.replaceChildren(el('div', 'fail', msg));
  const measure = (svg, texts, size = 12) => { const g = svg.append('g').attr('font-size', size); const w = d3.max(texts, (s) => g.append('text').text(s).node().getComputedTextLength()) || 0; g.remove(); return w; };
  const axisStyle = (g) => { g.attr('font-size', null).attr('font-family', null); g.selectAll('text').attr('fill', css('--muted')).attr('font-size', 12); g.selectAll('line').attr('stroke', css('--grid')); g.select('.domain').remove();
    // a date label at either edge of the chart is drawn inward, so it is not cut off
    const sv = g.node() && g.node().ownerSVGElement; const vw = sv && sv.viewBox && sv.viewBox.baseVal ? sv.viewBox.baseVal.width : 0;
    if (vw) g.selectAll('.tick').each(function () { const m = /translate\(([\d.-]+),\s*0\)/.exec(this.getAttribute('transform') || ''); if (!m) return; const t = d3.select(this).select('text'); const w = t.node() ? t.node().getComputedTextLength() : 0;
      const x = +m[1]; if (x + w / 2 > vw - 2) t.attr('text-anchor', 'end').attr('dx', '0.4em'); else if (x - w / 2 < 2) t.attr('text-anchor', 'start').attr('dx', '-0.4em'); }); };
  const srcLinks = (p, rows) => {
    if (!p) return;
    p.replaceChildren(document.createTextNode('Sources: '));
    const byName = new Map();
    [...rows].sort((x, y) => d3.ascending(x.date || '', y.date || '')).forEach((r) => { if (!r.url) return; const e = byName.get(r.source) || { urls: new Set(), last: r.url }; e.urls.add(r.url); e.last = r.url; byName.set(r.source, e); });
    [...byName].forEach(([name, e], i) => { if (i) p.appendChild(document.createTextNode(' · ')); p.appendChild(link(e.urls.size > 1 ? `${name} (${e.urls.size} reports, latest)` : name, e.last)); });
  };

  // ---------- charts ----------
  // series: [{name, color, points:[{d, v, lo?, hi?, source, note?}]}]
  const thin = (pts, max = 400) => { if (pts.length <= max) return pts; const k = Math.ceil(pts.length / max); return pts.filter((p, i) => i % k === 0 || i === pts.length - 1); };
  function timeChart(box, series, { fmt, rangeDays = 0, height = 300, band = false }) {
    box.replaceChildren();
    const all = series.flatMap((s) => s.points);
    if (!all.length) { box.appendChild(el('div', 'empty', 'Nothing to show. Turn a series back on.')); return; }
    const maxD = d3.max(all, (p) => p.d);
    const cutoff = rangeDays ? new Date(+maxD - rangeDays * 864e5) : new Date(-8.64e15);
    const vis = series.map((s) => ({ ...s, points: thin(s.points.filter((p) => p.d >= cutoff).sort((a, b) => a.d - b.d)) })).filter((s) => s.points.length);
    const pts = vis.flatMap((s) => s.points.map((p) => ({ ...p, s })));
    if (!pts.length) { box.appendChild(el('div', 'empty', 'No readings in this period. Choose a longer range.')); return; }
    const W = box.clientWidth || 640, H = height;
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const lo = d3.min(pts, (p) => (band && p.lo != null ? p.lo : p.v)), hi = d3.max(pts, (p) => (band && p.hi != null ? p.hi : p.v));
    const padY = (hi - lo) * 0.12 || hi * 0.05;
    const yS = d3.scaleLinear([Math.max(0, lo - padY), hi + padY], [H - 30, 14]).nice();
    const ticks = yS.ticks(5);
    const tfmt = ticks.every(Number.isInteger) ? (v) => fmt(v).replace(/\.0+(?!\d)/, '') : fmt;
    const left = measure(svg, ticks.map(tfmt)) + 12;
    const labW = measure(svg, vis.map((s) => s.name + ' ' + fmt(s.points[s.points.length - 1].v))) + 16;
    const inside = labW > (W - left) * 0.3; // narrow screens: the line names and latest values go in a legend under the chart
    const right = inside ? 10 : labW;
    let [x0, x1] = d3.extent(pts, (p) => p.d);
    if (+x0 === +x1) { x0 = new Date(+x0 - 3 * 864e5); x1 = new Date(+x1 + 3 * 864e5); }
    const xS = d3.scaleUtc([x0, x1], [left, W - right]);
    const span = (x1 - x0) / 864e5;
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(yS).tickValues(ticks).tickFormat(tfmt).tickSize(-(W - left - right))).call(axisStyle);
    svg.append('g').attr('transform', `translate(0,${H - 30})`).call(d3.axisBottom(xS).ticks(timeTicks(xS, 80).t).tickFormat(timeTicks(xS, 80).f).tickSize(0).tickPadding(10)).call(axisStyle);
    svg.append('line').attr('x1', left).attr('x2', W - right).attr('y1', H - 30).attr('y2', H - 30).attr('stroke', css('--axis'));
    const r = pts.length > 60 ? 2.5 : 3.5;
    const dense = (s) => s.points.length > 150; // long daily histories: a clean line, no dots
    const labels = []; let gaps = false;
    vis.forEach((s) => {
      if (band) {
        const bp = s.points.filter((p) => p.lo != null && p.hi != null);
        if (bp.length > 1) svg.append('path').datum(bp).attr('fill', s.color).attr('fill-opacity', 0.12).attr('d', d3.area().x((p) => xS(p.d)).y0((p) => yS(p.lo)).y1((p) => yS(p.hi)));
      }
      const withGaps = s.points.flatMap((p, i) => (i && (p.d - s.points[i - 1].d) / 864e5 > 75 ? [null, p] : [p])); // no line across months with no readings
      s.points.forEach((p, i) => { if (i && (p.d - s.points[i - 1].d) / 864e5 > 75) { gaps = true; svg.append('line').attr('x1', xS(s.points[i - 1].d)).attr('y1', yS(s.points[i - 1].v)).attr('x2', xS(p.d)).attr('y2', yS(p.v)).attr('stroke', s.color).attr('stroke-width', 1.5).attr('stroke-dasharray', '2 5').attr('stroke-linecap', 'round').attr('opacity', 0.7); } }); // dashed: no readings in between
      svg.append('path').datum(withGaps).attr('class', 'drawline').attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round').attr('d', d3.line().defined((p) => p != null).x((p) => xS(p.d)).y((p) => yS(p.v)));
      if (!dense(s)) svg.append('g').selectAll('circle').data(s.points.length <= 12 ? s.points : s.points.filter((p, i, a) => i === a.length - 1 || (i > 0 ? (p.d - a[i - 1].d) / 864e5 : 99) > 14 || (i < a.length - 1 ? (a[i + 1].d - p.d) / 864e5 : 99) > 14)).join('circle').attr('class', 'dot').attr('cx', (p) => xS(p.d)).attr('cy', (p) => yS(p.v)).attr('r', r).attr('fill', s.color).attr('stroke', css('--panel')).attr('stroke-width', 1.2);
      const last = s.points[s.points.length - 1];
      labels.push(inside ? { x: xS(last.d), y: yS(last.v) - 7, text: s.name + ' ' + fmt(last.v), color: s.color } : { x: xS(last.d) + 8, y: yS(last.v) + 4, text: s.name + ' ' + fmt(last.v), color: s.color });
    });
    labels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 15) labels[i].y = labels[i - 1].y + 15;
    if (inside) { const lg = el('div', 'tlegend chart-key'); [...labels].sort((a, b) => a.y - b.y).forEach((l) => { const x = el('span'); const i = el('i', 'dt'); i.style.background = l.color; x.append(i, document.createTextNode(l.text)); lg.appendChild(x); }); box.appendChild(lg); }
    else labels.forEach((l) => svg.append('text').attr('x', l.x).attr('y', l.y).attr('font-size', 12).attr('font-weight', 600).attr('fill', l.color).text(l.text));
    // crosshair
    const rule = svg.append('line').attr('y1', 14).attr('y2', H - 30).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3').attr('opacity', 0);
    const hl = svg.append('g');
    const sorted = [...pts].sort((a, b) => a.d - b.d);
    const bis = d3.bisector((p) => p.d).center;
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', Math.max(0, W - left - right)).attr('height', H - 30).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => {
        const [mx] = d3.pointer(ev);
        const near = sorted[bis(sorted, xS.invert(mx))];
        const same = sorted.filter((p) => +p.d === +near.d);
        rule.attr('x1', xS(near.d)).attr('x2', xS(near.d)).attr('opacity', 1);
        hl.selectAll('circle').data(same).join('circle').attr('cx', (p) => xS(p.d)).attr('cy', (p) => yS(p.v)).attr('r', r + 2.5).attr('fill', (p) => p.s.color).attr('stroke', css('--panel')).attr('stroke-width', 2);
        showTip(ev, (t) => {
          t.appendChild(el('div', 'k', dayFmt(near.d)));
          same.forEach((p) => tipRow(t, p.s.color, p.s.name, fmt(p.v) + (p.lo != null && band ? `  (${fmt(p.lo)}–${fmt(p.hi)})` : '')));
          const srcs = [...new Set(same.map((p) => p.source))].join(' · ');
          if (srcs) tipNote(t, 'Source: ' + srcs);
          same.filter((p) => p.note).forEach((p) => tipNote(t, p.note));
        });
      })
      .on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hl.selectAll('circle').remove(); hideTip(); }));
    if (gaps) box.appendChild(el('p', 'chart-note', 'Dotted line: no published readings between those dates.'));
    if (rangeDays) { // say so when a line has less history than the period chosen
      const late = vis.filter((s) => +s.points[0].d > +cutoff + 45 * 864e5);
      const mon = (s) => d3.utcFormat('%b %Y')(s.points[0].d);
      if (late.length && late.length === vis.length && new Set(late.map(mon)).size === 1 && !late.some((s) => s.since)) box.appendChild(el('p', 'chart-note', `Readings start ${mon(late[0])}.`));
      else if (late.length) box.appendChild(el('p', 'chart-note', late.map((s) => `${s.name}: readings start ${mon(s)}${s.since ? ` (${s.since})` : ''}`).join(' · ') + '.'));
    }
    drawIn(box);
  }

  function hBars(box, rows, { label, value, fmt, color, tip }) {
    box.replaceChildren();
    const W = box.clientWidth || 600, bh = 22, gap = 12;
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} 10`);
    const need = measure(svg, rows.map((r) => r[label])) + 12, stack = need > W * 0.5; // narrow screens: label above its bar
    const lh = stack ? 17 : 0, H = rows.length * (bh + gap + lh) + 6;
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const left = stack ? 0 : need;
    const right = measure(svg, rows.map((r) => fmt(r[value]))) + 12;
    const xS = d3.scaleLinear([0, d3.max(rows, (r) => Math.abs(r[value])) || 1], [left, W - right]);
    rows.forEach((r, i) => {
      const y = 3 + i * (bh + gap + lh) + lh;
      svg.append('text').attr('x', stack ? 0 : left - 8).attr('y', stack ? y - 5 : y + bh / 2 + 4).attr('text-anchor', stack ? 'start' : 'end').attr('font-size', 12).attr('fill', css('--fg')).text(r[label]);
      svg.append('rect').attr('x', left).attr('y', y).attr('height', bh).attr('width', Math.max(2, xS(Math.abs(r[value])) - left)).attr('rx', 4).attr('fill', color(r, i))
        .on('pointermove pointerdown', (ev) => showTip(ev, (t) => { tipRow(t, color(r, i), r[label], fmt(r[value])); if (tip) tip(t, r); }))
        .on('pointerleave', onLeave(hideTip));
      svg.append('text').attr('x', xS(Math.abs(r[value])) + 6).attr('y', y + bh / 2 + 4).attr('font-size', 12).attr('font-weight', 600).attr('fill', css('--fg')).text(fmt(r[value]));
    });
  }

  function vBars(box, rows, { label, value, fmt, color, tip, height = 260 }) {
    box.replaceChildren();
    const W = box.clientWidth || 600, H = height;
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const vals = rows.map((r) => r[value]);
    const yS = d3.scaleLinear([Math.min(0, d3.min(vals)) * 1.2, Math.max(0, d3.max(vals)) * 1.2], [H - 30, 14]).nice();
    const ticks = yS.ticks(4);
    const left = measure(svg, ticks.map(fmt)) + 12;
    const xS = d3.scaleBand(rows.map((r) => r[label]), [left, W - 8]).padding(0.3);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(yS).tickValues(ticks).tickFormat(fmt).tickSize(-(W - left - 8))).call(axisStyle);
    const every = Math.ceil(rows.length / Math.max(1, Math.floor((W - left) / 64)));
    svg.append('g').attr('transform', `translate(0,${H - 30})`).call(d3.axisBottom(xS).tickValues(rows.map((r) => r[label]).filter((_, i) => i % every === 0)).tickSize(0).tickPadding(10)).call(axisStyle);
    svg.append('line').attr('x1', left).attr('x2', W - 8).attr('y1', yS(0)).attr('y2', yS(0)).attr('stroke', css('--axis'));
    const bw = Math.min(48, xS.bandwidth()), off = (xS.bandwidth() - bw) / 2;
    rows.forEach((r, i) => {
      const v = r[value];
      svg.append('rect').attr('x', xS(r[label]) + off).attr('width', bw).attr('y', yS(Math.max(0, v))).attr('height', Math.max(1, Math.abs(yS(v) - yS(0)))).attr('rx', 3).attr('fill', color(r, i))
        .on('pointermove pointerdown', (ev) => showTip(ev, (t) => { tipRow(t, color(r, i), r[label], fmt(v)); if (tip) tip(t, r); }))
        .on('pointerleave', onLeave(hideTip));
      if (rows.length <= 8) svg.append('text').attr('x', xS(r[label]) + xS.bandwidth() / 2).attr('y', v >= 0 ? yS(v) - 6 : yS(v) + 14).attr('text-anchor', 'middle').attr('font-size', 12).attr('font-weight', 600).attr('fill', css('--fg')).text(fmt(v));
    });
  }

  function spark(container, values, color, H = 30) {
    if (!values || values.length < 2) return;
    const W = 160;
    const x = d3.scaleLinear([0, values.length - 1], [2, W - 4]);
    const y = d3.scaleLinear(d3.extent(values), [H - 4, 4]);
    const svg = d3.select(container).append('svg').attr('class', 'spark').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').attr('width', '100%').attr('height', H).attr('aria-hidden', 'true');
    svg.append('path').attr('d', d3.line().x((_, i) => x(i)).y((v) => y(v))(values)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2).attr('vector-effect', 'non-scaling-stroke');
    svg.append('circle').attr('cx', x(values.length - 1)).attr('cy', y(values[values.length - 1])).attr('r', 3).attr('fill', color);
  }

  // ---------- derived data ----------
  const futPts = () => (D.lithium || []).filter((r) => r.series === 'Futures').map((r) => ({ d: parse(r.date), v: +r.usd_t, source: r.source, note: r.note })).sort((a, b) => a.d - b.d);
  // China spot: SMM first (the same figure the price card shows); other spot sources only when SMM has none. Trading Economics is not used.
  const spotAll = () => (D.lithium || []).filter((r) => r.series === 'Spot' && !/Trading Economics/i.test(r.source || '')).map((r) => ({ d: parse(r.date), v: +r.usd_t, source: r.source, note: r.note, url: r.url })).sort((a, b) => a.d - b.d);
  const spotPts = () => { const smm = spotAll().filter((p) => /^SMM/.test(p.source || '')); return smm.length ? smm : spotAll(); };
  // daily lithium futures since the Guangzhou contract began (Jul 2023), from the nightly history file; the site's own
  // readings win on the same day. Converted at each day's ECB rate on the same basis as the site's futures figures.
  const futHist = () => {
    const own = futPts(); const have = new Set(own.map((p) => +p.d));
    return [...((D.hist || {}).lithium || []).filter((p) => !have.has(+p.d)), ...own].sort((a, b) => a.d - b.d);
  };
  const FUT_SINCE = () => (((D.hist || {}).lithium || []).length ? 'the Guangzhou contract began trading then' : '');
  const liKg = () => { const cm = D.costmodel || {}; return (cm.lc_per_t_lfp || 0.24) * (cm.cathode_kg || 2.2); };
  const weekly = () => [...(D.weekly || [])].sort((a, b) => d3.ascending(a.date, b.date));
  const ilSpotMap = () => new Map((D.lithium || []).filter((r) => r.series === 'Spot' && /^InfoLink/.test(r.source)).map((r) => [r.date, +r.usd_t]));
  const cellMap = () => new Map((D.cell314 || []).map((r) => [r.date, +r.usd_kwh]));

  // ---------- one number, one source, one age ----------
  // normalizeData() runs once after loading, so the cards, the strip, the steps and the calculator all show the same
  // value, the same comparison ("vs <date>", about a week back) and the same date for each price.
  const REF_IDS = new Set(['cell587', 'pack', 'system_award']); // published rarely: shown apart from today's prices
  const BASIS = { lithium: 'China price, includes 13% VAT', cathode: 'China price, includes 13% VAT', cell314: 'Excludes VAT', cell587: 'Excludes VAT', evcell: 'Excludes VAT', system: 'Excludes VAT', system_award: 'Excludes VAT', pack: 'Global average' };
  const isoDay = (d) => d.toISOString().slice(0, 10);
  // latest reading vs the one about a week earlier (or the previous reading, when readings are rarer than weekly)
  function moveVs(pts, minDays = 6) {
    if (!pts || pts.length < 2) return null;
    const last = pts[pts.length - 1]; let prev = null;
    for (let i = pts.length - 2; i >= 0; i--) { prev = pts[i]; if ((last.d - pts[i].d) / 864e5 >= minDays) break; }
    let pct = (last.v / prev.v - 1) * 100;
    // the publisher's own figure for the same comparison wins over one worked out from rounded US$ prices
    const pub = String(last.note || '').match(/\b(up|down) (?:about |by )?([\d.]+)% (?:vs|from|on) (\d{1,2} [A-Z][a-z]{2})\b/);
    if (pub && pub[3] === shortDay(prev.d)) pct = (pub[1] === 'down' ? -1 : 1) * +pub[2];
    const flat = Math.abs(pct) < 0.05;
    return { last, prev, pct, move: (flat ? 'Flat' : pctS(pct)) + ' vs ' + shortDay(prev.d), direction: flat ? 'flat' : pct < 0 ? 'down' : 'up' };
  }
  const ptsOf = (rows, key, keep = () => true) => [...(rows || [])].filter(keep).map((r) => ({ d: parse(r.date), v: +r[key], source: r.source, url: r.url, note: key === 'usd_kwh' ? r.note : '' })).filter((p) => p.v > 0).sort((a, b) => a.d - b.d);
  // lithium futures: the site's own daily readings, or the nightly exchange close when that is newer (the chart's basis)
  const liFut = () => {
    const own = futPts(); const lm = (D.markets || {}).lithium;
    if (lm && (lm.recent || []).length && (!own.length || lm.recent[lm.recent.length - 1][0] > isoDay(own[own.length - 1].d))) return lm.recent.map(([d, v]) => ({ d: parse(d), v: +v, source: 'Guangzhou futures close, at the ECB rate', url: lm.url }));
    return own;
  };
  const smmSpot = () => ptsOf(D.lithium, 'usd_t', (r) => r.series === 'Spot' && /^SMM/.test(r.source || ''));
  // Guangzhou day session: 09:00-11:30 and 13:30-15:00 Beijing time, Monday to Friday
  function marketOpen(t = Date.now()) { const bj = new Date(t + 8 * 36e5); const wd = bj.getUTCDay(); const m = bj.getUTCHours() * 60 + bj.getUTCMinutes(); return wd > 0 && wd < 6 && ((m >= 540 && m < 690) || (m >= 810 && m < 900)); }
  function liveOpen(lv) { if (!lv || !lv.time_bj) return false; const t = Date.parse(lv.time_bj.replace(' ', 'T') + ':00+08:00'); return marketOpen() && Date.now() - t < 45 * 6e4; }
  function pollLive() { // while the market is open, look for a newer intraday price every 5 minutes
    clearTimeout(pollLive.t); pollLive.t = setTimeout(pollLive, 5 * 6e4);
    if (!marketOpen() && !marketOpen(Date.now() - 30 * 6e4)) return;
    fetch('data/live.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
      if (!j || (D.live && j.time_bj === D.live.time_bj)) return;
      D.live = j; try { normalizeData(); } catch (e) { console.error(e); }
      renderTicker(); if (['overview', 'chain', 'materials'].includes(S.tab)) { S.resizing = true; try { RENDER[S.tab](); } finally { S.resizing = false; } }
    });
  }
  function normalizeData() {
    if (Array.isArray(D.news)) { const cut = isoDay(new Date(Date.now() - 14 * 864e5)); D.newsHidden = D.news.filter((n) => !((n.weight || 1) > 1 || n.date >= cut)); D.news = D.news.filter((n) => (n.weight || 1) > 1 || n.date >= cut); }
    const L = D.latest || (D.latest = []); const byId = Object.fromEntries(L.map((r) => [r.id, r]));
    const apply = (r, m, price, keepSource) => { if (!r || !m) return; r.move = m.move; r.direction = m.direction; r.date = isoDay(m.last.d); r.asof = shortDay(m.last.d); if (price) r.price = price(m.last.v); if (m.last.source && !keepSource) r.source = m.last.source; if (m.last.url) r.url = m.last.url; };
    // lithium: Guangzhou futures (most-traded contract), the same basis as the forecast
    if (byId.lithium) { const lp = liFut(); apply(byId.lithium, moveVs(lp), fmtUsd0, true); byId.lithium.source = lp.length && /^Guangzhou futures close/.test(lp[lp.length - 1].source || '') ? 'Guangzhou futures close, at the ECB rate' : 'Guangzhou futures, via SMM'; }
    // during the trading day: the latest price fetched every 15 minutes by GitHub (data/live.json)
    const lv = D.live;
    if (byId.lithium && lv && lv.usd_t > 0 && (lv.day > (byId.lithium.date || '') || (lv.day === byId.lithium.date && liveOpen(lv)))) {
      const L = byId.lithium; L.price = fmtUsd0(lv.usd_t); L.date = lv.day; L.asof = `${shortDay(parse(lv.day))}, ${String(lv.time_ist || '').slice(11)} IST`;
      if (lv.chg_pct != null && lv.prev_date) { L.move = `${Math.abs(lv.chg_pct) < 0.05 ? 'Flat' : pctS(lv.chg_pct)} vs ${shortDay(parse(lv.prev_date))} close`; L.direction = Math.abs(lv.chg_pct) < 0.05 ? 'flat' : lv.chg_pct < 0 ? 'down' : 'up'; }
      L.source = 'Guangzhou futures, intraday (via Sina), at the ECB rate'; L.url = lv.url; L.live = liveOpen(lv);
    }
    // 314 Ah storage cell: InfoLink weekly average
    if (byId.cell314) apply(byId.cell314, moveVs(ptsOf(D.cell314, 'usd_kwh')), fmtUsd1);
    // EV cells: one TrendForce average for all prismatic LFP EV cells (not a price per cell size)
    if (byId.evcell) { apply(byId.evcell, moveVs(ptsOf((D.evcells || {}).series, 'usd_kwh')), fmtUsd1); }
    // storage system: the weekly China spot price leads; the monthly tender-award average becomes a reference price
    const sys = byId.system, wk = weekly();
    if (sys && !byId.system_award) {
      const aw = { ...sys, id: 'system_award', layer: 'Container', label: '4-hour system, China tender awards (monthly average)' };
      const ap = (D.systems || []).map((r) => { const m = String(r.period || '').match(/([A-Za-z]{3})[a-z]*\s+(\d{4})/); return m ? { d: new Date(Date.UTC(+m[2], MON[m[1].toLowerCase()] + 1, 0)), v: +r.usd_kwh, source: r.source, url: r.url } : null; }).filter(Boolean).sort((a, b) => a.d - b.d);
      const am = moveVs(ap, 20); if (am) { apply(aw, am, fmtUsd1); aw.asof = d3.utcFormat('%b %Y')(am.last.d); aw.move = am.move.replace(/vs \d+ (\w+)/, 'vs $1'); }
      L.push(aw); byId.system_award = aw;
      const sp = ptsOf(wk, 'ac_4h');
      if (sp.length) { Object.assign(sys, { label: '4-hour AC storage system, China spot', layer: 'Container', unit: 'per kWh' }); apply(sys, moveVs(sp), fmtUsd1); if (!sys.source || /TrendForce/.test(sys.source)) sys.source = 'InfoLink weekly'; }
    }
    // copper and aluminium: the LME cash price from the nightly job, the same series as the charts
    const mk = D.markets || {};
    [['Copper', mk.copper], ['Aluminium', mk.aluminium]].forEach(([name, m]) => {
      const r = (D.rawmats || []).find((x) => x.material === name); if (!r || !m || !(m.recent || []).length) return;
      const pts = m.recent.map(([d, v]) => ({ d: parse(d), v: +v, source: 'LME cash settlement', url: m.url }));
      const mv = moveVs(pts); const own = dateFromAsof(r.asof);
      if (!mv || (own && own > mv.last.d)) return;
      apply(r, mv, fmtUsd0); r.usd = mv.last.v; r.source = 'LME cash settlement (via Westmetall)'; r.url = m.url; delete r.source2; delete r.url2;
    });
    // every price carries a machine date, so its age can be shown
    [...L, ...(D.rawmats || [])].forEach((r) => { if (!r.date) { const d = dateFromAsof(r.asof); if (d) r.date = isoDay(d); } });
    L.forEach((r) => { r.basis = BASIS[r.id] || ''; });
    [...L, ...(D.rawmats || [])].forEach((r) => { if (r.move) r.move = String(r.move).replace(/\bsince (\d{1,2} [A-Z][a-z]{2})\b/, 'vs $1'); }); // one way of saying it
    // a daily move on an old price: name its day rather than "on the day"
    [...L, ...(D.rawmats || [])].forEach((r) => { const a = ageOf(r); if (r.move && a && a.days > 3 && /\bon the day\b/.test(r.move)) r.move = r.move.replace(/\bon the day\b/, `on ${r.asof}`); });
  }
  // how old a price is: today, yesterday, 5 days, 2 weeks, 5 months…; amber once past 10 days, grey past 45
  function ageOf(r) {
    const d = r && r.date ? parse(r.date) : dateFromAsof(r && r.asof); if (!d) return null;
    const days = Math.max(0, Math.round((istToday() - d) / 864e5));
    const wk = Math.round(days / 7), mo = Math.round(days / 30.4), yr = Math.floor(days / 365);
    const label = days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 10 ? `${days} days old` : days < 60 ? `${wk} weeks old` : days < 365 ? `${mo} months old` : `${yr} year${yr > 1 ? 's' : ''} old`;
    const short = days <= 1 ? label : days < 10 ? `${days}d` : days < 60 ? `${wk} wk` : days < 365 ? `${mo} mo` : `${yr} yr`;
    return { days, label, short, cls: days <= 3 ? 'fresh' : days <= 10 ? 'recent' : days <= 45 ? 'stale' : 'old' };
  }
  function ageTag(r, compact = false) {
    // fresh prices show only their date; a price more than 10 days old also says how old it is (audit, 9 Dec 2026)
    const a = ageOf(r); if (!a || a.cls === 'fresh' || a.cls === 'recent') return document.createTextNode('');
    const t = el('span', 'age age-' + a.cls, compact ? a.short : a.label);
    t.title = a.cls === 'fresh' || a.cls === 'recent' ? 'Latest reading' : a.cls === 'stale' ? 'Older than 10 days: the source has not published a newer figure' : 'Older than 45 days: the latest public figure, published rarely';
    return t;
  }

  // ---------- renderers ----------
  function renderHeader() {
    const m = D.meta;
    if (m) {
      const ist = new Date(Date.now() + 5.5 * 36e5); const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
      const days = Math.round((today - parse(m.updated)) / 864e5);
      const ago = days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
      $('#updated').textContent = `Updated ${m.updated_label} (${ago})`;
      $('#updated').title = m.note || '';
    }
    renderCounts();
    renderTicker();
  }
  // navy market strip under the header: one slow loop of prices, dates coming up and alert stories.
  // It pauses under the mouse or keyboard focus, can be dragged or swiped, and stays still for reduced motion.
  const TAPE = { pos: 0, half: 0, last: 0, raf: 0, hover: false, focus: false, drag: null, resumeAt: 0, eatClick: false, on: false, wired: false };
  function istToday() { const ist = new Date(Date.now() + 5.5 * 36e5); return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()); }
  function clip(t, n = 72) { // fallback when a story or date has no `short` line: first clause, cut at a word
    let s = String(t || '').split(/[:;(]| — | – |, (?=[a-z])/)[0].trim();
    if (s.length > n) s = s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,\s]+$/, '') + '…';
    return s;
  }
  function tapeItems() {
    const out = [];
    const L = Object.fromEntries((D.latest || []).map((r) => [r.id, r]));
    const M = Object.fromEntries((D.rawmats || []).map((r) => [r.material, r]));
    const unitOf = (u) => ({ 'per tonne': '/t', 'per kWh': '/kWh', 'per m²': '/m²' }[u] || '');
    const chg = (r) => { const m = String(r.move || '').match(/([+−-]?\d+(?:\.\d+)?)%/); if (m) return m[1].replace(/^[+−-]/, '') + '%'; return /stable|flat|steady/i.test(r.move || '') ? 'flat' : ''; };
    const price = (name, r, to, key) => r && out.push({ k: 'price', name, key, val: r.price + unitOf(r.unit), chg: chg(r), dir: chg(r) === 'flat' ? 'flat' : r.direction, tip: `${r.move || ''} · ${r.asof} · ${r.source}`, to, age: ageOf(r) });
    // headline prices, then the chain from ore to system, then metals
    price('Lithium carbonate', L.lithium, 'chain/mining', 'lithium');
    price('Spodumene', M['Spodumene SC6'], 'chain/mining', 'Spodumene SC6');
    price('Lithium hydroxide', M['Lithium hydroxide'], 'chain/mining', 'Lithium hydroxide');
    price('LFP cathode', L.cathode, 'chain/materials', 'cathode');
    price('Iron phosphate', M['Iron phosphate'], 'chain/materials', 'Iron phosphate');
    price('Electrolyte', M['LFP electrolyte'], 'chain/materials', 'LFP electrolyte');
    price('Separator', M['Separator'], 'chain/materials', 'Separator');
    price('314 Ah cell', L.cell314, 'chain/cells', 'cell314');
    price('EV cell', L.evcell, 'chain/cells', 'ev0');
    const wk = weekly(); const w1 = wk[wk.length - 1], w0 = wk[wk.length - 2];
    if (w1 && w1.ac_2h && false) {
      const pc = w0 && w0.ac_2h ? (w1.ac_2h / w0.ac_2h - 1) * 100 : null;
      out.push({ k: 'price', name: '2-h system', val: `$${(+w1.ac_2h).toFixed(1)}/kWh`, chg: pc == null ? '' : Math.abs(pc) < 0.05 ? 'flat' : Math.abs(pc).toFixed(1) + '%', dir: pc == null || Math.abs(pc) < 0.05 ? 'flat' : pc < 0 ? 'down' : 'up', tip: `China AC system, week to ${w1.date} · InfoLink`, to: CARD_TAB.system });
    }
    price('4-h system', L.system, 'chain/systems', 'system');
    // the three highest risk scores (Risk Navigator, next 3 months)
    // dates in the next three weeks
    const today = istToday();
    const evs = (D.events || []).filter((e) => e.precision !== 'month' && +parse(e.end || e.date) >= today && (+parse(e.date) - today) / 864e5 <= 21)
      .sort((a, b) => d3.ascending(a.date, b.date)).slice(0, 4);
    evs.forEach((e) => {
      const days = Math.round((+parse(e.date) - today) / 864e5);
      const when = e.end && days <= 0 ? 'on now' : days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
      out.push({ k: 'next', text: e.short || clip(e.what, 60), when, soon: days <= 7, tip: `${e.what} · ${e.source}` });
    });
    // alert stories from the last three weeks (newest first); if there are few, the latest stories
    const ns = sortedNews(); const cut = today - 21 * 864e5;
    let alerts = ns.filter((n) => n.alert && +parse(n.date) >= cut).slice(0, 4).map((n) => ({ n, lab: 'alert' }));
    if (alerts.length < 2) alerts = alerts.concat(ns.filter((n) => !n.alert).slice(0, 3 - alerts.length).map((n) => ({ n, lab: 'latest' })));
    alerts.forEach(({ n, lab }) => out.push({ k: lab, text: n.short || clip(n.headline), day: n.day, url: n.url, tip: n.headline }));
    return out;
  }
  // jump to the part of a page that carries an item, and flash it
  const secId = (t) => 'sec-' + String(t).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const priceId = (key) => 'pc-' + String(key).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const blockFor = (e) => (e.getBoundingClientRect().height > window.innerHeight * 0.6 ? 'start' : 'center');
  function focusOn(sel, tries = 12) {
    if (tries === 12) { S.focusSel = sel; S.focusUntil = Date.now() + 2500; } // a page that redraws itself (late data) finds it again
    const e = $(sel);
    if (!e) { if (tries > 0) setTimeout(() => focusOn(sel, tries - 1), 120); return; }
    for (let d = e.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) if (!d.open) { d.open = true; if (d._fill) d._fill(); }
    e.classList.remove('pre'); const sec = e.closest('.rv'); if (sec) { sec.classList.remove('pre'); }
    e.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: blockFor(e) }); // tall panels: show their top
    e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1800);
  }
  function tapeSeg(items, live) {
    const seg = el('div', 'tk-seg'); let last = null;
    const LAB = { price: 'Prices', risk: 'Risk', next: 'Next', alert: 'Alert', latest: 'Latest' };
    items.forEach((it) => {
      if (it.k !== last) { seg.appendChild(el('span', 'tk-lab tk-lab-' + it.k, LAB[it.k])); last = it.k; }
      let b;
      if (it.k === 'price') {
        b = el('button', 'tick'); b.type = 'button';
        const arrow = it.dir === 'down' ? '▼' : it.dir === 'up' ? '▲' : '';
        b.append(el('span', 'tn', it.name), el('span', 'tv', it.val));
        if (it.chg) b.appendChild(el('span', 'tc ' + (it.dir === 'down' ? 'is-down' : it.dir === 'up' ? 'is-up' : 'is-flat'), it.chg === 'flat' ? 'flat' : arrow + it.chg));
        b.addEventListener('click', () => { go(it.to); if (it.key) focusOn('#' + priceId(it.key)); });
      } else if (it.k === 'risk') {
        b = el('button', 'tick tk-risk'); b.type = 'button';
        b.append(el('span', 'tn', it.name), el('span', 'tv', it.score.toFixed(1)), el('span', 'tl lv-' + String(it.level).toLowerCase(), it.level));
        if (it.change != null && Math.abs(it.change) >= 0.05) b.appendChild(el('span', 'tc ' + (it.change > 0 ? 'is-up' : 'is-down'), (it.change > 0 ? '▲' : '▼') + Math.abs(it.change).toFixed(1)));
        b.addEventListener('click', () => { RISK.sel = it.id; go('risk'); focusOn('#risk-table tr.sel'); });
      } else if (it.k === 'next') {
        b = el('button', 'tick tk-next'); b.type = 'button';
        b.append(el('span', 'tt', it.text), el('span', 'tw' + (it.soon ? ' soon' : ''), it.when));
        b.addEventListener('click', () => { go('overview'); focusOn('.ot-dates'); });
      } else {
        b = el('a', 'tick tk-story'); b.href = it.url; b.target = '_blank'; b.rel = 'noopener'; b.draggable = false;
        b.append(el('span', 'tt', it.text), el('span', 'td', it.day + ' ↗'));
      }
      b.title = it.tip || '';
      b.tabIndex = -1; // the strip repeats what the pages show: keep it out of the keyboard order
      seg.appendChild(b);
    });
    return seg;
  }
  function renderTicker() {
    const view = $('#ticker'); if (!view) return;
    cancelAnimationFrame(TAPE.raf); TAPE.on = false;
    const items = tapeItems(); const track = el('div', 'tk-track');
    track.appendChild(tapeSeg(items, true));
    view.replaceChildren(track);
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.classList.toggle('is-still', true);
    if (still) return; // reduced motion: a plain strip you can scroll sideways
    requestAnimationFrame(() => {
      const seg = track.firstChild;
      TAPE.half = seg.getBoundingClientRect().width;
      if (TAPE.half <= view.clientWidth) return; // everything fits: no need to move
      const copy = tapeSeg(items, false); copy.setAttribute('aria-hidden', 'true'); copy.inert = true; track.appendChild(copy);
      view.classList.remove('is-still'); view.scrollLeft = 0;
      TAPE.track = track; TAPE.view = view; TAPE.pos = norm(TAPE.pos); TAPE.on = true; TAPE.last = 0;
      wireTape(view); paint(); TAPE.raf = requestAnimationFrame(tick);
    });
  }
  const norm = (p) => (TAPE.half ? ((p % TAPE.half) + TAPE.half) % TAPE.half : 0);
  function paint() { if (TAPE.track) TAPE.track.style.transform = `translate3d(${-TAPE.pos}px,0,0)`; }
  function tick(t) {
    if (!TAPE.on) return;
    const dt = TAPE.last ? Math.min(t - TAPE.last, 100) / 1000 : 0; TAPE.last = t;
    if (!TAPE.hover && !TAPE.focus && !TAPE.drag && t >= TAPE.resumeAt) { TAPE.pos = norm(TAPE.pos + 34 * dt); paint(); }
    TAPE.raf = requestAnimationFrame(tick);
  }
  function wireTape(view) {
    if (TAPE.wired) return; TAPE.wired = true;
    const later = () => { TAPE.resumeAt = performance.now() + 2500; };
    view.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') TAPE.hover = true; });
    view.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') TAPE.hover = false; });
    view.addEventListener('pointerdown', (e) => { if (!TAPE.on || e.button > 0) return; TAPE.drag = { x: e.clientX, pos: TAPE.pos, moved: false, id: e.pointerId }; });
    view.addEventListener('pointermove', (e) => {
      const d = TAPE.drag; if (!d) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 6) { d.moved = true; try { view.setPointerCapture(d.id); } catch (err) { /* ignore */ } view.classList.add('is-drag'); }
      if (d.moved) { TAPE.pos = norm(d.pos - dx); paint(); }
    });
    const end = () => { const d = TAPE.drag; if (!d) return; if (d.moved) TAPE.eatClick = true; TAPE.drag = null; view.classList.remove('is-drag'); later(); };
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
    view.addEventListener('click', (e) => { if (TAPE.eatClick) { e.preventDefault(); e.stopPropagation(); TAPE.eatClick = false; } }, true);
    view.addEventListener('wheel', (e) => { if (!TAPE.on || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); TAPE.pos = norm(TAPE.pos + e.deltaX); paint(); later(); }, { passive: false });
    view.addEventListener('focusin', (e) => { // keyboard focus only: a mouse click also focuses, and must not stop the loop
      let kb = false; try { kb = e.target.matches(':focus-visible'); } catch (err) { /* old browser */ } if (!kb) return;
      TAPE.focus = true; const b = e.target.closest('.tick'); if (b && TAPE.on) { view.scrollLeft = 0; TAPE.pos = norm(b.offsetLeft - 24); paint(); } });
    view.addEventListener('focusout', () => { TAPE.focus = false; });
    view.addEventListener('scroll', () => { if (TAPE.on && view.scrollLeft) view.scrollLeft = 0; }); // focus can scroll the box; the loop moves by transform only
    let w = view.clientWidth;
    window.addEventListener('resize', () => { if (Math.abs(view.clientWidth - w) > 40) { w = view.clientWidth; renderTicker(); } });
  }

  let fitT = 0;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { if (S.tab === 'overview') fitNews(); }, 200); });
  // ---------- where prices are heading: the base scenario of the 2-3 year outlook (data/scenarios.json) ----------
  const OUT_MAT = { lithium: 'lithium', cathode: 'cathode', cell314: 'cell_ess', evcell: 'cell_ev', Copper: 'copper', Aluminium: 'aluminium' };
  const OUT_YEAR = '2028';
  const fmtK = (v) => (v >= 10000 ? '$' + (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : v >= 1000 ? '$' + d3.format(',.0f')(v) : fmtUsd1(v));
  function outlookOf(mat, year = OUT_YEAR, scen = 'base') {
    const X = D.scen; const R = X && X.results && X.results[scen] && X.results[scen][mat]; const y = R && R.years && R.years[year];
    if (!y) return null; const now = X.now[mat]; const pct = (y.p50 / now - 1) * 100;
    return { year, mid: y.p50, lo: y.p10, hi: y.p90, now, pct, dir: Math.abs(pct) < 3 ? 'flat' : pct > 0 ? 'up' : 'down' };
  }
  function outlookText(mat, long = false) {
    const o = outlookOf(mat); if (!o) return '';
    const f = mat.startsWith('cell') ? fmtUsd1 : o.hi >= 10000 ? (v) => '$' + (v / 1000).toFixed(1) + 'k' : fmtUsd0; // one format within a line
    return long ? `${o.year} average: about ${f(o.mid)} (${o.pct >= 0 ? '+' : '−'}${Math.abs(o.pct).toFixed(0)}% on today); 8 in 10 outcomes ${f(o.lo)}–${f(o.hi)}` : `${o.year}: about ${f(o.mid)} · range ${f(o.lo)}–${f(o.hi)}`;
  }
  function outlookEl(mat, cls = 'olk', long = false) {
    const t = outlookText(mat, long); if (!t) return null;
    const o = outlookOf(mat); const e = el('span', cls + ' ol-' + o.dir); e.append(el('i', null, 'Outlook '), document.createTextNode(t));
    e.title = `Base scenario of the 2–3 year outlook: the middle of the simulated ${o.year} average and the range 8 in 10 outcomes fall in. A range, not a prediction.`;
    return e;
  }
  function openForecast(mat, eyebrow) { const k = { lithium: 'lithium', cathode: 'cathode', cell_ess: 'cell_ess', cell_ev: 'cell_ev', copper: 'copper', aluminium: 'aluminium' }[mat]; if (!k) return; FC.fc = true; openFull(FC_GROUP[k], k, eyebrow || eyebrowNow()); }

  // ---------- what matters today: the overview's first screen ----------
  function decisiveDates(days = 14) {
    const today = istToday();
    return comingUp(null, 30).filter((e) => e.precision !== 'month' && (+parse(e.date) - today) / 864e5 <= days && (e.weight >= 2 || e.kind === 'Rule change'))
      .map((e) => { const ev = (D.events || []).find((x) => x.date === e.date && (x.short === e.short || x.what === e.what)) || {}; const rule = (D.regulations || []).find((r) => r.date === e.date && (r.short || r.title) === e.what) || {}; return { ...e, so: e.so || ev.so || rule.so || rule.impact, seg: e.seg || ev.seg || rule.seg, weight: e.weight || ev.weight || (rule.id ? 2 : 1) }; })
      .sort((a, b) => d3.ascending(a.date, b.date) || (b.weight || 0) - (a.weight || 0));
  }
  function inDays(d) { const n = Math.round((+parse(d) - istToday()) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; }
  function topForUs(n = 4) {
    const cut = new Date(istToday() - 3 * 864e5).toISOString().slice(0, 10);
    let pool = sortedNews().filter((x) => x.so && x.date >= cut && (x.weight || 0) >= 2);
    if (pool.length < n) pool = sortedNews().filter((x) => x.so && (x.weight || 0) >= 2).slice(0, 12);
    return pool.sort((a, b) => (b.weight || 0) - (a.weight || 0) || d3.descending(a.date, b.date)).slice(0, n);
  }
  function bottomLine() { // one sentence from the data: where cell costs are going, and the most pressing date
    const parts = [];
    const lm = moveVs(liFut());
    if (lm) parts.push(Math.abs(lm.pct) < 2 ? 'Lithium is steady, so cell costs hold' : lm.pct < 0 ? `Lithium is down ${Math.abs(lm.pct).toFixed(0)}% on the week, so cell costs keep easing` : `Lithium is up ${lm.pct.toFixed(0)}% on the week, a risk for cell costs`);
    const d = decisiveDates(14).find((e) => e.weight >= 3);
    if (d) parts.push(`${d.short || clip(d.what, 60)} ${inDays(d.date)}`);
    return parts.join('. ') + (parts.length ? '.' : '');
  }
  function renderOvToday() {
    const box = $('#ov-today'); if (!box) return; box.replaceChildren();
    const card = el('div', 'ot-card rv'); box.appendChild(card);
    const head = el('div', 'ot-head');
    head.append(el('p', 'ch-eyebrow', 'What matters today · ' + d3.utcFormat('%A %-d %B')(new Date(istToday()))), el('h2', 'ot-title', bottomLine() || 'What matters today'));
    card.appendChild(head);
    const grid = el('div', 'ot-grid'); card.appendChild(grid);
    // stories
    const c1 = el('section', 'ot-col'); c1.appendChild(el('h3', null, 'Top stories'));
    const ul = el('ul', 'ot-list'); c1.appendChild(ul);
    topForUs(4).forEach((n) => {
      const li = el('li'); const b = el('a', 'ot-item ot-link seg-' + (n.seg || 'x')); b.href = newsHref(n); if (!n.brief) { b.target = '_blank'; b.rel = 'noopener'; } b.title = n.brief ? `${n.headline} · read the summary` : `${n.headline} · open on ${n.source}`;
      const top = el('span', 'ot-meta'); top.append(el('span', 'ot-seg', SEG_LAB[n.seg] || ''), impactChips(n, 2), el('span', 'ot-day', n.day || shortDay(parse(n.date))));
      b.append(top, el('span', 'ot-us', n.so), el('span', 'ot-h', `${n.short || clip(n.headline, 90)} · ${n.brief ? n.source + ' · summary ›' : n.source + ' ↗'}`));
      li.appendChild(b); ul.appendChild(li);
    });
    const more = el('button', 'btn link', 'All high-impact stories →'); more.type = 'button'; more.addEventListener('click', () => { Object.assign(S.news, { seg: '', high: true, today: false, cat: '', old: false }); go('news'); }); c1.appendChild(more);
    grid.appendChild(c1);
    // countdown
    const c2 = el('section', 'ot-col'); c2.appendChild(el('h3', null, 'Next 14 days'));
    const dl = el('ul', 'ot-dates'); c2.appendChild(dl);
    const ds = decisiveDates(14).slice(0, 5);
    if (!ds.length) dl.appendChild(el('li', 'empty', 'No decisive dates in the next two weeks.'));
    ds.forEach((e) => {
      const n = Math.round((+parse(e.date) - istToday()) / 864e5);
      const li = el('li', 'ot-date' + (e.weight >= 3 ? ' key' : ''));
      const cd = el('div', 'cd'); cd.append(el('b', null, n <= 0 ? 'Today' : String(n)), el('span', null, n <= 0 ? '' : n === 1 ? 'day' : 'days')); if (n <= 0) cd.classList.add('now');
      const body = el('div'); body.append(hl('ot-dw', e.short || clip(e.what, 70), e.url), el('div', 'ot-dm', `${d3.utcFormat('%-d %b')(parse(e.date))} · ${e.kind || ''}`));
      if (e.so && e.weight >= 3) body.appendChild(el('p', 'ot-dus', e.so));
      li.append(cd, body); dl.appendChild(li);
    });
    grid.appendChild(c2);
  }
  function renderOverview() {
    renderOvToday();
    renderChainHero();
    renderSince(); renderOvCvo();
    { const rp = !S.resizing; requestAnimationFrame(() => reveal($('#page-overview'), rp)); }
    // what moved: each line compares its latest reading with the one about a week earlier, from the same source
    const ul = $('#changes'); ul.replaceChildren();
    const mk = D.markets || {}; const mpts = (m) => ((m || {}).recent || []).map(([d, v]) => ({ d: parse(d), v: +v }));
    const wk = weekly();
    const items = [
      ['Lithium carbonate futures', 'Guangzhou', liFut(), fmtUsd0, '/t'],
      ['Lithium carbonate, China spot', 'SMM', smmSpot(), fmtUsd0, '/t'],
      ['314 Ah storage cell', 'InfoLink', ptsOf(D.cell314, 'usd_kwh'), fmtUsd1, '/kWh'],
      ['4-hour AC system, China', 'InfoLink', ptsOf(wk, 'ac_4h'), fmtUsd1, '/kWh'],
      ['2-hour DC block, China', 'InfoLink', ptsOf(wk, 'dc_2h'), fmtUsd1, '/kWh'],
    ];
    items.map((it) => [it, moveVs(it[2])]).filter(([, m]) => m).sort((a, b) => Math.abs(b[1].pct || 0) - Math.abs(a[1].pct || 0)).slice(0, 3).forEach(([[name, src, , f, u], m]) => {
      const li = el('li'); const nm = el('span'); nm.append(document.createTextNode(name), el('small', null, ` ${src}, ${shortDay(m.prev.d)} → ${shortDay(m.last.d)}`));
      li.append(nm, el('span', 'v', f(m.last.v) + u), el('span', 'd' + (m.direction === 'flat' ? '' : m.direction === 'down' ? ' is-down' : ' is-up'), m.direction === 'flat' ? 'flat' : pctS(m.pct)));
      ul.appendChild(li);
    });
    $('#wow-sub').textContent = 'The three biggest moves: latest reading against the one about a week earlier, same source. ▼ cheaper for a buyer.';
    // coming up: dates to watch and rule changes in one timeline
    datesList($('#ov-coming'), comingUp(null, 6));
    // latest news
    fitNews();
  }
  // latest news fills the right column to the height of the left one (6 stories when stacked on a phone)
  function fitNews() {
    const pv = $('#news-preview'); const panel = $('#ov-newspanel'); const col = $('.ov-col');
    if (!pv || !panel || !col) return;
    const all = sortedNews().slice(0, 14); pv.replaceChildren();
    const sideBySide = getComputedStyle($('.ov-grid')).gridTemplateColumns.split(' ').length > 1;
    if (!sideBySide || $('#page-overview').hidden) { all.slice(0, 6).forEach((n) => pv.appendChild(newsItem(n))); return; }
    const grid = $('.ov-grid'); grid.style.alignItems = 'start'; // measure natural heights, not stretched ones
    const target = col.getBoundingClientRect().height;
    for (const n of all) { // add stories until the next one would overflow
      const li = newsItem(n); pv.appendChild(li);
      if (panel.getBoundingClientRect().height > target && pv.children.length > 4) { li.remove(); break; }
    }
    grid.style.alignItems = '';
  }
  // cell makers' margin, from the cost model at today's prices (shown on the Cells step)
  function renderMargin(mb) {
    try {
      mb.replaceChildren();
      const base = calcBase(); const c = cellCost(base); const w = weekly(); const last = w[w.length - 1];
      const market = last.cell314, keep = market - c.total;
      const slope = (cellCost({ ...base, li: base.li + 1000 }).total - c.total) / 1000;
      const be = base.li + keep / slope;
      const k = el('div', 'kpis three');
      kpi(k, 'Cost to make a 314 Ah cell', perK(c.total), ['Built from today\'s material prices', null]);
      kpi(k, `Market price (${shortDay(parse(last.date))})`, perK(market), ['InfoLink average', null]);
      kpi(k, 'What makers keep', fmtUsd1(keep) + '/kWh', [`${(keep / market * 100).toFixed(0)}% of the price`, null], 'main');
      mb.appendChild(k);
      const bar = el('div', 'stackbar'); mb.appendChild(bar);
      stackBar(bar, [{ label: 'Cost to make', color: '--teal', v: c.total }, { label: 'Maker margin', color: '--green', v: Math.max(0, keep) }], Math.max(market, c.total));
      mb.appendChild(el('p', 'sub', keep > 0 ? `Makers would only be selling at cost if lithium carbonate rose to about ${fmtUsd0(Math.round(be / 100) * 100)}/t, ${((be / base.li - 1) * 100).toFixed(0)}% above today.` : 'At today\'s prices, cells sell below the modelled cost to make them.'));
    } catch (e) { console.error(e); fail(mb, 'Cost model unavailable'); }
  }
  // dates to watch + rule changes, optionally only those that concern one value-chain step
  function comingUp(step, n) {
    const today = istToday();
    const evs = (D.events || []).filter((e) => +parse(e.end || e.date) >= today || (e.precision === 'month' && +new Date(Date.UTC(parse(e.date).getUTCFullYear(), parse(e.date).getUTCMonth() + 1, 0)) >= today)).map((e) => ({ ...e }));
    const rules = [];
    (D.regulations || []).filter((r) => +parse(r.date) >= today).forEach((r) => {
      const words = String(r.short || r.title).toLowerCase().match(/[a-z]{5,}/g) || [];
      const twin = evs.find((e) => e.date === r.date && !e.affects && words.some((w) => String(e.what || '').toLowerCase().includes(w)));
      if (twin) twin.affects = r.affects; // same change already listed as a date: keep one entry
      else rules.push({ date: r.date, precision: r.precision, what: r.short || r.title, kind: 'Rule change', source: r.source, url: r.url, affects: r.affects });
    });
    let all = [...evs, ...rules];
    if (step) {
      const C = CHAIN.find((c) => c.id === step) || {};
      all = all.filter((x) => {
        const risk = (x.risk || []).map((r) => r.m);
        if ((C.risk || []).some((m) => risk.includes(m))) return true;
        if ((C.kinds || []).includes(x.kind)) return true;
        return C.words ? C.words.test((x.affects || []).join(' ')) : false;
      });
    }
    return all.sort((a, b) => d3.ascending(a.date, b.date)).slice(0, n);
  }
  // time axis: one label per day, month or year, never repeated, and months always carry the year ("Nov ’25")
  function timeTicks(x, px = 90) {
    const [a, b] = x.domain(), span = (b - a) / 864e5, n = Math.max(2, Math.floor(Math.abs(x.range()[1] - x.range()[0]) / px));
    if (span < 75) return { t: Math.min(n, Math.max(2, Math.round(span / 7))), f: d3.utcFormat('%-d %b') };
    if (span > 1100) return { t: d3.utcYear.every(Math.max(1, Math.ceil(span / 365 / n))), f: d3.utcFormat('%Y') };
    const months = span / 30.44, k = [1, 2, 3, 4, 6, 12].find((m) => months / m <= n) || 12;
    return { t: d3.utcMonth.every(k), f: d3.utcFormat(k === 12 ? '%Y' : '%b ’%y') };
  }
  // an event known only to the month: count calendar months, not days
  function monthsAway(d, today) {
    const t = new Date(+today), k = (d.getUTCFullYear() - t.getUTCFullYear()) * 12 + d.getUTCMonth() - t.getUTCMonth();
    return k <= 0 ? 'This month' : k === 1 ? 'Next month' : `In ${k} months`;
  }
  function datesList(dl, items) {
    if (!dl) return; dl.replaceChildren();
    const today = istToday();
    if (!items.length) dl.appendChild(el('li', 'empty', 'Nothing dated coming up.'));
    items.forEach((e) => {
      const d = parse(e.date), month = e.precision === 'month';
      const days = Math.round((+d - today) / 864e5);
      const when = e.end && days <= 0 ? 'On now' : month ? monthsAway(d, today) : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 60 ? `In ${days} days` : `In about ${Math.round(days / 30)} months`;
      const li = el('li');
      const db = el('div', 'dbox'); db.append(el('b', null, month ? d3.utcFormat('%b')(d) : d3.utcFormat('%-d %b')(d)), el('span', null, d3.utcFormat('%Y')(d)));
      const body = el('div', 'dbody'); const top = el('div', 'dmeta'); top.append(el('span', 'dwhen' + ((month ? when === 'This month' : days < 15) ? ' soon' : ''), when), el('span', 'dkind', e.kind || ''));
      body.append(top, hl('dwhat', e.what, e.url)); const src = el('div', 'dsrc'); if (e.url) src.appendChild(link(e.source, e.url)); body.appendChild(src);
      li.append(db, body); dl.appendChild(li);
    });
  }
  // overview: the three highest risk scores
  function renderOvRisk() {
    const ul = $('#ov-risk'); if (!ul) return; ul.replaceChildren();
    const rows = riskStripItems();
    if (!rows.length) { ul.appendChild(el('li', 'empty', 'Risk scores are not available yet.')); return; }
    rows.forEach(({ m, ax, a }) => {
      const top = [...(a.drivers || [])].sort((x, y) => (y.score * y.weight) - (x.score * x.weight))[0];
      const b = el('button', 'rw'); b.type = 'button';
      const name = el('div', 'rw-name'); name.append(el('b', null, m.short), el('span', null, ax === 'price' ? 'Price risk' : 'Supply risk'));
      const score = el('div', 'rw-score'); score.append(riskChip(a), riskDelta(a));
      b.append(name, score);
      if (top) b.appendChild(el('div', 'rw-why', `Main driver: ${top.label.toLowerCase()}${top.detail ? ' — ' + clip(top.detail, 90) : ''}`));
      b.addEventListener('click', () => { RISK.sel = m.id; RISK.h = 'h3'; RISK.open = true; go('risk'); });
      const li = el('li'); li.appendChild(b); ul.appendChild(li);
    });
  }
  // overview: the next rule dates
  function renderOvRules() {
    const ul = $('#ov-rules'); if (!ul) return; ul.replaceChildren();
    const today = istToday();
    const ahead = (D.regulations || []).filter((r) => +parse(r.date) >= today).sort((a, b) => d3.ascending(a.date, b.date)).slice(0, 3);
    if (!ahead.length) { ul.appendChild(el('li', 'empty', 'No dated rule changes ahead.')); return; }
    ahead.forEach((r) => {
      const d = parse(r.date); const days = Math.round((+d - today) / 864e5); const mo = r.precision === 'month';
      const li = el('li'); li.style.setProperty('--sc', css(STATUS_COL[r.status] || '--slate'));
      const db = el('div', 'dbox'); db.append(el('b', null, d3.utcFormat(mo ? '%b' : '%-d %b')(d)), el('span', null, d3.utcFormat('%Y')(d)));
      const body = el('div');
      body.append(el('div', 'rn-when' + ((mo ? monthsAway(d, today) === 'This month' : days <= 30) ? ' soon' : ''), mo ? monthsAway(d, today) : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 60 ? `In ${days} days` : `In about ${Math.round(days / 30)} months`), el('div', 'rn-title', r.short || r.title), el('div', 'rn-meta', `${r.region} · ${r.status}`));
      if (isNewRule(r.id)) body.firstChild.appendChild(newTag('New or changed since your last visit'));
      const b = el('button', 'rn'); b.type = 'button'; b.append(db, body);
      b.addEventListener('click', () => { RULES.all = true; go('rules'); const card = document.getElementById('rule-' + r.id); if (card) { card.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1600); } });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // span: days of data in the chart. Periods as long as the data or longer would all draw the same chart, so only "All" stands for them.
  const effRange = (key, span) => (span && S.range[key] && S.range[key] >= span ? 0 : S.range[key]);
  function rangeSeg(key, onChange, span = 0) {
    const seg = $(`[data-range-for="${key}"]`); if (!seg || seg.childElementCount) return;
    RANGES.filter(([, days]) => !span || !days || days < span).forEach(([lab, days]) => {
      const b = el('button', null, lab); b.type = 'button'; b.setAttribute('aria-pressed', String(effRange(key, span) === days));
      b.addEventListener('click', () => { S.range[key] = days; $$('button', seg).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onChange(); });
      seg.appendChild(b);
    });
  }
  function toggles(container, names, colors, hiddenSet, onChange) {
    container.replaceChildren();
    names.forEach((n, i) => {
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(!hiddenSet.has(n)));
      const sw = el('span', 'sw'); sw.style.background = colors[i]; b.append(sw, document.createTextNode(n));
      b.addEventListener('click', () => { hiddenSet.has(n) ? hiddenSet.delete(n) : hiddenSet.add(n); onChange(); });
      container.appendChild(b);
    });
  }

  function evRows() {
    const ev = D.evcells; if (!ev || !(ev.series || []).length) return [];
    const s = [...ev.series].sort((a, b) => d3.ascending(a.date, b.date)); const last = s[s.length - 1], prev = s[s.length - 2];
    const L = (D.latest || []).find((r) => r.id === 'evcell') || {};
    return (ev.formats || []).map((f) => { const kwh = f.volts * f.ah / 1000; return { ...f, kwh, usd_kwh: last.usd_kwh, perCell: kwh * last.usd_kwh, asof: L.asof || shortDay(parse(last.date)), move: L.move || (prev ? pctS((last.usd_kwh / prev.usd_kwh - 1) * 100) : ''), direction: L.direction || 'flat', source: last.source, url: last.url, date: last.date }; });
  }
  function renderEv() {
    const box = $('#ev-chart'); const ev = D.evcells;
    try {
      if (!ev) throw new Error('no ev data');
      const evPts = ev.series.map((r) => ({ d: parse(r.date), v: r.usd_kwh, source: r.source, note: r.note }));
      const first = d3.min(evPts, (p) => p.d);
      const essPts = (D.cell314 || []).map((r) => ({ d: parse(r.date), v: +r.usd_kwh, source: r.source, note: r.note })).filter((p) => p.d >= first);
      timeChart(box, [{ name: 'EV prismatic LFP (230/324 Ah class)', color: css('--magenta'), points: evPts }, { name: '314 Ah storage (InfoLink)', color: css('--blue'), points: essPts }], { fmt: fmtUsd1, height: 260 });
      const tb = $('#ev-table tbody'); tb.replaceChildren();
      evRows().forEach((e) => {
        const tr = tb.insertRow();
        tr.insertCell().appendChild(el('span', 'item', e.format + ' LFP'));
        tr.insertCell().textContent = e.use;
        const ex = tr.insertCell(); ex.appendChild(link(e.examples, e.url));
        const en = tr.insertCell(); en.className = 'num r'; en.textContent = e.kwh.toFixed(3) + ' kWh';
        const pk = tr.insertCell(); pk.className = 'num r'; pk.textContent = fmtUsd1(e.usd_kwh);
        const pc = tr.insertCell(); pc.className = 'num r'; pc.appendChild(el('b', null, fmt2(e.perCell)));
      });
      const last = evPts[evPts.length - 1].v, ess = (ev.ess_benchmark || {}).usd_kwh;
      $('#ev-note').textContent = `EV cells average about ${fmtUsd1(last)}/kWh${ess ? `, ${fmtUsd1(last - ess)} (${((last / ess - 1) * 100).toFixed(0)}%) more than storage cells in the same TrendForce table (${fmtUsd1(ess)})` : ''}, and are up ${((last / ev.series[0].usd_kwh - 1) * 100).toFixed(0)}% since October 2025, which TrendForce puts down to rising raw-material costs. Price per cell = price per kWh × the cell's energy (volts × amp-hours). Real quotes vary with volume, maker and specification.`;
      srcLinks($('#ev-srcs'), [...ev.series, ...(ev.formats || [])]);
    } catch (e) { console.error(e); fail(box); }
  }
  function renderCells() {
    renderEv();
    const box = $('#cell-chart');
    try {
      rangeSeg('cell', renderCells);
      const pts = (D.cell314 || []).map((r) => ({ d: parse(r.date), v: +r.usd_kwh, lo: r.lo, hi: r.hi, source: r.source, note: r.note }));
      timeChart(box, [{ name: '314 Ah', color: css('--blue'), points: pts }], { fmt: fmtUsd1, rangeDays: S.range.cell, band: true, height: 300 });
      srcLinks($('#cell-srcs'), D.cell314);
    } catch (e) { console.error(e); fail(box); }
    // tender bids vs the market
    const bb = $('#bids-chart');
    try { cellBidChart(bb, $('#bids-legend')); srcLinks($('#bids-srcs'), (D.tenders || {}).rows || []); } catch (e) { console.error(e); fail(bb); }
  }

  const TSIZE = { '314 Ah': '--slate', '≥500 Ah': '--blue', '587 Ah': '--amber' };
  function cellBidChart(box, legend) { // cell tender bids vs the 314 Ah market line
    box.replaceChildren();
    const rows = ((D.tenders || {}).rows || []).map((r) => ({ ...r, d: parse(r.date) }));
    const mk = (D.cell314 || []).map((r) => ({ d: parse(r.date), v: +r.usd_kwh })).concat(weekly().map((w) => ({ d: parse(w.date), v: +w.cell314 })))
      .sort((a, b) => a.d - b.d).filter((p, i, arr) => !i || +p.d !== +arr[i - 1].d);
    const ys = rows.flatMap((r) => (r.kind === 'range' ? [r.lo, r.hi] : [r.usd_kwh])).concat(mk.map((p) => p.v));
    const t0 = d3.min([...rows.map((r) => r.d), ...mk.map((p) => p.d)]);
    const W = Math.max(320, box.clientWidth || 640), H = 300, mg = { t: 12, r: 16, b: 28, l: 46 };
    const x = d3.scaleUtc().domain([d3.utcMonth.offset(t0, -1), d3.utcMonth.offset(new Date(), 1)]).range([mg.l, W - mg.r]);
    const y = d3.scaleLinear().domain([Math.floor((d3.min(ys) - 3) / 5) * 5, Math.ceil((d3.max(ys) + 3) / 5) * 5]).range([H - mg.b, mg.t]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%');
    svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => '$' + v).tickSize(-(W - mg.l - mg.r)).tickPadding(8)).call(axisStyle);
    svg.append('g').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).ticks(timeTicks(x, 100).t).tickFormat(timeTicks(x, 100).f).tickSize(0).tickPadding(8)).call(axisStyle);
    svg.append('path').datum(mk).attr('fill', 'none').attr('stroke', css('--blue')).attr('stroke-width', 2).attr('opacity', 0.55).attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.v)));
    const tip = (r) => (ev) => showTip(ev, (t) => {
      t.appendChild(el('div', 'h', r.bidder === 'All bids (range)' ? r.buyer : `${r.bidder} · ${r.size}`));
      if (r.kind === 'range') tipRow(t, null, 'Bids', `${fmtUsd1(r.lo)}–${fmtUsd1(r.hi)}/kWh`);
      else tipRow(t, null, r.kind === 'list' ? 'List price' : 'Bid', `${fmtUsd1(r.usd_kwh)}/kWh`);
      tipNote(t, `${r.buyer} · ${r.when} · ${r.source}`);
    });
    rows.forEach((r, i) => {
      const col = css(TSIZE[r.size] || '--slate');
      if (r.kind === 'range') {
        svg.append('rect').attr('x', x(r.d) - 5).attr('width', 10).attr('y', y(r.hi)).attr('height', Math.max(2, y(r.lo) - y(r.hi))).attr('rx', 3).attr('fill', col).attr('opacity', 0.35)
          .on('pointermove pointerdown', tip(r)).on('pointerleave', onLeave(hideTip));
        return;
      }
      const same = rows.filter((q, j) => j < i && q.date === r.date && q.size === r.size && q.kind !== 'range').length;
      const cx = x(r.d) + (r.size === '≥500 Ah' ? 10 : 0) + (same % 2 ? 4 : -4) * (same ? 1 : 0);
      const g = svg.append('g').style('cursor', 'default');
      if (r.kind === 'list') g.append('path').attr('d', d3.symbol(d3.symbolDiamond, 90)()).attr('transform', `translate(${cx},${y(r.usd_kwh)})`).attr('fill', col);
      else g.append('circle').attr('cx', cx).attr('cy', y(r.usd_kwh)).attr('r', 5).attr('fill', col).attr('stroke', css('--panel')).attr('stroke-width', 1.5);
      g.on('pointermove pointerdown', tip(r)).on('pointerleave', onLeave(hideTip));
    });
    if (legend) {
      legend.replaceChildren(); legend.className = 'tlegend';
      const add = (sw, txt) => { const s = el('span'); s.append(sw, document.createTextNode(txt)); legend.appendChild(s); };
      const line = el('i', 'ln'); line.style.background = css('--blue'); add(line, 'InfoLink 314 Ah market average');
      [['314 Ah', '314 Ah bids'], ['≥500 Ah', '500 Ah+ bids'], ['587 Ah', 'CATL 587 Ah list price']].forEach(([k, t]) => { const d = el('i', k === '587 Ah' ? 'dm' : 'dt'); d.style.background = css(TSIZE[k]); add(d, t); });
      const rg = el('i', 'rg'); rg.style.background = css('--slate'); add(rg, 'range of bids');
      const last = mk[mk.length - 1]; const lastBids = rows.filter((r) => r.kind === 'bid' && r.size === '314 Ah');
      if (last && lastBids.length) {
        const lowest = d3.min(lastBids.filter((r) => r.date === d3.max(lastBids, (q) => q.date)), (r) => r.usd_kwh);
        legend.appendChild(el('span', 'note', `Latest market average ${fmtUsd1(last.v)}/kWh; lowest 314 Ah bid in the latest tender ${fmtUsd1(lowest)}/kWh.`));
      }
    }
  }

  function renderSystems() {
    const box = $('#sys-chart');
    try {
      const defs = [['AC 1-hour', 'ac_1h', '--plum'], ['AC 2-hour', 'ac_2h', '--teal'], ['AC 4-hour', 'ac_4h', '--indigo'], ['DC 2-hour', 'dc_2h', '--amber']];
      toggles($('#sys-toggles'), defs.map((d) => d[0]), defs.map((d) => css(d[2])), S.hidden.sys, renderSystems);
      rangeSeg('sysweekly', renderSystems);
      const w = weekly();
      const series = defs.filter((d) => !S.hidden.sys.has(d[0])).map(([name, key, col]) => ({ name, color: css(col), points: w.map((r) => ({ d: parse(r.date), v: +r[key], source: r.source })) }));
      timeChart(box, series, { fmt: fmtUsd0, rangeDays: S.range.sysweekly, height: 300 });
      srcLinks($('#sys-srcs'), w);
    } catch (e) { console.error(e); fail(box); }
    const tb = $('#system-chart');
    try {
      const rows = (D.systems || []).map((r) => ({ ...r, usd_kwh: +r.usd_kwh }));
      vBars(tb, rows, { label: 'period', value: 'usd_kwh', fmt: fmtUsd1, color: (r, i) => (i === rows.length - 1 ? css('--indigo') : css('--chart-muted')), tip: (t, r) => { tipNote(t, 'Source: ' + r.source); if (r.note) tipNote(t, r.note); } });
      srcLinks($('#system-srcs'), D.systems);
    } catch (e) { console.error(e); fail(tb); }
  }

  // ---------- raw materials: price map ----------
  // Each step lists [kind, key, display name, short description]; kind 'latest' = latest.json id, 'raw' = rawmats material.
  const FLOW = [
    { step: 'Mined and refined inputs', color: '--amber', items: [['latest', 'lithium', 'Lithium carbonate', 'China futures price, includes 13% VAT'], ['raw', 'Spodumene SC6', 'Spodumene', 'Lithium ore, 6% grade'], ['raw', 'Lithium hydroxide', 'Lithium hydroxide', 'Lithium salt, delivered Asia']] },
    { step: 'Cathode and anode', color: '--plum', items: [['raw', 'Iron phosphate', 'Iron phosphate', 'Raw material for the cathode'], ['latest', 'cathode', 'LFP cathode', 'Cathode powder, China'], ['raw', 'Graphite anode', 'Graphite anode', 'Artificial graphite, storage grade']] },
    { step: 'Other cell materials', color: '--teal', items: [['raw', 'LFP electrolyte', 'Electrolyte', 'Liquid inside LFP cells'], ['raw', 'Separator', 'Separator', 'Film between the electrodes'], ['raw', 'Copper foil', 'Copper foil', 'Carries current on the anode side'], ['raw', 'Aluminium foil', 'Aluminium foil', 'Carries current on the cathode side']] },
    { step: 'Cells', color: '--blue', items: [['latest', 'cell314', '314 Ah storage cell', 'China market average'], ['latest', 'cell587', '587 Ah storage cell', 'Latest tender bid'], ['ev', 0], ['ev', 1]] },
    { step: 'Packs and storage systems', color: '--indigo', items: [['latest', 'system', '4-hour AC storage system', 'China spot price, weekly (InfoLink)'], ['latest', 'system_award', '4-hour storage system', 'China tender awards, monthly average (TrendForce)'], ['latest', 'pack', 'Storage battery pack', 'Global average, yearly survey (BloombergNEF)']] },
  ];
  const CHART_OF = { lithium: 'lithium', cell314: 'cells', cell587: 'cells', evcell: 'cells', system: 'systems', system_award: 'systems' }; // only items with a price history on the site
  const UNIT_SHORT = { 'per tonne': '/t', 'per kWh': '/kWh', 'per m²': '/m²' };
  const numOf = (p) => (/\d/.test(p || '') ? Number(String(p).replace(/[^0-9.]/g, '')) : null);
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  // Age in days of an "as of" label such as "19 Oct", "21–24 Sep", "Feb 2026", "Jul", "2025".
  function dateFromAsof(asof, ref = new Date(istToday())) { // "19 Oct", "21–24 Sep", "Feb 2026", "Jul", "2025" → a date (end of the period)
    const t = String(asof || '');
    const yr = (t.match(/(20\d\d)/) || [])[1];
    const m = t.match(/(?:(\d{1,2})\s*(?:[–-]\s*(\d{1,2}))?\s+)?([A-Za-z]{3})[a-z]*/);
    let d;
    if (m && MON[m[3].toLowerCase()] != null) {
      const mo = MON[m[3].toLowerCase()], y = yr ? +yr : ref.getUTCFullYear();
      const day = m[2] || m[1];
      d = day ? new Date(Date.UTC(y, mo, +day)) : new Date(Date.UTC(y, mo + 1, 0));
      if (!yr && d > ref) d = new Date(Date.UTC(y - 1, d.getUTCMonth(), d.getUTCDate()));
    } else if (yr) d = new Date(Date.UTC(+yr, 11, 31));
    else return null;
    return d;
  }
  // Age in days of an "as of" label, counted from the last data update.
  function ageDays(asof) {
    const ref = D.meta ? parse(D.meta.updated) : new Date();
    const d = dateFromAsof(asof, ref); return d ? Math.round((ref - d) / 864e5) : 999;
  }
  // how often each source normally publishes (kept for the CSV and price map)
  const CADENCE_ID = { lithium: 'daily', cathode: 'weekly', cell314: 'weekly', cell587: 'irregular', evcell: 'weekly', pack: 'annual', system: 'weekly', system_award: 'monthly' };
  const CADENCE_RAW = { 'Lithium hydroxide': 'daily', Copper: 'daily', Aluminium: 'daily', 'Copper foil': 'irregular', 'Aluminium foil': 'irregular' };

  function allPrices() {
    const latest = Object.fromEntries((D.latest || []).map((r) => [r.id, r]));
    const raw = Object.fromEntries((D.rawmats || []).map((r) => [r.material, r]));
    const used = new Set();
    const steps = FLOW.map((f) => ({ ...f, rows: f.items.map(([kind, key, name, desc]) => {
      if (kind === 'ev') { const e = evRows()[key]; if (!e) return null; const L = latest.evcell || {}; return { key: 'ev' + key, cad: 'weekly', name: e.format + ' EV cell', desc: `About ${fmtUsd0(e.perCell)} a cell (${e.kwh.toFixed(2)} kWh), at TrendForce's EV-cell average`, price: fmtUsd1(e.usd_kwh), usd: e.usd_kwh, unit: 'per kWh', mat: 'cell_ev', asof: L.asof || e.asof, date: L.date, move: L.move || e.move, direction: L.direction || e.direction, source: e.source, url: e.url, chart: 'cells', step: f.step }; }
      const r = kind === 'latest' ? latest[key] : raw[key]; if (!r) return null; used.add(key);
      return { key, cad: kind === 'latest' ? CADENCE_ID[key] : (CADENCE_RAW[key] || 'weekly'), name, desc, price: r.price, usd: r.usd != null ? r.usd : numOf(r.price), unit: r.unit, mat: OUT_MAT[key], asof: r.asof, date: r.date, move: r.move, direction: r.direction, source: r.source, url: r.url, source2: r.source2, url2: r.url2, chart: CHART_OF[key] || null, step: f.step };
    }).filter(Boolean) }));
    // anything new in rawmats.json that the map does not know yet goes under "Other cell materials"
    (D.rawmats || []).filter((r) => !used.has(r.material)).forEach((r) => steps[2].rows.push({ name: r.material, desc: r.role, price: r.price, usd: r.usd, unit: r.unit, asof: r.asof, move: r.move, direction: r.direction, source: r.source, url: r.url, chart: null, step: steps[2].step }));
    return steps;
  }
  function renderMaterials() {
    const steps = allPrices();
    const ol = $('#price-flow'); ol.replaceChildren();
    steps.forEach((st, i) => {
      const li = el('li', 'step'); li.style.setProperty('--sc', css(st.color));
      const head = el('div', 'step-head'); head.append(el('span', 'num', String(i + 1)), el('h3', null, st.step));
      const grid = el('div', 'pcards');
      st.rows.forEach((r) => {
        const c = el('div', 'pcard');
        const pr = el('div', 'pp'); pr.append(el('span', 'v', r.price), el('span', 'u', UNIT_SHORT[r.unit] || (r.unit ? ' ' + r.unit : '')));
        const meta = el('div', 'pm');
        meta.append(document.createTextNode(r.asof + ' · '), link(r.source, r.url), document.createTextNode(' '), ageTag(r));
        c.append(el('div', 'pn', r.name), el('div', 'pd', r.desc || ''), pr);
        if (r.move) c.appendChild(el('span', 'chip' + dirClass(r.direction), r.move));
        { const o = r.mat && outlookEl(r.mat, 'olk'); if (o) c.appendChild(o); }
        c.appendChild(meta);
        if (r.chart) { const b = el('button', 'btn link small', 'See chart →'); b.type = 'button'; const step = { lithium: 'mining', cells: 'cells', systems: 'systems' }[r.chart]; b.addEventListener('click', () => go('chain/' + step)); c.appendChild(b); }
        grid.appendChild(c);
      });
      li.append(head, grid); ol.appendChild(li);
    });
    // table view
    const tb = $('#raw-table tbody'); tb.replaceChildren();
    steps.forEach((st) => st.rows.forEach((r) => {
      const tr = tb.insertRow();
      tr.insertCell().textContent = st.step;
      const it = tr.insertCell(); it.appendChild(el('span', 'item', r.name)); if (r.desc) it.appendChild(el('span', 'role', r.desc));
      const p = tr.insertCell(); p.className = 'num r'; p.textContent = r.price + (UNIT_SHORT[r.unit] || '');
      const a = tr.insertCell(); a.className = 'nowrap'; a.textContent = r.asof;
      tr.insertCell().appendChild(el('span', 'chip' + dirClass(r.direction), r.move || ''));
      const sc = tr.insertCell(); sc.appendChild(link(r.source, r.url)); if (r.source2) { sc.appendChild(document.createTextNode(' · ')); sc.appendChild(link(r.source2, r.url2)); }
    }));
  }
  function renderMaterialsPage() { (({ all: renderMaterials, cells: renderCells, systems: renderSystems })[S.sub] || renderMaterials)(); }

  // ---------- cost calculator ----------
  const CM = () => D.costmodel || {};
  const rawRow = (name) => (D.rawmats || []).find((r) => r.material === name) || {};
  const fmt2 = d3.format('$.2f');
  const fmtSigned = (v) => (v < 0 ? '−' : '+') + '$' + Math.abs(v).toFixed(1);
  const perT = (v) => fmtUsd0(v) + '/t', perK = (v) => fmtUsd1(v) + '/kWh';
  const fmtM = (v) => (Math.abs(v) >= 100 ? d3.format('$,.0f')(v) : d3.format('$,.1f')(v)) + 'M';
  const INPUTS = [
    { k: 'li', g: 'Cathode', label: 'Lithium carbonate (China spot)', min: 6000, max: 40000, step: 10, f: perT },
    { k: 'fe', g: 'Cathode', label: 'Iron phosphate', min: 800, max: 4500, step: 10, f: perT },
    { k: 'proc', g: 'Cathode', label: 'Cathode processing fee', min: 200, max: 3000, step: 10, f: perT },
    { k: 'gr', g: 'Anode, electrolyte, separator', label: 'Graphite anode', min: 1500, max: 7000, step: 10, f: perT },
    { k: 'el', g: 'Anode, electrolyte, separator', label: 'Electrolyte', min: 2000, max: 10000, step: 10, f: perT },
    { k: 'sep', g: 'Anode, electrolyte, separator', label: 'Separator', min: 0.08, max: 0.5, step: 0.005, f: (v) => fmt2(v) + '/m²' },
    { k: 'cu', g: 'Metals for the foils', label: 'Copper', min: 7000, max: 22000, step: 10, f: perT },
    { k: 'al', g: 'Metals for the foils', label: 'Aluminium', min: 1500, max: 5000, step: 10, f: perT },
    { k: 'ah', g: 'Making the cell', label: 'Cell size', min: 50, max: 340, step: 1, f: (v) => Math.round(v) + ' Ah', set: (v) => setAh(v) },
    { k: 'mfg', g: 'Making the cell', label: 'Manufacturing cost', min: 2, max: 14, step: 0.1, f: perK },
    { k: 'yld', g: 'Making the cell', label: 'Production yield', min: 85, max: 99.5, step: 0.5, f: (v) => v.toFixed(1) + '%' },
    { k: 'margin', g: 'Cell price and battery pack', label: 'Cell maker margin', min: -15, max: 20, step: 0.1, f: (v) => fmtSigned(v) + '/kWh' },
    { k: 'ros', g: 'Cell price and battery pack', label: 'Rest of the pack (BMS, high-voltage box, cooling, enclosure, assembly, margin)', min: 5, max: 80, step: 0.1, f: perK },
  ];
  const ADV = [
    { k: 'cath_kg', label: 'LFP cathode per kWh', min: 1.8, max: 2.6, step: 0.01, f: (v) => v.toFixed(2) + ' kg' },
    { k: 'an_kg', label: 'Graphite per kWh', min: 0.9, max: 1.5, step: 0.01, f: (v) => v.toFixed(2) + ' kg' },
    { k: 'el_kg', label: 'Electrolyte per kWh', min: 0.8, max: 1.5, step: 0.01, f: (v) => v.toFixed(2) + ' kg' },
    { k: 'sep_m2', label: 'Separator per kWh', min: 9, max: 18, step: 0.1, f: (v) => v.toFixed(1) + ' m²' },
    { k: 'cu_kg', label: 'Copper foil per kWh', min: 0.2, max: 0.5, step: 0.005, f: (v) => v.toFixed(3) + ' kg' },
    { k: 'al_kg', label: 'Aluminium foil per kWh', min: 0.15, max: 0.4, step: 0.005, f: (v) => v.toFixed(3) + ' kg' },
    { k: 'cu_fee', label: 'Copper foil processing fee', min: 1000, max: 6000, step: 10, f: perT },
    { k: 'al_fee', label: 'Aluminium foil processing fee', min: 500, max: 4000, step: 10, f: perT },
    { k: 'aux', label: 'Other cell materials (binders, carbon, solvent)', min: 0.5, max: 4, step: 0.1, f: perK },
    { k: 'struct', label: 'Cell case and parts', min: 1, max: 8, step: 0.1, f: perK },
    { k: 'ratio', label: 'kWh of cells per kWh of pack', min: 0.95, max: 1.2, step: 0.01, f: (v) => v.toFixed(2) },
  ];
  const INDIA = [
    { k: 'freight', label: 'Freight and insurance for cells to India', min: 0, max: 15, step: 0.1, f: perK },
    { k: 'bcd', label: 'Basic customs duty', min: 0, max: 40, step: 0.5, f: (v) => v.toFixed(1) + '%' },
  ];
  const SPECS = [...INPUTS, ...ADV, ...INDIA];
  const SENS = ['li', 'fe', 'proc', 'gr', 'el', 'sep', 'cu', 'al', 'mfg'];
  const OTH = ['fe', 'gr', 'el', 'sep', 'al'];
  const othPct = () => Math.round(d3.mean(OTH, (k) => (S.calc[k] / S.calcBase[k] - 1) * 100));
  const SIMPLE = [
    INPUTS[0],
    INPUTS[6],
    { k: 'oth', label: 'All other materials (iron phosphate, graphite, electrolyte, separator, aluminium)', min: -30, max: 30, step: 1, base: 0, f: (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v) + '%', get: othPct, set: (v) => OTH.forEach((k) => { S.calc[k] = +(S.calcBase[k] * (1 + v / 100)).toFixed(3); }) },
  ];
  const SIMPLE_SCEN = ['latest', 'lp0', 'lp1', 'metals'];
  const GROUPS = [
    ['Lithium', '--amber', ['li']],
    ['Iron phosphate, cathode processing, graphite', '--plum', ['fe', 'proc', 'gr']],
    ['Electrolyte and separator', '--blue', ['el', 'sep']],
    ['Copper and aluminium foils', '--orange', ['cu', 'al']],
    ['Cell case, other materials, manufacturing, yield loss', '--muted', ['aux', 'struct', 'loss', 'mfg']],
  ];
  const r1 = (v) => Math.round(v * 10) / 10;
  // automotive cells: case/parts and part of manufacturing are per cell, so they scale with how many cells make a kWh
  const AU = () => CM().auto || {};
  const ahFactor = (ah, share) => (1 - share) + share * ((AU().ref_ah || 314) / Math.max(20, ah));
  function setAh(v) {
    const a = AU(); const old = S.calc.ah || a.default_ah || 280; const nv = v || S.calcBase.ah;
    S.calc.struct = +(S.calc.struct * ahFactor(nv, a.case_per_cell_share ?? 0.7) / ahFactor(old, a.case_per_cell_share ?? 0.7)).toFixed(4);
    S.calc.mfg = +(S.calc.mfg * ahFactor(nv, a.mfg_per_cell_share ?? 0.5) / ahFactor(old, a.mfg_per_cell_share ?? 0.5)).toFixed(4);
    S.calc.ah = nv;
  }
  const evMarket = () => { const e = [...((D.evcells || {}).series || [])].sort((a, b) => d3.ascending(a.date, b.date)).pop() || {}; return { v: +e.usd_kwh, date: e.date, src: e.source || 'TrendForce', url: e.url }; };
  // pack calculator's heavy e-truck preset: what the rest of the pack adds per kWh
  function restOfPack() {
    try {
      const pm = D.packmodel || {}; const pr = (pm.presets || []).find((x) => x.id === 'truck') || {};
      const d = { ...(pm.defaults || {}), ...((pm.profiles || {})[pr.profile] || {}) };
      const r = packCalc({ kwh: pr.kwh || 450, v: pr.v || 691, cell: 'ev', ah: pr.ah || 324, p: null, d });
      return { v: r.nonCell, kwh: r.kwh, ah: r.cell.ah };
    } catch (e) { return { v: 36 }; }
  }
  function calcBaseEV() {
    const a = AU(); const b = calcBase();
    b.proc = (b.proc || 0) + (a.cathode_premium_usd_t || 0);
    if (a.graphite_usd_t) b.gr = a.graphite_usd_t;
    b.ah = a.default_ah || 280;
    b.struct = +(b.struct * ahFactor(b.ah, a.case_per_cell_share ?? 0.7)).toFixed(4);
    b.mfg = +(b.mfg * ahFactor(b.ah, a.mfg_per_cell_share ?? 0.5)).toFixed(4);
    b.bcd = a.bcd_pct ?? 5; b.ratio = 1; b.freight = ((D.landed || {}).freight_usd_kwh || {}).cells ?? 1;
    b.kwh = a.fleet_kwh || 450; b.nveh = a.fleet_n || 100; delete b.mwh;
    const m = evMarket(); b.margin = +(m.v - cellCost(b).total).toFixed(4);
    b.ros = r1(restOfPack().v);
    return b;
  }

  function cellCost(s) {
    const cm = CM(); const lc = cm.lc_per_t_lfp || 0.24, fe = cm.fepo4_per_t_lfp || 0.96;
    const m = (usdT, kg) => (usdT * kg) / 1000 / VAT;
    const parts = [
      ['li', 'Lithium carbonate (in cathode)', '--amber', m(s.li * lc, s.cath_kg)],
      ['fe', 'Iron phosphate (in cathode)', '--plum', m(s.fe * fe, s.cath_kg)],
      ['proc', 'Cathode processing', '--magenta', m(s.proc, s.cath_kg)],
      ['gr', 'Graphite anode', '--slate', m(s.gr, s.an_kg)],
      ['el', 'Electrolyte', '--blue', m(s.el, s.el_kg)],
      ['sep', 'Separator', '--teal', (s.sep * s.sep_m2) / VAT],
      ['cu', 'Copper foil', '--orange', ((s.cu + s.cu_fee / VAT) * s.cu_kg) / 1000],
      ['al', 'Aluminium foil', '--indigo', ((s.al + s.al_fee / VAT) * s.al_kg) / 1000],
      ['aux', 'Other cell materials', '--chart-muted', s.aux],
      ['struct', 'Cell case and parts', '--green', s.struct],
    ];
    const mat = d3.sum(parts, (p) => p[3]);
    parts.push(['loss', 'Yield loss', '--rose', mat * (100 / s.yld - 1)]);
    parts.push(['mfg', 'Manufacturing', '--muted', s.mfg]);
    return { parts: parts.map(([k, label, color, v]) => ({ k, label, color, v })), total: d3.sum(parts, (p) => p[3]) };
  }

  function calcBase() {
    const cm = CM(); const w = weekly(); const last = w[w.length - 1];
    const sp = spotPts(); const li = sp[sp.length - 1];
    const b = {
      li: li ? li.v : last.lithium_usd_t, fe: rawRow('Iron phosphate').usd, proc: cm.cathode_processing_usd_t, gr: rawRow('Graphite anode').usd, el: rawRow('LFP electrolyte').usd, sep: rawRow('Separator').usd, cu: rawRow('Copper').usd, al: rawRow('Aluminium').usd,
      mfg: cm.mfg_usd_kwh, yld: cm.yield_pct, cath_kg: cm.cathode_kg, an_kg: cm.anode_kg, el_kg: cm.electrolyte_kg, sep_m2: cm.separator_m2, cu_kg: cm.cu_foil_kg, al_kg: cm.al_foil_kg,
      cu_fee: cm.cu_foil_fee_usd_t, al_fee: cm.al_foil_fee_usd_t, aux: cm.aux_usd_kwh, struct: cm.structural_usd_kwh, ratio: 1,
      freight: 0, bcd: cm.bcd_pct, rebate: 0, mwh: 100,
    };
    b.margin = last.cell314 - cellCost(b).total;
    b.ros = r1(last.ac_4h - last.cell314);
    return b;
  }
  function calcHints() {
    const cm = CM(); const w = weekly(); const last = w[w.length - 1]; const sp = spotPts(); const li = sp[sp.length - 1];
    const note = (i) => (cm.notes || [])[i] || {};
    const raw = (name) => { const r = rawRow(name); return [`Latest ${r.price} · ${r.source}, ${r.asof}`, r.url]; };
    const auN = (w) => (AU().notes || []).find((n) => n.what === w);
    return {
      li: [`Latest ${fmtUsd0(li.v)}/t · ${li.source}, ${shortDay(li.d)}`, li.url],
      fe: raw('Iron phosphate'), el: raw('LFP electrolyte'), sep: raw('Separator'), cu: raw('Copper'), al: raw('Aluminium'),
      mfg: ['SMM cell cost model assumption', note(4).url], yld: ['SMM cell cost model assumption', note(4).url],
      margin: [`Set so the cell price matches TrendForce's EV cell average, ${fmtUsd1(evMarket().v)}/kWh (${evMarket().date ? shortDay(parse(evMarket().date)) : ''})`, evMarket().url],
      ros: [`Battery pack calculator, heavy e-truck pack (${Math.round(restOfPack().kwh || 450)} kWh, ${restOfPack().ah || 324} Ah cells); modelled`, null],
      proc: ['SMM storage-grade fee plus the EV-grade cathode premium (Mysteel, Oct 2026)', (auN('EV-grade cathode') || {}).url],
      gr: ['Mid-grade artificial graphite, TrendForce average, 7 Aug 2026', (auN('EV-grade graphite') || {}).url],
      ah: ['Smaller cells mean more cells per kWh: the case, parts and part of manufacturing scale with it', null],
      freight: [`About US$1/kWh by sea from China (${((D.landed || {}).freight_usd_kwh || {}).source || 'freight guide'}); add your own quote`, ((D.landed || {}).freight_usd_kwh || {}).url || null], bcd: ['5% for cells used to make EV packs (Notification 45/2025, S.No. 321)', (auN('India import duty') || {}).url],
    };
  }
  function hashParams() {
    const q = (location.hash.split('?')[1] || ''); const out = {};
    new URLSearchParams(q).forEach((v, k) => { if ((k in (S.calcBase || {})) && v !== '' && isFinite(+v)) out[k] = +v; });
    return out;
  }
  function syncHash() {
    if (S.tab !== 'calculator') return;
    const q = [...Object.keys(S.calcBase).filter((k) => Math.abs(S.calc[k] - S.calcBase[k]) > 1e-9).map((k) => `${k}=${+S.calc[k].toFixed(4)}`), ...(S.calcMode === 'detail' ? ['mode=detail'] : [])].join('&');
    try { history.replaceState(null, '', '#calculator' + (q ? '?' + q : '')); } catch (e) { /* ignore */ }
  }
  function calcField(spec, hints, prefix = 'ci') {
    const b = spec.base != null ? spec.base : S.calcBase[spec.k];
    const f = el('div', 'field'); f.dataset.k = spec.k;
    const id = prefix + '-' + spec.k; const lab = el('label'); lab.htmlFor = id;
    const name = el('span', 'nm', spec.label); const out = el('output'); out.id = id + '-out';
    const rs = el('button', 'reset-one', '↺'); rs.type = 'button'; rs.title = 'Back to the latest value'; rs.setAttribute('aria-label', 'Reset ' + spec.label);
    rs.addEventListener('click', (e) => { e.preventDefault(); if (spec.set) spec.set(spec.base != null ? spec.base : S.calcBase[spec.k]); else S.calc[spec.k] = S.calcBase[spec.k]; S.scen = null; renderCalc(); });
    const right = el('span', 'val'); right.append(out, rs);
    lab.append(name, right);
    const inp = el('input'); inp.type = 'range'; inp.id = id;
    inp.min = String(b > 0 ? Math.min(spec.min, b * 0.5) : spec.min); inp.max = String(b > 0 ? Math.max(spec.max, b * 1.6) : spec.max); inp.step = String(spec.step);
    inp.addEventListener('input', () => { if (spec.set) spec.set(+inp.value); else S.calc[spec.k] = +inp.value; S.scen = null; renderCalc(); });
    f.append(lab, inp);
    const h = hints[spec.k];
    if (h) { const hint = el('div', 'hint'); if (h[1]) hint.appendChild(link(h[0], h[1])); else hint.textContent = h[0]; f.appendChild(hint); }
    return f;
  }
  function buildCalc() {
    const hints = calcHints();
    const box = $('#calc-inputs'); box.replaceChildren();
    const head = el('div', 'panel-head'); head.appendChild(el('h2', null, 'Inputs')); box.appendChild(head);
    box.appendChild(el('p', 'sub', 'Each slider starts at the latest public price; the link under it is the source. ↺ puts one back.'));
    let grp;
    INPUTS.forEach((spec) => { if (spec.g !== grp) { grp = spec.g; box.appendChild(el('h3', 'grp', grp)); } box.appendChild(calcField(spec, hints)); });
    const adv = el('details', 'adv'); adv.appendChild(el('summary', null, 'Advanced: quantities per kWh, foil fees, cell parts'));
    ADV.forEach((spec) => adv.appendChild(calcField(spec, hints)));
    box.appendChild(adv);
    const ib = $('#calc-india-in'); ib.replaceChildren();
    INDIA.forEach((spec) => ib.appendChild(calcField(spec, hints)));
    const rl = el('label', 'check'); const cb = el('input'); cb.type = 'checkbox'; cb.id = 'calc-rebate';
    cb.addEventListener('change', () => { S.calc.rebate = cb.checked ? (CM().export_rebate_pct || 6) : 0; S.scen = null; renderCalc(); });
    rl.append(cb, document.createTextNode(` China ends its ${CM().export_rebate_pct || 6}% battery export rebate (due 1 Jan 2027), passed on in full on the cells`));
    ib.appendChild(rl);
    [['#calc-kwh', 'kwh'], ['#cs-kwh', 'kwh'], ['#calc-n', 'nveh'], ['#cs-n', 'nveh']].forEach(([q, k]) => $(q).addEventListener('input', (e) => { const v = +e.target.value; if (v > 0) { S.calc[k] = v; renderCalc(); } }));
    const csi = $('#cs-inputs'); csi.replaceChildren();
    const sh = { ...hints, oth: ['Moves all of them together from today\'s prices', null] };
    SIMPLE.forEach((spec) => csi.appendChild(calcField(spec, sh, 'cs')));
    $('#cs-india').addEventListener('change', (e) => { S.calcIndia = e.target.checked; renderCalc(); });
    $('#cs-to-detail').addEventListener('click', () => { S.calcMode = 'detail'; renderCalc(); window.scrollTo({ top: 0 }); });
    $$('#calc-mode button').forEach((x) => x.addEventListener('click', () => { S.calcMode = x.dataset.mode; renderCalc(); }));
    // scenarios
    const b = S.calcBase, cm = CM();
    const gs = (D.forecasts || []).find((f) => /Goldman/.test(f.who) && /2027/.test(f.period));
    const scen = [
      ['latest', 'Today\'s prices', {}],
      ...(cm.lithium_points || []).map((p, i) => ['lp' + i, `Lithium at ${p.label} (${fmtUsd0(p.usd_t)})`, { li: p.usd_t }]),
      ...(gs ? [['gs', `Lithium at Goldman's 2027 view (${fmtUsd0(gs.low)})`, { li: gs.low }]] : []),
      ['metals', 'Copper and aluminium +20%', { cu: Math.round(b.cu * 1.2), al: Math.round(b.al * 1.2) }],
      ['cheap', 'All materials −10%', Object.fromEntries(['li', 'fe', 'gr', 'el', 'sep', 'cu', 'al'].map((k) => [k, +(b[k] * 0.9).toFixed(3)]))],
      ['rebate', 'China export rebate ends', { rebate: cm.export_rebate_pct || 6 }],
    ];
    const sc = $('#calc-scen'); sc.replaceChildren();
    scen.forEach(([id, lab, ch]) => {
      const btn = el('button', null, lab); btn.type = 'button'; btn.dataset.id = id; btn.style.setProperty('--cc', css('--teal'));
      btn.addEventListener('click', () => { S.calc = { ...S.calcBase, kwh: S.calc.kwh, nveh: S.calc.nveh, freight: S.calc.freight, ...ch }; S.scen = id; renderCalc(); if (id === 'rebate') $('#calc-india-box').open = true; });
      sc.appendChild(btn);
    });
    $('#calc-reset').addEventListener('click', () => { S.calc = { ...S.calcBase }; S.scen = 'latest'; renderCalc(); });
    $('#calc-share').addEventListener('click', () => {
      syncHash(); const url = location.href; const msg = $('#calc-share-msg');
      const done = () => { msg.textContent = 'Link copied. Anyone who opens it sees this scenario.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { msg.textContent = 'Copy this link: ' + url; });
      else msg.textContent = 'Copy this link: ' + url;
    });
    // method notes
    const ul = $('#calc-method'); ul.replaceChildren();
    const li0 = el('li'); li0.append(el('b', null, 'Formula. '), document.createTextNode('Cell cost = (materials + cell case) ÷ yield + manufacturing. Cell price = cell cost + maker margin. Pack = cell price × kWh of cells per kWh of pack + rest of the pack. China prices include 13% VAT and the model removes it; copper and aluminium are international prices without VAT. Figures are per kWh of cell or pack, in US$. The model starts from SMM\u2019s 314 Ah storage-cell cost model and changes the cathode grade, the graphite grade and the cell size for an automotive cell; the notes below say how.'));
    ul.appendChild(li0);
    [...(cm.notes || []).filter((n) => !/storage system|India import duty/i.test(n.what)), ...(AU().notes || [])].forEach((n) => {
      const li = el('li'); li.append(el('b', null, n.what + '. '), document.createTextNode(n.text + ' '));
      if (n.url) li.appendChild(link(n.source, n.url)); if (n.source2) { li.appendChild(document.createTextNode(' · ')); li.appendChild(link(n.source2, n.url2)); }
      ul.appendChild(li);
    });
  }
  function stackBar(box, parts, total, fmt) {
    box.replaceChildren();
    parts.filter((p) => p.v > 0).forEach((p) => {
      const s = el('span'); s.style.width = (p.v / total * 100) + '%'; s.style.background = css(p.color);
      if (fmt) { s.title = `${p.label}: ${fmt(p.v)}/kWh`; s.setAttribute('role', 'img'); s.setAttribute('aria-label', s.title); }
      s.addEventListener('pointermove', (ev) => showTip(ev, (t) => tipRow(t, css(p.color), p.label, `${fmt ? fmt(p.v) : fmtUsd1(p.v)}/kWh · ${(p.v / total * 100).toFixed(0)}%`)));
      s.addEventListener('pointerleave', onLeave(hideTip)); s.addEventListener('pointerdown', (ev) => showTip(ev, (t) => tipRow(t, css(p.color), p.label, `${fmt ? fmt(p.v) : fmtUsd1(p.v)}/kWh · ${(p.v / total * 100).toFixed(0)}%`)));
      box.appendChild(s);
    });
  }
  function legendList(box, parts, total) {
    box.replaceChildren();
    parts.forEach((p) => {
      const r = el('div', 'li'); const sw = el('span', 'sw'); sw.style.background = css(p.color);
      r.append(sw, el('span', 'lb', p.label), el('b', null, fmtUsd1(p.v)), el('span', 'pc', (p.v / total * 100).toFixed(0) + '%'));
      box.appendChild(r);
    });
  }
  function kpi(box, k, v, d, cls) {
    const c = el('div', 'kpi' + (cls ? ' ' + cls : '')); c.append(el('span', 'k', k), el('span', 'v', v));
    if (d) c.appendChild(el('span', 'd' + (d[1] == null ? '' : d[1] < -0.05 ? ' is-down' : d[1] > 0.05 ? ' is-up' : ''), d[0]));
    box.appendChild(c);
  }
  function sweepChart(box, s, market) {
    box.replaceChildren();
    const W = box.clientWidth || 600, H = 270;
    const x0 = Math.min(6000, s.li * 0.6), x1 = Math.max(40000, s.li * 1.3);
    const xs = d3.range(x0, x1 + 1, (x1 - x0) / 80);
    const pts = xs.map((x) => ({ x, v: cellCost({ ...s, li: x }).total }));
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
    const vmin = Math.min(d3.min(pts, (p) => p.v), market), vmax = Math.max(d3.max(pts, (p) => p.v), market);
    const yS = d3.scaleLinear([vmin * 0.92, vmax * 1.05], [H - 30, 12]).nice();
    const ticks = yS.ticks(5); const left = measure(svg, ticks.map(fmtUsd0)) + 12;
    const xS = d3.scaleLinear([x0, x1], [left, W - 12]);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(yS).tickValues(ticks).tickFormat(fmtUsd0).tickSize(-(W - left - 12))).call(axisStyle);
    svg.append('g').attr('transform', `translate(0,${H - 30})`).call(d3.axisBottom(xS).ticks(Math.max(3, Math.floor((W - left) / 80))).tickFormat((d) => '$' + d / 1000 + 'k').tickSize(0).tickPadding(10)).call(axisStyle);
    // squeeze zone: cost above market
    const over = pts.filter((p) => p.v >= market);
    if (over.length > 1) svg.append('path').datum(over).attr('fill', css('--bad')).attr('fill-opacity', 0.1).attr('d', d3.area().x((p) => xS(p.x)).y0(yS(market)).y1((p) => yS(p.v)));
    svg.append('line').attr('x1', left).attr('x2', W - 12).attr('y1', yS(market)).attr('y2', yS(market)).attr('stroke', css('--blue')).attr('stroke-width', 1.5).attr('stroke-dasharray', '5 4');
    svg.append('text').attr('x', left + 6).attr('y', yS(market) - 6).attr('font-size', 12).attr('font-weight', 600).attr('fill', css('--blue')).text(`Market cell price ${fmtUsd1(market)}`);
    svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css('--teal')).attr('stroke-width', 2.2).attr('d', d3.line().x((p) => xS(p.x)).y((p) => yS(p.v)));
    const now = cellCost(s).total;
    svg.append('circle').attr('cx', xS(s.li)).attr('cy', yS(now)).attr('r', 5).attr('fill', css('--teal')).attr('stroke', css('--panel')).attr('stroke-width', 2);
    const nowLab = `Now ${fmtUsd0(s.li)}/t → ${fmtUsd1(now)}`;
    const nlw = measure(svg, [nowLab]);
    svg.append('text').attr('x', Math.min(xS(s.li) + 8, W - 12 - nlw)).attr('y', yS(now) + 18).attr('font-size', 12).attr('font-weight', 600).attr('fill', css('--teal')).text(nowLab);
    const slope = (cellCost({ ...s, li: s.li + 1000 }).total - now) / 1000;
    const be = s.li + (market - now) / slope;
    if (be > x0 && be < x1) {
      svg.append('line').attr('x1', xS(be)).attr('x2', xS(be)).attr('y1', yS(market)).attr('y2', H - 30).attr('stroke', css('--bad')).attr('stroke-dasharray', '3 3');
      const bl = `Break-even ${fmtUsd0(Math.round(be / 10) * 10)}/t`; const bw = measure(svg, [bl]);
      svg.append('text').attr('x', Math.min(xS(be) + 6, W - 12 - bw)).attr('y', H - 38).attr('font-size', 12).attr('font-weight', 600).attr('fill', css('--bad')).text(bl);
    }
    const rule = svg.append('line').attr('y1', 12).attr('y2', H - 30).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3').attr('opacity', 0);
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', W - left - 12).attr('height', H - 30).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => { const [mx] = d3.pointer(ev); const x = xS.invert(mx); const v = cellCost({ ...s, li: x }).total; rule.attr('x1', mx).attr('x2', mx).attr('opacity', 1);
        showTip(ev, (t) => { tipRow(t, css('--amber'), 'Lithium carbonate', fmtUsd0(x) + '/t'); tipRow(t, css('--teal'), 'Modelled cell cost', fmtUsd1(v) + '/kWh'); tipRow(t, css('--blue'), 'Margin at market price', fmtSigned(market - v)); }); })
      .on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hideTip(); }));
    return { be, slope, now };
  }

  function renderCalc() {
    const kp = $('#calc-kpis');
    if (!D.costmodel || !weekly().length || !(D.rawmats || []).length) { fail(kp, 'Cost data failed to load'); return; }
    if (!S.calcBase) {
      S.calcBase = calcBaseEV();
      S.calc = { ...S.calcBase, ...hashParams() };
      S.scen = Object.keys(hashParams()).length ? null : 'latest';
      S.calcMode = /[?&]mode=detail/.test(location.hash) ? 'detail' : 'simple';
      S.calcIndia = false;
      buildCalc();
    }
    const s = S.calc, b = S.calcBase, w = weekly(), last = w[w.length - 1];
    // sync inputs
    const syncField = (spec, prefix) => {
      const inp = $(`#${prefix}-${spec.k}`); if (!inp) return;
      const v = spec.get ? spec.get() : s[spec.k], v0 = spec.base != null ? spec.base : b[spec.k];
      inp.value = v; $(`#${prefix}-${spec.k}-out`).textContent = spec.f(v);
      inp.closest('.field').classList.toggle('changed', Math.abs(v - v0) > 1e-9);
    };
    SPECS.forEach((spec) => syncField(spec, 'ci'));
    SIMPLE.forEach((spec) => syncField(spec, 'cs'));
    const simple = S.calcMode !== 'detail';
    $('#calc-simple').hidden = !simple; $('#calc-detail').hidden = simple;
    $$('#calc-mode button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.mode === S.calcMode)));
    $$('#calc-scen button').forEach((x) => { x.hidden = simple && !SIMPLE_SCEN.includes(x.dataset.id); });
    $('#cs-india').checked = !!S.calcIndia;
    [['#cs-kwh', 'kwh'], ['#calc-kwh', 'kwh'], ['#cs-n', 'nveh'], ['#calc-n', 'nveh']].forEach(([q, k]) => { if (+$(q).value !== s[k] && document.activeElement !== $(q)) $(q).value = s[k]; });
    $('#calc-rebate').checked = s.rebate > 0;
    $$('#calc-scen button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.id === S.scen)));

    const c = cellCost(s), c0 = cellCost(b);
    const em = evMarket(); const market = em.v, mDate = em.date ? shortDay(parse(em.date)) : '';
    const price = c.total + s.margin;
    const sysP = price * s.ratio + s.ros;
    const fx = ((D.markets || {}).fx || {}).usd_inr || 0; const fleetKwh = s.kwh * s.nveh;
    const lakh = (usd) => (fx ? `₹${d3.format(',.1f')(usd * fx / 1e5)} lakh` : '');
    // KPIs
    kp.replaceChildren();
    const dc = c.total - c0.total;
    kpi(kp, 'Modelled cell cost', fmtUsd1(c.total), Math.abs(dc) < 0.05 ? ['At the latest prices', null] : [`${fmtSigned(dc)} (${pctS(dc / c0.total * 100)}) vs latest prices`, dc], 'main');
    const mm = market - c.total;
    kpi(kp, `Market EV cell price (${em.src}, ${mDate})`, fmtUsd1(market), [mm >= 0 ? `At this price makers earn ${fmtUsd1(mm)} (${(mm / market * 100).toFixed(0)}%) over the modelled cost` : `At this price makers lose ${fmtUsd1(-mm)} (${(-mm / market * 100).toFixed(0)}%) against the modelled cost`, -mm]);
    kpi(kp, 'Cell price in this scenario', fmtUsd1(price), [`Cost ${fmtSigned(s.margin)} margin · ` + (Math.abs(price - market) < 0.05 ? 'matches the market' : `${pctS((price / market - 1) * 100)} vs market`), Math.abs(price - market) < 0.05 ? null : price - market]);
    stackBar($('#calc-stack'), c.parts, c.total);
    legendList($('#calc-legend'), c.parts, c.total);
    // pack + fleet
    const M = (v) => fmtM(v * fleetKwh / 1e6);
    const sysBox = $('#calc-sys'); sysBox.replaceChildren();
    const sysParts = [
      { label: 'Cells at cost', color: '--teal', v: c.total * s.ratio },
      { label: 'Cell maker margin', color: '--green', v: Math.max(0, s.margin) * s.ratio },
      { label: 'Rest of the pack', color: '--indigo', v: s.ros },
    ];
    const sk = el('div', 'kpis'); sysBox.appendChild(sk);
    const sys0b = (cellCost(b).total + b.margin) * b.ratio + b.ros; const ds = sysP - sys0b;
    kpi(sk, `Battery pack, China-built`, fmtUsd1(sysP), Math.abs(ds) < 0.05 ? [`${lakh(sysP * s.kwh)} for a ${d3.format(',')(s.kwh)} kWh pack`, null] : [`${fmtSigned(ds)} (${pctS(ds / sys0b * 100)}) vs today · ${lakh(sysP * s.kwh)} a pack`, ds], 'main');
    kpi(sk, `Cells for ${d3.format(',')(s.nveh)} vehicles`, M(price * s.ratio), [`${d3.format(',.1f')(fleetKwh / 1000)} MWh at ${fmtUsd1(price * s.ratio)}/kWh`, null]);
    kpi(sk, `Packs for ${d3.format(',')(s.nveh)} vehicles`, M(sysP), [`Excludes freight, duty and fitting to the vehicle`, null]);
    const sb = el('div', 'stackbar'); sysBox.appendChild(sb); stackBar(sb, sysParts, d3.sum(sysParts, (p) => p.v));
    const sl = el('div', 'legend'); sysBox.appendChild(sl); legendList(sl, sysParts, d3.sum(sysParts, (p) => p.v));
    if (s.margin < 0) sysBox.appendChild(el('p', 'sub', `The margin is negative: cells sell ${fmtUsd1(-s.margin)}/kWh below modelled cost.`));
    const pl = el('button', 'btn link', 'Build the pack part by part in the battery pack calculator →'); pl.type = 'button'; pl.addEventListener('click', () => { go('bid'); focusOn('#pack-calc'); }); sysBox.appendChild(pl);
    // India: cells imported to build EV packs
    const cm = CM();
    const reb = price * s.ratio * s.rebate / 100, cif = price * s.ratio + reb + s.freight, bcd = cif * s.bcd / 100, sws = bcd * (cm.sws_pct_of_bcd ?? 10) / 100, landed = cif + bcd + sws;
    const packIn = landed + s.ros;
    const ib = $('#calc-india'); ib.replaceChildren();
    const ik = el('div', 'kpis'); ib.appendChild(ik);
    kpi(ik, 'Cells landed in India, before GST', fmtUsd1(landed), [`${pctS((landed / (price * s.ratio) - 1) * 100)} on the China cell price${fx ? ` · ₹${d3.format(',')(Math.round(landed * fx))}/kWh` : ''}`, null], 'main');
    kpi(ik, 'Pack built in India with these cells', fmtUsd1(packIn), [`${lakh(packIn * s.kwh)} a pack, with the rest of the pack at China cost`, null]);
    kpi(ik, `For ${d3.format(',')(s.nveh)} vehicles`, M(packIn), [`Of which cell duty ${M(bcd + sws)}`, null]);
    const iParts = [
      { label: 'China cell price', color: '--teal', v: price * s.ratio },
      { label: 'Export rebate passed on', color: '--plum', v: reb },
      { label: 'Freight and insurance', color: '--slate', v: s.freight },
      { label: 'Customs duty + surcharge', color: '--rose', v: bcd + sws },
    ].filter((p) => p.v > 0);
    const ibar = el('div', 'stackbar'); ib.appendChild(ibar); stackBar(ibar, iParts, landed);
    const il = el('div', 'legend'); ib.appendChild(il); legendList(il, iParts, landed);
    // sensitivity
    const tb = $('#calc-tornado');
    try {
      const rows = SENS.map((k) => { const spec = SPECS.find((x) => x.k === k); const up = cellCost({ ...s, [k]: s[k] * 1.2 }).total - c.total; return { k, label: spec.label, d: up, from: spec.f(s[k]), to: spec.f(s[k] * 1.2), color: (c.parts.find((p) => p.k === k) || {}).color || '--slate' }; }).sort((a, b2) => b2.d - a.d);
      hBars(tb, rows, { label: 'label', value: 'd', fmt: (v) => '+' + fmtUsd1(v), color: (r) => css(r.color), tip: (t, r) => tipNote(t, `${r.from} → ${r.to}; cell cost +${(r.d / c.total * 100).toFixed(1)}%`) });
    } catch (e) { console.error(e); fail(tb); }
    // lithium sweep
    const sw = $('#calc-sweep');
    try {
      const r = sweepChart(sw, s, market);
      const per = `Each $1,000/t on lithium carbonate moves cell cost by about ${fmtUsd1(r.slope * 1000)}/kWh.`;
      $('#calc-sweep-sub').textContent = r.now <= market
        ? `At today's market price of ${fmtUsd1(market)}/kWh, the modelled cost reaches the price if lithium carbonate rises to about ${fmtUsd0(Math.round(r.be / 10) * 10)}/t (${pctS((r.be / s.li - 1) * 100)} from the slider). ${per}`
        : `At these inputs the modelled cost is already above today's market price of ${fmtUsd1(market)}/kWh; lithium would need to fall to about ${fmtUsd0(Math.round(r.be / 10) * 10)}/t for makers to break even. ${per}`;
    } catch (e) { console.error(e); fail(sw); }
    // simple results
    const csk = $('#cs-kpis'); csk.replaceChildren();
    const chg = (v, v0, unit = '') => (Math.abs(v - v0) < 0.05 ? ['Today\'s prices', null] : [`${fmtSigned(v - v0)}${unit} (${pctS((v / v0 - 1) * 100)}) vs today`, v - v0]);
    const sys0 = (c0.total + b.margin) * b.ratio + b.ros;
    kpi(csk, 'Cell: cost to make', perK(c.total), chg(c.total, c0.total), 'main');
    kpi(csk, 'Cell: price to buyers', perK(price), [`Cost plus today's maker margin of ${fmtUsd1(s.margin)}`, null]);
    const landC = (cellP) => (cellP * s.ratio * (1 + s.rebate / 100) + s.freight) * (1 + (s.bcd / 100) * (1 + (cm.sws_pct_of_bcd ?? 10) / 100)) + s.ros;
    const packV = S.calcIndia ? landC(price) : sysP, pack0 = S.calcIndia ? landC(c0.total + b.margin) : sys0;
    kpi(csk, `${d3.format(',')(s.kwh)} kWh pack${S.calcIndia ? ', built in India' : ''}`, perK(packV), Math.abs(packV - pack0) < 0.05 ? [`${lakh(packV * s.kwh)} a pack${S.calcIndia ? ' · imported cells with duty, before GST' : ' · China-built'}`, null] : [`${fmtSigned(packV - pack0)}/kWh (${pctS((packV / pack0 - 1) * 100)}) vs today · ${lakh(packV * s.kwh)} a pack`, packV - pack0]);
    kpi(csk, `Packs for ${d3.format(',')(s.nveh)} vehicles`, fmtM(packV * fleetKwh / 1e6), Math.abs(packV - pack0) < 0.05 ? [`${d3.format(',.1f')(fleetKwh / 1000)} MWh in all`, null] : [`${fmtSigned((packV - pack0) * fleetKwh / 1e6)}M vs today`, packV - pack0]);
    const gparts = GROUPS.map(([label, color, keys]) => ({ label, color, v: d3.sum(c.parts.filter((p) => keys.includes(p.k)), (p) => p.v) }));
    stackBar($('#cs-stack'), gparts, c.total); legendList($('#cs-legend'), gparts, c.total);
    const swR = { slope: (cellCost({ ...s, li: s.li + 1000 }).total - c.total) / 1000 };
    const be = s.li + (market - c.total) / swR.slope;
    const ins = $('#cs-insight'); ins.replaceChildren();
    ins.append(el('b', null, 'Lithium is ' + (c.parts[0].v / c.total * 100).toFixed(0) + '% of cell cost. '), document.createTextNode(`Every $1,000/t on lithium carbonate adds about ${fmtUsd1(swR.slope * 1000)}/kWh to a cell. ` + (c.total <= market ? `Cell makers keep about ${fmtUsd1(market - c.total)}/kWh at today's market price, so lithium would have to reach about ${fmtUsd0(Math.round(be / 100) * 100)}/t before they sell at cost.` : `At these prices cells would cost more to make than today's market price of ${fmtUsd1(market)}/kWh.`)));
    const mini = $('#calc-mini'); mini.replaceChildren(); mini.hidden = S.calcMode !== 'detail';
    [['Cell cost', fmtUsd1(c.total)], ['Cell price', fmtUsd1(price)], ['Pack', fmtUsd1(sysP)], ['Cells in India', fmtUsd1(landed)]].forEach(([k, v]) => { const x = el('span'); x.append(el('small', null, k), el('b', null, v)); mini.appendChild(x); });
    syncHash();
  }

  const sortedNews = () => [...(D.news || [])].sort((a, b) => d3.descending(a.date, b.date) || d3.descending(a.id, b.id));
  // older stories: the archive (stories moved out of the feed after 14 or 30 days) plus low-impact stories the feed hides
  let ARCH_P = null;
  function loadArchive() {
    if (!ARCH_P) ARCH_P = fetch('data/news_archive.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((j) => {
      const have = new Set((D.news || []).map((n) => n.url)); const seen = new Set();
      D.newsArchive = [...(D.newsHidden || []), ...(Array.isArray(j) ? j : [])].filter((n) => n && n.url && !have.has(n.url) && !seen.has(n.url) && seen.add(n.url));
      if (window.LBPsearch && window.LBPsearch.reset) window.LBPsearch.reset();
      return D.newsArchive;
    });
    return ARCH_P;
  }
  const olderNews = () => [...(D.newsArchive || D.newsHidden || [])].sort((a, b) => d3.descending(a.date, b.date) || d3.descending(a.id, b.id));
  const addedOn = (n) => n.added || n.date; // the day a story reached the site (older stories: their own date)
  // ---------- what it means, by segment ----------
  // news, dates and rules carry "seg" (EVs | Batteries | BESS), "so" (one plain line on what it means for that segment),
  // "impact" [{k: cost|demand|competition|supply|policy, s: 1 / -1 / 0}] and "weight" (3 = high, 2 = relevant, 1 = background)
  const SEG_LAB = { CVs: 'For CVs', EVs: 'For EVs', Batteries: 'For batteries', BESS: 'For BESS' };
  const SEG_WORD = { CVs: 'CV', EVs: 'EV', Batteries: 'battery', BESS: 'storage' };
  const IMPACT_LAB = {
    cost: { 1: 'Lower battery costs', '-1': 'Higher battery costs', 0: 'Battery costs: watch' },
    demand: { 1: 'More {w} demand', '-1': 'Less {w} demand', 0: 'Demand: watch' },
    competition: { 1: 'Less competition', '-1': 'More competition', 0: 'Competition: watch' },
    supply: { 1: 'Easier supply', '-1': 'Supply risk', 0: 'Supply: watch' },
    policy: { 1: 'Supportive policy', '-1': 'Tighter rules', 0: 'Policy change' },
  };
  function impactChips(n, max = 3) {
    const box = el('span', 'ichips');
    (n.impact || []).slice(0, max).forEach((x) => { let lab = (IMPACT_LAB[x.k] || {})[x.s]; if (!lab) return; lab = lab.replace('{w}', SEG_WORD[n.seg] || 'market'); const c = el('span', 'ich ' + (x.k === 'competition' || !x.s ? 'watch' : x.s > 0 ? 'good' : 'bad'), lab); c.title = ((D.profile || {}).keys || {})[x.k] || ''; box.appendChild(c); });
    return box;
  }
  function soLine(n, cls = 'us') { const p = el('p', cls); p.append(el('b', null, (SEG_LAB[n.seg] || 'What it means') + ': '), document.createTextNode(n.so)); return p; }
  // paywalled stories (e.g. Bloomberg): the title opens a short summary on the site; the source link sits below it
  let briefN = 0;
  function briefParts(n) {
    const id = 'brief-' + n.id + '-' + (++briefN);
    const h = el('div', 'h'); const b = el('button', 'hl hl-brief', n.headline); b.type = 'button';
    b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id); b.title = 'Read the summary';
    const box = el('div', 'brief'); box.id = id; box.hidden = true;
    String(n.brief).split(/\n\n+/).forEach((t) => box.appendChild(el('p', null, t)));
    const f = el('p', 'brief-src'); f.append(document.createTextNode(`Summary of a ${n.source} article, ${n.day || shortDay(parse(n.date))}. `), link(`Full article on ${n.source} (subscribers)`, n.url));
    box.appendChild(f);
    b.addEventListener('click', () => { const open = box.hidden; box.hidden = !open; b.setAttribute('aria-expanded', String(open)); });
    h.appendChild(b); return [h, box];
  }
  function openBrief(li) { const b = li && li.querySelector('.hl-brief'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }
  const newsHref = (n) => (n.brief ? '#news?story=' + n.id : n.url);
  function newsItem(n, feed = false) {
    const li = el('li', feed ? 'story' : null); if (feed) li.id = 'story-' + n.id;
    li.style.setProperty('--cc', catColor(n.category));
    const meta = el('div', 'meta');
    if (isNewNews(n.id)) meta.appendChild(newTag('Added since your last visit'));
    if (n.weight >= 3) meta.appendChild(el('span', 'hi-tag', 'High impact'));
    if (feed) meta.append(el('span', 'cat', n.category || 'News'));
    else meta.append(el('span', null, n.day), el('span', 'tag', n.category || 'News'));
    if ((n.impact || []).length) meta.appendChild(impactChips(n, feed ? 3 : 1)); else meta.appendChild(el('span', 'chip' + dirClass(n.direction), n.effect));
    const src = el('span', 'nsrc'); src.appendChild(link(n.source, n.url)); if (n.source2) { src.appendChild(document.createTextNode(' · ')); src.appendChild(link(n.source2, n.url2)); }
    if (n.brief) { li.classList.add('has-brief'); li.append(meta, ...briefParts(n)); if (n.so) li.appendChild(soLine(n)); }
    else { li.append(meta, hl('h', n.headline, n.url)); if (n.so) li.appendChild(soLine(n)); }
    li.appendChild(src);
    if (n.weight) li.classList.add('w' + n.weight);
    if (feed) { src.insertBefore(document.createTextNode(`Published ${n.day || shortDay(parse(n.date))} · `), src.firstChild); src.appendChild(shareBtn('news?story=' + n.id, 'Link', 'Story link')); }
    return li;
  }
  function renderNews() {
    const cur = sortedNews(); const all = S.news.old ? olderNews() : cur;
    const ist = new Date(Date.now() + 5.5 * 36e5); const todayISO = ist.toISOString().slice(0, 10);
    const yISO = new Date(+ist - 864e5).toISOString().slice(0, 10);
    if (S.news.old) S.news.today = false;
    const q = S.news.q.toLowerCase();
    const F = { // each filter on its own, so each control can count what it would show with the others applied
      topic: (n) => !S.news.cat || (n.category || 'News') === S.news.cat,
      text: (n) => !q || [n.headline, n.sources, n.category, n.effect, n.so].join(' ').toLowerCase().includes(q),
      seg: (n) => !S.news.seg || n.seg === S.news.seg,
      high: (n) => !S.news.high || (n.weight || 0) >= 3,
      today: (n) => !S.news.today || addedOn(n) === todayISO,
    };
    const pass = (n, skip) => Object.entries(F).every(([k, f]) => k === skip || f(n));
    // topic dropdown (secondary)
    const sel = $('#news-topic'); const cats = [...new Set(all.map((n) => n.category || 'News'))].sort((a, b) => all.filter((x) => (x.category || 'News') === b).length - all.filter((x) => (x.category || 'News') === a).length);
    if (S.news.cat && !cats.includes(S.news.cat)) S.news.cat = '';
    sel.replaceChildren(); [['', 'All topics'], ...cats.map((c) => [c, c])].forEach(([v, lab]) => { const o = el('option', null, v ? `${lab} (${all.filter((n) => (n.category || 'News') === v && pass(n, 'topic')).length})` : lab); o.value = v; sel.appendChild(o); });
    sel.value = S.news.cat;
    // main row: who the story matters for, plus two switches
    const fb = $('#news-filters'); fb.replaceChildren();
    const segRow = el('div', 'nf-seg');
    [['', 'All'], ['CVs', 'CVs'], ['Batteries', 'Batteries'], ['BESS', 'BESS'], ['EVs', 'EVs']].forEach(([v, lab]) => {
      const b = el('button', 'nf-b'); b.type = 'button'; b.setAttribute('aria-pressed', String(S.news.seg === v));
      b.append(el('span', null, lab), el('small', null, String(all.filter((n) => (!v || n.seg === v) && pass(n, 'seg')).length)));
      b.addEventListener('click', () => { S.news.seg = v; renderNews(); }); segRow.appendChild(b);
    });
    const sw = el('div', 'nf-sw');
    const tog = (key, lab, test) => { const b = el('button', 'nf-t'); b.type = 'button'; b.setAttribute('aria-pressed', String(S.news[key]));
      b.append(el('i', 'nf-box'), el('span', null, lab), el('small', null, String(all.filter((n) => test(n) && pass(n, key)).length)));
      b.addEventListener('click', () => { S.news[key] = !S.news[key]; renderNews(); }); sw.appendChild(b); };
    tog('high', 'High impact only', (n) => (n.weight || 0) >= 3);
    if (!S.news.old) tog('today', 'Added today', (n) => addedOn(n) === todayISO);
    fb.append(segRow, sw);
    const list0 = all.filter((n) => pass(n));
    const list = list0.sort((a, b) => d3.descending(addedOn(a), addedOn(b)) || (b.weight || 0) - (a.weight || 0) || d3.descending(a.date, b.date) || d3.descending(a.id, b.id)); // grouped by the day each story reached the site; within a day, the most important first
    const key = [S.news.cat, S.news.seg, S.news.high, S.news.today, S.news.old, q].join('|'); if (S.news.key !== key) { S.news.key = key; S.news.shown = 20; }
    const recent = cur.filter((n) => addedOn(n) >= yISO).length;
    S.news.recent = recent;
    const filtered = S.news.cat || S.news.seg || S.news.high || S.news.today || q;
    $('#news-status').textContent = S.news.old ? `${list.length} older stories${filtered ? ' match' : ''}, moved out of the main list after 14 days (low impact) or 30 days.`
      : filtered ? `${list.length} of ${all.length} stories match.` : `${all.length} stories, grouped by the day they were added; most important first.`;
    // older stories: a link at the bottom
    const ob = $('#news-older'); ob.textContent = S.news.old ? '← Back to current stories' : `See older stories${D.newsArchive ? ` (${D.newsArchive.length})` : ''} →`;
    if (!ob.dataset.ready) { ob.dataset.ready = '1'; ob.addEventListener('click', () => { S.news.old = !S.news.old; S.news.cat = ''; S.news.key = null; const top = () => $('#page-news').scrollIntoView({ block: 'start' });
      if (S.news.old && !D.newsArchive) { $('#news-status').textContent = 'Loading older stories…'; loadArchive().then(() => { renderNews(); top(); }); } else { renderNews(); top(); } }); }
    const ul = $('#news-list'); ul.replaceChildren();
    if (!list.length) ul.appendChild(el('li', 'empty', 'No stories match. Clear the search or pick another topic.'));
    let lastDay = null;
    list.slice(0, S.news.shown).forEach((n) => {
      const ad = addedOn(n);
      if (ad !== lastDay) {
        lastDay = ad;
        const lab = ad === todayISO ? 'Added today' : ad === yISO ? 'Added yesterday' : 'Added ' + d3.utcFormat('%A %-d %B')(parse(ad));
        ul.appendChild(el('li', 'day-head', lab));
      }
      ul.appendChild(newsItem(n, true));
    });
    const more = $('#news-more'); const left = list.length - S.news.shown;
    more.hidden = left <= 0; more.textContent = `Show ${Math.min(20, left)} more (${left} left)`;
    if (!more.dataset.ready) { more.dataset.ready = '1'; more.addEventListener('click', () => { S.news.shown += 20; renderNews(); }); }
    newsSide(cur, list);
  }
  // sidebar: this week at a glance, alerts, topics, dates ahead (all from the stories and dates already on the site)
  function newsSide(all) {
    const box = $('#news-side'); if (!box) return; box.replaceChildren();
    const ist = new Date(Date.now() + 5.5 * 36e5); const wk = new Date(+ist - 7 * 864e5).toISOString().slice(0, 10);
    const week = all.filter((n) => addedOn(n) >= wk);
    const card = (title, sub) => { const c = el('section', 'ns-card'); c.appendChild(el('h2', null, title)); if (sub) c.appendChild(el('p', 'sub', sub)); box.appendChild(c); return c; };
    // 1. this week
    const c1 = card('This week', `${week.length} stories in the last 7 days, ${week.filter((n) => n.weight >= 3).length} of them high impact`);
    const cnt = (d) => week.filter((n) => n.seg === d).length;
    const g = el('div', 'ns-split');
    [['CVs', 'CVs', '--teal'], ['EVs', 'EVs', '--l1'], ['Batteries', 'Batteries', '--l3'], ['BESS', 'BESS', '--l5']].forEach(([d, lab, col]) => {
      const b = el('button', 'ns-stat'); b.type = 'button'; b.style.setProperty('--c', css(col)); b.setAttribute('aria-pressed', String(S.news.seg === d));
      b.append(el('b', null, String(cnt(d))), el('span', null, lab));
      b.addEventListener('click', () => { S.news.seg = S.news.seg === d ? '' : d; renderNews(); });
      g.appendChild(b);
    });
    c1.appendChild(g);
    const hi = el('button', 'btn link small', S.news.high ? 'Show all stories' : 'High impact only →'); hi.type = 'button';
    hi.addEventListener('click', () => { S.news.high = !S.news.high; renderNews(); }); c1.appendChild(hi);
    if ((D.profile || {}).about) { const ab = el('details', 'ns-about'); ab.append(el('summary', null, 'How the "For CVs / EVs / batteries / BESS" lines work')); ab.appendChild(el('p', null, D.profile.about)); const ul = el('ul'); Object.values(D.profile.keys || {}).forEach((t) => ul.appendChild(el('li', null, t))); ab.appendChild(ul); c1.appendChild(ab); }
    // 2. alerts
    const al = all.filter((n) => n.alert && n.date >= new Date(+ist - 14 * 864e5).toISOString().slice(0, 10)).slice(0, 5);
    if (al.length) {
      const c2 = card('Alerts', 'Stories flagged as important in the last two weeks');
      const ul = el('ul', 'ns-list'); c2.appendChild(ul);
      al.forEach((n) => {
        const li = el('li'); const b = el('a', 'ns-alert'); b.href = n.url; b.target = '_blank'; b.rel = 'noopener'; b.title = `${n.headline} · open on ${n.source}`;
        b.append(el('span', 'd', n.day || d3.utcFormat('%-d %b')(parse(n.date))), el('span', 't', n.short || n.headline));
        li.appendChild(b); ul.appendChild(li);
      });
    }
    // 3. topics this week
    const cats = d3.rollups(week, (v) => v.length, (n) => n.category || 'News').sort((a, b) => b[1] - a[1]);
    if (cats.length) {
      const c3 = card('Topics this week', 'Click a topic to show only its stories');
      const mx = d3.max(cats, (x) => x[1]);
      cats.forEach(([cat, n]) => {
        const b = el('button', 'ns-bar'); b.type = 'button'; b.style.setProperty('--cc', catColor(cat)); b.setAttribute('aria-pressed', String(S.news.cat === cat));
        const tr = el('span', 'tr'); const f = el('i'); f.style.width = (100 * n / mx) + '%'; tr.appendChild(f);
        b.append(el('span', 'l', cat), tr, el('b', null, String(n)));
        b.addEventListener('click', () => { S.news.cat = S.news.cat === cat ? '' : cat; renderNews(); });
        c3.appendChild(b);
      });
    }
    // 4. coming up
    const up = comingUp(null, 4);
    if (up.length) {
      const c4 = card('Coming up', 'Dates to watch');
      const ul = el('ul', 'dates ns-dates'); c4.appendChild(ul); datesList(ul, up);
      const a = el('button', 'btn link', 'All regulations →'); a.type = 'button'; a.addEventListener('click', () => go('rules')); c4.appendChild(a);
    }
  }

  // ---------- risk navigator ----------
  // Scores come ready-made from data/risk.json (scripts/risk.py); this only draws them.
  const RISK = { h: 'h3', sel: null };
  const LVL = { Low: '--ok', Elevated: '--warn', High: '--bad' };
  const lvlColor = (lvl) => css(LVL[lvl] || '--slate');
  const scoreTxt = (v) => (v == null ? '–' : v.toFixed(1));
  function riskChip(ax) {
    const c = el('span', 'rchip' + (ax && ax.level ? ' lv-' + ax.level.toLowerCase() : ' lv-none'));
    c.append(el('b', null, scoreTxt(ax && ax.score)), el('span', null, ax && ax.level ? ax.level : 'Not scored'));
    return c;
  }
  function riskDelta(ax) {
    const ch = ax && ax.change;
    if (ch == null) return el('span', 'rdelta', '');
    const t = Math.abs(ch) < 0.05 ? 'no change' : `${ch > 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(1)}`;
    const s = el('span', 'rdelta' + (ch > 0.04 ? ' up' : ch < -0.04 ? ' down' : ''), t); s.title = 'Change since a week ago; the reasons are under "What drives the score"';
    return s;
  }
  function riskStripItems() {
    const R = D.risk; if (!R || !R.materials) return [];
    const rows = [];
    R.materials.forEach((m) => ['price', 'supply'].forEach((ax) => { const a = m.h3 && m.h3[ax]; if (a && a.score != null) rows.push({ m, ax, a }); }));
    return rows.sort((x, y) => y.a.score - x.a.score).slice(0, 3);
  }
  function riskWhy(m, r) { // one plain sentence: the higher of the two risks, its main reason, and the next dated change that bears on it
    const ax = (r.supply.score || 0) >= (r.price.score || 0) ? 'supply' : 'price'; const a = r[ax];
    const top = [...(a.drivers || [])].sort((x, y) => (y.score * y.weight) - (x.score * x.weight))[0];
    let why = top ? (top.key === 'concentration' || /one country/i.test(top.label) ? String(top.detail || top.label).split(' (')[0].split(';')[0] : top.label.replace(/^./, (c) => c.toLowerCase())) : '';
    const today = istToday();
    const ev = (D.events || []).filter((e) => (e.risk || []).some((x) => x.m === m.id) && +parse(e.date) >= today && (+parse(e.date) - today) / 864e5 <= 60).sort((x, y) => d3.ascending(x.date, y.date))[0];
    return `${a.level} ${ax} risk${why ? ': ' + why : ''}${ev ? `. Next: ${ev.short || clip(ev.what, 60)} ${ev.precision === 'month' ? monthsAway(parse(ev.date), today).toLowerCase() : inDays(ev.date)}` : ''}.`;
  }
  // ---------- Risk, what could change cost or supply: dated events and the 12-month range of a reference pack's cost ----------
  const RK = { pack: 'truck' };
  const RK_PACKS = [['truck', 'Heavy e-truck pack'], ['bus12', '12 m e-bus pack'], ['ess', 'Storage, per MWh']];
  const RK_MAT = { lithium: 'Lithium', cathode: 'LFP cathode', graphite: 'Graphite anode', cell_ev: 'EV cells', cell_ess: 'Storage cells', copper: 'Copper', aluminium: 'Aluminium', electrolyte: 'Electrolyte' };
  const inrL = (v, sign) => { const a = Math.abs(v); const s = sign && v > 0 ? '+' : v < 0 ? '−' : ''; return a >= 1e7 ? `${s}₹${(a / 1e7).toFixed(2)} crore` : `${s}₹${(a / 1e5).toFixed(a >= 1e6 ? 1 : 2)} lakh`; };
  function rkPack(id) {
    const pm = D.packmodel || {}; const pr = (pm.presets || []).find((x) => x.id === id); if (!pr) return null;
    const d = { ...(pm.defaults || {}), ...((pm.profiles || {})[pr.profile] || {}) };
    const r = packCalc({ kwh: pr.kwh, v: pr.v, cell: pr.cell, ah: pr.ah, p: null, d });
    const per = id === 'ess' ? 1000 / r.kwh : pr.kwh / r.kwh; // storage per MWh; vehicle packs scaled to their nominal size
    const fx = ((D.markets || {}).fx || {}).usd_inr || (D.scen && D.scen.now && D.scen.now.inr) || 0;
    return { id, label: (RK_PACKS.find((x) => x[0] === id) || [])[1], kwh: id === 'ess' ? 1000 : pr.kwh, fx, cellsUsd: r.cell.price.usd * r.kwh * per, totalUsd: r.total * per, cellMat: pr.cell === 'ev' ? 'cell_ev' : 'cell_ess', cellPrice: r.cell.price.usd };
  }
  const rkDays = (iso) => Math.round((parse(iso) - istToday()) / 864e5);
  function renderRiskTop() {
    const pb = $('#rk-pack'); if (!pb) return; pb.replaceChildren();
    pb.appendChild(el('span', 'rk-pack-l', 'Costs shown for'));
    RK_PACKS.forEach(([id, lab]) => { const b = el('button', null, lab); b.type = 'button'; b.setAttribute('aria-pressed', String(RK.pack === id)); b.addEventListener('click', () => { RK.pack = id; renderRiskTop(); }); pb.appendChild(b); });
    const P = rkPack(RK.pack);
    // 1. dated events in the next 90 days that touch battery costs or supply
    const ev = ((Array.isArray(D.events) ? D.events : (D.events || {}).events) || []).filter((x) => (x.risk || x.cost) && rkDays(x.date) >= 0 && rkDays(x.date) <= 90).sort((a, b) => d3.ascending(a.date, b.date));
    $('#rk-up-sub').textContent = `Next 90 days · ${ev.length} dated ${ev.length === 1 ? 'change' : 'changes'} that touch battery costs or supply`;
    const ul = $('#rk-up'); ul.replaceChildren();
    if (!ev.length) ul.appendChild(el('li', 'empty', 'No dated rule changes or deadlines in the next 90 days.'));
    ev.forEach((x) => {
      const li = el('li', 'rk-ev'); const n = rkDays(x.date);
      const when = el('div', 'rk-when'); when.append(el('b', null, x.precision === 'month' ? d3.utcFormat('%b %Y')(parse(x.date)) : d3.utcFormat('%-d %b')(parse(x.date))), el('span', null, n === 0 ? 'today' : x.precision === 'month' ? `from ${d3.utcFormat('%B')(parse(x.date))}` : `in ${n} day${n === 1 ? '' : 's'}`));
      const body = el('div', 'rk-body'); body.appendChild(el('b', 'rk-what', x.short || x.what));
      const tags = el('div', 'rk-tags'); const seen = new Set();
      (x.risk || []).forEach((t) => { const k = t.m + t.k; if (seen.has(k) || !RK_MAT[t.m]) return; seen.add(k); tags.appendChild(el('span', 'rk-tag ' + t.k, `${RK_MAT[t.m]} · ${t.k}`)); });
      if (tags.childNodes.length) body.appendChild(tags);
      const eff = el('div', 'rk-eff');
      if (x.cost && P && x.cost.on.includes(P.cellMat)) {
        const lo = P.cellsUsd * P.fx * x.cost.pct_lo / 100, hi = P.cellsUsd * P.fx * x.cost.pct_hi / 100;
        eff.classList.add('money'); eff.append(el('strong', null, `${lo ? inrL(lo, true) + ' to ' : 'Up to '}${inrL(hi, true)} per ${P.label.replace(/^Storage, per MWh$/, 'MWh of storage').replace(/ pack$/, ' pack').toLowerCase()}`), document.createTextNode(` · ${x.cost.pct_lo}–${x.cost.pct_hi}% on Chinese cells, depending on how much suppliers pass on.`));
      } else if (x.cost) eff.textContent = `Affects ${x.cost.on.map((m) => RK_MAT[m]).join(' and ')}, not the pack shown.`;
      else {
        const ks = new Set((x.risk || []).map((t) => t.k));
        eff.textContent = ks.has('supply') && !ks.has('price') ? 'No reliable cost figure: a supply risk.' : ks.has('supply') ? 'No reliable cost figure: a supply risk, with possible price effects.' : 'Price effect not quantified.';
      }
      body.appendChild(eff);
      if (x.so) body.appendChild(el('p', 'rk-so', x.so));
      const src = el('div', 'rk-src'); src.append(link(x.source || 'Source', x.url));
      if (x.cost && x.cost.url) { src.append(document.createTextNode(' · cost basis: '), link('rule', x.cost.url)); if (x.cost.url2) { src.append(document.createTextNode(', '), link('pass-through', x.cost.url2)); } }
      body.appendChild(src);
      li.append(when, body); ul.appendChild(li);
    });
    // 2. the reference pack's cost and what could move it over 12 months
    ensureScen(() => { if (S.tab === 'risk') rkExposure(P, ev); });
  }
  function rkExposure(P, ev) {
    const box = $('#rk-exp'), today = $('#rk-today'), note = $('#rk-exp-note'); if (!box) return;
    box.replaceChildren(); today.replaceChildren(); note.replaceChildren();
    const X = D.scen; const R = X && X.results && X.results.base;
    if (!P || !R) { box.appendChild(el('div', 'empty', 'The 12-month ranges are not available yet.')); return; }
    const tot = P.totalUsd * P.fx, cells = P.cellsUsd * P.fx;
    $('#rk-exp-sub').textContent = `${P.label}${P.id === 'ess' ? '' : `, ${Math.round(P.kwh)} kWh`} · base scenario, 8 in 10 outcomes`;
    const t1 = el('div'); t1.append(el('span', null, 'Pack cost today'), el('b', null, inrL(tot)));
    const t2 = el('div'); t2.append(el('span', null, 'of which cells'), el('b', null, `${inrL(cells)} · ${Math.round(cells / tot * 100)}%`));
    today.append(t1, t2);
    const m = (k) => R[k] && R[k].m12; const cm = m(P.cellMat), fm = m('inr'), now = X.now;
    const rows = [];
    if (cm) rows.push({ lab: P.cellMat === 'cell_ev' ? 'EV cell price (carries lithium)' : 'Storage cell price (carries lithium)', lo: (cm.p10 / now[P.cellMat] - 1) * cells, mid: (cm.p50 / now[P.cellMat] - 1) * cells, hi: (cm.p90 / now[P.cellMat] - 1) * cells, how: `Cell price ${fmtUsd1(now[P.cellMat])}/kWh today; Dec 2027 range ${fmtUsd1(cm.p10)}–${fmtUsd1(cm.p90)}` });
    if (fm) rows.push({ lab: 'Rupee against the US$', lo: (fm.p10 / now.inr - 1) * tot, mid: (fm.p50 / now.inr - 1) * tot, hi: (fm.p90 / now.inr - 1) * tot, how: `₹${now.inr.toFixed(2)} today; Dec 2027 range ₹${fm.p10.toFixed(1)}–₹${fm.p90.toFixed(1)}` });
    ev.filter((x) => x.cost && x.cost.on.includes(P.cellMat)).forEach((x) => rows.push({ lab: `${x.short || x.what} (${d3.utcFormat('%-d %b')(parse(x.date))})`, lo: cells * x.cost.pct_lo / 100, mid: null, hi: cells * x.cost.pct_hi / 100, how: `${x.cost.pct_lo}–${x.cost.pct_hi}% on Chinese cells`, event: true }));
    rows.sort((a, b) => (b.hi - b.lo) - (a.hi - a.lo));
    const W = box.clientWidth || 800, narrow = W < 600, rowH = narrow ? 62 : 46, L = narrow ? 8 : 300, Rm = 16, top = 26;
    const H = top + rows.length * rowH + 24;
    const ext = d3.max(rows, (r) => Math.max(Math.abs(r.lo), Math.abs(r.hi))) * (narrow ? 1.75 : 1.15) || 1;
    const x = d3.scaleLinear([-ext, ext], [L, W - Rm]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H).attr('role', 'img')
      .attr('aria-label', `What could move the ${P.label} cost in 12 months: ` + rows.map((r) => `${r.lab} ${inrL(r.lo, true)} to ${inrL(r.hi, true)}`).join('; '));
    svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', top - 10).attr('y2', H - 18).attr('stroke', css('--fg')).attr('stroke-opacity', 0.35);
    svg.append('text').attr('x', x(0)).attr('y', top - 14).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', css('--muted')).text('today');
    svg.append('text').attr('x', x(-ext) + 2).attr('y', top - 14).attr('font-size', 11).attr('fill', css('--ok')).text('← cheaper');
    svg.append('text').attr('x', x(ext) - 2).attr('y', top - 14).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', css('--bad')).text('dearer →');
    rows.forEach((r, i) => {
      const y = top + i * rowH + (narrow ? 26 : rowH / 2);
      const g = svg.append('g');
      if (narrow) g.append('text').attr('x', 8).attr('y', y - 14).attr('font-size', 12.5).attr('font-weight', 600).attr('fill', css('--fg')).text(r.lab);
      else { g.append('text').attr('x', L - 14).attr('y', y - 2).attr('text-anchor', 'end').attr('font-size', 13).attr('font-weight', 600).attr('fill', css('--fg')).text(r.lab); g.append('text').attr('x', L - 14).attr('y', y + 13).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', css('--muted')).text(r.how); }
      const c1 = css('--ok'), c2 = css('--bad');
      if (r.lo < 0) g.append('rect').attr('x', x(r.lo)).attr('y', y - 8).attr('width', x(Math.min(0, r.hi)) - x(r.lo)).attr('height', 16).attr('rx', 3).attr('fill', c1).attr('fill-opacity', 0.75);
      if (r.hi > 0) g.append('rect').attr('x', x(Math.max(0, r.lo))).attr('y', y - 8).attr('width', x(r.hi) - x(Math.max(0, r.lo))).attr('height', 16).attr('rx', 3).attr('fill', c2).attr('fill-opacity', r.event ? 0.45 : 0.75).attr('stroke', r.event ? c2 : null).attr('stroke-dasharray', r.event ? '4 3' : null);
      if (r.mid != null) g.append('line').attr('x1', x(r.mid)).attr('x2', x(r.mid)).attr('y1', y - 11).attr('y2', y + 11).attr('stroke', css('--fg')).attr('stroke-width', 2);
      g.append('text').attr('x', x(r.lo) - 6).attr('y', y + 4).attr('text-anchor', 'end').attr('font-size', 12).attr('font-weight', 600).attr('fill', r.lo < 0 ? c1 : css('--muted')).text(r.lo === 0 ? '₹0' : inrL(r.lo, true));
      g.append('text').attr('x', x(r.hi) + 6).attr('y', y + 4).attr('font-size', 12).attr('font-weight', 600).attr('fill', r.hi > 0 ? c2 : css('--muted')).text(inrL(r.hi, true));
    });
    note.append(document.createTextNode(`Each bar is the change in this pack's cost by December 2027 if only that item moves: the range 8 in 10 simulated outcomes fall in (base scenario of the 3-year outlook below), with the middle marked. The dashed bar is a dated rule change. Pack cost is a China-built LFP pack from the Bidding desk's pack calculator at today's prices, in US$ converted at ₹${P.fx.toFixed(2)}, before Indian duty and GST. The rest of the pack (₹${((tot - cells) / 1e5).toFixed(1)} lakh: electronics, cooling, enclosure, assembly) has no public price series and is treated as steady.`));
  }
  // ---------- Risk, material by material: today, the 12-month range, how concentrated supply is, the next dated change, and what to do ----------
  const RK_SCEN = { lithium: 'lithium', cathode: 'cathode', cell_ess: 'cell_ess', cell_ev: 'cell_ev', copper: 'copper', aluminium: 'aluminium' };
  function rkMaterials() {
    const box = $('#rk-mats'); if (!box) return; box.replaceChildren();
    const R = D.risk; const X = D.scen; const B = X && X.results && X.results.base;
    if (!R || !R.materials) { box.appendChild(el('div', 'empty', 'Not available yet.')); return; }
    const evs = ((Array.isArray(D.events) ? D.events : (D.events || {}).events) || []).filter((x) => (x.risk || x.cost) && rkDays(x.date) >= 0 && rkDays(x.date) <= 90).sort((a, b) => d3.ascending(a.date, b.date));
    const tbl = el('table', 'rtable rk-mt'); const th = el('thead'); const hr = el('tr');
    ['Material', 'Today', 'Next 12 months', 'Where it comes from', 'Next dated change', 'What to do'].forEach((t) => hr.appendChild(el('th', null, t))); th.appendChild(hr); tbl.appendChild(th);
    const tb = el('tbody');
    R.materials.forEach((m) => {
      const k = RK_SCEN[m.id]; const m12 = k && B && B[k] && B[k].m12; const now = k && X ? X.now[k] : m.now && m.now.value;
      const isCell = /^cell/.test(m.id); const f = (v) => (isCell ? fmtUsd1(v) : fmtUsd0(v));
      const tr = el('tr', m.id === RISK.sel && RISK.open ? 'sel' : null); tr.tabIndex = 0;
      const n = el('td', 'rname'); n.append(el('b', null, m.name.replace(/ carbonate$/, '')), el('span', null, m.group)); tr.appendChild(n);
      const t = el('td', 'rk-now'); t.append(el('b', null, now != null ? f(now) + m.unit : '—')); tr.appendChild(t);
      // 12-month range from the base scenario
      const r = el('td', 'rk-rng'); let p90 = null;
      if (m12 && now) {
        const pc = (v) => { const p = (v / now - 1) * 100; return (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(0) + '%'; };
        p90 = (m12.p90 / now - 1) * 100;
        const bar = el('div', 'rk-bar'); const lo = Math.min(m12.p10 / now - 1, -0.6), sc = (v) => `${Math.max(0, Math.min(100, ((v / now - 1) + 0.6) / 1.2 * 100))}%`;
        const fill = el('i', 'rk-fill'); fill.style.left = sc(m12.p10); fill.style.width = `calc(${sc(m12.p90)} - ${sc(m12.p10)})`; bar.appendChild(fill);
        const z = el('i', 'rk-zero'); z.style.left = sc(now); bar.appendChild(z); const md = el('i', 'rk-mid'); md.style.left = sc(m12.p50); bar.appendChild(md);
        r.append(el('span', 'rk-r1', `${pc(m12.p10)} to ${pc(m12.p90)}`), bar, el('span', 'rk-r2', `middle ${pc(m12.p50)} · ${f(m12.p10)}–${f(m12.p90)}`)); void lo;
      } else r.append(el('span', 'rk-r2', 'No public price series, so no range. Supply is the risk to watch.'));
      tr.appendChild(r);
      // concentration, stated as a fact
      const c = ((m.h3 && m.h3.supply && m.h3.supply.drivers) || []).find((d) => d.key === 'concentration');
      const cc = el('td', 'rk-conc'); if (c) { cc.append(document.createTextNode(String(c.detail).split(' (')[0].split(';')[0] + '. ')); if (c.url) cc.appendChild(link('Source', c.url)); } tr.appendChild(cc);
      // next dated change touching this material
      const e = evs.find((x) => (x.risk || []).some((t2) => t2.m === m.id) || (x.cost && x.cost.on.includes(m.id)));
      const ec = el('td', 'rk-next'); if (e) { const d = rkDays(e.date); ec.append(el('b', null, e.precision === 'month' ? d3.utcFormat('%b %Y')(parse(e.date)) : `${d3.utcFormat('%-d %b')(parse(e.date))} · in ${d} day${d === 1 ? '' : 's'}`), el('span', null, e.short || e.what)); } else ec.append(el('span', 'muted', 'None in the next 90 days')); tr.appendChild(ec);
      // what to do: simple, stated rules
      const conc = c ? c.score : 0; const soon = e && rkDays(e.date) <= 45; let act, txt;
      if (soon && e.cost && e.cost.on.includes(m.id)) { act = 'act'; txt = `Agree with suppliers how the change is priced before ${d3.utcFormat('%-d %b')(parse(e.date))}; check what is already on order.`; }
      else if (soon && (e.risk || []).some((t2) => t2.m === m.id && t2.k === 'supply') && conc >= 8) { act = 'act'; txt = `Ask suppliers about export licences and lead times before ${d3.utcFormat('%-d %b')(parse(e.date))}; know the fallback source.`; }
      else if ((p90 != null && p90 >= 25) || e) { act = 'watch'; txt = p90 != null && p90 >= 25 ? `1 in 10 chance of ${Math.round(p90)}%+ higher within a year: watch weekly, avoid long fixed-price deals.` : 'A dated change is coming: watch the news on it.'; }
      else { act = 'steady'; txt = 'No dated change coming and a narrow range: buy as usual.'; }
      const ac = el('td', 'rk-act'); ac.append(el('span', 'rk-pill ' + act, act === 'act' ? 'Act now' : act === 'watch' ? 'Watch' : 'Steady'), el('span', null, txt)); tr.appendChild(ac);
      const pick = () => { RISK.sel = m.id; RISK.open = true; renderRisk(); const d = $('#risk-detail'); if (d) d.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); };
      tr.addEventListener('click', (ev) => { if (ev.target.closest('a')) return; pick(); }); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } });
      tr.title = 'Show the evidence for ' + m.short; tb.appendChild(tr);
    });
    tbl.appendChild(tb); const w = el('div', 'table-wrap'); w.appendChild(tbl); box.appendChild(w);
    box.appendChild(el('p', 'rk-note', `Ranges: base scenario of the three-year outlook below, December 2027 against today, 8 in 10 simulated outcomes, middle marked. "What to do" follows three stated rules: act when a dated change on that material is within 45 days (a cost change, or a supply change where one country makes 80%+); watch when one outcome in ten is 25%+ dearer, or a dated change is within 90 days; otherwise steady. General buying practice, not a recommendation. Click a row for the evidence.`));
  }
  function renderRisk() {
    const R = D.risk; const det = $('#risk-detail');
    if (!R || !R.materials) { const b = $('#rk-mats'); if (b) fail(b, 'Risk data is not available yet'); if (det) det.replaceChildren(); renderRiskTop(); return; }
    const mats = R.materials;
    if (!RISK.sel || !mats.some((m) => m.id === RISK.sel)) RISK.sel = mats[0].id;
    RISK.h = 'h3';
    renderRiskTop();
    ensureScen(() => { if (S.tab === 'risk') rkMaterials(); });
    if (det) { det.hidden = !RISK.open; det.replaceChildren(); if (RISK.open) { const bar = el('div', 'rk-evh'); const x = el('button', 'btn link', 'Hide the evidence \u2191'); x.type = 'button'; x.addEventListener('click', () => { RISK.open = false; renderRisk(); $('#rk-mats').scrollIntoView({ block: 'start' }); }); bar.append(el('span', null, 'Evidence behind the row you picked: the inputs, their sources and how they have moved.'), x); det.appendChild(bar); const inner = el('div'); det.appendChild(inner); renderRiskDetail(inner, mats.find((m) => m.id === RISK.sel), R); } }
    loadOutlook();
  }

  // ---------- 2-3 year outlook (data/scenarios.json, written nightly by scripts/scenarios.py) ----------
  const OL = { scen: 'base', mat: 'lithium', loading: false };
  const fmtInr0 = (v) => '₹' + d3.format(',.0f')(v);
  const fmtInr2 = (v) => '₹' + d3.format(',.2f')(v);
  const OL_MATS = [
    { id: 'lithium', name: 'Lithium carbonate', unit: '/t', fmt: fmtUsd0 },
    { id: 'cathode', name: 'LFP cathode', unit: '/t', fmt: fmtUsd0 },
    { id: 'cell_ess', name: 'Storage cell (314 Ah)', unit: '/kWh', fmt: fmtUsd1 },
    { id: 'cell_ev', name: 'EV cell', unit: '/kWh', fmt: fmtUsd1 },
    { id: 'cell_inr', name: 'Storage cell in rupees', unit: '/kWh', fmt: fmtInr0, note: 'before customs duty and GST' },
    { id: 'copper', name: 'Copper', unit: '/t', fmt: fmtUsd0 },
    { id: 'aluminium', name: 'Aluminium', unit: '/t', fmt: fmtUsd0 },
    { id: 'inr', name: 'Rupees per US$', unit: '', fmt: fmtInr2 },
  ];
  const OL_COL = { base: '--l2', tight: '--orange', glut: '--l5', curbs: '--plum' };
  const scenWait = [];
  function ensureScen(cb) { // load data/scenarios.json once; run cb when it is in
    if (D.scen !== undefined) { cb(); return; }
    scenWait.push(cb); if (OL.loading) return; OL.loading = true;
    fetch('data/scenarios.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
      OL.loading = false; D.scen = j; scenWait.splice(0).forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    });
  }
  function jumpOutlook(mat) { // scroll to the 3-year outlook, showing this material if it is modelled
    const X = D.scen;
    if (mat && X && X.results && X.results.base && X.results.base[mat] && OL_MATS.some((o) => o.id === mat)) { OL.mat = mat; renderOutlook(); }
    const o = $('#outlook'); if (!o) return;
    o.classList.remove('pre'); o.querySelectorAll('.rv.pre, .pre').forEach((e) => e.classList.remove('pre'));
    o.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    o.classList.add('flash'); setTimeout(() => o.classList.remove('flash'), 1800);
  }
  function loadOutlook() { ensureScen(() => { if (S.tab === 'risk') renderOutlook(); }); }
  function renderOutlook() {
    const X = D.scen; const box = $('#outlook'); if (!box) return;
    if (!X || !X.results) { fail($('#ol-chart'), 'The outlook is not available yet'); return; }
    const mat = OL_MATS.find((m) => m.id === OL.mat) || OL_MATS[0];
    $('#ol-asof').textContent = `Run ${d3.utcFormat('%-d %b %Y')(parse(X.asof))} · ${d3.format(',')(X.sims)} simulated paths per scenario`;
    // scenario switch
    const seg = $('#ol-scen'); seg.replaceChildren();
    X.scenarios.forEach((sc) => { const b = el('button', null, sc.name); b.type = 'button'; b.setAttribute('aria-pressed', String(OL.scen === sc.id)); b.addEventListener('click', () => { OL.scen = sc.id; renderOutlook(); }); seg.appendChild(b); });
    const sc = X.scenarios.find((x) => x.id === OL.scen);
    const say = $('#ol-say'); say.replaceChildren(); const sw = el('i', 'ol-dot'); sw.style.background = css(OL_COL[sc.id]); say.append(sw, el('b', null, sc.short + '. '), document.createTextNode(sc.say));
    // material chips
    const mb = $('#ol-mats'); mb.replaceChildren();
    OL_MATS.filter((m) => X.results.base[m.id]).forEach((m) => { const b = el('button', 'ol-chip', m.name); b.type = 'button'; b.setAttribute('aria-pressed', String(OL.mat === m.id)); b.addEventListener('click', () => { OL.mat = m.id; renderOutlook(); }); mb.appendChild(b); });
    olChart($('#ol-chart'), X, mat);
    olYears($('#ol-years'), X, mat);
    olRisk($('#ol-risk'), X);
    olMethod($('#ol-method'), X);
  }
  function olChart(box, X, mat) {
    box.replaceChildren();
    const months = X.months.map(parse); const R = X.results[OL.scen][mat.id]; const now = X.now[mat.id];
    const hist = ((X.history || {})[mat.id] || []).map(([dd, v]) => ({ d: parse(dd), v: +v })).filter((p) => +p.d >= +months[0] - 3 * 366 * 864e5);
    const today = parse(X.asof);
    const W = box.clientWidth || 700, H = 340;
    const allV = [...hist.map((p) => p.v), now, ...R.bands.flatMap((b) => [b[0], b[4]]), ...(R.path || [])].filter((v) => v > 0);
    const y = d3.scaleLinear([Math.min(...allV) * 0.92, Math.max(...allV) * 1.04], [H - 30, 14]).nice();
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H).attr('role', 'img').attr('aria-label', `${mat.name}: history and ${OL.scen} scenario range to ${d3.utcFormat('%b %Y')(months[months.length - 1])}`);
    const ticks = y.ticks(5); const left = measure(svg, ticks.map(mat.fmt)) + 12; const narrow = W < 560; const right = narrow ? Math.min(96, W * 0.27) : Math.min(150, W * 0.2);
    const x0 = hist.length ? hist[0].d : today;
    const x = d3.scaleUtc([x0, months[months.length - 1]], [left, W - right]);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).tickValues(ticks).tickFormat(mat.fmt).tickSize(-(W - left - right))).call(axisStyle);
    svg.append('g').attr('transform', `translate(0,${H - 30})`).call(d3.axisBottom(x).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat(narrow ? "'%y" : '%Y')).tickSize(0).tickPadding(10)).call(axisStyle);
    const c = css(OL_COL[OL.scen]);
    const fut = [{ d: today, b: [now, now, now, now, now] }, ...months.map((m, i) => ({ d: m, b: R.bands[i] }))];
    // kept simple: one line (the middle) and one band (8 in 10 outcomes); other scenarios are one click away
    svg.append('path').datum(fut).attr('fill', c).attr('fill-opacity', 0.18).attr('d', d3.area().x((p) => x(p.d)).y0((p) => y(p.b[0])).y1((p) => y(p.b[4])).curve(d3.curveMonotoneX));
    const labels = [];
    if (R.path && R.path.length) {
      const pp = [{ d: today, v: now }, ...months.map((m, i) => ({ d: m, v: R.path[i] }))].filter((p) => p.v != null);
      svg.append('path').datum(pp).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 1.3).attr('stroke-opacity', 0.6).attr('stroke-linejoin', 'round').attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.v)));
    }
    const mid = [{ d: today, v: now }, ...months.map((m, i) => ({ d: m, v: R.bands[i][2] }))];
    svg.append('path').datum(mid).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 2.4).attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.v)).curve(d3.curveMonotoneX));
    labels.push({ y: y(mid[mid.length - 1].v), t: narrow ? mat.fmt(mid[mid.length - 1].v) : `${X.scenarios.find((s) => s.id === OL.scen).name} ${mat.fmt(mid[mid.length - 1].v)}`, c, w: 700 });
    if (hist.length > 1) svg.append('path').datum([...hist, { d: today, v: now }]).attr('fill', 'none').attr('stroke', css('--fg')).attr('stroke-width', 1.8).attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.v)));
    svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', 14).attr('y2', H - 30).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3');
    svg.append('text').attr('x', x(today) + 5).attr('y', 24).attr('font-size', 11.5).attr('fill', css('--muted')).text('Today');
    svg.append('circle').attr('cx', x(today)).attr('cy', y(now)).attr('r', 4).attr('fill', css('--fg'));
    labels.sort((a, b) => a.y - b.y); for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 15) labels[i].y = labels[i - 1].y + 15;
    labels.forEach((l) => svg.append('text').attr('x', W - right + 8).attr('y', l.y + 4).attr('font-size', 11.5).attr('font-weight', l.w).attr('fill', l.c).text(l.t));
    // hover
    const rule = svg.append('line').attr('y1', 14).attr('y2', H - 30).attr('stroke', css('--axis')).attr('opacity', 0);
    const seq = [...hist.map((p) => ({ d: p.d, h: p.v })), { d: today, h: now }, ...months.map((m, i) => ({ d: m, b: R.bands[i], pp: R.path ? R.path[i] : null }))];
    const bis = d3.bisector((p) => p.d).center;
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', W - left - right).attr('height', H - 30).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => {
        const p = seq[bis(seq, x.invert(d3.pointer(ev)[0]))]; rule.attr('x1', x(p.d)).attr('x2', x(p.d)).attr('opacity', 1);
        showTip(ev, (t) => {
          t.appendChild(el('div', 'k', d3.utcFormat('%b %Y')(p.d)));
          if (p.h != null) tipRow(t, css('--fg'), +p.d === +today ? 'Today' : 'Actual (month end)', mat.fmt(p.h));
          else { tipRow(t, c, 'Forecast', mat.fmt(p.b[2])); tipRow(t, c, 'Likely range', `${mat.fmt(p.b[0])} – ${mat.fmt(p.b[4])}`); if (p.pp != null) tipRow(t, null, 'One possible path', mat.fmt(p.pp)); }
        });
      }).on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hideTip(); }));
    const lg = $('#ol-legend'); lg.replaceChildren();
    const item = (cls, txt, col) => { const s2 = el('span'); const i2 = el('i', cls); if (col) i2.style.setProperty('--c', col); s2.append(i2, document.createTextNode(txt)); lg.appendChild(s2); };
    item('lg-line', 'Actual', css('--fg')); item('lg-mid', 'Forecast', c); item('lg-band', 'Likely range (8 in 10 outcomes)', c);
    if (R.path && R.path.length) { item('lg-path', 'One possible path', c); lg.lastChild.title = PATH_NOTE; }
    if (mat.note) lg.appendChild(el('span', 'note', mat.unit + ' ' + mat.note));
  }
  function olYears(tbl, X, mat, scen = OL.scen, oddsEl = $('#ol-odds')) {
    tbl.replaceChildren(); const R = X.results[scen][mat.id]; const now = X.now[mat.id];
    const th = el('thead'); const hr = el('tr'); ['Period', 'Middle (P50)', '8 in 10 range (P10–P90)', 'Middle vs today'].forEach((t) => hr.appendChild(el('th', null, t))); th.appendChild(hr); tbl.appendChild(th);
    const tb = el('tbody'); const pctf = (v) => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(0) + '%';
    const nowRow = el('tr', 'now'); nowRow.append(el('td', null, `Today (${d3.utcFormat('%-d %b')(parse(X.asof))})`), el('td', 'num', mat.fmt(now) + mat.unit), el('td'), el('td')); tb.appendChild(nowRow);
    Object.entries(R.years).forEach(([yr, v]) => {
      if (+yr === parse(X.asof).getUTCFullYear()) return;
      const md = el('td', 'num b', mat.fmt(v.p50)); md.appendChild(el('span', 'rng', `${mat.fmt(v.p10)} – ${mat.fmt(v.p90)}`)); const tr = el('tr'); tr.append(el('td', null, v.months >= 12 ? `${yr} average` : `${yr} average (${v.months} months)`), md, el('td', 'num', `${mat.fmt(v.p10)} – ${mat.fmt(v.p90)}`), el('td', 'num ' + (v.p50 > now * 1.005 ? 'is-up' : v.p50 < now * 0.995 ? 'is-down' : ''), pctf(v.p50 / now - 1))); tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    const ul = oddsEl; ul.replaceChildren();
    [['m24', '2 years'], ['m36', '3 years']].forEach(([k, lab]) => { const r = R[k]; if (!r) return; const li = el('li'); li.append(el('b', null, `In ${lab} (${d3.utcFormat('%b %Y')(parse(r.month))}): `), document.createTextNode(`${Math.round(r.up25 * 100)}% chance of being at least 25% above today, ${Math.round(r.down25 * 100)}% chance of being at least 25% below.`)); ul.appendChild(li); });
  }
  function olRisk(tbl, X) {
    tbl.replaceChildren(); const sc = X.scenarios.find((s) => s.id === OL.scen);
    $('#ol-risk-sub').textContent = `${sc.name} scenario. The chance that the price is at least 25% above today's at that point. Dependence on one country is scored 0–10: it is one part of the supply score in the table above.`;
    const th = el('thead'); const hr = el('tr'); ['Material', 'Today', 'Middle in 2 years', 'Chance of +25% in 2 years', 'Chance of +25% in 3 years', 'Dependence on one country'].forEach((t) => hr.appendChild(el('th', null, t))); th.appendChild(hr); tbl.appendChild(th);
    const tb = el('tbody'); const RM = new Map(((D.risk || {}).materials || []).map((m) => [m.id, m]));
    OL_MATS.filter((m) => m.id !== 'inr' && m.id !== 'cell_inr' && X.results[OL.scen][m.id]).forEach((m) => {
      const r = X.results[OL.scen][m.id]; const tr = el('tr', m.id === OL.mat ? 'sel' : null); tr.tabIndex = 0;
      const n = el('td', 'rname'); n.append(el('b', null, m.name));
      const conc = RM.get(m.id) && ((RM.get(m.id).h12 || {}).supply || {}).drivers ? RM.get(m.id).h12.supply.drivers.find((x) => x.key === 'concentration') : null;
      const sup = conc && conc.score != null ? { score: conc.score, level: conc.score < 4 ? 'Low' : conc.score < 6.5 ? 'Elevated' : 'High' } : null;
      tr.append(n, el('td', 'num', m.fmt(X.now[m.id]) + m.unit), el('td', 'num', m.fmt(r.m24.p50) + m.unit));
      [r.m24, r.m36].forEach((h) => { const td = el('td'); const pc = Math.round(h.up25 * 100); const c = el('span', 'pchance ' + (pc >= 45 ? 'hi' : pc >= 25 ? 'mid' : 'lo'), pc + '%'); c.title = `${pc}% chance of being at least 25% above today`; td.appendChild(c); tr.appendChild(td); });
      const ts = el('td'); ts.appendChild(sup ? riskChip(sup) : el('span', 'sub', '–')); tr.appendChild(ts);
      const pick = () => { OL.mat = m.id; renderOutlook(); $('#ol-chart').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); };
      tr.addEventListener('click', pick); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
  }
  function olMethod(box, X) {
    box.replaceChildren();
    const p = (t) => box.appendChild(el('p', null, t));
    const h = (t) => box.appendChild(el('h4', null, t));
    const link = (parent, text, url) => { const a = el('a', null, text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; parent.appendChild(a); return a; };
    h('How it works');
    const ol = el('ol', 'ol-steps'); box.appendChild(ol);
    [`Each scenario sets an expected price path from today's price through published forecasts (sources below).`,
     `Around that path, ${d3.format(',')(X.sims)} possible futures are simulated month by month. The size of the monthly swings is taken from each material's real price history, and a swing fades over time instead of building up for ever. Every scenario uses the same random draws, so the differences between scenarios come only from their assumptions.`,
     `Lithium, copper and aluminium are passed through the site's own cost model to work out LFP cathode, the cost to make a 314 Ah storage cell, and the cell price (cost plus the makers' margin, which also swings). The rupee path converts it to rupees.`,
     `The shaded likely range shows where 8 in 10 of the simulated futures land (P10–P90); the line is the middle (P50). The thin line is one typical simulated path, to show how prices swing month to month. For 2 and 3 years the page shows the chance of being at least 25% above today's price, as a percentage, so it is not confused with the 0–10 scores for the next 3 and 12 months.`].forEach((t) => ol.appendChild(el('li', null, t)));
    h('What the model learned from the history');
    const C = X.calibration; const ul = el('ul'); box.appendChild(ul);
    [['lithium', 'Lithium'], ['copper', 'Copper'], ['aluminium', 'Aluminium']].forEach(([k, n]) => { const c = C[k]; if (c) ul.appendChild(el('li', null, `${n}: swings about ${c.monthly_swing_pct}% in a typical month; a swing halves in about ${Math.round(c.half_life_months)} months (${c.how}). ${c.months_of_history} months of history from ${c.from}.`)); });
    if (C.inr) ul.appendChild(el('li', null, `Rupee: weakened about ${C.inr.drift_pct_a_year}% a year on average since 2015, swinging about ${C.inr.monthly_swing_pct}% a month.`));
    if (C.margin) ul.appendChild(el('li', null, `Cell makers' margin over the modelled cost: ${C.margin.now_pct}% today, ${C.margin.average_pct}% on average across ${C.margin.readings} monthly readings since Oct 2025; assumed to drift back to that average with a 6-month half-life.`));
    if (X.calibration_note) p(X.calibration_note);
    h('Track record (back-test)');
    p('The same model was re-run from past months using only the data available then, with no forecasts (the price expected to stay where it was), to check whether the real price later landed inside the 8-in-10 range. If the ranges are honest, that should happen about 80% of the time.');
    const bt = el('ul'); box.appendChild(bt);
    (X.backtest || []).forEach((b) => {
      const parts = ['m6', 'm12', 'm24'].filter((k) => b[k]).map((k) => `${k.slice(1)} months ahead: ${b[k].inside}% inside (${b[k].tests} tests; ${b[k].above}% above, ${b[k].below}% below)`);
      const name = { copper: 'Copper', aluminium: 'Aluminium', lithium: 'Lithium' }[b.material] || b.material;
      bt.appendChild(el('li', null, `${name}: ${parts.join('; ')}.`));
    });
    p('Copper and aluminium are close to the 80% target. Lithium is not: its only test period is the 2025–26 rally, when the price nearly quadrupled in a year, which a model with no outside information cannot foresee. That is why lithium leans on the scenarios, and why its ranges are wide.');
    h('Scenario assumptions and sources');
    const A = X.anchors;
    X.scenarios.forEach((s) => {
      const d2 = el('div', 'ol-src'); box.appendChild(d2); const t = el('p'); d2.appendChild(t);
      const dot = el('i', 'ol-dot'); dot.style.background = css(OL_COL[s.id]); t.append(dot, el('b', null, s.name + ': '), document.createTextNode(s.say));
      const li = A.lithium[s.id] && A.lithium[s.id].same_as ? null : A.lithium[s.id];
      if (li) { const q = el('p', 'sub'); q.append(document.createTextNode('Lithium: ' + li.note + ' Sources: ')); (li.sources || []).forEach((sr, i) => { if (i) q.append(document.createTextNode('; ')); link(q, sr.text, sr.url); }); d2.appendChild(q); }
      if (s.id === 'base' && X.curve && X.curve.length) d2.appendChild(el('p', 'sub', `Futures prices used tonight: ${X.curve.map((c) => `${d3.utcFormat('%b %Y')(parse(c.month + '-01'))} ${fmtUsd0(c.usd)}`).join(' · ')} (US$/t; thinly traded months left out).`));
      if (s.id === 'glut') d2.appendChild(el('p', 'sub', 'Note: the futures market is currently pricing 2027 lower than Goldman Sachs, so this scenario only falls below Base from 2028.'));
      if (s.id === 'curbs') { const q = el('p', 'sub'); q.append(document.createTextNode(X.curbs.note + ' Source for the licence pause: ')); (X.curbs.sources || []).forEach((sr) => link(q, sr.text, sr.url)); d2.appendChild(q); }
    });
    ['copper', 'aluminium'].forEach((k) => { const a = A[k].all; const q = el('p', 'sub'); q.append(document.createTextNode(`${k === 'copper' ? 'Copper' : 'Aluminium'}: ${a.note} Sources: `)); a.sources.forEach((sr, i) => { if (i) q.append(document.createTextNode('; ')); link(q, sr.text, sr.url); }); box.appendChild(q); });
    p(X.held_flat.note);
    const sp = el('p', 'sub'); sp.append(document.createTextNode(X.supply.note + ' Source: ')); X.supply.sources.forEach((sr) => link(sp, sr.text, sr.url)); box.appendChild(sp);
    p('Prices are in US$ on the same basis as the rest of the site. This is a planning aid built from public data, not investment or procurement advice.');
  }
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('#ol-jump'); if (!a) return; e.preventDefault(); jumpOutlook(); });
  // ---------- CV outlook: truck fuel mix, cost per km and battery demand (model; the workbook is the master) ----------
  const CVO = { seg: 'HCV', mix: 'National', loading: false, wait: [], R: null, scen: 'Base', vals: {}, raf: 0, built: false, linkRead: false, hashT: 0 };
  const CVO_F = [['Diesel', '--slate'], ['CNG', '--teal'], ['LNG', '--indigo'], ['BEV', '--green'], ['H2-ICE', '--amber'], ['FCEV', '--plum']];
  const CVO_NAME = { Diesel: 'Diesel', CNG: 'CNG', LNG: 'LNG', BEV: 'Battery electric', 'H2-ICE': 'Hydrogen engine', FCEV: 'Fuel cell' };
  const CVO_SEG = { LCV: 'Light', MCV: 'Medium', HCV: 'Heavy', National: 'All trucks' };
  const CVO_SEGL = { LCV: 'Light trucks (3.5–7.5 t)', MCV: 'Medium trucks (7.5–16 t)', HCV: 'Heavy trucks (over 16 t)', National: 'All new goods vehicles' };
  const cvoY0 = (M) => Math.max(M.years[0], Math.min(M.years[M.years.length - 1] - 1, new Date(istToday()).getUTCFullYear())); // "today": the current year
  const pct0 = (v) => (v * 100 >= 9.95 ? Math.round(v * 100) : Math.round(v * 1000) / 10) + '%';
  const gwhF = (v) => (v >= 99.5 ? d3.format(',.0f')(v) : v >= 9.95 ? v.toFixed(0) : v.toFixed(1));
  // the settings: each maps onto an input of the model engine; `k` is its key in a shared link
  const CVO_CTL = [
    { id: 'fadeYears', sh: (v) => (v === 0 ? 'barriers never fade' : `barriers fade in ${v} years`),  k: 'f', main: true, label: 'Years for barriers to fade once a fuel is cheaper than diesel', base: (I) => I.fadeYears, min: 0, max: 40, step: 1, fmt: (v) => (v === 0 ? 'Never' : `${v} years`), put: (o, v) => { o.fadeYears = v; }, note: 'The biggest lever. 16–25 years fits ICRA’s growth benchmark.' },
    { id: 'dieselEsc', sh: (v) => `diesel ${pctS(v * 100)}/yr`,  k: 'd', main: true, label: 'Diesel price, change a year', base: (I) => I.fuelPrice.Diesel.esc, min: 0, max: 0.08, step: 0.005, fmt: (v) => pctS(v * 100), put: (o, v) => { (o.fuelEsc = o.fuelEsc || {}).Diesel = v; }, note: 'Before inflation.' },
    { id: 'gasEsc', sh: (v) => `CNG/LNG ${pctS(v * 100)}/yr`,  k: 'g', main: true, label: 'CNG and LNG price, change a year', base: (I) => I.fuelPrice.CNG.esc, min: 0, max: 0.08, step: 0.005, fmt: (v) => pctS(v * 100), put: (o, v) => { o.fuelEsc = o.fuelEsc || {}; o.fuelEsc.CNG = v; o.fuelEsc.LNG = v; }, note: 'Before inflation.' },
    { id: 'elecEsc', sh: (v) => `electricity ${pctS(v * 100)}/yr`,  k: 'e', main: true, label: 'Electricity price, change a year', base: (I) => I.fuelPrice.BEV.esc, min: -0.03, max: 0.05, step: 0.005, fmt: (v) => pctS(v * 100), put: (o, v) => { (o.fuelEsc = o.fuelEsc || {}).BEV = v; }, note: 'Before inflation; depot charging.' },
    { id: 'battery2030', sh: (v) => `battery $${Math.round(v)}/kWh in 2030`,  k: 'b', main: true, label: 'Battery pack price in 2030', base: (I) => I.batteryUSD[12], min: 40, max: 130, step: 1, fmt: (v) => `$${Math.round(v)}/kWh`, put: (o, v) => { o.battery2030 = v; }, note: 'Global average. BloombergNEF’s latest outlook: about $88.' },
    { id: 'subRate', sh: (v) => `subsidy \u20b9${d3.format(',.0f')(v * 1e5)}/kWh`,  k: 'sr', label: 'E-truck subsidy per kWh', base: (I) => I.subRate, min: 0, max: 0.1, step: 0.005, fmt: (v) => '₹' + d3.format(',.0f')(v * 1e5), put: (o, v) => { o.subRate = v; }, note: 'Capped at 10% of the price and by weight class.' },
    { id: 'subEnd', sh: (v) => `subsidy until ${v}`,  k: 'se', label: 'Last year of the subsidy', base: (I) => I.subEnd, min: 2025, max: 2035, step: 1, fmt: (v) => String(v), put: (o, v) => { o.subEnd = v; }, note: 'PM E-DRIVE runs to March 2028.' },
    { id: 'costSens', sh: (v) => `cost sensitivity ${v}`,  k: 'cs', label: 'How strongly buyers react to cost', base: (I) => I.costSens, min: 1, max: 8, step: 0.5, fmt: (v) => String(v), put: (o, v) => { o.costSens = v; }, note: '' },
    { id: 'parityMargin', sh: (v) => (v === 0 ? 'no head start over diesel' : `must be ${Math.round(v * 100)}% cheaper than diesel`),  k: 'pm', label: 'Head start needed over diesel before barriers fade', base: (I) => I.parityMargin, min: 0, max: 0.2, step: 0.01, fmt: (v) => (v === 0 ? 'None' : `${Math.round(v * 100)}% cheaper`), put: (o, v) => { o.parityMargin = v; }, note: '' },
    { id: 'lngLoss', k: 'll', sh: (v) => `LNG losses ${(v * 100).toFixed(1)}%`, label: 'LNG lost before the engine (boil-off, venting, refuelling)', base: (I) => I.lngLoss || 0, min: 0, max: 0.08, step: 0.005, fmt: (v) => (v * 100).toFixed(1) + '%', put: (o, v) => { o.lngLoss = v; }, note: 'The current model has none. 2% has been proposed to the model owners; 0.5–5% is the published range.' },
    { id: 'discount', sh: (v) => `cost of money ${(v * 100).toFixed(1)}%`,  k: 'r', label: 'Buyer’s cost of money (real)', base: (I) => I.discount, min: 0.06, max: 0.14, step: 0.005, fmt: (v) => (v * 100).toFixed(1) + '%', put: (o, v) => { o.discount = v; }, note: '' },
  ];
  function ensureCvo(cb) {
    if (D.cvo !== undefined) { cb(); return; }
    CVO.wait.push(cb); if (CVO.loading) return; CVO.loading = true;
    Promise.all(['cvoutlook', 'cvo_observed'].map((f) => fetch(`data/${f}.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null))).then(([j, o]) => {
      CVO.loading = false; D.cvo = j && window.LBPOutlook ? j : null; D.cvoObs = o;
      CVO.wait.splice(0).forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    });
  }
  function cvoRuns() { // base case plus the range that fits the ICRA benchmark (barriers fading over 16 or 25 years)
    if (CVO.R) return CVO.R;
    const M = D.cvo, E = window.LBPOutlook, rg = M.meta.range;
    const base = E.run(M, 'Base'), fast = E.run(M, 'Base', { fadeYears: rg.fadeLow }), slow = E.run(M, 'Base', { fadeYears: rg.fadeHigh });
    CVO.R = { M, base, rng: (get) => { const a = get(fast), b = get(slow); return { lo: a.map((v, i) => Math.min(v, b[i])), hi: a.map((v, i) => Math.max(v, b[i])), mid: get(base) }; } };
    return CVO.R;
  }
  const cvoVal = (c, I) => (CVO.vals[c.id] != null ? CVO.vals[c.id] : c.base(I));
  const cvoChanged = (I) => CVO.scen !== 'Base' || CVO_CTL.some((c) => Math.abs(cvoVal(c, I) - c.base(I)) > 1e-9);
  function cvoChanges() { // plain list of what differs from the base case, e.g. "Policy push scenario, barriers fade in 15 years"
    const M = D.cvo, I = M.inputs, out = [];
    if (CVO.scen !== 'Base') { const sc = M.scenarioInfo.find((x) => x.id === CVO.scen); out.push(`${sc ? sc.name : CVO.scen} scenario`); }
    CVO_CTL.forEach((c) => { const v = cvoVal(c, I); if (Math.abs(v - c.base(I)) > 1e-9) out.push(c.sh(v)); });
    return out.join(', ');
  }
  function cvoCurrent() {
    const X = cvoRuns(), I = X.M.inputs;
    if (!cvoChanged(I)) return { R: X.base, custom: false };
    const o = {}; CVO_CTL.forEach((c) => c.put(o, cvoVal(c, I)));
    return { R: window.LBPOutlook.run(X.M, CVO.scen, o), custom: true };
  }
  const cvoShare = (R, key, f) => (key === 'National' ? R.natShare[f] : R.share[key][f]);
  // shared links: #cvo?s=PolicyPush&f=15&d=0.07 (the address only; nothing is stored)
  function cvoHash() {
    const I = D.cvo.inputs; const q = [];
    if (CVO.scen !== 'Base') q.push('s=' + encodeURIComponent(CVO.scen));
    CVO_CTL.forEach((c) => { const v = cvoVal(c, I); if (Math.abs(v - c.base(I)) > 1e-9) q.push(`${c.k}=${+v.toFixed(4)}`); });
    return 'cvo' + (q.length ? '?' + q.join('&') : '');
  }
  function cvoReadHash(h) {
    if (!D.cvo) return; const q = new URLSearchParams(String(h || '').split('?')[1] || ''); const I = D.cvo.inputs;
    const sc = q.get('s'); CVO.scen = sc && D.cvo.scenarioInfo.some((x) => x.id === sc) ? sc : 'Base';
    CVO.vals = {};
    CVO_CTL.forEach((c) => { const v = q.get(c.k); if (v != null && v !== '' && isFinite(+v)) CVO.vals[c.id] = Math.min(c.max, Math.max(c.min, +v)); });
    if (CVO.built) { $('#cvo-scen').value = CVO.scen; CVO_CTL.forEach((c) => { $('#cvo-c-' + c.id).value = cvoVal(c, I); }); }
  }
  function cvoSyncHash() { clearTimeout(CVO.hashT); CVO.hashT = setTimeout(() => { if (S.tab !== 'cvo' || !D.cvo) return; const h = '#' + cvoHash(); if (location.hash !== h) { try { history.replaceState(history.state, '', h); NAV.cur = h.slice(1); } catch (e) { /* ignore */ } } }, 250); }
  function renderCvo() {
    ensureCvo(() => {
      if (S.tab !== 'cvo') return;
      if (!D.cvo) { fail($('#cvo-tiles'), 'The outlook is not available yet'); return; }
      if (!CVO.linkRead) { CVO.linkRead = true; cvoReadHash(location.hash); }
      paintCvo(); pageHero('cvo');
    });
  }
  function cvoRepaint() { cvoSyncHash(); if (CVO.raf) return; CVO.raf = requestAnimationFrame(() => { CVO.raf = 0; if (S.tab === 'cvo' && D.cvo) paintCvo(); }); }
  function cvoBuildControls(M) {
    if (CVO.built) return; CVO.built = true; const I = M.inputs;
    const sel = $('#cvo-scen'); sel.replaceChildren();
    M.scenarioInfo.forEach((sc) => { const o = el('option', null, sc.name); o.value = sc.id; sel.appendChild(o); });
    sel.value = CVO.scen; sel.addEventListener('change', () => { CVO.scen = sel.value; cvoRepaint(); });
    const mk = (c) => {
      const w = el('div', 'cvo-ctl'); const id = 'cvo-c-' + c.id;
      const lab = el('label', 'cvo-l', c.label); lab.htmlFor = id;
      const out = el('output', 'cvo-o'); out.htmlFor = id; out.id = id + '-o';
      const inp = el('input'); inp.type = 'range'; inp.id = id; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.value = cvoVal(c, I);
      inp.addEventListener('input', () => { CVO.vals[c.id] = +inp.value; cvoRepaint(); });
      const top = el('div', 'cvo-lt'); top.append(lab, out);
      const foot = el('div', 'cvo-ft'); const bb = el('span', 'cvo-b'); bb.id = id + '-b'; foot.appendChild(bb); if (c.note) foot.appendChild(el('span', 'cvo-n', c.note));
      w.append(top, inp, foot); return w;
    };
    const a = $('#cvo-sliders'), b = $('#cvo-sliders2'); a.replaceChildren(); b.replaceChildren();
    CVO_CTL.forEach((c) => (c.main ? a : b).appendChild(mk(c)));
    $('#cvo-reset').addEventListener('click', () => { CVO.vals = {}; CVO.scen = 'Base'; sel.value = 'Base'; CVO_CTL.forEach((c) => { $('#cvo-c-' + c.id).value = c.base(I); }); cvoRepaint(); });
    $('#cvo-csv').addEventListener('click', cvoCsv);
    $('#cvo-share').addEventListener('click', () => copyLink(cvoHash(), cvoChanged(I) ? 'Link to these settings' : 'Link to the CV outlook'));
  }
  function cvoSyncControls(M) {
    const I = M.inputs; const info = M.scenarioInfo.find((x) => x.id === CVO.scen);
    $('#cvo-scen-say').textContent = info ? info.say : '';
    CVO_CTL.forEach((c) => {
      const v = cvoVal(c, I); $('#cvo-c-' + c.id + '-o').textContent = c.fmt(v);
      const b = $('#cvo-c-' + c.id + '-b'); const same = Math.abs(v - c.base(I)) < 1e-9;
      b.textContent = same ? 'Base' : `Base ${c.fmt(c.base(I))}`; b.classList.toggle('is-set', !same);
    });
    const ch = cvoChanged(I); $('#cvo-reset').disabled = !ch;
    const st = $('#cvo-state'); st.textContent = ch ? 'Changed' : 'Base case'; st.classList.toggle('is-set', ch);
  }
  function paintCvo() {
    const X = cvoRuns(), M = X.M, I = M.inputs; cvoBuildControls(M); cvoSyncControls(M);
    const C = cvoCurrent(), B = C.R, custom = C.custom, Y0 = cvoY0(M);
    const iT = M.years.indexOf(Y0), i30 = M.years.indexOf(2030), i41 = M.years.indexOf(2041);
    // headline tiles
    const tb = $('#cvo-tiles'); tb.replaceChildren();
    const g = X.rng((r) => r.gwh), bev = X.rng((r) => r.natShare.BEV), dsl = X.rng((r) => r.natShare.Diesel);
    const SR = cvoScenRuns(), span = (get) => { const v = SR.map(get); return [Math.min(...v), Math.max(...v)]; };
    const tile = (lab, when, cur, base, lo, hi, f, unit, now, cls, sp, act) => {
      const t = el('div', 'cvo-tile ' + (cls || '') + (custom ? ' is-custom' : ''));
      t.append(el('span', 'ct-l', lab));
      const v = el('div', 'ct-v'); const b = el('b', null, f(cur)); if (unit) b.appendChild(el('span', 'u', unit)); v.append(b, el('span', 'ct-w', when)); t.appendChild(v);
      if (now != null) t.appendChild(el('span', 'ct-now', now));
      if (act) t.appendChild(act);
      const mx = Math.max(hi, cur, base) * 1.12; const pos = (x) => `${Math.max(0, Math.min(100, (x / mx) * 100))}%`;
      const bar = el('div', 'ct-bar'); bar.setAttribute('aria-hidden', 'true');
      const rg = el('i', 'ct-rg'); rg.style.left = pos(lo); rg.style.width = `calc(${pos(hi)} - ${pos(lo)})`; bar.appendChild(rg);
      const db = el('i', 'ct-dot base'); db.style.left = pos(base); bar.appendChild(db);
      if (custom) { const dc = el('i', 'ct-dot you'); dc.style.left = pos(cur); bar.appendChild(dc); }
      t.appendChild(bar);
      t.appendChild(el('span', 'ct-r', (custom ? `Base ${f(base)}${unit || ''} · ` : '') + `Range ${f(lo)}–${f(hi)}${unit || ''} as barriers fade over ${M.meta.range.fadeLow}–${M.meta.range.fadeHigh} years`));
      if (sp) t.appendChild(el('span', 'ct-r ct-sc', `All ${SR.length} scenarios: ${f(sp[0])}–${f(sp[1])}${unit || ''}`));
      tb.appendChild(t);
    };
    const actual = (id) => { // the latest published figure, from the check panel's data
      const r = cvoObsRows(M).find((x) => x.id === id); if (!r) return null;
      const a = el('span', 'ct-act'); a.append(document.createTextNode(`Actual ${pct0(r.ov)} · `), link(r.when.replace(/^FADA retail, /, 'FADA, '), r.url)); return a;
    };
    tile('Battery demand from new trucks', 'in 2030', B.gwh[i30], g.mid[i30], g.lo[i30], g.hi[i30], gwhF, ' GWh', `Today (model) ${gwhF(B.gwh[iT])} GWh a year`, 'gwh', span((r) => r.gwh[i30]));
    tile('Battery demand from new trucks', 'in 2041', B.gwh[i41], g.mid[i41], g.lo[i41], g.hi[i41], gwhF, ' GWh', `2035 (model): ${gwhF(B.gwh[M.years.indexOf(2035)])} GWh a year`, 'gwh', span((r) => r.gwh[i41]));
    tile('Electric share of new trucks', 'in 2041', B.natShare.BEV[i41], bev.mid[i41], bev.lo[i41], bev.hi[i41], pct0, '', `Today (model) ${pct0(B.natShare.BEV[iT])}`, 'bev', span((r) => r.bev[i41]), actual('evShare'));
    tile('Diesel share of new trucks', 'in 2041', B.natShare.Diesel[i41], dsl.mid[i41], dsl.lo[i41], dsl.hi[i41], pct0, '', `Today (model) ${pct0(B.natShare.Diesel[iT])}`, 'dsl', span((r) => r.dsl[i41]), actual('dieselShare'));
    // the one assumption that matters
    const fy = cvoVal(CVO_CTL[0], I); const kl = $('#cvo-keyline'); kl.replaceChildren();
    kl.append(el('b', null, 'The key assumption: '), document.createTextNode(fy === 0
      ? 'you have set today’s barriers (charging, range, resale value, habit) never to fade, so new fuels stay near today’s shares whatever they cost.'
      : `once a fuel costs less per km than diesel, today’s barriers (charging, range, resale value, habit) fade away over ${fy} years. ${M.meta.range.fadeLow}–${M.meta.range.fadeHigh} years fits ICRA’s growth benchmark; no other setting moves the result as much.`));
    // when each fuel beats diesel
    cvoMatrix($('#cvo-matrix'), M, B, Y0);
    { const r = cvoObsRows(M).find((x) => x.id === 'tcoHeavyEV'); const n = $('#cvo-matrix-note'); n.replaceChildren();
      if (r) n.append(document.createTextNode('“Already” for battery electric rests on the model’s mileage and price inputs (see the cost breakdown below). Published studies disagree: '), link('ICCT', r.url), document.createTextNode(' puts electric trucks at 1.2–1.6× diesel’s cost' + (r.also ? '; ' : '.')), ...(r.also ? [link('CALSTART', r.also.url), document.createTextNode(' finds about 24% cheaper on busy corridors.')] : [])); }
    const sb = $('#cvo-seg-tco'); sb.replaceChildren();
    ['LCV', 'MCV', 'HCV'].forEach((kk) => { const bt = el('button', null, CVO_SEG[kk]); bt.type = 'button'; bt.setAttribute('aria-pressed', String(kk === CVO.seg)); bt.addEventListener('click', () => { CVO.seg = kk; paintCvo(); }); sb.appendChild(bt); });
    $('#cvo-tco-sub').textContent = `${CVO_SEGL[CVO.seg]} · ₹ per km at today’s prices`;
    cvoTco($('#cvo-tco'), $('#cvo-tco-key'), M, B, CVO.seg, Y0);
    CVO.lastB = B; CVO.lastY0 = Y0; cvoParts($('#cvo-parts'), M, B, CVO.seg, Y0, CVO.tcoY || Y0);
    // fuel mix
    const mb = $('#cvo-seg-mix'); mb.replaceChildren();
    ['National', 'LCV', 'MCV', 'HCV'].forEach((kk) => { const bt = el('button', null, CVO_SEG[kk]); bt.type = 'button'; bt.setAttribute('aria-pressed', String(kk === CVO.mix)); bt.addEventListener('click', () => { CVO.mix = kk; paintCvo(); }); mb.appendChild(bt); });
    cvoMix($('#cvo-mix'), $('#cvo-mix-key'), M, B, CVO.mix, Y0, X, custom);
    // battery demand
    cvoGwh($('#cvo-gwh'), $('#cvo-gwh-key'), M, X, B, custom, Y0);
    cvoScens($('#cvo-scens'), M);
    // model against the latest data, and the footer
    if (!CVO.static) { cvoCheck($('#cvo-check'), M, X.base); cvoHow(M); CVO.static = true; }
  }
  function cvoMatrix(box, M, B, Y0) {
    box.replaceChildren(); const sm = (box.clientWidth || 700) < 520;
    const cols = CVO_F.filter(([f]) => f !== 'Diesel');
    const head = el('div', 'cm-row cm-head'); head.appendChild(el('span', 'cm-seg', ''));
    cols.forEach(([f, cv]) => { const h = el('span', 'cm-h'); const sw = el('i', 'cvo-sw'); sw.style.background = css(cv); h.append(sw, document.createTextNode(CVO_NAME[f])); head.appendChild(h); });
    box.appendChild(head);
    ['LCV', 'MCV', 'HCV'].forEach((s) => {
      const r = el('button', 'cm-row' + (s === CVO.seg ? ' sel' : '')); r.type = 'button'; r.setAttribute('aria-pressed', String(s === CVO.seg)); r.title = 'Show cost per km for ' + CVO_SEGL[s].toLowerCase();
      r.appendChild(el('span', 'cm-seg', CVO_SEGL[s]));
      cols.forEach(([f]) => {
        const p = B.parity[s][f], ok = M.inputs.eligible[s][f] === 1;
        const c = el('span', 'cm-c');
        const chip = !ok ? el('span', 'cm-chip na', sm ? '–' : 'No product') : p <= Y0 ? el('span', 'cm-chip now', sm ? 'Now' : 'Already') : p <= 2041 ? el('span', 'cm-chip ' + (p <= 2032 ? 'soon' : 'late'), String(p)) : el('span', 'cm-chip never', sm ? 'Later' : 'Not by 2041');
        if (sm) chip.title = !ok ? 'No product in this class' : p <= Y0 ? 'Already cheaper than diesel' : p <= 2041 ? `Cheaper than diesel from ${p}` : 'Not cheaper than diesel by 2041';
        c.appendChild(chip); r.appendChild(c);
      });
      r.addEventListener('click', () => { CVO.seg = s; paintCvo(); });
      box.appendChild(r);
    });
  }
  function cvoTco(box, key, M, B, seg, Y0) {
    box.replaceChildren(); key.replaceChildren();
    const I = M.inputs, ff = Math.pow(1 + I.inflation, Y0 - I.baseYear); // model values are in 2024 rupees; shown at today's prices
    const off = M.years.indexOf(Y0), ys = M.years.slice(off);
    const fuels = CVO_F.filter(([f]) => f === 'Diesel' || I.eligible[seg][f] === 1);
    const W = box.clientWidth || 700, H = 300, narrow = W < 560;
    const vals = fuels.flatMap(([f]) => B.tco[seg][f].slice(off).map((v) => v * ff));
    const y = d3.scaleLinear([Math.min(...vals) * 0.9, Math.max(...vals) * 1.04], [H - 28, 10]).nice();
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H).attr('role', 'img').attr('aria-label', `Cost per km by fuel, ${CVO_SEGL[seg].toLowerCase()}, ${Y0} to 2041`);
    const fmt = (v) => '₹' + d3.format(',.0f')(v);
    const left = measure(svg, y.ticks(5).map(fmt)) + 12, right = narrow ? 12 : 132;
    const x = d3.scaleLinear([Y0, 2041], [left, W - right]);
    const tv = (narrow ? [Y0, 2030, 2035, 2041] : [Y0, 2028, 2030, 2032, 2035, 2038, 2041]).filter((v, i, a) => v >= Y0 && a.indexOf(v) === i);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(fmt).tickSize(-(W - left - right))).call(axisStyle);
    svg.append('g').attr('transform', `translate(0,${H - 28})`).call(d3.axisBottom(x).tickValues(tv).tickFormat((v) => (v === Y0 ? 'Today' : String(v))).tickSize(0).tickPadding(10)).call(axisStyle);
    const labels = [];
    fuels.forEach(([f, cv]) => {
      const c = css(cv), pts = ys.map((yy, i) => ({ y: yy, v: B.tco[seg][f][off + i] * ff }));
      const dashed = f === 'H2-ICE' || f === 'FCEV';
      svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', c).attr('stroke-width', f === 'Diesel' ? 3 : 2.2).attr('stroke-linecap', 'round').attr('stroke-dasharray', dashed ? '5 4' : null).attr('d', d3.line().x((p) => x(p.y)).y((p) => y(p.v)).curve(d3.curveMonotoneX));
      const p = B.parity[seg][f];
      if (f !== 'Diesel' && p > Y0 && p <= 2041) { const cx = x(p), cy = y(B.tco[seg][f][M.years.indexOf(p)] * ff); svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 5).attr('fill', c).attr('stroke', css('--panel')).attr('stroke-width', 2); if (!narrow) svg.append('text').attr('x', cx).attr('y', cy - 10).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 700).attr('fill', c).text(p); }
      labels.push({ y: y(pts[pts.length - 1].v), t: `${CVO_NAME[f]} ${fmt(pts[pts.length - 1].v)}`, c });
      const s = el('span'); const i = el('i', dashed ? 'lg-dash' : 'lg-line'); i.style.setProperty('--c', c); s.append(i, document.createTextNode(CVO_NAME[f])); key.appendChild(s);
    });
    if (!narrow) { labels.sort((a, b) => a.y - b.y); for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 14) labels[i].y = labels[i - 1].y + 14; labels.forEach((l) => svg.append('text').attr('x', W - right + 8).attr('y', l.y + 4).attr('font-size', 11.5).attr('fill', l.c).attr('font-weight', 600).text(l.t)); key.hidden = true; } else key.hidden = false;
    const rule = svg.append('line').attr('y1', 10).attr('y2', H - 28).attr('stroke', css('--axis')).attr('opacity', 0);
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', W - left - right).attr('height', H - 28).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => {
        const yy = Math.max(Y0, Math.min(2041, Math.round(x.invert(d3.pointer(ev)[0])))); const k = M.years.indexOf(yy);
        rule.attr('x1', x(yy)).attr('x2', x(yy)).attr('opacity', 1);
        if (CVO.tcoY !== yy) { CVO.tcoY = yy; cvoParts($('#cvo-parts'), M, B, seg, Y0, yy); }
        showTip(ev, (t) => { t.appendChild(el('div', 'k', `${yy === Y0 ? 'Today' : yy} · ${CVO_SEG[seg].toLowerCase()} trucks, ₹ per km`)); fuels.slice().sort((a, b) => B.tco[seg][a[0]][k] - B.tco[seg][b[0]][k]).forEach(([f, cv]) => tipRow(t, css(cv), CVO_NAME[f], fmt(B.tco[seg][f][k] * ff) + (f === 'Diesel' ? '' : ` (${pctS((B.tco[seg][f][k] / B.tco[seg].Diesel[k] - 1) * 100)})`))); });
      }).on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hideTip(); if (CVO.tcoY) { CVO.tcoY = null; cvoParts($('#cvo-parts'), M, B, seg, Y0, Y0); } }));
  }
  function cvoMix(box, key, M, B, k, Y0, X, custom) {
    box.replaceChildren(); key.replaceChildren();
    const off = M.years.indexOf(Y0), ys = M.years.slice(off);
    const fuels = CVO_F.filter(([f]) => ys.some((yy, i) => cvoShare(B, k, f)[off + i] > 0.0005));
    const rows = ys.map((yy, i) => { const o = { y: yy }; fuels.forEach(([f]) => { o[f] = cvoShare(B, k, f)[off + i]; }); return o; });
    const st = d3.stack().keys(fuels.map(([f]) => f))(rows);
    const W = box.clientWidth || 700, H = 290, narrow = W < 560, right = narrow ? 12 : 132;
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H).attr('role', 'img').attr('aria-label', `Fuel mix of new truck sales, ${CVO_SEGL[k].toLowerCase()}, today to 2041`);
    const y = d3.scaleLinear([0, 1], [H - 28, 10]); const left = measure(svg, ['100%']) + 12;
    const x = d3.scaleLinear([Y0, 2041], [left, W - right]);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).tickValues([0, 0.25, 0.5, 0.75, 1]).tickFormat(d3.format('.0%')).tickSize(-(W - left - right))).call(axisStyle);
    const tv = (narrow ? [Y0, 2030, 2035, 2041] : [Y0, 2028, 2030, 2032, 2035, 2038, 2041]).filter((v, i, a) => v >= Y0 && a.indexOf(v) === i);
    svg.append('g').attr('transform', `translate(0,${H - 28})`).call(d3.axisBottom(x).tickValues(tv).tickFormat((v) => (v === Y0 ? 'Today' : String(v))).tickSize(0).tickPadding(10)).call(axisStyle);
    const cmap = Object.fromEntries(CVO_F);
    svg.append('g').selectAll('path').data(st).join('path').attr('fill', (s) => css(cmap[s.key])).attr('fill-opacity', 0.88).attr('stroke', css('--panel')).attr('stroke-width', 1)
      .attr('d', d3.area().x((d) => x(d.data.y)).y0((d) => y(d[0])).y1((d) => y(d[1])).curve(d3.curveMonotoneX));
    // milestone markers: share of the lower layer (diesel) at 2030
    if (custom) { const bd = cvoShare(X.base, k, 'Diesel').slice(off); svg.append('path').datum(ys.map((yy, i) => ({ y: yy, v: bd[i] }))).attr('fill', 'none').attr('stroke', css('--fg')).attr('stroke-width', 1.6).attr('stroke-dasharray', '4 3').attr('d', d3.line().x((p) => x(p.y)).y((p) => y(p.v)).curve(d3.curveMonotoneX)); }
    if (!narrow) {
      const labs = st.map((s) => { const last = s[s.length - 1]; return { y: y((last[0] + last[1]) / 2), t: `${CVO_NAME[s.key]} ${pct0(last[1] - last[0])}`, c: css(cmap[s.key]), v: last[1] - last[0] }; }).filter((l) => l.v >= 0.01);
      labs.sort((a, b) => a.y - b.y); for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 14) labs[i].y = labs[i - 1].y + 14;
      labs.forEach((l) => svg.append('text').attr('x', W - right + 8).attr('y', l.y + 4).attr('font-size', 11.5).attr('font-weight', 600).attr('fill', l.c).text(l.t));
    }
    fuels.forEach(([f, cv]) => { const s = el('span'); const i = el('i', 'lg-band2'); i.style.setProperty('--c', css(cv)); s.append(i, document.createTextNode(CVO_NAME[f])); key.appendChild(s); });
    if (custom) { const s = el('span'); const i = el('i', 'lg-dash'); i.style.setProperty('--c', css('--fg')); s.append(i, document.createTextNode('Diesel share, base case')); key.appendChild(s); }
    const rule = svg.append('line').attr('y1', 10).attr('y2', H - 28).attr('stroke', css('--fg')).attr('stroke-opacity', 0.5).attr('opacity', 0);
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', W - left - right).attr('height', H - 28).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => {
        const yy = Math.max(Y0, Math.min(2041, Math.round(x.invert(d3.pointer(ev)[0])))); const r = rows[yy - Y0];
        rule.attr('x1', x(yy)).attr('x2', x(yy)).attr('opacity', 1);
        showTip(ev, (t) => { t.appendChild(el('div', 'k', `${yy === Y0 ? 'Today' : yy} · share of new sales`)); fuels.slice().reverse().forEach(([f, cv]) => tipRow(t, css(cv), CVO_NAME[f], pct0(r[f]))); });
      }).on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hideTip(); }));
  }
  function cvoGwh(box, key, M, X, B, custom, Y0) {
    box.replaceChildren(); key.replaceChildren();
    const off = M.years.indexOf(Y0), ys = M.years.slice(off), g = X.rng((r) => r.gwh);
    const SC = [['LCV', '--teal'], ['MCV', '--blue'], ['HCV', '--green']];
    const rows = ys.map((yy, i) => ({ y: yy, LCV: B.gwhBySeg.LCV[off + i], MCV: B.gwhBySeg.MCV[off + i], HCV: B.gwhBySeg.HCV[off + i], lo: g.lo[off + i], hi: g.hi[off + i], tot: B.gwh[off + i], base: g.mid[off + i] }));
    const st = d3.stack().keys(SC.map(([s]) => s))(rows);
    const W = box.clientWidth || 700, H = 290, narrow = W < 560;
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H).attr('role', 'img').attr('aria-label', `Battery demand from new electric trucks, GWh a year, today to 2041`);
    const y = d3.scaleLinear([0, d3.max(rows, (r) => Math.max(custom ? r.base : r.hi, r.tot)) * 1.12], [H - 28, 10]).nice();
    const left = measure(svg, y.ticks(5).map(String)) + 12;
    const x = d3.scaleBand(ys, [left, W - 8]).padding(0.22);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - left - 8))).call(axisStyle);
    const tv = (narrow ? [Y0, 2030, 2035, 2041] : [Y0, 2028, 2030, 2032, 2035, 2038, 2041]).filter((v, i, a) => v >= Y0 && a.indexOf(v) === i);
    svg.append('g').attr('transform', `translate(0,${H - 28})`).call(d3.axisBottom(x).tickValues(tv).tickFormat((v) => (v === Y0 ? 'Today' : String(v))).tickSize(0).tickPadding(10)).call(axisStyle);
    svg.append('text').attr('x', left - 8).attr('y', 6).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', css('--muted')).text('GWh');
    const cmap = Object.fromEntries(SC);
    svg.append('g').selectAll('g').data(st).join('g').attr('fill', (s) => css(cmap[s.key])).selectAll('rect').data((s) => s).join('rect')
      .attr('x', (d) => x(d.data.y)).attr('width', x.bandwidth()).attr('rx', 1.5).attr('y', (d) => y(d[1])).attr('height', (d) => Math.max(0, y(d[0]) - y(d[1])));
    const wg = svg.append('g').attr('stroke', css('--fg')).attr('stroke-width', 1.2);
    if (!custom) rows.forEach((r) => { const cx = x(r.y) + x.bandwidth() / 2; wg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', y(r.lo)).attr('y2', y(r.hi)).attr('stroke-opacity', 0.55); });
    else rows.forEach((r) => wg.append('line').attr('x1', x(r.y) - 2).attr('x2', x(r.y) + x.bandwidth() + 2).attr('y1', y(r.base)).attr('y2', y(r.base)).attr('stroke-width', 2));
    [2030, 2035, 2041].filter((yy) => yy >= Y0).forEach((yy) => { const r = rows[yy - Y0]; svg.append('text').attr('x', x(yy) + x.bandwidth() / 2).attr('y', y(Math.max(r.tot, custom ? r.base : r.hi)) - 6).attr('text-anchor', 'middle').attr('font-size', 12).attr('font-weight', 700).attr('fill', css('--fg')).text(gwhF(r.tot)); });
    SC.forEach(([s, cv]) => { const sp = el('span'); const i = el('i', 'lg-band2'); i.style.setProperty('--c', css(cv)); sp.append(i, document.createTextNode(CVO_SEG[s] + ' trucks')); key.appendChild(sp); });
    { const sp = el('span'); const i = el('i', 'lg-line'); i.style.setProperty('--c', css('--fg')); sp.append(i, document.createTextNode(custom ? 'Base case, all trucks' : 'Range, all trucks')); key.appendChild(sp); }
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', W - left).attr('height', H - 28).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => {
        const px = d3.pointer(ev)[0]; const r = rows.find((q) => px >= x(q.y) - x.step() * x.paddingInner() / 2 && px < x(q.y) + x.bandwidth() + x.step() * x.paddingInner() / 2) || rows[rows.length - 1];
        showTip(ev, (t) => { t.appendChild(el('div', 'k', `${r.y === Y0 ? 'Today' : r.y} · new battery packs`)); tipRow(t, null, custom ? 'With your changes' : 'All trucks', `${gwhF(r.tot)} GWh`); if (custom) tipRow(t, null, 'Base case', `${gwhF(r.base)} GWh`); else tipRow(t, null, 'Range', `${gwhF(r.lo)}–${gwhF(r.hi)} GWh`); SC.slice().reverse().forEach(([s, cv]) => tipRow(t, css(cv), CVO_SEG[s] + ' trucks', `${gwhF(r[s])} GWh`)); if (custom) t.appendChild(el('div', 'note', `Changes: ${cvoChanges()}`)); });
      }).on('pointerleave', onLeave(hideTip));
  }
  // the model's base case against the latest published figures (assets/cvo-check.js); display only, never changes the model
  function cvoObsRows(M) { if (!CVO.obsRows) CVO.obsRows = D.cvoObs && window.LBPCheck ? window.LBPCheck.evaluate(M, D.cvoObs, cvoRuns().base) : []; return CVO.obsRows; }
  const CVO_FMT = { usd: (v) => `$${Math.round(v)}/kWh`, inr: (v) => `₹${v.toFixed(1)}/kg`, units: (v) => `${(v / 1e6).toFixed(2)} million`, pct: (v) => pct0(v), ratio: (v) => `${v.toFixed(2)}× diesel` };
  function cvoSpark(r) { // monthly readings (dots) against the model (line), with the 20% band
    const W = 120, H = 34, v = r.hist.flatMap((h) => [h.v, h.mv * 1.2, h.mv * 0.8]);
    const y = d3.scaleLinear([Math.min(...v) * 0.9, Math.max(...v) * 1.05], [H - 3, 3]);
    const i0 = d3.min(r.hist, (h) => +h.m.slice(0, 4) * 12 + +h.m.slice(5)), i1 = d3.max(r.hist, (h) => +h.m.slice(0, 4) * 12 + +h.m.slice(5));
    const x = d3.scaleLinear([i0, Math.max(i1, i0 + 1)], [4, W - 4]); const xi = (h) => x(+h.m.slice(0, 4) * 12 + +h.m.slice(5));
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('class', 'ck-sp').attr('role', 'img')
      .attr('aria-label', `Monthly readings ${r.hist.map((h) => window.LBPCheck.monthName(h.m) + ' ' + CVO_FMT[r.fmt](h.v)).join(', ')}; model ${CVO_FMT[r.fmt](r.mv)}`);
    svg.append('path').attr('d', d3.area().x(xi).y0((h) => y(h.mv * 0.8)).y1((h) => y(h.mv * 1.2))(r.hist)).attr('fill', css('--soft2') || css('--line')).attr('opacity', 0.7);
    svg.append('path').attr('d', d3.line().x(xi).y((h) => y(h.mv))(r.hist)).attr('stroke', css('--muted')).attr('stroke-dasharray', '3 2').attr('fill', 'none');
    r.hist.forEach((h) => svg.append('circle').attr('cx', xi(h)).attr('cy', y(h.v)).attr('r', 2.6).attr('fill', Math.abs(h.gap) > 0.2 ? css('--bad') : Math.abs(h.gap) > 0.1 ? css('--amber') : css('--ok')));
    return svg.node();
  }
  function cvoCheck(box, M, B) {
    box.replaceChildren(); const rows = cvoObsRows(M); if (!rows.length) { box.appendChild(el('p', 'sub', 'Not available yet.')); return; }
    const list = el('div', 'ck-list');
    rows.forEach((r) => {
      const lev = r.drift ? 'review drift' : r.level; const row = el('div', 'ck-row ' + lev);
      const nm = el('div', 'ck-n'); nm.append(el('b', null, r.label), el('span', 'ck-w', r.when));
      if (r.also) { const al = el('span', 'ck-w ck-also'); al.append(document.createTextNode('Also: '), link(r.also.text, r.also.url)); nm.appendChild(al); }
      const vals = el('div', 'ck-v'); vals.append(el('span', 'ck-m', `Model ${CVO_FMT[r.fmt](r.mv)}`), el('span', 'ck-o', 'Latest '), link(r.obsLabel || CVO_FMT[r.fmt](r.ov), r.url));
      if (r.hist) vals.appendChild(cvoSpark(r));
      const ag = Math.abs(r.gap); const st = el('div', 'ck-s');
      st.append(el('span', 'ck-gap', (r.gap > 0 ? '+' : r.gap < 0 ? '−' : '') + Math.round(ag * 100) + '%'), el('span', 'ck-lv', window.LBPCheck.statusText(r)));
      row.append(nm, vals, st); list.appendChild(row);
    });
    box.appendChild(list);
    box.appendChild(el('p', 'ck-foot', `Gap = model base against the latest figure. Within 10%: in line; 10–20%: watch; over 20%: review. A gap over 20% in ${window.LBPCheck.DRIFT_MONTHS} monthly readings in a row goes to the model owners. Monthly rows show each reading (dots) against the model (dashed) and its 20% band. Nothing here changes the model. Checked ${dayFmt(parse(D.cvoObs.asof))}.`));
    // what the latest figures would do, if the model owners adopt them (modelled)
    const LF = D.cvoObs.latestFigures; const pk = rows.find((x) => x.id === (LF && LF.battery2030From)), vol = rows.find((x) => x.id === (LF && LF.volumeFrom));
    if (pk && vol) {
      const R2 = window.LBPOutlook.run(M, 'Base', { battery2030: pk.ov }), sc = vol.ov / vol.mv, y30 = M.years.indexOf(2030), y41 = M.years.indexOf(2041);
      const lf = el('div', 'ck-lf'); lf.appendChild(el('b', null, 'If the model used the latest figures'));
      const g = el('div', 'ck-lf-g');
      [[2030, y30], [2041, y41]].forEach(([yr, k]) => { const c = el('div'); c.append(el('span', null, `Battery demand, ${yr}`), el('strong', null, `${gwhF(B.gwh[k])} → ${gwhF(R2.gwh[k] * sc)} GWh`)); g.appendChild(c); });
      lf.appendChild(g);
      lf.appendChild(el('p', null, `${LF.note} Battery price alone moves 2030 from ${gwhF(B.gwh[y30])} to ${gwhF(R2.gwh[y30])} GWh; the truck volume does most of the rest.`));
      const ev = rows.find((x) => x.id === 'evShare');
      if (ev && ev.gap < -0.2) lf.appendChild(el('p', null, `Not included: the electric-share gap above points the other way. Electric vehicles are ${pct0(ev.ov)} of new commercial vehicles against the model’s ${pct0(ev.mv)}, which suggests near-term demand is understated. Correcting it needs the model owners to recalibrate.`));
      box.appendChild(lf);
    }
  }
  // cost per km broken into its parts, for one year (follows the pointer on the chart above)
  function cvoParts(box, M, B, seg, Y0, yr) {
    if (!box) return; box.replaceChildren(); const I = M.inputs, k = M.years.indexOf(yr), ff = Math.pow(1 + I.inflation, Y0 - I.baseYear);
    const fuels = CVO_F.filter(([f]) => f === 'Diesel' || I.eligible[seg][f] === 1);
    const PARTS = [['vehicle', 'Truck (after subsidy, less resale)', '--slate'], ['battery', 'Battery replacement', '--plum'], ['energy', 'Fuel or electricity', '--amber'], ['running', 'Maintenance and insurance', '--teal']];
    const rows = fuels.map(([f]) => { const p = B.parts[seg][f][k]; return { f, v: { vehicle: (p.vehicle + p.subsidy) * ff, battery: p.battery * ff, energy: p.energy * ff, running: (p.maintenance + p.insurance) * ff }, sub: -p.subsidy * ff, tot: B.tco[seg][f][k] * ff }; });
    const mx = d3.max(rows, (r) => r.tot);
    box.appendChild(el('div', 'cp-h', `What makes up the cost per km, ${yr === Y0 ? 'today' : yr} (₹ at today’s prices)`));
    rows.forEach((r) => {
      const row = el('div', 'cp-row'); row.appendChild(el('span', 'cp-n', CVO_NAME[r.f]));
      const bar = el('div', 'cp-bar'); bar.style.width = `${(r.tot / mx) * 100}%`;
      PARTS.forEach(([key, lab, cv]) => { if (r.v[key] <= 0.005) return; const i = el('i'); i.style.flexGrow = r.v[key]; i.style.background = css(cv); i.title = `${lab}: ₹${r.v[key].toFixed(1)}`; bar.appendChild(i); });
      const wrap = el('div', 'cp-w'); wrap.appendChild(bar); row.appendChild(wrap);
      { const t = el('span', 'cp-t', `₹${r.tot.toFixed(1)}`); if (r.sub > 0.05) t.appendChild(el('small', 'cp-sub', ` (subsidy −₹${r.sub.toFixed(1)})`)); row.appendChild(t); }
      box.appendChild(row);
    });
    const key = el('div', 'ol-legend cp-key'); PARTS.forEach(([, lab, cv]) => { const s = el('span'); const i = el('i', 'lg-band2'); i.style.setProperty('--c', css(cv)); s.append(i, document.createTextNode(lab)); key.appendChild(s); }); box.appendChild(key);
    const d = I.veh[seg].Diesel, e = I.veh[seg].BEV, np = B.netPrice[seg];
    if (I.eligible[seg].BEV === 1) box.appendChild(el('p', 'cp-note', `Price after subsidy, ${yr === Y0 ? 'today' : yr}: battery electric ₹${(np.BEV[k] * ff).toFixed(0)} lakh, diesel ₹${(np.Diesel[k] * ff).toFixed(0)} lakh (${(np.BEV[k] / np.Diesel[k]).toFixed(1)}×). The model assumes ${d3.format(',')(d.H)} km a year over ${I.life[seg]} years, so cheaper energy outweighs the higher price; trucks that run less would pay off later. These are the workbook’s inputs.`));
  }
  // every scenario side by side, with its own inputs (slider changes are not applied here)
  function cvoScenRuns() {
    if (CVO.scenRuns) return CVO.scenRuns; const M = D.cvo, E = window.LBPOutlook;
    CVO.scenRuns = M.scenarioInfo.map((sc) => { const r = sc.id === 'Base' ? cvoRuns().base : E.run(M, sc.id); return { id: sc.id, name: sc.name, gwh: r.gwh, bev: r.natShare.BEV, dsl: r.natShare.Diesel }; });
    return CVO.scenRuns;
  }
  function cvoScens(box, M) {
    if (!box) return; box.replaceChildren(); const SR = cvoScenRuns(), i30 = M.years.indexOf(2030), i41 = M.years.indexOf(2041);
    const m30 = d3.max(SR, (r) => r.gwh[i30]), m41 = d3.max(SR, (r) => r.gwh[i41]);
    const head = el('div', 'sc-row sc-head'); head.append(el('span', null, 'Scenario'), el('span', null, '2030, GWh'), el('span', null, '2041, GWh')); box.appendChild(head);
    const order = [SR[0], ...SR.slice(1).sort((a, b) => b.gwh[i41] - a.gwh[i41])];
    order.forEach((r) => {
      const b = el('button', 'sc-row' + (r.id === CVO.scen ? ' sel' : '') + (r.id === 'Base' ? ' base' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(r.id === CVO.scen));
      b.title = `Use the ${r.name} scenario`;
      b.appendChild(el('span', 'sc-n', r.name));
      [[r.gwh[i30], m30, SR[0].gwh[i30]], [r.gwh[i41], m41, SR[0].gwh[i41]]].forEach(([v, mx, bv]) => {
        const c = el('span', 'sc-c'); const tr = el('span', 'sc-tr'); const bar = el('i', 'sc-bar'); bar.style.width = `${(v / mx) * 100}%`; tr.appendChild(bar);
        const mk = el('i', 'sc-base'); mk.style.left = `${(bv / mx) * 100}%`; tr.appendChild(mk);
        c.append(tr, el('b', null, gwhF(v))); b.appendChild(c);
      });
      b.addEventListener('click', () => { CVO.scen = r.id; $('#cvo-scen').value = r.id; cvoRepaint(); });
      box.appendChild(b);
    });
  }
  // the current view as a CSV file (built in the browser; nothing is stored)
  function cvoCsv() {
    const M = D.cvo, C = cvoCurrent(), B = C.R, Y0 = cvoY0(M), I = M.inputs, ff = Math.pow(1 + I.inflation, Y0 - I.baseYear);
    const q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const lines = [`# LeyBatt Pulse CV outlook, model ${M.meta.version}. Modelled numbers, not a forecast.`, `# Settings: ${C.custom ? cvoChanges() : 'base case'}`, `# Cost per km in rupees at ${Y0} prices. Scope: ${M.meta.scope}`, `# Link: ${shareUrl(cvoHash())}`,
      ['Year', 'Truck class', 'Fuel', 'Share of new sales', 'New sales (units)', 'Cost per km (Rs)', 'Battery demand (GWh)'].join(',')];
    M.years.forEach((y, k) => {
      if (y < Y0) return;
      ['LCV', 'MCV', 'HCV'].forEach((s) => CVO_F.forEach(([f]) => {
        if (!(f === 'Diesel' || I.eligible[s][f] === 1)) return;
        lines.push([y, CVO_SEGL[s], CVO_NAME[f], B.share[s][f][k].toFixed(5), Math.round(B.vol[s][f][k]), (B.tco[s][f][k] * ff).toFixed(2), f === 'BEV' ? B.gwhBySeg[s][k].toFixed(3) : ''].map(q).join(','));
      }));
      CVO_F.forEach(([f]) => lines.push([y, 'All trucks', CVO_NAME[f], B.natShare[f][k].toFixed(5), Math.round(['LCV', 'MCV', 'HCV'].reduce((a, s) => a + B.vol[s][f][k], 0)), '', f === 'BEV' ? B.gwh[k].toFixed(3) : ''].map(q).join(',')));
    });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' }));
    a.download = `leybatt-pulse-cv-outlook${C.custom ? '-custom' : ''}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    showToast('CSV downloaded');
  }
  // Today page: a small CV outlook card (loads the model only when the page is open)
  function renderOvCvo() {
    const box = $('#ov-cvo'); if (!box) return;
    ensureCvo(() => {
      if (!D.cvo) { box.closest('.panel').hidden = true; return; }
      const X = cvoRuns(), M = X.M, i30 = M.years.indexOf(2030), i41 = M.years.indexOf(2041), g = X.rng((r) => r.gwh);
      box.replaceChildren();
      const k = el('div', 'ovc');
      const a = el('div', 'ovc-k'); a.append(el('span', null, 'Battery demand from new trucks (model)'), el('b', null, `${gwhF(X.base.gwh[i30])} GWh`), el('small', null, `in 2030 · ${gwhF(X.base.gwh[i41])} GWh in 2041 (range ${gwhF(g.lo[i41])}–${gwhF(g.hi[i41])})`)); k.appendChild(a);
      const ev = cvoObsRows(M).find((x) => x.id === 'evShare');
      if (ev) { const b = el('div', 'ovc-k'); const sm = el('small'); sm.append(document.createTextNode(`model ${pct0(ev.mv)} · `), link(ev.when.replace(/^FADA retail, /, 'FADA, '), ev.url)); b.append(el('span', null, 'Electric share of new commercial vehicles, actual'), el('b', null, pct0(ev.ov)), sm); k.appendChild(b); }
      box.appendChild(k);
      const flags = cvoObsRows(M).filter((x) => x.level === 'review' || x.drift).length;
      if (flags) box.appendChild(el('p', 'sub ovc-flag', `${flags} of ${cvoObsRows(M).length} checks against the latest published figures are more than 20% off; see the CV outlook page.`));
    });
  }
  function cvoHow(M) {
    const st = $('#cvo-steps'); st.replaceChildren();
    [['calc', 'Cost per km', 'Price, fuel, maintenance and battery replacement over each truck’s life, for every fuel.'],
     ['rules', 'Cheaper than diesel?', 'From the year a fuel costs less per km, today’s barriers start to fade.'],
     ['truck', 'Sales and batteries', 'Sales shift to the cheaper fuels. Electric sales × pack size = battery demand.']].forEach(([ic, h, p], i) => {
      const li = el('li'); const o = el('span', 'cs-ic'); o.appendChild(svgIcon(ic, 22)); li.append(o); const tx = el('div'); tx.append(el('b', null, `${i + 1}. ${h}`), el('span', null, p)); li.appendChild(tx); st.appendChild(li);
    });
    const s = $('#cvo-src'); s.replaceChildren(); s.append(el('span', 'cvo-tag', 'Modelled, not a forecast'), document.createTextNode(' Built on '));
    [['VAHAN registrations', 'https://analytics.parivahan.gov.in/analytics/vahanpublicreport?lang=en'], ['ICRA', 'https://www.autocarpro.in/news/indian-cv-industry-to-reach-45-percent-alternative-fuel-share-by-fy2030-icra-133753'], ['BloombergNEF', 'https://about.bnef.com/insights/clean-transport/battery-pack-prices-rise-5-to-117-per-kilowatt-hour-as-storage-demand-and-policy-changes-push-up-costs-bloombergnef/'], ['PM E-DRIVE', 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2143995'], ['ICCT', 'https://theicct.org/wp-content/uploads/2025/12/ID-465-India-MHDV-market_working-paper_final.pdf'], ['truck price listings', 'https://www.trucksbuses.com/trucks/cargo-truck/tata-signa-4825-t']].forEach(([n, u], i, a) => { s.appendChild(link(n, u)); s.appendChild(document.createTextNode(i < a.length - 2 ? ', ' : i === a.length - 2 ? ' and ' : `. Model ${M.meta.version}.`)); });
  }
  function drawRiskMap(box, mats) {
    box.replaceChildren();
    const pts = mats.map((m) => ({ m, x: m[RISK.h].price.score, y: m[RISK.h].supply.score })).filter((p) => p.x != null && p.y != null);
    const miss = mats.filter((m) => m[RISK.h].price.score == null).map((m) => m.short);
    $('#risk-map-note').textContent = miss.length ? `Not on the map yet: ${miss.join(', ')} (no price history to score price risk; supply risk is in the table).` : '';
    const W = Math.max(300, box.clientWidth || 520), H = Math.min(400, Math.max(280, W * 0.72));
    const mg = { t: 14, r: 16, b: 40, l: 44 };
    const x = d3.scaleLinear().domain([0, 10]).range([mg.l, W - mg.r]), y = d3.scaleLinear().domain([0, 10]).range([H - mg.b, mg.t]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'group').attr('aria-label', 'Risk map: price risk across, supply risk up');
    // zones: tint by the higher of the two scores
    const zones = [[0, 4, '--ok'], [4, 6.5, '--warn'], [6.5, 10, '--bad']];
    [...zones].reverse().forEach(([, hi, c]) => {
      const r = () => svg.append('rect').attr('x', x(0)).attr('y', y(hi)).attr('width', x(hi) - x(0)).attr('height', y(0) - y(hi));
      r().attr('fill', css('--panel')); r().attr('fill', css(c)).attr('opacity', 0.08);
    });
    [4, 6.5].forEach((v) => {
      svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', y(0)).attr('y2', y(10)).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 4');
      svg.append('line').attr('x1', x(0)).attr('x2', x(10)).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 4');
    });
    svg.append('g').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).ticks(5).tickSize(0).tickPadding(8)).call(axisStyle);
    svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(8)).call(axisStyle);
    svg.append('text').attr('x', W - mg.r).attr('y', H - 6).attr('text-anchor', 'end').attr('fill', css('--muted')).attr('font-size', 12).text('Price risk →');
    svg.append('text').attr('transform', `translate(12,${mg.t}) rotate(-90)`).attr('text-anchor', 'end').attr('fill', css('--muted')).attr('font-size', 12).text('Supply risk →');
    svg.append('text').attr('x', x(10) - 6).attr('y', y(10) + 16).attr('text-anchor', 'end').attr('fill', css('--bad')).attr('font-size', 11.5).attr('font-weight', 700).text('High on both');
    // nudge labels that would overlap
    const placed = [];
    pts.sort((a, b) => b.y - a.y).forEach((p) => {
      let ly = y(p.y) + 4; const lx = x(p.x) + 11;
      placed.forEach((q) => { if (Math.abs(q.x - lx) < 90 && Math.abs(q.y - ly) < 14) ly = q.y + 14; });
      placed.push({ x: lx, y: ly }); p.ly = ly;
    });
    const lvlOf = (p) => (Math.max(p.x, p.y) >= 6.5 ? 'High' : Math.max(p.x, p.y) >= 4 ? 'Elevated' : 'Low');
    // a week ago: faint ring and trail; on first view each dot travels from there to today
    const cl = (v) => Math.max(0, Math.min(10, v));
    const move = !reduced() && !MOTION.risk.has(RISK.h); MOTION.risk.add(RISK.h);
    const trails = svg.append('g').attr('class', 'rtrails');
    let anyTrail = false;
    pts.forEach((p) => {
      const r = p.m[RISK.h]; p.x0 = cl(p.x - ((r.price && r.price.change) || 0)); p.y0 = cl(p.y - ((r.supply && r.supply.change) || 0));
      if (Math.abs(p.x0 - p.x) + Math.abs(p.y0 - p.y) < 0.1) return;
      anyTrail = true;
      trails.append('circle').attr('cx', x(p.x0)).attr('cy', y(p.y0)).attr('r', 4.5).attr('fill', 'none').attr('stroke', css('--muted')).attr('stroke-width', 1.2).attr('opacity', 0.55);
      const ln = trails.append('line').attr('x1', x(p.x0)).attr('y1', y(p.y0)).attr('x2', x(p.x0)).attr('y2', y(p.y0)).attr('stroke', css('--muted')).attr('stroke-width', 1.2).attr('stroke-dasharray', '2 3').attr('opacity', 0.7);
      if (move) ln.transition().duration(900).delay(250).ease(d3.easeCubicOut).attr('x2', x(p.x)).attr('y2', y(p.y)); else ln.attr('x2', x(p.x)).attr('y2', y(p.y));
    });
    $('#risk-map-note').textContent = ($('#risk-map-note').textContent ? $('#risk-map-note').textContent + ' ' : '') + (anyTrail ? 'Faint rings show where each item stood a week ago.' : '');
    const g = svg.append('g');
    pts.forEach((p, i) => {
      const sel = p.m.id === RISK.sel;
      const a = g.append('g').attr('class', 'rpt').attr('tabindex', 0).attr('role', 'button').attr('aria-label', `${p.m.name}: price risk ${p.x}, supply risk ${p.y}`).style('cursor', 'pointer');
      const dot = a.append('circle').attr('cx', x(move ? p.x0 : p.x)).attr('cy', y(move ? p.y0 : p.y)).attr('r', sel ? 9 : 7).attr('fill', lvlColor(lvlOf(p))).attr('stroke', sel ? css('--fg') : css('--panel')).attr('stroke-width', sel ? 2.5 : 2);
      if (move) dot.transition().duration(900).delay(250 + i * 40).ease(d3.easeCubicOut).attr('cx', x(p.x)).attr('cy', y(p.y));
      const lab = a.append('text').attr('x', x(p.x) > W - 110 ? x(p.x) - 11 : x(p.x) + 11).attr('text-anchor', x(p.x) > W - 110 ? 'end' : 'start').attr('y', p.ly).attr('font-size', 12.5).attr('font-weight', sel ? 700 : 600).attr('fill', css('--fg')).text(p.m.short);
      if (move) lab.attr('opacity', 0).transition().duration(400).delay(1000 + i * 40).attr('opacity', 1);
      const pick = () => { RISK.sel = p.m.id; renderRisk(); };
      a.on('click', pick).on('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } })
        .on('pointermove', (ev) => showTip(ev, (t) => { t.appendChild(el('div', 'h', p.m.name)); tipRow(t, null, 'Price risk', `${scoreTxt(p.x)} ${p.m[RISK.h].price.level}`); tipRow(t, null, 'Supply risk', `${scoreTxt(p.y)} ${p.m[RISK.h].supply.level}`); }))
        .on('pointerleave', onLeave(hideTip));
    });
  }
  function whyMoved(ax, name) { // what changed since a week ago, and which drivers moved the score
    const box = el('div', 'rwhy-box');
    const ch = ax.change; if (ch == null || ax.score == null) return box;
    const fmtD = (iso) => d3.utcFormat('%-d %b')(parse(iso));
    const since = ax.prev_date ? fmtD(ax.prev_date) : 'a week ago';
    const prev = Math.round((ax.score - ch) * 10) / 10;
    const dir = ch <= -0.05 ? 'down' : ch >= 0.05 ? 'up' : 'flat';
    const head = el('div', 'rwhy-head ' + dir);
    head.append(el('b', null, dir === 'flat' ? `${name}: no change since ${since}` : `${name} ${dir === 'down' ? 'eased' : 'rose'} ${Math.abs(ch).toFixed(1)} since ${since}`));
    if (dir !== 'flat') head.appendChild(el('span', 'rwhy-from', ` (${scoreTxt(prev)} → ${scoreTxt(ax.score)})`));
    box.appendChild(head);
    // share the shown change out among the drivers in steps of 0.1, so the reasons add up to it
    const ds = (ax.drivers || []).filter((d) => d.moved != null && Math.abs(d.moved) >= 0.005);
    const N = Math.round(ch * 10), tot = ds.reduce((a, d) => a + d.moved, 0);
    let units;
    if (N !== 0 && tot !== 0 && Math.sign(tot) === Math.sign(N)) {
      const q = ds.map((d) => (d.moved * N) / tot); units = q.map((x) => Math.round(x));
      let diff = N - units.reduce((a, b) => a + b, 0);
      while (diff !== 0) { const sg = Math.sign(diff); let bi = 0, bv = -Infinity; q.forEach((x, k) => { const v = (x - units[k]) * sg; if (v > bv) { bv = v; bi = k; } }); units[bi] += sg; diff -= sg; }
    } else units = ds.map((d) => Math.round(d.moved * 10));
    const rows = ds.map((d, k) => ({ d, u: units[k] })).filter((r) => r.u !== 0).sort((a, b) => Math.abs(b.u) - Math.abs(a.u));
    if (!rows.length) {
      box.appendChild(el('p', 'rwhy-none', dir === 'flat' ? 'None of the drivers below moved enough to matter.' : 'Small moves across several drivers, each under 0.1; the scores are rounded to one decimal.'));
      return box;
    }
    const short = (t) => String(t || '').replace(/\s*\(([^()]|\([^()]*\))*\)\s*$/, (m) => (m.length > 28 ? '' : m)).replace(/\b1 recent stories/, '1 recent story').replace(/\b1 dated change\(s\)/, '1 dated change').replace(/change\(s\)/, 'changes').replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
    const itemLine = (lab, it, extra) => { const w = el('div', 'rwhy-det'); w.appendChild(el('span', 'rwhy-k', lab + ' ')); w.appendChild(it.url ? link(it.text, it.url) : document.createTextNode(it.text)); w.appendChild(document.createTextNode(` · ${fmtD(it.date)}${extra || ''}`)); return w; };
    const line = ({ d, u }) => {
      const li = el('li');
      const eff = el('span', 'rwhy-eff ' + (u < 0 ? 'down' : 'up'), `${u < 0 ? '−' : '+'}${(Math.abs(u) / 10).toFixed(1)}`);
      eff.title = `Points this driver took off or added to the score (exact: ${d.moved > 0 ? '+' : ''}${d.moved.toFixed(2)}; shared out in steps of 0.1 so the reasons add up to the change shown)`;
      li.append(eff, el('b', null, d.label), document.createTextNode(` ${scoreTxt(d.prev)} → ${scoreTxt(d.score)}`));
      const isNews = /news/.test(d.key), isDates = /dates/.test(d.key);
      (d.new_items || []).forEach((it) => li.appendChild(itemLine(isNews ? 'New story:' : 'New date:', it, isNews ? (it.s < 0 ? ' (eases it)' : it.s > 0 ? ' (adds to it)' : '') : '')));
      (d.gone_items || []).forEach((it) => li.appendChild(itemLine(isNews ? 'No longer counted (older than the window):' : 'Passed:', it)));
      if (!(d.new_items || []).length && !(d.gone_items || []).length) {
        if (isDates && (d.items || []).length) d.items.slice(0, 2).forEach((it) => li.appendChild(itemLine('Closer now:', it, ` (${Math.max(0, Math.round((+parse(it.date) - Date.now()) / 864e5))} days away)`)));
        else if (d.key === 'rupee' && /₹([\d.,]+)/.test(d.detail || '') && /₹([\d.,]+)/.test(d.prev_detail || '')) {
          const r = (t) => (t.match(/₹([\d.,]+)/) || [])[1]; const m = (d.detail.match(/rupee (stronger|weaker) by [\d.]+% in a month/) || [])[0];
          li.appendChild(el('div', 'rwhy-det', `Was ₹${r(d.prev_detail)} per US$; now ₹${r(d.detail)}${m ? ` (${m})` : ''}`));
        } else if (d.detail) li.appendChild(el('div', 'rwhy-det', d.prev_detail && short(d.prev_detail) !== short(d.detail) ? `Was ${short(d.prev_detail)}; now ${short(d.detail)}` : short(d.detail)));
      }
      return li;
    };
    const main = dir === 'flat' ? rows : rows.filter((r) => Math.sign(r.u) === Math.sign(N));
    const against = dir === 'flat' ? [] : rows.filter((r) => Math.sign(r.u) !== Math.sign(N));
    if (main.length) { box.appendChild(el('p', 'rwhy-lab', dir === 'flat' ? 'Moves that cancelled out:' : 'Because of:')); const ul = el('ul', 'rwhy-list'); main.slice(0, 3).forEach((r) => ul.appendChild(line(r))); box.appendChild(ul); }
    if (against.length) { box.appendChild(el('p', 'rwhy-lab', 'Partly offset by:')); const ul = el('ul', 'rwhy-list'); against.slice(0, 2).forEach((r) => ul.appendChild(line(r))); box.appendChild(ul); }
    return box;
  }
  function driverList(all, prevDate) {
    const wrap = el('div');
    const ul = el('ul', 'drivers'); wrap.appendChild(ul);
    const drivers = all.filter((d) => d.score != null && d.weight);
    const off = all.filter((d) => !(d.score != null && d.weight));
    if (off.length) wrap.appendChild(el('p', 'doff', 'Not used here: ' + off.map((d) => `${d.label.toLowerCase()} (${(d.detail || '').replace(/\.$/, '').toLowerCase()})`).join('; ') + '.'));
    drivers.forEach((d) => {
      const li = el('li', d.score == null || !d.weight ? 'off' : null);
      const top = el('div', 'dtop');
      const dl = el('span', 'dl', d.label);
      if (d.assumed) { const t = el('span', 'atag', 'Assumption'); t.title = 'Not measured directly; see the assumptions for this material'; dl.appendChild(t); }
      top.append(dl, el('span', 'dw', d.score == null || !d.weight ? 'not used' : `${d.weight}% of score`));
      const bar = el('div', 'dbar'); const fill = el('i'); fill.style.width = `${(d.score || 0) * 10}%`;
      fill.style.background = lvlColor(d.score == null ? null : d.score >= 6.5 ? 'High' : d.score >= 4 ? 'Elevated' : 'Low');
      bar.appendChild(fill);
      const val = el('b', 'dv', scoreTxt(d.score));
      const row = el('div', 'drow'); row.append(bar, val);
      if (d.prev != null && d.score != null && Math.abs(d.score - d.prev) >= 0.1) {
        const up = d.score > d.prev; const c = el('span', 'dchg ' + (up ? 'up' : 'down'), `${up ? '\u25b2' : '\u25bc'} ${Math.abs(d.score - d.prev).toFixed(1)}`);
        c.title = `Was ${scoreTxt(d.prev)} on ${prevDate ? d3.utcFormat('%-d %b')(parse(prevDate)) : 'a week ago'}`; row.appendChild(c);
      }
      const det = el('div', 'dd'); det.appendChild(document.createTextNode(d.detail || ''));
      if (d.url) { det.appendChild(document.createTextNode(' · ')); det.appendChild(link('source', d.url)); }
      li.append(top, row, det);
      if (d.items && d.items.length) {
        const il = el('ul', 'ditems');
        d.items.slice(0, 6).forEach((it) => {
          const x = el('li'); x.appendChild(el('span', 'ds ' + (it.s > 0 ? 'up' : 'down'), it.s > 0 ? `+${it.s}` : String(it.s)));
          x.appendChild(el('span', 'dday', d3.utcFormat('%-d %b')(parse(it.date))));
          x.appendChild(it.url ? link(it.text, it.url) : el('span', null, it.text));
          il.appendChild(x);
        });
        li.appendChild(il);
      }
      ul.appendChild(li);
    });
    return wrap;
  }
  function riskYears(m) { // the base-case range for each of the next three years, from the outlook model
    const w = el('div', 'rd-years'); const X = D.scen; const om = OL_MATS.find((o) => o.id === m.id);
    const res = X && X.results && X.results.base ? X.results.base[m.id] : null;
    const hd = el('div', 'rdy-head'); hd.appendChild(el('h3', null, 'Next 3 years, base case'));
    if (!res || !om || !res.years) { const go = el('button', 'rdy-open', 'See the materials that are modelled \u2193'); go.type = 'button'; go.addEventListener('click', () => jumpOutlook()); hd.appendChild(go); w.append(hd, el('p', 'sub', 'This material is not in the three-year price model yet.')); return w; }
    const go3 = el('button', 'rdy-open', 'Full 3-year view \u2193'); go3.type = 'button'; go3.addEventListener('click', () => jumpOutlook(m.id)); hd.appendChild(go3);
    w.appendChild(hd);
    const row = el('div', 'rdy-row');
    Object.entries(res.years).sort((a, b) => a[0].localeCompare(b[0])).forEach(([yr, v]) => {
      const c = el('div', 'rdy-card');
      c.append(el('span', 'rdy-yr', v.months < 12 ? `${yr} (${v.months} months)` : yr), el('b', null, om.fmt(v.p50) + om.unit), el('span', 'rdy-band', `Likely range ${om.fmt(v.p10)}\u2013${om.fmt(v.p90)}`));
      row.appendChild(c);
    });
    if (res.m36 && res.m36.up25 != null) { const pc = Math.round(res.m36.up25 * 100); const c = el('div', 'rdy-card rdy-chance'); c.append(el('span', 'rdy-yr', 'In 3 years'), el('span', 'pchance ' + (pc >= 45 ? 'hi' : pc >= 25 ? 'mid' : 'lo'), pc + '%'), el('span', 'rdy-band', 'chance of being 25% or more above today')); row.appendChild(c); }
    w.appendChild(row);
    const n = el('p', 'rdy-note', `Average price over each year: the middle of ${d3.format(',')(X.sims)} simulated paths, and the range that holds 8 in 10 of them. Today: ${om.fmt(X.now[m.id])}${om.unit}.`); w.appendChild(n);
    return w;
  }
  function renderRiskDetail(box, m, R) {
    box.replaceChildren(); if (!m) return;
    const r = m[RISK.h];
    const head = el('div', 'rd-head');
    const t = el('div'); t.append(el('div', 'rd-group', m.group), el('h2', 'rd-name', m.name));
    if (m.now) {
      const p = el('div', 'rd-now');
      const unit = m.unit || '';
      p.append(el('b', null, (m.now.value >= 100 ? fmtUsd0(m.now.value) : fmtUsd1(m.now.value)) + unit), document.createTextNode(` · ${d3.utcFormat('%-d %b %Y')(parse(m.now.date))} · `));
      p.appendChild(m.now.url ? link(m.now.source, m.now.url) : document.createTextNode(m.now.source));
      t.appendChild(p);
    }
    const sc = el('div', 'rd-scores');
    [['Price risk', r.price], ['Supply risk', r.supply]].forEach(([lab, ax]) => { const b = el('div', 'rd-score'); b.append(el('span', null, lab), riskChip(ax), riskDelta(ax)); sc.appendChild(b); });
    head.append(t, sc); box.appendChild(head);
    box.appendChild(riskYears(m));

    const cols = el('div', 'rd-cols');
    const pc = el('div', 'rd-col'); pc.append(el('h3', null, 'What drives the price score'), r.price.score == null ? el('p', 'sub', 'Not scored: there is no price history for this material yet. It builds up each day from the prices on this site.') : el('div'));
    if (r.price.score != null) { pc.lastChild.replaceWith(whyMoved(r.price, 'Price risk')); pc.appendChild(driverList(r.price.drivers, r.price.prev_date)); }
    const scol = el('div', 'rd-col'); scol.append(el('h3', null, 'What drives the supply score'), whyMoved(r.supply, 'Supply risk'), driverList(r.supply.drivers, r.supply.prev_date));
    cols.append(pc, scol); box.appendChild(cols);

    if (m.assumptions && m.assumptions.length) {
      const ab = el('div', 'rd-assume'); ab.appendChild(el('h3', null, 'Data and assumptions for this material'));
      const ul = el('ul'); m.assumptions.forEach((x) => ul.appendChild(el('li', null, x))); ab.appendChild(ul); box.appendChild(ab);
    }
    // trend of the 3-month scores
    const tr = (m.trend || []).filter((x) => x[1] != null || x[2] != null);
    if (tr.length >= 2) {
      const tw = el('div', 'rd-trend'); tw.appendChild(el('h3', null, 'Score history (next-3-months view)'));
      const c = el('div', 'chart'); tw.appendChild(c); box.appendChild(tw);
      const W = Math.max(300, c.clientWidth || box.clientWidth - 40 || 600), H = 170, mg = { t: 10, r: 14, b: 24, l: 30 };
      const xs = d3.scaleUtc().domain(d3.extent(tr, (x) => parse(x[0]))).range([mg.l, W - mg.r]), ys = d3.scaleLinear().domain([0, 10]).range([H - mg.b, mg.t]);
      const svg = d3.select(c).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%');
      [4, 6.5].forEach((v) => svg.append('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', ys(v)).attr('y2', ys(v)).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 4'));
      svg.append('g').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(xs).ticks(Math.max(2, Math.min(tr.length, Math.floor(W / 85)))).tickFormat(d3.utcFormat('%-d %b')).tickSize(0).tickPadding(6)).call(axisStyle);
      svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(ys).tickValues([0, 4, 6.5, 10]).tickFormat(d3.format('~g')).tickSize(0).tickPadding(6)).call(axisStyle);
      [[1, '--accent', 'Price'], [2, '--plum', 'Supply']].forEach(([i, col, name]) => {
        const pts = tr.filter((x) => x[i] != null);
        if (pts.length < 2) return;
        svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css(col)).attr('stroke-width', 2.2).attr('d', d3.line().x((x) => xs(parse(x[0]))).y((x) => ys(x[i])));
        const lp = pts[pts.length - 1];
        svg.append('circle').attr('cx', xs(parse(lp[0]))).attr('cy', ys(lp[i])).attr('r', 3.5).attr('fill', css(col));
      });
      // crosshair: the reading on any day
      const td = tr.map((x) => ({ d: parse(x[0]), p: x[1], s: x[2] })).sort((a, b) => a.d - b.d);
      const lv = (v) => (v >= 6.5 ? 'High' : v >= 4 ? 'Elevated' : 'Low');
      const rule = svg.append('line').attr('y1', mg.t).attr('y2', H - mg.b).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3').attr('opacity', 0);
      const hl = svg.append('g'); const bis = d3.bisector((q) => q.d).center;
      svg.append('rect').attr('class', 'hit').attr('x', mg.l).attr('y', 0).attr('width', Math.max(0, W - mg.l - mg.r)).attr('height', H - mg.b).attr('fill', 'transparent')
        .on('pointermove pointerdown', (ev) => {
          const [mx] = d3.pointer(ev); const q = td[bis(td, xs.invert(mx))]; if (!q) return;
          rule.attr('x1', xs(q.d)).attr('x2', xs(q.d)).attr('opacity', 1);
          const on = [[q.p, '--accent'], [q.s, '--plum']].filter((a) => a[0] != null);
          hl.selectAll('circle').data(on).join('circle').attr('cx', xs(q.d)).attr('cy', (a) => ys(a[0])).attr('r', 5).attr('fill', (a) => css(a[1])).attr('stroke', css('--panel')).attr('stroke-width', 2);
          showTip(ev, (t) => {
            t.appendChild(el('div', 'k', dayFmt(q.d)));
            if (q.p != null) tipRow(t, css('--accent'), 'Price risk', `${scoreTxt(q.p)} ${lv(q.p)}`);
            if (q.s != null) tipRow(t, css('--plum'), 'Supply risk', `${scoreTxt(q.s)} ${lv(q.s)}`);
          });
        })
        .on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hl.selectAll('circle').remove(); hideTip(); }));
      const lg = el('div', 'rd-tlegend'); [['--accent', 'Price risk'], ['--plum', 'Supply risk']].forEach(([cc, n]) => { const s = el('span'); const i = el('i'); i.style.background = css(cc); s.append(i, document.createTextNode(n)); lg.appendChild(s); });
      lg.appendChild(el('span', 'note', 'Scores before 27 Oct 2026 are rebuilt from the prices known at the time.'));
      tw.appendChild(lg);
    }
    // action
    const act = el('div', 'rd-action'); act.appendChild(el('h3', null, 'Typical responses at this level'));
    const ag = el('div', 'rd-acts');
    [['Price', r.price], ['Supply', r.supply]].forEach(([lab, ax]) => {
      if (!ax || !ax.level) return;
      const card = el('div', 'ract lv-' + ax.level.toLowerCase()); card.appendChild(el('div', 'ract-h', `${lab} risk: ${ax.level}`));
      const ul = el('ul'); ((R.playbook[lab.toLowerCase()] || {})[ax.level] || []).forEach((x) => ul.appendChild(el('li', null, x))); card.appendChild(ul); ag.appendChild(card);
    });
    act.append(ag, el('p', 'sub', 'General buying practice, not a recommendation. Check the drivers above and the latest news before acting.'));
    box.appendChild(act);
  }
  function renderRiskIndia(box, I) {
    box.replaceChildren();
    const fx = I.fx;
    const card = (title, cls) => { const c = el('div', 'icard ' + (cls || '')); c.appendChild(el('h3', null, title)); box.appendChild(c); return c; };
    if (fx) {
      const c = card('Rupee against the US dollar', 'ifx');
      const big = el('div', 'ifx-now'); big.append(el('b', null, `₹${fx.usd_inr.toFixed(2)}`), el('span', null, ` per US$ · ${d3.utcFormat('%-d %b %Y')(parse(fx.date))}`)); c.appendChild(big);
      const ch = el('div', 'ifx-ch');
      [['1 month', fx.m1], ['3 months', fx.m3], ['1 year', fx.y1]].forEach(([lab, v]) => {
        if (v == null) return;
        const s = el('span', v > 0.0005 ? 'up' : v < -0.0005 ? 'down' : null); s.append(el('em', null, lab), document.createTextNode(` ${v > 0 ? 'rupee weaker' : 'rupee stronger'} ${Math.abs(v * 100).toFixed(1)}%`)); ch.appendChild(s);
      });
      c.appendChild(ch);
      const pts = (fx.series || []).map(([dd, v]) => ({ d: parse(dd), v }));
      if (pts.length > 5) {
        const holder = el('div', 'chart'); c.appendChild(holder);
        const W = 380, H = 130, mg = { t: 8, r: 8, b: 20, l: 34 };
        const xs = d3.scaleUtc().domain(d3.extent(pts, (p) => p.d)).range([mg.l, W - mg.r]);
        const ys = d3.scaleLinear().domain(d3.extent(pts, (p) => p.v)).nice().range([H - mg.b, mg.t]);
        const svg = d3.select(holder).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%');
        svg.append('g').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(xs).ticks(timeTicks(xs, 90).t).tickFormat(timeTicks(xs, 90).f).tickSize(0).tickPadding(6)).call(axisStyle);
        svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(ys).ticks(3).tickSize(0).tickPadding(6)).call(axisStyle);
        svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css('--orange')).attr('stroke-width', 2).attr('d', d3.line().x((p) => xs(p.d)).y((p) => ys(p.v)));
        const rule = svg.append('line').attr('y1', mg.t).attr('y2', H - mg.b).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3').attr('opacity', 0);
        const dot = svg.append('circle').attr('r', 4.5).attr('fill', css('--orange')).attr('stroke', css('--panel')).attr('stroke-width', 2).attr('opacity', 0);
        const bis = d3.bisector((p) => p.d).center;
        svg.append('rect').attr('class', 'hit').attr('x', mg.l).attr('y', 0).attr('width', Math.max(0, W - mg.l - mg.r)).attr('height', H - mg.b).attr('fill', 'transparent')
          .on('pointermove pointerdown', (ev) => {
            const [mx] = d3.pointer(ev); const q = pts[bis(pts, xs.invert(mx))]; if (!q) return;
            rule.attr('x1', xs(q.d)).attr('x2', xs(q.d)).attr('opacity', 1); dot.attr('cx', xs(q.d)).attr('cy', ys(q.v)).attr('opacity', 1);
            showTip(ev, (t) => { t.appendChild(el('div', 'k', dayFmt(q.d))); tipRow(t, css('--orange'), 'Rupees per US$', fmtInr2(q.v)); tipNote(t, 'Source: ' + fx.source); });
          })
          .on('pointerleave', onLeave(() => { rule.attr('opacity', 0); dot.attr('opacity', 0); hideTip(); }));
      }
      const n = el('p', 'sub'); n.append(document.createTextNode('A weaker rupee raises the rupee cost of every imported material; it is one driver in each price score. Source: '), link(fx.source, fx.url)); c.appendChild(n);
    }
    const list = (title, items, cls) => {
      if (!items || !items.length) return;
      const c = card(title, cls); const ul = el('ul', 'ilist');
      items.forEach((it) => { const li = el('li'); li.appendChild(document.createTextNode(it.text + ' ')); const s = el('span', 'isrc'); s.appendChild(link(it.source, it.url)); li.appendChild(s); ul.appendChild(li); });
      c.appendChild(ul);
    };
    list('Import duties', I.duties);
    list('Cell making in India', I.capacity);
  }
  function renderRiskMethod(box, R) {
    if (box.childElementCount) return;
    const p = (html) => { const e = el('p'); e.innerHTML = html; return e; };
    box.append(
      p('<b>What the scores mean.</b> Each tracked material gets two scores from 0 to 10, seen from a buyer\'s side. <b>Price risk</b> is the risk that prices rise or swing hard. <b>Supply risk</b> is the risk of not getting material on time or on normal terms. 0–3.9 is Low, 4–6.4 Elevated, 6.5–10 High.'),
      p('<b>How they are built.</b> Each score is a weighted average of a few driver scores, and every driver is shown with its weight and the evidence behind it. Drivers with no data are left out and the weights shared among the rest; drivers that rest on an assumption are tagged so.'),
    );
    const tbl = el('table', 'rtable mtable');
    const rows = [
      ['Recent price trend', 'Price', 'Change over 1 and 3 months: −20% scores 0, flat 5, +20% 10'],
      ['How much the price swings', 'Price', 'Yearly volatility over the last 6 months: 5% scores 0, 60% or more 10'],
      ['What forecasters expect', 'Price', 'Average of tracked bank and broker forecasts vs today: −30% scores 0, +30% 10 (lithium only for now)'],
      ['Room above the cost to make', 'Price', 'Cell price vs the site\'s cost model: margin of 30% or more scores 0, no margin 10 (cells only)'],
      ['Lithium price risk passed through', 'Price', 'The lithium price score, for materials whose cost depends on lithium (cathode, cells)'],
      ['Price news / known cost changes ahead', 'Price', 'Stories and dated changes tagged with their likely effect (−3 to +3). News fades with a 3-week half-life; dated changes count more as they get closer'],
      ['Dependence on one country', 'Supply', 'China\'s share of world supply from the IEA (aluminium: IAI) divided by 10, less 3 where India has large production of its own'],
      ['Supply news', 'Supply', 'Disruptions and new capacity tagged −3 to +3, fading with a 1-month half-life; with no news the driver sits at 2'],
      ['Rule changes and deadlines ahead', 'Supply', 'Export controls, bans and other dated changes within the horizon, counting more as they get closer'],
    ];
    const th = el('thead'); const hr = el('tr'); ['Driver', 'Score', 'How it is measured'].forEach((x) => hr.appendChild(el('th', null, x))); th.appendChild(hr); tbl.appendChild(th);
    const tb = el('tbody'); rows.forEach((r) => { const tr = el('tr'); r.forEach((c) => tr.appendChild(el('td', null, c))); tb.appendChild(tr); }); tbl.appendChild(tb);
    const wrap = el('div', 'table-wrap'); wrap.appendChild(tbl); box.appendChild(wrap);
    const wt = (h) => Object.entries(R.weights[h]).map(([ax, w]) => `${ax === 'price' ? 'Price' : 'Supply'}: ` + Object.entries(w).filter(([, v]) => v > 0).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(', ')).join('. ');
    box.append(p(`<b>Weights.</b> Next 3 months — ${wt('h3')}. Next 12 months — ${wt('h12')}. The 12-month view leans more on forecasts, the cost floor, dated changes and structural dependence, and less on the latest moves.`));
    const bt = (R.backtest || []);
    if (bt.length) {
      box.append(p('<b>Back-test.</b> Only the price trend and price swings can be rebuilt for past dates (news tags, forecasts and the cost model were not kept back then), so the test uses those two drivers. Every two weeks a score was worked out from the prices known on that day; the table compares what happened over the next 3 months after the highest third of scores and after the lowest third. Windows overlap, so the real number of independent cases is smaller than shown.'));
      const t = el('table', 'rtable mtable bt');
      const hr = el('tr'); ['Material and period', 'Scores', 'Rose >5%', 'Fell >5%', 'Moved >10% either way', 'Average change'].forEach((x) => hr.appendChild(el('th', null, x)));
      const th = el('thead'); th.appendChild(hr); t.appendChild(th);
      const tb = el('tbody');
      bt.forEach((b) => {
        [['Highest third', b.high, `≥ ${b.cut_high}`], ['Lowest third', b.low, `≤ ${b.cut_low}`]].forEach(([lab, st, cut], i) => {
          const tr = el('tr', i ? 'bt-lo' : 'bt-hi');
          if (!i) { const td = el('td', 'btname'); td.rowSpan = 2; td.append(el('b', null, b.name), el('span', null, `${b.from.slice(0, 7)} to ${b.to.slice(0, 7)} · ${b.samples} dates`)); tr.appendChild(td); }
          tr.append(el('td', null, `${lab} (${cut})`), el('td', null, `${st.rise5}%`), el('td', null, `${st.fall5}%`), el('td', null, `${st.big10}%`), el('td', null, `${st.avg > 0 ? '+' : ''}${st.avg}%`));
          tb.appendChild(tr);
        });
      });
      t.appendChild(tb); const w = el('div', 'table-wrap'); w.appendChild(t); box.appendChild(w);
      const verdict = bt.map((b) => {
        const lift = b.high.rise5 - b.low.rise5, swing = b.high.big10 - b.low.big10;
        return `<b>${b.name}:</b> ` + (lift >= 10 ? `after high scores, rises of more than 5% were ${b.high.rise5}% likely against ${b.low.rise5}% after low scores, so the score has worked as an early warning.` : swing >= 10 ? `high scores were followed by bigger moves, but not more often by rises; treat the score as a warning of swings.` : `high scores have not been followed by more rises (${b.high.rise5}% vs ${b.low.rise5}%) and prices more often fell (${b.high.fall5}% vs ${b.low.fall5}%), so read its price score as a sign of possible swings, not of rising prices.`);
      });
      box.append(p(verdict.join(' ')));
    } else {
      box.append(p('<b>Back-test.</b> Not enough price history yet.'));
    }
    box.append(p('<b>Data sources.</b> Lithium: Guangzhou Futures Exchange lithium carbonate main contract, daily close since July 2023 (via Sina Finance), in US$ at each day\'s ECB rate. Copper and aluminium: LME cash settlement, daily since 2018 (via Westmetall). Exchange rates: ECB euro reference rates. Storage cells: InfoLink weekly. EV cells: TrendForce. Cathode, separator, electrolyte, graphite: SMM and TrendForce as listed on the Raw materials page. China\'s shares: IEA Global Critical Minerals Outlook 2025 and the International Aluminium Institute. All refreshed automatically each morning.'));
    box.append(p('<b>Limits.</b> Built only from public prices and news, not from deals reported by buyers and sellers, so it complements rather than replaces paid services such as CRU, Fastmarkets or Benchmark. News tags are a judgement made when each story is added. Use the drivers and links to check before acting.'));
  }

  // ---------- landed cost in India ----------
  const LAND = { ready: false };
  function landInit() {
    if (LAND.ready) return; const L = D.landed || {}; const fx = ((D.risk || {}).india || {}).fx || {};
    Object.assign(LAND, { ready: true, freightC: L.freight_usd_kwh ? L.freight_usd_kwh.cells : 1, freightB: L.freight_usd_kwh ? L.freight_usd_kwh.bess : 1,
      ins: L.insurance_pct_of_fob ?? 1.125, bcdC: (L.bcd_pct || {}).cells ?? 10, bcdE: (L.bcd_pct || {}).evcells ?? 5, bcdB: (L.bcd_pct || {}).bess ?? 10, sws: L.sws_pct_of_bcd ?? 10, igst: L.igst_pct ?? 18,
      fx: fx.usd_inr ? +fx.usd_inr.toFixed(2) : 95, fxDate: fx.date, fxM3: fx.m3, rebate: L.export_rebate_pct ?? 6, after: false });
  }
  function landItems() {
    const w = weekly(); const last = w[w.length - 1] || {};
    const ev = [...((D.evcells || {}).series || [])].sort((a, b) => d3.ascending(a.date, b.date)).pop() || {};
    return [
      { id: 'cell314', name: '314 Ah storage cell', usd: +last.cell314, date: last.date, src: 'InfoLink', url: last.url, cls: 'C' },
      { id: 'evcell', name: 'EV cell (230 / 324 Ah)', usd: +ev.usd_kwh, date: ev.date, src: ev.source, url: ev.url, cls: 'E' },
      { id: 'dc2h', name: '2-hour DC block', usd: +last.dc_2h, date: last.date, src: 'InfoLink', url: last.url, cls: 'B' },
      { id: 'ac4h', name: '4-hour AC system', usd: +last.ac_4h, date: last.date, src: 'InfoLink', url: last.url, cls: 'B' },
    ].filter((r) => r.usd > 0);
  }
  function landCalc(usd, cls, after, fx) {
    const fob = usd * (after ? 1 + LAND.rebate / 100 : 1);
    const freight = cls === 'C' ? LAND.freightC : LAND.freightB, ins = fob * LAND.ins / 100;
    const av = fob + freight + ins, bcd = av * (cls === 'E' ? LAND.bcdE : cls === 'C' ? LAND.bcdC : LAND.bcdB) / 100, sws = bcd * LAND.sws / 100;
    const landed = av + bcd + sws, igst = landed * LAND.igst / 100;
    return { fob, freight, ins, av, bcd, sws, duty: bcd + sws, landed, igst, inr: landed * (fx || LAND.fx) };
  }
  const inr = (v) => '₹' + d3.format(',.0f')(v);
  function renderLandedOverview(box) {
    if (!box) return;
    try {
      landInit(); box.replaceChildren();
      const t = el('table', 'rtable landed-mini');
      const hr = el('tr'); ['', 'China price', 'Landed', 'Per kWh in ₹', 'From 1 Jan*'].forEach((x) => hr.appendChild(el('th', null, x)));
      const th = el('thead'); th.appendChild(hr); t.appendChild(th); const tb = el('tbody');
      landItems().forEach((it) => {
        const a = landCalc(it.usd, it.cls, false), b = landCalc(it.usd, it.cls, true);
        const tr = el('tr'); const n = el('td'); n.appendChild(el('b', null, it.name)); if (it.flag) n.appendChild(el('span', 'lflag', ' †'));
        tr.append(n, el('td', 'num', fmtUsd1(it.usd)), el('td', 'num', fmtUsd1(a.landed)), el('td', 'num strong', inr(a.inr)), el('td', 'num up', inr(b.inr)));
        tb.appendChild(tr);
      });
      t.appendChild(tb); const wrap = el('div', 'table-wrap'); wrap.appendChild(t); box.appendChild(wrap);
      box.appendChild(el('p', 'sub', `US$/kWh excluding VAT and IGST (reclaimable). US$1 = ₹${LAND.fx.toFixed(2)} (ECB${LAND.fxDate ? ', ' + d3.utcFormat('%-d %b')(parse(LAND.fxDate)) : ''}). Freight about $${LAND.freightC}/kWh, duty ${LAND.bcdE}% on cells for EV packs, ${LAND.bcdC}% on storage cells and ${LAND.bcdB}% on storage systems, plus surcharge. *If China's 6% export rebate end is passed on in full.`));
    } catch (e) { console.error(e); fail(box); }
  }
  function renderLanded() {
    const inBox = $('#landed-in'); if (!inBox) return;
    landInit();
    if (!inBox.childElementCount) {
      const L = D.landed || {};
      const field = (k, label, step, unit, hint) => {
        const w = el('label', 'lfield'); w.appendChild(el('span', 'lk', label));
        const i = el('input', 'num-in'); i.type = 'number'; i.step = step; i.min = 0; i.value = LAND[k];
        i.addEventListener('input', () => { const v = parseFloat(i.value); if (!isNaN(v)) { LAND[k] = v; renderLanded(); renderLandedOverview(); } });
        const row = el('span', 'lrow'); row.append(i, el('span', 'lu', unit)); w.appendChild(row);
        if (hint) w.appendChild(el('span', 'lh', hint)); return w;
      };
      inBox.append(
        field('freightC', 'Freight, cells', '0.1', '$/kWh', 'Sea freight China–India'),
        field('freightB', 'Freight, storage systems', '0.1', '$/kWh', 'Heavy containers may cost more'),
        field('ins', 'Insurance', '0.125', '% of price', 'Customs default 1.125%'),
        field('bcdE', 'Duty on cells for EV packs', '1', '%', '5% (S.No. 321)'),
        field('bcdC', 'Duty on storage cells', '1', '%', '10% (S.No. 325)'),
        field('bcdB', 'Duty on storage systems', '1', '%', '10% (S.No. 325)'),
        field('fx', 'Rupees per US$', '0.01', '₹', 'ECB rate today'),
      );
      const tg = el('label', 'ltoggle'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = LAND.after;
      cb.addEventListener('change', () => { LAND.after = cb.checked; renderLanded(); });
      tg.append(cb, document.createTextNode(" Show prices after China ends its 6% export rebate (1 Jan 2027)")); inBox.appendChild(tg);
      const rs = el('button', 'btn ghost small', 'Back to defaults'); rs.type = 'button';
      rs.addEventListener('click', () => { LAND.ready = false; inBox.replaceChildren(); landInit(); renderLanded(); renderLandedOverview(); });
      inBox.appendChild(rs);
    }
    const tbl = $('#landed-table'); tbl.replaceChildren();
    const hr = el('tr'); ['Item', 'China price', 'Freight + insurance', 'Duty + surcharge', 'Landed, US$/kWh', 'Landed, ₹/kWh', 'IGST (reclaimable)'].forEach((x) => hr.appendChild(el('th', null, x)));
    const th = el('thead'); th.appendChild(hr); tbl.appendChild(th); const tb = el('tbody');
    const bars = $('#landed-bars'); bars.replaceChildren();
    const items = landItems(); const maxL = d3.max(items, (it) => landCalc(it.usd, it.cls, LAND.after).landed) || 1;
    items.forEach((it) => {
      const a = landCalc(it.usd, it.cls, LAND.after);
      const tr = el('tr'); const n = el('td'); n.appendChild(el('b', null, it.name)); n.appendChild(el('span', 'role', `${it.src}, ${d3.utcFormat('%-d %b')(parse(it.date))}${it.flag ? ' · ' + it.flag : ''}`));
      tr.append(n, el('td', 'num', fmtUsd1(a.fob)), el('td', 'num', fmtUsd1(a.freight + a.ins)), el('td', 'num', fmtUsd1(a.duty)), el('td', 'num strong', fmtUsd1(a.landed)), el('td', 'num strong', inr(a.inr)), el('td', 'num muted', fmtUsd1(a.igst)));
      tb.appendChild(tr);
      const row = el('div', 'lbar'); row.appendChild(el('span', 'lbn', it.name));
      const bar = el('div', 'stackbar'); bar.style.width = (a.landed / maxL * 100) + '%';
      stackBar(bar, [{ label: LAND.after ? 'China price (+6%)' : 'China price', color: '--blue', v: a.fob }, { label: 'Freight + insurance', color: '--teal', v: a.freight + a.ins }, { label: 'Duty + surcharge', color: '--orange', v: a.duty }], a.landed);
      row.append(bar, el('b', 'lbv', fmtUsd1(a.landed))); bars.appendChild(row);
    });
    tbl.appendChild(tb);
    const lg = el('div', 'tlegend'); [['--blue', 'China price'], ['--teal', 'Freight + insurance'], ['--orange', 'Duty + surcharge']].forEach(([c, t]) => { const s = el('span'); const i = el('i', 'dt'); i.style.background = css(c); i.style.borderRadius = '3px'; s.append(i, document.createTextNode(t)); lg.appendChild(s); });
    bars.appendChild(lg);
    // notes
    const L = D.landed || {}; const nb = $('#landed-notes'); nb.replaceChildren();
    const cell = items.find((i) => i.id === 'cell314');
    if (cell && LAND.fxM3 != null) {
      const now = landCalc(cell.usd, 'C', LAND.after), was = landCalc(cell.usd, 'C', LAND.after, LAND.fx / (1 + LAND.fxM3));
      nb.appendChild(el('p', 'lnote strong', `Rupee effect: over the last 3 months the rupee ${LAND.fxM3 > 0 ? 'weakened' : 'strengthened'} ${Math.abs(LAND.fxM3 * 100).toFixed(1)}% against the dollar, which ${LAND.fxM3 > 0 ? 'added' : 'saved'} about ${inr(Math.abs(now.inr - was.inr))} per kWh on a 314 Ah cell at today's dollar price.`));
    }
    const note = (txt, src, url) => { const p = el('p', 'lnote'); p.appendChild(document.createTextNode(txt + ' ')); if (url) p.appendChild(link(src, url)); nb.appendChild(p); };
    note(L.fob_note || '', null, null);
    note((L.freight_usd_kwh || {}).note || '', (L.freight_usd_kwh || {}).source, (L.freight_usd_kwh || {}).url);
    note(`${L.insurance_note || ''} ${L.duty_note || ''}`, L.duty_source, L.duty_url);
    note(L.bcd_note || '', L.bcd_source, L.bcd_url); if (L.bcd_url2) { const p = nb.lastChild; p.append(document.createTextNode(' · '), link(L.bcd_source2, L.bcd_url2)); }
    note(L.rebate_note || '', L.rebate_source, L.rebate_url);
  }

  // ---------- regulations ----------
  const RULES = { region: '', area: '', status: '', q: '', all: false };
  const STATUS_COL = { 'In force': '--accent', 'Starts later': '--amber', 'Paused': '--plum', 'Proposed': '--slate', 'Bids under evaluation': '--teal' };
  const effectClass = (e) => (/^cost up|supply risk|competitor/i.test(e) ? 'ef-bad' : /cost down|supply easier/i.test(e) ? 'ef-good' : /demand up/i.test(e) ? 'ef-up' : 'ef-neutral');
  function ruleCard(r, today) {
    const c = el('article', 'rule'); c.style.setProperty('--sc', css(STATUS_COL[r.status] || '--slate'));
    const top = el('div', 'rule-top');
    top.append(el('span', 'rule-region', r.region), el('span', 'rule-area', r.area));
    if (isNewRule(r.id)) top.appendChild(newTag(r.changed ? `Changed: ${r.changed}` : 'New or changed since your last visit'));
    const st = el('span', 'rule-status', r.status); top.appendChild(st);
    c.appendChild(top);
    c.appendChild(hl('rule-title', r.title, r.url, 'h3'));
    const d = parse(r.date); const days = Math.round((+d - today) / 864e5);
    const when = el('div', 'rule-date'); when.appendChild(document.createTextNode(r.date_label || d3.utcFormat('%-d %b %Y')(d)));
    if (days > 0 && days <= 120) when.appendChild(el('b', 'rule-soon', days === 1 ? ' · tomorrow' : ` · in ${days} days`));
    c.appendChild(when);
    c.appendChild(el('p', 'rule-what', r.what));
    const imp = el('div', 'rule-impact'); imp.append(el('b', null, 'What it means'), el('p', null, r.so || r.impact)); c.appendChild(imp);
    const tags = el('div', 'rule-tags');
    (r.effects || []).forEach((e) => tags.appendChild(el('span', 'rtag ' + effectClass(e), e)));
    (r.affects || []).forEach((a) => tags.appendChild(el('span', 'rtag ef-affects', a)));
    c.appendChild(tags);
    const src = el('div', 'rule-src'); src.appendChild(link(r.source, r.url));
    if (r.url2) { src.appendChild(document.createTextNode(' · ')); src.appendChild(link(r.source2, r.url2)); }
    src.appendChild(el('span', 'rule-checked', ` · checked ${d3.utcFormat('%-d %b %Y')(parse(r.checked))}`));
    src.appendChild(shareBtn('rules?rule=' + r.id, 'Link', 'Rule link'));
    c.appendChild(src);
    return c;
  }
  function renderRules() {
    const all = D.regulations || [];
    const list = $('#rules-list'), next = $('#rules-next');
    if (!all.length) { fail(list, 'No regulations loaded'); return; }
    const ist = new Date(Date.now() + 5.5 * 36e5); const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
    // stats
    const stats = $('#rules-stats'); stats.replaceChildren();
    const counts = d3.rollup(all, (v) => v.length, (r) => r.status);
    ['In force', 'Starts later', 'Paused', 'Bids under evaluation', 'Proposed'].forEach((s) => { if (!counts.get(s)) return; const b = el('span', 'rstat'); b.style.setProperty('--sc', css(STATUS_COL[s])); b.append(el('b', null, String(counts.get(s))), el('span', null, s)); stats.appendChild(b); });
    // coming up
    next.replaceChildren();
    const ahead = all.filter((r) => +parse(r.date) >= today).sort((a, b) => d3.ascending(a.date, b.date));
    if (!ahead.length) next.appendChild(el('li', 'empty', 'No dated rule changes ahead.'));
    ahead.forEach((r) => {
      const d = parse(r.date); const days = Math.round((+d - today) / 864e5); const mo = r.precision === 'month';
      const li = el('li'); li.style.setProperty('--sc', css(STATUS_COL[r.status] || '--slate'));
      const db = el('div', 'dbox'); db.append(el('b', null, d3.utcFormat(mo ? '%b' : '%-d %b')(d)), el('span', null, d3.utcFormat('%Y')(d)));
      const body = el('div', 'rn-body');
      const meta = el('div', 'rn-meta'); meta.append(document.createTextNode(r.region + ' '), el('span', 'rule-status', r.status));
      body.append(el('div', 'rn-when' + ((mo ? monthsAway(d, today) === 'This month' : days <= 30) ? ' soon' : ''), mo ? monthsAway(d, today) : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 60 ? `In ${days} days` : `In about ${Math.round(days / 30)} months`), el('div', 'rn-title', r.short || r.title), meta);
      const b = el('button', 'rn'); b.type = 'button'; b.append(db, body);
      b.addEventListener('click', () => { if (!document.getElementById('rule-' + r.id)) { RULES.all = true; renderRules(); } const card = document.getElementById('rule-' + r.id); if (card) { card.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1600); } });
      li.appendChild(b); next.appendChild(li);
    });
    // filters
    const regions = ['', ...new Set(all.map((r) => r.region))];
    const chips = $('#rules-region'); chips.replaceChildren();
    regions.forEach((g) => { const b = el('button', null, g || 'All regions'); b.type = 'button'; b.setAttribute('aria-pressed', String(RULES.region === g)); b.addEventListener('click', () => { RULES.region = g; renderRules(); }); chips.appendChild(b); });
    const fill = (sel, label, vals, key) => {
      if (sel.dataset.ready) return; sel.dataset.ready = '1';
      [['', label], ...vals.map((v) => [v, v])].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; sel.appendChild(o); });
      sel.addEventListener('change', () => { RULES[key] = sel.value; renderRules(); });
    };
    fill($('#rules-area'), 'All areas', [...new Set(all.map((r) => r.area))].sort(), 'area');
    fill($('#rules-status'), 'Any status', [...new Set(all.map((r) => r.status))], 'status');
    const srch = $('#rules-search'); if (!srch.dataset.ready) { srch.dataset.ready = '1'; srch.addEventListener('input', () => { RULES.q = srch.value.trim().toLowerCase(); renderRules(); }); }
    // list: dated ahead first, then in force by newest
    const order = { 'Paused': 0, 'Starts later': 1, 'Bids under evaluation': 2, 'Proposed': 3, 'In force': 4 };
    const shown = all.filter((r) => (!RULES.region || r.region === RULES.region) && (!RULES.area || r.area === RULES.area) && (!RULES.status || r.status === RULES.status)
      && (!RULES.q || [r.title, r.what, r.impact, r.region, r.area, ...(r.affects || [])].join(' ').toLowerCase().includes(RULES.q)))
      .sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || (a.status === 'In force' ? (d3.ascending(a.region === 'India' ? 0 : 1, b.region === 'India' ? 0 : 1) || d3.descending(a.date, b.date)) : d3.ascending(a.date, b.date)));
    list.replaceChildren();
    const filtered = RULES.region || RULES.area || RULES.status || RULES.q;
    const cut = RULES.all || filtered ? shown : shown.slice(0, 10);
    $('#rules-count').textContent = filtered ? `${shown.length} of ${all.length} rules match` : cut.length < shown.length ? `Showing ${cut.length} of ${all.length} rules` : `All ${all.length} rules`;
    cut.forEach((r) => { const c = ruleCard(r, today); c.id = 'rule-' + r.id; list.appendChild(c); });
    if (cut.length < shown.length) { const more = el('button', 'btn ghost rules-more', `Show all ${shown.length} rules`); more.type = 'button'; more.addEventListener('click', () => { RULES.all = true; renderRules(); }); list.appendChild(more); }
    if (!shown.length) list.appendChild(el('p', 'sub', 'No rules match these filters.'));
    rulesNewBox(all);
  }
  // what changed since the last visit, in plain words, with a jump to the full rule
  function ruleChangeText(r, old) {
    if (!old) return 'Added to the list';
    const [os, od] = String(old).split('|'); const out = [];
    if (os && os !== r.status) out.push(`Status changed: ${os} → ${r.status}`);
    if (od && od !== r.date) out.push(`Date moved: ${d3.utcFormat('%-d %b %Y')(parse(od))} → ${d3.utcFormat('%-d %b %Y')(parse(r.date))}`);
    if (!out.length) out.push(r.changed ? `Updated on ${d3.utcFormat('%-d %b')(parse(r.changed))}` : 'Updated');
    return out.join(' · ');
  }
  function rulesNewBox(all) {
    const box = $('#rules-newbox'); if (!box) return;
    const ids = [...new Set([...VISIT.rules, ...VISIT.keepRules])];
    const items = ids.map((id) => all.find((r) => r.id === id)).filter(Boolean);
    box.hidden = !items.length; if (!items.length) return;
    $('#rules-newsub').textContent = VISIT.prev ? `Since ${whenLabel(VISIT.prev.t)}. Click one to read it.` : 'Click one to read it.';
    const ul = $('#rules-newlist'); ul.replaceChildren();
    items.forEach((r) => {
      const old = VISIT.ruleOld.has(r.id) ? VISIT.ruleOld.get(r.id) : VISIT.keepRuleOld.get(r.id);
      const li = el('li'); const b = el('button', 'rnew'); b.type = 'button'; b.style.setProperty('--sc', css(STATUS_COL[r.status] || '--slate'));
      const top = el('div', 'rnew-top'); top.append(newTag(), el('span', 'rnew-what', ruleChangeText(r, old)));
      const meta = el('div', 'rnew-meta'); meta.append(document.createTextNode(`${r.region} · `), el('span', 'rule-status', r.status), document.createTextNode(` · ${r.date_label || d3.utcFormat('%-d %b %Y')(parse(r.date))}`));
      b.append(top, el('div', 'rnew-title', r.title), meta);
      b.addEventListener('click', () => {
        Object.assign(RULES, { region: '', area: '', status: '', q: '', all: true }); const sr = $('#rules-search'); if (sr) sr.value = ''; ['#rules-area', '#rules-status'].forEach((q) => { const x = $(q); if (x) x.value = ''; });
        renderRules();
        const card = document.getElementById('rule-' + r.id); if (card) { card.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1800); }
      });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // ---------- alive: new since your last visit ----------
  // Switched off: it needed browser storage, which the site no longer uses (IT security review, 8 Dec 2026).
  const VISIT = { prev: null, first: false, news: new Set(), rules: new Set(), prices: new Map(), keepNews: new Set(), keepRules: new Set(), ruleOld: new Map(), keepRuleOld: new Map() };
  const isNewNews = (id) => VISIT.news.has(id) || VISIT.keepNews.has(id);
  const isNewRule = (id) => VISIT.rules.has(id) || VISIT.keepRules.has(id);
  const ruleSig = (r) => [r.status, r.date, r.changed || ''].join('|');
  const readJSON = () => undefined; // no browser storage: the feature stays off
  const writeJSON = () => {};
  function visitSnap() {
    return {
      p: Object.fromEntries((D.latest || []).map((r) => [r.id, [r.price, r.asof]])),
      n: (D.news || []).map((n) => n.id),
      r: Object.fromEntries((D.regulations || []).map((r) => [r.id, ruleSig(r)])),
    };
  }
  function visitInit() {
    let cur = readJSON('lbp-visit'); let prev = readJSON('lbp-prev');
    if (cur === undefined) return; // storage blocked: feature off
    const now = Date.now(), snap = visitSnap();
    if (!cur || !cur.snap) { prev = null; VISIT.first = true; cur = { last: now, snap }; }
    else if (now - cur.last > 30 * 60e3) { prev = { t: cur.last, snap: cur.snap }; cur = { last: now, snap }; }
    else { cur.last = now; cur.snap = snap; }
    writeJSON('lbp-visit', cur); writeJSON('lbp-prev', prev);
    VISIT.prev = prev; visitDiff();
    window.addEventListener('pagehide', () => { const c = readJSON('lbp-visit'); if (c) { c.last = Date.now(); writeJSON('lbp-visit', c); } });
  }
  function visitDiff() {
    VISIT.news.clear(); VISIT.rules.clear(); VISIT.prices.clear(); VISIT.ruleOld.clear();
    const P = VISIT.prev && VISIT.prev.snap; if (!P) return;
    const seen = new Set(P.n || []);
    (D.news || []).forEach((n) => { if (!seen.has(n.id)) VISIT.news.add(n.id); });
    (D.regulations || []).forEach((r) => { const o = (P.r || {})[r.id]; if (o !== ruleSig(r)) { VISIT.rules.add(r.id); VISIT.ruleOld.set(r.id, o || null); } });
    (D.latest || []).forEach((r) => {
      const o = (P.p || {})[r.id]; if (!o || o[0] === r.price) return; // a new reading at the same price is not a change
      const a = numOf(o[0]), b = numOf(r.price);
      VISIT.prices.set(r.id, { from: o[0], to: r.price, pct: a && b ? (b / a - 1) * 100 : null });
    });
  }
  // opening the News or Regulations tab counts as seeing them: the tab badge goes and stays gone,
  // while the 'New' labels on the items themselves stay for the rest of this visit
  function visitSeenTab(kind) {
    if (!VISIT.prev || !VISIT.prev.snap) return;
    const set = kind === 'news' ? VISIT.news : VISIT.rules; if (!set.size) return;
    const keep = kind === 'news' ? VISIT.keepNews : VISIT.keepRules; set.forEach((id) => keep.add(id));
    if (kind === 'rules') VISIT.ruleOld.forEach((v, id) => VISIT.keepRuleOld.set(id, v));
    const snap = visitSnap();
    if (kind === 'news') VISIT.prev.snap.n = snap.n; else VISIT.prev.snap.r = snap.r;
    writeJSON('lbp-prev', VISIT.prev); visitDiff(); renderCounts();
  }
  function visitSeen() {
    VISIT.prev = { t: Date.now(), snap: visitSnap() }; VISIT.first = false;
    writeJSON('lbp-prev', VISIT.prev); visitDiff(); renderCounts(); go(S.tab, false);
  }
  const newTag = (title) => { const t = el('span', 'newtag', 'New'); if (title) t.title = title; return t; };
  function whenLabel(t) {
    const d = new Date(t), now = new Date();
    const day0 = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const dd = Math.round((day0(now) - day0(d)) / 864e5);
    const hm = d3.timeFormat('%-I:%M %p')(d).toLowerCase();
    return dd === 0 ? `today, ${hm}` : dd === 1 ? `yesterday, ${hm}` : dd < 7 ? `${d3.timeFormat('%A')(d)}, ${hm}` : d3.timeFormat('%-d %b')(d);
  }
  function renderCounts() {
    const nc = $('#news-count'), rn = $('#rules-new');
    const nn = VISIT.news.size;
    nc.textContent = nn ? `${nn} new` : ((D.news || []).length || '');
    nc.classList.toggle('is-new', !!nn); nc.title = nn ? `${nn} ${nn === 1 ? 'story' : 'stories'} added since your last visit` : 'Stories on the site';
    const rc = VISIT.rules.size; rn.hidden = !rc; rn.textContent = rc ? `${rc} new` : ''; rn.title = 'New or changed since your last visit';
  }
  function renderSince() {
    const box = $('#since'); if (!box) return;
    box.replaceChildren();
    if (VISIT.first) {
      box.hidden = true; return; // nothing to compare yet
    }
    if (!VISIT.prev) { box.hidden = true; return; }
    box.hidden = false; box.className = 'sincebar';
    box.append(el('span', 'since-dot'), el('span', 'since-lead', `Since your last visit (${whenLabel(VISIT.prev.t)}):`));
    const parts = [];
    const L = Object.fromEntries((D.latest || []).map((r) => [r.id, r]));
    [...VISIT.prices].filter(([, c]) => c.pct != null && Math.abs(c.pct) >= 0.05).sort((a, b) => Math.abs(b[1].pct) - Math.abs(a[1].pct)).slice(0, 3).forEach(([id, c]) => {
      const b = el('button', 'since-item'); b.type = 'button';
      b.append(document.createTextNode((L[id] && L[id].layer === 'Raw material' ? 'Lithium' : (L[id] ? L[id].label.replace(/,.*$/, '') : id)) + ' '), el('b', c.pct < 0 ? 'is-down' : 'is-up', pctS(c.pct)));
      b.title = `${c.from} → ${c.to}`; b.addEventListener('click', () => go(CARD_TAB[id] || 'materials')); parts.push(b);
    });
    const nn = VISIT.news.size, rc = VISIT.rules.size;
    if (nn) { const b = el('button', 'since-item'); b.type = 'button'; b.append(el('b', null, String(nn)), document.createTextNode(` new ${nn === 1 ? 'story' : 'stories'}`)); b.addEventListener('click', () => go('news')); parts.push(b); }
    if (rc) { const b = el('button', 'since-item'); b.type = 'button'; b.append(el('b', null, String(rc)), document.createTextNode(` ${rc === 1 ? 'rule' : 'rules'} new or changed`)); b.addEventListener('click', () => go('rules')); parts.push(b); }
    const flat = [...VISIT.prices].filter(([, c]) => c.pct == null || Math.abs(c.pct) < 0.05).length;
    if (flat && !parts.length) parts.push(el('span', 'since-item', `${flat} ${flat === 1 ? 'price' : 'prices'} re-checked, unchanged`));
    if (!parts.length) parts.push(el('span', 'since-item', 'nothing new yet. The next update is at about 4:00 am IST.'));
    parts.forEach((p, i) => { if (i) box.appendChild(el('span', 'since-sep', '·')); box.appendChild(p); });
    if (nn || rc || VISIT.prices.size) { const k = el('button', 'btn link since-clear', 'Mark all as seen'); k.type = 'button'; k.addEventListener('click', visitSeen); box.appendChild(k); }
  }

  // if the page stays open past the morning update, offer a reload
  let freshT = 0, lastFresh = 0;
  function checkFresh() {
    if (!D.meta || Date.now() - lastFresh < 5 * 60e3) return; lastFresh = Date.now();
    fetch('data/meta.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((m) => {
      if (!m || m.updated === D.meta.updated) return;
      const t = $('#toast'); t.replaceChildren(el('span', null, `Fresh data is in (${m.updated_label}).`));
      const b = el('button', 'btn small', 'Reload'); b.type = 'button'; b.addEventListener('click', () => location.reload());
      const x = el('button', 'btn link small', 'Later'); x.type = 'button'; x.addEventListener('click', () => { t.hidden = true; });
      t.append(b, x); t.hidden = false;
    }).catch(() => {});
  }
  function startFresh() { clearInterval(freshT); freshT = setInterval(() => { if (!document.hidden) checkFresh(); }, 10 * 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkFresh(); }); }

  // ---------- alive: motion (all of it off when the reader asks for reduced motion) ----------
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const MOTION = { counted: false, glowed: false, risk: new Set(), drawn: new WeakSet() };
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  function countUp(node, ms = 900) {
    if (node.classList.contains('counting')) return; // already counting: don't start from a half-way number
    const txt = node.textContent; const m = txt.match(/^(\D*?)(\d[\d,]*)(\.\d+)?(.*)$/); if (!m) return;
    const target = +(m[2].replace(/,/g, '') + (m[3] || '')); const dec = m[3] ? m[3].length - 1 : 0; const comma = m[2].includes(',');
    const f = d3.format((comma ? ',' : '') + '.' + dec + 'f'); const t0 = performance.now();
    node.classList.add('counting');
    const step = (t) => { const k = Math.min(1, (t - t0) / ms); node.textContent = m[1] + f(target * ease(k)) + m[4]; if (k < 1) requestAnimationFrame(step); else { node.textContent = txt; node.classList.remove('counting'); } };
    requestAnimationFrame(step);
  }
  function drawLines(paths, ms = 1100, delay = 0) {
    paths.forEach((p) => {
      let len = 0; try { len = p.getTotalLength(); } catch (e) { return; } if (!len) return;
      p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = len; p.getBoundingClientRect();
      p.style.transition = `stroke-dashoffset ${ms}ms cubic-bezier(.3,.6,.2,1) ${delay}ms`; p.style.strokeDashoffset = 0;
      setTimeout(() => { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; p.style.transition = ''; }, ms + delay + 60);
    });
  }
  function drawIn(box) { // chart lines draw themselves the first time the chart scrolls into view
    if (reduced() || MOTION.drawn.has(box) || !('IntersectionObserver' in window)) return;
    MOTION.drawn.add(box);
    const svg = box.querySelector('svg'); if (!svg) return;
    const lines = [...svg.querySelectorAll('path.drawline')]; const dots = [...svg.querySelectorAll('circle.dot')];
    lines.forEach((p) => { p.style.opacity = 0; }); dots.forEach((c) => { c.style.opacity = 0; });
    const io = new IntersectionObserver((ents) => {
      if (!ents.some((e) => e.isIntersecting)) return; io.disconnect();
      const s2 = box.querySelector('svg'); if (s2 !== svg) return; // redrawn meanwhile
      lines.forEach((p) => { p.style.opacity = ''; }); drawLines(lines);
      dots.forEach((c) => { c.style.transition = 'opacity .4s ease 900ms'; c.style.opacity = ''; });
    }, { threshold: 0.25 });
    io.observe(box);
  }
  function overviewMotion() {
    if (reduced()) return;
    if (!MOTION.glowed && D.meta) {
      MOTION.glowed = true;
      const wd = parse(D.meta.updated).getUTCDay(); const lim = wd === 1 ? 3 : wd === 0 ? 2 : 1;
      (D.latest || []).forEach((r) => {
        if (ageDays(r.asof) > lim || /unchanged|stable|flat|survey/i.test(r.move || '')) return;
        const c = document.getElementById('card-' + r.id); if (c) { c.classList.add('glow'); c.addEventListener('animationend', () => c.classList.remove('glow'), { once: true }); }
      });
    }
  }

  // ---------- alive: alert spotlight ----------
  const SPOT = { i: 0, t: 0, hold: false, items: [] };
  function renderSpot() {
    const box = $('#spot'); if (!box) return;
    const today = istToday(), cut = today - 21 * 864e5;
    SPOT.items = sortedNews().filter((n) => n.alert && +parse(n.date) >= cut).slice(0, 6);
    if (!SPOT.items.length) { box.hidden = true; return; }
    box.hidden = false; SPOT.i = Math.min(SPOT.i, SPOT.items.length - 1);
    box.replaceChildren();
    const lab = el('span', 'spot-lab', 'Alert');
    const stage = el('div', 'spot-stage'); stage.setAttribute('aria-live', 'polite');
    const nav = el('div', 'spot-nav');
    const prev = el('button', 'spot-arrow', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous alert');
    const next = el('button', 'spot-arrow', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Next alert');
    const dots = el('span', 'spot-dots');
    SPOT.items.forEach((_, i) => { const d = el('button', 'spot-dot'); d.type = 'button'; d.setAttribute('aria-label', `Alert ${i + 1} of ${SPOT.items.length}`); d.addEventListener('click', () => { spotShow(i); spotTimer(); }); dots.appendChild(d); });
    prev.addEventListener('click', () => { spotShow((SPOT.i - 1 + SPOT.items.length) % SPOT.items.length); spotTimer(); });
    next.addEventListener('click', () => { spotShow((SPOT.i + 1) % SPOT.items.length); spotTimer(); });
    nav.append(prev, dots, next);
    if (SPOT.items.length < 2) nav.hidden = true;
    box.append(lab, stage, nav);
    if (!box.dataset.wired) {
      box.dataset.wired = '1';
      box.addEventListener('pointerenter', () => { SPOT.hold = true; }); box.addEventListener('pointerleave', () => { SPOT.hold = false; });
      box.addEventListener('focusin', () => { SPOT.hold = true; }); box.addEventListener('focusout', () => { SPOT.hold = false; });
    }
    spotShow(SPOT.i, true); spotTimer();
  }
  function spotShow(i, instant) {
    const box = $('#spot'); const st = box && box.querySelector('.spot-stage'); if (!st) return;
    SPOT.i = i; const n = SPOT.items[i];
    const a = el('a', 'spot-item'); a.href = newsHref(n); if (!n.brief) { a.target = '_blank'; a.rel = 'noopener'; }
    const meta = el('span', 'spot-meta'); meta.append(el('span', null, n.day), el('span', 'tag', n.category || 'News'));
    if (isNewNews(n.id)) meta.appendChild(newTag());
    a.append(meta, el('span', 'spot-h', n.headline), el('span', 'spot-src', n.brief ? n.source + ' · summary ›' : n.source + ' ↗'));
    if (!instant && !reduced()) a.classList.add('in');
    st.replaceChildren(a);
    $$('.spot-dot', box).forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
  }
  function spotTimer() {
    clearInterval(SPOT.t); if (reduced() || SPOT.items.length < 2) return;
    SPOT.t = setInterval(() => { if (SPOT.hold || document.hidden || S.tab !== 'overview') return; spotShow((SPOT.i + 1) % SPOT.items.length); }, 7000);
  }

  // ---------- India storage tenders (facts only) ----------
  const ST = { hours: 0 };
  function stRecent(tenders, h) {
    const last = d3.max(tenders, (t) => t.date); const cut = new Date(+parse(last) - 365 * 864e5);
    const lows = tenders.filter((t) => t.hours === h && parse(t.date) >= cut).map((t) => t.low).sort(d3.ascending);
    return lows.length ? { n: lows.length, q1: d3.quantile(lows, 0.25), med: d3.median(lows), q3: d3.quantile(lows, 0.75) } : null;
  }
  const stTenders = () => [...((D.indiastorage || {}).tenders || [])].sort((a, b) => d3.ascending(a.date, b.date));
  function tenderChart(chart, shown) {
      const HC = { 2: css('--blue'), 4: css('--orange') };
      chart.replaceChildren(); if (!shown.length) return;
      const W = chart.clientWidth || 700, H = 300, mg = { t: 18, r: 16, b: 30, l: 44 };
      const svg = d3.select(chart).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H);
      const dates = shown.map((t) => parse(t.date));
      const xs = d3.scaleUtc([new Date(+d3.min(dates) - 40 * 864e5), new Date(+d3.max(dates) + 40 * 864e5)], [mg.l, W - mg.r]);
      const ys = d3.scaleLinear([0, d3.max(shown, (t) => t.low) * 1.15], [H - mg.b, mg.t]).nice();
      svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(ys).ticks(5).tickFormat((v) => '₹' + v).tickSize(-(W - mg.l - mg.r))).call(axisStyle);
      svg.append('g').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(xs).ticks(timeTicks(xs, 90).t).tickFormat(timeTicks(xs, 90).f).tickSize(0).tickPadding(8)).call(axisStyle);
      shown.forEach((t) => {
        const c = HC[t.hours] || css('--slate');
        const a = svg.append('a').attr('href', t.url).attr('target', '_blank').attr('rel', 'noopener').attr('class', 'st-pt').attr('aria-label', `${t.label}: lowest bid ₹${t.low} lakh per MW per month, ${t.hours}-hour, ${d3.utcFormat('%-d %b %Y')(parse(t.date))} (opens the source)`);
        a.append('circle').attr('cx', xs(parse(t.date))).attr('cy', ys(t.low)).attr('r', 7).attr('fill', c).attr('stroke', css('--panel')).attr('stroke-width', 2);
        a.on('pointermove pointerdown', (ev) => showTip(ev, (tt) => {
          tt.appendChild(el('div', 'h', t.label)); tipRow(tt, c, `${t.hours}-hour · ${t.state}`, t.high && t.high !== t.low ? `₹${t.low}–${t.high} lakh` : `₹${t.low} lakh`);
          tipRow(tt, null, 'Reported', d3.utcFormat('%-d %b %Y')(parse(t.date))); tipNote(tt, 'Winners: ' + t.winners); tipNote(tt, 'Source: ' + t.source + ' (click to open)');
        })).on('pointerleave', onLeave(hideTip));
      });
      svg.append('text').attr('x', mg.l).attr('y', 11).attr('font-size', 11.5).attr('fill', css('--muted')).text(W < 440 ? '₹ lakh/MW/month, lowest bid' : '₹ lakh per MW per month (lowest winning bid)');
  }
  // ---------- bidding desk: landed cost now and at delivery; tenders and EPC on one rupee basis ----------
  const BID = { prod: 'cell314', year: 'now', scen: 'base', mwh: 100, wacc: 10, om: 2 };
  const crore = (v) => '₹' + d3.format(',.0f')(v / 1e7) + ' cr';
  function bidPrice(prod, year, scen) { // China price (US$/kWh, excl. VAT): mid and 8-in-10 range, and the rupee rate used
    landInit(); const it = landItems(); const w = weekly(); const last = w[w.length - 1] || {};
    const X = D.scen; const R = X && X.results && X.results[scen];
    const cellMat = prod === 'evcell' ? 'cell_ev' : 'cell_ess';
    const ros = prod === 'ac4h' ? (+last.ac_4h - +last.cell314) : 0; // rest of a 4-hour system (PCS, container, cooling, BMS), held at today's level
    if (year === 'now') { const x = it.find((r) => r.id === prod); return x ? { mid: x.usd, lo: x.usd, hi: x.usd, fx: LAND.fx, date: x.date, src: x.src } : null; }
    const y = R && R[cellMat] && R[cellMat].years[year]; const f = R && R.inr && R.inr.years[year];
    if (!y) return null;
    return { mid: y.p50 + ros, lo: y.p10 + ros, hi: y.p90 + ros, fx: f ? f.p50 : LAND.fx, ros };
  }
  function renderBid() {
    landInit();
    const cls = (p) => (p === 'ac4h' ? 'B' : p === 'evcell' ? 'E' : 'C');
    const segOf = (id, opts, key) => { const g = $(id); if (!g) return; g.replaceChildren(); opts.forEach(([v, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(BID[key] === v)); b.addEventListener('click', () => { BID[key] = v; renderBid(); }); g.appendChild(b); }); };
    segOf('#bid-prod', [['cell314', '314 Ah storage cell'], ['ac4h', '4-hour AC system'], ['evcell', 'EV cell']], 'prod');
    segOf('#bid-year', [['now', 'Today'], ['2027', '2027'], ['2028', '2028'], ['2029', '2029']], 'year');
    segOf('#bid-scen', ((D.scen || {}).scenarios || [{ id: 'base', name: 'Base' }]).map((x) => [x.id, x.name]), 'scen');
    $('#bid-scen').closest('.bid-ctl').classList.toggle('off', BID.year === 'now');
    $$('#bid-scen button').forEach((b) => { b.disabled = BID.year === 'now'; }); // scenarios apply only to future years
    const mi = $('#bid-mwh'); if (!mi.dataset.ready) { mi.dataset.ready = '1'; mi.addEventListener('input', () => { BID.mwh = Math.max(0, +mi.value || 0); renderBid(); }); }
    if (!D.scen && BID.year !== 'now') { ensureScen(() => { if (S.tab === 'bid') renderBid(); }); }
    const P = bidPrice(BID.prod, BID.year, BID.scen);
    const k = $('#bid-kpis'); k.replaceChildren(); const bar = $('#bid-bar'); bar.replaceChildren();
    if (!P) { k.appendChild(el('div', 'empty', BID.year === 'now' ? 'No price for this product yet.' : 'Loading the outlook…')); return; }
    const after = BID.year !== 'now'; // China's 6% export rebate on batteries ends on 1 Jan 2027
    const m = landCalc(P.mid, cls(BID.prod), after, P.fx), lo = landCalc(P.lo, cls(BID.prod), after, P.fx), hi = landCalc(P.hi, cls(BID.prod), after, P.fx);
    const rng = BID.year !== 'now';
    const name = { cell314: '314 Ah storage cell', ac4h: '4-hour AC storage system', evcell: 'EV prismatic LFP cell' }[BID.prod];
    const when = BID.year === 'now' ? `today (${shortDay(parse(P.date))})` : `${BID.year} average`;
    kpi(k, `China price, ${when}`, perK(P.mid), [rng ? `8 in 10 outcomes ${fmtUsd1(P.lo)}–${fmtUsd1(P.hi)}` : `${P.src}, excluding VAT`, null]);
    kpi(k, 'Landed in India', inr(m.inr) + '/kWh', [rng ? `Range ${inr(lo.inr)}–${inr(hi.inr)} · US$1 = ₹${P.fx.toFixed(1)}` : `US$1 = ₹${P.fx.toFixed(2)} (ECB)`, null], 'main');
    kpi(k, `${d3.format(',')(BID.mwh)} MWh project`, crore(m.inr * BID.mwh * 1000), [rng ? `Range ${crore(lo.inr * BID.mwh * 1000)}–${crore(hi.inr * BID.mwh * 1000)}` : (BID.prod === 'ac4h' ? 'Equipment, landed; before EPC, land and grid' : 'Cells only, landed'), null]);
    stackBar(bar, [{ label: 'China price', color: '--blue', v: m.fob * P.fx }, { label: 'Freight and insurance', color: '--teal', v: (m.freight + m.ins) * P.fx }, { label: 'Duty and surcharge', color: '--orange', v: m.duty * P.fx }], m.inr, inr);
    { const old = $('#bid-bar-key'); if (old) old.remove(); const lg = el('div', 'tlegend'); lg.id = 'bid-bar-key';
      [['--blue', `China price ${inr(m.fob * P.fx)}`], ['--teal', `Freight and insurance ${inr((m.freight + m.ins) * P.fx)}`], ['--orange', `Duty and surcharge ${inr(m.duty * P.fx)}`]].forEach(([c, t]) => { const x = el('span'); const i = el('i', 'dt'); i.style.background = css(c); i.style.borderRadius = '3px'; x.append(i, document.createTextNode(t)); lg.appendChild(x); });
      bar.after(lg); }
    const notes = [`${name}, rupees per kWh, excluding IGST (reclaimable).`];
    if (after) notes.push('Includes China’s 6% export rebate ending on 1 Jan 2027, assumed passed on in full.');
    if (rng) notes.push(`Cell price and rupee from the ${(((D.scen || {}).scenarios || []).find((x) => x.id === BID.scen) || {}).name || ''} scenario of the 2–3 year outlook; the range moves the cell price only.`);
    if (P.ros) notes.push(`The rest of the system (PCS, container, cooling, BMS) is held at today’s ${fmtUsd1(P.ros)}/kWh.`);
    notes.push(BID.prod === 'evcell' ? 'Duty: 5% on cells imported to make EV packs (Notification 45/2025, S.No. 321, to 31 Mar 2028), plus surcharge.' : BID.prod === 'ac4h' ? 'Duty: concessional 10% on stationary storage systems (Notification 45/2025, S.No. 325), plus surcharge.' : 'Duty: 10% on storage cells (Notification 45/2025, S.No. 325), plus surcharge; cells imported to make battery packs can qualify for 5% (S.No. 319) if that entry is still in force.');
    $('#bid-note').textContent = notes.join(' ');
    // year by year
    const t = $('#bid-years'); t.replaceChildren();
    const hr = el('tr'); ['Delivery', 'China price', 'Landed, ₹/kWh', '8 in 10 range', `${d3.format(',')(BID.mwh)} MWh project`].forEach((x) => hr.appendChild(el('th', null, x))); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody');
    ['now', '2027', '2028', '2029'].forEach((yy) => {
      const q = bidPrice(BID.prod, yy, BID.scen); if (!q) return; const af = yy !== 'now';
      const a = landCalc(q.mid, cls(BID.prod), af, q.fx), l = landCalc(q.lo, cls(BID.prod), af, q.fx), h = landCalc(q.hi, cls(BID.prod), af, q.fx);
      const tr = el('tr', yy === BID.year ? 'sel' : null);
      tr.append(el('td', null, yy === 'now' ? 'Today' : `${yy} average`), el('td', 'num', perK(q.mid)), el('td', 'num strong', inr(a.inr)), el('td', 'num', af ? `${inr(l.inr)}–${inr(h.inr)}` : '–'), el('td', 'num', crore(a.inr * BID.mwh * 1000)));
      tr.addEventListener('click', () => { BID.year = yy; renderBid(); }); tb.appendChild(tr);
    });
    t.appendChild(tb); stackLabels(t);
    renderBidTenders(); renderBidEpc(); try { renderPack(); } catch (e) { console.error(e); fail($('#pk-kpis')); }
  }
  function stackLabels(t) { // phones show each row as a card: every cell carries its column name
    const hs = [...t.querySelectorAll('thead th')].map((h) => h.textContent); t.classList.add('stackable');
    t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (hs[i]) td.dataset.l = hs[i]; }));
  }
  const crf = (r, n) => (r === 0 ? 1 / n : r * (1 + r) ** n / ((1 + r) ** n - 1));
  // ---------- battery pack calculator: cells from live prices, everything else a modelled bill of materials ----------
  const PK = { use: 'truck', cell: 'ev', ah: 324, kwh: 450, v: 691, p: null, india: false };
  const PM = () => D.packmodel || {};
  const PK_SPECS = [
    { k: 'bms_fixed', g: 'Battery management and high voltage', label: 'BMS master unit, per pack', min: 0, max: 3000, step: 10, f: (v) => fmtUsd0(v) },
    { k: 'bms_ch', g: 'Battery management and high voltage', label: 'BMS sensing per cell in series', min: 0, max: 10, step: 0.1, f: (v) => '$' + v.toFixed(1) },
    { k: 'hv', g: 'Battery management and high voltage', label: 'High-voltage box (contactors, fuses, current sensor, connectors), per pack', min: 0, max: 4000, step: 10, f: (v) => fmtUsd0(v) },
    { k: 'ic_cell', g: 'Per cell', label: 'Cell connections (busbar, sensing lead, weld), per cell', min: 0, max: 5, step: 0.05, f: (v) => '$' + v.toFixed(2) },
    { k: 'st_cell', g: 'Per cell', label: 'Cell holders, end plates and insulation, per cell', min: 0, max: 6, step: 0.05, f: (v) => '$' + v.toFixed(2) },
    { k: 'lab_cell', g: 'Per cell', label: 'Handling and assembly labour, per cell', min: 0, max: 3, step: 0.05, f: (v) => '$' + v.toFixed(2) },
    { k: 'st_kwh', g: 'Per kWh', label: 'Pack frame and brackets', min: 0, max: 10, step: 0.1, f: (v) => perK(v) },
    { k: 'th_kwh', g: 'Per kWh', label: 'Liquid cooling (plates, pipes, pads, heater)', min: 0, max: 20, step: 0.1, f: (v) => perK(v) },
    { k: 'enc_kwh', g: 'Per kWh', label: 'Enclosure (housing, lid, seals, vent, fire barrier)', min: 0, max: 25, step: 0.1, f: (v) => perK(v) },
    { k: 'har_kwh', g: 'Per kWh', label: 'Wiring inside the pack', min: 0, max: 5, step: 0.1, f: (v) => perK(v) },
    { k: 'enc_pack', g: 'Per pack', label: 'Enclosure fixed parts', min: 0, max: 2000, step: 10, f: (v) => fmtUsd0(v) },
    { k: 'har_pack', g: 'Per pack', label: 'Wiring fixed parts', min: 0, max: 1500, step: 10, f: (v) => fmtUsd0(v) },
    { k: 'test_pack', g: 'Per pack', label: 'End-of-line test', min: 0, max: 1500, step: 10, f: (v) => fmtUsd0(v) },
    { k: 'scrap', g: 'Overheads and margin', label: 'Scrap', min: 0, max: 8, step: 0.1, f: (v) => v.toFixed(1) + '%' },
    { k: 'oh', g: 'Overheads and margin', label: 'Overhead, warranty and logistics', min: 0, max: 20, step: 0.5, f: (v) => v.toFixed(1) + '%' },
    { k: 'margin', g: 'Overheads and margin', label: 'Pack maker margin', min: -5, max: 30, step: 0.5, f: (v) => v.toFixed(1) + '%' },
  ];
  const PK_INDIA = [
    { k: 'fr_cells', label: 'Freight and handling for cells', min: 0, max: 10, step: 0.1, f: (v) => perK(v) },
    { k: 'bcd_cells', label: 'Customs duty on cells', min: 0, max: 30, step: 0.5, f: (v) => v.toFixed(1) + '%' },
    { k: 'india_nc', label: 'Indian cost of the other parts, against China', min: 0.7, max: 1.6, step: 0.01, f: (v) => '×' + v.toFixed(2) },
    { k: 'fr_pack', label: 'Freight and handling for a finished pack', min: 0, max: 15, step: 0.1, f: (v) => perK(v) },
    { k: 'bcd_pack', label: 'Customs duty on a finished pack', min: 0, max: 30, step: 0.5, f: (v) => v.toFixed(1) + '%' },
  ];
  // Indian CV models with a published pack size (Packs & systems tracker): each pack option becomes a choice
  function pkModels() {
    const out = [];
    ((D.vehicles || {}).rows || []).filter((r) => r.group === 'Bus' || r.group === 'Truck').forEach((r) => {
      const txt = String(r.pack_kwh || r.kwh || ''); const nums = (txt.match(/\d+(\.\d+)?/g) || []).map(Number).filter((n) => n >= 10 && n <= 2000);
      const opts = [...new Set(nums.length ? nums : (r.kwh ? [r.kwh] : []))];
      opts.forEach((k) => out.push({ id: `${r.id}@${k}`, r, kwh: k, many: opts.length > 1 }));
    });
    return out.sort((a, b) => d3.ascending(a.r.group, b.r.group) || d3.ascending(a.r.maker + a.r.model, b.r.maker + b.r.model) || a.kwh - b.kwh);
  }
  const pkTypicalV = (kwh) => (kwh < 60 ? 320 : kwh < 150 ? 350 : 614);
  function pkPickModel(id) {
    const m = pkModels().find((x) => x.id === id); if (!m) return;
    const pm = PM(); const ev = (pm.cells || []).find((c) => c.id === 'ev'); const vc = pm.v_cell || 3.2; const vt = pkTypicalV(m.kwh);
    // the biggest EV cell (fewest cells) that builds within 2% of the published pack at a voltage within 20% of the usual for its size
    let best = null;
    [...(ev.ah_options || [])].sort((x, y) => y - x).some((ah) => { const ck = vc * ah / 1000; for (let P = 1; P <= 20; P++) { const S = Math.round(m.kwh / (P * ck)); const V = S * vc; if (S < 1 || V < vt * 0.8 || V > vt * 1.2) continue; if (Math.abs(S * P * ck - m.kwh) / m.kwh <= 0.02) { best = { ah, S, P }; return true; } } return false; });
    const v = best ? Math.round(best.S * vc * 10) / 10 : vt;
    const profile = m.kwh < 150 ? 'light' : 'cv';
    Object.assign(PK, { use: null, model: id, kwh: m.kwh, v, autoV: v, cell: 'ev', ah: best ? best.ah : ev.default_ah, p: best ? best.P : null });
    const keep = { fr_cells: PK.d0.fr_cells, fr_pack: PK.d0.fr_pack };
    PK.d0 = { ...(pm.defaults || {}), ...keep, ...((pm.profiles || {})[profile] || {}) }; PK.d0.bcd_pack = PK.d0.bcd_pack_ev; PK.d = { ...PK.d0 };
    $('#pk-kwh').value = PK.kwh; $('#pk-v').value = PK.v; renderPack();
  }
  function pkModelInfo() {
    const box = $('#pk-model-info'); if (!box) return; box.replaceChildren();
    const m = PK.model && pkModels().find((x) => x.id === PK.model); box.hidden = !m; if (!m) return;
    const r = m.r; const bits = [`published pack ${r.pack_kwh || r.kwh} kWh`]; if (r.chemistry) bits.push(r.chemistry); if (r.cell_supplier) bits.push('cells: ' + r.cell_supplier); if (r.charging) bits.push(r.charging); if (r.range_km) { const rk = String(r.range_km); bits.push('range ' + rk.charAt(0).toLowerCase() + rk.slice(1) + (/\d\+?$/.test(rk) ? ' km' : '')); }
    box.append(el('b', null, `${r.maker} ${r.model}`), document.createTextNode(` (${r.type}): ${bits.join(' · ')}. `), link(r.source, r.url));
    const nb = []; if (PK.kwh === m.kwh && PK.v === PK.autoV) nb.push(`The pack voltage and cell size are not published here, so the calculator picks the biggest EV cell that builds within 2% of ${m.kwh} kWh at a usual voltage for a pack this size (${Math.round(PK.v)} V). Change either above.`);
    if (/NMC/i.test(r.chemistry || '')) nb.push('This model uses NMC cells; the calculator prices LFP cells, so its result is for an LFP pack of the same size.');
    if (nb.length) box.appendChild(el('span', 'pk-model-note', ' ' + nb.join(' ')));
  }
  function pkCellPrice(id) {
    const w = weekly(); const last = w[w.length - 1] || {};
    const card = (k) => (D.latest || []).find((r) => r.id === k) || {};
    if (id === 'evcell') { const e = [...((D.evcells || {}).series || [])].sort((a, b) => d3.ascending(a.date, b.date)).pop() || {}; return { usd: e.usd_kwh, src: e.source, url: e.url, when: e.date ? shortDay(parse(e.date)) : '' }; }
    if (id === 'cell587') { const c = card('cell587'); return { usd: parseFloat(String(c.price || '').replace(/[^0-9.]/g, '')), src: c.source, url: c.url, when: c.asof, old: true }; }
    return { usd: last[id], src: last.source || 'InfoLink', url: last.url, when: last.date ? shortDay(parse(last.date)) : '' };
  }
  function pkCellOf(st) { const c = (PM().cells || []).find((x) => x.id === st.cell) || (PM().cells || [])[0]; return { ...c, ah: c.ah || st.ah, price: pkCellPrice(c.price_src) }; }
  function packCalc(st, cellOverride) {
    const pm = PM(); const vc = pm.v_cell || 3.2; const c = cellOverride || pkCellOf(st);
    const S = Math.max(1, Math.round(st.v / vc)); const cellKwh = vc * c.ah / 1000;
    const P = st.p || Math.max(1, Math.round(st.kwh / (S * cellKwh)));
    const N = S * P; const kwh = N * cellKwh; const d = st.d;
    const raw = [
      ['cells', 'Cells', '--teal', c.price.usd * kwh],
      ['bms', 'Battery management (BMS)', '--indigo', d.bms_fixed + d.bms_ch * S],
      ['hv', 'High-voltage box', '--plum', d.hv],
      ['ic', 'Cell connections', '--orange', d.ic_cell * N],
      ['st', 'Cell holders, frame and insulation', '--slate', d.st_cell * N + d.st_kwh * kwh],
      ['th', 'Liquid cooling', '--blue', d.th_kwh * kwh],
      ['enc', 'Enclosure', '--magenta', d.enc_kwh * kwh + d.enc_pack],
      ['har', 'Wiring', '--chart-muted', d.har_kwh * kwh + d.har_pack],
      ['lab', 'Assembly and test', '--amber', d.lab_cell * N + d.test_pack],
    ];
    const bom = d3.sum(raw, (r) => r[3]);
    const scrap = bom * d.scrap / 100, oh = (bom + scrap) * d.oh / 100, mg = (bom + scrap + oh) * d.margin / 100;
    raw.push(['scrap', 'Scrap', '--rose', scrap], ['oh', 'Overhead and warranty', '--muted', oh], ['mg', 'Pack maker margin', '--green', mg]);
    const total = d3.sum(raw, (r) => r[3]);
    const parts = raw.map(([k, label, color, v]) => ({ k, label, color, v: v / kwh, abs: v }));
    return { S, P, N, kwh, volts: S * vc, cell: c, parts, total, perKwh: total / kwh, cellsPerKwh: c.price.usd, nonCell: (total - c.price.usd * kwh) / kwh };
  }
  function pkIndia(st, r) {
    const d = st.d, fx = ((D.markets || {}).fx || {}).usd_inr || 0, sws = (PM().defaults || {}).sws_pct_of_bcd ?? 10, ins = ((PM().defaults || {}).ins_pct ?? 1.125) / 100;
    const cellsUsd = r.cellsPerKwh; const ncUsd = r.perKwh - cellsUsd;
    const cellCif = cellsUsd * (1 + ins) + d.fr_cells; const cellDuty = cellCif * d.bcd_cells / 100 * (1 + sws / 100);
    const make = cellCif + cellDuty + ncUsd * d.india_nc;
    const packCif = r.perKwh * (1 + ins) + d.fr_pack; const packDuty = packCif * d.bcd_pack / 100 * (1 + sws / 100);
    const buy = packCif + packDuty;
    return { fx, make, buy, cellDuty, packDuty };
  }
  function pkField(spec, hint) {
    const st = PK; const b = st.d0[spec.k];
    const f = el('div', 'field'); const id = 'pk-' + spec.k; const lab = el('label'); lab.htmlFor = id;
    const out = el('output'); out.id = id + '-out';
    const rs = el('button', 'reset-one', '↺'); rs.type = 'button'; rs.title = 'Back to the starting value'; rs.setAttribute('aria-label', 'Reset ' + spec.label);
    rs.addEventListener('click', (e) => { e.preventDefault(); st.d[spec.k] = st.d0[spec.k]; renderPack(); });
    const right = el('span', 'val'); right.append(out, rs); lab.append(el('span', 'nm', spec.label), right);
    const inp = el('input'); inp.type = 'range'; inp.id = id; inp.min = String(Math.min(spec.min, b)); inp.max = String(Math.max(spec.max, b * 1.5)); inp.step = String(spec.step);
    inp.addEventListener('input', () => { st.d[spec.k] = +inp.value; renderPack(); });
    f.append(lab, inp); if (hint) { const h = el('div', 'hint'); if (hint[1]) h.appendChild(link(hint[0], hint[1])); else h.textContent = hint[0]; f.appendChild(h); }
    return f;
  }
  function buildPack() {
    const pm = PM(); const d0 = { ...(pm.defaults || {}) };
    const pr = (pm.presets || []).find((x) => x.id === PK.use) || {};
    Object.assign(d0, (pm.profiles || {})[pr.profile] || {});
    d0.bcd_pack = pr.use === 'ess' ? d0.bcd_pack_ess : d0.bcd_pack_ev;
    const L = D.landed || {}; if ((L.freight_usd_kwh || {}).cells != null) { d0.fr_cells = L.freight_usd_kwh.cells; d0.fr_pack = L.freight_usd_kwh.bess ?? d0.fr_pack; }
    PK.d0 = d0; PK.d = { ...d0 };
    // presets
    const ps = $('#pk-use'); ps.replaceChildren();
    (pm.presets || []).forEach((x) => { const b = el('button', null, x.label); b.type = 'button'; b.dataset.id = x.id; b.addEventListener('click', () => pkPreset(x.id)); ps.appendChild(b); });
    const ms = $('#pk-model'); ms.replaceChildren(); const o0 = el('option', null, 'Choose a model, or use the settings below'); o0.value = ''; ms.appendChild(o0);
    const grp = {}; pkModels().forEach((m) => { const g = m.r.group === 'Bus' ? 'Electric buses' : 'Electric trucks'; if (!grp[g]) { grp[g] = el('optgroup'); grp[g].label = g; ms.appendChild(grp[g]); } const o = el('option', null, `${m.r.maker} ${m.r.model} · ${m.kwh} kWh`); o.value = m.id; grp[g].appendChild(o); });
    ms.addEventListener('change', () => { if (ms.value) pkPickModel(ms.value); else { PK.model = null; renderPack(); } });
    const cs = $('#pk-cell'); cs.replaceChildren();
    (pm.cells || []).forEach((c) => { const o = el('option', null, c.ah ? c.label : c.label + ' (pick the size)'); o.value = c.id; cs.appendChild(o); });
    cs.addEventListener('change', () => { PK.cell = cs.value; PK.p = null; renderPack(); });
    ['#pk-kwh', '#pk-v'].forEach((q) => $(q).addEventListener('change', () => { if (PK.model) { PK.model = null; renderPack(); } }));
    const as = $('#pk-ah'); as.addEventListener('change', () => { PK.ah = +as.value; PK.p = null; renderPack(); });
    $('#pk-kwh').addEventListener('input', (e) => { const v = +e.target.value; if (v > 0) { PK.kwh = v; PK.p = null; renderPack(); } });
    $('#pk-v').addEventListener('input', (e) => { const v = +e.target.value; if (v >= 12) { PK.v = v; PK.p = null; renderPack(); } });
    $('#pk-pdown').addEventListener('click', () => { PK.p = Math.max(1, (PK.lastP || 1) - 1); renderPack(); });
    $('#pk-pup').addEventListener('click', () => { PK.p = (PK.lastP || 1) + 1; renderPack(); });
    $('#pk-india').addEventListener('change', (e) => { PK.india = e.target.checked; renderPack(); });
    $('#pk-reset').addEventListener('click', () => { PK.d = { ...PK.d0 }; renderPack(); });
    // sliders
    const box = $('#pk-inputs'); box.replaceChildren(); let g = '';
    PK_SPECS.forEach((sp) => { if (sp.g !== g) { g = sp.g; box.appendChild(el('h3', 'grp', g)); } box.appendChild(pkField(sp)); });
    const du = pm.duty || {};
    const ib = $('#pk-india-in'); ib.replaceChildren();
    const lh = ((D.landed || {}).freight_usd_kwh || {});
    const hints = { fr_cells: [`About US$1/kWh by sea from China (${lh.source || 'freight guide'}); add your own quote`, lh.url], fr_pack: ['Add your own quote; packs ship as Class 9 dangerous goods', null], bcd_cells: [du.cells_source || 'Customs notification', du.cells_url], bcd_pack: [du.packs_source || 'Customs notification', du.packs_url], india_nc: ['1.00 = the same as the China values above. Change it if Indian-made parts cost more or less.', null] };
    PK_INDIA.forEach((sp) => ib.appendChild(pkField(sp, hints[sp.k])));
    // method and benchmarks
    const ul = $('#pk-method'); ul.replaceChildren();
    const li0 = el('li'); li0.append(el('b', null, 'Formula. '), document.createTextNode(`Cells in series = voltage ÷ ${pm.v_cell || 3.2} V; cells in parallel = the number that gets closest to the energy you asked for. Pack price = cells + parts + assembly, then scrap, overhead and margin as percentages. Cell prices are China market prices excluding VAT, as elsewhere on the site.`)); ul.appendChild(li0);
    const li1 = el('li'); li1.append(el('b', null, 'Starting values. '), document.createTextNode([pm.default_note, pm.profile_note, pm.preset_note].filter(Boolean).join(' '))); ul.appendChild(li1);
    (pm.notes || []).forEach((n) => { const li = el('li'); li.append(el('b', null, n.what + '. '), document.createTextNode(n.text + ' ')); if (n.url) li.appendChild(link(n.source, n.url)); ul.appendChild(li); });
    const evc = (pm.cells || []).find((c) => c.id === 'ev'); if (evc && evc.note) { const li = el('li'); li.append(el('b', null, 'EV cell sizes. '), document.createTextNode(evc.note)); ul.appendChild(li); }
    const li2 = el('li'); li2.append(el('b', null, 'Indian customs duty. '), document.createTextNode(du.cells_text + ' ' + du.packs_text + ' '), link(du.cells_source, du.cells_url), document.createTextNode(' · '), link(du.cells_source2, du.cells_url2), document.createTextNode(' · '), link(du.packs_source2, du.packs_url2)); ul.appendChild(li2);
    const bt = $('#pk-bench'); bt.replaceChildren();
    const hd = el('tr'); ['Published pack price', 'US$/kWh', 'Source'].forEach((h) => hd.appendChild(el('th', null, h))); const th = el('thead'); th.appendChild(hd); bt.appendChild(th);
    const tb = el('tbody'); (pm.benchmarks || []).forEach((r) => { const tr = el('tr'); const s2 = el('td'); s2.appendChild(link(r.source, r.url)); tr.append(el('td', null, r.what), el('td', 'num', fmtUsd0(r.usd)), s2); tb.appendChild(tr); }); bt.appendChild(tb);
    PK.built = true;
  }
  function pkPreset(id) {
    const x = (PM().presets || []).find((p) => p.id === id); if (!x) return;
    Object.assign(PK, { use: id, model: null, kwh: x.kwh, v: x.v, cell: x.cell, ah: x.ah || PK.ah, p: null });
    const pm = PM(); const keep = { fr_cells: PK.d0.fr_cells, fr_pack: PK.d0.fr_pack };
    PK.d0 = { ...(pm.defaults || {}), ...keep, ...((pm.profiles || {})[x.profile] || {}) };
    PK.d0.bcd_pack = x.use === 'ess' ? PK.d0.bcd_pack_ess : PK.d0.bcd_pack_ev; PK.d = { ...PK.d0 };
    $('#pk-kwh').value = PK.kwh; $('#pk-v').value = PK.v; renderPack();
  }
  function renderPack() {
    const pm = PM(); if (!pm.cells || !$('#pk-kpis')) return;
    if (!PK.built) buildPack();
    const st = PK; const cell = (pm.cells || []).find((c) => c.id === st.cell) || pm.cells[0];
    $$('#pk-use button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.use)));
    $('#pk-cell').value = st.cell; $('#pk-model').value = st.model || ''; pkModelInfo();
    const as = $('#pk-ah'); const ahWrap = $('#pk-ah-wrap');
    if (cell.ah_options) { ahWrap.hidden = false; if (!cell.ah_options.includes(st.ah)) st.ah = cell.default_ah; as.replaceChildren(); cell.ah_options.forEach((a) => { const o = el('option', null, a + ' Ah'); o.value = a; as.appendChild(o); }); as.value = st.ah; } else ahWrap.hidden = true;
    if (+$('#pk-kwh').value !== st.kwh) $('#pk-kwh').value = st.kwh; if (+$('#pk-v').value !== st.v) $('#pk-v').value = st.v;
    [...PK_SPECS, ...PK_INDIA].forEach((sp) => { const inp = $('#pk-' + sp.k); if (!inp) return; inp.value = st.d[sp.k]; $('#pk-' + sp.k + '-out').textContent = sp.f(st.d[sp.k]); inp.closest('.field').classList.toggle('changed', Math.abs(st.d[sp.k] - st.d0[sp.k]) > 1e-9); });
    const r = packCalc(st); st.lastP = r.P;
    // configuration line
    const cfg = $('#pk-config'); cfg.replaceChildren();
    const far = Math.abs(r.kwh / st.kwh - 1) > 0.08;
    cfg.append(el('b', null, `${r.S} cells in series × ${r.P} in parallel = ${d3.format(',')(r.N)} cells of ${r.cell.ah} Ah`), document.createTextNode(` · ${Math.round(r.volts)} V nominal · ${d3.format(',.1f')(r.kwh)} kWh`));
    if (far) cfg.appendChild(el('span', 'warn-note', ` Closest build to the ${st.kwh} kWh you asked for; change the voltage, the cell size or the cells in parallel to get nearer.`));
    // KPIs
    const kp = $('#pk-kpis'); kp.replaceChildren(); const fx = ((D.markets || {}).fx || {}).usd_inr || 0;
    const cp = r.cell.price;
    kpi(kp, 'Pack price, China-built', perK(r.perKwh), [`Cells ${fmtUsd1(r.cellsPerKwh)} + the rest ${fmtUsd1(r.nonCell)} per kWh`, null], 'main');
    kpi(kp, `Whole pack, ${d3.format(',.0f')(r.kwh)} kWh`, (r.total >= 1e5 ? d3.format('$,.0f')(r.total / 1000) + 'k' : d3.format('$,.0f')(r.total)), [fx ? `≈ ₹${(r.total * fx / 1e5).toFixed(1)} lakh at ₹${fx.toFixed(2)} per US$` : '', null]);
    kpi(kp, 'Cells as a share of the price', Math.round(r.cellsPerKwh / r.perKwh * 100) + '%', [`${r.cell.label.replace(/ cell$/, '')}${r.cell.ah_options ? ' ' + r.cell.ah + ' Ah' : ''} at ${fmtUsd1(cp.usd)}/kWh (${cp.src}, ${cp.when})${cp.old ? ', an older tender price' : ''}`, null]);
    stackBar($('#pk-stack'), r.parts, r.perKwh); legendList($('#pk-legend'), r.parts, r.perKwh);
    // same pack, other cells
    const rows = [];
    (pm.cells || []).forEach((c) => {
      const sizes = c.ah_options || [c.ah];
      sizes.forEach((ah) => {
        const cc = { ...c, ah, price: pkCellPrice(c.price_src) }; if (!(cc.price.usd > 0)) return;
        const rr = packCalc({ ...st, p: null }, cc);
        rows.push({ lab: `${c.ah_options ? 'EV' : 'Storage'} ${ah} Ah · ${d3.format(',')(rr.N)} cells`, v: rr.perKwh, rr, now: c.id === st.cell && ah === r.cell.ah, ev: !!c.ah_options });
      });
    });
    const hb = $('#pk-compare');
    hBars(hb, rows, { label: 'lab', value: 'v', fmt: (v) => perK(v), color: (x) => css(x.now ? '--accent' : x.ev ? '--teal' : '--slate'),
      tip: (t, x) => { tipRow(t, css('--teal'), 'Cells', perK(x.rr.cellsPerKwh)); tipRow(t, css('--plum'), 'Everything else', perK(x.rr.nonCell)); tipNote(t, `${x.rr.S}S × ${x.rr.P}P, ${d3.format(',.0f')(x.rr.kwh)} kWh built`); } });
    const evRows = rows.filter((x) => x.ev); const lo = d3.least(evRows, (x) => x.v), hi = d3.greatest(evRows, (x) => x.v);
    $('#pk-compare-sub').textContent = lo && hi ? `With EV cells at one price, going from ${hi.rr.cell.ah} Ah to ${lo.rr.cell.ah} Ah cells changes the pack by ${fmtSigned(lo.v - hi.v)}/kWh, because the pack needs ${d3.format(',')(hi.rr.N - lo.rr.N)} fewer cells (${d3.format(',')(hi.rr.N)} → ${d3.format(',')(lo.rr.N)}). Storage cells use their own market prices. Energy built differs a little between sizes; hover a bar for the build.` : '';
    // India
    const ibx = $('#pk-india-out'); ibx.replaceChildren(); $('#pk-india-box').hidden = !st.india; $('#pk-india').checked = st.india;
    if (st.india && fx) {
      const ind = pkIndia(st, r); const L = (v) => `₹${d3.format(',')(Math.round(v * fx))}/kWh`;
      const ik = el('div', 'kpis'); ibx.appendChild(ik);
      kpi(ik, 'Assemble in India with imported cells', L(ind.make), [`₹${(ind.make * r.kwh * fx / 1e5).toFixed(1)} lakh for this pack · cell duty ${perK(ind.cellDuty)}`, null], 'main');
      kpi(ik, 'Import the finished pack', L(ind.buy), [`₹${(ind.buy * r.kwh * fx / 1e5).toFixed(1)} lakh for this pack · duty ${perK(ind.packDuty)}`, null]);
      const gap = ind.buy - ind.make; kpi(ik, 'Assembling locally saves', (gap >= 0 ? '' : '−') + L(Math.abs(gap)), [gap >= 0 ? 'mostly the lower duty on cells than on packs' : 'at these inputs importing the pack is cheaper', null]);
      ibx.appendChild(el('p', 'sub', 'Before GST, which is usually credited. Insurance at 1.125% of the China price, as Indian customs assumes. Rupees at the ECB rate.'));
    }
  }
  // ---------- Stocks: battery makers' share prices (data/stocks.json, weekdays) and why they moved (data/stocknotes.json, by hand) ----------
  const STK = { per: 'chg_ytd', period: 365, area: '', allEv: false, cmp: null, cmpFor: null, avg: true, mode: 'usd' };
  const STK_COLOR = { 'catl-a': '--teal', 'catl-h': '--teal', 'byd-a': '--indigo', 'byd-h': '--indigo', calb: '--orange', eve: '--plum', lges: '--rose', sdi: '--amber', skinno: '--green', gotion: '--blue', rept: '--magenta', sunwoda: '--slate', farasis: '--chart-muted', greatpower: '--l5' };
  const stkColor = (r) => STK_COLOR[r.id] || '--slate';
  const STK_PER_WORD = { chg_1d: 'today', chg_1w: 'this week', chg_1m: 'over the past month', chg_ytd: 'this year', chg_1y: 'over the past year' };
  const STK_AREA = { China: 'Chinese makers', Korea: 'Korean makers' };
  const stkKey = (r) => r.pair || r.id;
  const stkNotes = () => D.stocknotes || { companies: {}, events: [], themes: [] };
  const stkCountry = (r) => (r.market === 'Korea' ? 'Korea' : 'China');
  const stkMain = (rows) => rows.filter((r) => !(r.pair && r.market === 'Hong Kong')); // one row per company (the Shenzhen line for CATL and BYD)
  const stkPlace = (r) => (r.market === 'Korea' ? 'Seoul' : r.market === 'Hong Kong' ? 'Hong Kong' : /Shanghai/.test(r.listing || '') ? 'Shanghai' : 'Shenzhen');
  const stkUsd = (r) => (r.close_usd == null ? '–' : r.close_usd >= 100 ? '$' + d3.format(',.0f')(r.close_usd) : '$' + r.close_usd.toFixed(2));
  const stkPct = (v, dp) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(dp == null ? (Math.abs(v) < 10 ? 1 : 0) : dp) + '%');
  const stkTone = (v) => (v == null ? 'flat' : v > 0.05 ? 'pos' : v < -0.05 ? 'neg' : 'flat');
  const stkDay = d3.utcFormat('%-d %b %Y');
  const stkCoParam = () => new URLSearchParams(location.hash.split('?')[1] || '').get('co');
  function stkOpen(k) { // a real history step, so Back returns to the list
    const h = '#stocks' + (k ? '?co=' + k : '');
    try { if (location.hash !== h) { history.replaceState({ ...(history.state || {}), y: window.scrollY }, ''); history.pushState({ y: 0 }, '', h); } } catch (e) { /* ignore */ }
    NAV.cur = location.hash.slice(1); renderStocks();
    const t = k ? $('#stk-detail') : $('#page-stocks');
    if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'start', behavior: 'auto' }));
  }
  function stkSeries(r, start) { return (r.series || []).map(([d, v]) => [parse(d), v]).filter((p) => !start || p[0] >= start); }
  function stkRebase(pts) { const b = pts.length ? pts[0][1] : null; return b ? pts.map((p) => [p[0], (p[1] / b - 1) * 100]) : []; } // % change since the first day
  function stkSeriesUsd(r, start) { // US$ at each day's ECB rate (series_usd); falls back to today's rate
    if (r.series_usd && r.series_usd.length) return r.series_usd.map(([d, v]) => [parse(d), v]).filter((p) => !start || p[0] >= start);
    const k = r.close_usd && r.close ? r.close_usd / r.close : null; return k ? stkSeries(r, start).map((p) => [p[0], p[1] * k]) : [];
  }
  const stkUsdV = (v) => (v >= 100 ? '$' + d3.format(',.0f')(v) : '$' + v.toFixed(2));
  function stkAvg(rows, start) { // equal-weight average as a chained index (% change): each day the mean of the makers' moves; makers listed later join when they start trading
    const ls = rows.map((r) => stkSeries(r, start)).filter((l) => l.length > 1); if (!ls.length) return [];
    const ts = [...new Set(ls.flatMap((l) => l.map((p) => +p[0])))].sort((a, b) => a - b);
    const at = ls.map(() => 0), last = ls.map(() => null); let idx = 0; const out = [];
    ts.forEach((t) => {
      const rets = [];
      ls.forEach((l, i) => { let v = last[i]; while (at[i] < l.length && +l[at[i]][0] <= t) { v = l[at[i]][1]; at[i] += 1; } if (last[i] != null && v != null) rets.push(v / last[i] - 1); last[i] = v; });
      if (out.length && rets.length) idx = ((1 + idx / 100) * (1 + d3.mean(rets)) - 1) * 100;
      out.push([new Date(t), idx]);
    });
    return out;
  }
  function stkLongRows(rows) { // weekly five-year history (data/stocks5y.json) in place of the daily year
    const L = new Map(((D.stocks5y || {}).rows || []).map((x) => [x.id, x]));
    return rows.map((r) => { const x = L.get(r.id); if (!x || !(x.w || []).length) return r; return { ...r, first: x.first, series: x.w.map((p) => [p[0], p[1]]), series_usd: x.w.filter((p) => p[2] != null).map((p) => [p[0], p[2]]) }; });
  }
  function stkMoveOn(r, date) { // the share's move on (or the first trading day after) a date
    const s = r.series || []; const i = s.findIndex(([d]) => d >= date); if (i < 1) return null;
    return { d: s[i][0], v: (s[i][1] / s[i - 1][1] - 1) * 100 };
  }
  // ----- the overview -----
  function stkRank(rows) {
    const k = STK.per; const rs = stkMain(rows).filter((r) => r[k] != null).sort((a, b) => b[k] - a[k]);
    const box = $('#stk-rank'); box.replaceChildren();
    const mn = Math.min(0, d3.min(rs, (r) => r[k])), mx = Math.max(0, d3.max(rs, (r) => r[k])), span = mx - mn || 1, zero = (-mn / span) * 100;
    rs.forEach((r) => {
      const b = el('button', 'stk-row'); b.type = 'button';
      const nm = el('span', 'stk-rn'); nm.append(el('b', null, r.name), el('span', 'stk-rm', stkPlace(r) + (r.pair ? ' and Hong Kong' : '')), el('span', 'stk-rp2', stkUsd(r)));
      const tr = el('span', 'stk-rt'); const z = el('span', 'stk-zero'); z.style.left = zero + '%';
      const bar = el('i', r[k] >= 0 ? 'up' : 'dn'); const w = (Math.abs(r[k]) / span) * 100; bar.style.left = (r[k] >= 0 ? zero : zero - w) + '%'; bar.style.width = Math.max(w, 0.8) + '%'; tr.append(z, bar);
      const v = el('span', 'stk-rv ' + stkTone(r[k]), stkPct(r[k]));
      const go_ = el('span', 'stk-go', '›'); go_.setAttribute('aria-hidden', 'true');
      b.append(nm, tr, v, el('span', 'stk-rp', stkUsd(r)), go_);
      b.title = `${r.name}: ${stkPct(r[k])} ${STK_PER_WORD[k]}, share price ${stkUsd(r)}. Open the company view`;
      b.addEventListener('click', () => stkOpen(stkKey(r)));
      box.appendChild(b);
    });
    // one sentence and the two country averages
    const word = STK_PER_WORD[k], dn = rs.filter((r) => r[k] < -0.05), up = rs.filter((r) => r[k] > 0.05), med = d3.median(rs, (r) => r[k]);
    let s;
    if (!up.length) s = `All ${rs.length} makers are down ${word}; the middle one by ${stkPct(-med).replace('+', '')}.`;
    else if (!dn.length) s = `All ${rs.length} makers are up ${word}; the middle one by ${stkPct(med).replace('+', '')}.`;
    else {
      s = `${dn.length} of ${rs.length} makers are down ${word}; the middle one is ${med >= 0 ? 'up' : 'down'} ${stkPct(Math.abs(med)).replace('+', '')}.`;
      if (up.length <= 2) s += ` Only ${up.map((r) => `${r.name} (${stkPct(r[k])})`).join(' and ')} ${up.length > 1 ? 'are' : 'is'} up.`;
    }
    $('#stk-summary').textContent = s;
    const ar = $('#stk-areas'); ar.replaceChildren();
    ['China', 'Korea'].forEach((c) => { const g = rs.filter((r) => stkCountry(r) === c); if (!g.length) return; const m = d3.mean(g, (r) => r[k]); const p = el('span', 'stk-area'); p.append(el('span', null, `${STK_AREA[c]}, average ${word}`), el('b', stkTone(m), stkPct(m))); ar.appendChild(p); });
  }
  function stkLines(box, lines, o = {}) { // lines as % change (o.usd: US$ prices): [{label, color, pts, w, dash, faint}]; o.markers: [{t, line, n, title, onClick}]
    box.replaceChildren(); lines = lines.filter((l) => l.pts.length > 1);
    if (!lines.length) { box.appendChild(el('p', 'sub', o.empty || 'Pick at least one line above.')); return; }
    const W = box.clientWidth || 800, H = o.h || 300, narrow = W < 600;
    const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', (o.markers || []).length ? 'group' : 'img').attr('aria-label', o.aria || 'Change in share prices');
    const vf = o.usd ? stkUsdV : (v) => stkPct(v);
    const all = lines.flatMap((l) => l.pts.map((p) => p[1]));
    const [lo, hi] = d3.extent(all); const pad = (hi - lo) * 0.08 || 1;
    const y = d3.scaleLinear(o.usd ? [Math.max(0, lo - pad), hi + pad] : [Math.min(-8, lo), Math.max(8, hi)], [H - 28, 16]).nice();
    const tf = o.usd ? (v) => (hi < 10 ? '$' + v.toFixed(v % 1 ? 1 : 0) : '$' + d3.format(',')(v)) : (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%';
    const ticks = y.ticks(5); const left = measure(svg, ticks.map(tf)) + 12;
    const right = narrow ? (o.usd ? 58 : 46) : Math.min(220, measure(svg, lines.map((l) => l.label + (o.usd ? ' $1,000' : ' +100%'))) + 16);
    const start = d3.min(lines, (l) => l.pts[0][0]), end = d3.max(lines, (l) => l.pts[l.pts.length - 1][0]);
    const x = d3.scaleUtc([start, end], [left, W - right]);
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).tickValues(ticks).tickFormat(tf).tickSize(-(W - left - right))).call(axisStyle);
    const nt = narrow ? 3 : 6, days = (end - start) / 864e5;
    svg.append('g').attr('transform', `translate(0,${H - 28})`).call(d3.axisBottom(x).tickValues(d3.range(nt).map((i) => new Date(+start + ((end - start) * (i + 0.5)) / nt))).tickFormat(d3.utcFormat(days > 100 ? '%b %Y' : '%-d %b')).tickSize(0).tickPadding(10)).call(axisStyle);
    if (!o.usd) svg.append('line').attr('x1', left).attr('x2', W - right).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', css('--axis')).attr('stroke-dasharray', '4 4');
    const ln = d3.line().x((p) => x(p[0])).y((p) => y(p[1]));
    lines.forEach((l) => svg.append('path').attr('d', ln(l.pts)).attr('fill', 'none').attr('stroke', css(l.color)).attr('stroke-width', l.w || 2).attr('stroke-dasharray', l.dash || null).attr('opacity', l.faint ? 0.6 : 1).attr('stroke-linejoin', 'round'));
    const labs = lines.map((l) => ({ l, v: l.pts[l.pts.length - 1][1] })).map((a) => ({ ...a, y: y(a.v) })).sort((a, b) => a.y - b.y);
    labs.forEach((a, i) => { if (i && a.y - labs[i - 1].y < 14) a.y = labs[i - 1].y + 14; });
    labs.forEach((a) => svg.append('text').attr('x', W - right + 6).attr('y', a.y + 4).attr('font-size', 12).attr('font-weight', 600).attr('fill', css(a.l.color)).text(`${narrow ? '' : a.l.label + ' '}${o.usd ? stkUsdV(a.v) : stkPct(a.v, 0)}`));
    const rule = svg.append('line').attr('y1', 16).attr('y2', H - 28).attr('stroke', css('--axis')).attr('opacity', 0);
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', W - left - right).attr('height', H - 28).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => { const [mx] = d3.pointer(ev); const d = x.invert(mx); rule.attr('x1', mx).attr('x2', mx).attr('opacity', 1);
        showTip(ev, (t) => { tipNote(t, stkDay(d)); lines.map((l) => { const i = Math.max(0, d3.bisector((p) => p[0]).right(l.pts, d) - 1); return [l, l.pts[i][1]]; }).sort((a, b) => b[1] - a[1]).forEach(([l, v]) => tipRow(t, css(l.color), l.label, vf(v))); if (o.tipExtra) o.tipExtra(t, d); }); })
      .on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hideTip(); }));
    const placed = []; // numbered dots that would touch are moved apart, with a short line back to their day
    (o.markers || []).forEach((m) => {
      const l = lines[m.line || 0]; if (!l || m.t < start || m.t > end) return;
      const i = d3.bisector((p) => p[0]).left(l.pts, m.t); const p = l.pts[Math.min(i, l.pts.length - 1)]; if (!p) return;
      const px = x(p[0]), py0 = y(p[1]); let py = py0, step = -21, tries = 0;
      while (placed.some(([qx, qy]) => Math.hypot(qx - px, qy - py) < 20) && tries++ < 6) { py = py0 + step * Math.ceil(tries / 2) * (tries % 2 ? 1 : -1); }
      placed.push([px, py]);
      if (py !== py0) svg.append('line').attr('x1', px).attr('x2', px).attr('y1', py0).attr('y2', py).attr('stroke', css(l.color)).attr('stroke-width', 1.2).attr('opacity', 0.7);
      const g = svg.append('g').attr('class', 'stk-mk').attr('transform', `translate(${px},${py})`).attr('tabindex', 0).attr('role', 'button').attr('aria-label', `${m.n}. ${m.title}, ${stkDay(m.t)}`);
      g.append('circle').attr('r', 9).attr('fill', css('--panel')).attr('stroke', css(l.color)).attr('stroke-width', 2);
      g.append('text').attr('text-anchor', 'middle').attr('dy', 3.6).attr('font-size', 10).attr('font-weight', 700).attr('fill', css('--fg')).text(m.n);
      const tip = (ev) => showTip(ev, (t) => { tipNote(t, stkDay(m.t)); t.appendChild(el('div', 'row', `${m.n}. ${m.title}`)); if (m.move) tipRow(t, null, 'Shares that day', m.move); });
      g.on('pointerenter', tip).on('pointerleave', onLeave(hideTip)).on('focus', (ev) => { const b = ev.target.getBoundingClientRect(); showTip({ clientX: b.x + 9, clientY: b.y, pageX: b.x + 9 + window.scrollX, pageY: b.y + window.scrollY }, (t) => { tipNote(t, stkDay(m.t)); t.appendChild(el('div', 'row', `${m.n}. ${m.title}`)); }); }).on('blur', hideTip)
        .on('click', () => { hideTip(); if (m.onClick) m.onClick(); }).on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); if (m.onClick) m.onClick(); } });
    });
  }
  function stkFlash(id) { const t = document.getElementById(id); if (!t) return; t.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1800); }
  function stkEvItem(e, n, idp, opts = {}) {
    const li = el('li', 'stk-ev'); li.id = `${idp}-${n || e.date}`;
    li.appendChild(el('span', 'stk-evn' + (n ? '' : ' none'), n ? String(n) : ''));
    const c = el('div'); const meta = el('div', 'stk-evd', stkDay(parse(e.date)));
    if (opts.move) { meta.append(document.createTextNode(' · shares '), el('b', stkTone(opts.move.v), stkPct(opts.move.v)), document.createTextNode(opts.moveWhere ? ` (${opts.moveWhere})` : '')); }
    const ttl = link(e.title, e.url); ttl.className = 'stk-evt'; ttl.title = `Open the article on ${e.source}`; ttl.appendChild(el('span', 'stk-ext', ' ↗'));
    c.append(meta, ttl, el('p', null, e.text));
    const ft = el('div', 'stk-evf');
    if (!opts.hideCos) { const names = stkNotes().companies; (e.cos || []).forEach((k) => { if (!names[k]) return; const b = el('button', 'stk-chip', names[k].name); b.type = 'button'; b.addEventListener('click', () => stkOpen(k)); ft.appendChild(b); }); }
    const src = el('span', 'stk-src'); src.append(document.createTextNode('Source: '), link(e.source, e.url)); (e.more || []).forEach((m) => src.append(document.createTextNode(', '), link(m.source, m.url))); ft.appendChild(src);
    c.appendChild(ft); li.appendChild(c); return li;
  }
  function stkStory(rows) {
    const N = stkNotes(); const end = d3.max(rows, (r) => parse(r.date)); const start = d3.utcDay.offset(end, -365);
    const main = stkMain(rows);
    const lines = ['China', 'Korea'].map((c) => ({ c, label: STK_AREA[c], color: c === 'China' ? '--bad' : '--blue', w: 2.4, pts: stkAvg(main.filter((r) => stkCountry(r) === c), start) }));
    const sector = N.events.filter((e) => e.scope === 'china' || e.scope === 'korea').sort((a, b) => a.date.localeCompare(b.date));
    const num = new Map(sector.map((e, i) => [e, i + 1]));
    stkLines($('#stk-story'), lines, { h: 320, aria: 'Average change in the share prices of Chinese and Korean battery makers over the past year',
      markers: sector.map((e) => ({ t: parse(e.date), line: e.scope === 'korea' ? 1 : 0, n: num.get(e), title: e.title, onClick: () => { if (STK.area && STK.area !== (e.scope === 'korea' ? 'Korea' : 'China')) STK.area = ''; STK.allEv = true; stkEvents(rows); stkFlash(`stk-sev-${num.get(e)}`); } })) });
    STK.num = num; stkEvents(rows);
  }
  function stkEvents(rows) {
    const N = stkNotes(); const names = N.companies; const ol = $('#stk-events'); ol.replaceChildren();
    const inArea = (e) => !STK.area || (e.scope === 'korea' ? 'Korea' : e.scope === 'china' ? 'China' : (names[(e.cos || [])[0]] || {}).country) === STK.area;
    const evs = N.events.filter(inArea).sort((a, b) => b.date.localeCompare(a.date));
    const shown = STK.allEv ? evs : evs.slice(0, 6);
    shown.forEach((e) => ol.appendChild(stkEvItem(e, (STK.num || new Map()).get(e), 'stk-sev')));
    const more = $('#stk-more-ev'); more.hidden = evs.length <= 6; more.textContent = STK.allEv ? 'Show fewer' : `Show all ${evs.length} events`;
    $$('#stk-area button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.a || '') === STK.area)));
  }
  function stkThemes() {
    const box = $('#stk-themes'); box.replaceChildren();
    stkNotes().themes.forEach((t) => {
      const c = el('article', 'stk-theme ' + (t.tone || 'mixed'));
      const h = el('h3'); h.append(el('span', 'stk-tone', t.tone === 'up' ? '▲' : t.tone === 'down' ? '▼' : '◆'), document.createTextNode(t.title));
      const ft = el('div', 'stk-src'); ft.append(document.createTextNode('Sources: ')); (t.sources || []).forEach((s, i) => { if (i) ft.append(document.createTextNode(', ')); ft.append(link(s.source, s.url)); });
      c.append(h, el('p', null, t.what), el('p', 'stk-eff', t.effect), ft); box.appendChild(c);
    });
  }
  function stkChgTd(v) { const td = el('td', 'num stk-chg ' + stkTone(v)); td.textContent = v == null ? '–' : (v > 0.05 ? '▲ ' : v < -0.05 ? '▼ ' : '') + stkPct(v, 1); return td; }
  function stkSpark(r) {
    const W = 120, H = 30; const pts = stkSeries(r);
    const svg = d3.create('svg').attr('class', 'stk-spark').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('aria-hidden', 'true');
    if (pts.length < 2) return svg.node();
    const x = d3.scaleTime(d3.extent(pts, (p) => p[0]), [1, W - 1]); const y = d3.scaleLinear(d3.extent(pts, (p) => p[1]), [H - 3, 3]);
    svg.append('path').attr('d', d3.line().x((p) => x(p[0])).y((p) => y(p[1]))(pts)).attr('fill', 'none').attr('stroke', css(pts[pts.length - 1][1] >= pts[0][1] ? '--ok' : '--bad')).attr('stroke-width', 1.5);
    return svg.node();
  }
  function stkRangeEl(r, tag = 'td') {
    const td = el(tag, 'stk-range');
    if (r.hi52 == null || r.lo52 == null || r.hi52 <= r.lo52) { td.textContent = '–'; return td; }
    const pos = Math.max(0, Math.min(1, (r.close - r.lo52) / (r.hi52 - r.lo52)));
    const bar = el('span', 'stk-rbar'); const dot = el('i'); dot.style.left = pos * 100 + '%'; bar.appendChild(dot);
    td.append(bar, el('span', 'stk-rlab', pos >= 0.95 ? 'near the 1-year high' : pos <= 0.05 ? 'near the 1-year low' : `${Math.round(pos * 100)}% of the way from the 1-year low to the high`));
    return td;
  }
  function stkTable(rows, latest) {
    const box = $('#stk-table'); box.replaceChildren();
    const t = el('table', 'rtable stk-t'); const th = el('thead'); const hr = el('tr');
    [['Company', ''], ['Price, US$', 'num'], ['Day', 'num'], ['Week', 'num'], ['Month', 'num'], ['This year', 'num'], ['1 year', 'num'], ['1-year range', ''], ['Last 12 months', '']].forEach(([h, c]) => hr.appendChild(el('th', c, h)));
    th.appendChild(hr); t.appendChild(th); const tb = el('tbody'); t.appendChild(tb);
    [['China', 'Shenzhen and Shanghai (A-shares)'], ['Hong Kong', 'Hong Kong'], ['Korea', 'Seoul']].forEach(([m, lab]) => {
      const rs = rows.filter((r) => r.market === m); if (!rs.length) return;
      const g = el('tr', 'stk-grp'); const gc = el('td', null, lab); gc.colSpan = 9; g.appendChild(gc); tb.appendChild(g);
      rs.forEach((r) => {
        const tr = el('tr', 'stk-tr'); const nm = el('td', 'stk-name');
        const b = el('button', 'stk-link', r.name); b.type = 'button'; b.addEventListener('click', () => stkOpen(stkKey(r)));
        nm.append(b, el('span', 'stk-tk', `${r.listing} · ${r.ticker.replace(/\.(SZ|SS|HK|KS)$/, '')}`));
        if (r.stale || r.date < latest) nm.appendChild(el('span', 'stk-note', `Last price ${shortDay(parse(r.date))}`));
        const sp = el('td', 'stk-sp'); sp.appendChild(stkSpark(r));
        tr.append(nm, el('td', 'num strong', stkUsd(r)), stkChgTd(r.chg_1d), stkChgTd(r.chg_1w), stkChgTd(r.chg_1m), stkChgTd(r.chg_ytd), stkChgTd(r.chg_1y), stkRangeEl(r), sp);
        tb.appendChild(tr);
      });
    });
    const wrap = el('div', 'table-wrap'); wrap.appendChild(t); box.appendChild(wrap);
  }
  // ----- one company -----
  function stkDetail(k, rows) {
    const N = stkNotes(); const co = N.companies[k] || {}; const rs = rows.filter((r) => stkKey(r) === k);
    const box = $('#stk-detail'); box.replaceChildren();
    const back = el('button', 'stk-back', '← All battery makers'); back.type = 'button'; back.addEventListener('click', () => stkOpen(null));
    if (!rs.length) { box.append(back, el('p', 'sub', 'That company is not in the share price list.')); return; }
    const main = rs.find((r) => r.market !== 'Hong Kong') || rs[0], h = rs.find((r) => r !== main) || null;
    const country = stkCountry(main);
    // header
    const head = el('div', 'panel stk-head'); head.style.setProperty('--sec', `var(${stkColor(main)})`);
    const l = el('div', 'stk-hl'); l.append(back, el('h2', null, co.name || main.name), el('p', 'stk-what', co.what || ''));
    const tags = el('div', 'stk-tags'); rs.forEach((r) => tags.appendChild(el('span', 'stk-tag', `${stkPlace(r)} · ${r.ticker.replace(/\.(SZ|SS|HK|KS)$/, '')}`))); l.appendChild(tags);
    const rgt = el('div', 'stk-hr');
    rs.forEach((r) => { const p = el('div', 'stk-px'); p.append(el('span', 'stk-pxl', h ? `${stkPlace(r)} share` : 'Share price'), el('b', null, stkUsd(r)), el('span', 'stk-pxd ' + stkTone(r.chg_1d), `${stkPct(r.chg_1d, 1)} on ${shortDay(parse(r.date))}`)); rgt.appendChild(p); });
    head.append(l, rgt);
    const stats = el('div', 'stk-stats');
    [['Week', 'chg_1w'], ['Month', 'chg_1m'], ['This year', 'chg_ytd'], ['1 year', 'chg_1y']].forEach(([lab, f]) => { const s = el('span', 'stk-stat'); s.append(el('span', null, lab), el('b', stkTone(main[f]), stkPct(main[f]))); stats.appendChild(s); });
    const rg = el('span', 'stk-stat wide'); rg.append(el('span', null, '1-year range'), stkRangeEl(main, 'span')); stats.appendChild(rg);
    head.appendChild(stats);
    if (h && D.stocks.fx && D.stocks.fx.CNY && D.stocks.fx.HKD) {
      const prem = ((h.close * D.stocks.fx.CNY.per_usd) / D.stocks.fx.HKD.per_usd / main.close - 1) * 100;
      head.appendChild(el('p', 'stk-gap', `The same company trades in two markets: its Hong Kong shares cost ${Math.abs(prem).toFixed(0)}% ${prem >= 0 ? 'more' : 'less'} than its Shenzhen shares at today's exchange rates (${stkUsd(h)} against ${stkUsd(main)}).`));
    }
    box.appendChild(head);
    // chart with comparison
    if (STK.cmpFor !== k) { STK.cmpFor = k; STK.cmp = new Set(); STK.avg = true; }
    const cp = el('div', 'panel'); cp.style.setProperty('--sec', 'var(--l2)');
    const ph = el('div', 'panel-head'); ph.appendChild(el('h2', null, 'How the shares moved'));
    const usd = STK.mode !== 'pct', nm = co.name || main.name, avgLab = `${STK_AREA[country]}' average`;
    const ctr = el('div', 'stk-ctrls');
    const ms = el('div', 'seg'); ms.setAttribute('role', 'group'); ms.setAttribute('aria-label', 'Show');
    [['usd', 'Share price, US$', 'US$'], ['pct', '% change vs peers', '% vs peers']].forEach(([m, lab, short]) => { const b = el('button'); b.append(el('span', 'lab-long', lab), el('span', 'lab-short', short)); b.type = 'button'; b.setAttribute('aria-pressed', String((STK.mode || 'usd') === m)); b.addEventListener('click', () => { STK.mode = m; stkDetail(k, rows); }); ms.appendChild(b); });
    const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Period');
    [[30, '1M'], [91, '3M'], [182, '6M'], [365, '1Y'], [1826, '5Y']].forEach(([d, lab]) => { const b = el('button', null, lab); b.type = 'button'; b.setAttribute('aria-pressed', String(STK.period === d));
      b.addEventListener('click', () => {
        if (d > 400 && !D.stocks5y) { b.textContent = '5Y …'; fetch('data/stocks5y.json', { cache: 'no-cache' }).then((x) => (x.ok ? x.json() : null)).catch(() => null).then((j) => { if (j && (j.rows || []).length) { D.stocks5y = j; STK.period = d; } else b.title = 'Five-year history is not available yet'; stkDetail(k, rows); }); return; }
        STK.period = d; stkDetail(k, rows);
      }); seg.appendChild(b); });
    ctr.append(ms, seg); ph.appendChild(ctr); cp.appendChild(ph);
    cp.appendChild(el('p', 'sub', usd
      ? `Closing share price in US$, converted at each day's ECB rate${h ? ', for both listings' : ''}. Numbered dots are the events listed below. Choose "% change vs peers" to compare with the ${avgLab} or with other makers.`
      : `Change in share price since the start of the period (0% = no change), so the moves compare directly. Numbered dots are the events listed below. Add other makers to compare.`));
    if (!usd) {
      const chips = el('div', 'chips stk-chips'); chips.setAttribute('aria-label', 'Compare with');
      const avgB = el('button', null, avgLab); avgB.type = 'button'; avgB.style.setProperty('--cc', css('--chart-muted')); avgB.setAttribute('aria-pressed', String(STK.avg)); avgB.addEventListener('click', () => { STK.avg = !STK.avg; stkDetail(k, rows); }); chips.appendChild(avgB);
      stkMain(rows).filter((r) => stkKey(r) !== k).forEach((r) => { const b = el('button', null, r.name); b.type = 'button'; b.style.setProperty('--cc', css(stkColor(r))); b.setAttribute('aria-pressed', String(STK.cmp.has(stkKey(r)))); b.addEventListener('click', () => { const q = stkKey(r); if (STK.cmp.has(q)) STK.cmp.delete(q); else STK.cmp.add(q); stkDetail(k, rows); }); chips.appendChild(b); });
      cp.appendChild(chips);
    }
    const ch = el('div', 'chart stk-dchart'); cp.appendChild(ch);
    const end = d3.max(rows, (r) => parse(r.date)), start = d3.utcDay.offset(end, -STK.period);
    const R = STK.period > 400 && D.stocks5y ? stkLongRows(rows) : rows; const RL = (r) => R.find((x) => x.id === r.id) || r;
    const avgPts = stkAvg(stkMain(R).filter((r) => stkCountry(r) === country), start);
    const conv = usd ? (r) => stkSeriesUsd(r, start) : (r) => stkRebase(stkSeries(r, start));
    const isLate = (r) => !!(r.first && parse(r.first) > d3.utcDay.offset(start, 45)); const dropped = [];
    const lines = [{ label: h ? `${nm} (${stkPlace(main)})` : nm, color: stkColor(main), w: 2.8, pts: conv(RL(main)) }];
    if (h && (usd || !isLate(RL(h)))) lines.push({ label: `${nm} (Hong Kong)`, color: stkColor(main), w: 1.8, dash: '5 4', pts: conv(RL(h)) }); else if (h) dropped.push(`${nm} (Hong Kong)`);
    if (!usd && STK.avg) lines.push({ label: avgLab, color: '--chart-muted', w: 2, dash: '2 3', pts: avgPts });
    if (!usd) stkMain(R).filter((r) => STK.cmp.has(stkKey(r))).forEach((r) => { if (isLate(r)) dropped.push(r.name); else lines.push({ label: r.name, color: stkColor(r), w: 1.6, faint: true, pts: conv(r) }); });
    const evs = N.events.filter((e) => (e.cos || []).includes(k)).sort((a, b) => a.date.localeCompare(b.date));
    box.appendChild(cp);
    const chgOf = (r) => { const q = stkRebase(stkSeries(RL(r), start)); return q.length ? q[q.length - 1][1] : null; };
    const avgNow = avgPts.length ? avgPts[avgPts.length - 1][1] : null;
    const tipExtra = usd && avgPts.length ? (t, d) => { const i = Math.max(0, d3.bisector((p) => p[0]).right(avgPts, d) - 1); tipRow(t, css('--chart-muted'), `${avgLab} since start`, stkPct(avgPts[i][1])); } : null;
    stkLines(ch, lines, { h: 300, usd, tipExtra, aria: usd ? `${nm} share price in US$` : `${nm} share price change compared with peers`, markers: evs.map((e, i) => { const mv = stkMoveOn(main, e.date); return { t: parse(e.date), line: 0, n: i + 1, title: e.title, move: mv ? stkPct(mv.v) : null, onClick: () => stkFlash(`stk-dev-${k}-${i + 1}`) }; }) });
    { const per = { 30: 'the past month', 91: 'the past 3 months', 182: 'the past 6 months', 365: 'the past year', 1826: 'the past five years' }[STK.period]; const sm = el('p', 'stk-cmp'); sm.append(document.createTextNode(`Over ${per}, ${nm} `)); rs.forEach((r, i) => { if (i) sm.append(document.createTextNode(', ')); sm.append(el('b', stkTone(chgOf(r)), stkPct(chgOf(r))), document.createTextNode((h ? ` in ${stkPlace(r)}` : '') + (isLate(RL(r)) ? ` (since it listed in ${d3.utcFormat('%B %Y')(parse(RL(r).first))})` : ''))); }); if (avgNow != null) sm.append(document.createTextNode(`; the ${avgLab} `), el('b', stkTone(avgNow), stkPct(avgNow))); sm.append(document.createTextNode('. Changes are in local currency.')); cp.appendChild(sm);
      if (R !== rows) { const late = rs.map(RL).filter((r) => r.first && parse(r.first) > d3.utcDay.offset(start, 45)); const nt = el('p', 'stk-cmp', 'Five-year view uses weekly closes.' + late.map((r) => ` ${nm} has traded in ${stkPlace(r)} only since ${d3.utcFormat('%B %Y')(parse(r.first))}.`).join('')); cp.appendChild(nt); }
      if (dropped.length) cp.appendChild(el('p', 'stk-cmp', `Not drawn in % change: ${dropped.join(', ')}, which listed after the start of this period. The share price view shows it.`)); }
    // what moved it
    const wp = el('div', 'panel'); wp.style.setProperty('--sec', 'var(--l2)');
    wp.appendChild(el('h2', null, 'What moved the shares'));
    if (evs.length) {
      const ol = el('ol', 'stk-evlist'); evs.slice().reverse().forEach((e) => { const n = evs.indexOf(e) + 1; ol.appendChild(stkEvItem(e, n, `stk-dev-${k}`, { move: stkMoveOn(main, e.date), moveWhere: h ? stkPlace(main) : '', hideCos: true })); }); wp.appendChild(ol);
    } else wp.appendChild(el('p', 'sub', 'No company-specific events tracked yet. The sector events below still apply.'));
    const wider = N.events.filter((e) => !(e.cos || []).includes(k) && (e.scope === (country === 'Korea' ? 'korea' : 'china'))).sort((a, b) => b.date.localeCompare(a.date));
    if (wider.length) {
      const det = el('details', 'stk-wider'); det.appendChild(el('summary', null, `Events that moved all ${STK_AREA[country]} (${wider.length})`));
      const ol = el('ol', 'stk-evlist'); wider.forEach((e) => ol.appendChild(stkEvItem(e, null, `stk-wev-${k}`, { move: stkMoveOn(main, e.date), moveWhere: h ? stkPlace(main) : '' }))); det.appendChild(ol); wp.appendChild(det);
    }
    box.appendChild(wp);
    // strategy and news
    const two = el('div', 'stk-two');
    const sp = el('div', 'panel'); sp.style.setProperty('--sec', 'var(--l2)'); sp.appendChild(el('h2', null, 'Strategy and position'));
    const ul = el('ul', 'stk-strat'); (co.strategy || []).forEach((s) => { const li = el('li'); li.append(el('span', null, s.text + ' '), link(s.source, s.url)); ul.appendChild(li); }); sp.appendChild(ul);
    if (!(co.strategy || []).length) sp.appendChild(el('p', 'sub', 'Nothing tracked yet.'));
    two.appendChild(sp);
    const np = el('div', 'panel'); np.style.setProperty('--sec', 'var(--l2)'); np.appendChild(el('h2', null, 'In the News tab'));
    const al = co.aliases || [co.name || main.name];
    const hits = (D.news || []).filter((n) => al.some((a) => (n.headline || '').includes(a))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    if (hits.length) {
      const nl = el('ul', 'stk-news'); hits.forEach((n) => { const li = el('li'); const a = el('a', null, n.headline.length > 150 ? n.headline.slice(0, 147).replace(/\s+\S*$/, '') + '…' : n.headline); a.href = newsHref(n); if (!n.brief) { a.target = '_blank'; a.rel = 'noopener'; } li.append(el('span', 'stk-nd', n.day || shortDay(parse(n.date))), a); nl.appendChild(li); }); np.appendChild(nl);
    } else np.appendChild(el('p', 'sub', 'No stories naming this company in the News tab yet.'));
    two.appendChild(np); box.appendChild(two);
  }
  function renderStocks() {
    const S0 = D.stocks || {}; const rows = S0.rows || [];
    if (!rows.length) { fail($('#stk-rank'), 'Share prices have not loaded yet'); return; }
    const latest = d3.max(rows, (r) => r.date);
    const k = stkCoParam(); const detail = !!(k && rows.some((r) => stkKey(r) === k));
    $('#stk-over').hidden = detail; $('#stk-detail').hidden = !detail;
    $$('#stk-per button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.k === STK.per)); if (!b.dataset.ready) { b.dataset.ready = '1'; b.addEventListener('click', () => { STK.per = b.dataset.k; $$('#stk-per button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.k === STK.per))); stkRank(rows); }); } });
    $$('#stk-area button').forEach((b) => { if (!b.dataset.ready) { b.dataset.ready = '1'; b.addEventListener('click', () => { STK.area = b.dataset.a || ''; stkEvents(rows); }); } });
    const mb = $('#stk-more-ev'); if (mb && !mb.dataset.ready) { mb.dataset.ready = '1'; mb.addEventListener('click', () => { STK.allEv = !STK.allEv; stkEvents(rows); }); }
    if (detail) stkDetail(k, rows);
    else { stkRank(rows); stkStory(rows); stkThemes(); stkTable(rows, latest); $('#stk-sub').textContent = `End-of-day closes for ${shortDay(parse(latest))}, in US$. Changes are in each share's own currency, as local investors see them.`; }
    const n = $('#stk-notes'); n.replaceChildren(); const f = (S0.fx || {}).CNY || (S0.fx || {}).KRW || {};
    n.append(document.createTextNode('Closing prices from '), link('Eastmoney', 'https://quote.eastmoney.com/'), document.createTextNode(' (Shenzhen, Shanghai, Hong Kong; Tencent as a back-up) and '), link('Naver Finance', 'https://finance.naver.com/'), document.createTextNode(' (Seoul), adjusted for dividends and splits; changes are in each share\'s own currency. US$ at the '), link('ECB reference rates', S0.fx_url || 'https://www.ecb.europa.eu/'), document.createTextNode(`${f.date ? ' of ' + shortDay(parse(f.date)) : ''}. Prices update every morning before 6 am IST with the previous trading day's close, and again at about 2:15 pm IST after Asian markets close (last update ${S0.updated || ''}). The reasons, themes and strategies are summaries of public reports, each linked to its source. Market information only, not investment advice.`));
  }
  function renderBidTenders() {
    const wi = $('#bid-wacc'), oi = $('#bid-om');
    [[wi, 'wacc'], [oi, 'om']].forEach(([i, k]) => { if (!i.dataset.ready) { i.dataset.ready = '1'; i.addEventListener('input', () => { BID[k] = Math.max(0, +i.value || 0); renderBidTenders(); }); } });
    const w = weekly(); const last = w[w.length - 1] || {};
    const sysFor = (h) => { const usd = h >= 4 ? +last.ac_4h : +last.ac_2h; return usd > 0 ? landCalc(usd, 'B', false).inr : null; };
    $('#bid-t-sub').textContent = 'Indian storage tenders pay a fixed amount per MW of storage each month. Divided by the hours of storage, that is a yearly payment per kWh; over the contract it pays back a build cost. The last column compares that with today’s landed cost of a China storage system of the same duration.';
    const t = $('#bid-tenders'); t.replaceChildren();
    const hr = el('tr'); ['Tender', 'Hours', 'Tariff, ₹ lakh/MW/month', 'Paid per kWh a year', 'Build cost it can carry, ₹/kWh', 'Landed system today, ₹/kWh'].forEach((x) => hr.appendChild(el('th', null, x))); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody'); const r = BID.wacc / 100, om = BID.om / 100;
    [...stTenders()].reverse().slice(0, 10).forEach((x) => {
      const yr = x.low * 1e5 * 12 / (x.hours * 1000); // ₹ per kWh of storage a year
      const n = x.tenure || 12; const carry = yr / (crf(r, n) + om); const sys = sysFor(x.hours);
      const tr = el('tr'); const nm = el('td'); nm.appendChild(link(x.label, x.url)); nm.appendChild(el('span', 'role', `${d3.utcFormat('%-d %b %Y')(parse(x.date))} · ${x.tenure ? x.tenure + ' years' : '12 years assumed'} · VGF: ${x.vgf}`));
      const cc = el('td', 'num strong', inr(carry)); const sc = el('td', 'num', sys ? inr(sys) : '–');
      if (sys) sc.appendChild(el('span', 'role', `${Math.round(sys / carry * 100)}% of what it can carry`));
      tr.append(nm, el('td', 'num', String(x.hours)), el('td', 'num', String(x.low)), el('td', 'num', inr(yr)), cc, sc); tb.appendChild(tr);
    });
    t.appendChild(tb); stackLabels(t);
    $('#bid-t-note').textContent = `Build cost it can carry = yearly payment per kWh ÷ (capital recovery at ${BID.wacc}% over the contract + running costs of ${BID.om}% a year). Before VGF support, land, grid connection, augmentation for battery fade and tax; a quick benchmark, not a bid model. Landed system: InfoLink China price for ${last.date ? shortDay(parse(last.date)) : 'the latest week'} (2-hour or 4-hour AC) plus freight and 10% duty at today’s rupee rate.`;
  }
  function renderBidEpc() {
    const X = D.indiastorage || {}; const w = weekly(); const last = w[w.length - 1] || {};
    const t = $('#bid-epc'); t.replaceChildren();
    const hr = el('tr'); ['Contract', 'MWh', 'Contract value, ₹/kWh', 'Landed China system today, ₹/kWh', 'Equipment share', 'What the contract covers'].forEach((x) => hr.appendChild(el('th', null, x))); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody');
    [...(X.epc_orders || [])].sort((a, b) => d3.descending(a.date, b.date)).forEach((o) => {
      const per = o.inr_cr * 1e7 / (o.mwh * 1000); const usd = o.hours === 2 ? +last.ac_2h : o.hours >= 4 ? +last.ac_4h : null; const sys = usd > 0 ? landCalc(usd, 'B', false).inr : null;
      const tr = el('tr'); const n = el('td'); n.appendChild(link(o.label, o.url)); n.appendChild(el('span', 'role', `${d3.utcFormat('%-d %b %Y')(parse(o.date))}${o.hours ? ` · ${o.hours}-hour` : ' · duration not stated'}`));
      tr.append(n, el('td', 'num', d3.format(',')(o.mwh)), el('td', 'num strong', inr(per)), el('td', 'num', sys ? inr(sys) : '–'), el('td', 'num', sys ? `about ${Math.round(sys / per * 100)}%` : '–'), el('td', 'mk-note', o.scope));
      tb.appendChild(tr);
    });
    t.appendChild(tb); stackLabels(t);
    $('#bid-e-note').textContent = 'Equipment share = landed China system today ÷ contract value per kWh. Contracts were signed on earlier dates and some include GST, O&M or exclude transformers, so treat the share as a rough guide.';
  }
  function renderStorage() {
    const X = D.indiastorage; const chart = $('#st-chart'); if (!chart) return;
    if (!X) { fail(chart, 'India storage data not available'); return; }
    try {
      const tenders = stTenders(); const r2 = stRecent(tenders, 2), r4 = stRecent(tenders, 4);
      const lead = $('#st-lead'); lead.replaceChildren();
      const rng = (r) => `₹${r.q1.toFixed(2)}–${r.q3.toFixed(2)} lakh`;
      if (r2) lead.append(document.createTextNode('In the last 12 months, most 2-hour storage tenders were won at '), el('b', null, rng(r2)));
      if (r4) lead.append(document.createTextNode(' and 4-hour at '), el('b', null, rng(r4)));
      lead.append(document.createTextNode(' per MW per month.'));
      const seg = $('#st-hours'); seg.replaceChildren();
      [[0, 'All'], [2, '2-hour'], [4, '4-hour']].forEach(([h, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(ST.hours === h)); b.addEventListener('click', () => { ST.hours = h; renderStorage(); }); seg.appendChild(b); });
      const shown = tenders.filter((t) => !ST.hours || t.hours === ST.hours);
      const HC = { 2: css('--blue'), 4: css('--orange') };
      tenderChart(chart, shown);
      const lg = $('#st-legend'); lg.replaceChildren();
      [[css('--blue'), '2-hour'], [css('--orange'), '4-hour']].forEach(([c, t]) => { const s = el('span'); const i = el('i', 'dt'); i.style.background = c; s.append(i, document.createTextNode(t)); lg.appendChild(s); });
      const tb = $('#st-table'); tb.replaceChildren();
      const hr = el('tr'); ['Reported', 'Tender', 'Hours', 'MWh', 'Tariff, ₹ lakh/MW/month', 'Govt support (VGF)', 'Contract', 'Winners', 'Source'].forEach((h) => hr.appendChild(el('th', null, h))); const th = el('thead'); th.appendChild(hr); tb.appendChild(th);
      const body = el('tbody');
      [...shown].reverse().forEach((t) => {
        const tr = el('tr');
        tr.append(el('td', 'nowrap', d3.utcFormat('%-d %b %Y')(parse(t.date))), el('td', null, t.label), el('td', 'num', String(t.hours)), el('td', 'num', d3.format(',')(t.mwh)), el('td', 'num strong', t.high && t.high !== t.low ? `${t.low}–${t.high}` : String(t.low)), el('td', null, t.vgf), el('td', null, t.tenure ? t.tenure + ' yrs' : '–'), el('td', 'mk-note', t.winners));
        const s = el('td'); s.appendChild(link(t.source, t.url)); if (t.url2) { s.appendChild(document.createTextNode(' · ')); s.appendChild(link(t.source2, t.url2)); } tr.appendChild(s);
        body.appendChild(tr);
      });
      tb.appendChild(body);
      const et = $('#st-epc'); et.replaceChildren();
      const eh = el('tr'); ['Contract', 'MWh', 'Value', 'Per MWh', 'What it covers'].forEach((x) => eh.appendChild(el('th', null, x))); const ethd = el('thead'); ethd.appendChild(eh); et.appendChild(ethd);
      const eb = el('tbody');
      (X.epc_orders || []).forEach((o) => {
        const tr = el('tr'); const n = el('td'); n.appendChild(link(o.label, o.url)); n.appendChild(el('span', 'role', `${d3.utcFormat('%-d %b %Y')(parse(o.date))}${o.hours ? ` · ${o.hours}-hour` : ''}`));
        tr.append(n, el('td', 'num', d3.format(',')(o.mwh)), el('td', 'num', `₹${d3.format(',.0f')(o.inr_cr)} cr`), el('td', 'num strong', `₹${(o.inr_cr / o.mwh).toFixed(2)} cr`), el('td', 'mk-note', o.scope));
        eb.appendChild(tr);
      });
      et.appendChild(eb);
      const nb = $('#st-notes'); nb.replaceChildren();
      (X.market_notes || []).forEach((n) => { const li = el('li'); li.appendChild(document.createTextNode(n.text + ' ')); li.appendChild(link(n.source, n.url)); nb.appendChild(li); });
    } catch (e) { console.error(e); fail(chart, 'India storage page could not be drawn'); }
  }

  // ---------- value chain: hero on the overview and one page per step ----------
  const ICON = {
    mine: 'M3 10h18l-2.2 7.5a1 1 0 0 1-1 .7H6.2a1 1 0 0 1-1-.7L3 10zM6.5 10l2.5-4 2.5 2 3-3 3 5M8 21.5a1.2 1.2 0 1 0 0-.01M16 21.5a1.2 1.2 0 1 0 0-.01',
    flask: 'M9 3h6M10 3v6.2L4.6 18.6A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.4L14 9.2V3M7.5 15h9',
    cell: 'M9.5 2.5h5M8 4.5h8a1.5 1.5 0 0 1 1.5 1.5v14A1.5 1.5 0 0 1 16 21.5H8A1.5 1.5 0 0 1 6.5 20V6A1.5 1.5 0 0 1 8 4.5zM12.8 8.5 10.5 13h3l-2.3 4.5',
    pack: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9zM3 7.5 12 12l9-4.5M12 12v9',
    grid: 'M12 2.5 8 21.5M12 2.5l4 19M9.2 8h5.6M8.4 13h7.2M3 21.5h18M5 8h14',
    news: 'M4 5.5h13v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2v-13zM17 9h3v9.5a2 2 0 0 1-4 0M7.5 9h6M7.5 12.5h6M7.5 16h4',
    rules: 'M12 3v18M7.5 21h9M5 7h14M5 7l-2.5 6a2.6 2.6 0 0 0 5 0L5 7M19 7l-2.5 6a2.6 2.6 0 0 0 5 0L19 7',
    calc: 'M6.5 2.5h11A1.5 1.5 0 0 1 19 4v16a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5zM8 6h8v3.5H8zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01',
    shield: 'M12 2.5 4.5 5.5v6c0 4.6 3.2 8.4 7.5 10 4.3-1.6 7.5-5.4 7.5-10v-6L12 2.5zM9 12l2.2 2.2L15.5 10',
    trend: 'M3.5 17.5l5.5-5.5 4 4 7.5-7.5M15 8.5h5.5V14M3.5 21h17',
    map: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5zM9 4v13.5M15 6.5V20',
    link: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2',
    chain: 'M4 6h4v4H4zM10 14h4v4h-4zM16 6h4v4h-4zM8 8h8M12 10v4',
    bolt: 'M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8z',
    bus: 'M5.5 3.5h13A2 2 0 0 1 20.5 5.5V17h-17V5.5a2 2 0 0 1 2-2zM3.5 11.5h17M3.5 7h17M7 17v2.5M17 17v2.5M7 14.3h.01M17 14.3h.01',
    truck: 'M2.5 6h11v10.5h-11zM13.5 9h4.2l2.8 3.6v3.9h-7M6.2 18.4a1.5 1.5 0 1 0 0-.01M16.8 18.4a1.5 1.5 0 1 0 0-.01',
  };
  // ---------- page headers: the value-chain step header, reused on every inner page ----------
  const HERO = {
    cvo: { icon: 'truck', color: '--l5', eyebrow: 'CV outlook', title: 'Trucks, fuels and battery demand to 2041',
      say: () => 'When each fuel becomes cheaper to run than diesel, how new truck sales shift, and the battery demand that follows. India\u2019s goods vehicles, modelled from today to 2041.',
      key: () => null },
    news: { icon: 'news', color: '--l2', eyebrow: 'News', title: 'What moved the battery market',
      say: () => 'From lithium mines to India\u2019s storage tenders, summarised in plain words, with a link to every source.',
      key: () => { const all = D.news || []; const r = S.news.recent || 0; return { label: 'Added today and yesterday', value: String(r), unit: r === 1 ? ' story' : ' stories', move: `${all.length} in the last few weeks` }; } },
    rules: { icon: 'rules', color: '--l3', eyebrow: 'Regulations', title: 'The rules that move battery costs',
      say: () => 'Rules in India, China and elsewhere that change the cost, supply or demand for batteries, each checked against its source.',
      extra: () => { const d = el('div', 'rules-stats'); d.id = 'rules-stats'; return d; },
      key: () => { const ist = new Date(Date.now() + 5.5 * 36e5); const t0 = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()); const nx = (D.regulations || []).filter((r) => +parse(r.date) >= t0).sort((a, b) => d3.ascending(a.date, b.date))[0]; if (!nx) return null; const dd = Math.round((+parse(nx.date) - t0) / 864e5); return { label: 'Next rule change', value: dd === 0 ? 'Today' : String(dd), unit: dd === 0 ? '' : dd === 1 ? ' day' : ' days', move: nx.short || nx.title }; } },
    bid: { icon: 'calc', color: '--l4', eyebrow: 'Bidding desk', title: 'What it costs, landed in India',
      say: () => 'Landed cost today and at delivery, project cost in \u20b9 crore, and what Indian storage tenders and EPC contracts pay, all in rupees per kWh. Estimates from public data, not quotes.',
      key: () => { try { landInit(); const it = landItems().find((x) => x.id === 'cell314'); const a = landCalc(it.usd, 'C', false); return { label: '314 Ah storage cell, landed today', value: inr(a.inr), unit: '/kWh', move: `China price ${fmtUsd1(it.usd)}/kWh, ${shortDay(parse(it.date))}` }; } catch (e) { return null; } } },
    calculator: { icon: 'calc', color: '--l4', eyebrow: 'Bidding desk · Automotive cell cost', title: 'What would an EV cell and a CV pack cost?',
      say: () => 'Move raw-material prices and see what an automotive LFP cell, of the kind used in e-buses and e-trucks, and a CV battery pack would cost. Starts at today\u2019s prices; estimates from public data, not quotes.',
      key: () => { try { const c = cellCost(calcBaseEV()); return { label: 'Automotive LFP cell, cost to make today', value: fmtUsd1(c.total), unit: '/kWh', move: 'From today\u2019s material prices' }; } catch (e) { return null; } } },
    stocks: { icon: 'trend', color: '--l2', eyebrow: 'Stocks', title: 'Battery makers on the stock market',
      say: () => 'End-of-day share prices of the big Chinese, Hong Kong and Korean cell makers, in US$, with how far each has moved over a day, a week, a month and a year.',
      key: () => { const rs = ((D.stocks || {}).rows || []).filter((r) => r.chg_1d != null); if (!rs.length) return null; const t = d3.greatest(rs, (r) => Math.abs(r.chg_1d)); return { label: `Biggest move today: ${t.name} (${t.market === 'Hong Kong' && t.pair ? 'Hong Kong' : t.market})`, value: (t.chg_1d > 0 ? '+' : '') + t.chg_1d.toFixed(1) + '%', unit: '', move: `Closed ${shortDay(parse(t.date))}` }; } },
    risk: { icon: 'shield', color: '--l1', eyebrow: 'Risk', title: 'What could change cost or supply',
      say: () => 'Dated rule changes that touch battery costs or supply, what a pack\u2019s cost could do over the next year, and each material\u2019s outlook, from public sources every morning.',
      extra: () => { const a = el('a', 'ol-jump', 'See the next three years \u2193'); a.href = '#risk'; a.id = 'ol-jump'; return a; },
      key: () => { const ev = ((Array.isArray(D.events) ? D.events : (D.events || {}).events) || []).filter((x) => (x.risk || x.cost) && rkDays(x.date) >= 0).sort((a, b) => d3.ascending(a.date, b.date))[0]; if (!ev) return null; const d = rkDays(ev.date); return { label: 'Next dated change', value: String(d), unit: d === 1 ? ' day' : ' days', move: ev.short || ev.what, dir: 'up' }; } },
    storage: { icon: 'grid', color: '--l5', eyebrow: 'Bidding desk · India tenders', title: 'India\u2019s battery storage tenders',
      say: () => 'What state utilities pay for grid batteries, tender by tender, and what Indian storage projects cost to build.',
      key: () => { const t = stTenders(); const l = t[t.length - 1]; if (!l) return null; return { label: 'Latest tender, lowest bid', value: `\u20b9${l.low}`, unit: ' lakh/MW-month', move: `${l.agency}, ${d3.utcFormat('%-d %b %Y')(parse(l.date))}` }; } },
    materials: { icon: 'map', color: '--l2', eyebrow: 'Prices', title: 'Every price, from lithium to a storage system',
      say: () => 'Each step is made from the one above it. All prices in US$, each linked to its source.',
      key: () => { const r = (D.latest || []).find((x) => x.id === 'lithium'); if (!r) return null; return { label: r.label, value: r.price, unit: UNIT_SHORT[r.unit] || '', move: r.move, dir: r.direction }; } },
  };
  function pageHero(tab) {
    const cfg = HERO[tab]; const pg = $(`#page-${tab}`); if (!cfg || !pg) return;
    let h = $(':scope > .pg-card', pg);
    if (!h) { h = el('section', 'chp-hero pg-card'); pg.insertBefore(h, pg.firstChild); }
    h.replaceChildren(); h.style.setProperty('--cc', css(cfg.color));
    const orb = el('span', 'ch-orb big'); orb.appendChild(svgIcon(cfg.icon, 34));
    const tx = el('div'); tx.append(el('p', 'ch-eyebrow', cfg.eyebrow), el('h1', 'chp-title', cfg.title), el('p', 'chp-say', cfg.say()));
    if (cfg.extra) tx.appendChild(cfg.extra());
    h.append(orb, tx);
    let k = null; try { k = cfg.key(); } catch (e) { k = null; }
    if (k) { const kv = el('div', 'chp-key'); const b = el('b', null, k.value); if (k.unit) b.appendChild(el('span', 'u', k.unit)); kv.append(el('span', 'l', k.label), b, el('span', 'm' + (k.dir ? dirClass(k.dir) : ''), k.move)); h.appendChild(kv); }
  }
  const CHAIN = [
    { id: 'mining', n: '01', name: 'Mining', title: 'Lithium', icon: 'mine', color: '--l1', flow: [0], key: ['latest', 'lithium'], cats: ['Lithium & materials'], risk: ['lithium', 'copper', 'aluminium'], words: /lithium|copper|alumin/i, chart: 'lithium',
      say: 'Where the chain starts: lithium ore and salts.' },
    { id: 'materials', n: '02', name: 'Materials', title: 'Cathode, anode and cell materials', icon: 'flask', color: '--l2', flow: [1, 2], key: ['latest', 'cathode'], cats: ['R&D & new products', 'Regulation & trade'], risk: ['cathode', 'graphite'], words: /graphite|cathode|anode/i,
      say: 'Lithium becomes LFP cathode; graphite becomes the anode; electrolyte, separator and foils complete the cell.' },
    { id: 'cells', n: '03', name: 'Cells', title: 'Battery cells', icon: 'cell', color: '--l3', flow: [3], key: ['latest', 'cell314'], cats: ['Cell makers & competitors', 'Indian cell & pack makers', 'India EV & battery makers'], risk: ['cell_ess', 'cell_ev'], words: /cell/i, chart: 'cells',
      say: 'Storage and EV cells: what they sell for and what the makers are doing.' },
    { id: 'systems', n: '04', name: 'Packs & systems', title: 'Packs and storage systems', icon: 'pack', color: '--l4', flow: [4], key: ['latest', 'system'], cats: ['Packs & BMS', 'Energy storage'], risk: [], words: /BESS|pack/i, chart: 'systems',
      say: 'Cells built into battery packs and containerised storage systems.' },
    { id: 'enduse', n: '05', name: 'End use', title: 'On the road and on the grid', icon: 'bus', color: '--l5', flow: [], key: ['road'], cats: ['E-buses & e-trucks', 'India BESS', 'EV market'], risk: [], kinds: ['India tender'], words: /^EV$|\bEV\b(?! (cells|packs))|\b(e-?bus|e-?truck|bus|truck|coach)/i, chart: 'tenders',
      say: 'Who is buying: electric buses and trucks on Indian roads, and storage on the grid.' },
  ];
  const svgIcon = (k, size = 28) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON[k]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.6'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); return s; };
  // the cells in a published e-bus or e-truck pack, at today's EV cell price (China, excl. VAT) and today's rupee rate
  function cvCells(kwh) {
    const ev = [...((D.evcells || {}).series || [])].sort((a, b) => d3.ascending(a.date, b.date)).pop(); const fx = (D.markets || {}).fx || {};
    if (!ev || !fx.usd_inr) return null;
    return { lakh: (ev.usd_kwh * kwh * fx.usd_inr) / 1e5, usd: ev.usd_kwh, evDate: ev.date, evSrc: ev.source, evUrl: ev.url, fx: fx.usd_inr, fxDate: fx.date, fxSrc: fx.source };
  }
  const CV_REF = 450; // kWh: the larger pack of Tata's Prima E.55S 55-tonne e-truck, as published
  const lakhFmt = (v) => `₹${v >= 10 ? Math.round(v) : v.toFixed(1)} lakh`;
  function roadKey() {
    const r = cvCells(CV_REF); if (!r) return null;
    return { label: `On the road: EV cells for a ${CV_REF} kWh heavy e-truck pack, at today's China price`, value: lakhFmt(r.lakh).replace(' lakh', ''), unit: ' lakh', move: `Cells for a ${CV_REF} kWh e-truck pack`, dir: 'flat', row: { date: r.evDate, asof: d3.utcFormat('%-d %b')(parse(r.evDate)) } };
  }
  function gridKey() {
    const t = stTenders(); const l = t[t.length - 1]; if (!l) return null;
    return { label: 'Latest India storage tender, lowest winning bid', value: `₹${l.low}`, unit: ' lakh/MW/month', move: `${l.agency}, ${l.hours}-hour`, dir: 'flat', row: { date: l.date, asof: d3.utcFormat('%-d %b')(parse(l.date)) } };
  }
  function chainKey(c) {
    if (c.key[0] === 'road') return roadKey();
    if (c.key[0] === 'tender') {
      const t = stTenders(); const l = t[t.length - 1]; if (!l) return null;
      return { label: 'Latest India storage tender, lowest winning bid', value: `₹${l.low}`, unit: ' lakh/MW/month', move: `${l.agency}, ${l.hours}-hour`, dir: 'flat', row: { date: l.date, asof: d3.utcFormat('%-d %b')(parse(l.date)) } };
    }
    const r = (D.latest || []).find((x) => x.id === c.key[1]); if (!r) return null;
    return { label: r.label, value: r.price, unit: UNIT_SHORT[r.unit] || '', move: r.move, dir: r.direction, row: r };
  }
  function renderChainHero() {
    const box = $('#chain-hero'); if (!box) return; box.replaceChildren();
    const head = el('div', 'ch-head rv');
    head.classList.add('compact');
    head.append(el('p', 'ch-eyebrow', 'The battery value chain'), el('h2', 'ch-title', 'From the mine to the road and the grid'), el('p', 'ch-sub', 'Click a step for its prices, outlook, news, risks and dates.'));
    box.appendChild(head);
    const row = el('ol', 'ch-row');
    CHAIN.forEach((c) => {
      const k = chainKey(c);
      const li = el('li', 'ch-step rv'); li.style.setProperty('--cc', css(c.color));
      if (c.id === 'enduse') { // the chain ends in two places: vehicles on the road and storage on the grid
        li.classList.add('ch-fork');
        const wrap = el('div', 'ch-node ch-forknode');
        const orbs = el('span', 'ch-orbs'); [['bus', 'On the road'], ['grid', 'On the grid']].forEach(([ic]) => { const o = el('span', 'ch-orb'); o.appendChild(svgIcon(ic, 26)); orbs.appendChild(o); });
        const txt = el('span', 'ch-txt'); txt.append(el('span', 'ch-n', c.n), el('span', 'ch-name', c.name));
        [['On the road', roadKey(), '#sec-on-the-road-electric-buses-and-trucks'], ['On the grid', gridKey(), '#sec-on-the-grid-india-storage-tenders-over-time']].forEach(([lab, kk, sel]) => {
          const b = el('button', 'ch-branch'); b.type = 'button'; b.title = `${lab}: open`;
          b.appendChild(el('span', 'ch-bl', lab));
          if (kk) { const kv = el('span', 'ch-key'); kv.append(el('b', null, kk.value), el('small', null, kk.unit)); b.append(kv, el('span', 'ch-move', kk.move)); }
          b.addEventListener('click', () => { go('chain/enduse'); focusOn(sel); });
          txt.appendChild(b);
        });
        wrap.append(orbs, txt); li.appendChild(wrap); row.appendChild(li); return;
      }
      const b = el('button', 'ch-node'); b.type = 'button'; b.title = `${c.name}: open prices, news and risks`;
      const orb = el('span', 'ch-orb'); orb.appendChild(svgIcon(c.icon, 30));
      const txt = el('span', 'ch-txt'); txt.append(el('span', 'ch-n', c.n), el('span', 'ch-name', c.name));
      if (k) { const kv = el('span', 'ch-key'); kv.append(el('b', null, k.value), el('small', null, k.unit)); txt.appendChild(kv); txt.appendChild(el('span', 'ch-move' + dirClass(k.dir), k.move));  }
      txt.appendChild(el('span', 'ch-more', 'Explore ›'));
      b.append(orb, txt);
      b.addEventListener('click', () => go('chain/' + c.id));
      li.appendChild(b); row.appendChild(li);
    });
    box.appendChild(row);
    renderToday();
  }
  function renderToday() { // today's prices: the cards with small charts, under the hero; rarely published prices below them
    const box = $('#today-band'); if (!box) return; box.replaceChildren();
    const pm = el('button', 'btn link tb-map', 'Every price in one table →'); pm.type = 'button'; pm.addEventListener('click', () => go('materials/all'));
    box.append(el('h2', 'tb-title rv', "Today's prices."), el('p', 'tb-sub rv', 'From lithium to the cells in e-buses, e-trucks and storage systems. Each change compares the latest reading with the one about a week earlier. Raw materials are China prices including 13% VAT; cells and systems exclude it. Click a card for its full history.'));
    const mon = d3.utcFormat('%b %Y');
    const evs = ((D.evcells || {}).series || []), fut = futPts(), wk = weekly();
    const sparks = {
      evcell: [evs.map((r) => r.usd_kwh), evs[0] && mon(parse(evs[0].date))],
      lithium: [[...fut, ...liFut().filter((p) => !fut.length || p.d > fut[fut.length - 1].d)].map((p) => p.v), fut[0] && mon(fut[0].d)],
      cell314: [wk.map((w) => w.cell314), wk[0] && mon(parse(wk[0].date))],
      system: [wk.map((w) => +w.ac_4h).filter((v) => v > 0), wk[0] && mon(parse(wk[0].date))],
    };
    const all = D.latest || [];
    const ORD = ['lithium', 'evcell', 'cathode', 'cell314', 'system'];
    const head = all.filter((r) => !REF_IDS.has(r.id) && (ageOf(r) || {}).cls !== 'old').sort((a, b) => (ORD.indexOf(a.id) + 99) % 99 - (ORD.indexOf(b.id) + 99) % 99);
    const ref = all.filter((r) => !head.includes(r));
    box.appendChild(pm);
    const cards = el('div', 'cards tb-cards'); cards.id = 'cards'; cards.style.setProperty('--n', head.length); box.appendChild(cards);
    head.forEach((r) => {
      const c = el('button', 'card rv layer-' + r.id); c.type = 'button'; c.id = 'card-' + r.id; c.title = (r.basis ? r.basis + '. ' : '') + 'Open its prices';
      const un = el('span', 'unit'); un.append(document.createTextNode(`${r.unit} · ${r.asof} `), ageTag(r));
      const vc = VISIT.prices.get(r.id); if (vc) un.appendChild(newTag(`Changed since your last visit: ${vc.from} → ${vc.to}`));
      c.append(el('span', 'layer', r.layer), el('span', 'label', r.label), el('span', 'price', r.price), un, el('span', 'move' + dirClass(r.direction), r.move));
      if (r.live) { const lb = el('span', 'live-tag', 'Live'); lb.title = 'Market open: updated about every 15 minutes'; c.querySelector('.layer').appendChild(lb); }
      if (r.id === 'lithium') { const sp = smmSpot(); const l = sp[sp.length - 1]; if (l) c.appendChild(el('span', 'alt', `China spot (SMM) ${fmtUsd0(l.v)}, ${shortDay(l.d)}`)); }
      if (r.id === 'evcell') { const x = cvCells(CV_REF); if (x) { const a = el('span', 'alt', `≈ ${lakhFmt(x.lakh)} of cells for a ${CV_REF} kWh e-truck pack`); a.title = `${fmtUsd1(x.usd)}/kWh × ${CV_REF} kWh × ₹${x.fx.toFixed(2)} per US$ (ECB). Cells only, China price excluding VAT; before freight, duty and pack assembly.`; c.appendChild(a); } }
      { const o = OUT_MAT[r.id] && outlookEl(OUT_MAT[r.id], 'olk'); if (o) c.appendChild(o); }
      const sp = el('div', 'sparkbox');
      if (sparks[r.id] && sparks[r.id][0].length > 1) { spark(sp, sparks[r.id][0], css(LAYER_COLOR[r.id] || '--slate'), 64); sp.appendChild(el('span', 'since', 'Since ' + sparks[r.id][1])); }
      else { sp.classList.add('sparkbox-note'); sp.appendChild(el('span', 'none', 'Published every few weeks, so there is no daily chart.')); }
      c.appendChild(sp);
      c.appendChild(el('span', 'src', 'Source: ' + r.source));
      c.addEventListener('click', () => go(CARD_TAB[r.id] || 'overview'));
      cards.appendChild(c);
    });
    if (ref.length) {
      const rb = el('div', 'tb-ref rv'); rb.appendChild(el('h3', null, 'Reference prices, published rarely'));
      const ul = el('ul'); rb.appendChild(ul);
      ref.forEach((r) => {
        const li = el('li'); const b = el('button'); b.type = 'button'; b.title = 'Open its prices';
        const v = el('span', 'rv-v'); v.append(el('b', null, r.price), document.createTextNode(UNIT_SHORT[r.unit] || ''));
        const m = el('span', 'rv-m'); m.append(document.createTextNode(`${r.asof} · ${r.source} `), ageTag(r));
        b.append(el('span', 'rv-l', r.label), v, m);
        b.addEventListener('click', () => go(CARD_TAB[r.id] || 'materials/all'));
        li.appendChild(b); ul.appendChild(li);
      });
      box.appendChild(rb);
    }
    overviewMotion();
  }
  // Apple-style reveal: sections rise and fade in as they scroll into view (off for reduced motion)
  // sections rise into view each time they enter the screen from below (Apple-style); off for reduced motion
  function reveal(root, replay = true) { // replay is false when a window resize re-rendered the page
    if (reduced() || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('rv-on');
    if (!reveal.io) reveal.io = new IntersectionObserver((ents) => ents.forEach((e) => {
      const n = e.target, r = e.boundingClientRect;
      if (e.isIntersecting && (e.intersectionRatio >= 0.08 || r.height > window.innerHeight * 0.6)) { if (n.classList.contains('pre')) playIn(n); } // tall panels (a long news list on a phone) play as soon as they enter
      else if (e.rootBounds && r.height && r.top >= e.rootBounds.bottom) { // scrolled back below the screen: ready to play again
        clearTimeout(n._rvT); n.classList.remove('go'); n.classList.add('pre');
      }
    }), { threshold: [0, 0.08], rootMargin: '0px 0px -6% 0px' });
    $$('.rv', root).forEach((n) => {
      const k = Array.prototype.indexOf.call(n.parentNode.children, n) % 8; n.style.setProperty('--rd', (k * 70) + 'ms');
      if (replay) { clearTimeout(n._rvT); n.classList.remove('go'); n.classList.add('pre'); }
      reveal.io.unobserve(n); reveal.io.observe(n);
    });
  }
  function playIn(n) {
    const rd = parseFloat(n.style.getPropertyValue('--rd')) || 0;
    void n.offsetWidth; // make sure the hidden state is painted first so the rise always animates
    n.classList.remove('pre'); n.classList.add('go');
    clearTimeout(n._rvT); n._rvT = setTimeout(() => n.classList.remove('go'), 1300 + rd);
    if (n.matches('#today-band .card')) { // price counts up and the small chart draws itself, every time the card arrives
      const pr = $('.price', n); if (pr) setTimeout(() => countUp(pr), rd);
      drawLines($$('.spark path', n), 1000, rd + 150);
    }
  }
  // the hero gently fades and shrinks as the page scrolls past it
  let heroRaf = 0;
  window.addEventListener('scroll', () => {
    if (heroRaf || S.tab !== 'overview' || reduced()) return;
    heroRaf = requestAnimationFrame(() => {
      heroRaf = 0; const h = $('#chain-hero .ch-head'); if (!h || h.classList.contains('compact') || h.classList.contains('pre') || h.classList.contains('go')) return; // the compact header stays put above the steps
      const y = window.scrollY, k = Math.min(1, y / 520);
      h.style.opacity = String(1 - k * 0.85); h.style.transform = y > 0 ? `translateY(${(y * 0.22).toFixed(1)}px) scale(${(1 - k * 0.05).toFixed(3)})` : '';
    });
  }, { passive: true });
  // ---------- full chart with an optional forecast (opened from the value-chain step charts) ----------
  const FC = { keys: [], key: null, range: 1827, fc: true, scen: 'base', opener: null, pushed: false };
  const FC_GROUP = { lithium: ['lithium'], copper: ['copper', 'aluminium', 'lithium'], aluminium: ['aluminium', 'copper', 'lithium'], cathode: ['cathode', 'lithium'], cell_ess: ['cell_ess', 'cell_ev'], cell_ev: ['cell_ev', 'cell_ess'], sys4: ['sys4', 'sys2', 'dc2'], sys2: ['sys2', 'sys4', 'dc2'], dc2: ['dc2', 'sys4', 'sys2'] };
  const fcHash = () => `${(location.hash.slice(1) || 'overview').split('?')[0]}?chart=${FC.key}${FC.fc ? '' : '&fc=0'}${FC.fc && FC.scen !== 'base' ? '&scen=' + FC.scen : ''}`;
  const histPts = (rows, key) => [...(rows || [])].sort((a, b) => d3.ascending(a.date, b.date)).map((r) => ({ d: parse(r.date), v: +r[key], source: r.source })).filter((p) => p.v > 0);
  const FC_SERIES = {
    lithium: { name: 'Lithium carbonate', sub: 'Guangzhou futures, US$ per tonne', fmt: fmtUsd0, unit: '/t', mat: 'lithium', hist: () => futHist() },
    copper: { name: 'Copper', sub: 'LME cash settlement, US$ per tonne', fmt: fmtUsd0, unit: '/t', mat: 'copper', hist: () => (D.hist || {}).copper || [] },
    aluminium: { name: 'Aluminium', sub: 'LME cash settlement, US$ per tonne', fmt: fmtUsd0, unit: '/t', mat: 'aluminium', hist: () => (D.hist || {}).aluminium || [] },
    cathode: { name: 'LFP cathode', sub: 'China price, US$ per tonne', fmt: fmtUsd0, unit: '/t', mat: 'cathode', hist: () => [], note: 'The site has no LFP cathode price history yet, so this view starts from today’s price.' },
    cell_ess: { name: 'Storage cell (314 Ah)', sub: 'InfoLink average, US$ per kWh', fmt: fmtUsd1, unit: '/kWh', mat: 'cell_ess', hist: () => histPts(D.cell314, 'usd_kwh') },
    cell_ev: { name: 'EV cell', sub: 'TrendForce average, US$ per kWh', fmt: fmtUsd1, unit: '/kWh', mat: 'cell_ev', hist: () => histPts((D.evcells || {}).series, 'usd_kwh') },
    sys4: { name: '4-hour AC system', sub: 'China, InfoLink, US$ per kWh', fmt: fmtUsd1, unit: '/kWh', mat: null, hist: () => histPts(weekly(), 'ac_4h') },
    sys2: { name: '2-hour AC system', sub: 'China, InfoLink, US$ per kWh', fmt: fmtUsd1, unit: '/kWh', mat: null, hist: () => histPts(weekly(), 'ac_2h') },
    dc2: { name: '2-hour DC block', sub: 'China, InfoLink, US$ per kWh', fmt: fmtUsd1, unit: '/kWh', mat: null, hist: () => histPts(weekly(), 'dc_2h') },
  };
  function fcChart(box, { hist, fmt, rangeDays = 0, fc = null, height = 360, color = css('--l2'), legend = null, compact = false }) {
    box.replaceChildren();
    const today = fc ? parse(fc.asof) : (hist.length ? hist[hist.length - 1].d : new Date());
    const cutoff = rangeDays ? new Date(+today - rangeDays * 864e5) : new Date(-8.64e15);
    const hv = thin(hist.filter((p) => p.d >= cutoff));
    if (!hv.length && !fc) { box.appendChild(el('div', 'empty', 'No readings in this period.')); return; }
    if (fc && rangeDays) { // the range applies both ways: 1Y shows the last 12 months and the next 12, and the axis zooms to them
      const end = +today + (rangeDays + 20) * 864e5; const k = fc.months.filter((m) => +m <= end).length;
      if (k > 0 && k < fc.months.length) fc = { ...fc, months: fc.months.slice(0, k), bands: fc.bands.slice(0, k), path: (fc.path || []).slice(0, k) };
    }
    const months = fc ? fc.months : [];
    const W = box.clientWidth || 700, H = height;
    const vals = [...hv.map((p) => p.v), ...(fc ? [fc.now, ...fc.bands.flatMap((b) => [b[0], b[4]]), ...(compact ? [] : fc.path || [])] : [])].filter((v) => v > 0);
    const y = d3.scaleLinear([Math.min(...vals) * 0.92, Math.max(...vals) * 1.04], [H - 30, 14]).nice();
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('height', H);
    const ticks = y.ticks(5); const left = measure(svg, ticks.map(fmt)) + 12; const narrow = W < 560;
    const right = fc ? (narrow || compact ? Math.min(90, W * 0.26) : Math.min(150, W * 0.2)) : measure(svg, [fmt(hv[hv.length - 1].v)]) + 18;
    let x0 = hv.length ? hv[0].d : today, x1 = fc ? months[months.length - 1] : hv[hv.length - 1].d;
    if (+x0 === +x1) { x0 = new Date(+x0 - 15 * 864e5); x1 = new Date(+x1 + 15 * 864e5); }
    const x = d3.scaleUtc([x0, x1], [left, W - right]); const span = (x1 - x0) / 864e5;
    svg.append('g').attr('transform', `translate(${left},0)`).call(d3.axisLeft(y).tickValues(ticks).tickFormat(fmt).tickSize(-(W - left - right))).call(axisStyle);
    svg.append('g').attr('transform', `translate(0,${H - 30})`).call(d3.axisBottom(x).ticks(span > 1100 ? d3.utcYear.every(narrow && span > 2000 ? 2 : 1) : timeTicks(x, 90).t).tickFormat(span > 1100 ? d3.utcFormat(narrow ? "'%y" : '%Y') : timeTicks(x, 90).f).tickSize(0).tickPadding(10)).call(axisStyle);
    const labels = [];
    if (fc) {
      const fut = [{ d: today, b: [fc.now, fc.now, fc.now, fc.now, fc.now] }, ...months.map((m, i) => ({ d: m, b: fc.bands[i] }))];
      svg.append('path').datum(fut).attr('fill', color).attr('fill-opacity', 0.18).attr('d', d3.area().x((p) => x(p.d)).y0((p) => y(p.b[0])).y1((p) => y(p.b[4])).curve(d3.curveMonotoneX));
      if (!compact && fc.path && fc.path.length) { // one possible path: thin and unsmoothed, so the swings show
        const pp = [{ d: today, v: fc.now }, ...months.map((m, i) => ({ d: m, v: fc.path[i] }))].filter((p) => p.v != null);
        svg.append('path').datum(pp).attr('class', 'fc-path').attr('fill', 'none').attr('stroke', color).attr('stroke-width', 1.3).attr('stroke-opacity', 0.6).attr('stroke-linejoin', 'round').attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.v)));
      }
      const mid = [{ d: today, v: fc.now }, ...months.map((m, i) => ({ d: m, v: fc.bands[i][2] }))];
      svg.append('path').datum(mid).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2.4).attr('d', d3.line().x((p) => x(p.d)).y((p) => y(p.v)).curve(d3.curveMonotoneX));
      labels.push({ y: y(mid[mid.length - 1].v), t: narrow || compact ? fmt(mid[mid.length - 1].v) : `${fc.name} ${fmt(mid[mid.length - 1].v)}`, c: color, w: 700 });
      svg.append('line').attr('x1', x(today)).attr('x2', x(today)).attr('y1', 14).attr('y2', H - 30).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3');
      svg.append('text').attr('x', x(today) + 5).attr('y', 24).attr('font-size', 11.5).attr('fill', css('--muted')).text('Today');
    }
    if (hv.length) {
      const g = hv.flatMap((p, i) => (i && (p.d - hv[i - 1].d) / 864e5 > 75 ? [null, p] : [p]));
      if (fc) g.push({ d: today, v: fc.now });
      svg.append('path').datum(g).attr('class', 'drawline').attr('fill', 'none').attr('stroke', css('--fg')).attr('stroke-width', 1.8).attr('stroke-linejoin', 'round').attr('d', d3.line().defined((p) => p != null).x((p) => x(p.d)).y((p) => y(p.v)));
      if (hv.length <= 150) svg.append('g').selectAll('circle').data(hv).join('circle').attr('cx', (p) => x(p.d)).attr('cy', (p) => y(p.v)).attr('r', 2.6).attr('fill', css('--fg'));
      if (!fc) labels.push({ y: y(hv[hv.length - 1].v), t: fmt(hv[hv.length - 1].v), c: css('--fg'), w: 700 });
    }
    if (fc) svg.append('circle').attr('cx', x(today)).attr('cy', y(fc.now)).attr('r', 4).attr('fill', css('--fg'));
    labels.sort((a, b) => a.y - b.y); for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 15) labels[i].y = labels[i - 1].y + 15;
    labels.forEach((l) => svg.append('text').attr('x', W - right + 8).attr('y', l.y + 4).attr('font-size', 11.5).attr('font-weight', l.w).attr('fill', l.c).text(l.t));
    const rule = svg.append('line').attr('y1', 14).attr('y2', H - 30).attr('stroke', css('--axis')).attr('opacity', 0);
    const seq = [...hv.map((p) => ({ d: p.d, h: p.v, src: p.source })), ...(fc ? months.map((m, i) => ({ d: m, b: fc.bands[i], pp: compact || !fc.path ? null : fc.path[i] })) : [])];
    const bis = d3.bisector((p) => p.d).center;
    svg.append('rect').attr('x', left).attr('y', 0).attr('width', Math.max(0, W - left - right)).attr('height', H - 30).attr('fill', 'transparent')
      .on('pointermove pointerdown', (ev) => {
        if (!seq.length) return; const p = seq[bis(seq, x.invert(d3.pointer(ev)[0]))]; rule.attr('x1', x(p.d)).attr('x2', x(p.d)).attr('opacity', 1);
        showTip(ev, (t) => {
          if (p.h != null) { t.appendChild(el('div', 'k', dayFmt(p.d))); tipRow(t, css('--fg'), 'Actual', fmt(p.h)); if (p.src) tipNote(t, 'Source: ' + p.src); }
          else { t.appendChild(el('div', 'k', d3.utcFormat('%b %Y')(p.d) + ' · forecast')); tipRow(t, color, 'Forecast', fmt(p.b[2])); tipRow(t, color, 'Likely range', `${fmt(p.b[0])} – ${fmt(p.b[4])}`); if (p.pp != null) tipRow(t, null, 'One possible path', fmt(p.pp)); }
        });
      }).on('pointerleave', onLeave(() => { rule.attr('opacity', 0); hideTip(); }));
    if (legend) {
      legend.replaceChildren();
      const item = (cls, txt, col) => { const s2 = el('span'); const i2 = el('i', cls); if (col) i2.style.setProperty('--c', col); s2.append(i2, document.createTextNode(txt)); legend.appendChild(s2); };
      if (hv.length) item('lg-line', 'Actual', css('--fg'));
      if (fc) { item('lg-mid', 'Forecast', color); item('lg-band', 'Likely range (8 in 10 outcomes)', color); if (!compact && fc.path && fc.path.length) { item('lg-path', 'One possible path', color); legend.lastChild.title = PATH_NOTE; } }
    }
    drawIn(box);
  }
  const PATH_NOTE = 'One possible path: a single month-by-month track from the simulation, a typical one (it ends in the middle of the range and swings by the usual amount). Real prices move like this; the forecast line is smooth because it is the middle of thousands of such paths.';
  function fcData(X, mat, scen, includeOthers = true) {
    if (!X || !X.results || !X.results[scen] || !X.results[scen][mat]) return null;
    const sc = X.scenarios.find((s) => s.id === scen);
    return { asof: X.asof, months: X.months.map(parse), now: X.now[mat], bands: X.results[scen][mat].bands, path: X.results[scen][mat].path || [], name: sc.name,
      others: includeOthers ? X.scenarios.filter((s) => s.id !== scen).map((s) => ({ name: s.name, color: css(OL_COL[s.id]), mids: X.results[s.id][mat].bands.map((b) => b[2]) })) : [] };
  }
  function fullUi() {
    let ov = $('#fx-overlay'); if (ov) return ov;
    ov = el('div', 'fx-overlay'); ov.id = 'fx-overlay'; ov.hidden = true; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'fx-title');
    ov.innerHTML = `<div class="fx-sheet" tabindex="-1">
      <div class="fx-top"><div><p class="ch-eyebrow" id="fx-eyebrow"></p><h2 id="fx-title"></h2><p class="sub" id="fx-sub"></p></div><div class="fx-acts" id="fx-acts"><button type="button" class="fx-close" aria-label="Close">✕</button></div></div>
      <div class="ol-mats" id="fx-chips" role="group" aria-label="Series"></div>
      <div class="fx-controls"><div class="seg" id="fx-range" role="group" aria-label="Time range"></div>
        <label class="fx-switch"><input type="checkbox" id="fx-fc"><span class="tr" aria-hidden="true"></span><span>Show forecast</span></label></div>
      <div class="fx-scenwrap" id="fx-scenwrap" hidden><div class="seg ol-scen" id="fx-scen" role="group" aria-label="Scenario"></div><p class="ol-say" id="fx-say"></p></div>
      <div class="chart fx-chart" id="fx-chart"></div>
      <div class="ol-legend" id="fx-legend"></div>
      <p class="sub fx-note" id="fx-note"></p>
      <div id="fx-tablewrap" hidden><div class="table-wrap"><table class="rtable otable yrs" id="fx-years"></table></div><ul class="ol-odds" id="fx-odds"></ul>
        <p class="sub">Ranges, not predictions: a model of the price history around published forecasts, rerun every night. <a href="#risk" id="fx-how">How the forecast works →</a></p></div>
    </div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) closeFull(); });
    $('.fx-close', ov).addEventListener('click', () => closeFull());
    $('#fx-acts', ov).prepend(shareBtn(() => fcHash(), 'Copy link', 'Chart link'));
    $('#fx-fc', ov).addEventListener('change', (e) => { FC.fc = e.target.checked; drawFull(); });
    $('#fx-how', ov).addEventListener('click', (e) => { e.preventDefault(); FC.pushed = false; closeFull(); go('risk'); setTimeout(() => jumpOutlook(), 120); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ov.hidden) closeFull(); });
    return ov;
  }
  function openFull(keys, key, eyebrow, opener, push = true) {
    loadHistory(); const ov = fullUi(); FC.keys = keys; FC.key = key || keys[0];
    if (!ov.hidden) { drawFull(); return; } // already open (Back/Forward between two charts)
    FC.opener = opener || document.activeElement;
    if (push) { try { const base = location.hash.slice(1) || 'overview'; history.replaceState({ ...(history.state || {}), y: window.scrollY }, ''); history.pushState({ y: window.scrollY, chart: 1 }, '', '#' + fcHash()); NAV.cur = location.hash.slice(1); FC.pushed = base.split('?')[0] === NAV.cur.split('?')[0]; } catch (e) { /* ignore */ } }
    $('#fx-eyebrow').textContent = eyebrow || '';
    ov.hidden = false; document.documentElement.classList.add('fx-open');
    requestAnimationFrame(() => ov.classList.add('on'));
    ensureScen(drawFull); drawFull();
    $('.fx-close', ov).focus();
  }
  function closeFull(fromNav = false) {
    const ov = $('#fx-overlay'); if (!ov || ov.hidden) return;
    if (!fromNav && FC.pushed) { FC.pushed = false; history.back(); return; } // Back closes it, so the close button does the same
    FC.pushed = false;
    if (!fromNav) { try { history.replaceState(history.state, '', '#' + (location.hash.slice(1) || 'overview').split('?')[0]); NAV.cur = location.hash.slice(1); } catch (e) { /* ignore */ } }
    ov.classList.remove('on'); hideTip();
    const done = () => { ov.hidden = true; document.documentElement.classList.remove('fx-open'); if (FC.opener && FC.opener.focus) FC.opener.focus(); };
    if (reduced()) done(); else setTimeout(done, 220);
  }
  function drawFull() {
    const ov = $('#fx-overlay'); if (!ov || ov.hidden) return;
    const sr = FC_SERIES[FC.key]; const X = D.scen;
    if (/[?&]chart=/.test(location.hash)) { try { history.replaceState(history.state, '', '#' + fcHash()); NAV.cur = location.hash.slice(1); } catch (e) { /* ignore */ } }
    $('#fx-title').textContent = sr.name; $('#fx-sub').textContent = sr.sub;
    const chips = $('#fx-chips'); chips.replaceChildren(); chips.hidden = FC.keys.length < 2;
    FC.keys.forEach((k) => { const b = el('button', 'ol-chip', FC_SERIES[k].name); b.type = 'button'; b.setAttribute('aria-pressed', String(k === FC.key)); b.addEventListener('click', () => { FC.key = k; drawFull(); }); chips.appendChild(b); });
    const rg = $('#fx-range'); rg.replaceChildren();
    [['1Y', 366], ['3Y', 1096], ['5Y', 1827], ['All', 0]].forEach(([l, dd]) => { const b = el('button', null, l); b.type = 'button'; b.setAttribute('aria-pressed', String(FC.range === dd)); b.addEventListener('click', () => { FC.range = dd; drawFull(); }); rg.appendChild(b); });
    const can = !!(sr.mat && X && X.results && X.results.base[sr.mat]);
    const sw = $('#fx-fc'); sw.disabled = !can; sw.checked = can && FC.fc; sw.closest('.fx-switch').classList.toggle('off', !can);
    const show = can && FC.fc;
    $('#fx-scenwrap').hidden = !show; $('#fx-tablewrap').hidden = !show;
    if (show) {
      const sg = $('#fx-scen'); sg.replaceChildren();
      X.scenarios.forEach((s) => { const b = el('button', null, s.name); b.type = 'button'; b.setAttribute('aria-pressed', String(FC.scen === s.id)); b.addEventListener('click', () => { FC.scen = s.id; drawFull(); }); sg.appendChild(b); });
      const sc = X.scenarios.find((s) => s.id === FC.scen); const say = $('#fx-say'); say.replaceChildren(); const dot = el('i', 'ol-dot'); dot.style.background = css(OL_COL[sc.id]); say.append(dot, el('b', null, sc.short + '. '), document.createTextNode(sc.say));
      olYears($('#fx-years'), X, { id: sr.mat, fmt: sr.fmt, unit: sr.unit }, FC.scen, $('#fx-odds'));
    }
    const hist = sr.hist();
    fcChart($('#fx-chart'), { hist, fmt: sr.fmt, rangeDays: FC.range, fc: show ? fcData(X, sr.mat, FC.scen) : null, color: css(OL_COL[FC.scen]), legend: $('#fx-legend'), height: Math.max(300, Math.min(440, window.innerHeight * 0.46)) });
    const notes = [];
    if (sr.note) notes.push(sr.note);
    if (!sr.mat) notes.push('No forecast for packs and storage systems yet: the outlook model covers lithium, copper, aluminium, LFP cathode and cells.');
    else if (!X && D.scen === null) notes.push('The forecast could not be loaded right now.');
    else if (!X) notes.push('Loading the forecast…');
    if (show && FC.key === 'lithium') notes.push('History is the Guangzhou futures price, the same basis as the forecast.');
    if (!show && hist.length && FC.range && +hist[0].d > +new Date(Date.now() - FC.range * 864e5) + 45 * 864e5) notes.push(`Readings start ${d3.utcFormat('%b %Y')(hist[0].d)}${FC.key === 'lithium' ? ' (the Guangzhou contract began trading then)' : ''}.`);
    $('#fx-note').textContent = notes.join(' ');
  }
  window.addEventListener('resize', () => { const ov = $('#fx-overlay'); if (ov && !ov.hidden) { clearTimeout(drawFull.t); drawFull.t = setTimeout(drawFull, 150); } });
  function expandBtn(sec, keys, key, eyebrow, label = 'Full chart & forecast') {
    const b = el('button', 'chp-expand'); b.type = 'button'; b.append(document.createTextNode(label + ' '), el('span', null, '⤢'));
    b.addEventListener('click', () => { FC.fc = true; openFull(keys, key, eyebrow, b); });
    const h = $('.chp-h', sec); if (h) { const row = el('div', 'chp-hrow'); h.replaceWith(row); row.append(h, b); } else sec.appendChild(b);
    return b;
  }
  // ---------- everything a cell team or a pack team needs, on their step ----------
  function trackerTable(box, rows, cols, { limit = 8, empty = 'Nothing yet.' } = {}) {
    const wrap = el('div', 'table-wrap'); const t = el('table', 'rtable trk'); wrap.appendChild(t); box.appendChild(wrap);
    const hr = el('tr'); cols.forEach(([h]) => hr.appendChild(el('th', null, h))); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody'); t.appendChild(tb);
    const draw = (n) => { tb.replaceChildren(); rows.slice(0, n).forEach((r) => { const tr = el('tr'); cols.forEach(([, f, cls]) => { const td = el('td', cls || null); const v = f(r); if (v instanceof Node) td.appendChild(v); else td.textContent = v == null || v === '' ? '–' : v; tr.appendChild(td); }); linkName(tr, r.url); tb.appendChild(tr); }); stackLabels(t); };
    draw(limit);
    if (!rows.length) box.appendChild(el('p', 'sub', empty));
    if (rows.length > limit) { const b = el('button', 'btn link small', `Show all ${rows.length}`); b.type = 'button'; b.addEventListener('click', () => { draw(rows.length); b.remove(); }); box.appendChild(b); }
  }
  const srcCell = (r) => { const f = document.createDocumentFragment(); f.appendChild(link(r.source, r.url)); return f; };
  const hl = (cls, text, url, tag = 'div') => { const w = el(tag, cls); if (url) { const a = el('a', 'hl', text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Open the original source'; w.appendChild(a); } else w.textContent = text; return w; };
  const linkName = (tr, url) => { const b0 = url && tr.firstChild && tr.firstChild.querySelector('b'); if (!b0 || b0.querySelector('a')) return; const a2 = el('a', 'hl'); a2.href = url; a2.target = '_blank'; a2.rel = 'noopener'; a2.title = 'Open the original source'; a2.append(...b0.childNodes); b0.appendChild(a2); };
  const nameCell = (main, sub) => { const f = document.createDocumentFragment(); f.appendChild(el('b', null, main)); if (sub) f.appendChild(el('span', 'role', sub)); return f; };
  const dshort = (d) => (d ? d3.utcFormat('%-d %b %Y')(parse(d)) : '');
  // ---------- e-bus and e-truck packs as cards: only what is published, plus pack kWh per km of claimed range ----------
  const VEH = { g: '', all: false };
  function vehicleCards(box) {
    const rows = [...((D.vehicles || {}).rows || [])].sort((a, b) => (a.group === 'Reference') - (b.group === 'Reference') || d3.descending(a.date, b.date));
    if (!rows.length) { box.appendChild(el('p', 'sub', 'Nothing yet.')); return; }
    const nums = (s) => (String(s || '').match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n >= 10);
    const india = rows.filter((r) => r.group !== 'Reference');
    const ks = india.flatMap((r) => nums(r.pack_kwh)); const chem = india.filter((r) => r.chemistry); const lfp = chem.filter((r) => /LFP/i.test(r.chemistry));
    const sum = el('div', 'vh-sum');
    const stat = (v, l) => { const d = el('div', 'vh-stat'); d.append(el('b', null, v), el('span', null, l)); sum.appendChild(d); };
    stat(String(india.length), `vehicles in India (${india.filter((r) => r.group === 'Bus').length} buses, ${india.filter((r) => r.group === 'Truck').length} trucks)`);
    if (ks.length) stat(`${d3.min(ks)}–${d3.max(ks)} kWh`, 'pack sizes published');
    if (chem.length) stat(`${lfp.length} of ${chem.length}`, 'that name the chemistry use LFP');
    box.appendChild(sum);
    const bar = el('div', 'cm-bar'); const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Vehicle type');
    [['', 'All'], ['Bus', 'Buses'], ['Truck', 'Trucks']].forEach(([k, lab]) => {
      const b = el('button', null, lab); b.type = 'button'; b.setAttribute('aria-pressed', String(VEH.g === k));
      b.addEventListener('click', () => { VEH.g = k; [...seg.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
      seg.appendChild(b);
    });
    bar.appendChild(seg); box.appendChild(bar);
    const grid = el('div', 'vh-grid'); box.appendChild(grid); const more = el('div', 'vh-more'); box.appendChild(more);
    const FIELDS = [['Chemistry', 'chemistry'], ['Cell supplier', 'cell_supplier'], ['Charging', 'charging'], ['Range, km', 'range_km']];
    const card = (r) => {
      const c = el('article', `vh-card ${String(r.group || '').toLowerCase()}`);
      const top = el('div', 'vh-top'); top.append(el('span', 'vh-tag', r.group === 'Reference' ? 'China reference' : r.group === 'Bus' ? 'Bus' : 'Truck'), el('span', 'vh-date', dshort(r.date))); c.appendChild(top);
      c.append(hl('vh-name', r.maker, r.url, 'h4'), el('p', 'vh-model', `${r.model}${r.type ? ' · ' + r.type : ''}`));
      const pk = el('div', 'vh-pack'); const ptxt = String(r.pack_kwh || '');
      if (!ptxt) pk.appendChild(el('span', 'vh-nd', 'Pack size not disclosed'));
      else if (ptxt.length <= 14) pk.append(el('b', null, ptxt), el('span', null, 'kWh pack'));
      else { const n0 = (ptxt.match(/\d+(?:\.\d+)?/) || [''])[0]; pk.append(el('b', null, n0), el('span', null, 'kWh pack')); c.appendChild(pk); c.appendChild(el('p', 'vh-pk2', `${ptxt} kWh`)); }
      if (pk.parentNode !== c) c.appendChild(pk);
      const dl = el('dl', 'vh-specs'); const gaps = [];
      FIELDS.forEach(([lab, k]) => { if (r[k]) dl.append(el('dt', null, lab), el('dd', null, String(r[k]))); else gaps.push(lab.replace(', km', '').toLowerCase()); });
      if (r.kwh && r.km) { const dt = el('dt', null, 'Pack per km'); const dd = el('dd', null, `${(r.kwh / r.km).toFixed(2)} kWh`); dd.title = `${r.kwh} kWh pack ÷ ${r.km} km claimed range (worked out here, not published)`; dl.append(dt, dd); }
      if (dl.childElementCount) c.appendChild(dl);
      if (r.note) c.appendChild(el('p', 'vh-note', r.note));
      const ft = el('div', 'vh-foot'); if (gaps.length) ft.appendChild(el('span', 'vh-gap', `Not published: ${gaps.join(', ')}`)); ft.appendChild(link(r.source || 'Source', r.url)); c.appendChild(ft);
      return c;
    };
    const draw = () => {
      const rs = rows.filter((r) => !VEH.g || r.group === VEH.g); const n = VEH.all ? rs.length : Math.min(rs.length, 9);
      grid.replaceChildren(...rs.slice(0, n).map(card)); more.replaceChildren();
      const refs = rs.filter((r) => r.group === 'Reference').length;
      if (rs.length > n) { const b = el('button', 'btn link small', refs && refs < rs.length ? `Show all ${rs.length} (${rs.length - refs} in India, ${refs} China reference${refs > 1 ? 's' : ''})` : `Show all ${rs.length}`); b.type = 'button'; b.addEventListener('click', () => { VEH.all = true; draw(); }); more.appendChild(b); }
    };
    draw();
  }
  // ---------- Chinese cell makers × cell size (storage or vehicle), with each maker's published bids ----------
  const CM_BANDS = [['Up to 150 Ah', 0, 150], ['151–250 Ah', 150.01, 250], ['280 Ah', 250.01, 299.99], ['300–350 Ah', 300, 350], ['392 Ah', 350.01, 450], ['500–600 Ah', 450.01, 600], ['601–800 Ah', 600.01, 800], ['1,000 Ah+', 800.01, 1e9]];
  const CMK = { use: "" };
  function cellMakerGrid(box) {
    const rows = ((D.cellmakers || {}).rows || []); if (!rows.length) { box.appendChild(el('p', 'sub', 'No data yet.')); return; }
    const bar = el('div', 'cm-bar');
    const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Cell type');
    [['', 'All cells'], ['BESS', 'Storage (BESS)'], ['Auto', 'Vehicle (automotive)']].forEach(([k, lab]) => {
      const b = el('button', null, lab); b.type = 'button'; b.setAttribute('aria-pressed', String(CMK.use === k));
      b.addEventListener('click', () => { CMK.use = k; [...seg.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
      seg.appendChild(b);
    });
    const key = el('div', 'cm-key');
    key.innerHTML = '<span class="cm-kp own">$48.2</span> the maker’s own published bid or list price <span class="cm-kp avg">$46.6</span> market average for that size (the maker’s own price is not public) <span class="cm-kp none">—</span> no public price';
    bar.append(seg, key); box.appendChild(bar);
    const wrap = el('div', 'table-wrap cm-wrap'); box.appendChild(wrap);
    // prices: the maker's own (public tender bids and list prices, tenders.json); otherwise a market average for the size
    const bids = ((D.tenders || {}).rows || []).filter((r) => r.usd_kwh && r.bidder);
    const wk = [...(D.weekly || [])].reverse(); const lastWith = (k) => wk.find((r) => r[k] != null);
    const w100 = lastWith('cell100'), w280 = lastWith('cell280'), w314 = lastWith('cell314');
    const evS = ((D.evcells || {}).series || []); const ev = evS[evS.length - 1];
    const big = bids.filter((r) => /^≥\s*500/.test(r.size)); const bigLast = big.length ? d3.max(big, (r) => r.date) : null; const bigRow = big.filter((r) => r.date === bigLast);
    const avgFor = (c) => {
      if (c.use !== 'BESS') return ev ? { v: ev.usd_kwh, tag: 'EV avg', what: 'Average for all prismatic LFP EV cells (not this size alone)', src: ev.source, url: ev.url, date: ev.date } : null;
      const w = c.ah >= 80 && c.ah <= 150 ? [w100, 'cell100', 100] : c.ah > 250 && c.ah < 300 ? [w280, 'cell280', 280] : c.ah >= 300 && c.ah <= 350 ? [w314, 'cell314', 314] : null;
      if (w && w[0]) return { v: w[0][w[1]], tag: c.ah === w[2] ? 'avg' : `${w[2]} Ah avg`, what: `China market average for ${w[2]} Ah storage cells`, src: w[0].source, url: w[0].url, date: w[0].date };
      if (c.ah > 450 && c.ah <= 800 && bigRow.length) { const lo = d3.min(bigRow, (r) => r.usd_kwh), hi = d3.max(bigRow, (r) => r.usd_kwh);
        return { v: lo, hi, tag: '≥500\u00a0Ah bids', what: `Bids in ${bigRow[0].buyer} (cells of 500 Ah or more, other makers)`, src: bigRow[0].source, url: bigRow[0].url, date: bigLast }; }
      return null;
    };
    const ownFor = (m, c) => { // latest of the maker's bids or list prices for this cell
      if (c.use !== 'BESS') return null; // every published maker price so far is for storage cells
      const al = (m.aliases || [m.maker]).map((x) => x.toLowerCase()); const has314 = m.cells.some((x) => x.ah === 314);
      const hit = (r) => { const mm = String(r.size).match(/(≥)?\s*(\d+)/); if (!mm) return false; const n = +mm[2];
        if (mm[1]) return c.ah >= n && c.ah <= 800;
        return c.ah === n || (n === 314 && !has314 && c.ah >= 300 && c.ah <= 350); };
      const rs = bids.filter((r) => al.includes(String(r.bidder).toLowerCase()) && hit(r)).sort((a, b) => d3.descending(a.date, b.date));
      return rs[0] || null;
    };
    const solid = (st) => /production/i.test(st || '');
    const mon = (d) => { const t = parse(d); return t ? d3.utcFormat('%b %y')(t).replace(' ', '\u00a0’') : ''; };
    const draw = () => {
      const t = el('table', 'rtable cmgrid stackable'); const cg = el('colgroup'); cg.appendChild(el('col', 'cm-c0')); CM_BANDS.forEach(() => cg.appendChild(el('col'))); t.appendChild(cg);
      const hr = el('tr'); hr.appendChild(el('th', null, 'Maker'));
      CM_BANDS.forEach(([lab]) => hr.appendChild(el('th', 'num', lab))); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
      const tb = el('tbody');
      rows.forEach((m) => {
        const cells = m.cells.filter((c) => !CMK.use || c.use === CMK.use); if (!cells.length) return;
        const tr = el('tr'); const nm = el('td', 'cm-maker'); nm.appendChild(el('b', null, m.maker));
        const nB = cells.filter((c) => c.use === 'BESS').length, nA = cells.length - nB;
        nm.appendChild(el('span', 'role', [nB ? `${nB} storage` : '', nA ? `${nA} vehicle` : ''].filter(Boolean).join(' · ')));
        tr.appendChild(nm);
        CM_BANDS.forEach(([lab, lo, hi]) => {
          const td = el('td', 'cm-cell'); td.dataset.l = lab;
          cells.filter((c) => c.ah >= lo && c.ah <= hi).sort((a, b) => a.ah - b.ah).forEach((c) => {
            const tile = el('div', `cm-tile ${c.use === 'BESS' ? 'bess' : 'auto'}${solid(c.status) ? ' solid' : ''}`);
            const a = el('a', 'cm-ah'); a.href = c.url; a.target = '_blank'; a.rel = 'noopener';
            a.append(document.createTextNode(String(c.ah).replace(/\.0$/, '') + ' Ah'), el('small', null, c.use === 'BESS' ? 'BESS' : 'Auto'));
            a.title = `${m.maker} ${c.ah} Ah${c.name ? ' ' + c.name : ''} · ${c.use === 'BESS' ? 'storage cell' : 'vehicle cell'} · ${c.status}\n${c.note || ''}\nSource: ${c.source}`;
            tile.appendChild(a);
            const own = ownFor(m, c), av = own ? null : avgFor(c);
            const ref = avgFor(c);
            if (own) {
              const p = el('a', 'cm-p own'); p.href = own.url; p.target = '_blank'; p.rel = 'noopener';
              p.append(el('b', null, fmtUsd1(own.usd_kwh)), el('span', 'cm-pk', `${own.kind === 'list' ? 'list' : 'bid'} · ${mon(own.date)}`));
              const g = ref && !ref.hi && ref.tag !== 'EV avg' ? (own.usd_kwh / ref.v - 1) * 100 : null;
              p.title = `${m.maker}’s own ${own.kind === 'list' ? 'list price' : 'tender bid'}: ${fmtUsd1(own.usd_kwh)}/kWh, ${dshort(own.date)} ${own.date.slice(0, 4)}\n${own.buyer} · ${own.size}${g != null ? `\n${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(0)}% vs today’s ${ref.tag === 'avg' ? c.ah + ' Ah' : ref.tag.replace(' avg', '')} market average (${fmtUsd1(ref.v)})` : ''}\nSource: ${own.source}`;
              tile.appendChild(p);
            } else if (av) {
              const p = el('a', 'cm-p avg'); p.href = av.url; p.target = '_blank'; p.rel = 'noopener';
              p.append(el('b', null, av.hi ? `${fmtUsd1(av.v)}–\u200b${fmtUsd1(av.hi).replace('$', '')}` : fmtUsd1(av.v)), el('span', 'cm-pk', av.hi ? `${av.tag} · ${mon(av.date)}` : av.tag));
              p.title = `${av.what}: ${av.hi ? `${fmtUsd1(av.v)}–${fmtUsd1(av.hi)}` : fmtUsd1(av.v)}/kWh, ${dshort(av.date)} ${String(av.date).slice(0, 4)}\n${m.maker}’s own price for this cell is not public.\nSource: ${av.src}`;
              tile.appendChild(p);
            } else tile.appendChild(el('span', 'cm-p none', 'no public price'));
            td.appendChild(tile);
          });
          if (!td.childElementCount) td.classList.add('empty');
          tr.appendChild(td);
        });
        tb.appendChild(tr);
      });
      t.appendChild(tb); wrap.replaceChildren(t);
    };
    draw();
    const ref = el('p', 'sub cm-ref');
    ref.append(document.createTextNode('US$ per kWh, China, VAT removed, converted at a fixed rate close to this year’s average. Maker prices are their bids in public Chinese storage-cell tenders and CATL’s online list prices (all bids: '), (() => { const x = el('a', null, 'What big buyers pay'); x.href = '#chain/cells'; x.addEventListener('click', (e) => { e.preventDefault(); focusOn('#bids-chart'); }); return x; })(), document.createTextNode(' under More on cells). Market averages: '));
    const parts = [];
    if (w314) parts.push(() => { ref.append(document.createTextNode('100, 280 and 314 Ah storage cells from '), link('InfoLink', w314.url), document.createTextNode(` (${dshort(w314.date)})`)); });
    if (ev) parts.push(() => { ref.append(document.createTextNode('EV cells, one average for all sizes, from '), link(ev.source, ev.url), document.createTextNode(` (${dshort(ev.date)})`)); });
    if (bigRow.length) parts.push(() => { ref.append(document.createTextNode('≥500 Ah cells: the range of bids in '), link(bigRow[0].buyer.replace(/\s*\(.*\)/, ''), bigRow[0].url), document.createTextNode(` (${mon(bigLast)})`)); });
    parts.forEach((f, i) => { if (i) ref.append(document.createTextNode('; ')); f(); });
    ref.append(document.createTextNode('. Tap a size for its spec source, a price for its price source.'));
    box.appendChild(ref);
  }
  function rulesFor(box, test) { // the rules that hit this team, nearest date first
    const today = istToday();
    const rs = (D.regulations || []).filter(test).sort((a, b) => { const fa = +parse(a.date) >= today, fb = +parse(b.date) >= today; return fa !== fb ? (fa ? -1 : 1) : fa ? d3.ascending(a.date, b.date) : d3.descending(a.date, b.date); });
    const ul = el('ul', 'team-rules'); box.appendChild(ul);
    rs.slice(0, 8).forEach((r) => {
      const days = Math.round((+parse(r.date) - today) / 864e5);
      const li = el('li'); const a = el('a'); a.href = '#rules?rule=' + r.id;
      const top = el('span', 'tr-top'); top.append(el('span', 'rule-status', r.status), el('span', 'tr-when' + (days >= 0 && days <= 60 ? ' soon' : ''), days > 0 && days <= 120 && r.precision !== 'month' ? `${r.date_label || dshort(r.date)} · in ${days} days` : (r.date_label || dshort(r.date))));
      a.append(top, el('b', null, r.title), el('span', 'tr-so', r.so || r.impact)); li.appendChild(a); ul.appendChild(li);
    });
    return Math.min(8, rs.length);
  }
  function landedOutlook(box, items) { // ₹/kWh landed today and as an average for 2027-2029 (base scenario)
    landInit();
    const t = el('table', 'rtable'); const hr = el('tr'); ['', 'Today', '2027', '2028', '2029'].forEach((x) => { const th = el('th', null, x); if (!x) th.appendChild(el('span', 'sr-only', 'Product')); hr.appendChild(th); }); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody'); t.appendChild(tb);
    items.forEach(([prod, name]) => {
      const tr = el('tr'); tr.appendChild(el('td', null, name)); const cls = prod === 'ac4h' || prod === 'dc2h' ? 'B' : prod === 'evcell' ? 'E' : 'C';
      ['now', '2027', '2028', '2029'].forEach((y) => {
        const q = bidPrice(prod, y, 'base'); const td = el('td', 'num' + (y === 'now' ? ' strong' : ''));
        if (!q) { td.textContent = '–'; tr.appendChild(td); return; }
        const a = landCalc(q.mid, cls, y !== 'now', q.fx); td.textContent = inr(a.inr);
        if (y !== 'now') td.appendChild(el('span', 'role', `${inr(landCalc(q.lo, cls, true, q.fx).inr)}–${inr(landCalc(q.hi, cls, true, q.fx).inr)}`));
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    const w = el('div', 'table-wrap'); w.appendChild(t); box.appendChild(w); stackLabels(t);
    box.appendChild(el('p', 'sub', 'Rupees per kWh landed in India (China price + freight, insurance and duty; IGST excluded). 2027–2029: yearly average in the base scenario, with the range 8 in 10 outcomes fall in, including China’s 6% export rebate ending on 1 Jan 2027 and the outlook for the rupee.'));
    const b = el('button', 'btn link', 'Change product, year, scenario or project size in the Bidding desk →'); b.type = 'button'; b.addEventListener('click', () => go('bid')); box.appendChild(b);
  }
  // ---------- Materials step: what the materials in 1 kWh of LFP cell cost today (same cost model as the calculator) ----------
  function materialsBill(box) {
    const base = calcBase(); const cc = cellCost(base); const cm = CM(); const w = weekly(); const last = w[w.length - 1] || {};
    const price = +last.cell314; const P = Object.fromEntries(cc.parts.map((p) => [p.k, p]));
    const sp = spotPts(); const li = sp[sp.length - 1] || {};
    const raw = (name) => { const r = rawRow(name); return { price: r.price ? `${r.price}${r.unit === 'per m²' ? '/m²' : '/t'}` : '', when: r.asof, src: r.source, url: r.url, move: r.move, dir: r.direction }; };
    const note = (i) => (cm.notes || [])[i] || {};
    const lines = [
      { g: 'LFP cathode', k: 'li', name: 'Lithium carbonate', qty: `${(cm.cathode_kg * (cm.lc_per_t_lfp || 0.24)).toFixed(2)} kg`, ...{ price: `${fmtUsd0(li.v)}/t`, when: li.d ? shortDay(li.d) : '', src: li.source, url: li.url } },
      { g: 'LFP cathode', k: 'fe', name: 'Iron phosphate', qty: `${(cm.cathode_kg * (cm.fepo4_per_t_lfp || 0.96)).toFixed(2)} kg`, ...raw('Iron phosphate') },
      { g: 'LFP cathode', k: 'proc', name: 'Cathode processing', qty: `${cm.cathode_kg} kg of cathode`, price: `${fmtUsd0(base.proc)}/t`, when: '', src: 'site estimate from SMM prices', url: note(2).url },
      { g: 'Anode', k: 'gr', name: 'Graphite anode', qty: `${cm.anode_kg} kg`, ...raw('Graphite anode') },
      { g: 'Electrolyte', k: 'el', name: 'LFP electrolyte', qty: `${cm.electrolyte_kg} kg`, ...raw('LFP electrolyte') },
      { g: 'Separator', k: 'sep', name: 'Coated separator film', qty: `${cm.separator_m2} m²`, ...raw('Separator') },
      { g: 'Foils', k: 'cu', name: 'Copper foil (copper + rolling)', qty: `${cm.cu_foil_kg} kg`, ...raw('Copper') },
      { g: 'Foils', k: 'al', name: 'Aluminium foil (aluminium + rolling)', qty: `${cm.al_foil_kg} kg`, ...raw('Aluminium') },
      { g: 'Other', k: 'aux', name: 'Binders, carbon, solvent', qty: '', price: 'fixed estimate', src: 'SMM cell cost model', url: note(0).url },
      { g: 'Other', k: 'struct', name: 'Cell case and parts', qty: '', price: 'fixed estimate', src: 'SMM cell cost model', url: note(0).url },
    ].map((l) => ({ ...l, v: (P[l.k] || {}).v || 0, color: (P[l.k] || {}).color }));
    const mat = d3.sum(lines, (l) => l.v); const cath = d3.sum(lines.filter((l) => l.g === 'LFP cathode'), (l) => l.v);
    const pc = (v) => `${Math.round((v / price) * 100)}%`;
    // headline numbers
    const top = el('div', 'mb-top');
    const big = (v, l) => { const d = el('div', 'mb-stat'); d.append(el('b', null, v), el('span', null, l)); top.appendChild(d); };
    big(`${fmtUsd1(mat)}/kWh`, `materials in one kWh of LFP storage cell, ${pc(mat)} of its ${fmtUsd1(price)} price`);
    big(`${fmtUsd1(cath)}/kWh`, `of that is the LFP cathode (${pc(cath)} of the cell price)`);
    big(`${fmtUsd1(P.li.v)}/kWh`, `is the lithium carbonate inside it, at ${fmtUsd0(li.v)}/t`);
    box.appendChild(top);
    // stacked bar of the materials against the cell price
    const bar = el('div', 'stackbar'); box.appendChild(bar);
    const rest = price - mat; stackBar(bar, [...lines.map((l) => ({ label: l.name, color: l.color, v: l.v })), ...(rest > 0 ? [{ label: 'Making the cell, yield loss and margin', color: '--line', v: rest }] : [])], Math.max(price, mat));
    // the bill
    const wrap = el('div', 'table-wrap'); const t = el('table', 'rtable mbill stackable'); wrap.appendChild(t); box.appendChild(wrap);
    const hr = el('tr'); ['Material', 'In 1 kWh', 'Price today', 'Latest move', 'Cost per kWh', 'Share of cell price'].forEach((h, i) => hr.appendChild(el('th', i >= 4 ? 'num' : null, h))); const th = el('thead'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody'); t.appendChild(tb); let lastG = '';
    lines.forEach((l) => {
      if (l.g !== lastG) { lastG = l.g; const gs = lines.filter((x) => x.g === l.g); if (gs.length > 1) { const gr = el('tr', 'mb-g'); const td = el('td'); td.colSpan = 6; td.append(el('b', null, l.g), el('span', null, ` ${fmtUsd1(d3.sum(gs, (x) => x.v))}/kWh · ${pc(d3.sum(gs, (x) => x.v))}`)); gr.appendChild(td); tb.appendChild(gr); } }
      const tr = el('tr'); const n = el('td', 'mb-name'); n.dataset.l = 'Material'; const sw = el('i', 'mb-sw'); sw.style.background = css(l.color); n.append(sw, document.createTextNode(l.name)); tr.appendChild(n);
      const q = el('td', null, l.qty || '—'); q.dataset.l = 'In 1 kWh'; tr.appendChild(q);
      const p = el('td'); p.dataset.l = 'Price today'; p.appendChild(el('b', null, l.price || '—')); if (l.src) { const m = el('span', 'mb-src'); m.append(document.createTextNode(l.when ? `${l.when} · ` : ''), l.url ? link(l.src, l.url) : document.createTextNode(l.src)); p.appendChild(m); } tr.appendChild(p);
      const mv = el('td', 'mb-mv' + (l.dir === 'down' ? ' down' : l.dir === 'up' ? ' up' : ''), l.move || ''); mv.dataset.l = 'Latest move'; tr.appendChild(mv);
      const v = el('td', 'num strong', fmt2(l.v)); v.dataset.l = 'Cost per kWh'; tr.appendChild(v);
      const s = el('td', 'num mb-share'); s.dataset.l = 'Share of cell price'; const b = el('span', 'mb-bar'); const f = el('i'); f.style.width = `${Math.min(100, (l.v / price) * 100 * 3)}%`; f.style.background = css(l.color); b.appendChild(f); s.append(b, document.createTextNode(pc(l.v))); tr.appendChild(s);
      tb.appendChild(tr);
    });
    const tr = el('tr', 'mb-tot'); const a = el('td', null, 'All materials'); a.colSpan = 4; const b2 = el('td', 'num strong', fmt2(mat)); const c2 = el('td', 'num', pc(mat)); tr.append(a, b2, c2); tb.appendChild(tr);
    const foot = el('p', 'sub mb-foot');
    foot.append(document.createTextNode(`US$ per kWh of cell, China prices with 13% VAT removed. Quantities are the site’s cost model for a 314 Ah LFP storage cell (`), link(note(0).source || 'SMM cost model', note(0).url), document.createTextNode(`); the cell price is InfoLink’s 314 Ah average (`), link(`${last.date ? shortDay(parse(last.date)) : ''}`, last.url), document.createTextNode('). '));
    const lk = el('a', null, 'Change any price in the automotive cell cost calculator →'); lk.href = '#calculator'; lk.addEventListener('click', (e) => { e.preventDefault(); go('calculator'); }); foot.appendChild(lk);
    box.appendChild(foot);
  }
  function roadSection(box) {
    const rows = ((D.vehicles || {}).rows || []).filter((r) => r.kwh > 0 && r.group !== 'Reference').sort((a, b) => b.kwh - a.kwh);
    const pick = []; const seen = new Set(); rows.forEach((r) => { const k = r.kwh + r.maker; if (!seen.has(k) && pick.length < 5) { seen.add(k); pick.push(r); } });
    const g = el('div', 'chp-prices'); box.appendChild(g); let ref = null;
    pick.forEach((r) => {
      const x = cvCells(r.kwh); if (!x) return; ref = x;
      const card = el('div', 'chp-card');
      const pr = el('div', 'pp'); pr.append(el('span', 'v', lakhFmt(x.lakh).replace(' lakh', '')), el('span', 'u', ' lakh of cells'));
      card.append(hl('pn', `${r.maker} ${r.model}`, r.url), pr, el('span', 'chip', `${r.kwh} kWh · ${String(r.type || '').replace(/^E-(bus|truck) \(|\)$/g, '')}`));
      g.appendChild(card);
    });
    if (ref) {
      const n = el('p', 'sub'); n.append(document.createTextNode(`EV cell ${fmtUsd1(ref.usd)}/kWh (`), link(ref.evSrc, ref.evUrl), document.createTextNode(`, ${d3.utcFormat('%-d %b')(parse(ref.evDate))}, China, excluding VAT) × pack size × US$1 = ₹${ref.fx.toFixed(2)} (ECB, ${d3.utcFormat('%-d %b')(parse(ref.fxDate))}). Pack sizes as each maker published them.`));
      box.appendChild(n);
    }
    const b = el('button', 'btn link', 'All e-bus and e-truck packs →'); b.type = 'button'; b.addEventListener('click', () => { go('chain/systems'); focusOn('#sec-battery-packs-in-indian-e-buses-and-e-trucks'); }); box.appendChild(b);
  }
  function teamSections(c, section) {
    const F = (rows) => ({ n: rows.length });
    const w = weekly(); const last = w[w.length - 1] || {};
    if (c.id === 'cells') {
      // 0. Chinese cell makers by size, with their published prices
      cellMakerGrid(section('Chinese cell makers by size', (D.cellmakers || {}).about || ''));
      // 1. what is inside a cell price
      const s1 = section('What’s inside a cell price', 'A 314 Ah LFP storage cell, built up from today’s material prices with the site’s cost model, against what it sells for.');
      try {
        const base = calcBase(); const cc = cellCost(base); const price = +last.cell314; const keep = price - cc.total;
        const groups = [['Cathode (lithium, iron phosphate, processing)', '--amber', ['li', 'fe', 'proc']], ['Anode, electrolyte, separator', '--teal', ['gr', 'el', 'sep']], ['Foils, case and other materials', '--indigo', ['cu', 'al', 'aux', 'struct']], ['Making the cell (incl. yield loss)', '--slate', ['loss', 'mfg']]]
          .map(([label, color, ks]) => ({ label, color, v: d3.sum(cc.parts.filter((p) => ks.includes(p.k)), (p) => p.v) }));
        if (keep > 0) groups.push({ label: 'Maker margin', color: '--green', v: keep });
        const bar = el('div', 'stackbar'); s1.appendChild(bar); stackBar(bar, groups, Math.max(price, cc.total));
        const lg = el('div', 'team-legend'); groups.forEach((g) => { const r = el('span'); const i = el('i'); i.style.background = css(g.color); r.append(i, document.createTextNode(`${g.label} `), el('b', null, fmtUsd1(g.v))); lg.appendChild(r); }); s1.appendChild(lg);
        const slope = (cellCost({ ...base, li: base.li + 1000 }).total - cc.total);
        s1.appendChild(el('p', 'team-key', `Every $1,000/t move in lithium carbonate moves the cost of a cell by about ${fmtUsd1(slope)}/kWh. Cost to make ${fmtUsd1(cc.total)}/kWh; market price ${fmtUsd1(price)}/kWh (InfoLink, ${last.date ? shortDay(parse(last.date)) : ''}).`));
        const mb = el('div'); s1.appendChild(mb); renderMargin(mb);
        const lk = el('button', 'btn link', 'Open the automotive cell cost calculator →'); lk.type = 'button'; lk.addEventListener('click', () => go('calculator')); s1.appendChild(lk);
      } catch (e) { console.error(e); s1.appendChild(el('p', 'sub', 'Cost model unavailable.')); }
      // 2. landed in India
      landedOutlook(section('Landed in India, now and 2027–2029', null), [['cell314', '314 Ah storage cell'], ['evcell', 'EV prismatic LFP cell']]);
      // 4. new cells
      const s4 = section('New cells', (D.cellmodels || {}).about || 'New cells from the makers.', F((D.cellmodels || {}).rows || []));
      trackerTable(s4, [...((D.cellmodels || {}).rows || [])].sort((a, b) => d3.descending(a.date, b.date)), [['Cell', (r) => nameCell(r.maker, r.cell)], ['Chemistry', (r) => r.chemistry], ['Size', (r) => r.size || r.format], ['What it claims', (r) => r.spec, 'mk-note'], ['Stage', (r) => nameCell(r.stage, r.when)], ['Source', (r) => { const f = srcCell(r); f.appendChild(el('span', 'role', dshort(r.date))); return f; }]], { limit: 8 });
      // 5. India cell factories
      const pl = ((D.plants || {}).rows || []).filter((r) => r.kind === 'Cells');
      const s5 = section('Cell factories in India', 'Who is making cells in India, how much and when.', F(pl));
      plantsTable(s5, pl);
      // 6. rules
      { const sr = section('Rules that hit cells', 'Duties, testing, incentives and export controls that change the cost or supply of cells. Click one for the full rule.', {}); setN(sr, rulesFor(sr, (r) => (r.affects || []).some((a) => ['Cells', 'Storage cells', 'EV cells', 'Graphite', 'Cathode', 'Lithium'].includes(a)))); }
    }
    if (c.id === 'systems') {
      // 1. what is inside a system price
      const s1 = section('What’s inside a storage system price', 'Split worked out from InfoLink’s weekly China prices, assuming 1 kWh of cells per kWh of system.');
      const cell = +last.cell314, dc2 = +last.dc_2h, ac2 = +last.ac_2h, ac4 = +last.ac_4h;
      const rowsS = [['2-hour AC system', [{ label: 'Cells', color: '--blue', v: cell }, { label: 'Racks, container, cooling, BMS and fire safety', color: '--teal', v: dc2 - cell }, { label: 'Inverter (PCS) and AC side', color: '--orange', v: ac2 - dc2 }], ac2], ['4-hour AC system', [{ label: 'Cells', color: '--blue', v: cell }, { label: 'Everything else (per kWh, spread over 4 hours)', color: '--teal', v: ac4 - cell }], ac4]];
      rowsS.forEach(([name, parts, tot]) => { if (!(tot > 0)) return; const r = el('div', 'team-stack'); r.appendChild(el('b', null, `${name}: ${fmtUsd1(tot)}/kWh`)); const bar = el('div', 'stackbar'); r.appendChild(bar); stackBar(bar, parts.filter((p) => p.v > 0), tot); const lg = el('div', 'team-legend'); parts.forEach((g) => { const x = el('span'); const i = el('i'); i.style.background = css(g.color); x.append(i, document.createTextNode(`${g.label} `), el('b', null, `${fmtUsd1(g.v)} (${Math.round(g.v / tot * 100)}%)`)); lg.appendChild(x); }); r.appendChild(lg); s1.appendChild(r); });
      s1.appendChild(el('p', 'team-key', `Cells are about ${Math.round(cell / ac4 * 100)}% of a 4-hour system and ${Math.round(cell / ac2 * 100)}% of a 2-hour one: the longer the duration, the more the price follows cells. InfoLink, ${last.date ? shortDay(parse(last.date)) : ''}.`));
      // 2. landed in India
      landedOutlook(section('Landed in India, now and 2027–2029', 'For the system, and for the EV cell a pack is built from.'), [['ac4h', '4-hour AC storage system'], ['cell314', '314 Ah storage cell'], ['evcell', 'EV prismatic LFP cell']]);
      // 3. vehicle packs
      const s3 = section('Battery packs in Indian e-buses and e-trucks', (D.vehicles || {}).about || '');
      vehicleCards(s3);
      { const b = el('button', 'btn link', 'The cells these packs are built from: Chinese cell makers by size, on the Cells page →'); b.type = 'button'; b.addEventListener('click', () => { CMK.use = 'Auto'; go('chain/cells'); focusOn('#' + secId('Chinese cell makers by size')); }); s3.appendChild(b); }
      // 4. plants
      const pp = ((D.plants || {}).rows || []).filter((r) => r.kind === 'Packs' || r.kind === 'Storage systems');
      const s4 = section('Pack and storage-system plants in India', (D.plants || {}).about || '', F(pp));
      plantsTable(s4, pp);
      if ((D.plants || {}).about_url) { const p2 = el('p', 'sub'); p2.append(document.createTextNode('Capacity figure: '), link((D.plants || {}).about_source, D.plants.about_url)); s4.appendChild(p2); }
      // 5. swapping and safety standards
      const s5 = section('Battery swapping and safety standards', (D.standards || {}).about || '', F((D.standards || {}).rows || []));
      trackerTable(s5, (D.standards || {}).rows || [], [['Standard or network', (r) => nameCell(r.name, `${r.kind} · ${r.body}`)], ['What it covers', (r) => r.scope, 'mk-note'], ['Applies to', (r) => r.applies], ['Status', (r) => r.status, 'strong'], ['Source', srcCell]], { limit: 9 });
      // 6. fires and recalls
      const s6 = section('Battery fires and recalls', (D.safety || {}).about || '', F((D.safety || {}).rows || []));
      trackerTable(s6, [...((D.safety || {}).rows || [])].sort((a, b) => d3.descending(a.date, b.date)), [['When and where', (r) => nameCell(dshort(r.date), `${r.place}, ${r.country}`)], ['What', (r) => nameCell(r.kind, `${r.operator}. ${r.what}`)], ['Cause as reported', (r) => r.cause, 'mk-note'], ['Lesson published', (r) => r.lesson, 'mk-note'], ['Source', srcCell]], { limit: 6 });
      // 7. rules
      { const sr = section('Rules that hit packs and storage systems', 'Safety standards, duties, recycling and battery passports. Click one for the full rule.', {}); setN(sr, rulesFor(sr, (r) => (r.affects || []).some((a) => ['EV packs', 'BESS', 'EV'].includes(a)) || ['Standards & safety', 'Recycling & passports'].includes(r.area))); }
    }
  }
  function plantsTable(box, rows) {
    const ord = { Running: 0, Expanding: 1, Building: 2, Planned: 3, Announced: 4, Proposed: 5 };
    trackerTable(box, [...rows].sort((a, b) => (ord[a.stage] ?? 9) - (ord[b.stage] ?? 9) || (b.gwh || 0) - (a.gwh || 0)), [['Company', (r) => nameCell(r.company, r.location)], ['What', (r) => r.kind], ['Capacity', (r) => r.capacity], ['Stage', (r) => nameCell(r.stage, r.start)], ['Notes', (r) => r.note, 'mk-note'], ['Source', (r) => { const f = srcCell(r); f.appendChild(el('span', 'role', dshort(r.date))); return f; }]], { limit: 8 });
  }
  // the detailed price pages (lithium, cells, storage systems) shown inside their value-chain step
  const FOLD = { cells: ['cells', 'More on cells', 'Supplier price range, EV cells by size and what big buyers pay in cell tenders.'], systems: ['systems', 'More on storage systems', 'Weekly China prices by duration and the monthly tender awards.'] };
  const OPEN_REF = new Set(); // folded sections the reader opened stay open when the page redraws
  const setN = (sec, n) => { const x = sec.querySelector('.ref-n'); if (x) x.textContent = n ? String(n) : ''; };
  const FOLD_NODES = Object.fromEntries(['cells', 'systems'].map((k) => [k, $(`#page-materials .subpage[data-sub="${k}"]`)]));
  function renderChain() {
    const box = $('#chain-page'); if (!box) return;
    const i = Math.max(0, CHAIN.findIndex((c) => c.id === S.chain)); const c = CHAIN[i];
    box.replaceChildren(); box.style.setProperty('--cc', css(c.color));
    // step switcher
    const nav = el('nav', 'ch-switch'); nav.setAttribute('aria-label', 'Value chain steps');
    CHAIN.forEach((x) => { const b = el('button', null); b.type = 'button'; b.style.setProperty('--cc', css(x.color)); b.setAttribute('aria-current', String(x.id === c.id)); b.append(el('span', 'n', x.n), document.createTextNode(x.name)); b.addEventListener('click', () => go('chain/' + x.id)); nav.appendChild(b); });
    box.appendChild(nav);
    // hero
    const k = chainKey(c);
    const hero = el('header', 'chp-hero rv');
    const orb = el('span', 'ch-orb big'); orb.appendChild(svgIcon(c.icon, 40));
    const ht = el('div'); ht.append(el('p', 'ch-eyebrow', `Step ${c.n} · ${c.name}`), el('h2', 'chp-title', c.title), el('p', 'chp-say', c.say));
    hero.append(orb, ht);
    if (k) { const kv = el('div', 'chp-key'); kv.append(el('span', 'l', k.label), el('b', null, k.value + (k.unit || '')), el('span', 'm' + dirClass(k.dir), k.move)); if (k.row) kv.appendChild(el('span', 'k-age', k.row.asof)); const om = OUT_MAT[c.key[1]]; const o = om && outlookEl(om, 'k-out'); if (o) { const b = el('button', 'k-outb'); b.type = 'button'; b.append(o, el('span', 'go', ' See the forecast ›')); b.addEventListener('click', () => openForecast(om, `Step ${c.n} · ${c.name}`)); kv.appendChild(b); } hero.appendChild(kv); }
    if (c.id === 'enduse') { const g2 = gridKey(); if (g2) { hero.classList.add('two'); const kv = el('div', 'chp-key chp-key2'); kv.append(el('span', 'l', 'On the grid: ' + g2.label.charAt(0).toLowerCase() + g2.label.slice(1)), el('b', null, g2.value + g2.unit), el('span', 'm', g2.move)); hero.appendChild(kv); } }
    box.appendChild(hero);
    const section = (t, sub, fold) => {
      if (!fold) { const s = el('section', 'chp-sec rv'); s.id = secId(t); s.appendChild(el('h3', 'chp-h', t)); if (sub) s.appendChild(el('p', 'sub', sub)); box.appendChild(s); return s; }
      const s = el('details', 'chp-sec chp-ref rv'); s.id = secId(t); // reference material: a one-line heading until opened
      const sm = el('summary'); sm.append(el('h3', 'chp-h', t), el('span', 'ref-n', fold.n != null ? String(fold.n) : ''), el('span', 'ref-go', 'Show')); s.appendChild(sm);
      if (sub) s.appendChild(el('p', 'sub', sub));
      s.open = OPEN_REF.has(s.id);
      s.addEventListener('toggle', () => { sm.lastChild.textContent = s.open ? 'Hide' : 'Show'; if (s.open) { OPEN_REF.add(s.id); if (s._fill) s._fill(); } else OPEN_REF.delete(s.id); });
      box.appendChild(s); return s;
    };
    if (c.id === 'enduse') { try { roadSection(section('On the road: electric buses and trucks', 'What the cells in published e-bus and e-truck packs cost at today’s EV cell price. Cells only: the pack adds the BMS, cooling and casing, and importing adds freight and duty.')); } catch (e) { console.error(e); } }
    if (c.chart) {
      const CT = { lithium: ['Lithium carbonate price, US$ per tonne', 'China battery-grade lithium carbonate: Guangzhou futures (most-traded contract) and spot, including 13% VAT. Hover for each reading and its source.'],
        cells: ['Battery cell prices, US$ per kWh', '314 Ah LFP storage cell (InfoLink China average) and prismatic LFP EV cell (TrendForce average), excluding VAT. Hover for each reading and its source.'],
        systems: ['Storage system prices, US$ per kWh', 'China liquid-cooled storage containers (InfoLink weekly), excluding VAT. Hover for each reading and its source.'],
        tenders: ['On the grid: India storage tenders over time', 'Lowest winning bid of each tender, ₹ lakh per MW per month. Click a dot to open its source.'] }[c.chart];
      const s = section(CT[0], CT[1]);
      const cb = el('div', 'chart');
      const pts = (rows, key) => rows.map((r) => ({ d: parse(r.date), v: +r[key], source: r.source || 'InfoLink' })).filter((p) => p.v > 0);
      const spanOf = (dates) => { const ds = dates.filter(Boolean).map((x) => +parse(x)); return ds.length ? (d3.max(ds) - d3.min(ds)) / 864e5 : 0; };
      const chainSpan = c.chart === 'systems' ? spanOf(weekly().map((r) => r.date)) : c.chart === 'cells' ? spanOf([...(D.cell314 || []), ...((D.evcells || {}).series || [])].map((r) => r.date)) : 0;
      const draw = () => {
        const o = { rangeDays: effRange('chain', chainSpan) };
        if (c.chart === 'lithium') timeChart(cb, [{ name: 'Li₂CO₃ futures', color: css('--l1'), points: futHist(), since: FUT_SINCE() }, { name: 'Li₂CO₃ spot', color: css('--l4'), points: spotAll() }], { fmt: fmtUsd0, ...o });
        else if (c.chart === 'cells') timeChart(cb, [{ name: '314 Ah storage', color: css('--l2'), points: pts([...(D.cell314 || [])].sort((x, y) => d3.ascending(x.date, y.date)), 'usd_kwh') }, { name: 'EV cell', color: css('--l5'), points: pts((D.evcells || {}).series || [], 'usd_kwh') }], { fmt: fmtUsd1, ...o });
        else if (c.chart === 'systems') timeChart(cb, [{ name: '2-hour AC', color: css('--l1'), points: pts(weekly(), 'ac_2h') }, { name: '4-hour AC', color: css('--l3'), points: pts(weekly(), 'ac_4h') }, { name: '2-hour DC block', color: css('--l5'), points: pts(weekly(), 'dc_2h') }], { fmt: fmtUsd1, ...o });
      };
      if (c.chart !== 'tenders') { const sg = el('div', 'seg chp-range'); sg.dataset.rangeFor = 'chain'; sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Time range'); s.appendChild(sg); rangeSeg('chain', draw, chainSpan); }
      s.appendChild(cb); draw();
      const FK = { lithium: ['lithium'], cells: ['cell_ess', 'cell_ev'], systems: ['sys4', 'sys2', 'dc2'] }[c.chart];
      if (FK) {
        const eb = `Step ${c.n} · ${c.name}`;
        expandBtn(s, FK, FK[0], eb, c.chart === 'systems' ? 'Full chart' : 'Full chart & forecast');
        cb.classList.add('zoomable'); cb.title = 'Click for the full chart' + (c.chart === 'systems' ? '' : ' and forecast');
        cb.addEventListener('click', () => { FC.fc = true; openFull(FK, FK[0], eb, cb); });
      }
      if (c.chart === 'tenders') { tenderChart(cb, stTenders()); const lg = el('div', 'tlegend'); [['--blue', '2-hour'], ['--orange', '4-hour']].forEach(([cc, t]) => { const x = el('span'); const i2 = el('i', 'dt'); i2.style.background = css(cc); x.append(i2, document.createTextNode(t)); lg.appendChild(x); }); s.appendChild(lg); }
    }
    if (c.id === 'materials') { const s = section('What the materials in a cell cost today', 'One kWh of LFP storage cell, material by material, from today’s prices.'); try { materialsBill(s); } catch (e) { console.error(e); s.appendChild(el('p', 'sub', 'Cost model unavailable.')); } }
    const OUTSEC = { mining: ['lithium', 'Lithium carbonate: where the price could go', ['lithium']], materials: ['cathode', 'LFP cathode: where the price could go', ['cathode', 'lithium']], cells: ['cell_ess', '314 Ah storage cell: where the price could go', ['cell_ess', 'cell_ev']] }[c.id];
    if (OUTSEC) {
      const [mat, title, keys] = OUTSEC;
      const s = section(title, 'Base scenario from the 2–3 year outlook, up to late 2029. The band holds 8 in 10 simulated outcomes. The time range applies both ways (1M: the last month and the next); click the chart for the other scenarios and the yearly ranges.');
      const ot = outlookEl(mat, 'olk big', true); if (ot) s.appendChild(ot);
      const og = el('div', 'seg chp-range'); og.dataset.rangeFor = 'outlook'; og.setAttribute('role', 'group'); og.setAttribute('aria-label', 'Time range'); s.appendChild(og);
      const cb = el('div', 'chart zoomable'); s.appendChild(cb); cb.title = 'Click for the full forecast';
      const eb = `Step ${c.n} · ${c.name}`;
      expandBtn(s, keys, mat, eb, 'Full forecast');
      cb.addEventListener('click', () => openForecast(mat, eb));
      const lg = el('div', 'ol-legend'); s.appendChild(lg);
      if (mat === 'lithium' && (D.forecasts || []).length) { // outside forecasts, one line
        const p = el('p', 'ol-analysts'); p.id = 'ol-analysts'; p.appendChild(el('b', null, 'What analysts expect (forecasts, not facts): '));
        D.forecasts.forEach((f, i) => { if (i) p.appendChild(document.createTextNode(' · ')); const a = link(`${f.who}, ${f.period.replace(/\s*\(.*\)/, '')}: ${f.low === f.high ? fmtUsd0(f.low) : `${fmtUsd0(f.low)}–${fmtUsd0(f.high)}`}`, f.url); a.title = f.source; p.appendChild(a); });
        p.appendChild(document.createTextNode('. US$ per tonne, China spot.')); s.appendChild(p);
      }
      const hist = (FC_SERIES[mat] || {}).hist ? FC_SERIES[mat].hist() : [];
      // the range applies both ways, as in the full view: 1M shows the last month and the next one; All shows every reading and the forecast to late 2029
      const drawO = () => ensureScen(() => { if (!cb.isConnected) return; const f = fcData(D.scen, mat, 'base', false); if (f) fcChart(cb, { hist, rangeDays: S.range.outlook, fmt: FC_SERIES[mat].fmt, fc: f, color: css('--l2'), legend: lg, height: 260, compact: true }); else cb.appendChild(el('div', 'empty', 'The outlook is not available yet.')); });
      rangeSeg('outlook', drawO); drawO();
    }
    // prices
    const steps = allPrices();
    const rows = c.flow.flatMap((f) => (steps[f] || {}).rows || []);
    if (rows.length) {
      const s = section('Prices', { mining: 'Latest public price for each item, in US$. Lithium carbonate is a China price including 13% VAT; spodumene and lithium hydroxide are import prices into Asia, without VAT.', materials: 'Latest public price for each item, in US$. China prices, including 13% VAT, as quoted there.', cells: 'Latest public price for each item, in US$ excluding China\u2019s 13% VAT.', systems: 'Latest public price for each item, in US$ excluding VAT. Use the weekly spot price for today\u2019s equipment cost; the tender-award average shows what Chinese projects actually paid.' }[c.id] || 'Latest public price for each item, in US$.');
      const g = el('div', 'chp-prices');
      rows.forEach((r) => {
        const card = el('div', 'chp-card'); if (r.key != null) card.id = priceId(r.key);
        const pr = el('div', 'pp'); pr.append(el('span', 'v', r.price), el('span', 'u', UNIT_SHORT[r.unit] || (r.unit ? ' ' + r.unit : '')));
        card.append(el('div', 'pn', r.name), pr);
        if (r.move) card.appendChild(el('span', 'chip' + dirClass(r.direction), r.move));
        if (r.desc && (c.id === 'cells' || c.id === 'systems')) card.appendChild(el('div', 'pd', r.desc));
      { const o = r.mat && outlookEl(r.mat, 'olk'); if (o) card.appendChild(o); }
        const meta = el('div', 'pm'); meta.append(document.createTextNode(r.asof + ' · '), link(r.source, r.url), document.createTextNode(' '), ageTag(r)); card.appendChild(meta);
        g.appendChild(card);
      });
      s.appendChild(g);
    }
    try { teamSections(c, section); } catch (e) { console.error(e); }
    if (FOLD[c.id] && FOLD_NODES[FOLD[c.id][0]]) {
      const [sub, title, say] = FOLD[c.id]; const node = FOLD_NODES[sub];
      const s = section(title, say, {}); s.classList.add('chp-fold'); node.hidden = false; node.classList.add('folded'); s.appendChild(node);
      let done = false; s._fill = () => { if (done) return; done = true; const prev = S.sub; S.sub = sub; try { ({ cells: renderCells, systems: renderSystems })[sub](); } catch (e) { console.error(e); } S.sub = prev; };
      if (s.open) s._fill();
    }
    if (c.id === 'enduse') {
      const s = section('On the grid: latest India storage tenders', 'What state utilities pay the project owner each month for every MW of storage, for 12–15 years. Lowest winning bid of the latest tenders.');
      const g = el('div', 'chp-prices');
      stTenders().slice(-4).reverse().forEach((t) => {
        const card = el('div', 'chp-card');
        const pr = el('div', 'pp'); pr.append(el('span', 'v', `₹${t.low}`), el('span', 'u', ' lakh/MW/month'));
        card.append(el('div', 'pn', t.label), pr, el('span', 'chip', `${t.hours}-hour · ${t.state}`));
        const meta = el('div', 'pm'); meta.append(document.createTextNode(d3.utcFormat('%-d %b %Y')(parse(t.date)) + ' · '), link(t.source, t.url)); card.appendChild(meta);
        g.appendChild(card);
      });
      s.appendChild(g);
      const b = el('button', 'btn link', 'All India storage tenders and project costs →'); b.type = 'button'; b.addEventListener('click', () => go('storage')); s.appendChild(b);
    }
    // risk
    const R = D.risk; const mats = c.risk.map((id) => ((R || {}).materials || []).find((m) => m.id === id)).filter(Boolean);
    if (mats.length) {
      const s = section('Risk', 'Risk navigator scores for the next 3 months, 0–10 (higher is riskier for a buyer).');
      const g = el('div', 'chp-risk');
      mats.forEach((m) => {
        const b = el('button', 'chp-rcard'); b.type = 'button';
        b.append(el('b', null, m.short));
        const r1 = el('span', 'rr'); r1.append(el('span', 'l', 'Price'), riskChip(m.h3.price)); const r2 = el('span', 'rr'); r2.append(el('span', 'l', 'Supply'), riskChip(m.h3.supply));
        b.append(r1, r2); b.addEventListener('click', () => { RISK.sel = m.id; RISK.open = true; go('risk'); }); g.appendChild(b);
      });
      s.appendChild(g);
    }
    // dates and rule changes for this step
    const cu = comingUp(c.id, 6);
    if (cu.length) {
      const s = section('Coming up', 'Dates and rule changes that concern this step.'); const ul = el('ul', 'dates'); s.appendChild(ul); datesList(ul, cu.slice(0, 3));
      if (cu.length > 3) { const b = el('button', 'btn link small', `Show ${cu.length - 3} more`); b.type = 'button'; b.addEventListener('click', () => { datesList(ul, cu); b.remove(); }); s.appendChild(b); }
    }
    // news
    const ns = sortedNews().filter((n) => c.cats.includes(n.category)).slice(0, 3);
    if (ns.length) {
      const s = section('News', null);
      const ul = el('ul', 'newslist compact'); ns.forEach((n) => ul.appendChild(newsItem(n))); s.appendChild(ul);
      const b = el('button', 'btn link', 'All news →'); b.type = 'button'; b.addEventListener('click', () => { S.news.cat = ''; go('news'); }); s.appendChild(b);
    }
    // previous / next
    const pn = el('div', 'chp-pn');
    if (i > 0) { const b = el('button', 'chp-prev'); b.type = 'button'; b.append(el('small', null, '← Previous'), el('b', null, CHAIN[i - 1].name)); b.addEventListener('click', () => go('chain/' + CHAIN[i - 1].id)); pn.appendChild(b); } else pn.appendChild(el('span'));
    if (i < CHAIN.length - 1) { const b = el('button', 'chp-next'); b.type = 'button'; b.append(el('small', null, 'Next →'), el('b', null, CHAIN[i + 1].name)); b.addEventListener('click', () => go('chain/' + CHAIN[i + 1].id)); pn.appendChild(b); }
    box.appendChild(pn);
    { const rp = !S.resizing; requestAnimationFrame(() => reveal(box, rp)); }
    refocus();
  }
  function refocus() { if (S.focusSel && Date.now() < S.focusUntil) requestAnimationFrame(() => { const e = $(S.focusSel); if (!e) return; const sec = e.closest('.rv'); if (sec) sec.classList.remove('pre'); e.scrollIntoView({ block: blockFor(e) }); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1800); }); }

  // ---------- tabs ----------
  const RENDER = { bid: renderBid, overview: renderOverview, materials: renderMaterialsPage, news: renderNews, calculator: () => { renderCalc(); renderLanded(); }, storage: renderStorage, stocks: renderStocks, chain: renderChain, risk: renderRisk, rules: renderRules, cvo: renderCvo };
  const NAV = { cur: null };
  // jargon explained where it first appears on a page (dotted underline, hover or tap for the meaning)
  const GLOSS = [
    [/lakh(?: per |\/)MW(?: per |\/|-)month/, 'A monthly payment of lakh rupees (₹1 lakh = ₹100,000) for each megawatt of storage, for the life of the contract.'],
    [/\bP10[–-]P90\b/, '8 in 10 simulated outcomes fall between P10 and P90.'], [/\bP50\b/, 'The middle of the simulated outcomes: half above, half below.'],
    [/\bGFEX\b|Guangzhou Futures Exchange/, 'Guangzhou Futures Exchange, where China\u2019s lithium carbonate futures trade.'],
    [/\bCIF\b/, 'Cost, insurance and freight: the price delivered to the Indian port, on which customs duty is charged.'],
    [/\bFOB\b/, 'Free on board: the export price at the Chinese port, before freight and insurance.'],
    [/\bBCD\b/, 'Basic customs duty, India\u2019s main import duty.'], [/\bIGST\b/, 'Integrated GST on imports; businesses normally claim it back.'],
    [/\bVGF\b/, 'Viability gap funding: a government grant towards the build cost of a storage project.'],
    [/\bEPC\b/, 'Engineering, procurement and construction: a turnkey contract to build a project.'],
    [/\bPLI\b/, 'Production-linked incentive: India\u2019s scheme that pays makers for each unit they produce.'],
    [/\bLFP\b/, 'Lithium iron phosphate: the cell chemistry used in most storage systems, buses and trucks.'],
    [/\bBESS\b/, 'Battery energy storage system.'], [/\bLME\b/, 'London Metal Exchange, the world benchmark for copper and aluminium.'],
    [/\bBMS\b/, 'Battery management system: the electronics that monitor and protect the cells.'], [/\bPCS\b/, 'Power conversion system: the inverter between the batteries and the grid.'],
  ];
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('abbr.gl'); if (a) showToast(`${a.textContent}: ${a.title}`); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches && e.target.matches('abbr.gl')) showToast(`${e.target.textContent}: ${e.target.title}`); });
  function glossify(root) {
    if (!root) return; const used = new Set();
    const skip = (n) => n.parentElement && n.parentElement.closest('button, a, svg, abbr, input, select, option, script, style, .tick, .ticker, label');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim().length > 2 && !skip(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      for (let i = 0; i < GLOSS.length; i++) {
        if (used.has(i)) continue; const m = GLOSS[i][0].exec(n.nodeValue); if (!m) continue;
        used.add(i); const after = n.splitText(m.index); after.nodeValue = after.nodeValue.slice(m[0].length);
        const ab = document.createElement('abbr'); ab.className = 'gl'; ab.title = GLOSS[i][1]; ab.tabIndex = 0; ab.textContent = m[0];
        n.parentNode.insertBefore(ab, after); break;
      }
    });
  }
  function deskNav(tab) { // the bidding desk's three views
    const pg = $(`#page-${tab}`); if (!pg) return;
    let n = $(':scope > .desk-nav', pg);
    if (!n) { n = el('nav', 'desk-nav'); n.setAttribute('aria-label', 'Bidding desk'); const h = $(':scope > .pg-card', pg); if (h) h.after(n); else pg.prepend(n); }
    n.replaceChildren();
    [['bid', 'Landed cost and outlook'], ['calculator', 'Automotive cell cost'], ['storage', 'India tenders and EPC']].forEach(([t, l]) => { const b = el('button', null, l); b.type = 'button'; b.setAttribute('aria-current', String(t === tab)); b.addEventListener('click', () => go(t)); n.appendChild(b); });
  }
  function go(route, push = true, nav = false) {
    const y0 = window.scrollY; // before the old page is hidden and the document shrinks
    const path = String(route || 'overview').split('?')[0];
    if (LEGACY[path] && LEGACY[path] !== path && !push) { try { history.replaceState(history.state, '', '#' + LEGACY[path]); NAV.cur = LEGACY[path]; } catch (e) { /* ignore */ } } // old links land on the new page
    let [tab, sub] = (LEGACY[path] || path).split('/');
    if (!TABS.includes(tab)) tab = 'overview';
    if (tab === 'materials' && SUBS.includes(sub)) S.sub = sub;
    if (tab === 'chain' && sub) S.chain = sub;
    if (tab === 'materials') S.sub = 'all'; // the lithium, cells and systems price pages now live inside the value-chain steps
    S.tab = tab; hideTip();
    if (tab === 'chain' || tab === 'materials') loadHistory(); // long histories only where a chart uses them
    $$('.page').forEach((p) => { p.hidden = p.dataset.page !== tab; });
    $$('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === ({ chain: 'overview', materials: 'overview', brief: 'overview', storage: 'bid', calculator: 'bid' }[tab] || tab))));
    $$('.subpage').forEach((p) => { p.hidden = p.dataset.sub !== S.sub; });
    $$('#page-materials .subnav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sub === S.sub)));
    if (push) { // a real step in the browser history, so Back returns here (with the scroll position)
      const h = '#' + (tab === 'materials' && S.sub !== 'all' ? 'materials/' + S.sub : tab === 'chain' ? 'chain/' + (S.chain || 'mining') : tab);
      try { if (location.hash !== h) { history.replaceState({ ...(history.state || {}), y: y0 }, ''); history.pushState({ y: 0 }, '', h); } } catch (e) { /* ignore */ }
      NAV.cur = location.hash.slice(1) || 'overview';
    }
    try { pageHero(tab); RENDER[tab](); pageHero(tab); if (tab === 'rules') renderRules(); if (['bid', 'calculator', 'storage'].includes(tab)) deskNav(tab); } catch (e) { console.error(e); }
    if (tab === 'news' || tab === 'rules') visitSeenTab(tab);
    if (tab !== 'overview' && tab !== 'chain') { // every other page: panels rise in like the overview (off for reduced motion)
      const pg = $(`#page-${tab}`);
      if (pg) { $$(':scope > .panel, :scope > .pg-card, :scope > .subpage > .panel, :scope > .calc-simple > .panel, :scope > .risk-grid > .panel', pg).forEach((n) => n.classList.add('rv')); const rp = !S.resizing; requestAnimationFrame(() => reveal(pg, rp)); }
    }
    if (push) window.scrollTo({ top: 0 });
    if (nav) applyParams(route);
    requestAnimationFrame(() => { try { glossify($(`#page-${tab}`)); } catch (e) { console.error(e); } });
  }
  const TAB_ICON = { overview: 'chain', news: 'news', rules: 'rules', bid: 'calc', calculator: 'calc', stocks: 'trend', risk: 'shield', cvo: 'truck' };
  { const br = $('.brand'); if (br) br.addEventListener('click', (e) => { e.preventDefault(); if (S.tab === 'overview') window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); else go('overview'); }); }
  $$('.tab').forEach((b) => { const ic = el('span', 'tab-ic'); ic.appendChild(svgIcon(TAB_ICON[b.dataset.tab] || 'map', 22)); b.prepend(ic); b.addEventListener('click', () => go(b.dataset.tab)); });
  { const sk = $('#skip'); if (sk) sk.addEventListener('click', () => { const m = $('main'); m.setAttribute('tabindex', '-1'); m.focus(); window.scrollTo({ top: $('main').offsetTop - 10 }); }); }
  $$('#page-materials .subnav button').forEach((b) => b.addEventListener('click', () => go('materials/' + b.dataset.sub)));
  $$('[data-goto]').forEach((b) => b.addEventListener('click', () => go(b.dataset.goto)));
  // Back and Forward: re-show the page (or only open or close the chart overlay) and restore the scroll position
  try { history.scrollRestoration = 'manual'; } catch (e) { /* ignore */ }
  function onNav() {
    const h = location.hash.slice(1) || 'overview'; if (h === NAV.cur) return;
    const same = h.split('?')[0] === String(NAV.cur || '').split('?')[0];
    NAV.cur = h;
    if (same) { applyParams(h); return; }
    go(h, false, true);
    const y = (history.state || {}).y; requestAnimationFrame(() => window.scrollTo({ top: y || 0, behavior: 'instant' }));
  }
  window.addEventListener('popstate', onNav); window.addEventListener('hashchange', onNav);
  // links to one view: #chain/cells?chart=cell_ess&fc=1, #news?story=n12, #rules?rule=bcd
  function applyParams(h) {
    if (S.tab === 'cvo' && D.cvo) { cvoReadHash(h); paintCvo(); }
    const q = new URLSearchParams(String(h || '').split('?')[1] || '');
    const ch = q.get('chart');
    if (ch && FC_SERIES[ch]) { FC.fc = q.get('fc') !== '0'; if (q.get('scen')) FC.scen = q.get('scen'); openFull(FC_GROUP[ch] || [ch], ch, eyebrowNow(), null, false); }
    else closeFull(true);
    const flash = (id) => setTimeout(() => { const t = document.getElementById(id); if (!t) return; t.scrollIntoView({ behavior: 'auto', block: 'center' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1800); }, 60);
    const sid = q.get('story');
    if (sid && S.tab === 'news') {
      Object.assign(S.news, { q: '', cat: '', seg: '', high: false, today: false, old: false }); const ns = $('#news-search'); if (ns) ns.value = '';
      const show = () => { renderNews(); if (!document.getElementById('story-' + sid)) { S.news.shown = 1e4; renderNews(); }
        flash('story-' + sid); setTimeout(() => openBrief(document.getElementById('story-' + sid)), 80); };
      if ((D.news || []).some((n) => n.id === sid)) show();
      else loadArchive().then(() => { S.news.old = (D.newsArchive || []).some((n) => n.id === sid); S.news.key = null; show(); });
    }
    if (S.tab === 'stocks') renderStocks(); // #stocks?co=catl opens one company
    const rid = q.get('rule');
    if (rid && S.tab === 'rules') {
      Object.assign(RULES, { region: '', area: '', status: '', q: '', all: true }); const sr = $('#rules-search'); if (sr) sr.value = ''; ['#rules-area', '#rules-status'].forEach((x) => { const e = $(x); if (e) e.value = ''; });
      renderRules(); flash('rule-' + rid);
    }
  }
  function eyebrowNow() { const c = CHAIN.find((x) => x.id === S.chain); return S.tab === 'chain' && c ? `Step ${c.n} · ${c.name}` : S.tab === 'risk' ? 'Risk · outlook' : 'LeyBatt Pulse'; }
  function shareUrl(hash) { return location.href.split('#')[0] + '#' + hash; }
  function copyLink(hash, what = 'Link') {
    const url = shareUrl(hash);
    const done = () => showToast(`${what} copied. Paste it anywhere to open this view.`);
    try { navigator.clipboard.writeText(url).then(done, () => window.prompt('Copy this link:', url)); } catch (e) { window.prompt('Copy this link:', url); }
  }
  function showToast(msg) { const t = $('#toast'); if (!t) return; t.replaceChildren(el('span', null, msg)); t.hidden = false; clearTimeout(showToast.t); showToast.t = setTimeout(() => { t.hidden = true; }, 3200); }
  function shareBtn(hash, label = 'Copy link', what) { const b = el('button', 'share-btn'); b.type = 'button'; b.title = 'Copy a link to this'; b.setAttribute('aria-label', label); b.append(svgIcon('link', 15), el('span', null, label)); b.addEventListener('click', (e) => { e.stopPropagation(); copyLink(typeof hash === 'function' ? hash() : hash, what); }); return b; }

  // ---------- inputs ----------
  $('#news-search').addEventListener('input', (e) => { S.news.q = e.target.value; renderNews(); });
  $('#news-topic').addEventListener('change', (e) => { S.news.cat = e.target.value; renderNews(); });

  // ---------- CSV ----------
  $$('[data-csv]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.csv; const rows = key === 'indiatenders' ? ((D.indiastorage || {}).tenders || []) : key === 'tenders' ? ((D.tenders || {}).rows || []) : key === 'evseries' ? ((D.evcells || {}).series || []) : key === 'allprices' ? allPrices().flatMap((st) => st.rows.map(({ chart, ...r }) => r)) : D[key] || []; if (!rows.length) return;
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = `leybatt-pulse-${key}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }));

  // ---------- theme ----------
  const themes = ['light', 'dark'];
  let theme = store.get('bmi-theme') || 'light'; // always opens light; the Theme button switches to dark for the visit
  if (!themes.includes(theme)) theme = 'light'; // older 'auto' choice falls back to light
  const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', theme);
    { const tb = $('#theme-btn'); tb.replaceChildren(el('span', 'th-l', 'Theme: '), document.createTextNode(theme[0].toUpperCase() + theme.slice(1))); }
  };
  $('#theme-btn').addEventListener('click', () => { theme = themes[(themes.indexOf(theme) + 1) % 2]; store.set('bmi-theme', theme); applyTheme(); go(S.tab, false); });
  applyTheme();

  let rt, rw = window.innerWidth; window.addEventListener('resize', () => { // width changes only: phones fire resize while scrolling
    if (Math.abs(window.innerWidth - rw) < 2) return; rw = window.innerWidth;
    clearTimeout(rt); rt = setTimeout(() => { S.resizing = true; try { go(S.tab, false); } finally { S.resizing = false; } }, 150);
  });

  // ---------- load ----------
  Promise.all([...FILES, 'scenarios'].map((f) => fetch(`data/${f}.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
    .then((res) => {
      FILES.forEach((f, i) => { D[f] = res[i]; }); D.scen = res[FILES.length]; // the 2-3 year outlook comes in the same round, so pages draw once
      try { normalizeData(); } catch (e) { console.error(e); }
      visitInit();
      renderHeader();
      NAV.cur = location.hash.slice(1) || 'overview';
      go(NAV.cur, false, true);
      startFresh();
      // the outlook loads next; pages that show outlook lines redraw quietly when it arrives
      pollLive();
      setTimeout(() => loadArchive(), 2500);
    });
  // number columns: right-align the heading over a column of right-aligned numbers (all tables, whenever they are drawn)
  function alignNumHeads() {
    $$('table').forEach((t) => {
      if (t.closest('.cmgrid')) return;
      const body = t.tBodies[0]; const head = t.tHead; if (!body || !head || !head.rows.length) return;
      const hr = head.rows[head.rows.length - 1];
      const numCol = new Set(); [...body.rows].slice(0, 4).forEach((r) => { let c = 0; [...r.cells].forEach((td) => { if (td.classList.contains('num')) numCol.add(c); c += td.colSpan || 1; }); });
      let c = 0; [...hr.cells].forEach((th) => { if (numCol.has(c) && !th.classList.contains('numh')) th.classList.add('numh'); c += th.colSpan || 1; });
    });
    // a table that scrolls sideways can be reached and scrolled with the keyboard
    const used = new Set($$('.table-wrap[role="region"]').map((w) => w.getAttribute('aria-label')));
    $$('.table-wrap').forEach((w) => { if (w.hasAttribute('tabindex')) return;
      let t = null; for (let s = w.previousElementSibling; s && !t; s = s.previousElementSibling) if (/^H[2-4]$/.test(s.tagName)) t = s;
      if (!t) { const h = w.closest('section, .panel'); t = h && h.querySelector('h2, h3, h4'); }
      const base = `${t ? t.textContent.trim() : 'Table'} (table)`; let lab = base, i = 2; while (used.has(lab)) lab = `${base} ${i++}`; used.add(lab);
      w.tabIndex = 0; w.setAttribute('role', 'region'); w.setAttribute('aria-label', lab); });
  }
  { let q = 0; new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; alignNumHeads(); }); }).observe(document.body, { childList: true, subtree: true }); }
  // the header search (assets/search.js) reads the site's data and navigates through these
  window.LBP = { showTip, hideTip, onLeave, D, S, CHAIN, FC_SERIES, OL_MATS, RISK, GLOSS, UNIT_SHORT, go, focusOn, priceId, secId, allPrices, renderRisk, jumpOutlook, reduced, el, css,
    liFut: () => liFut(), futHist: () => futHist(), loadHistory: () => loadHistory(), smmSpot: () => smmSpot(), ptsOf, weekly, bidPrice: (...a) => bidPrice(...a), landCalc: (...a) => landCalc(...a), land: () => { landInit(); return LAND; } };
  // long price histories, refreshed nightly by GitHub: lithium futures (since Jul 2023), LME copper and aluminium (since 2018), ECB rates
  function loadHistory() {
    if (loadHistory.started) return; loadHistory.started = true;
    const get = (n) => fetch(`data/history/${n}.csv`, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
    Promise.all(['lithium_futures', 'copper', 'aluminium', 'fx'].map(get)).then(([li, cu, al, fx]) => {
      const rows = (t) => (t || '').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length > 1 && /^\d{4}-/.test(r[0]));
      const rates = rows(fx).map((r) => [r[0], +r[2]]).filter((r) => r[1] > 1).sort((a, b) => d3.ascending(a[0], b[0]));
      let i = 0; const rateOn = (day) => { while (i + 1 < rates.length && rates[i + 1][0] <= day) i++; return rates[i] && rates[i][0] <= day ? rates[i][1] : null; };
      const lith = [];
      rows(li).sort((a, b) => d3.ascending(a[0], b[0])).forEach((r) => { const k = rateOn(r[0]); if (k && +r[1] > 0) lith.push({ d: parse(r[0]), v: Math.round(+r[1] / k), source: 'Guangzhou Futures Exchange daily close (via Sina Finance), converted at the ECB rate' }); });
      const lme = (t) => rows(t).map((r) => ({ d: parse(r[0]), v: +r[1], source: r[2] || 'LME cash settlement' })).filter((p) => p.v > 0).sort((a, b) => a.d - b.d);
      D.hist = { lithium: lith, copper: lme(cu), aluminium: lme(al) };
      if (S.tab === 'chain' || S.tab === 'materials') { S.resizing = true; try { RENDER[S.tab](); } finally { S.resizing = false; } }
      if (typeof drawFull === 'function') drawFull();
    });
  }
})();
