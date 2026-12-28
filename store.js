/* Opslag in een eigen privé-opslagplaats op GitHub. De sleutel blijft op dit apparaat. */
(() => {
const COLS = ['days', 'items', 'weeks', 'meta', 'projects', 'cal', 'calq'], VAPID = 'BMWckOH9vqbFIgOOubokQ2yU_VTlT1_oXA_FVvGSIBS4HsSWCzdCcXXygPM6XzGOrP07EtfFr5bpLeh6bsTSomY';
const ls = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const say = t => { const e = document.querySelector('#status'); if (e) e.textContent = t; };
let auth = ls.get('p.auth'), base = ls.get('p.base') || {}, q = ls.get('p.q') || [], n = q.reduce((a, x) => Math.max(a, x.n), 0), subs = {}, bad = false;
const enc = s => { let r = ''; for (const b of new TextEncoder().encode(s)) r += String.fromCharCode(b); return btoa(r); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
async function api(path, opt = {}, a = auth) {
  const c = new AbortController(), tm = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch('https://api.github.com/repos/' + a.r + path, { ...opt, signal: c.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + a.t, Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw Object.assign(new Error('GitHub ' + r.status), { st: r.status });
    return r.json();
  } finally { clearTimeout(tm); }
}
const view = c => { const d = { ...(base[c]?.d || {}) }; for (const x of q) if (x.c === c) { if (x.data) d[x.id] = x.data; else delete d[x.id]; } return d; };
const emit = c => subs[c]?.({ docs: Object.entries(view(c)).map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false } });
const list = async a => Object.fromEntries((await api('/contents/data', {}, a)).map(f => [f.name.replace(/\.json$/, ''), f.sha]));
async function load(c, sha) { const b = await api('/git/blobs/' + sha), t = dec(b.content); base[c] = { sha, d: JSON.parse(t) }; ls.set('p.base', base); }
let pulling;
const pull = () => pulling ||= (async () => {
  try {
    const l = await list();
    await Promise.all(COLS.filter(c => l[c] && l[c] !== base[c]?.sha).map(async c => { await load(c, l[c]); emit(c); }));
    bad = false; if (!q.length) say('');
  } catch (e) { fout(e); } finally { pulling = null; }
})();
function fout(e) {
  bad = true;
  if (e.st === 401 || e.st === 403 && navigator.onLine) say('GitHub weigert de sleutel. Tik hier om een nieuwe in te vullen.');
  else say(q.length ? 'Geen verbinding. Je wijzigingen staan op dit apparaat en gaan later mee.' : 'Geen verbinding. Je ziet de laatst bekende gegevens.');
}
let tm, pushing = false;
const kick = (ms = 1200) => { clearTimeout(tm); tm = setTimeout(save, ms); };
async function save() {
  if (pushing || !auth || !q.length) return; pushing = true;
  try {
    for (const c of new Set(q.map(x => x.c))) for (let i = 0; ; i++) {
      const mine = q.filter(x => x.c === c); if (!mine.length) break;
      const body = view(c), sha = base[c]?.sha;
      try {
        const r = await api('/contents/data/' + c + '.json', { method: 'PUT', body: JSON.stringify({ message: 'planner', content: enc(JSON.stringify(body)), ...(sha ? { sha } : {}) }) });
        const top = Math.max(...mine.map(x => x.n)); base[c] = { sha: r.content.sha, d: body }; q = q.filter(x => x.c !== c || x.n > top); ls.set('p.base', base); ls.set('p.q', q); break;
      } catch (e) { if (![409, 422].includes(e.st) || i > 4) throw e; await new Promise(r => setTimeout(r, 300 * (i + 1))); const l = await list(); if (l[c]) await load(c, l[c]); emit(c); }
    }
    bad = false; say('');
  } catch (e) { fout(e); kick(20000); } finally { pushing = false; }
  if (q.length && !bad) kick();
}
const write = (c, id, data) => { q = q.filter(x => x.c !== c || x.id !== id); q.push({ n: ++n, c, id, data }); ls.set('p.q', q); kick(); return Promise.resolve(); };
const db = { collection: p => { const c = p.split('/').pop(); return { doc: id => ({ set: d => write(c, id, d), delete: () => write(c, id, null) }), onSnapshot: f => { subs[c] = f; setTimeout(() => emit(c)); } }; } };

/* aanmelden */
function login(msg) {
  return new Promise(done => {
    document.querySelector('#gh')?.remove();
    const o = document.createElement('div'); o.id = 'gh'; const own = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
    o.innerHTML = '<form class="card"><h2>Koppel je gegevens</h2><p>Vul de sleutel in die alleen toegang geeft tot je privé-opslag. Hij blijft op dit apparaat.</p>' + (location.hash.startsWith('#sync-') ? '<p>Kom je via de widget? Tik in de app op je beginscherm op Kopieer sleutel en plak hem hier. Dat hoeft één keer.</p>' : '') + '<label>Opslagplaats<input id="gh_r" type="text" autocapitalize="off" autocorrect="off" spellcheck="false"></label><label>Sleutel<input id="gh_t" type="password" autocomplete="off"></label><p id="gh_m" role="alert"></p><button class="btn p">Koppel</button></form>';
    document.body.append(o); const v = i => o.querySelector(i); v('#gh_r').value = auth?.r || (own ? own + '/planner-data' : ''); v('#gh_m').textContent = msg || '';
    v('form').onsubmit = async e => {
      e.preventDefault(); const a = { r: v('#gh_r').value.trim(), t: v('#gh_t').value.trim() };
      if (!/^[\w.-]+\/[\w.-]+$/.test(a.r) || !a.t) { v('#gh_m').textContent = 'Vul beide velden in.'; return; }
      v('#gh_m').textContent = 'Even controleren…';
      try {
        const r = await api('', {}, a); if (!r.private) { v('#gh_m').textContent = 'Deze opslagplaats is openbaar. Zet hem eerst op privé.'; return; }
        await list(a); if (auth && auth.r !== a.r) { base = {}; q = []; ls.set('p.q', q); }
        auth = a; ls.set('p.auth', a); o.remove(); done();
      } catch (x) { v('#gh_m').textContent = x.st === 401 ? 'Deze sleutel klopt niet.' : x.st === 404 ? 'Niet gevonden. Controleer de naam en of de sleutel bij deze opslagplaats kan.' : 'Geen verbinding met GitHub.'; }
    };
  });
}
let boot;
const start = () => boot ||= (async () => {
  if (!auth) await login();
  const first = COLS.every(c => !base[c]); const p = pull(); if (first) { await p; while (bad) { await login('Laden lukte niet. Probeer het opnieuw.'); await pull(); } }
  setInterval(() => { if (!document.hidden) pull(); }, 60000); kick(100);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(tm); save(); } else pull(); });
  addEventListener('online', () => { pull(); kick(100); });
  document.querySelector('#status')?.addEventListener('click', () => { if (/sleutel/.test(document.querySelector('#status').textContent)) login().then(() => { pull(); kick(100); }); });
})();
window.claude = { use: async k => { if (k === 'db') { await start(); return db; } if (k === 'user') { await start(); return { id: async () => 'mij' }; } return null; } };

