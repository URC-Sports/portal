/* URC-beregning: Poeng, trøyegrad, sammenlagt, Stat Card og løpertype.
   Felles for portalen og appene. Samme formler som databasen (migrering 3) og appen fra 2026.
   Testes mot Excel-modellene i tests/beregning.test.js. */
(function (root) {
  'use strict';
  const STAGES = [
    { key: 'gate', name: 'Gate' },
    { key: 'sprint', name: 'Sprint' },
    { key: 'teknisk', name: 'Teknisk' },
    { key: 'vertikal', name: 'Vertikal' },
    { key: 'utfor', name: 'Utfor' }
  ];
  const SKILLS = {
    UTH: { name: 'Utholdenhet', w: { gate: 0.40, teknisk: 0.05, vertikal: 0.55 } },
    STR: { name: 'Styrke', w: { sprint: 0.35, vertikal: 0.30, utfor: 0.35 } },
    OKO: { name: 'Løpsøkonomi', abbr: 'ØKO', w: { gate: 0.65, teknisk: 0.25, vertikal: 0.10 } },
    FLX: { name: 'Fleksibilitet', w: { teknisk: 0.60, utfor: 0.40 } },
    FRT: { name: 'Fart', w: { sprint: 0.80, teknisk: 0.05, utfor: 0.15 } },
    MOT: { name: 'Motstandsevne', w: { gate: 0.20, sprint: 0.05, teknisk: 0.25, vertikal: 0.30, utfor: 0.20 } }
  };
  const JERSEYS = [
    { key: 'svart', name: 'Svart', max: 1.10, band: 'Elite' },
    { key: 'rod', name: 'Rød', max: 1.25, band: '' },
    { key: 'bla', name: 'Blå', max: 1.50, band: 'Supermosjonist' },
    { key: 'gronn', name: 'Grønn', max: 1.75, band: 'Mosjonist' },
    { key: 'gul', name: 'Gul', max: 2.00, band: '' },
    { key: 'hvit', name: 'Hvit', max: Infinity, band: 'Fullført etappe' }
  ];

  /** Poeng for én etappe: (vinnertid / egen tid)^3 * 100 */
  function points(winnerMs, timeMs) {
    if (!(winnerMs > 0) || !(timeMs > 0)) return null;
    return Math.pow(winnerMs / timeMs, 3) * 100;
  }
  /** Trøye ut fra forholdet egen tid / vinnertid */
  function jersey(ratio) {
    if (ratio == null || Number.isNaN(ratio)) return null;
    return JERSEYS.find(j => ratio <= j.max);
  }
  /** Vinnertid per etappe for én klasse: laveste av referansetid og raskeste faktiske tid */
  function stageWinners(entries, refs) {
    const w = {};
    STAGES.forEach(({ key }) => {
      let best = refs && refs[key] > 0 ? refs[key] : null;
      entries.forEach(e => { const t = e.times && e.times[key]; if (t > 0 && (best === null || t < best)) best = t; });
      w[key] = best;
    });
    return w;
  }
  /** Stat Card fra etappepoeng. Bare når alle fem etapper har poeng. */
  function statCard(pts) {
    const complete = STAGES.every(s => pts[s.key] != null);
    if (!complete) return { complete: false, skills: null, urScore: null };
    const skills = {}; let sum = 0;
    Object.entries(SKILLS).forEach(([k, def]) => {
      let v = 0; Object.entries(def.w).forEach(([st, w]) => { v += w * pts[st]; });
      skills[k] = v; sum += v;
    });
    return { complete: true, skills, urScore: sum / 60 };
  }
  /** Resultatliste for én klasse (f.eks. alle menn). entries: [{id, times:{gate: ms, ...}}] */
  function standings(entries, refs) {
    const win = stageWinners(entries, refs);
    const rows = entries.map(e => {
      const pts = {}, jerseys = {};
      STAGES.forEach(({ key }) => {
        const t = e.times && e.times[key];
        const p = points(win[key], t);
        if (p != null) { pts[key] = p; jerseys[key] = jersey(t / win[key]).key; }
      });
      const total = STAGES.reduce((a, s) => a + (pts[s.key] || 0), 0);
      return { id: e.id, points: pts, jerseys, total, average: total / 5, stagesDone: Object.keys(pts).length, ...statCard(pts) };
    });
    const sorted = rows.slice().sort((a, b) => b.total - a.total);
    rows.forEach(r => { r.rank = 1 + sorted.filter(x => x.total > r.total).length; });
    return { winners: win, rows };
  }

  /* Løpertype: Z-score med krymping, samme logikk som appen fra 2026 (Loperprofil_beregning.xlsx).
     pool: [{id, gender:'M'|'K', times:{...}}] med alle fem tider. */
  const PROFILE_PARAMS = { T1: 0.8, T2: 0.3, K: 30, MIN_POOL: 10, MIN_CLASS: 3 };
  const PROFILE_PURE = { gate: 'Gateløper', sprint: 'Sprinter', teknisk: 'Tekniker', vertikal: 'Klatrer', utfor: 'Utforløper' };
  const PROFILE_SKY = ['teknisk', 'vertikal', 'utfor'];
  function runnerType(pool, id) {
    const P = PROFILE_PARAMS, keys = STAGES.map(s => s.key);
    const full = pool.filter(x => (x.gender === 'M' || x.gender === 'K') && keys.every(k => x.times && x.times[k] > 0));
    const own = full.find(x => x.id === id);
    if (!own) return null;
    if (full.length < P.MIN_POOL || full.filter(x => x.gender === own.gender).length < P.MIN_CLASS) return { pending: true };
    const mean = { M: {}, K: {} };
    ['M', 'K'].forEach(g => {
      const grp = full.filter(x => x.gender === g);
      keys.forEach(k => { mean[g][k] = grp.length ? grp.reduce((a, x) => a + Math.log(x.times[k]), 0) / grp.length : 0; });
    });
    const n = full.length, sd = {};
    keys.forEach(k => {
      const c = full.map(x => Math.log(x.times[k]) - mean[x.gender][k]);
      const mu = c.reduce((a, b) => a + b, 0) / n;
      sd[k] = Math.sqrt(c.reduce((a, b) => a + (b - mu) * (b - mu), 0) / (n - 1));
    });
    const sdCommon = Math.sqrt(keys.reduce((a, k) => a + sd[k] * sd[k], 0) / keys.length);
    const w = n / (n + P.K), z = {};
    keys.forEach(k => { const s = w * sd[k] + (1 - w) * sdCommon; z[k] = s > 0 ? -(Math.log(own.times[k]) - mean[own.gender][k]) / s : 0; });
    const zMean = keys.reduce((a, k) => a + z[k], 0) / keys.length;
    const d = {}; keys.forEach(k => { d[k] = z[k] - zMean; });
    const order = keys.slice().sort((a, b) => d[b] - d[a]);
    const a = order[0], b = order[1];
    const spread = d[order[0]] - d[order[order.length - 1]], gap = d[a] - d[b];
    const pair = (x, y) => (a === x && b === y) || (a === y && b === x);
    let type, secondary = null;
    if (spread < P.T1) type = 'Allrounder';
    else if (gap >= P.T2) type = PROFILE_PURE[a];
    else if (PROFILE_SKY.includes(a) && PROFILE_SKY.includes(b)) type = 'Skyrunner';
    else if (pair('sprint', 'gate')) type = 'Mellomdistanseløper';
    else if (pair('gate', 'vertikal')) type = 'Langdistanseløper';
    else { type = PROFILE_PURE[a]; secondary = STAGES.find(s => s.key === b).name; }
    return { type, secondary, d };
  }

  const api = { STAGES, SKILLS, JERSEYS, PROFILE_PARAMS, points, jersey, stageWinners, statCard, standings, runnerType };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.URCBeregning = api;
})(typeof window !== 'undefined' ? window : this);
