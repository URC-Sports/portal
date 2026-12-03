/* ============================================================
   URC Arrangementsportal · felles klientbibliotek
   Brukes av alle sider og verktøy. Lastes i <head>.
   ============================================================ */
(function () {
  'use strict';

  // ---- Konfigurasjon: fyll inn etter at Supabase-prosjektet er opprettet ----
  const SUPABASE_URL = 'https://imusgggkhhizaqlszgln.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImltdXNnZ2draGhpemFxbHN6Z2xuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2MDM1MTUsImV4cCI6MjEwOTE3OTUxNX0.vxL3pIuIuPjjfBOsFHhxkZ4Q1zsVoQQWZLNDpcAtalU'; // offentlig nøkkel, sikkerheten ligger i RLS
  // ---------------------------------------------------------------------------

  const TOOLS = {
    lopssimulator: {
      name: 'Simulator',
      lede: 'Puljer, starttider og flyt',
      desc: 'Løpssimulatoren tar deg gjennom løpsdagen minutt for minutt: Puljer, starttider, rotasjon mellom etappene og krysningspunkter i løypa.',
      roles: ['admin', 'arrangor', 'partner']
    },
    arrangementskalkulator: {
      name: 'Kalkulator',
      lede: 'Økonomi og fordeling',
      desc: 'Arrangementskalkulatoren viser kostnader, inntekter og fordeling mellom klubben og URC. Se overskudd, break-even og dugnadsbehov ved ulike deltakertall.',
      roles: ['admin', 'arrangor']
    },
    arenarigg: {
      name: 'Rigg',
      lede: 'Arenakart og soner',
      desc: 'Arenariggen er kartbiblioteket for arenaen: Last opp arenakart og nærkart, og velg hvilket som gjelder. Rigging av start og mål, tidtaking og løperflyt på kartet kommer.',
      roles: ['admin', 'arrangor', 'partner']
    }
  };
  // Moduler som kommer. Ligger utenfor TOOLS så de ikke påvirker tool_state, låsing eller events.tools.
  const MODULES = {
    deltakerboard: {
      name: 'Deltakere',
      lede: 'Påmelding og løperprofiler',
      desc: 'Påmelding med Vipps, deltakerliste og klasser, nivåinndeling i puljer og samtykke fra foresatte i juniorklassen. Løperprofilene gir innhold til dueller og presentasjoner.',
      when: 'Planlagt januar 2027',
      roles: ['admin', 'arrangor']
    },
    partnere: {
      name: 'Sponsorer og partnere',
      lede: 'Logo, tekst og leveranser',
      desc: 'Sponsorer og partnere legger inn logo, slagord og kort tekst i sin egen profil. URC kobler dem til arrangementet og bruker dem på urcsports.no og i sosiale medier.',
      when: 'Partnerprofilen er i bruk',
      chip: 'Delvis i bruk',
      roles: ['admin', 'arrangor', 'partner']
    },
    innhold: {
      name: 'Innhold',
      lede: 'Sosiale medier og urcsports.no',
      desc: 'Henter bilder og historier fra deltakerne og logoer og tekst fra sponsorer og partnere, og setter dem sammen til innlegg for sosiale medier og urcsports.no.',
      when: 'Under planlegging',
      roles: ['admin', 'arrangor']
    },
    sekretariat: {
      name: 'Sekretariat',
      lede: 'Innsjekk og startnummer',
      desc: 'Innsjekk på løpsdagen, utdeling av startnummer og brikker, etteranmelding og flytting mellom puljer.',
      when: 'Under planlegging',
      roles: ['admin', 'arrangor']
    },
    tidtaking: {
      name: 'Tidtaking og resultater',
      lede: 'Live fra arenaen',
      desc: 'Tider fra alle fem etapper, etappepoeng, trøyegrad og sammenlagt. Liveresultater til storskjerm, speaker og mobil. Brukt i piloten i Granåsen 2026, videreutvikles til 2027.',
      when: 'Under planlegging',
      roles: ['admin', 'arrangor', 'partner']
    },
    revy: {
      name: 'Revy',
      lede: 'Høydepunkter rett etter løpet',
      desc: 'Henter bilder og video fra Google Drive, Stat Cards og resultater fra arrangementet, og setter sammen innhold som kan publiseres samme dag.',
      when: 'Under planlegging',
      roles: ['admin', 'arrangor']
    }
  };
  // Fasene på arrangementssiden og forsiden
  const PHASES = [
    { key: 'planlegging', name: 'Planlegging', lede: 'Før løpsdagen', desc: 'Økonomi, puljer og starttider, og arenaen. Planen alle jobber i.', items: ['arrangementskalkulator', 'lopssimulator', 'arenarigg'] },
    { key: 'promotering', name: 'Promotering', lede: 'Fra påmelding til startstreken', desc: 'Alt som posisjonerer arrangementet: Deltakerne og historiene deres, sponsorene og partnerne, og innholdet som sendes ut.', items: ['deltakerboard', 'partnere', 'innhold'] },
    { key: 'gjennomforing', name: 'Gjennomføring', lede: 'På løpsdagen og rett etter', desc: 'Sekretariat, tidtaking og resultater i sanntid fra arenaen, og høydepunktene ut mens løpet fortsatt er ferskt.', items: ['sekretariat', 'tidtaking', 'revy'] }
  ];
  // Mesterøkta er eget produkt med lokasjoner, ikke en del av ett arrangement
  const MESTEROKTA = {
    name: 'Mesterøkta',
    lede: 'For bedrifter, klubber og vennegjenger',
    desc: 'Sett opp steder, sesonger og økter med påmelding. Etter økta får bedriften eller laget en egen side de kan dele.',
    when: 'Settes opp av URC det første året'
  };
  // Mesterøkta-modulene på forsiden. Eget produkt, egen farge (salvie), ikke en fase i Løpernes Mester.
  const MO_MODULES = {
    mo_steder: { name: 'Mesterøkt-siden', lede: 'Kart, etapper og praktisk info', chip: 'I bruk',
      desc: 'Hver Mesterøkt får sin egen side med kart, etapper, referansetider og praktisk info. Når den publiseres, kommer den som et kort på urcsports.no/mesterokta og får egen side på mesterokta.no. Neste år dupliserer du den som mal.' },
    mo_okter: { name: 'Økter og påmelding', lede: 'Datoer, plasser og resultatliste', chip: 'I bruk',
      desc: 'Legg inn øktene med dato, plasser og påmeldingsvindu, åpne for alle eller lukket for én bedrift. Deltakerne melder seg på uten konto, og beste tid per etappe teller i resultatlista for Mesterøkta.' },
    mo_side: { name: 'Øktside', lede: 'Delbar side for bedriften og laget', chip: 'I bruk',
      desc: 'Etter økta får bedriften eller laget en side de kan dele: Logoene til partner og bedrift, lagbilde, ambassadøren som ledet økta, intern resultatliste og lenker til alle. Klar for sosiale medier og QR-kode.' }
  };
  const ROLE_LABEL = { admin: 'URC-admin', arrangor: 'Arrangør', partner: 'Partner', tidtaker: 'Tidtaker' };
  const STATUS_LABEL = { planlegging: 'Planlegging', bekreftet: 'Bekreftet', gjennomfort: 'Gjennomført', arkivert: 'Arkivert' };
  const PAST = ['gjennomfort', 'arkivert'];
  const isPast = e => PAST.includes(e.status);
  const KIND_LABEL = { lopernes_mester: 'Løpernes Mester', mesterokt: 'Mesterøkta', virtuell: 'Virtuell' };
  // Etappene i fast rekkefølge, og trøyefargene (svart er best)
  const STAGE_LIST = [['gate', 'Gate'], ['sprint', 'Sprint'], ['teknisk', 'Teknisk'], ['vertikal', 'Vertikal'], ['utfor', 'Utfor']];
  // Trøyeikon som i Mesterøkta-appen (literal hex, så det også virker i PNG-eksport)
  const JERSEY_HEX = { svart: ['#111', '#666'], rod: ['#8a1a1a', '#e08080'], bla: ['#1a2a7a', '#7a9bbf'], gronn: ['#1a4a2a', '#a8c5a0'], gul: ['#7a5e00', '#d4a020'], hvit: ['#cfcfcf', '#888'] };
  const JERSEY_KEY = { 'rød': 'rod', 'blå': 'bla', 'grønn': 'gronn' };
  const jerseyIcon = (v, size = 18, title) => {
    const k = JERSEY_KEY[v] || v, c = JERSEY_HEX[k];
    const fill = c ? c[0] : 'none', stroke = c ? c[1] : 'rgba(127,140,160,.55)';
    return `<svg class="jersey-ic" width="${size}" height="${size}" viewBox="0 0 24 24" style="vertical-align:middle"${title ? ` aria-label="${title}"` : ''}><path d="M8 3 L10.3 3 C10.3 4.6 13.7 4.6 13.7 3 L16 3 L20.5 6.6 L17.6 10.2 L16.6 9.2 L16.6 21 L7.4 21 L7.4 9.2 L6.4 10.2 L3.5 6.6 Z" fill="${fill}" stroke="${stroke}" stroke-width="${c ? 0.9 : 1}" stroke-linejoin="round"/>${title ? `<title>${title}</title>` : ''}</svg>`;
  };
  const JERSEY_COLOR = { svart: '#0a0a0a', rod: '#e0463c', 'rød': '#e0463c', bla: '#3b7dd8', 'blå': '#3b7dd8', gronn: '#4caf6a', 'grønn': '#4caf6a', gul: '#f2c230', hvit: '#f4f4f4' };
  // 263000 -> "4:23", 19440 -> "0:19,44"
  function fmtMs(ms) {
    if (ms == null) return '';
    const cs = Math.round(ms / 10), m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60, r = cs % 100;
    return m + ':' + String(s).padStart(2, '0') + (r ? ',' + String(r).padStart(2, '0') : '');
  }
  function demoResults() {
    const row = (n, f, l, nick, g, tot, rank, ur, t) => ({ registration_id: 'd' + n, first_name: f, last_name: l, nickname: nick, gender: g,
      class_label: (g === 'K' ? 'Kvinner' : 'Menn') + ' senior', total: tot, rank_gender: rank, stages_done: 5, complete: true, ur_score: ur,
      stages: Object.fromEntries(STAGE_LIST.map(([k], i) => [k, { time_ms: t[i], points: tot / 5, jersey: rank === 1 ? 'svart' : 'rød', rank }])),
      groups: n === 3 ? [] : [{ slug: 'sparebank-midt', name: 'Sparebank Midt' }] });
    return [row(1, 'Kari', 'Nordmann', 'Klatreren', 'K', 480.2, 1, 8.1, [312000, 24100, 262000, 301000, 128000]),
            row(2, 'Ola', 'Nordmann', null, 'M', 471.6, 1, 7.9, [262000, 19800, 214000, 266000, 121000]),
            row(3, 'Per', 'Hansen', 'Fjellgeita', 'M', 455.0, 2, 7.6, [270000, 20400, 219000, 259000, 130000])];
  }

  const qs = new URLSearchParams(location.search);
  const FILE = location.protocol === 'file:';
  const DEMO = FILE || !SUPABASE_URL || !SUPABASE_ANON_KEY;
  const IN_TOOL = /\/verktoy\//.test(location.pathname) || document.documentElement.hasAttribute('data-portal-tool');

  // Skjul innhold til tilgang er sjekket
  document.documentElement.classList.add('portal-loading');
  const earlyCss = document.createElement('style');
  earlyCss.textContent = 'html.portal-loading body>*:not(.pbar):not(.portal-msg){visibility:hidden}';
  document.head.appendChild(earlyCss);

  // ---------- Hjelpere ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('urcportal:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('urcportal:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const fmtDate = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Dato ikke satt';
  const fmtStamp = ts => {
    if (!ts) return '';
    const d = new Date(ts), now = new Date();
    const t = d.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? 'i dag ' + t : d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' }) + ' ' + t;
  };
  const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const daysTo = d => d ? Math.ceil((new Date(d + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5) : null;

  // ---------- Lenker (fungerer både på Vercel og som lokal fil) ----------
  const base = () => (FILE && IN_TOOL ? '../' : FILE ? '' : '/');
  function page(name) { return FILE ? base() + (name || 'index') + '.html' : '/' + (name || ''); }
  function href(slug, tool) {
    if (!slug) return page('arrangementer');
    if (FILE) return base() + (tool ? 'verktoy/' + tool + '.html?e=' + slug : 'arrangement.html?e=' + slug);
    return '/' + slug + (tool ? '/' + tool : '');
  }
  function partnerHref(slug) { return page('partner') + '?p=' + encodeURIComponent(slug); }
  function currentPartnerSlug() { return qs.get('p'); }
  function currentSlug() {
    if (qs.get('e')) return qs.get('e');
    const seg = location.pathname.split('/').filter(Boolean);
    return seg[0] && !/\.html$/.test(seg[0]) && seg[0] !== 'verktoy' ? decodeURIComponent(seg[0]) : null;
  }

  // ============================================================
  // Backend: Supabase eller demomodus (localStorage)
  // ============================================================
  let sb = null;
  if (!DEMO && window.supabase) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });
  }
  const must = ({ data, error }) => { if (error) throw error; return data; };

  const demo = {
    role() { return ['admin', 'arrangor', 'partner'].includes(qs.get('rolle')) ? qs.get('rolle') : store.get('demo-role', 'admin'); },
    events() {
      return store.get('demo-events', [{ id: 'demo-lm27', slug: 'lm27', name: 'Løpernes Mester 2027', venue: 'Granåsen, Trondheim', event_date: '2027-08-14', status: 'planlegging', kind: 'lopernes_mester', tools: Object.keys(TOOLS) },
        { id: 'demo-lm26', slug: 'lm26', name: 'Løpernes Mester 2026', venue: 'Granåsen, Trondheim', event_date: '2026-10-11', status: 'gjennomfort', kind: 'lopernes_mester', tools: [] }]);
    },
    tool(evId, tool) { return store.get('demo-tool:' + evId + ':' + tool, null); },
    setTool(evId, tool, row) { store.set('demo-tool:' + evId + ':' + tool, row); },
    members(evId) { return store.get('demo-members:' + evId, []); },
    setMembers(evId, list) { store.set('demo-members:' + evId, list); },
    partners() {
      return store.get('demo-partners', [{ id: 'demo-p-sparebank', slug: 'sparebank', name: 'Sparebank Midt', slogan: '', description: '', website_url: '', instagram: '', contact_email: '', logo_path: '', published: false }]);
    },
    setPartners(list) { store.set('demo-partners', list); },
    groups() { return store.get('demo-groups', [{ id: 'demo-g-ntnu', slug: 'ntnu', name: 'NTNU', kind: 'bedrift', partner_id: null },
      { id: 'demo-g-sparebank', slug: 'sparebank-midt', name: 'Sparebank Midt', kind: 'bedrift', partner_id: 'demo-p-sparebank' }]); },
    series() { return store.get('demo-series', [{ id: 'demo-s-trd27', slug: 'trondheim-2027', path: 'trondheim-sentrum', start_date: '2027-01-10', end_date: '2027-12-18', course: [], route: {}, name: 'Mesterøkta Trondheim Sentrum', kind: 'mesterokt', season: 2027, stages: [], is_public: true, alt_public: false,
      description: 'Fem etapper på Skansen. Én økt i måneden, og din beste tid per etappe teller i sesonglista.', location_id: 'demo-l-skansen', locations: { id: 'demo-l-skansen', name: 'Skansen', city: 'Trondheim' } }]); },
    sessions(slug) {
      const s = demo.series().find(x => x.slug === slug); if (!s) return null;
      const ses = (d, t, cap, taken, partners, groups) => ({ id: 'demo-o-' + d, slug: 'mo-' + d, name: s.name + ' · ' + d, event_date: d, starts_at: d + 'T' + t + ':00+01:00', venue: 'Skansen, Trondheim',
        status: 'planlegging', capacity: cap, price_ore: 0, taken, open: true, partners, groups });
      const vert = { slug: 'sparebank', name: 'Sparebank Midt', slogan: 'Vi løper sammen', description: 'Sparebank Midt står bak økta og deler ut premier til beste lag.', logo_path: null, tier: 'vert' };
      return { series: { slug: s.slug, name: s.name, kind: s.kind, season: s.season, description: s.description, location: { name: 'Skansen', city: 'Trondheim' }, stages: [], alt_public: false },
        sessions: [ses('2027-01-14', '17:30', 40, 12, [vert, { slug: 'coach', name: 'Coach Kari', slogan: 'Løpstrener', logo_path: null, tier: 'leder' }],
                       [{ id: 'demo-g-sparebank', slug: 'sparebank-midt', name: 'Sparebank Midt', kind: 'bedrift', self_select: true }, { id: 'demo-g-ntnu', slug: 'ntnu', name: 'NTNU', kind: 'bedrift', self_select: true }]),
                   { ...ses('2027-02-11', '17:30', 40, 40, [], []), open: false },
                   ses('2027-03-11', '18:00', null, 3, [], [])] };
    }
  };
  if (DEMO && qs.get('rolle')) store.set('demo-role', demo.role());

  const api = {
    async user() {
      if (DEMO) return { email: 'demo@urcsports.no' };
      if (!sb) return null;
      const { data } = await sb.auth.getSession();
      return data.session ? data.session.user : null;
    },
    async canLogin(email) {
      if (DEMO) return true;
      return must(await sb.rpc('portal_can_login', { p_email: email }));
    },
    async sendLink(email, next) {
      if (DEMO) return true;
      const ok = await api.canLogin(email);
      if (!ok) return false;
      must(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + (next || '/arrangementer'), shouldCreateUser: true } }));
      return true;
    },
    async signOut() { if (sb) await sb.auth.signOut(); },
    async isAdmin() {
      if (DEMO) return demo.role() === 'admin';
      return !!must(await sb.rpc('is_admin'));
    },
    async events() {
      if (DEMO) { const r = demo.role(); return demo.events().map(e => ({ ...e, role: r })); }
      const user = await api.user();
      const [evs, admin, mem] = await Promise.all([
        sb.from('events').select('*').order('event_date', { ascending: true, nullsFirst: false }).then(must),
        api.isAdmin(),
        sb.from('event_members').select('event_id,role').eq('email', user.email.toLowerCase()).then(must)
      ]);
      return evs.map(e => ({ ...e, role: admin ? 'admin' : (mem.find(m => m.event_id === e.id) || {}).role }));
    },
    async event(slug) {
      if (DEMO) { const e = demo.events().find(x => x.slug === slug); return e ? { ...e, role: demo.role() } : null; }
      const e = must(await sb.from('events').select('*').eq('slug', slug).maybeSingle());
      if (!e) return null;
      e.role = must(await sb.rpc('event_role', { eid: e.id }));
      return e;
    },
    async createEvent(ev) {
      if (DEMO) { const list = demo.events(); const e = { id: 'demo-' + ev.slug, status: 'planlegging', tools: Object.keys(TOOLS), ...ev }; list.push(e); store.set('demo-events', list); return e; }
      return must(await sb.from('events').insert(ev).select().single());
    },
    async updateEvent(id, patch) {
      if (DEMO) { const list = demo.events().map(e => e.id === id ? { ...e, ...patch } : e); store.set('demo-events', list); return; }
      must(await sb.from('events').update(patch).eq('id', id));
    },
    // Resultatliste beregnet i databasen (event_results). Tom liste hvis man ikke har tilgang.
    async results(slug) {
      if (DEMO) return demoResults();
      return must(await sb.rpc('event_results', { p_slug: slug })) || [];
    },
    async toolMeta(evId) {
      if (DEMO) return Object.keys(TOOLS).map(t => { const r = demo.tool(evId, t); return r && { tool: t, locked: r.locked, updated_at: r.updated_at, updated_by: r.updated_by }; }).filter(Boolean);
      return must(await sb.from('tool_state').select('tool,locked,updated_at,updated_by').eq('event_id', evId));
    },
    async loadTool(evId, tool) {
      if (DEMO) return demo.tool(evId, tool);
      return must(await sb.from('tool_state').select('state,locked,updated_at,updated_by').eq('event_id', evId).eq('tool', tool).maybeSingle());
    },
    async saveTool(evId, tool, state) {
      if (DEMO) { const r = demo.tool(evId, tool) || {}; demo.setTool(evId, tool, { ...r, state, updated_at: new Date().toISOString(), updated_by: 'demo@urcsports.no' }); return; }
      must(await sb.from('tool_state').upsert({ event_id: evId, tool, state }, { onConflict: 'event_id,tool' }));
    },
    async setLock(evId, tool, locked) {
      if (DEMO) { const r = demo.tool(evId, tool); if (r) demo.setTool(evId, tool, { ...r, locked }); return; }
      must(await sb.from('tool_state').update({ locked }).eq('event_id', evId).eq('tool', tool));
    },
    async loadInternal(evId) {
      if (DEMO) return store.get('demo-internal:' + evId, null);
      const r = must(await sb.from('calc_internal').select('state').eq('event_id', evId).maybeSingle());
      return r ? r.state : null;
    },
    async saveInternal(evId, state) {
      if (DEMO) { store.set('demo-internal:' + evId, state); return; }
      must(await sb.from('calc_internal').upsert({ event_id: evId, state }, { onConflict: 'event_id' }));
    },
    async history(evId, tool) {
      if (DEMO) return [];
      return must(await sb.from('tool_state_history').select('id,changed_at,changed_by').eq('event_id', evId).eq('tool', tool).order('changed_at', { ascending: false }).limit(15));
    },
    async restore(evId, tool, histId) {
      const h = must(await sb.from('tool_state_history').select('state').eq('id', histId).single());
      must(await sb.from('tool_state').update({ state: h.state }).eq('event_id', evId).eq('tool', tool));
    },
    async members(evId) {
      if (DEMO) return demo.members(evId);
      return must(await sb.from('event_members').select('*').eq('event_id', evId).order('role').order('email'));
    },
    async addMember(evId, m) {
      const row = { event_id: evId, email: m.email.trim().toLowerCase(), role: m.role, name: m.name || null, org: m.org || null };
      if (DEMO) { const l = demo.members(evId).filter(x => x.email !== row.email); l.push(row); demo.setMembers(evId, l); return; }
      must(await sb.from('event_members').upsert(row, { onConflict: 'event_id,email' }));
    },
    async removeMember(evId, email) {
      if (DEMO) { demo.setMembers(evId, demo.members(evId).filter(x => x.email !== email)); return; }
      must(await sb.from('event_members').delete().eq('event_id', evId).eq('email', email));
    },
    // ---------- Filer per arrangement og verktøy (privat bøtte event-files) ----------
    async uploadEventFile(evId, tool, file) {
      if (file.size > 20 * 1024 * 1024) throw new Error('Filen kan være maks 20 MB');
      if (DEMO) return null;
      const safe = file.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);
      const path = `${evId}/${tool}/${Date.now()}-${safe}`;
      must(await sb.storage.from('event-files').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }));
      return path;
    },
    async listEventFiles(evId, tool) {
      if (DEMO) return [];
      const rows = must(await sb.storage.from('event-files').list(`${evId}/${tool}`, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } }));
      return rows.filter(f => f.id).map(f => ({ ...f, path: `${evId}/${tool}/${f.name}` }));
    },
    // Tidsbegrenset lenke (1 time) til en privat fil
    async eventFileUrl(path, download) {
      if (DEMO || !path) return '';
      const r = must(await sb.storage.from('event-files').createSignedUrl(path, 3600, download ? { download } : undefined));
      return r.signedUrl;
    },
    async removeEventFile(path) {
      if (DEMO || !path) return;
      must(await sb.storage.from('event-files').remove([path]));
    },
    // ---------- Bedriftsside (partnerside med intern resultatliste) ----------
    // Åpen funksjon: virker uten innlogging når lenken (k) er riktig eller siden er offentlig
    async partnerPage(slug, token) {
      if (!sb) return null;
      return must(await sb.rpc('partner_page', { p_slug: slug, p_token: token || null }));
    },
    async partnerPageSettings(pid) {
      if (DEMO) return store.get('demo-ppage:' + pid, { partner_id: pid, token: 'demo', is_public: false, team_photo_path: null });
      const row = must(await sb.from('partner_pages').select('*').eq('partner_id', pid).maybeSingle());
      return row || must(await sb.from('partner_pages').insert({ partner_id: pid }).select().single());
    },
    async updatePartnerPage(pid, patch) {
      if (DEMO) { const r = { ...(await api.partnerPageSettings(pid)), ...patch }; store.set('demo-ppage:' + pid, r); return r; }
      return must(await sb.from('partner_pages').update(patch).eq('partner_id', pid).select().single());
    },
    async newPartnerPageToken(pid) {
      if (DEMO) return 'demo';
      return must(await sb.rpc('partner_page_new_token', { p_partner: pid }));
    },
    async uploadTeamPhoto(pid, file) {
      const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' })[file.type];
      if (!ext) throw new Error('Bruk PNG, JPG eller WebP');
      if (file.size > 2 * 1024 * 1024) throw new Error('Bildet kan være maks 2 MB. Lagre det i lavere oppløsning først.');
      if (DEMO) return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      const path = pid + '/lag-' + Date.now() + '.' + ext;
      must(await sb.storage.from('partner-logos').upload(path, file, { contentType: file.type, upsert: false }));
      return path;
    },
    partnerPageUrl(slug, token) {
      return (DEMO ? 'https://portal.urcsports.no' : location.origin) + '/bedrift?p=' + encodeURIComponent(slug) + (token ? '&k=' + token : '');
    },
    // ---------- Grupper (bedrift, klubb) ----------
    async allGroups() {
      if (DEMO) return demo.groups();
      return must(await sb.from('groups').select('*').order('name'));
    },
    async createGroup(g) {
      const slug = g.name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'gruppe';
      const row = { slug, name: g.name.trim(), kind: g.kind || 'bedrift', partner_id: g.partner_id || null };
      if (DEMO) { const l = demo.groups(); const n = { id: 'demo-g-' + slug, ...row }; l.push(n); store.set('demo-groups', l); return n; }
      return must(await sb.from('groups').insert(row).select().single());
    },
    async updateGroup(id, patch) {
      if (DEMO) { store.set('demo-groups', demo.groups().map(g => g.id === id ? { ...g, ...patch } : g)); return; }
      must(await sb.from('groups').update(patch).eq('id', id));
    },
    // Gruppene i et arrangement, med partnerens offentlige profil når gruppen er koblet til en partner
    async eventGroups(evId) {
      if (DEMO) { const all = demo.groups(), ps = demo.partners(); return store.get('demo-evgroups:' + evId, evId === 'demo-lm26' ? [{ group_id: 'demo-g-sparebank', self_select: true }, { group_id: 'demo-g-ntnu', self_select: false }] : []).map(x => { const g = all.find(a => a.id === x.group_id) || {}; return { ...x, ...g, group_id: x.group_id, partner: ps.find(p => p.id === g.partner_id) || null }; }); }
      const rows = must(await sb.from('event_groups').select('group_id,self_select,photo_path,page_hidden,groups(id,slug,name,kind,partner_id,logo_path)').eq('event_id', evId));
      const pids = [...new Set(rows.map(r => r.groups && r.groups.partner_id).filter(Boolean))];
      const ps = pids.length ? must(await sb.from('partners').select('id,slug,name,slogan,description,website_url,logo_path,published').in('id', pids)) : [];
      return rows.map(r => ({ ...r.groups, group_id: r.group_id, self_select: r.self_select, photo_path: r.photo_path, page_hidden: r.page_hidden, partner: ps.find(p => p.id === (r.groups || {}).partner_id) || null }))
        .sort((a, b) => a.name.localeCompare(b.name, 'nb'));
    },
    async addEventGroup(evId, groupId, selfSelect = false) {
      if (DEMO) { const l = store.get('demo-evgroups:' + evId, []).filter(x => x.group_id !== groupId); l.push({ group_id: groupId, self_select: selfSelect }); store.set('demo-evgroups:' + evId, l); return; }
      must(await sb.from('event_groups').upsert({ event_id: evId, group_id: groupId, self_select: selfSelect }, { onConflict: 'event_id,group_id' }));
    },
    async removeEventGroup(evId, groupId) {
      if (DEMO) { store.set('demo-evgroups:' + evId, store.get('demo-evgroups:' + evId, []).filter(x => x.group_id !== groupId)); return; }
      must(await sb.from('event_groups').delete().eq('event_id', evId).eq('group_id', groupId));
    },
    // Påmeldte med navn og gruppetilhørighet (for URC og arrangør)
    async eventRegistrations(evId) {
      if (DEMO) return store.get('demo-regs:' + evId, [
        { id: 'r1', bib: 1, status: 'confirmed', nickname: 'Klatreren', runners: { first_name: 'Kari', last_name: 'Nordmann', gender: 'K' }, registration_groups: [] },
        { id: 'r2', bib: 2, status: 'confirmed', nickname: null, runners: { first_name: 'Ola', last_name: 'Nordmann', gender: 'M' }, registration_groups: [] },
        { id: 'r3', bib: 3, status: 'confirmed', nickname: 'Fjellgeita', runners: { first_name: 'Per', last_name: 'Hansen', gender: 'M' }, registration_groups: [] }]);
      return must(await sb.from('registrations').select('id,bib,status,nickname,class,payment_status,source,promo_codes(code),runners(first_name,last_name,gender),registration_groups(group_id)')
        .eq('event_id', evId).order('created_at'));
    },
    // Arrangementssiden (lopernesmester.no): nyheter
    async eventNews(evId) { if (DEMO) return store.get('demo-news:' + evId, []); return must(await sb.from('event_news').select('*').eq('event_id', evId).order('created_at', { ascending: false })); },
    async saveNews(row) {
      if (DEMO) { const l = store.get('demo-news:' + row.event_id, []); if (row.id) Object.assign(l.find(x => x.id === row.id) || {}, row); else l.unshift({ id: 'n' + Date.now(), created_at: new Date().toISOString(), ...row }); store.set('demo-news:' + row.event_id, l); return; }
      return row.id ? must(await sb.from('event_news').update(row).eq('id', row.id)) : must(await sb.from('event_news').insert(row));
    },
    async deleteNews(id) { if (DEMO) return; return must(await sb.from('event_news').delete().eq('id', id)); },
    lmPageUrl(ev) { const y = /^lm(\d\d)$/.exec(ev.slug || ''); return 'https://lopernesmester.no/' + (y ? '20' + y[1] : ev.slug); },
    // Manuell påmelding, betaling og promokoder (bare URC)
    async adminRegister(evId, f) {
      if (DEMO) return { bib: 99, status: 'confirmed', payment_status: f.payment || 'gratis' };
      return must(await sb.rpc('admin_register', { p_event: evId, p_first_name: f.first, p_last_name: f.last, p_gender: f.gender, p_email: f.email || null,
        p_birth_date: f.birth || null, p_nickname: f.nickname || null, p_payment: f.payment || null, p_code: f.code || null, p_groups: f.groups || [], p_bib: f.bib || null }));
    },
    async setPayment(regId, status, code) {
      if (DEMO) return { payment_status: status };
      return must(await sb.rpc('set_payment', { p_registration: regId, p_status: status, p_code: code === undefined ? null : code }));
    },
    async promoCodes(evId) {
      if (DEMO) return store.get('demo-promo:' + evId, []);
      return must(await sb.from('promo_codes').select('id,code,discount_pct,max_uses,valid_until,note,registrations(id,status)').eq('event_id', evId).order('created_at'));
    },
    async createPromoCode(evId, row) {
      if (DEMO) { const l = store.get('demo-promo:' + evId, []); l.push({ id: 'p' + Date.now(), ...row, registrations: [] }); store.set('demo-promo:' + evId, l); return; }
      return must(await sb.from('promo_codes').insert({ event_id: evId, ...row }));
    },
    async deletePromoCode(id) { if (DEMO) return; return must(await sb.from('promo_codes').delete().eq('id', id)); },
    // Sletting av relasjoner (grupper, partnere, ambassadører)
    async relationUsage(kind, id) { if (DEMO) return { events: 0, runners: 0 }; return must(await sb.rpc('relation_usage', { p_kind: kind, p_id: id })); },
    async deleteRelation(kind, id, moveTo) { if (DEMO) return; return must(await sb.rpc('delete_relation', { p_kind: kind, p_id: id, p_move_to: moveTo || null })); },
    async setRegistrationGroup(evId, regId, groupId, on) {
      if (DEMO) {
        const l = await api.eventRegistrations(evId);
        l.forEach(r => { if (r.id !== regId) return; r.registration_groups = r.registration_groups.filter(x => x.group_id !== groupId); if (on) r.registration_groups.push({ group_id: groupId }); });
        store.set('demo-regs:' + evId, l); return;
      }
      if (on) {
        const { error } = await sb.from('registration_groups').insert({ registration_id: regId, group_id: groupId });
        if (error && error.code !== '23505') throw error;  // finnes fra før: greit
      }
      else must(await sb.from('registration_groups').delete().eq('registration_id', regId).eq('group_id', groupId));
    },
    // ---------- Mesterøkta: sesonger og økter ----------
    async allSeries() {
      if (DEMO) return demo.series();
      return must(await sb.from('series').select('*,locations(id,slug,name,city)').order('season', { ascending: false }).order('name'));
    },
    async seriesBySlug(slug) {
      if (DEMO) return demo.series().find(x => x.slug === slug) || null;
      return must(await sb.from('series').select('*,locations(id,slug,name,city)').eq('slug', slug).maybeSingle());
    },
    async createSeries(row) {
      if (DEMO) { const l = demo.series(); const n = { id: 'demo-s-' + row.slug, is_public: false, alt_public: false, ...row }; l.push(n); store.set('demo-series', l); return n; }
      return must(await sb.from('series').insert(row).select().single());
    },
    async updateSeries(id, patch) {
      if (DEMO) { store.set('demo-series', demo.series().map(x => x.id === id ? { ...x, ...patch } : x)); return; }
      must(await sb.from('series').update(patch).eq('id', id));
    },
    async allLocations() {
      if (DEMO) return [{ id: 'demo-l-skansen', slug: 'trondheim', name: 'Skansen', city: 'Trondheim', is_published: true, card_text: 'Fem etapper rundt Skansen og Kalvskinnet.', course: [], practical: {}, map: {}, sort: 1 },
                        { id: 'demo-l-rissa', slug: 'rissa', name: 'Rissa', city: 'Rissa', is_published: false, course: [], practical: {}, map: {}, sort: 2 }];
      return must(await sb.from('locations').select('*').order('city').order('name'));
    },
    async createLocation(l) {
      const slug = l.slug || slugify((l.city ? l.city + '-' : '') + l.name);
      if (DEMO) return { id: 'demo-l-' + slug, slug, ...l };
      return must(await sb.from('locations').insert({ slug, name: l.name.trim(), city: (l.city || '').trim() || null }).select().single());
    },
    // Øktene i en sesong, med antall påmeldte
    async seriesEvents(seriesId) {
      if (DEMO) return demo.events().filter(e => e.series_id === seriesId).map(e => ({ ...e, taken: 0 }));
      // Egne datoer (skjulte økter for tider løperne legger inn selv) vises ikke som økter
      const evs = must(await sb.from('events').select('*').eq('series_id', seriesId).eq('own_date', false).order('event_date', { ascending: true, nullsFirst: false }).order('starts_at'));
      if (!evs.length) return evs;
      const regs = must(await sb.from('registrations').select('event_id,status').in('event_id', evs.map(e => e.id)));
      return evs.map(e => ({ ...e, taken: regs.filter(r => r.event_id === e.id && r.status !== 'cancelled').length }));
    },
    // Sesonglista. mode: 'etappe' (standard, beste tid per etappe) eller 'okt' (beste hele økt)
    async seriesResults(slug, mode) {
      if (DEMO) return demoResults().map(r => ({ ...r, sessions: 2, best_event_name: 'Økt 1' }));
      return must(await sb.rpc('series_results', { p_slug: slug, p_mode: mode || 'etappe' })) || [];
    },
    // Åpne funksjoner for påmeldingssiden (ingen innlogging)
    async seriesSessions(slug) {
      if (DEMO) return demo.sessions(slug);
      return must(await sb.rpc('series_sessions', { p_slug: slug }));
    },
    async registerSession(p) {
      if (DEMO) return { status: 'confirmed', bib: 42, event: 'Demoøkt', event_date: '2027-01-15' };
      return must(await sb.rpc('mesterokt_register', {
        p_event: p.event, p_first_name: p.first_name, p_last_name: p.last_name, p_email: p.email, p_gender: p.gender,
        p_birth_date: p.birth_date, p_nickname: p.nickname || null, p_groups: p.groups || [], p_marketing: !!p.marketing, p_terms: !!p.terms }));
    },
    registrationUrl(slug) { return (DEMO ? 'https://portal.urcsports.no' : location.origin) + '/pamelding?s=' + encodeURIComponent(slug); },
    async eventPartnerList(evId) {
      if (DEMO) return store.get('demo-evpartners:' + evId, []).map(x => ({ ...x, partners: demo.partners().find(p => p.id === x.partner_id) || {} }));
      return must(await sb.from('event_partners').select('partner_id,tier,sort,partners(id,slug,name,logo_path)').eq('event_id', evId).order('sort'));
    },
    async setEventPartner(evId, pid, tier) {
      if (DEMO) { const l = store.get('demo-evpartners:' + evId, []).filter(x => x.partner_id !== pid); if (tier) l.push({ partner_id: pid, tier, sort: 0 }); store.set('demo-evpartners:' + evId, l); return; }
      return api.setPartnerEvent(pid, evId, tier);
    },
    // ---------- Ambassadører (databank) ----------
    async allAmbassadors() {
      if (DEMO) return store.get('demo-amb', [{ id: 'demo-a-kari', slug: 'kari-coach', name: 'Kari Coach', kind: 'trener', title: 'Løpstrener', bio: 'Leder Mesterøkter for bedrifter i Trondheim.', links: { instagram: '@karicoach' }, is_public: true }]);
      return must(await sb.from('ambassadors').select('*').order('name'));
    },
    async createAmbassador(a) {
      const row = { slug: slugify(a.name) || 'ambassador', name: a.name.trim(), kind: a.kind || 'annet' };
      if (DEMO) { const l = await api.allAmbassadors(); const n = { id: 'demo-a-' + row.slug, links: {}, is_public: true, ...row }; l.push(n); store.set('demo-amb', l); return n; }
      return must(await sb.from('ambassadors').insert(row).select().single());
    },
    async updateAmbassador(id, patch) {
      if (DEMO) { store.set('demo-amb', (await api.allAmbassadors()).map(x => x.id === id ? { ...x, ...patch } : x)); return; }
      must(await sb.from('ambassadors').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id));
    },
    async eventAmbassadors(evId) {
      if (DEMO) { const all = await api.allAmbassadors(); return store.get('demo-evamb:' + evId, []).map(x => ({ ...x, ambassadors: all.find(a => a.id === x.ambassador_id) || {} })); }
      return must(await sb.from('event_ambassadors').select('ambassador_id,role,sort,ambassadors(id,slug,name,title,photo_path)').eq('event_id', evId).order('sort'));
    },
    async setEventAmbassador(evId, aid, role) {
      if (DEMO) { const l = store.get('demo-evamb:' + evId, []).filter(x => x.ambassador_id !== aid); if (role) l.push({ ambassador_id: aid, role, sort: 0 }); store.set('demo-evamb:' + evId, l); return; }
      if (!role) return must(await sb.from('event_ambassadors').delete().eq('event_id', evId).eq('ambassador_id', aid));
      must(await sb.from('event_ambassadors').upsert({ event_id: evId, ambassador_id: aid, role }));
    },
    // Offentlige bilder og GPX (steder, ambassadører). Bare URC laster opp.
    async uploadPublicMedia(prefix, file, type) {
      const ct = type || file.type;
      const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'application/gpx+xml': 'gpx' })[ct];
      if (!ext) throw new Error('Filtypen støttes ikke');
      if (file.size > 10 * 1024 * 1024) throw new Error('Filen kan være maks 10 MB');
      if (DEMO) return ct.startsWith('image/') ? await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }) : 'demo.gpx';
      const path = prefix + '-' + Date.now() + '.' + ext;
      must(await sb.storage.from('public-media').upload(path, file, { contentType: ct, upsert: false }));
      return path;
    },
    publicUrl(path) { return api.logoUrl(path, 'public-media'); },
    async searchRunners(q) {
      if (DEMO) return [{ id: 'demo-r1', first_name: 'Kari', last_name: 'Nordmann' }];
      const t = q.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().split(/\s+/); if (!t[0]) return [];
      let x = sb.from('runners').select('id,first_name,last_name').limit(8);
      x = t.length > 1 ? x.ilike('first_name', t[0] + '%').ilike('last_name', t.slice(1).join(' ') + '%') : x.or('first_name.ilike.' + t[0] + '%,last_name.ilike.' + t[0] + '%');
      return must(await x);
    },
    async runnerName(id) {
      if (!id) return null; if (DEMO) return 'Kari Nordmann';
      const r = must(await sb.from('runners').select('first_name,last_name').eq('id', id).maybeSingle());
      return r ? r.first_name + ' ' + r.last_name : null;
    },
    // ---------- Steder (Mesterøkta) ----------
    async updateLocation(id, patch) {
      if (DEMO) return;
      must(await sb.from('locations').update(patch).eq('id', id));
    },
    // Offentlige funksjoner for Mesterøkt-sidene (mesterokta.no/<path>, arkiv mesterokta.no/mo26/<path>) og kortene på urcsports.no
    async moCards() { if (!sb) return []; return must(await sb.rpc('mo_cards')) || []; },
    async moPage(path, year, slug) { if (!sb) return null; return must(await sb.rpc('mo_page', { p_path: path || null, p_year: year || null, p_slug: slug || null })); },
    moPageUrl(s, archive) { return (DEMO ? 'https://portal.urcsports.no' : location.origin) + '/pamelding?m=' + encodeURIComponent(s.path || '') + (archive ? '&ar=' + s.season : ''); },
    // Felles tekster (intro, poeng, trøyer, deltakelse)
    async siteTexts() {
      if (DEMO) return store.get('demo-texts', { mo_intro: 'URC Mesterøkta er en uhøytidelig og sosial konkurransearena.' });
      return Object.fromEntries((must(await sb.from('site_texts').select('key,value')) || []).map(r => [r.key, r.value]));
    },
    async setSiteText(key, value) {
      if (DEMO) { store.set('demo-texts', { ...(await api.siteTexts()), [key]: value }); return; }
      must(await sb.from('site_texts').upsert({ key, value, updated_at: new Date().toISOString() }));
    },
    // Lås: Gjennomførte arrangementer er låst. URC kan låse opp for retting (logges).
    async lockState(evId) {
      if (DEMO) return { past: false, locked: false };
      return must(await sb.rpc('event_lock_state', { p_event: evId })) || { past: false, locked: false };
    },
    // Generisk RPC (brukt av tidtakingen)
    async rpc(fn, args) {
      if (DEMO) throw new Error('Ikke tilgjengelig i demomodus');
      return must(await sb.rpc(fn, args || {}));
    },
    async myTimingEvents() {
      if (DEMO) return [];
      return must(await sb.rpc('my_timing_events')) || [];
    },
    async unlockEvent(evId, minutes) {
      if (DEMO) return null;
      return must(await sb.rpc('unlock_event', { p_event: evId, p_minutes: minutes }));
    },
    async duplicateEvent(evId, slug, name, date, participants, times) {
      if (DEMO) return slug;
      return must(await sb.rpc('duplicate_event', { p_event: evId, p_slug: slug, p_name: name || null, p_date: date || null, p_participants: !!participants, p_times: !!times }));
    },
    async moveRegistration(regId, evId) {
      if (DEMO) return;
      must(await sb.rpc('move_registration', { p_registration: regId, p_event: evId }));
    },
    async bestTimes(seriesId) {
      if (DEMO) return { gate: { M: { ms: 263000, name: 'Demo', from: 'Mesterøkta Trondheim 2026' } } };
      return must(await sb.rpc('mo_best_times', { p_series: seriesId })) || {};
    },
    // Løpere som har sagt ja til å bli vist og promotert (offentlig profil), med arrangementene de er påmeldt
    async promoRunners() {
      if (DEMO) return [];
      return must(await sb.from('runners').select('id,first_name,last_name,nickname,gender,club,city,runner_types,backstory,photo_path,registrations(status,events(slug,name,kind,event_date))').eq('public_profile', true).order('last_name'));
    },
    // ---------- Øktsiden ----------
    async sessionPage(ev, group) {
      if (!sb) return null;
      return must(await sb.rpc('session_page', { p_event: ev, p_group: group || null }));
    },
    async sessionSignup(ev) {
      if (DEMO) { const d = demo.sessions('trondheim-2027'); return { ...d, single: true, sessions: [d.sessions[0]] }; }
      return must(await sb.rpc('session_signup', { p_event: ev }));
    },
    sessionUrl(ev, group) { return (DEMO ? 'https://portal.urcsports.no' : location.origin) + '/okt?o=' + encodeURIComponent(ev) + (group ? '&g=' + encodeURIComponent(group) : ''); },
    signupUrl(ev) { return (DEMO ? 'https://portal.urcsports.no' : location.origin) + '/pamelding?o=' + encodeURIComponent(ev); },
    async setEventGroupHidden(evId, groupId, hidden) {
      if (DEMO) { store.set('demo-evgroups:' + evId, store.get('demo-evgroups:' + evId, []).map(x => x.group_id === groupId ? { ...x, page_hidden: hidden } : x)); return; }
      must(await sb.from('event_groups').update({ page_hidden: hidden }).eq('event_id', evId).eq('group_id', groupId));
    },
    // ---------- Gruppeprofil og gruppeside ----------
    async uploadGroupMedia(groupId, file, prefix) {
      const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' })[file.type];
      if (!ext) throw new Error('Bruk PNG, JPG, WebP eller SVG');
      if (file.size > 3 * 1024 * 1024) throw new Error('Bildet kan være maks 3 MB');
      if (DEMO) return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      const path = groupId + '/' + prefix + '-' + Date.now() + '.' + ext;
      must(await sb.storage.from('group-media').upload(path, file, { contentType: file.type, upsert: false }));
      return path;
    },
    async setEventGroupPhoto(evId, groupId, path) {
      if (DEMO) { store.set('demo-evgroups:' + evId, store.get('demo-evgroups:' + evId, []).map(x => x.group_id === groupId ? { ...x, photo_path: path } : x)); return; }
      must(await sb.from('event_groups').update({ photo_path: path }).eq('event_id', evId).eq('group_id', groupId));
    },
    async groupPageSettings(gid) {
      if (DEMO) return store.get('demo-gpage:' + gid, { group_id: gid, token: 'demo', is_public: false });
      const row = must(await sb.from('group_pages').select('*').eq('group_id', gid).maybeSingle());
      return row || must(await sb.from('group_pages').insert({ group_id: gid }).select().single());
    },
    async updateGroupPage(gid, patch) {
      if (DEMO) { const r = { ...(await api.groupPageSettings(gid)), ...patch }; store.set('demo-gpage:' + gid, r); return r; }
      return must(await sb.from('group_pages').update(patch).eq('group_id', gid).select().single());
    },
    async newGroupPageToken(gid) {
      if (DEMO) return 'demo';
      return must(await sb.rpc('group_page_new_token', { p_group: gid }));
    },
    async groupPage(slug, token) {
      if (!sb) return null;
      return must(await sb.rpc('group_page', { p_slug: slug, p_token: token || null }));
    },
    groupPageUrl(slug, token) {
      return (DEMO ? 'https://portal.urcsports.no' : location.origin) + '/bedrift?g=' + encodeURIComponent(slug) + (token ? '&k=' + token : '');
    },
    // ---------- Partnerprofil ----------
    async myPartners() {
      if (DEMO) return demo.role() === 'admin' || demo.role() === 'partner' ? demo.partners() : [];
      const user = await api.user();
      const rows = must(await sb.from('partner_members').select('partner_id').eq('email', user.email.toLowerCase()));
      if (!rows.length) return [];
      return must(await sb.from('partners').select('*').in('id', rows.map(r => r.partner_id)).order('name'));
    },
    async allPartners() {
      if (DEMO) return demo.partners();
      return must(await sb.from('partners').select('*').order('name'));
    },
    async partner(slug) {
      if (DEMO) return demo.partners().find(p => p.slug === slug) || null;
      return must(await sb.from('partners').select('*').eq('slug', slug).maybeSingle());
    },
    async canEditPartner(pid) {
      if (DEMO) return ['admin', 'partner'].includes(demo.role());
      if (await api.isAdmin()) return true;
      const user = await api.user();
      const r = must(await sb.from('partner_members').select('partner_id').eq('partner_id', pid).eq('email', user.email.toLowerCase()));
      return r.length > 0;
    },
    async createPartner(p) {
      const row = { slug: p.slug, name: p.name.trim() };
      if (DEMO) { const l = demo.partners(); const n = { id: 'demo-p-' + row.slug, published: false, ...row, updated_at: new Date().toISOString() }; l.push(n); demo.setPartners(l); return n; }
      return must(await sb.from('partners').insert(row).select().single());
    },
    async updatePartner(pid, patch) {
      if (DEMO) { const l = demo.partners().map(p => p.id === pid ? { ...p, ...patch, updated_at: new Date().toISOString(), updated_by: 'demo@urcsports.no' } : p); demo.setPartners(l); return l.find(p => p.id === pid); }
      return must(await sb.from('partners').update(patch).eq('id', pid).select().single());
    },
    async uploadLogo(pid, file) {
      const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' })[file.type];
      if (!ext) throw new Error('Bruk PNG, JPG, WebP eller SVG');
      if (file.size > 2 * 1024 * 1024) throw new Error('Logoen kan være maks 2 MB');
      if (DEMO) return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      const path = pid + '/logo-' + Date.now() + '.' + ext;
      must(await sb.storage.from('partner-logos').upload(path, file, { contentType: file.type, upsert: false }));
      return path;
    },
    logoUrl(path, bucket) {
      if (!path) return '';
      if (/^(data:|https?:\/\/)/.test(path)) return path;   // innebygd eller ekstern adresse (f.eks. bilde i WordPress)
      return SUPABASE_URL + '/storage/v1/object/public/' + (bucket || 'partner-logos') + '/' + path.split('/').map(encodeURIComponent).join('/');
    },
    mediaUrl(path) { return api.logoUrl(path, 'group-media'); },
    async partnerMembers(pid) {
      if (DEMO) return store.get('demo-pmembers:' + pid, []);
      return must(await sb.from('partner_members').select('*').eq('partner_id', pid).order('email'));
    },
    async addPartnerMember(pid, m) {
      const row = { partner_id: pid, email: m.email.trim().toLowerCase(), name: m.name || null };
      if (DEMO) { const l = store.get('demo-pmembers:' + pid, []).filter(x => x.email !== row.email); l.push(row); store.set('demo-pmembers:' + pid, l); return; }
      must(await sb.from('partner_members').upsert(row, { onConflict: 'partner_id,email' }));
    },
    async removePartnerMember(pid, email) {
      if (DEMO) { store.set('demo-pmembers:' + pid, store.get('demo-pmembers:' + pid, []).filter(x => x.email !== email)); return; }
      must(await sb.from('partner_members').delete().eq('partner_id', pid).eq('email', email));
    },
    async partnerEvents(pid) {
      if (DEMO) return store.get('demo-pevents:' + pid, []);
      return must(await sb.from('event_partners').select('event_id,tier,sort').eq('partner_id', pid));
    },
    async setPartnerEvent(pid, eventId, tier) {
      if (DEMO) { const l = store.get('demo-pevents:' + pid, []).filter(x => x.event_id !== eventId); if (tier) l.push({ event_id: eventId, tier }); store.set('demo-pevents:' + pid, l); return; }
      if (!tier) { must(await sb.from('event_partners').delete().eq('partner_id', pid).eq('event_id', eventId)); return; }
      must(await sb.from('event_partners').upsert({ partner_id: pid, event_id: eventId, tier }, { onConflict: 'event_id,partner_id' }));
    },
    subscribe(evId, cb) {
      if (DEMO || !sb) return () => {};
      const ch = sb.channel('ts-' + evId).on('postgres_changes', { event: '*', schema: 'public', table: 'tool_state', filter: 'event_id=eq.' + evId }, p => cb(p.new || {})).subscribe();
      return () => sb.removeChannel(ch);
    }
  };

  // ============================================================
  // Felles UI
  // ============================================================
  const LOGO = `<img class="urc-logo" src="${base()}assets/img/urc-logo.svg" alt="URC" width="36" height="36">`;
  // Favicon
  (function () { const l = document.createElement('link'); l.rel = 'icon'; l.type = 'image/svg+xml'; l.href = base() + 'assets/img/urc-logo.svg'; document.head.appendChild(l); })();

  async function requireUser() {
    const u = await api.user();
    if (u) return u;
    const next = location.pathname + location.search;
    location.replace(page('logg-inn') + '?neste=' + encodeURIComponent(next));
    return new Promise(() => {});
  }
  function ready() { document.documentElement.classList.remove('portal-loading'); }
  function message(title, text, link) {
    ready();
    document.body.innerHTML = `<div class="portal-msg"><div class="pm-card"><div class="pm-logo">${LOGO}</div><h1>${esc(title)}</h1><p>${text}</p>${link ? `<a class="pm-btn" href="${link.href}">${esc(link.label)}</a>` : ''}</div></div>`;
  }
  function demoBanner() {
    if (!DEMO) return '';
    const r = demo.role();
    const sel = ['admin', 'arrangor', 'partner'].map(x => `<option value="${x}"${x === r ? ' selected' : ''}>${ROLE_LABEL[x]}</option>`).join('');
    return `<div class="pdemo"><b>Demomodus:</b> Supabase er ikke koblet til. Data lagres kun i denne nettleseren. <label>Vis som <select id="pdemoRole">${sel}</select></label></div>`;
  }
  function bindDemo(root) {
    const s = (root || document).querySelector('#pdemoRole');
    if (s) s.addEventListener('change', () => { store.set('demo-role', s.value); const u = new URL(location.href); u.searchParams.delete('rolle'); location.href = u.toString(); });
  }

  // ---------- Verktøylinje i verktøyene ----------
  const BAR_CSS = `
.pbar{--pb-bg:#081221;--pb-line:#1e3a5f;--pb-fg:#e8f0e8;--pb-mu:#8fa3b8;--pb-sage:#a8c5a0;--pb-gold:#f5a623;
  position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;min-height:46px;padding:6px max(16px,env(safe-area-inset-left,0px));
  background:var(--pb-bg);border-bottom:1px solid var(--pb-line);color:var(--pb-fg);font:500 13px/1.3 Barlow,system-ui,sans-serif;box-sizing:border-box}
.pbar a{color:inherit;text-decoration:none}
.pbar .pb-logo{display:flex;align-items:center;gap:10px;color:var(--pb-fg)}
.pbar .pb-logo .urc-logo{height:30px;width:30px;display:block}
.pbar .pb-crumb{display:flex;align-items:center;gap:8px;min-width:0;font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:15px;letter-spacing:.06em;text-transform:uppercase}
.pbar .pb-crumb a{color:var(--pb-mu)} .pbar .pb-crumb a:hover{color:var(--pb-fg)}
.pbar .pb-crumb i{color:#3a5778;font-style:normal}
.pbar .pb-sp{flex:1}
.pbar .pb-role{border:1px solid var(--pb-line);border-radius:99px;padding:2px 9px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--pb-sage)}
.pbar .pb-status{display:flex;align-items:center;gap:6px;color:var(--pb-mu);font-size:12px;white-space:nowrap}
.pbar .pb-status::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--dot,#5fd39a)}
.pbar .pb-status[data-s=pending]{--dot:#f5a623}.pbar .pb-status[data-s=saving]{--dot:#f5a623}
.pbar .pb-status[data-s=error]{--dot:#ff5a5f;color:#ff8a8d}.pbar .pb-status[data-s=view]{--dot:#5e7590}
.pbar .pb-user{color:var(--pb-mu);font-size:12px}
.pbar .pb-btn{appearance:none;background:transparent;border:1px solid var(--pb-line);color:var(--pb-fg);border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
.pbar .pb-btn:hover{border-color:var(--pb-sage)}
.pnote{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:9px max(16px,env(safe-area-inset-left,0px));background:#2a2210;border-bottom:1px solid #5a4416;color:#f3dca8;font:500 13px/1.4 Barlow,system-ui,sans-serif}
.pnote[hidden]{display:none}
.pnote .pb-btn{appearance:none;background:#f5a623;border:0;color:#0d1b2e;border-radius:6px;padding:5px 11px;font:600 12px Barlow,sans-serif;cursor:pointer}
.pnote .pb-btn.ghost{background:transparent;border:1px solid #8a6a26;color:#f3dca8}
.pdemo{padding:8px 16px;background:#13283f;border-bottom:1px solid #29496f;color:#c9d6e3;font:13px/1.4 Barlow,system-ui,sans-serif}
.pdemo select{width:auto!important;margin-left:6px;background:#0f2035;color:#e8f0e8;border:1px solid #29496f;border-radius:4px;padding:2px 6px;font:inherit}
.portal-msg{min-height:100vh;display:grid;place-items:center;padding:24px;background:#0b1626;color:#e8f0e8;font-family:Barlow,system-ui,sans-serif}
.pm-card{max-width:440px;text-align:center}
.pm-logo .urc-logo{height:56px;width:56px;display:inline-block}
.pm-card h1{font-family:"Barlow Condensed",sans-serif;text-transform:uppercase;font-size:30px;margin:16px 0 8px}
.pm-card p{color:#8fa3b8;margin:0 0 20px}
.pm-btn{display:inline-block;background:#a8c5a0;color:#0b1626;padding:10px 18px;border-radius:6px;font-weight:600;text-decoration:none}
@media (max-width:640px){.pbar .pb-user{display:none}}
@media print{.pbar,.pnote,.pdemo{display:none!important}}`;

  function injectBarCss() {
    if (document.getElementById('pbar-css')) return;
    const s = document.createElement('style'); s.id = 'pbar-css'; s.textContent = BAR_CSS; document.head.appendChild(s);
  }

  function mountBar(ev, tool, user) {
    injectBarCss();
    const wrap = document.createElement('div');
    wrap.className = 'pbar-wrap';
    wrap.innerHTML = demoBanner() + `
      <div class="pbar" role="navigation" aria-label="Portal">
        <a class="pb-logo" href="${page('arrangementer')}" title="Alle arrangementer">${LOGO}</a>
        <div class="pb-crumb"><a href="${href(ev.slug)}">${esc(ev.name)}</a><i>/</i><span>${esc(TOOLS[tool].name)}</span></div>
        <span class="pb-sp"></span>
        <span class="pb-role">${esc(ROLE_LABEL[ev.role] || '')}</span>
        <span class="pb-status" id="pbStatus" data-s="ok">Klar</span>
        <span class="pb-user">${esc(user.email)}</span>
      </div>
      <div class="pnote" id="pbNote" hidden></div>`;
    // Full bredde uavhengig av verktøyets body-padding
    const cs = getComputedStyle(document.body);
    wrap.style.margin = `-${cs.paddingTop} -${cs.paddingRight} ${parseFloat(cs.paddingTop) ? '16px' : '0'} -${cs.paddingLeft}`;
    document.body.prepend(wrap);
    bindDemo(wrap);
    return {
      status(s, text) { const el = wrap.querySelector('#pbStatus'); el.dataset.s = s; el.textContent = text; },
      note(html, actions) {
        const n = wrap.querySelector('#pbNote');
        if (!html) { n.hidden = true; n.innerHTML = ''; return; }
        n.innerHTML = `<span>${html}</span>` + (actions || []).map((a, i) => `<button class="pb-btn${a.ghost ? ' ghost' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('');
        n.querySelectorAll('button').forEach(b => b.onclick = () => actions[+b.dataset.i].run());
        n.hidden = false;
      }
    };
  }

  // ---------- Start et verktøy ----------
  async function bootTool(tool) {
    try {
      const user = await requireUser();
      const slug = currentSlug();
      const ev = slug && await api.event(slug);
      if (!ev || !ev.role) return message('Ingen tilgang', 'Fant ikke arrangementet, eller du har ikke tilgang til det.', { href: page('arrangementer'), label: 'Til dine arrangementer' });
      if (!TOOLS[tool].roles.includes(ev.role)) return message('Ingen tilgang', 'Rollen din har ikke tilgang til dette verktøyet.', { href: href(ev.slug), label: 'Tilbake til arrangementet' });
      const isAdmin = ev.role === 'admin';
      const row = await api.loadTool(ev.id, tool);
      const internal = isAdmin && tool === 'arrangementskalkulator' ? await api.loadInternal(ev.id) : undefined;
      const locked = !!(row && row.locked);
      // Gjennomført arrangement: Bare lesing, med mindre URC har slått på redigeringsmodus
      const evLock = await api.lockState(ev.id).catch(() => ({ past: false, locked: false }));
      const pastLocked = evLock.past && evLock.locked;
      const readOnly = ev.role === 'partner' || (locked && !isAdmin) || pastLocked;
      const bar = mountBar(ev, tool, user);
      document.title = TOOLS[tool].name + ' · ' + ev.name;

      // Lagring med forsinkelse
      let last = row ? JSON.stringify(row.state) : null, pending = null, timer = null, paused = false, iTimer = null, iPending = null;
      const okText = () => readOnly ? (ev.role === 'partner' ? 'Visning: Endringer lagres ikke' : pastLocked ? 'Gjennomført og låst: Endringer lagres ikke' : 'Låst av URC: Endringer lagres ikke')
        : row && row.updated_at ? 'Lagret ' + fmtStamp(row.updated_at) : 'Ikke lagret ennå';
      bar.status(readOnly ? 'view' : 'ok', okText());

      async function flush() {
        timer = null;
        if (pending == null || pending === last) return;
        const snap = pending;
        bar.status('saving', 'Lagrer …');
        try {
          await api.saveTool(ev.id, tool, JSON.parse(snap));
          last = snap; if (pending === snap) pending = null;
          bar.status('ok', 'Lagret ' + fmtStamp(new Date().toISOString()));
        } catch (e) {
          bar.status('error', 'Kunne ikke lagre');
          bar.note('Endringene ble ikke lagret: ' + esc(e.message || e), [{ label: 'Prøv igjen', run: () => { bar.note(''); flush(); } }]);
        }
      }
      // Første kall kommer fra verktøyets egen oppstart: brukes som utgangspunkt, lagres ikke
      let baselined = false, iBaselined = false;
      function save(state) {
        const j = JSON.stringify(state);
        if (!baselined) { baselined = true; last = j; return; }
        if (readOnly || paused) return;
        if (j === last) return;
        pending = j;
        bar.status('pending', 'Ulagrede endringer');
        clearTimeout(timer); timer = setTimeout(flush, 1200);
      }
      // Lagre med en gang (f.eks. før verktøyet lastes på nytt etter bytte av løype)
      async function saveNow(state) {
        if (readOnly) return;
        const j = JSON.stringify(state); clearTimeout(timer); baselined = true;
        if (j === last) { pending = null; return; }
        pending = j;
        await flush();
        if (pending) throw new Error('Kunne ikke lagre');
      }
      let lastI = internal ? JSON.stringify(internal) : null;
      function saveInternal(state) {
        if (!isAdmin) return;
        const j = JSON.stringify(state);
        if (!iBaselined) { iBaselined = true; lastI = j; return; }
        if (j === lastI || j === iPending) return;
        iPending = j;
        clearTimeout(iTimer);
        iTimer = setTimeout(async () => {
          const snap = iPending; iTimer = null;
          try { await api.saveInternal(ev.id, JSON.parse(snap)); lastI = snap; if (iPending === snap) iPending = null; }
          catch (e) { bar.status('error', 'Intern lagring feilet'); }
        }, 1200);
      }
      window.addEventListener('beforeunload', e => {
        if ((pending && pending !== last) || iPending) { flush(); e.preventDefault(); e.returnValue = ''; }
      });

      // Varsel når andre endrer
      api.subscribe(ev.id, rowNew => {
        if (rowNew.tool !== tool || !rowNew.updated_by || rowNew.updated_by === (user.email || '').toLowerCase()) return;
        if (JSON.stringify(rowNew.state) === last) return;
        paused = true; clearTimeout(timer);
        bar.status('pending', 'Endret av andre');
        bar.note(`<b>${esc(rowNew.updated_by)}</b> endret ${esc(TOOLS[tool].name.toLowerCase())} ${esc(fmtStamp(rowNew.updated_at))}. Last inn for å se endringene.`, [
          { label: 'Last inn på nytt', run: () => { pending = null; location.reload(); } },
          { label: 'Behold mine og overskriv', ghost: true, run: () => { paused = false; last = JSON.stringify(rowNew.state); bar.note(''); if (pending) flush(); else bar.status('ok', 'Klar'); } }
        ]);
      });

      if (locked && !isAdmin && ev.role !== 'partner') bar.note('URC har låst dette verktøyet. Du kan prøve ut endringer, men de lagres ikke.');

      window.PORTAL = {
        event: ev, role: ev.role, isAdmin, readOnly, user,
        state: row ? row.state : null,
        internal,
        save, saveNow, saveInternal,
        status: bar.status, note: bar.note,
        demo: DEMO
      };
      runDeferred();
      ready();
    } catch (e) {
      console.error(e);
      message('Noe gikk galt', esc(e.message || e), { href: page('arrangementer'), label: 'Til dine arrangementer' });
    }
  }

  function runDeferred() {
    document.querySelectorAll('script[type="text/x-portal-tool"]').forEach(old => {
      const s = document.createElement('script');
      s.textContent = old.textContent;
      old.replaceWith(s);
    });
  }

  const ICONS = {
    lopssimulator: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.2M9.5 2.8h5M12 2.8V6M18.6 6.2l1.4-1.4"/></svg>',
    arrangementskalkulator: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/><path d="M19.5 4.5 16 8l-2.5-2.5L9 10" opacity=".55"/></svg>',
    arenarigg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/><circle cx="12" cy="11" r="1.6" fill="currentColor" stroke="none"/></svg>',
    deltakerboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3"/><circle cx="17" cy="9" r="2.4" opacity=".6"/><path d="M16.5 14.2c2.4.2 4 1.8 4.5 4.3" opacity=".6"/></svg>',
    sekretariat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="13" rx="2"/><path d="M4 9h16"/><path d="M8 13.5h3M8 16h5"/><circle cx="16.5" cy="14.5" r="1.4" fill="currentColor" stroke="none"/></svg>',
    tidtaking: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h12l-2.5 3.5L17 11H5"/><path d="M11 15.5h9M14 18.5h6" opacity=".6"/></svg>',
    partner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 14.6 9l5.9.6-4.4 4 1.3 5.9L12 16.6l-5.4 2.9 1.3-5.9-4.4-4L9.4 9z"/></svg>',
    partnere: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h5M7 13.5h3"/><circle cx="16.5" cy="12" r="2.2"/></svg>',
    innhold: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.8"/><path d="m20.5 15.5-4.5-4.5-9 9"/></svg>',
    revy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9.5 5 2.5-5 2.5z" fill="currentColor"/><path d="M3 9h2M3 15h2M19 9h2M19 15h2"/></svg>',
    mo_steder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
    mo_okter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3"/></svg>',
    mo_side: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/></svg>',
    mesterokta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M8.5 15l2.3 2.2 4.7-4.7"/></svg>'
  };

  // Kort for en modul som kommer (brukes på flere sider)
  function soonCard(key, m, cls) {
    return `<div class="card ${cls || 't'} soon" aria-disabled="true">
      <div class="row"><div class="ticon">${ICONS[key] || ''}</div><span class="chip ${m.chip ? 'sage' : 'gold'}">${esc(m.chip || 'Kommer')}</span></div>
      <div><h3>${shy(m.name)}</h3><div class="lede">${esc(m.lede)}</div></div>
      <p>${esc(m.desc)}</p>
      <div class="foot2"><span>${esc(m.when || 'Under planlegging')}</span></div>
    </div>`;
  }

  // Velg en fil (åpner filvelgeren)
  function pickFile(accept) {
    return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept || 'image/png,image/jpeg,image/webp,image/svg+xml'; i.onchange = () => res(i.files[0] || null); i.click(); });
  }
  // Bildet krympes i nettleseren før opplasting (lengste side maks max px, JPEG)
  async function shrinkImage(file, max = 1800) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return file;
    const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 1.5e6) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, file.type === 'image/png' && max <= 800 ? 'image/png' : 'image/jpeg', .86));
    return new File([blob], 'bilde.' + (blob.type === 'image/png' ? 'png' : 'jpg'), { type: blob.type });
  }
  const shy = s => esc(s).replace('Arrangements', 'Arrangements&shy;');
  window.Portal = { jerseyIcon, pickFile, shrinkImage, slugify, shy, ICONS, api, TOOLS, MODULES, MO_MODULES, PHASES, MESTEROKTA, soonCard, ROLE_LABEL, STATUS_LABEL, PAST, isPast, KIND_LABEL, STAGE_LIST, JERSEY_COLOR, fmtMs, DEMO, LOGO, esc, fmtDate, fmtStamp, daysTo, page, href, partnerHref, currentPartnerSlug, currentSlug, requireUser, ready, message, demoBanner, bindDemo, bootTool, store };
})();
