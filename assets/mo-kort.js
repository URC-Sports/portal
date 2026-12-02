// URC · Mesterøkta-kort («Velg arena») til urcsports.no/mesterokta
// Henter offentlige Mesterøkter fra portalen, ett kort per sted. Kommende får merket «Kommer», historiske får årstallet.
// Hvilke kort som vises styres i portalen: Mesterøkta-fanen → Mesterøkta → «Offentlig».
// Settes inn én gang i WordPress (blokken «Egendefinert HTML»):
//   <div id="urc-mo-kort">(de faste kortene kan ligge her som reserve, de byttes ut når kortene er hentet)</div>
//   <script src="https://portal.urcsports.no/assets/mo-kort.js" defer></script>
// data-base: Adressen kortene lenker til, med adressen (path) til slutt. Standard er https://mesterokta.no/
//            (Mesterøkta-appen, servert fra portalen via mesterokta-web). Alternativ: data-base="https://portal.urcsports.no/app?m=".
// data-skip: Adresser som ikke skal vises her (komma mellom).
(function () {
  const URL = 'https://imusgggkhhizaqlszgln.supabase.co';
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImltdXNnZ2draGhpemFxbHN6Z2xuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2MDM1MTUsImV4cCI6MjEwOTE3OTUxNX0.vxL3pIuIuPjjfBOsFHhxkZ4Q1zsVoQQWZLNDpcAtalU'; // offentlig nøkkel
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const img = p => /^https?:\/\//.test(p) ? p : URL + '/storage/v1/object/public/public-media/' + p.split('/').map(encodeURIComponent).join('/');
  // Samme uttrykk som de faste kortene på siden: Bilde med navn nederst og oransje «Kommer»-merke
  const css = `.urcmo-grid{display:flex;flex-wrap:wrap;gap:22px;justify-content:center;margin-top:10px}
.urcmo-card{position:relative;display:block;width:320px;max-width:100%;height:210px;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.15);background:#1a3157 center/cover no-repeat;text-decoration:none!important;transition:transform .15s,box-shadow .15s}
.urcmo-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(13,27,46,.22)}
.urcmo-nm{position:absolute;left:0;right:0;bottom:0;padding:34px 14px 12px;background:linear-gradient(transparent,rgba(0,0,0,.65));color:#fff!important;font:700 22px/1.05 'Barlow',sans-serif;letter-spacing:1px;text-transform:uppercase}
.urcmo-tag{position:absolute;top:10px;right:10px;background:#e8833a;color:#fff;border-radius:20px;padding:6px 12px;font:700 12px/1.25 'Barlow',sans-serif;letter-spacing:1px;text-transform:uppercase}`;
  async function run() {
    const el = document.getElementById('urc-mo-kort'); if (!el) return;
    const skip = (el.dataset.skip || '').split(',').map(s => s.trim()).filter(Boolean);
    const base = el.dataset.base || 'https://mesterokta.no/';
    let list = [];
    try {
      const r = await fetch(URL + '/rest/v1/rpc/mo_cards', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: '{}' });
      list = (await r.json()) || [];
    } catch (e) { return; }
    list = (Array.isArray(list) ? list : []).filter(l => l.path && !skip.includes(l.path));
    if (!list.length) return;
    if (!document.getElementById('urcmo-css')) { const s = document.createElement('style'); s.id = 'urcmo-css'; s.textContent = css; document.head.appendChild(s); }
    const name = l => (l.name || '').replace(/^(Mesterøkta|URC)\s+/i, '') || (l.location || {}).city || l.path;
    // Historiske kort lenker til arkivet for sesongen: mesterokta.no/moYY/<path>, eller &ar=<år> når base er portal-appen
    const link = l => { const p = encodeURIComponent(l.path), y = l.status === 'historikk' && l.season ? String(l.season) : '';
      return !y ? base + p : /=$/.test(base) ? base + p + '&ar=' + y : base + 'mo' + y.slice(2) + '/' + p; };
    el.innerHTML = '<div class="urcmo-grid">' + list.map(l => `<a class="urcmo-card" href="${esc(link(l))}"${l.photo_path ? ` style="background-image:url('${esc(img(l.photo_path))}')"` : ''} title="${esc(l.card_text || l.name)}">
      ${l.status === 'kommende' ? '<span class="urcmo-tag">Kommer</span>' : l.status === 'historikk' ? `<span class="urcmo-tag" style="background:#1e3a5f">${esc(l.season)}</span>` : ''}<span class="urcmo-nm">${esc(name(l))}</span></a>`).join('') + '</div>';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
