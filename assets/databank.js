// URC Arrangementsportal · Databank: Grupper og ambassadører
// Brukes i Databank-fanen på arrangementer.html. Bare URC-admin redigerer det første året.
(function () {
  const P = window.Portal, esc = P.esc;
  const GROUP_KIND = { bedrift: 'Bedrift', klubb: 'Klubb', annet: 'Annen gruppe' };
  const AMB_KIND = { urc: 'URC', trener: 'Trener', influenser: 'Influenser', idrettsprofil: 'Idrettsprofil', annet: 'Annet' };
  const LINKS = [['web', 'Nettside', 'https://'], ['instagram', 'Instagram', '@brukernavn'], ['tiktok', 'TikTok', '@brukernavn'],
                 ['strava', 'Strava', 'https://www.strava.com/athletes/…'], ['youtube', 'YouTube', 'https://youtube.com/@…']];
  const img = (path, bucket, name) => path ? `<img src="${esc(P.api.logoUrl(path, bucket))}" alt="${esc(name || '')}">` : `<span>${esc((name || '').slice(0, 3))}</span>`;
  const flash = (el, text, ok) => { el.className = 'flash ' + (ok ? 'ok' : 'err'); el.textContent = text; el.hidden = false; if (ok) setTimeout(() => { el.hidden = true; }, 2500); };
  const copy = async (btn, url) => { try { await navigator.clipboard.writeText(url); btn.textContent = 'Kopiert'; setTimeout(() => { btn.textContent = 'Kopier lenke'; }, 1800); } catch (e) { prompt('Kopier lenken', url); } };
  const h4 = t => `<h4 class="dbh4">${t}</h4>`;

  // ---------- Sletting: viser hva som er koblet, og lar deg flytte koblingene først ----------
  const KIND_TXT = { group: ['gruppen', 'gruppe'], partner: ['partneren', 'partner'], ambassador: ['ambassadøren', 'ambassadør'] };
  async function deleteFlow(kind, item, others, box, onDone) {
    const u = await P.api.relationUsage(kind, item.id).catch(() => ({}));
    const parts = [];
    if (u.events) parts.push(`${u.events} ${u.events === 1 ? 'arrangement eller økt' : 'arrangementer eller økter'}`);
    if (u.runners) parts.push(`${u.runners} ${u.runners === 1 ? 'løper' : 'løpere'}`);
    if (u.groups) parts.push(`${u.groups} ${u.groups === 1 ? 'gruppe' : 'grupper'}`);
    if (u.members) parts.push(`${u.members} ${u.members === 1 ? 'kontaktperson' : 'kontaktpersoner'}`);
    if (u.page) parts.push('en gruppeside');
    const canMove = kind !== 'ambassador' && others.length && (u.events || u.runners || u.groups);
    box.hidden = false;
    box.innerHTML = `<div class="delbox"><b>Slette ${KIND_TXT[kind][0]} ${esc(item.name)}?</b>
      <p>${parts.length ? 'Koblet til ' + parts.join(', ') + '.' : 'Ingen koblinger.'} Slettingen logges, men kan ikke angres i portalen.</p>
      ${canMove ? `<label class="field" style="max-width:340px">Flytt koblingene til<select data-mv><option value="">Ikke flytt (koblingene forsvinner)</option>${others.map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></label>` : ''}
      <div style="display:flex;gap:10px;margin-top:10px"><button class="btn sm danger" data-yes>Slett</button><button class="btn sm" data-no>Avbryt</button></div></div>`;
    box.querySelector('[data-no]').onclick = () => { box.hidden = true; box.innerHTML = ''; };
    box.querySelector('[data-yes]').onclick = async () => {
      const mv = box.querySelector('[data-mv]');
      try { await P.api.deleteRelation(kind, item.id, mv && mv.value ? mv.value : null); onDone(); }
      catch (e) { alert('Kunne ikke slette: ' + e.message); }
    };
  }

  // ---------- Grupper: profil, logo og gruppeside ----------
  async function groups(root) {
    let [list, partners] = await Promise.all([P.api.allGroups(), P.api.allPartners().catch(() => [])]);
    let open = null;
    function render() {
      root.innerHTML = `<div class="dbbar"><div><h3>Bedrifter, klubber og andre grupper</h3>
          <p class="dbsub">En gruppe har logo, tekst og lenker, og en egen side med intern resultatliste. Gruppebildet lastes opp per økt i Mesterøkta.</p></div>
          <button class="btn sm" data-new>+ Ny gruppe</button></div>
        <div class="card scroll"><table class="tbl"><thead><tr><th></th><th>Gruppe</th><th>Type</th><th>Partner</th><th></th></tr></thead><tbody>${list.map(g => `
          <tr><td style="width:60px"><div class="thumb">${img(g.logo_path, 'group-media', g.name)}</div></td>
          <td><b>${esc(g.name)}</b><div class="hint">${esc(g.description ? g.description.slice(0, 80) + (g.description.length > 80 ? ' …' : '') : 'Ingen beskrivelse')}</div></td>
          <td>${GROUP_KIND[g.kind] || g.kind}</td><td>${esc((partners.find(p => p.id === g.partner_id) || {}).name || '')}</td>
          <td class="r"><button class="btn sm" data-g="${g.id}">${open === g.id ? 'Lukk' : 'Rediger'}</button></td></tr>
          ${open === g.id ? `<tr class="ed"><td colspan="5" data-ed></td></tr>` : ''}`).join('') || '<tr><td colspan="5" class="empty">Ingen grupper ennå.</td></tr>'}</tbody></table></div>`;
      root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { open = open === b.dataset.g ? null : b.dataset.g; render(); });
      root.querySelector('[data-new]').onclick = async () => {
        const name = prompt('Navn på gruppen'); if (!name || !name.trim()) return;
        try { const g = await P.api.createGroup({ name, kind: 'bedrift' }); list = await P.api.allGroups(); open = g.id; render(); }
        catch (e) { alert(/duplicate|unique/i.test(e.message) ? 'Det finnes allerede en gruppe med det navnet.' : e.message); }
      };
      if (open) editor(list.find(g => g.id === open), root.querySelector('[data-ed]'));
    }
    async function editor(g, el) {
      const pg = await P.api.groupPageSettings(g.id), url = P.api.groupPageUrl(g.slug, pg.token);
      const $ = s => el.querySelector(s);
      el.innerHTML = `<div class="gedit">
        <div><div class="big" data-logo>${img(g.logo_path, 'group-media', g.name)}</div><button class="btn sm" data-up style="margin-top:8px;width:120px">Last opp logo</button></div>
        <div>
          <div class="form-row"><label class="field">Navn<input data-f="name" value="${esc(g.name)}"></label>
            <label class="field">Type<select data-f="kind">${Object.entries(GROUP_KIND).map(([k, t]) => `<option value="${k}"${k === g.kind ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
            <label class="field">Partner<select data-f="partner_id"><option value="">Ingen</option>${partners.map(p => `<option value="${p.id}"${p.id === g.partner_id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
          <div class="form-row" style="margin-top:10px"><label class="field">Nettside<input data-f="website_url" value="${esc(g.website_url || '')}" placeholder="https://"></label>
            <label class="field">Instagram<input data-f="instagram" value="${esc(g.instagram || '')}" placeholder="@brukernavn"></label></div>
          <label class="field" style="margin-top:10px">Beskrivelse (vises på gruppesiden og øktsiden)<textarea data-f="description" maxlength="700">${esc(g.description || '')}</textarea></label>
          <div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="btn primary sm" data-save>Lagre</button><span data-msg hidden></span><button class="btn sm danger" data-del style="margin-left:auto">Slett gruppe</button></div>
          <div data-delbox hidden></div>
          ${h4('Gruppeside (alle økter)')}
          <div class="linkbox"><code>${esc(url)}</code><button class="btn sm" data-copy>Kopier lenke</button><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">Åpne</a><button class="btn sm" data-tok>Ny lenke</button></div>
          <label class="switch" style="margin-top:10px"><input type="checkbox" data-pub${pg.is_public ? ' checked' : ''}> <span><b>Offentlig</b>: Alle kan se siden uten lenken. Ellers bare de som har lenken.</span></label>
          <p class="hint" style="margin-top:8px">Øktsiden for hver enkelt økt deles fra øktoppsettet i Mesterøkta.</p>
        </div></div>`;
      $('[data-up]').onclick = async () => {
        const f = await P.pickFile(); if (!f) return;
        try { const path = await P.api.uploadGroupMedia(g.id, await P.shrinkImage(f, 800), 'logo'); await P.api.updateGroup(g.id, { logo_path: path }); g.logo_path = path; $('[data-logo]').innerHTML = img(path, 'group-media', g.name); }
        catch (e) { alert('Kunne ikke laste opp: ' + e.message); }
      };
      $('[data-save]').onclick = async () => {
        const v = k => $(`[data-f="${k}"]`).value.trim();
        const patch = { name: v('name'), kind: v('kind'), website_url: v('website_url') || null, instagram: v('instagram') || null, description: v('description') || null, partner_id: v('partner_id') || null };
        if (patch.website_url && !/^https?:\/\//i.test(patch.website_url)) patch.website_url = 'https://' + patch.website_url;
        try { await P.api.updateGroup(g.id, patch); Object.assign(g, patch); flash($('[data-msg]'), 'Lagret', true); }
        catch (e) { flash($('[data-msg]'), /instagram/.test(e.message) ? 'Sjekk Instagram-navnet (bokstaver, tall, punktum og understrek).' : 'Kunne ikke lagre: ' + e.message); }
      };
      $('[data-copy]').onclick = e => copy(e.target, url);
      $('[data-tok]').onclick = async () => { if (!confirm('Lag ny lenke? Den gamle slutter å virke.')) return; await P.api.newGroupPageToken(g.id); editor(g, el); };
      $('[data-pub]').onchange = async e => { await P.api.updateGroupPage(g.id, { is_public: e.target.checked }); };
      $('[data-del]').onclick = () => deleteFlow('group', g, list.filter(x => x.id !== g.id), $('[data-delbox]'), async () => { list = await P.api.allGroups(); open = null; render(); });
    }
    render();
  }

  // ---------- Ambassadører ----------
  async function ambassadors(root) {
    let list = await P.api.allAmbassadors(), open = null;
    function render() {
      root.innerHTML = `<div class="dbbar"><div><h3>Ambassadører</h3>
          <p class="dbsub">URC-folk, trenere, influensere og idrettsprofiler som leder økter eller er med på Løpernes Mester. Vises med bilde, tekst og lenker på øktsiden.</p></div>
          <button class="btn sm" data-new>+ Ny ambassadør</button></div>
        <div class="card scroll"><table class="tbl"><thead><tr><th></th><th>Navn</th><th>Type</th><th>Synlig</th><th></th></tr></thead><tbody>${list.map(a => `
          <tr><td style="width:60px"><div class="thumb round">${img(a.photo_path, 'public-media', a.name)}</div></td>
          <td><b>${esc(a.name)}</b><div class="hint">${esc(a.title || '')}</div></td><td>${AMB_KIND[a.kind] || a.kind}</td>
          <td>${a.is_public ? '<span class="chip sage">Offentlig</span>' : '<span class="chip gold">Skjult</span>'}${a.timer ? ' <span class="chip plain">Tidtaker</span>' : ''}</td>
          <td class="r"><button class="btn sm" data-a="${a.id}">${open === a.id ? 'Lukk' : 'Rediger'}</button></td></tr>
          ${open === a.id ? `<tr class="ed"><td colspan="5" data-ed></td></tr>` : ''}`).join('') || '<tr><td colspan="5" class="empty">Ingen ambassadører ennå.</td></tr>'}</tbody></table></div>`;
      root.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { open = open === b.dataset.a ? null : b.dataset.a; render(); });
      root.querySelector('[data-new]').onclick = async () => {
        const name = prompt('Navn på ambassadøren'); if (!name || !name.trim()) return;
        try { const a = await P.api.createAmbassador({ name, kind: 'trener' }); list = await P.api.allAmbassadors(); open = a.id; render(); }
        catch (e) { alert(/duplicate|unique/i.test(e.message) ? 'Det finnes allerede en ambassadør med det navnet.' : e.message); }
      };
      if (open) editor(list.find(a => a.id === open), root.querySelector('[data-ed]'));
    }
    async function editor(a, el) {
      const $ = s => el.querySelector(s), links = a.links || {};
      const runner = await P.api.runnerName(a.runner_id);
      el.innerHTML = `<div class="gedit">
        <div><div class="big round" data-photo>${img(a.photo_path, 'public-media', a.name)}</div><button class="btn sm" data-up style="margin-top:8px;width:120px">Last opp bilde</button></div>
        <div>
          <div class="form-row"><label class="field">Navn<input data-f="name" value="${esc(a.name)}"></label>
            <label class="field">Type<select data-f="kind">${Object.entries(AMB_KIND).map(([k, t]) => `<option value="${k}"${k === a.kind ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
            <label class="field">Tittel<input data-f="title" value="${esc(a.title || '')}" maxlength="80" placeholder="Løpstrener, NTNUI Friidrett"></label></div>
          <label class="field" style="margin-top:10px">Kort tekst (vises på øktsiden)<textarea data-f="bio" maxlength="800">${esc(a.bio || '')}</textarea></label>
          ${h4('Lenker')}
          <div class="form-row">${LINKS.map(([k, t, ph]) => `<label class="field">${t}<input data-l="${k}" value="${esc(links[k] || '')}" placeholder="${ph}"></label>`).join('')}</div>
          ${h4('Løperprofil')}
          <p class="hint" style="margin-bottom:8px">Kobles når ambassadøren også løper, for eksempel i Løpernes Mester. Resultatene følger da løperprofilen.</p>
          <div class="addrow"><input data-rq placeholder="Søk på navn" value=""><span data-rname class="hint" style="align-self:center">${runner ? 'Koblet til ' + esc(runner) : 'Ikke koblet'}</span>${a.runner_id ? '<button class="btn sm" data-unlink>Fjern kobling</button>' : ''}</div>
          <div data-rres></div>
          ${h4('Tidtaking')}
          <p class="hint" style="margin-bottom:8px">Huk av hvis ambassadøren skal ta tiden. Da får hen «Tidtaking» på øktene hen er koblet til, og logger inn i portalen med e-posten under. E-posten vises ikke offentlig. Står den tom, brukes e-posten til løperprofilen.</p>
          <div class="form-row"><label class="switch" style="align-self:center"><input type="checkbox" data-timer${a.timer ? ' checked' : ''}> Tidtaker</label>
            <label class="field">E-post for innlogging<input data-f="email" type="email" value="${esc(a.email || '')}" placeholder="navn@eksempel.no"></label></div>
          <div style="display:flex;gap:16px;align-items:center;margin-top:14px;flex-wrap:wrap"><button class="btn primary sm" data-save>Lagre</button><span data-msg hidden></span>
            <label class="switch"><input type="checkbox" data-pub${a.is_public ? ' checked' : ''}> Offentlig på øktsiden</label><button class="btn sm danger" data-del style="margin-left:auto">Slett ambassadør</button></div>
          <div data-delbox hidden></div>
        </div></div>`;
      $('[data-up]').onclick = async () => {
        const f = await P.pickFile('image/png,image/jpeg,image/webp'); if (!f) return;
        try { const path = await P.api.uploadPublicMedia('amb/' + a.id + '/bilde', await P.shrinkImage(f, 900)); await P.api.updateAmbassador(a.id, { photo_path: path }); a.photo_path = path; $('[data-photo]').innerHTML = img(path, 'public-media', a.name); }
        catch (e) { alert('Kunne ikke laste opp: ' + e.message); }
      };
      $('[data-save]').onclick = async () => {
        const v = k => $(`[data-f="${k}"]`).value.trim();
        const l = {}; el.querySelectorAll('[data-l]').forEach(i => { if (i.value.trim()) l[i.dataset.l] = i.value.trim(); });
        if (l.web && !/^https?:\/\//i.test(l.web)) l.web = 'https://' + l.web;
        const email = v('email').toLowerCase() || null;
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return flash($('[data-msg]'), 'Sjekk e-postadressen');
        const patch = { name: v('name'), kind: v('kind'), title: v('title') || null, bio: v('bio') || null, links: l, is_public: $('[data-pub]').checked, timer: $('[data-timer]').checked, email };
        if (patch.timer && !email && !a.runner_id) return flash($('[data-msg]'), 'En tidtaker trenger e-post for å logge inn');
        try { await P.api.updateAmbassador(a.id, patch); Object.assign(a, patch); flash($('[data-msg]'), 'Lagret', true); }
        catch (e) { flash($('[data-msg]'), /ambassadors_email_key|duplicate/i.test(e.message) ? 'E-posten brukes allerede av en annen ambassadør' : 'Kunne ikke lagre: ' + e.message); }
      };
      let tmr;
      $('[data-rq]').oninput = e => {
        clearTimeout(tmr); const q = e.target.value; if (q.trim().length < 2) { $('[data-rres]').innerHTML = ''; return; }
        tmr = setTimeout(async () => {
          const rs = await P.api.searchRunners(q).catch(() => []);
          $('[data-rres]').innerHTML = rs.map(r => `<button class="btn sm" data-rid="${r.id}" style="margin:6px 6px 0 0">${esc(r.first_name + ' ' + r.last_name)}</button>`).join('') || '<p class="hint">Ingen treff.</p>';
          el.querySelectorAll('[data-rid]').forEach(b => b.onclick = async () => {
            try { await P.api.updateAmbassador(a.id, { runner_id: b.dataset.rid }); a.runner_id = b.dataset.rid; editor(a, el); }
            catch (x) { alert(/unique|duplicate/i.test(x.message) ? 'Løperen er allerede koblet til en annen ambassadør.' : x.message); }
          });
        }, 250);
      };
      if ($('[data-unlink]')) $('[data-unlink]').onclick = async () => { await P.api.updateAmbassador(a.id, { runner_id: null }); a.runner_id = null; editor(a, el); };
      $('[data-del]').onclick = () => deleteFlow('ambassador', a, [], $('[data-delbox]'), async () => { list = await P.api.allAmbassadors(); open = null; render(); });
    }
    render();
  }

  // ---------- Løpere som kan promoteres ----------
  // Én kilde: Løperprofilen. Her vises alle som har delt profilen, merket med arrangementene de er påmeldt.
  // Under hvert arrangement (modulen Deltakere) vises de samme løperne for det arrangementet.
  async function runners(root) {
    const list = await P.api.promoRunners().catch(() => []);
    const KIND = { lopernes_mester: 'LM', mesterokt: 'MØ', virtuell: 'Virtuell' };
    root.innerHTML = `<div class="dbbar"><div><h3>Løpere som kan promoteres</h3>
        <p class="dbsub">Løpere som har sagt ja til å dele profilen sin, med bilde, bakgrunnshistorie og løpertype. Merket med arrangementene de er påmeldt. Grunnlag for innhold, dueller og ambassadørkandidater.</p></div></div>
      <div class="card scroll"><table class="tbl"><thead><tr><th>Løper</th><th>Løpertype</th><th>Arrangementer</th></tr></thead><tbody>${list.map(r => `<tr>
        <td><b>${esc(r.first_name + ' ' + r.last_name)}</b>${r.nickname ? ` <i style="color:var(--dim)">«${esc(r.nickname)}»</i>` : ''}<div class="hint">${esc([r.club, r.city].filter(Boolean).join(' · '))}</div></td>
        <td>${esc((r.runner_types || []).join(', '))}</td>
        <td>${(r.registrations || []).filter(g => g.events && g.status !== 'cancelled').map(g => `<span class="chip plain" style="margin:2px 4px 2px 0">${KIND[g.events.kind] || ''} ${esc(g.events.name)}</span>`).join('')}</td></tr>`).join('')
        || '<tr><td colspan="3" class="empty">Ingen løpere har delt profilen sin ennå. Deling velges av løperen selv i påmeldingen og på løperprofilen (kommer i januar).</td></tr>'}</tbody></table></div>`;
  }

  window.Databank = { deleteFlow, groups, ambassadors, runners, GROUP_KIND, AMB_KIND };
})();