/* meldingen */
const key = () => Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let reg = null, sub = null, st = 'wacht';
const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.GH = {
  script: () => `// Planner-widget: haalt de widget op uit je planner en onthoudt hem voor als je offline bent
const OPSLAG = ${JSON.stringify(auth?.r || '')}, F = FileManager.local(), P = F.joinPath(F.documentsDirectory(), 'planner-widget.js');
let code = F.fileExists(P) ? F.readString(P) : '';
if (!code || !(args.queryParameters || {}).a) try {
  const r = new Request('${location.origin}${location.pathname.replace(/[^/]*$/, '')}widget.js?' + Date.now()); r.timeoutInterval = 10;
  const t = await r.loadString(); if (t.startsWith('/*planner-widget*/')) { code = t; F.writeString(P, t); }
} catch (e) {}
if (!code) throw new Error('Geen verbinding. Probeer het opnieuw.');
await new (Object.getPrototypeOf(async () => {}).constructor)('OPSLAG', 'args', 'config', 'Script', code)(OPSLAG, args, config, Script);
`,
  app, sleutel: () => auth?.t || '', // alleen voor de knop Kopieer sleutel
  vers: async () => { if (pulling) await pulling; await pull(); return !bad; }, // eerst de nieuwste gegevens, dan pas wijzigen
  klaarmet: async () => { for (let i = 0; i < 40 && q.length; i++) { clearTimeout(tm); if (!pushing) await save(); if (bad) return false; await new Promise(r => setTimeout(r, 150)); } return !q.length; },
  vraag: (k, S) => write('meta', 'req', { ...(view('meta').req || {}), [k]: Date.now() }),
  push: () => st, async aan() {
    if (await Notification.requestPermission() !== 'granted') { st = 'geweigerd'; return null; }
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }); st = 'aan'; return sub.toJSON();
  }, sub: () => sub?.toJSON(), klaar: null
};
GH.klaar = (async () => {
  if (!('serviceWorker' in navigator)) { st = 'geen'; return; }
  const had = navigator.serviceWorker.controller, t0 = Date.now(); let re = false; // nieuwe versie: meteen laden, alleen vlak na openen
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re && Date.now() - t0 < 10000 && !location.hash.startsWith('#sync-') && !q.length && !document.querySelector('dialog[open]')) { re = true; location.reload(); } });
  try { reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; } catch { st = 'geen'; return; }
  if (!('PushManager' in window) || !('Notification' in window)) { st = app ? 'geen' : 'beginscherm'; return; }
  sub = await reg.pushManager.getSubscription();
  st = Notification.permission === 'denied' ? 'geweigerd' : sub && Notification.permission === 'granted' ? 'aan' : 'uit';
})();
})();
