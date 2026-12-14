// CV outlook check: compares the model's base case with data/cvo_observed.json and records any status change.
// Run after updating data/cvo_observed.json:  node scripts/cvo_check.js   (add --init to record statuses without logging changes)
// It writes only the "status" and "changes" fields of data/cvo_observed.json. It never changes the model.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const E = require(path.join(root, 'assets/cvo-engine.js'));
const C = require(path.join(root, 'assets/cvo-check.js'));
const M = JSON.parse(fs.readFileSync(path.join(root, 'data/cvoutlook.json'), 'utf8'));
const file = path.join(root, 'data/cvo_observed.json');
const O = JSON.parse(fs.readFileSync(file, 'utf8'));
const init = process.argv.includes('--init');
const ist = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const fmt = { usd: (v) => `$${Math.round(v)}/kWh`, inr: (v) => `₹${v.toFixed(1)}/kg`, units: (v) => `${(v / 1e6).toFixed(2)} million`, pct: (v) => (v * 100 >= 9.95 ? (v * 100).toFixed(0) : (v * 100).toFixed(1)) + '%', ratio: (v) => `${v.toFixed(2)}× diesel` };
const rows = C.evaluate(M, O, E.run(M, 'Base'));
O.status = O.status || {}; O.changes = O.changes || [];
let n = 0;
rows.forEach((r) => {
  const s = C.status(r), prev = O.status[r.id] && O.status[r.id].s;
  const obsTxt = r.obsLabel || fmt[r.fmt](r.ov);
  const text = `${r.label}: ${C.statusText(r).toLowerCase()} (model ${fmt[r.fmt](r.mv)}, latest ${obsTxt}, ${r.when})`;
  if (!init && prev !== s) { O.changes.push({ date: ist, id: r.id, from: prev || null, to: s, text, url: r.url }); n++; }
  O.status[r.id] = { s, gap: Math.round(r.gap * 1000) / 1000 };
});
O.changes = O.changes.filter((c) => (Date.parse(ist) - Date.parse(c.date)) / 864e5 <= 60); // keep two months of history
fs.writeFileSync(file, JSON.stringify(O, null, 1) + '\n');
console.log(init ? `Recorded ${rows.length} statuses.` : `${n} status change(s) recorded.`);
rows.forEach((r) => console.log(`- ${r.id}: ${C.statusText(r)} (gap ${(r.gap * 100).toFixed(0)}%)`));
