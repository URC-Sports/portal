// URC · Mesterøkta-løype: GPX-lesing, etappefarger og kart (Leaflet + Kartverket)
// Brukes av stedsbyggeren i portalen og av den offentlige stedssiden.
(function () {
  const STAGES = ['sprint', 'gate', 'teknisk', 'vertikal', 'utfor'];
  const NAME = { gate: 'Gate', sprint: 'Sprint', teknisk: 'Teknisk', vertikal: 'Vertikal', utfor: 'Utfor' };
  const TAG = { gate: 'Flat asfalt, løpsøkonomi', sprint: 'Eksplosiv toppfart', teknisk: 'Svinger, hinder, spenst', vertikal: 'Bratt motbakke', utfor: 'Utforbakke, mykt underlag' };
  const COLOR = { gate: '#3b7dd8', sprint: '#e8a317', teknisk: '#4f9a6a', vertikal: '#d0453b', utfor: '#8a5cc7' };
  const TILES = 'https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png';
  const PRACTICAL = [['oppmote', 'Oppmøte', 'Hvor møtes vi, og når bør du være der?'], ['parkering', 'Parkering og kollektiv', 'Nærmeste parkering og buss'],
                     ['garderobe', 'Garderobe og dusj', 'Finnes det garderobe, toalett eller dusj?'], ['ta_med', 'Ta med', 'Sko, klær, klokke …'], ['annet', 'Annet', '']];

  // Etappene i rekkefølgen fra sesongen hvis den finnes, ellers standard
  function defaultCourse(stages) {
    const order = (stages || []).map(s => s.key).filter(k => STAGES.includes(k));
    STAGES.forEach(k => { if (!order.includes(k)) order.push(k); });
    return order.map(key => ({ key, distance_m: null, climb_m: null, description: '', strava_url: null, start: null, line: [] }));
  }

  const R = 6371000, rad = d => d * Math.PI / 180;
  function dist(a, b) {
    const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // Douglas-Peucker i meter (enkel projeksjon er godt nok på en løype)
  function simplify(pts, tol) {
    if (pts.length < 3) return pts;
    const k = Math.cos(rad(pts[0][0])), xy = p => [p[1] * 111320 * k, p[0] * 110540];
    const P = pts.map(xy), keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
      const [a, b] = st.pop(); let md = 0, mi = -1;
      const [x1, y1] = P[a], [x2, y2] = P[b], dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
      for (let i = a + 1; i < b; i++) {
        const t = Math.max(0, Math.min(1, ((P[i][0] - x1) * dx + (P[i][1] - y1) * dy) / L2));
        const d = Math.hypot(P[i][0] - (x1 + t * dx), P[i][1] - (y1 + t * dy));
        if (d > md) { md = d; mi = i; }
      }
      if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }
  // Leser spor (trkpt) eller rute (rtept). Gir forenklet linje, lengde og høydemeter.
  function parseGpx(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Fila er ikke gyldig GPX');
    let nodes = [...doc.getElementsByTagName('trkpt')]; if (!nodes.length) nodes = [...doc.getElementsByTagName('rtept')];
    const pts = nodes.map(n => { const e = n.getElementsByTagName('ele')[0]; return [+n.getAttribute('lat'), +n.getAttribute('lon'), e ? +e.textContent : null]; })
      .filter(p => isFinite(p[0]) && isFinite(p[1]));
    let d = 0, up = 0, hasEle = pts.some(p => p[2] != null), last = null;
    for (let i = 1; i < pts.length; i++) d += dist(pts[i - 1], pts[i]);
    // Høydemeter: Glatt ut støy ved å bare telle stigning når den passerer 2 m
    pts.forEach(p => { if (p[2] == null) return; if (last == null) { last = p[2]; return; } if (p[2] - last >= 2) { up += p[2] - last; last = p[2]; } else if (last - p[2] >= 2) last = p[2]; });
    const line = simplify(pts.map(p => [p[0], p[1]]), 3).map(p => [+p[0].toFixed(6), +p[1].toFixed(6)]);
    return { line, distance_m: Math.round(d / 10) * 10, climb_m: hasEle ? Math.round(up) : null };
  }
  function numIcon(L, n, color) {
    return L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45);color:#fff;font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:16px;line-height:23px;text-align:center">${n}</div>` });
  }
  // Tegner hele ruta (hvis den finnes), etappene og nummererte startpunkter. Returnerer laget så det kan fjernes.
  // Etappeikon som markør (samme ikon som i resultatlista), ellers nummer
  function stageIcon(L, key, n) {
    const svg = window.MO_ICONS && window.MO_ICONS[key];
    if (!svg) return numIcon(L, n, COLOR[key]);
    return L.divIcon({ className: '', iconSize: [36, 36], iconAnchor: [18, 18],
      html: `<div style="width:36px;height:36px;border-radius:50%;background:#1a3157;border:2.5px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.45);overflow:hidden;display:flex;align-items:center;justify-content:center">${svg}</div>` });
  }
  function drawCourse(L, map, course, route) {
    const g = L.layerGroup().addTo(map), all = [];
    if (route && route.line && route.line.length > 1) {
      L.polyline(route.line, { color: '#0d1b2e', weight: 4, opacity: .6, lineCap: 'round', lineJoin: 'round' }).addTo(g);
      all.push(...route.line);
    }
    course.forEach((c, i) => {
      const link = c.strava_url ? `<br><a href="${c.strava_url}" target="_blank" rel="noopener">${/strava\.com/.test(c.strava_url) ? 'Strava-segment' : 'Se traséen'} ↗</a>` : '';
      const pop = `<b style="color:${COLOR[c.key]}">${i + 1}. ${NAME[c.key]}</b><br>${c.description || TAG[c.key]}${c.distance_m ? '<br>' + fmtLen(c.distance_m) + (c.climb_m ? ' · ' + c.climb_m + ' hm' : '') : ''}${link}`;
      if (c.line && c.line.length > 1) { L.polyline(c.line, { color: COLOR[c.key], weight: 5, opacity: .92, lineJoin: 'round' }).bindPopup(pop).addTo(g); all.push(...c.line); }
      const start = c.start || (c.line && c.line[0]);
      if (start) { L.marker(start, { icon: stageIcon(L, c.key, i + 1) }).bindPopup(pop).addTo(g); all.push(start); }
    });
    if (all.length) map.fitBounds(L.latLngBounds(all), { padding: [24, 24], maxZoom: 16 });
    return g;
  }
  // Tid som tekst («4:23», «0:18,5», «18,5») til millisekunder, og tilbake
  function parseTime(v) {
    v = String(v || '').trim().replace(',', '.'); if (!v) return null;
    const p = v.split(':').map(Number); if (p.some(x => !isFinite(x))) return NaN;
    const sec = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0];
    return Math.round(sec * 1000);
  }
  function fmtTime(ms) {
    if (ms == null) return '';
    const t = ms / 1000, m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + (Math.round(s * 10) / 10).toFixed(s % 1 ? 1 : 0).replace('.', ',');
  }
  const fmtLen = m => m >= 1000 ? (m / 1000).toLocaleString('nb-NO', { maximumFractionDigits: 2 }) + ' km' : m + ' m';
  window.MoCourse = { stageIcon, STAGES, NAME, TAG, COLOR, TILES, PRACTICAL, defaultCourse, parseGpx, drawCourse, fmtLen, parseTime, fmtTime };
})();
