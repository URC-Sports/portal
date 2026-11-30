// Tester URC-beregningen mot Excel-modellene. Kjør: node tests/beregning.test.js
const assert = require('assert');
const B = require('../assets/urc-beregning.js');
const FX = require('./fixture_excel.json');
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('PASS ' + name); };
const KEYS = B.STAGES.map(s => s.key);

ok('Etappepoeng for 26 løpere × 5 etapper er identiske med Poengberegning_etapper.xlsx', () => {
  const entries = Object.entries(FX.runners).map(([bib, st]) => ({ id: bib, times: Object.fromEntries(KEYS.map(k => [k, Math.round(st[k].time_s * 1000)])) }));
  const { rows } = B.standings(entries);
  rows.forEach(r => KEYS.forEach(k => assert(Math.abs(r.points[k] - FX.runners[r.id][k].points_excel) < 1e-9, `${r.id} ${k}`)));
});
ok('Totalsum identisk med arket Totalplassering, startnummer 20 vinner', () => {
  const byPlace = {}; Object.values(FX.runners).forEach(v => { byPlace[v.gate.place] = v.gate.time_s; });
  const entries = Object.entries(FX.runners).map(([bib, st]) => ({ id: bib, times: Object.fromEntries(KEYS.map(k => [k, Math.round(byPlace[st[k].place] * 1000)])) }));
  const { rows } = B.standings(entries);
  rows.forEach(r => assert(Math.abs(r.total - FX.totals[r.id][0]) < 1e-9, r.id));
  assert.strictEqual(rows.find(r => r.rank === 1).id, '20');
});
ok('Trøyegrenser 1,10 / 1,25 / 1,50 / 1,75 / 2,00', () => {
  const got = [1.0, 1.10, 1.1001, 1.25, 1.2501, 1.5, 1.75, 1.7501, 2.0, 2.0001].map(x => B.jersey(x).key);
  assert.deepStrictEqual(got, ['svart', 'svart', 'rod', 'rod', 'bla', 'bla', 'gronn', 'gul', 'gul', 'hvit']);
});
ok('Stat Card med eksempelpoengene i Statcardberegning.xlsx', () => {
  const sc = B.statCard({ gate: 90, sprint: 65, teknisk: 87, vertikal: 95, utfor: 90 });
  const exp = { UTH: 92.6, STR: 82.75, OKO: 89.75, FLX: 88.2, FRT: 69.85, MOT: 89.5 };
  Object.entries(exp).forEach(([k, v]) => assert(Math.abs(sc.skills[k] - v) < 1e-9, k));
  assert(Math.abs(sc.urScore - 512.65 / 60) < 1e-9);
});
ok('Ingen Stat Card før alle fem etapper er fullført', () => {
  assert.strictEqual(B.statCard({ gate: 90 }).complete, false);
});
ok('Referansetid brukes når den er raskere enn beste faktiske tid', () => {
  const { winners, rows } = B.standings([{ id: 'a', times: { gate: 500000 } }], { gate: 480000 });
  assert.strictEqual(winners.gate, 480000);
  assert(Math.abs(rows[0].points.gate - Math.pow(480 / 500, 3) * 100) < 1e-9);
});
ok('Løpertype: Venter til minst 10 løpere har fullført', () => {
  const pool = Array.from({ length: 5 }, (_, i) => ({ id: i, gender: 'M', times: Object.fromEntries(KEYS.map(k => [k, 100000 + i * 1000])) }));
  assert.deepStrictEqual(B.runnerType(pool, 0), { pending: true });
});
ok('Løpertype: En løper som er klart best i motbakke blir Klatrer', () => {
  const base = { gate: 480000, sprint: 30000, teknisk: 300000, vertikal: 600000, utfor: 240000 };
  const pool = Array.from({ length: 12 }, (_, i) => ({ id: i, gender: 'M', times: Object.fromEntries(KEYS.map(k => [k, base[k] * (1 + ((i * 7 + KEYS.indexOf(k) * 3) % 11) / 100)])) }));
  pool[0].times = { ...base, vertikal: base.vertikal * 0.8, gate: base.gate * 1.08, sprint: base.sprint * 1.08, teknisk: base.teknisk * 1.08, utfor: base.utfor * 1.08 };
  assert.strictEqual(B.runnerType(pool, 0).type, 'Klatrer');
});
console.log(`\n${n} tester bestått`);
