// URC · Mesterøkta-kort til urcsports.no/mesterokta
// Henter offentlige Mesterøkter (pågående og kommende) fra portalen og legger dem inn som kort. Settes inn én gang i WordPress:
//   <div id="urc-mo-kort" data-skip="trondheim,bergen,oslo,romsdal"></div>
//   <script src="https://portal.urcsports.no/assets/mo-kort.js" defer></script>
// data-skip: Adresser som allerede har et fast kort på siden (tas bort når alle kort kommer fra portalen).
// data-base: Adressen kortene lenker til. Standard er Mesterøkt-siden i portalen, https://mesterokta.no/ når den er klar.
(function () {
  const URL = 'https://imusgggkhhizaqlszgln.supabase.co';
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImltdXNnZ2draGhpemFxbHN6Z2xuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2MDM1MTUsImV4cCI6MjEwOTE3OTUxNX0.vxL3pIuIuPjjfBOsFHhxkZ4Q1zsVoQQWZLNDpcAtalU'; // offentlig nøkkel
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const img = p => URL + '/storage/v1/object/public/public-media/' + p.split('/').map(encodeURIComponent).join('/');
  const css = `.urcmo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:18px;margin:18px 0}
.urcmo-card{display:flex;flex-direction:column;background:#fff;border:1px solid #dde3e0;border-radius:16px;overflow:hidden;text-decoration:none!important;color:#0d1b2e!important;transition:transform .15s,box-shadow .15s}
.urcmo-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(13,27,46,.10)}
.urcmo-ph{height:160px;background:#5f7d57 center/cover}
.urcmo-tx{padding:16px 18px 18px;display:flex;flex-direction:column;gap:6px;flex:1}
.urcmo-city{font:600 12px/1 'Barlow Condensed',sans-serif;letter-spacing:2px;text-transform:uppercase;color:#5f7d57}
.urcmo-nm{font:700 26px/1 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.5px}
.urcmo-p{font:400 14.5px/1.5 'Barlow',sans-serif;color:#46586b;margin:0}
.urcmo-go{margin-top:auto;padding-top:10px;font:700 14px 'Barlow',sans-serif;color:#5f7d57}`;
  async function run() {
    const el = document.getElementById('urc-mo-kort'); if (!el) return;
    const skip = (el.dataset.skip || '').split(',').map(s => s.trim()).filter(Boolean);
    const base = el.dataset.base || 'https://portal.urcsports.no/pamelding?m=';
    let list = [];
    try {
      const r = await fetch(URL + '/rest/v1/rpc/mo_cards', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: '{}' });
      list = (await r.json()) || [];
    } catch (e) { return; }
    list = list.filter(l => l.path && !skip.includes(l.path));
    if (!list.length) return;
    if (!document.getElementById('urcmo-css')) { const s = document.createElement('style'); s.id = 'urcmo-css'; s.textContent = css; document.head.appendChild(s); }
    const next = d => d ? 'Neste økt ' + new Date(d + 'T12:00:00').toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' }) : 'Se Mesterøkta';
    el.innerHTML = '<div class="urcmo-grid">' + list.map(l => `<a class="urcmo-card" href="${esc(base + encodeURIComponent(l.path))}">
      <div class="urcmo-ph"${l.photo_path ? ` style="background-image:url('${esc(img(l.photo_path))}')"` : ''}></div>
      <div class="urcmo-tx"><div class="urcmo-city">${esc([(l.location || {}).name, (l.location || {}).city].filter((v, i, a) => v && a.indexOf(v) === i).join(', '))}</div><div class="urcmo-nm">${esc(l.name)}</div>
      ${l.card_text ? `<p class="urcmo-p">${esc(l.card_text)}</p>` : ''}<div class="urcmo-go">${esc(next(l.next_session))} →</div></div></a>`).join('') + '</div>';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
