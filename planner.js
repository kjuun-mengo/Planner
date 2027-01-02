{
/* ---------- datum ---------- */
const DN = ['ma','di','wo','do','vr','za','zo'], DL = ['maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag','zondag'];
const MN = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
const ML = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = s => D(s).getDay() || 7;
const mon = s => add(s, 1 - dow(s));
const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const today = () => iso(new Date());
const nice = s => DN[dow(s) - 1] + ' ' + D(s).getDate() + ' ' + MN[D(s).getMonth()];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ttl = s => esc(s).replace(/€ (?=\d)/g, '€&nbsp;'); // bedrag nooit over twee regels
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const $ = s => document.querySelector(s);

/* ---------- gewone taal naar afspraak ---------- */
const DAY = '(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|ma|di|wo|do|vr|za|zo)';
const dnum = w => DN.indexOf(w.slice(0, 2).toLowerCase()) + 1;
/* minuten tussen van en tot; over middernacht mag, langer dan twaalf uur is vrijwel altijd een tikfout */
const span = (a, b) => { const n = (mins(b) - mins(a) + 1440) % 1440; return n > 0 && n <= 720 ? n : 0; };
const tlen = x => x.tm && x.te && span(x.tm, x.te) || +x.m || (x.k === 'train' ? 60 : 30);
const tms = x => x.tm ? x.tm + (x.te ? '–' + x.te : '') : '';
function parse(line, now = new Date()) {
  const t0 = iso(now);
  let s = ' ' + line.trim() + ' ', d = null, tm = null, te = null, rep = null, rp = null, m;
  const cut = x => { s = s.replace(x, ' '); };
  /* van-tot: "van 10 tot 12", "10:00-12:30", "tussen 14 en 16 uur". Losse getallen alleen als het duidelijk een tijd is, dus niet "van 3 tot 5 januari" */
  if ((m = s.match(/\s(van\s+|tussen\s+|om\s+)?([01]?\d|2[0-3])(?:[:.u]([0-5]\d))?(\s*uur|u)?\s*(tot|en|-|–)\s*([01]?\d|2[0-3])(?:[:.u]([0-5]\d))?(\s*uur|u)?(?=[\s,])/i)) && (m[5].toLowerCase() !== 'en' || /tussen/i.test(m[1] || '')) && (m[4] || m[8] || m[3] && m[7] || m[1] && (m[3] || m[7] || new RegExp('^[\\s,]*($|(op|vandaag|morgen|overmorgen|elke|iedere|dagelijks|volgende|' + DAY + ')(?![a-z]))', 'i').test(s.slice(m.index + m[0].length)))) && span(p2(m[2]) + ':' + (m[3] || '00'), p2(m[6]) + ':' + (m[7] || '00'))) { tm = p2(m[2]) + ':' + (m[3] || '00'); te = p2(m[6]) + ':' + (m[7] || '00'); cut(m[0]); }
  else if ((m = s.match(/\s(?:om\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(\s*uur|\s*u)?(?=\s)/i)) && (m[0].includes(':') || m[3])) { tm = p2(m[1]) + ':' + m[2]; cut(m[0]); }
  else if (m = s.match(/\s(?:om\s+)?([01]?\d|2[0-3])u([0-5]\d)(?=\s)/i)) { tm = p2(m[1]) + ':' + m[2]; cut(m[0]); }
  else if (m = s.match(/\som\s+([01]?\d|2[0-3])(?:\s*uur|\s*u)?(?=\s)/i)) { tm = p2(m[1]) + ':00'; cut(m[0]); }
  else if (m = s.match(/\s([01]?\d|2[0-3])u(?=\s)/i)) { tm = p2(m[1]) + ':00'; cut(m[0]); }
  /* elke 2 weken, om de week, maandelijks, elk jaar */
  if (m = s.match(/\s(?:(?:elke|iedere|om de)\s+(\d{1,2}|twee|drie|vier|zes)\s+(dagen|weken|maanden|jaar)|(om de)\s+(dag|week|maand)|(?:elke|iedere)\s+(week|maand)|(?:elk|ieder)\s+(jaar)|(wekelijks|maandelijks|jaarlijks))(?=[\s,])/i)) {
    const n = m[1] ? +m[1] || { twee: 2, drie: 3, vier: 4, zes: 6 }[m[1].toLowerCase()] : m[3] ? 2 : 1, f = (m[2] || m[4] || m[5] || m[6] || m[7])[0].toLowerCase();
    if (n) { rp = { f, n }; cut(m[0]); }
  }
  if (m = s.match(/\s(?:elke dag|dagelijks)(?=\s)/i)) { rep = [1,2,3,4,5,6,7]; cut(m[0]); }
  else if (m = s.match(new RegExp('\\s(?:elke|iedere)\\s+(' + DAY + '(?:(?:\\s*,\\s*|\\s+en\\s+|\\s+)' + DAY + ')*)(?=\\s)', 'i'))) {
    rep = [...new Set(m[1].match(new RegExp(DAY + '(?![a-z])', 'gi')).map(dnum))].sort(); cut(m[0]);
  } else if (m = s.match(/\s(overmorgen|morgen|vandaag|vanavond|vanmiddag)(?=\s)/i)) { d = add(t0, { overmorgen: 2, morgen: 1 }[m[1].toLowerCase()] || 0); cut(m[0]); }
  else if (m = s.match(/\s(?:op\s+)?([0-3]?\d)\s+(jan|feb|mrt|maart|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*(?=\s)/i)) {
    let k = m[2].toLowerCase(); k = k === 'maart' ? 2 : MN.indexOf(k);
    let c = now.getFullYear() + '-' + p2(k + 1) + '-' + p2(m[1]);
    if (iso(D(c)) === c) { if (c < t0) c = (now.getFullYear() + 1) + c.slice(4); d = c; cut(m[0]); }
  } else if ((m = s.match(new RegExp('\\s(?:(op|volgende week)\\s+)?' + DAY + '(?=\\s)(\\s*$)?', 'i'))) && (m[2].length > 2 || m[1] || m[3] !== undefined || tm)) {
    const n = dnum(m[2]);
    if (m[1] && m[1].toLowerCase() !== 'op') d = add(mon(t0), 6 + n);
    else { d = add(t0, (n - dow(t0) + 7) % 7); if (d === t0 && tm && tm < p2(now.getHours()) + ':' + p2(now.getMinutes())) d = add(d, 7); }
    cut(m[0]);
  }
  if (rp && !rep) { const a = d || t0; rep = rp.f === 'w' ? [dow(a)] : [1,2,3,4,5,6,7]; }
  if (tm && !d && !rep) d = tm < p2(now.getHours()) + ':' + p2(now.getMinutes()) ? add(t0, 1) : t0;
  s = s.replace(/\s+/g, ' ').trim().replace(/[\s,]+$/, '') || line.trim();
  return { t: s[0].toUpperCase() + s.slice(1), d, tm, rep, ...(rp && (rp.f !== 'w' || rp.n > 1) ? { rp } : {}), ...(te ? { te } : {}) };
}

/* ---------- opslag ---------- */
const S = { days: {}, items: {}, weeks: {}, meta: {}, projects: {}, cal: {}, calq: {} };
const DEF = {
  habits: [{ id: 'rust', n: '10 minuten rust, zonder scherm' }, { id: 'tel', n: 'Telefoon weg voor het slapen' }, { id: 'plan', n: 'Morgen kort voorbereid' }],
  train: 2, trainDays: [5, 7], work: [1, 2, 3, 4], amount: 0
};
/* th = doel voor trainen door de tijd, [{from, n}]: een ander doel geldt vanaf die week en verandert de weken ervoor niet */
const doelWk = m => { const q = S.meta.profile || {}, l = arr(q.th).filter(x => x.from <= m).sort((a, b) => a.from.localeCompare(b.from)).pop(); return l ? l.n : q.train ?? DEF.train; };
const P = () => ({ ...DEF, ...(S.meta.profile || {}), train: doelWk(mon(today())) });
const setTrain = (n, from = mon(today())) => { const q = { ...DEF, ...(S.meta.profile || {}) }, th = arr(q.th).length ? q.th : [{ from: '2000-01-03', n: q.train }]; q.th = [...th.filter(x => x.from !== from), { from, n }].sort((a, b) => a.from.localeCompare(b.from)); if (from <= today()) q.train = n; put('meta', 'profile', q); };
let refs = null, ready = false, local = false;
const wait = {}, busy = {};
function put(c, id, data) {
  // verzet: een open taak die naar een latere dag of naar geen dag gaat. mv = [[oude dag, dag van verzetten]]. Herstel zet de oude taak terug, en daarmee ook mv
  const oud = c === 'items' && S.items[id]; if (data && oud && oud.d && !oud.rep && !oud.done && !data.rep && !data.done && (!data.d || data.d > oud.d) && arr(data.mv).length === arr(oud.mv).length) data.mv = [...arr(oud.mv), [oud.d, today()]].slice(-30);
  // d0: de eerste geplande dag, voor "Werk je vooruit?". Een datum die je op de dag van invoer nog bijstelt telt niet
  if (data && oud && oud.d && data.d !== oud.d && !data.rep && !oud.done && !data.d0 && (!oud.c || iso(new Date(oud.c)) < today())) data.d0 = arr(oud.mv)[0]?.[0] || oud.d;
  if (data) S[c][id] = data; else delete S[c][id];
  const k = c + '/' + id;
  wait[k] = { c, id, data };
  if (local) { delete wait[k]; try { localStorage.setItem('planner27', JSON.stringify(S)); } catch {} }
  else flush(k);
}
async function flush(k) {
  if (busy[k]) return; busy[k] = 1;
  while (wait[k]) {
    const w = wait[k]; delete wait[k];
    const go = () => w.data ? refs[w.c].doc(w.id).set(JSON.parse(JSON.stringify(w.data))) : refs[w.c].doc(w.id).delete();
    try { await go(); status(''); }
    catch (e) {
      try { await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); await go(); status(''); }
      catch { status('Opslaan lukte niet. Controleer je verbinding en doe je laatste wijziging opnieuw.'); }
    }
  }
  delete busy[k];
}
const status = t => { $('#status').textContent = t; };
/* teken bij de melding bovenaan: draait bij laden, zoekt verbinding als die weg is */
{ const e = $('#status'), zet = () => { const t = e.textContent, off = /verbinding|bereikbaar/i.test(t) && !!t; e.classList.toggle('ld', /laden/i.test(t)); e.classList.toggle('off', off); if (off && !e.querySelector('svg')) e.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.500h.01"/><path d="M8.500 14.500a5 5 0 0 1 7 0"/><path d="M5 11a10 10 0 0 1 14 0"/></svg>'); }; zet(); new MutationObserver(zet).observe(e, { childList: true }); }
async function connect() {
  const goLocal = msg => { local = true; try { Object.assign(S, JSON.parse(localStorage.getItem('planner27') || '{}')); } catch {} open(msg); };
  const open = msg => { ready = true; $('#app').inert = false; status(msg || ''); takeHash(); draw(true); };
  if (!window.claude?.use) return goLocal('Proefweergave: gegevens blijven alleen in deze browser.');
  const slow = setTimeout(() => status('Je gegevens zijn nog niet bereikbaar. Ik blijf het proberen.'), 10000);
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const id = db && user ? await user.id() : null;
  if (!id) { clearTimeout(slow); return status('Opslag is hier niet beschikbaar. Open de planner ingelogd op claude.ai of in de Claude-app.'); }
  refs = {}; const seen = new Set();
  for (const c of Object.keys(S)) {
    refs[c] = db.collection('data/users/' + id + '/lists/' + c);
    refs[c].onSnapshot(q => {
      const next = {};
      for (const x of q.docs) next[x.id] = JSON.parse(JSON.stringify(x.data()));
      for (const k of [...Object.keys(wait), ...Object.keys(busy)]) { const [cc, i] = k.split('/'); if (cc === c) { if (S[c][i]) next[i] = S[c][i]; else delete next[i]; } }
      S[c] = next; if (c === 'meta') heel(); if (c === 'cal' && ready) setTimeout(calClean);
      if (!q.metadata.fromCache) seen.add(c);
      if (seen.size === Object.keys(S).length && !ready) { clearTimeout(slow); open(); autoHevy(); calClean(); } else { draw(); if ((c === 'items' || c === 'meta') && $('#dlg').open && $('#tk_g') && !$('#hlpt') && S.items[ed?.id]) taakV(); } // antwoord op een vraag verschijnt in het open taakscherm
    }, () => { clearTimeout(slow); $('#app').inert = true; status('De verbinding met je gegevens is verbroken. Sluit de planner en open hem opnieuw.'); });
  }
}

/* ---------- afgeleide gegevens ---------- */
const day = d => S.days[d] || {};
const setDay = (d, f) => { const x = JSON.parse(JSON.stringify(day(d))); f(x); put('days', d, x); };
const cmp = (a, b) => (a.tm || '99').localeCompare(b.tm || '99') || (a.c || 0) - (b.c || 0);
const all = () => Object.entries(S.items).map(([id, x]) => ({ id, ...x }));
/* herhalen: rep = weekdagen (altijd gevuld als iets herhaalt), rp = {f: 'd'|'w'|'m'|'j', n: om de hoeveel, u: laatste dag}. Zonder rp is het elke week op die dagen.
   Geteld vanaf de begindag. Bestaat de dag niet in een maand (de 31e), dan telt de laatste dag. Zelfde regels in sync/ronde.py en sync/icloud.py */
const opDag = (rep, rp, a, d) => {
  if (a && d < a || rp?.u && d > rp.u) return false; const n = rp?.n || 1, f = rp?.f || 'w';
  if (f === 'w') return rep.includes(dow(d)) && (n < 2 || !a || diff(mon(a), mon(d)) / 7 % n === 0);
  if (!a) return false; if (f === 'd') return diff(a, d) % n === 0;
  const [y, m, g] = d.split('-').map(Number), [y0, m0, g0] = a.split('-').map(Number), k = (y - y0) * 12 + m - m0;
  return k % (f === 'j' ? 12 * n : n) === 0 && g === Math.min(g0, new Date(y, m, 0).getDate());
};
const RF = { d: ['dag', 'dagen'], w: ['week', 'weken'], m: ['maand', 'maanden'], j: ['jaar', 'jaar'] };
const repZin = (rep, rp, a) => {
  const n = rp?.n || 1, f = rp?.f || (rep.length === 7 ? 'd' : 'w'), z = a ? D(a) : null;
  return (f === 'w' && n < 2 ? 'elke ' : n < 2 ? `${f === 'j' ? 'elk' : 'elke'} ${RF[f][0]}` : `elke ${n} ${RF[f][1]}`) + (f === 'w' ? (n > 1 ? ' op ' : '') + [...rep].sort().map(x => DN[x - 1]).join(', ') : f === 'm' && z ? ` op de ${z.getDate()}e` : f === 'j' && z ? ` op ${z.getDate()} ${MN[z.getMonth()]}` : '') + (rp?.u ? ` tot en met ${nice(rp.u)}` : '');
};
const on = (x, d) => x.rep ? opDag(x.rep, x.rp, x.from, d) && !(x.skip || {})[d] : x.d === d;
const itemsOn = d => all().filter(x => on(x, d)).sort(cmp);
const isDone = (x, d) => x.rep ? !!(day(d).r || {})[x.id] : !!x.done;
const trained = () => new Set([...Object.values(S.meta.hevy?.w || {}), ...Object.keys(S.days).filter(d => S.days[d].trained)]);
const trainWk = m => [...trained()].filter(d => d >= m && d <= add(m, 6)).length;
const light = d => day(d).energy && day(d).energy <= 2;
const act = d => { const x = day(d); return !!(Object.values(x.h || {}).some(Boolean) || x.trained || x.line || x.mood || x.energy || glasses(d)); };
/* water: w is hier getikt, ww in de widget. De som telt. hs = laatste wijziging per vinkje in minuten, de nieuwste wint. */
const glasses = d => Math.max(0, (day(d).w || 0) + (day(d).ww || 0)), nowMin = () => Math.floor(Date.now() / 60000), after = x => Math.max(nowMin(), (x || 0) + 1);
const GLASS = 0.25, WGOAL = 8; // één tik is 250 ml, doel 2 liter
const ltr = w => String(w * GLASS).replace('.', ',');
/* ---------- terugkijken ----------
   Eén bron voor alle cijfers in Terugblik. Een dag telt pas mee vanaf de eerste ingevulde dag; verzette taken vanaf 30 december 2026. */
const JW1 = '2027-01-04', VZ0 = '2026-12-30', MV0 = 28;
const eerste = () => Object.keys(S.days).filter(act).sort()[0] || today();
const reeks = (a, b) => Array.from({ length: Math.max(0, diff(a, b) + 1) }, (_, i) => add(a, i));
const gem = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const komma = (n, k = 1) => n == null ? '–' : (Math.round(n * 10 ** k) / 10 ** k).toString().replace('.', ',');
const klaarOp = d => all().filter(x => !x.rep && x.done && (x.dd || x.d) === d).length + Object.values(day(d).r || {}).filter(Boolean).length + Object.keys(day(d).ev || {}).length;
const verzetOp = d => all().reduce((a, x) => a + arr(x.mv).filter(m => m[1] === d).length, 0);
const wElk = d => { const h = P().habits; return h.length ? h.filter(x => (day(d).h || {})[x.id]).length / h.length : null; };
/* k: [naam, waarde per dag of null, hoogste, tekst van een waarde, manier van samenvoegen] */
const MT = {
  tr: ['Training', d => trained().has(d) ? 1 : 0, 1, n => n == null ? '–' : String(n), 'som'],
  gw: ['Gewoontes', d => d >= eerste() ? wElk(d) : null, 1, n => n == null ? '–' : Math.round(n * 100) + '%', 'gem'],
  wa: ['Water', d => glasses(d) || null, 8, n => n == null ? '–' : komma(n * .25) + ' l', 'gem'],
  st: ['Stemming', d => day(d).mood || null, 5, n => komma(n), 'gem'],
  en: ['Energie', d => day(d).energy || null, 5, n => komma(n), 'gem'],
  ta: ['Klaar', klaarOp, 0, n => n == null ? '–' : String(n), 'som'],
  vz: ['Verzet', d => d >= VZ0 ? verzetOp(d) : null, 0, n => n == null ? '–' : String(n), 'som'],
  iv: ['Ingevuld', d => act(d) ? 1 : 0, 1, n => n == null ? '–' : String(n), 'som']
};
const tel = (k, ds) => { const [, f, , , w] = MT[k], v = ds.filter(d => d <= today()).map(f).filter(x => x != null); return w === 'som' ? (v.length ? v.reduce((a, b) => a + b, 0) : null) : gem(v); };
/* Vergelijken mag alleen als de vorige periode echt gegevens heeft */
const vglOk = (k, ds) => { if (!ds.length) return false; if (k === 'tr') return [...trained()].some(d => d <= ds[0]); if (k === 'vz') return ds[0] >= VZ0; if (MT[k][4] === 'som') return eerste() <= ds[0]; return ds.map(MT[k][1]).filter(x => x != null).length >= 3; };
let rvV = 'week', rvA = today().slice(0, 7), rvJ = +today().slice(0, 4), rvK = 'tr', rvB = null, stD = null;
const mPlus = (m, n) => { const x = new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1, 12); return iso(x).slice(0, 7); };
const mEnd = m => add(mPlus(m, 1) + '-01', -1);
/* Vooruit = klaar voor de eerste geplande dag. Op tijd = op die dag, of later maar binnen de uiterste datum. Later = daarna. Achter = nog open en over die grens */
const TV = { voor: ['Vooruit', '#ffffff'], op: ['Op tijd', '#8ea6ff'], laat: ['Later', '#3f5fe6'], open: ['Achter', 'none'] };
function tijdV(x) {
  const t = today(), p = x.d0 || arr(x.mv)[0]?.[0] || x.d; if (x.rep || !p) return null; const g = x.by && x.by > p ? x.by : p, k = x.dd || x.d;
  if (!x.done) return g < t ? { s: 'open', d: g, n: diff(g, t) } : null;
  return !k ? null : k < p ? { s: 'voor', d: k, n: diff(k, p) } : k <= g ? { s: 'op', d: k, n: 0 } : { s: 'laat', d: k, n: diff(g, k) };
}
const tijdL = (a, b) => all().map(x => ({ x, v: tijdV(x) })).filter(o => o.v && o.v.d >= a && o.v.d <= b);
let tvK = null;
function tijdKaart(a, b) {
  const L = tijdL(a, b), n = L.length, c = k => L.filter(o => o.v.s === k).length, g = {};
  if (!n) return '<section class="card tp" id="tvk"><header><h2>Werk je vooruit?</h2></header><p class="mut">Nog geen taken met een datum afgerond in deze periode.</p></section>';
  for (const o of L) { const q = projI(o.x), y = topV(q), k = y ? (S.projects[q].top ? q : S.projects[q].h) : ''; (g[k] ||= { y, l: [] }).l.push(o); }
  const R = Object.values(g).sort((p, q) => q.l.length - p.l.length), naam = z => z.y?.n || 'Zonder project';
  const vaakst = f => { const l = R.map(z => [naam(z), z.l.filter(f).length]).filter(z => z[1]).sort((p, q) => q[1] - p[1]); return l.filter(z => z[1] === l[0][1]).slice(0, 2).map(z => esc(z[0])).join(' en '); };
  const vb = vaakst(o => o.v.s === 'voor'), ab = vaakst(o => o.v.s === 'laat' || o.v.s === 'open'), balk = l => `<i class="tvb">${Object.entries(TV).map(([k, [, kl]]) => { const m = l.filter(o => o.v.s === k).length; return m ? `<b class="v-${k}" style="flex:${m};background:${kl}"></b>` : ''; }).join('')}</i>`;
  const hoe = v => v.s === 'op' ? 'op tijd' : `${cnt(v.n, 'dag', 'dagen')} ${{ voor: 'eerder', laat: 'later', open: 'over tijd, nog open' }[v.s]}`, sel = L.filter(o => o.v.s === tvK).sort((p, q) => q.v.n - p.v.n || q.v.d.localeCompare(p.v.d)), meer = openB.tvm;
  return `<section class="card tp" id="tvk"><header><h2>Werk je vooruit?</h2><span class="mut">${cnt(n, 'taak', 'taken')}</span></header>
  <div class="tvt" role="group" aria-label="Kies een groep">${Object.entries(TV).map(([k, [nm, kl]]) => `<button class="tl" id="tv_${k}" data-a="tvk" data-k="${k}" aria-pressed="${tvK === k}"${c(k) ? '' : ' disabled'}><b class="num">${c(k)}</b><small><i class="v-${k}" style="background:${kl}"></i>${nm}</small></button>`).join('')}</div>${sel.length ? `<ul class="tvl">${(meer ? sel : sel.slice(0, 5)).map(({ x, v }) => `<li><button data-a="edit" data-id="${esc(x.id)}" data-d="${esc(x.d || '')}">${pic(topV(projI(x)), 'rij')}<span>${esc(x.t)}<small>${hoe(v)}</small></span></button></li>`).join('')}</ul>${sel.length > 5 ? foldB('tvm', meer ? 'Toon minder' : `Toon nog ${sel.length - 5}`) : ''}` : ''}
  <p class="tvz">${vb ? `Vooruit vooral bij <b>${vb}</b>.` : 'Nog niets eerder afgerond dan gepland.'} ${ab ? `Te laat vooral bij <b>${ab}</b>.` : 'Niets te laat.'}</p>
  <p class="gbk">Per soort</p><ul class="tvr">${R.map(z => `<li>${pic(z.y, 'rij')}<div><p><span>${esc(naam(z))}</span><small>${Object.entries(TV).map(([k, [nm]]) => { const m = z.l.filter(o => o.v.s === k).length; return m ? `${m} ${nm.toLowerCase()}` : ''; }).filter(Boolean).join(', ')}</small></p>${balk(z.l)}</div></li>`).join('')}</ul>${a <= VZ0 ? '<p class="mut tvn">Uitstel wordt sinds 30 december bijgehouden. Daarvoor kan "op tijd" te gunstig zijn.</p>' : ''}</section>`;
}
const spanV = (v, n = 0) => { if (v === 'week') { const a = add(rvM, n * 7); return [a, add(a, 6)]; } if (v === 'maand') { const m = mPlus(rvA, n); return [m + '-01', mEnd(m)]; } return [`${rvJ + n}-01-01`, `${rvJ + n}-12-31`]; };

/* ---------- schermen ---------- */
let tab = 'vandaag', wkM = mon(today()), rvM = mon(today()), more = false;
const F = {}; // concepten in tekstvelden
const val = id => esc(F[id] || '');
const check = (id, yes, a, label) => `<button class="ck" id="${esc(id)}" role="checkbox" aria-checked="${!!yes}" aria-label="${esc(label)}" ${a}><i><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6.5 12.5l4 4 7.500-9"/></svg></i></button>`;
const PM = `<svg class="pm" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/><path class="v" d="M3 8h10"/></svg>`;
const hard = x => x.by && !x.done ? `<em class="${diff(today(), x.by) <= 3 ? 'hot' : ''}">uiterlijk ${x.by === today() ? 'vandaag' : nice(x.by)}</em>` : '';
const sub = (x, d, own, r) => [!d && x.d && esc(nice(x.d)), r ? x.tm && x.te && 'tot ' + esc(x.te) : esc(tms(x)), x.rep && 'herhaalt', x.sp?.length && !x.rep && !x.done && `${x.sp.filter(s => s.ok).length} van ${x.sp.length} stappen`, x.m && !x.te && esc(x.m) + ' min', hard(x), !own && !r && x.p && S.projects[x.p] && esc(S.projects[x.p].n)].filter(Boolean).join(', ');
/* vaste regel (Koen, 31 december 2026): overal waar een taak staat, kun je hem daar ook afvinken */
const ckT = (w, i, x = S.items[i]) => check('c' + w + i, x?.done, `data-a="item" data-id="${esc(i)}"`, x?.t || '');
/* gesprek per nachtelijke klus: meta.nc = {sleutel: [{x bericht van Koen, at, r antwoord, ok}]}. Een klus die een taak wordt, houdt zijn gesprek (vg.k). meta.nr.l = richtlijnen voor elke nacht */
const ncL = k => arr(S.meta.nc?.[k]), ncT = {}, ncNu = k => ncL(k).filter(m => !m.ok).length;
const chatB = (k, w) => { const l = ncL(k), o = openB.nc === w + k, i = esc(k); return `<div class="nch"><button type="button" class="ncb" id="nco_${w}${i}" data-a="nco" data-k="${i}" data-v="${w}" aria-expanded="${o}">${ico('chat')}<span>Stuur bij</span>${l.length ? `<small>${ncNu(k) ? 'antwoord volgt' : cnt(l.length, 'bericht', 'berichten')}</small>` : ''}${CHEV}</button>${o ? `<div class="ncl">${l.map(m => `<p class="ncm ik">${esc(m.x)}<small>${iso(new Date(m.at)) === today() ? '' : nice(iso(new Date(m.at))) + ' '}${hm(m.at)}</small></p>${m.ok ? `<p class="ncm">${esc(m.r)}</p>` : `<p class="mut ncw">Verstuurd. Ik antwoord ${antwAt(m.at)}.</p>`}`).join('')}<div class="wfe nwe"><textarea class="nct" id="nct_${w}${i}" data-k="${i}" rows="2" maxlength="600" aria-label="Bericht aan Claude" placeholder="Bijsturen, idee of richtlijn">${esc(ncT[k] || '')}</textarea><button type="button" class="btn p ibt" id="ncs_${w}${i}" data-a="nca" data-k="${i}" aria-label="Verstuur">${ico('stuur')}</button></div></div>` : ''}</div>`; };
document.addEventListener('input', e => { if (e.target.classList?.contains('nct')) ncT[e.target.dataset.k] = e.target.value; });
const itemRow = (x, d, own, r, cls = '', [a, b, c] = pjV(projI(x))) => `<li class="it ${isDone(x, d) ? 'done' : ''}${a}${cls}"${b} ${x.rep ? '' : 'data-drag'} data-id="${esc(x.id)}">${check('c' + x.id + d, isDone(x, d), `data-a="item" data-id="${esc(x.id)}" data-d="${d || ''}"`, x.t)}${own ? '' : c}<button class="tx" data-a="edit" data-id="${esc(x.id)}" data-d="${d || ''}">${ttl(x.t)}${sub(x, d, own, r) ? `<small>${sub(x, d, own, r)}</small>` : ''}</button>${r && x.tm ? `<span class="rt">${esc(x.tm)}</span>` : ''}</li>`;
const ord = x => x.o ?? x.c ?? 0; // eigen volgorde na slepen, anders volgorde van invoer
const LBL = { mood: ['Zwaar','Matig','Gaat','Goed','Top'], energy: ['Leeg','Laag','Gaat','Goed','Vol'] };
const batt = v => `<svg class="bat" viewBox="0 0 32 16" aria-hidden="true"><rect x="1" y="1" width="26" height="14" rx="4"/><path d="M30 6v4"/><rect class="lv" x="3.500" y="3.500" width="21" height="9" rx="2" style="transform:scaleX(${(v || 0) / 5})"/></svg>`;
const seg = k => `<div class="seg" role="group" aria-label="${k === 'mood' ? 'Stemming' : 'Energie'}">${LBL[k].map((l, i) => `<button id="${k + i}" data-a="feel" data-k="${k}" data-v="${i + 1}" aria-pressed="${day(today())[k] === i + 1}">${l}</button>`).join('')}</div>`;

/* omgevingslicht: [tot uur, licht, strooilicht, lucht boven, lucht onder] */
const LIGHT = [[6, '#5f7df0', '#0a1240', '#000000', '#000000'], [11, '#8ba4ff', '#16267a', '#030614', '#000000'], [17, '#7f9bff', '#192c8c', '#040818', '#000000'], [21, '#7189f5', '#121f66', '#02040f', '#000000'], [24, '#5f7df0', '#0a1240', '#000000', '#000000']];
function ambient() { const h = new Date().getHours(), l = LIGHT.find(x => h < x[0]), e = document.documentElement.style; ['--glow', '--far', '--sky1', '--sky2'].forEach((k, i) => e.setProperty(k, l[i + 1])); }
/* ring en staven: één witte lijn op een grijze baan */
const ring = (id, f) => `<svg class="ring" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="58"/><circle class="v" ${id ? `id="${id}" data-y="${(100 - 100 * f).toFixed(1)}"` : `style="stroke-dashoffset:${(100 - 100 * f).toFixed(1)}"`} cx="64" cy="64" r="58" pathLength="100"/></svg>`;
const bars = (label, v) => `<div class="vb" role="img" aria-label="${label}">${v.map(([f, now]) => `<i class="${now ? 'n' : ''}"><b style="height:${Math.round(Math.min(1, f) * 100)}%"></b></i>`).join('')}</div>`;
let liqY = 120; // vorige stand van het water, zodat het zichtbaar stijgt
const TICK = '<svg class="tk" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 12.5l4 4 7.500-9"/></svg>';
const CHEV = '<svg class="cv" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
const IC = { up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>', sync: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5"/></svg>', add: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>' };
/* iconen: navigeren, openen en bewerken zonder woorden (naam staat in aria-label); wat je planning verandert houdt een kort woord */
const ICP = { brief: 'M4.500 6.500h15v11h-15zM4.500 7.500l7.500 6 7.500-6', filter: 'M4.500 7h9M17.500 7h2M4.500 12h3M11.500 12h8M4.500 17h7M15.500 17h4M13.500 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7.500 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M11.500 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0', lijst: 'M8.500 7h11M8.500 12h11M8.500 17h11M4.500 7v.01M4.500 12v.01M4.500 17v.01', zand: 'M7 4.500h10M7 19.500h10M8 4.500c0 4 3 5 4 7.500 1-2.500 4-3.500 4-7.500M8 19.500c0-4 3-5 4-7.500 1 2.500 4 3.500 4 7.500', ster: 'M12 4.500c.8 4.500 3 6.700 7.500 7.500-4.500.8-6.700 3-7.500 7.500-.8-4.500-3-6.700-7.500-7.500 4.500-.8 6.700-3 7.500-7.500Z', los: 'M7 12h.01M12 12h.01M17 12h.01', terug: 'M14.500 6l-6 6 6 6', verder: 'M9.500 6l6 6-6 6', ga: 'M5 12h14M13 6l6 6-6 6', uit: 'M8 16 17 7M9 7h8v8', chat: 'M5 18.500V7.500A2.500 2.500 0 0 1 7.500 5h9A2.500 2.500 0 0 1 19 7.500v6a2.500 2.500 0 0 1-2.500 2.500H8.500Z', pen: 'M5 19l.8-3.700L16 5.100a1.800 1.800 0 0 1 2.900 2.900L8.700 18.200ZM14 7l3 3', klaar: 'M5.500 12.500l4.500 4.500L19 7.500', plan: 'M6 6.500h12A1.500 1.500 0 0 1 19.500 8v10a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 18V8A1.500 1.500 0 0 1 6 6.500ZM8.500 4v4M15.500 4v4M4.500 11h15', later: 'M12 7.500V12l3 2M19.500 12A7.500 7.500 0 1 1 17 6.400M17.500 3v4h-4', slaover: 'M6 6l7 6-7 6ZM17.500 6v12', plus: 'M12 5v14M5 12h14', weg: 'M5 7h14M9.500 7V5h5v2M7 7l.8 12h8.400L17 7M10.500 10.500v5M13.500 10.500v5', ander: 'M4 8h3.500c4 0 5 8 9 8H20M17.500 13.500 20 16l-2.500 2.500M4 16h3.500c1.300 0 2.300-.9 3-2M14 9.500c.7-.9 1.500-1.500 2.500-1.500H20M17.500 5.500 20 8l-2.500 2.500', nu: 'M12 4.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15M12 10.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3', open: 'M8 9.500 12 5.500l4 4M8 14.500l4 4 4-4', sluit: 'M6.500 6.500l11 11M17.500 6.500l-11 11', dicht: 'M8 5.500l4 4 4-4M8 18.500l4-4 4 4', stuur: 'M12 19V5M6 11l6-6 6 6', doc: 'M7 4.500h6.500L18 9v10.500H7ZM13.500 4.500V9H18M9.500 13h6M9.500 16h6', hulp: 'M9 9.500a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.01' };
const ico = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICP[k]}"/></svg>`;
const hm = n => new Date(n).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const cnt = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const openB = {}, fresh = new Set();
/* net afgevinkt: nog even zichtbaar met vinkje, daarna uit het overzicht (terug te vinden onder Klaar of voorbij) */
const kort = id => { fresh.add(id); setTimeout(() => { fresh.delete(id); if (ready && tab === 'vandaag' && !document.querySelector('dialog[open]')) draw(); }, 2500); };
const foldB = (k, txt) => `<button class="fold" id="fo_${k}" data-a="fold" data-k="${k}" aria-expanded="${!!openB[k]}"><span>${txt}</span>${CHEV}</button>`;
/* tegels: titel met stand van zaken. Eén paneel tegelijk open, direct onder de eigen rij */
let pan = null;
const seenB = (() => { try { return JSON.parse(localStorage.seen || '{}'); } catch { return {}; } })();
function openPan(k) {
  if (pan && pan !== k) ruimA();
  pan = k; if (S.meta[k]?.at) { seenB[k] = S.meta[k].at; try { localStorage.seen = JSON.stringify(seenB); } catch {} }
  if (k) queueMicrotask(() => { if (!Motion.off) Motion.reveal('pan', () => $('#pan')); });
}
const showPan = k => { if (k === 'dump') return look('#dump'); openPan(k); draw(true); look('#pan'); };
/* dot: true = nieuw, getal = zoveel wacht er op jou */
const tile = (k, t, s, dot, af) => `<button class="tl${af ? ' kl' : ''}" id="tl_${k}" data-a="pan" data-k="${k}" aria-expanded="${pan === k}"><b>${t}</b><small>${s}</small>${dot > 0 && dot !== true ? `<i class="bdg" aria-label="${dot} open">${dot}</i>` : dot ? '<i class="nw" title="Nieuw"></i>' : ''}</button>`;
const strip = (l, body) => { const i = l.findIndex(x => x[0] === pan); return !l.length ? '' : `<div class="strip${i < 0 ? '' : ' pon'}"${i < 0 ? '' : ` style="--tx:${(i + .5) / l.length * 100}%;--tw:${200 / l.length}%"`}><div class="tls" style="--n:${l.length}">${l.map(x => tile(...x)).join('')}</div>${i < 0 ? '' : `<section class="pan${i ? '' : ' f'}${i === l.length - 1 ? ' l' : ''}${pan === 'night' || pan === 'eve' || pan === 'mail' || pan === 'ak' ? ' gl' : ''}" id="pan" aria-label="${l[i][1]}"><div class="pni">${body()}</div><button class="pnx" id="pnx" data-a="pan" data-k="${pan}"><span>${l[i][1]} sluiten</span>${CHEV}</button></section>`}</div>`; };
/* wat je vandaag hebt ingezonden blijft staan, met de plek waar het terechtkwam */
const plek = i => i.rep ? repZin(i.rep, i.rp, i.from) + (i.tm ? (i.te ? ' ' : ' om ') + tms(i) : '') : i.d ? nice(i.d) + (i.tm ? (i.te ? ' ' : ' om ') + tms(i) : '') : 'zonder datum';
const sent = () => all().filter(i => !i.id.startsWith('p_') && i.c && iso(new Date(i.c)) === today()).sort((a, b) => b.c - a.c);
const sentList = l => `<ul class="sent">${l.map(i => `<li><button data-a="edit" data-id="${esc(i.id)}" data-d="${esc(i.d || '')}"><span>${esc(i.t)}</span><small>${esc(plek(i))}, ingezonden om ${hm(i.c)}</small></button></li>`).join('')}</ul>`;
/* Hoofd leegmaken staat altijd open. De vraag past bij het moment en wisselt per dagdeel en na elke inzending, gelijk aan de widget */
const NUDGE = [
  [11, ['Waar werd je mee wakker?', 'Wat mag je vandaag niet vergeten?', 'Wat moet er vandaag echt gebeuren?', 'Wie moet je vandaag iets laten weten?']],
  [17, ['Wat speelt er nu in je hoofd?', 'Wat stel je al een paar dagen uit?', 'Welke afspraak moet je nog maken?', 'Wat moet je nog kopen of regelen?', 'Wat schoot je net te binnen?']],
  [21, ['Wat neem je nog mee van vandaag?', 'Wat moet er morgen geregeld zijn?', 'Wat wil je deze week nog afronden?', 'Wat moet je thuis nog regelen?']],
  [25, ['Wat houdt je nog bezig?', 'Wat kan tot morgen wachten?', 'Wat wil je kwijt voor je gaat slapen?']]];
const nudge = n => { const d = new Date(), h = d.getHours(), l = NUDGE.find(x => (h < 5 ? 24 : h) < x[0])[1]; return l[(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + n) % l.length]; };
function dumpBar() {
  const l = sent(), n = l.length;
  return `<section class="dmp ${n ? '' : 'go'}"><div class="dmh"><label for="dump"><b>Hoofd leegmaken</b><span class="ndg">${nudge(n)}</span></label>${n ? `<button class="snt" id="fo_sent" data-a="fold" data-k="sent" aria-expanded="${!!openB.sent}" aria-label="Vandaag ingezonden: ${n}">${TICK}<b>${n}</b>${CHEV}</button>` : ''}</div>${n && openB.sent ? `<div class="sntl"><p class="mut">Vandaag ingezonden</p>${sentList(l)}</div>` : ''}<div class="db"><textarea id="dump" rows="1" placeholder="${n ? 'Nog iets? Typ of spreek in' : 'Typ of spreek in'}">${val('dump')}</textarea><button class="btn p" id="sort" data-a="dump" aria-label="Zet op zijn plek"><svg class="a" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg><svg class="b" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 12.5l4 4 7.500-9"/></svg></button></div><p class="mut dh">Eén gedachte per regel. Ik zet ze op de juiste dag.</p></section>`;
}
/* overzichten die Claude klaarzet in meta: night, eve en news */
const arr = v => Array.isArray(v) ? v : [];
const lnk = (u, n) => safe(u) ? `<a class="btn ibt" href="${esc(safe(u))}" target="_blank" rel="noopener" aria-label="${n}">${ico('uit')}</a>` : '';
/* elk onderdeel een eigen glazen kaart per groep; wat klaar of mislukt is toont eerst alleen de titel */
const NI = { ask: '<path d="M9 9.500a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.01"/>', go: '<path d="M6 12h12M13 7l5 5-5 5"/>', ok: '<path d="M6.500 12.500l4 4 7-9"/>', no: '<path d="M12 6.500v7M12 17.500v.01"/>' };
const ngr = (h, k, l, n = l.length) => l.length ? `<section class="ng${k === 'ask' ? ' ask' : ''}"><h3><i class="nic"><svg viewBox="0 0 24 24" aria-hidden="true">${NI[k]}</svg></i>${h}<span>${n || ''}</span></h3><ul class="bl">${l.join('')}</ul></section>` : '';
/* wat Koen zelf nog moet doen uit Vannacht: 'Begin hier' en wat uit een antwoord volgt. Met id telt het vinkje van de taak zelf */
/* af of op een latere dag gezet: dan hoort een taak niet meer in de overzichten op Vandaag */
const straks = id => { const x = S.items[id]; return !!x && (!!x.done || !x.rep && x.d > today()); };
const goL = n => (n => [n?.start?.t && { ...n.start, key: n.d + '|start' }, ...arr(n?.ask).map(i => { const a = ansOf(i); return a?.ok && a.doe && { t: a.doe, s: a.ds, u: a.du, ...(a.di ? { id: a.di } : {}), key: n.d + '|' + (i.k || i.t) }; })].filter(Boolean))(n).filter(i => !straks(i.id) && !S.items[i.id]?.d && !S.meta.gd?.[i.key]); // wat al in de planning staat, komt hier niet terug
const isGd = i => i.id && S.items[i.id] ? !!S.items[i.id].done : !!S.meta.gd?.[i.key];
const nightN = n => openQ(n?.ask) + goL(n).filter(i => !isGd(i)).length;
const goBody = n => ngr('Nog te doen', 'go', goL(n).map((i, k) => { const g = isGd(i); return g ? '' : `<li${g ? '' : ' class="opn"'}><div><p class="nt1">${g ? `<s>${esc(i.t)}</s>` : esc(i.t)}</p>${i.s && !g ? `<p class="mut">${esc(i.s)}</p>` : ''}</div><div class="gor">${i.id && S.items[i.id] && !g ? `<button class="btn" data-a="edit" data-id="${esc(i.id)}" data-d="${esc(S.items[i.id].d || '')}" aria-label="Bekijk taak">${ico('ga')}</button>` : safe(i.u) && !g ? `<a class="btn" href="${esc(safe(i.u))}" target="_blank" rel="noopener" aria-label="Openen">${ico('uit')}</a>` : ''}<button class="btn ibt${g ? '' : ' p'}" id="gd${k}" data-a="gd" data-n="${k}" aria-pressed="${g}" aria-label="${g ? 'Toch niet gedaan' : 'Gedaan'}">${ico(g ? 'terug' : 'klaar')}</button></div></li>`; }).filter(Boolean));
/* nieuws: ongelezen per bericht, op dit toestel */
let rdN = (() => { try { return JSON.parse(localStorage.nread || '[]'); } catch { return []; } })();
const nkey = i => (S.meta.news?.at || '') + '|' + (i.u || i.t), unread = () => arr(S.meta.news?.items).filter(i => !rdN.includes(nkey(i)));
const lees = l => { const nu = arr(S.meta.news?.items).map(nkey); rdN = [...new Set([...rdN, ...l.map(nkey)])].filter(k => nu.includes(k)); try { localStorage.nread = JSON.stringify(rdN); } catch {} };
const bl = (h, k, l) => ngr(h, k, l.map((i, n) => {
  const f = 'nx' + k + n, o = openB[f]; return `<li class="fo"><button data-a="fold" data-k="${f}" id="${f}" aria-expanded="${!!o}"><span>${esc(i.t)}</span>${CHEV}</button>${o ? `<div class="nbd">${i.s ? `<p class="mut">${esc(i.s)}</p>` : ''}${lnk(i.u, 'Openen')}${k !== 'no' ? '' : S.items[i.id] ? `<p class="mut jdk">${S.items[i.id].done ? 'Jouw deel is klaar.' : 'Jouw deel. Al gebeurd? Vink het af.'}</p><div class="jd${S.items[i.id].done ? ' done' : ''}">${ckT('j', i.id)}<button class="tx" data-a="edit" data-id="${esc(i.id)}" data-d="${esc(S.items[i.id].d || '')}">${esc(S.items[i.id].t)}</button>${ico('verder')}</div>` : i.re ? '<p class="mut">Ik probeer het vannacht als eerste opnieuw.</p>' : ''}${k === 'no' ? chatB(S.items[i.id]?.vg?.k || i.k || i.id || i.t, 'f') : ''}</div>` : ''}</li>`;
}));
/* vragen van Claude: ja, nee of een eigen antwoord; de uurlijkse ronde (:22, 6 tot en met 22 uur) verwerkt het */
/* antwoorden van Claude staan ook in meta.re ({'ans|sleutel|at' of 'nc|sleutel|at': {ok, r, …}}): dat schrijft alleen de synchronisatie, dus een nieuw bericht uit de app kan ze niet overschrijven */
function heel() { for (const [k, v] of Object.entries(S.meta.re || {})) { const [s, i, at] = k.split('|'), m = s === 'ans' ? S.meta.ans?.[i] : arr(S.meta.nc?.[i]).find(x => String(x.at) === at); if (m && String(m.at) === at && !m.ok) Object.assign(m, v); } }
const ansOf = i => (S.meta.ans || {})[i.k || i.t];
/* een verwerkt antwoord lees je een keer: na het sluiten van het blok is het weg */
let wegA = (() => { try { return JSON.parse(localStorage.aweg || '[]'); } catch { return []; } })();
const aK = i => (i.k || i.t) + '|' + ansOf(i)?.at, isWeg = i => !!ansOf(i)?.ok && wegA.includes(aK(i)), nieuwA = l => arr(l).filter(i => ansOf(i)?.ok && !isWeg(i)).length;
const ruimA = () => { const l = [...arr(S.meta.night?.ask), ...arr(S.meta.eve?.ask)]; wegA = l.filter(i => ansOf(i)?.ok && (isWeg(i) || pan === 'ak')).map(aK); try { localStorage.aweg = JSON.stringify(wegA); } catch {} };
const openQ = l => arr(l).filter(i => !ansOf(i)).length;
/* Claude let op nieuwe vragen; lukt dat niet, dan is de uurlijkse ronde het vangnet */
const antwAt = at => { const n = new Date(), m = n.getHours() * 60 + n.getMinutes(); return Date.now() - at < 10 * 6e4 ? 'meestal binnen een paar minuten' : rondeAt(); };
function rondeAt(at) { const n = at ? new Date(at) : new Date(), h = n.getHours() + (n.getMinutes() >= 20 ? 1 : 0); return h > 22 ? 'morgen rond 6.25 uur' : `rond ${Math.max(6, h)}.25 uur`; }
function askR(l, w, f = () => true) {
  return arr(l).map((i, n) => { if (isWeg(i) || !f(i)) return '';
    const a = ansOf(i), id = `${w}${n}`, at = `data-w="${w}" data-n="${n}"`, o = openB.ans === id;
    const uit = [i.ja && `<b>Ja:</b> ${esc(i.ja)}`, i.nee && `<b>Nee:</b> ${esc(i.nee)}`].filter(Boolean).map(x => `<p class="mut">${x}</p>`).join('');
    return `<li${a ? '' : ' class="opn"'}><div><p class="nt1">${esc(i.t)}</p>${i.s && !a ? `<p class="mut">${esc(i.s)}</p>` : ''}${a ? '' : uit}</div>${lnk(i.u, 'Openen')}${a && !o
      ? `<div class="aw">${a.a === 'anders' ? `<p class="said">${esc(a.x)}</p>` : ''}<div class="row sp"><span class="ok">${TICK}${{ ja: 'Ja, ', nee: 'Nee, ' }[a.a] || ''}${a.a === 'anders' ? (a.ok ? 'Verwerkt' : 'Verstuurd') : a.ok ? 'verwerkt' : 'verstuurd'}${a.ok ? '' : ` om ${hm(a.at)}`}</span>${a.ok ? '' : `<button class="btn ibt" id="aw${id}" data-a="answ" ${at} aria-label="Wijzig antwoord">${ico('pen')}</button>`}</div><p class="mut">${a.ok ? esc(a.r || '') : `Claude verwerkt dit ${antwAt(a.at)}.`}</p></div>`
      : `<div class="aw"><div class="seg3">${[['ja', 'Ja', 'klaar'], ['nee', 'Nee', 'sluit'], ['anders', 'Anders', 'pen']].map(([k, t, ic]) => `<button class="btn wi${k === 'ja' && !o ? ' p' : ''}" id="a${k}${id}" data-a="ans" data-v="${k}" ${at}${k === 'anders' ? ` aria-expanded="${o}"` : ''}>${ico(ic)}${t}</button>`).join('')}</div>${o ? `<textarea id="antx" rows="2" aria-label="Jouw antwoord" placeholder="Wat wil je dat ik doe?">${esc(F.antx ?? '')}</textarea><div class="row"><button class="btn p ibt rs" id="ansb" data-a="ans" data-v="x" ${at} aria-label="Verstuur">${ico('stuur')}</button></div>` : ''}</div>`}</li>`;
  }).filter(Boolean);
}
/* Akkoord: alles wat op een ja of nee van Koen wacht, uit mail, nacht en avond. Eén tegelijk; na een antwoord volgt de volgende */
const akL = (e, n) => { const v = (l, w) => arr(l).filter(i => !ansOf(i)).map(i => ({ w, i })), m = mlL().filter(i => i.vs).sort((x, y) => (x.by || '9').localeCompare(y.by || '9')).map(i => ({ w: 'mail', i })); return [...m.filter(x => x.i.pr === 1), ...v(e?.ask, 'eve'), ...v(n?.ask, 'night'), ...m.filter(x => x.i.pr !== 1)]; };
const akNu = () => akL(S.meta.eve, S.meta.night); // een open vraag blijft staan tot hij is beantwoord, ook na middernacht
function akBody(e, n) {
  const l = akL(e, n), x = l[(openB.akn || 0) % (l.length || 1)], k = [...askR(n?.ask, 'night', ansOf), ...askR(e?.ask, 'eve', ansOf)];
  return `${x ? `<div class="stk" style="--sn:${Math.min(2, l.length - 1)}">${ngr(x.w !== 'mail' ? 'Vraag aan jou' : x.i.vs.w === 'mail' ? 'Mail klaar om te versturen' : 'Voorstel', 'ask', x.w === 'mail' ? [mailBody(x.i)] : askR(S.meta[x.w].ask, x.w, i => i === x.i), 0)}</div>${l.length > 1 ? `<div class="row sp akv"><span class="mut pgs"><span class="pgd" aria-hidden="true">${l.slice(0, 8).map((_, i) => `<i${i === (openB.akn || 0) % l.length ? ' class="on"' : ''}></i>`).join('')}</span>Hierna nog ${l.length - 1}</span><button class="btn wi" id="akv" data-a="akv">${ico('verder')}Volgende</button></div>` : ''}` : `<p class="mut">Niets wacht op jouw akkoord.</p>`}${ngr('Beantwoord', 'ok', k)}`;
}
/* Te regelen: alleen wat Koen zelf moet doen */
function eveBody(e, n) {
  const a = arr(e?.acts), op = a.filter(i => !straks(i.id)).length, g = n ? goBody(n) : '';
  return `${e?.t ? `<p>${esc(e.t)}</p>` : ''}${g}${op ? `<ul class="bl">${a.map((i, k) => { const it = S.items[i.id]; return straks(i.id) ? '' : `<li class="evk">${it ? ckT('e', i.id) : check('cen' + k, false, `data-a="evadd" data-n="${k}" data-v="1"`, 'Al gedaan: ' + i.t)}<div><p>${it?.done ? '<s>' + esc(i.t) + '</s>' : esc(i.t)}</p><p class="mut">${[i.from && 'uit ' + esc(i.from), i.m && esc(i.m) + ' min', i.by && 'uiterlijk ' + nice(i.by), i.s && esc(i.s)].filter(Boolean).join(', ')}</p></div><div class="row">${it ? `<button class="btn ibt" data-a="edit" data-id="${esc(i.id)}" data-d="${esc(it.d || '')}" aria-label="${it.done ? 'Gedaan, bekijk taak' : 'Bekijk taak'}">${ico(it.done ? 'klaar' : 'ga')}</button>` : `<button class="btn wi" data-a="evadd" data-n="${k}">${ico('plan')}Plan in</button>`}${lnk(i.u, 'Openen')}</div></li>`; }).join('')}</ul>` : g ? '' : `<p class="mut">${e ? a.length ? 'Alles is klaar of gepland.' : 'Geen acties nodig.' : 'Hier staat elke avond om 20.00 uur wat alleen jij kunt doen.'}</p>`}`;
}
/* Vannacht: wat Claude komende nacht doet, per doel (meta.nplan). Koen kan een stap overslaan (meta.nx) of zelf iets opgeven (meta.nw) */
const npL = () => arr(S.meta.nplan?.l).filter(i => i?.k && i.t), npX = i => !!S.meta.nx?.[i.k], nwL = () => arr(S.meta.nw?.l), npN = () => npL().filter(i => !npX(i)).length + nwL().length;
/* wat er af is: meta.night.done. Gelezen = meta.ngl {d}; daarna staat het onder Eerdere nachten (meta.nhist, bijgehouden door de synchronisatie) */
const klN = () => { const n = S.meta.night; return n?.d && S.meta.ngl?.d !== n.d ? arr(n.done).filter(i => i?.t) : []; };
const klR = i => `<li class="npl"><div><p class="nt1">${esc(i.t)}</p>${i.s ? `<p class="mut">${esc(i.s)}</p>` : ''}</div>${lnk(i.u, 'Open resultaat: ' + esc(i.t))}</li>`;
const klaarB = () => { const l = klN(), d = S.meta.night?.d; return l.length ? `${ngr(d === today() ? 'Klaar van afgelopen nacht' : 'Klaar van ' + nice(d), 'ok', l.map(klR))}<div class="row"><button class="btn wi" id="ngl" data-a="ngl">${ico('klaar')}Alles gelezen</button></div>` : ''; };
function eerderB() {
  const n = S.meta.night, l = [...arr(S.meta.nhist?.l).filter(x => x?.d && x.d !== n?.d), ...(n?.d && !klN().length ? [n] : [])].filter(x => arr(x.done).length).sort((a, b) => b.d.localeCompare(a.d));
  return l.length ? foldB('nhist', `Eerdere nachten: ${l.length}`) + (openB.nhist ? l.map(x => ngr(nice(x.d), 'ok', arr(x.done).map(klR))).join('') : '') : '';
}
function nightBody(n) {
  const rij = i => { const x = npX(i), g = S.projects[i.p]; return `<li class="npl${x ? ' xx' : ''}">${pic(topV(i.p) || { ic: 'maan' })}<div><p class="nt1">${esc(i.t)}</p><p class="mut">${x ? 'Sla ik vannacht over.' : esc(i.s)}</p>${g && !x ? `<p class="npd">Doel: ${esc(g.n)}</p>` : ''}</div><button class="btn ibt" id="np_${esc(i.k)}" data-a="npx" data-k="${esc(i.k)}" aria-label="${x ? 'Toch doen' : 'Sla over'}: ${esc(i.t)}">${ico(x ? 'plus' : 'sluit')}</button>${x ? '' : chatB(i.k, 'p')}</li>`; };
  const eigen = i => `<li class="npl">${pic({ ic: 'maan' })}<div><p class="nt1">${esc(i.t)}</p><p class="npd">Jouw verzoek</p></div><button class="btn ibt" id="nw_${esc(i.id)}" data-a="nwx" data-id="${esc(i.id)}" aria-label="Haal weg: ${esc(i.t)}">${ico('weg')}</button>${chatB(i.id, 'p')}</li>`;
  const l = [...nwL().map(eigen), ...npL().map(rij)];
  return `${klaarB()}${ngr('Dit doe ik vannacht voor je', 'go', l) || '<p class="mut">Nog niets gekozen. Geef hieronder iets op, of ik kies zelf wat je doelen het meest vooruithelpt.</p>'}<div class="wfe nwe"><input type="text" id="nw_t" maxlength="140" value="${esc(F.nw_t || '')}" placeholder="Laat mij ook dit doen" aria-label="Iets anders voor vannacht" autocomplete="off"><button class="btn p ibt" id="nw_b" data-a="nwa" aria-label="Zet erbij">${ico('stuur')}</button></div>${n ? bl('Vorige nacht niet gelukt', 'no', arr(n.fail)) : ''}${ngr('Jouw richtlijnen voor elke nacht', 'ok', arr(S.meta.nr?.l).map(i => `<li class="npl"><div><p>${esc(i.t)}</p></div><button class="btn ibt" id="nr_${esc(i.id)}" data-a="nrx" data-id="${esc(i.id)}" aria-label="Haal weg: ${esc(i.t)}">${ico('weg')}</button></li>`))}${eerderB()}`;
}
function newsBody() {
  const l = arr(S.meta.news?.items);
  return l.length ? `<ul class="nws">${l.map((i, k) => { const o = openB['n' + k], v = !rdN.includes(nkey(i)); return `<li${v ? ' class="unr"' : ''}><button data-a="fold" data-k="n${k}" id="nb${k}" aria-expanded="${!!o}"><span>${v ? '<i class="urd" aria-label="Ongelezen"></i>' : ''}${esc(i.t)}</span><small>${[esc(i.b || ''), /^\d{4}-\d\d-\d\d$/.test(i.p || '') && nice(i.p)].filter(Boolean).join(', ')}</small></button>${o ? `<div class="nb"><p>${esc(i.s)}</p>${i.w ? `<p class="mut">${esc(i.w)}</p>` : ''}${lnk(i.u, 'Lees het artikel')}</div>` : ''}</li>`; }).join('')}</ul>${unread().length ? `<div class="row"><button class="btn wi" id="nall" data-a="nall">${ico('klaar')}Alles gelezen</button></div>` : `<p class="ok">${TICK}Alles gelezen</p>`}` : '<p class="mut">Je overzicht verschijnt hier elke ochtend rond 7.00 uur.</p>';
}
/* Mail. meta.mail.l = mail die aandacht vraagt, met een voorstel (vs) van Claude; alleen de synchronisatie schrijft dat.
   meta.mlk {sleutel: {s: ok, plan of nee, at}} = door Koen afgehandeld. meta.mla {sleutel: {a: ja of anders, v, at, ...}} = zijn toestemming, met precies de ontvanger en tekst die hij zag.
   meta.mlr {sleutel|at: {st, ok, r}} = uitgevoerd; alleen de synchronisatie schrijft dat. Zonder 'ja' gebeurt er niets */
const mlA = i => { const a = S.meta.mla?.[i.k]; return a && a.v === (i.vs?.at || 0) ? a : null; }, mlR = i => { const a = mlA(i); return a ? S.meta.mlr?.[i.k + '|' + a.at] || null : null; };
/* meta.mll {sleutel: datum} = uitgesteld tot die dag */
const mlX = () => arr(S.meta.mail?.l).filter(i => i?.k && i.t && !S.meta.mlk?.[i.k]), mlU = i => (S.meta.mll?.[i.k] || '') > today(), mlAl = () => mlX().filter(i => !mlU(i)), mlL = () => mlAl().filter(i => !mlA(i));
const mlZ = (k, v, d = 'mlk') => { const o = { ...(S.meta[d] || {}) }; if (v) o[k] = v; else delete o[k]; put('meta', d, o); };
const MLP = [[1, 'Snel reageren', 'ask'], [2, 'Deze week', 'go'], [3, 'Kan wachten', 'go'], [0, 'Ter info', 'ok']];
function mailBody(een) {
  const l = mlL().filter(i => !i.vs), at = S.meta.mail?.at, wie = i => [esc(i.f || ''), i.at ? `${nice(iso(new Date(i.at)))}, ${hm(i.at)}` : ''].filter(Boolean).join(', ');
  const kop = i => `<div><p>${esc(i.t)}</p><p class="mut">${wie(i)}</p>${i.by ? `<p class="npd">Uiterlijk ${nice(i.by)}</p>` : ''}${i.s ? `<p class="mut">${esc(i.s)}</p>` : ''}</div>`;
  const vst = i => {
    const v = i.vs, k = esc(i.k), o = !!een || openB.ml === i.k, x = openB.mla === i.k, mail = v.w === 'mail', knop = (w, t, ic, p) => `<button class="btn wi${p ? ' p' : ''}" id="m${w}_${k}" data-a="mlv" data-v="${w}" data-k="${k}"${w === 'anders' ? ` aria-expanded="${x}"` : ''}>${ico(ic)}${t}</button>`;
    if (mail && !o) return `<div class="aw"><p class="mlz"><b>Voorstel:</b> ${esc(v.zin)}</p><button class="btn wi p" id="mo_${k}" data-a="mlb" data-k="${k}" aria-expanded="false">${ico('doc')}Bekijk voorstel</button>${ltr(i)}</div>`;
    return `<div class="aw"><p class="mlz"><b>Voorstel:</b> ${esc(v.zin)}</p>${mail ? `<dl class="mlh"><dt>Aan</dt><dd>${esc(arr(v.to).join(', '))}</dd>${arr(v.cc).length ? `<dt>Cc</dt><dd>${esc(v.cc.join(', '))}</dd>` : ''}<dt>Onderwerp</dt><dd>${esc(v.ond)}</dd></dl><textarea id="mx_${k}" class="gr mlt" rows="10" aria-label="Tekst van de mail, je kunt hem aanpassen">${esc(F['mx_' + i.k] ?? v.tx)}</textarea>` : arr(v.l).length ? `<p class="mut">${esc(v.l.join(', '))}</p>` : ''}<div class="seg3 ml3">${knop('ja', mail ? 'Verstuur' : 'Akkoord', mail ? 'stuur' : 'klaar', !x)}${knop('nee', 'Niet', 'sluit')}${knop('anders', 'Anders', 'pen')}</div>${ltr(i)}${x ? `<textarea id="mla_x" rows="2" aria-label="Wat moet er anders" placeholder="Wat moet er anders?">${esc(F.mla_x ?? '')}</textarea><div class="row"><button class="btn p ibt rs" id="mla_b" data-a="mlv" data-v="x" data-k="${k}" aria-label="Stuur naar Claude">${ico('stuur')}</button></div>` : ''}</div>`;
  };
  const ltr = i => { const k = esc(i.k), o = openB.mll === i.k, ma = add(today(), 8 - dow(today())), ds = [...new Set([add(today(), 1), add(today(), 3), ma])].sort(); return `<button class="btn wi mlw" id="ml_l${k}" data-a="mll" data-k="${k}" aria-expanded="${o}">${ico('later')}Later</button>${o ? `<div class="seg3">${ds.map(d => `<button class="btn" id="mld${d}_${k}" data-a="mll" data-k="${k}" data-d="${d}">${nice(d)}</button>`).join('')}</div>` : ''}`; };
  const les = i => { const k = esc(i.k), o = openB['mr_' + i.k]; return i.br ? `<button class="btn ibt" id="mr_${k}" data-a="fold" data-k="mr_${k}" aria-expanded="${!!o}" aria-label="${o ? 'Sluit mail: ' : 'Lees mail: '}${esc(i.t)}">${ico(o ? 'sluit' : 'brief')}</button>` : lnk(i.u, 'Open Gmail: ' + esc(i.t)); };
  const brf = i => i.br && openB['mr_' + i.k] ? `<div class="mlr"><p class="mut">Mail van ${wie(i)}</p><div>${esc(i.br)}</div>${safe(i.u) ? `<a class="btn wi" href="${esc(i.u)}" target="_blank" rel="noopener">${ico('uit')}Open Gmail</a>` : ''}</div>` : '';
  const rij = i => `<li class="evk mlc">${check('ml_' + i.k, false, `data-a="mlo" data-k="${esc(i.k)}"`, (i.doe ? 'Al gedaan: ' : 'Gelezen: ') + i.t)}${kop(i)}<div class="row">${i.doe && !i.vs ? `<button class="btn wi" id="mp_${esc(i.k)}" data-a="mlp" data-k="${esc(i.k)}">${ico('plan')}Plan in</button>` : ''}${les(i)}</div>${brf(i)}${i.vs ? vst(i) : i.doe ? `<div class="aw">${ltr(i)}</div>` : ''}</li>`;
  if (een) return rij(een).replace('<li class="', '<li class="opn ');
  const bez = i => { const a = mlA(i), r = mlR(i), j = a.a === 'ja'; return `<li class="evk mlc"><div><p>${esc(i.t)}</p>${r?.ok ? `<p class="ok">${TICK}${esc(r.r || 'Uitgevoerd')}</p>` : `<p class="mut">${j ? 'Akkoord gegeven' : 'Aanpassing gevraagd'} om ${hm(a.at)} uur. ${r?.st ? 'Ik ben ermee bezig.' : `Ik verwerk dit ${antwAt(a.at)}.`}</p>${j ? '' : `<p class="said">${esc(a.x)}</p>`}`}</div>${r?.ok ? `<button class="btn ibt" id="mk_${esc(i.k)}" data-a="mlo" data-k="${esc(i.k)}" aria-label="Haal weg: ${esc(i.t)}">${ico('sluit')}</button>` : r?.st ? '' : `<button class="btn wi" id="mt_${esc(i.k)}" data-a="mlt" data-k="${esc(i.k)}">${ico('terug')}Trek in</button>`}</li>`; };
  const b = mlAl().filter(mlA), kl = b.filter(i => mlR(i)?.ok), op = b.filter(i => !mlR(i)?.ok), grp = i => MLP.some(x => x[0] === i.pr) ? i.pr : i.doe || i.vs ? 2 : 0;
  return `${MLP.map(([n, t, ic]) => ngr(t, ic, l.filter(i => grp(i) === n).sort((x, y) => (x.by || '9').localeCompare(y.by || '9')).map(rij))).join('')}${ngr('In behandeling', 'go', op.map(bez))}${ngr('Uitgesteld', 'go', mlX().filter(mlU).map(i => `<li class="evk mlc"><div><p>${esc(i.t)}</p><p class="mut">Komt terug op ${nice(S.meta.mll[i.k])}</p></div><button class="btn wi" id="mu_${esc(i.k)}" data-a="mll" data-k="${esc(i.k)}" data-d="">${ico('terug')}Nu</button></li>`))}${ngr('Uitgevoerd', 'ok', kl.map(bez))}${l.length || b.length ? '' : `<p class="mut">${mlL().length ? 'Geen andere mail die je aandacht vraagt.' : 'Geen mail die je aandacht vraagt.'}</p>`}${mlL().some(i => i.vs) ? `<button class="btn wi" id="nak" data-a="pan" data-k="ak">${ico('klaar')}Naar Akkoord: ${mlL().filter(i => i.vs).length}</button>` : ''}${at ? `<p class="mut">Mail bekeken: ${nice(iso(new Date(at)))} om ${hm(at)} uur. Ik verstuur, archiveer en verwijder niets zonder jouw akkoord.</p>` : ''}`;
}
function outStrip(t, x) {
  /* een tegel staat er alleen als er iets open of nog ongelezen is. Wat je open hebt, blijft staan tot je het sluit */
  const { eve: e0, night: n0, news: w } = S.meta, e = e0?.d === t && e0, n = n0?.d === t && n0, l = [];
  const ak = akNu().length, am = mlL().filter(i => i.vs).length, a = (n ? nightN(n) - openQ(n.ask) : 0) + (e ? arr(e.acts).filter(i => !straks(i.id)).length : 0), g = nieuwA(n0?.ask) + nieuwA(e0?.ask), v = npN(), kn = klN().length, b = unread().length;
  if (ak || g || pan === 'ak') l.push(['ak', 'Akkoord', ak ? cnt(ak, 'besluit', 'besluiten') : g ? `${g} verwerkt` : 'niets open', new Date().getHours() >= 20 ? ak : am, !ak && !g]);
  if (a || pan === 'eve') l.push(['eve', 'Te regelen', a ? `${a} open` : e ? 'alles klaar' : 'niets open', new Date().getHours() >= 20 ? a : 0, !a]); /* bolletje pas vanaf 20.00 uur, tegelijk met de melding */
  const ml = mlL().filter(i => !i.vs).length, mb = mlAl().filter(mlA).length, mk = mlAl().filter(i => mlR(i)?.ok).length;
  if (ml || mb || pan === 'mail') l.push(['mail', 'Mail', ml ? `${ml} open` : mk ? `${mk} uitgevoerd` : mb ? 'in behandeling' : 'bijgewerkt', ml, !ml && !mk]);
  if (v || kn || pan === 'night') l.push(['night', 'Vannacht', kn ? `${kn} klaar` : v ? cnt(v, 'klus', 'klussen') : 'niets gepland', kn, !v && !kn]);
  if (b || pan === 'news') l.push(['news', 'Nieuws', b ? `${b} nieuw` : arr(w?.items).length ? 'gelezen' : 'morgen', b, !b]);
  const body = () => pan === 'ak' ? akBody(e0, n0) : pan === 'eve' ? eveBody(e, n) : pan === 'mail' ? mailBody() : pan === 'night' ? nightBody(n) : newsBody();
  return l.length > 3 ? strip(l.slice(0, 2), body) + strip(l.slice(2), body) : strip(l, body); /* vier tegels: twee rijen, het blok opent onder de eigen rij */
}
/* agenda van vandaag: wat voorbij of al langer klaar is klapt in, de eerstvolgende licht op */
function agenda(t) {
  const now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), a = [], past = []; let nx = null;
  const L = [...evsOn(t).map(e => ({ k: e.tm || '00', e })), ...itemsOn(t).map(i => ({ k: i.tm || '99', i }))].sort((x, y) => x.k.localeCompare(y.k));
  for (const x of L) {
    const tm = (x.e || x.i).tm, st = tm ? mins(tm) : null, en = x.e && tm ? (x.e.dl > t ? 1440 : st + (x.e.len || (x.e.e ? mins(x.e.e) - st : 60))) : x.i && tm && x.i.te ? st + tlen(x.i) : st;
    if (x.i ? isDone(x.i, t) && !fresh.has(x.i.id) : isTk(x.e) ? evDone(x.e) && !fresh.has(x.e.i) : tm && en <= nm) { past.push(x); continue; }
    if (!nx && tm && en >= nm && !(x.i ? isDone(x.i, t) : evDone(x.e))) { nx = x; x.lab = st <= nm ? 'nu' : st - nm < 60 ? `over ${st - nm} min` : `over ${Math.floor((st - nm) / 60)} u${(st - nm) % 60 ? ' ' + (st - nm) % 60 : ''}`; }
    a.push(x);
  }
  const row = x => { const h = x.e ? evRow(x.e, 1, x.lab ? ' nxt' : '') : itemRow(x.i, t, false, 1, x.lab ? ' nxt' : ''); return x.lab ? h.replace('<span class="rt">', `<span class="rt"><em>${x.lab}</em>`) : h; };
  return `${a.length ? `<ul>${a.map(row).join('')}</ul>` : `<p class="mut">${past.length ? 'Alles van vandaag is klaar.' : 'Nog niets gepland.'}</p>`}${past.length ? foldB('past', `Klaar of voorbij: ${past.length}`) + (openB.past ? `<ul>${past.map(row).join('')}</ul>` : '') : ''}`;
}
/* alles wat een besluit vraagt bij elkaar: botsingen, deadlines. De twee belangrijkste staan open */
function alerts(t) {
  const cl = clashRows(); // te late taken staan in herplan()
  const soon = all().filter(i => i.by && !i.done && !i.rep && (!i.d || i.d > t && i.by <= t) && diff(t, i.by) <= 7).sort((a, b) => a.by.localeCompare(b.by));
  const l = [...cl, ...soon.map(i => itemRow(i, ''))];
  if (!l.length) return '';
  return `<section class="card tp" id="alerts"><header><h2>Let op</h2><span class="mut">${[cl.length && cnt(cl.length, 'conflict', 'conflicten'), soon.length && cnt(soon.length, 'deadline', 'deadlines')].filter(Boolean).join(', ')}</span></header><ul>${(openB.al ? l : l.slice(0, 2)).join('')}</ul>${l.length > 2 ? foldB('al', openB.al ? 'Toon minder' : `Toon nog ${l.length - 2}`) : ''}</section>`;
}
/* korte naam voor de gewoontetegels, zelfde regels als de widget */
function shortN(n) {
  if (n === 'Morgen kort voorbereid') return 'Dag gepland';
  const w = n.split(',')[0].trim().replace(/\bminuten\b/g, 'min').split(/\s+/); let o = ''; while (w.length && (o + ' ' + w[0]).trim().length <= 16) o = (o + ' ' + w.shift()).trim(); if (!o) return n.slice(0, 16);
  const k = o.split(' '); while (w.length && k.length > 1 && /^(de|het|een|en|of|in|op|aan|van|voor|naar|met|bij|om|te|zonder|na|uit|per)$/i.test(k.at(-1))) k.pop(); return k.join(' ');
}
/* stemming en energie staan altijd allebei open, ook als ze zijn ingevuld */
function feel(x) {
  const n = !!x.mood + !!x.energy;
  return `<section class="card tp" id="voel"><header><h2>Hoe voel je je?</h2><span class="mut" data-n="vl">${n === 2 ? `<span class="ok">${TICK}Ingevuld</span>` : `${n} van 2 ingevuld`}</span></header>${[['mood', 'Stemming'], ['energy', 'Energie']].map(([k, t]) => `<div class="vl"><p>${t}${k === 'energy' ? batt(x.energy) : ''}</p>${seg(k)}</div>`).join('')}${x.energy ? '' : '<p class="mut">Bij weinig energie maak ik je dag lichter.</p>'}</section>`;
}
/* meldingen: Claude zet ze klaar; een taak die binnenkort aan de beurt is geven we meteen door */
let remT = 0;
const remAt = i => i.d && i.tm && !i.rep && !i.done && i.rm !== -1 ? D(i.d).setHours(+i.tm.slice(0, 2), +i.tm.slice(3), 0, 0) - (i.rm ?? 15) * 6e4 : null;
/* vier vaste rondes per dag zetten meldingen klaar; alleen wat daarvóór valt geven we zelf door */
const nextRound = () => { const n = new Date(); for (const m of [382, 742, 1042, 1282, 1822]) { const x = new Date(n); x.setHours(0, m, 0, 0); if (x > n) return +x; } };
const remSoon = i => { const a = remAt(i || {}); return a != null && a > Date.now() + 12e4 && a < nextRound() + 9e5; };
const remind = () => { clearTimeout(remT); remT = setTimeout(remGo, 6e3); };
async function remGo() {
  clearTimeout(remT); remT = 0; if (window.GH) return GH.vraag('rem'); const id = S.meta.calset?.rem, m = id && await window.claude?.use?.('mcp'); if (!m) return;
  try { await m.callTool('Claude Code Remote', 'fire_trigger', { trigger_id: id }); } catch { toast('De melding kon niet direct worden klaargezet. Je taak is wel bewaard.'); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && remT) remGo(); });
function pushCard() {
  const s = window.GH?.push(), T = { uit: 'Krijg een melding op je iPhone als een taak aan de beurt is.', geweigerd: 'Meldingen staan uit. Zet ze aan via Instellingen, Berichtgeving, Planner.', beginscherm: 'Voor meldingen: tik op Deel en kies Zet op beginscherm. Open de planner daarna via het logo.' };
  return T[s] ? `<section class="card note"><h2>Meldingen</h2><p>${T[s]}</p>${s === 'uit' ? '<div class="row"><button class="btn p" id="pushb" data-a="pushon">Zet meldingen aan</button></div>' : ''}</section>` : '';
}
window.GH?.klaar.then(() => { const go = () => { if (!ready) return setTimeout(go, 500); const s = GH.sub(); if (s && s.endpoint !== S.meta.push?.endpoint) put('meta', 'push', s); draw(); }; go(); });
function vToday() {
  const t = today(), d = D(t), p = P(), x = day(t), its = itemsOn(t), low = light(t) && !more;
  const hs = low ? p.habits.slice(0, 1) : p.habits, hd = hs.filter(h => (x.h || {})[h.id]).length, dtk = evsOn(t).filter(isTk), dn = its.filter(i => isDone(i, t)).length + dtk.filter(evDone).length, dt = its.length + dtk.length;
  const hr = new Date().getHours(), w = glasses(t);
  const last = Object.keys(S.days).filter(k => k < t && act(k)).sort().pop(), gap = last ? diff(last, t) - 1 : 0;
  const free = all().filter(i => !i.d && !i.rep && (!i.done || fresh.has(i.id))).sort((a, b) => !!a.done - !!b.done || ord(a) - ord(b)), fo = free.filter(i => !i.done).length;
  const n = trainWk(mon(t)), ym = t.slice(0, 7), inv = (S.meta.invest || {})[ym], left = diff(t, '2027-01-01');
  return `<section class="hero tdy"><div><h1 aria-label="${nice(t)}"><span class="num d">${d.getDate()}</span><span class="m"><small>${DL[dow(t) - 1]}</small>${ML[d.getMonth()]}</span></h1><p>${hr < 12 ? 'Goedemorgen' : hr < 18 ? 'Goedemiddag' : 'Goedenavond'}.${left > 0 ? ` Nog ${cnt(left, 'dag', 'dagen')} tot 2027.` : ''}</p></div>
  <div class="water"><button class="fill" id="glass" data-a="water" data-v="1" aria-label="Glas water toevoegen, 250 ml. Nu ${ltr(w)} van 2 liter"><svg viewBox="0 0 96 128" aria-hidden="true"><defs><clipPath id="cp"><path d="M10 7h76l-7 104a8 8 0 0 1-8 7H25a8 8 0 0 1-8-7z"/></clipPath><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4a6bff"/><stop offset="1" stop-color="#16247d"/></linearGradient></defs><path class="gl" d="M3 3h90l-8 109a13 13 0 0 1-13 12H24a13 13 0 0 1-13-12z"/><g clip-path="url(#cp)"><g id="liq" data-y="${(120 - 100 * Math.min(1, w / WGOAL)).toFixed(1)}"><path d="M0 0Q48 7 96 0V140H0Z" fill="url(#lg)"/><path class="sf" d="M0 0Q48 7 96 0"/></g></g><path class="rim" d="M3 3l8 109a13 13 0 0 0 13 12h48a13 13 0 0 0 13-12L93 3"/></svg></button><div class="wr"><span class="wn"><b data-n="w">${w}/${WGOAL}</b><small data-n="wl">${ltr(w)} van 2 l</small></span><span class="step ${w ? 'open' : ''}"><button id="wmin" data-a="water" data-v="-1" aria-label="Eén glas eraf" ${w ? '' : 'disabled'}>−</button><button id="wplus" data-a="water" data-v="1" aria-label="Eén glas erbij">+</button></span></div></div></section>
  ${gap >= 3 && !act(t) ? `<section class="card note"><h2>Welkom terug</h2><p>${gap} dagen niets ingevuld. Inhalen hoeft niet. Doe vandaag alleen dit: ${esc(p.habits[0]?.n || 'één kleine stap')}.</p></section>` : ''}
  ${misKaart(1)}${pushCard()}${herplan(t)}<div class="strips">${dumpBar()}${outStrip(t, x)}</div>
  <div class="g2 now"><div class="col">
  <section class="card top tp"><header data-day="${t}"><h2>Planning</h2><span class="hr">${dt ? `<span class="mut" data-n="dn">${dn} van ${dt} gedaan</span>` : ''}<button class="ib" data-a="new" data-d="${t}" aria-label="Taak of afspraak toevoegen">${IC.add}</button></span></header>${dt ? `<div class="bar thin"><i style="width:${dn / dt * 100}%"></i></div>` : ''}<div data-day="${t}">${agenda(t)}</div>${free.length ? foldB('free', `Zonder datum: ${fo} open`) + (openB.free ? `<ul data-sort>${free.map(i => itemRow(i, '')).join('')}</ul>` : '') : ''}${calLine()}</section>
  ${alerts(t)}</div><div class="col">
  ${feel(x)}
  <section class="card tp"><header><h2>Dagritme</h2><span class="mut" data-n="hd">${hd} van ${hs.length} gedaan</span></header><ul class="hb">${hs.map(h => { const y = !!(x.h || {})[h.id]; return `<li><button class="hbt" id="h${esc(h.id)}" role="checkbox" aria-checked="${y}" aria-label="${esc(h.n)}" data-a="habit" data-id="${esc(h.id)}"><i class="hc"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6.5 12.5l4 4 7.500-9"/></svg></i><span>${esc(shortN(h.n))}</span><span class="dots" aria-hidden="true">${[6,5,4,3,2,1,0].map(i => `<i class="${(day(add(t, -i)).h || {})[h.id] ? 'on' : ''} ${i ? '' : 'now'}"></i>`).join('')}</span></button></li>`; }).join('')}</ul>${light(t) ? `<div class="row sp"><span class="mut">Lichte dag. Eén ding is genoeg.</span><button class="btn t" data-a="more">${more ? 'Weer licht' : 'Toch alles'}</button></div>` : ''}</section>
  <section class="card tp"><header><h2>Doelen</h2></header><div class="gt">
  <div class="gl2"><span>Training deze week</span><b class="num" data-n="tr">${n}/${p.train}</b><div class="bar"><i style="width:${Math.min(100, n / p.train * 100)}%"></i></div><button class="gck" id="trn" data-a="train" role="checkbox" aria-checked="${!!x.trained}" aria-label="Vandaag getraind"><i class="hc"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6.5 12.5l4 4 7.500-9"/></svg></i><span>${x.trained ? 'Getraind' : 'Vandaag'}</span></button></div>
  <div class="gl2"><span>Beleggen in ${ML[d.getMonth()]}</span><b class="num">${p.amount ? `€ ${esc(p.amount)}` : '€ –'}</b><div class="bar"><i style="width:${inv ? 100 : 0}%"></i></div>${!p.amount ? '<button class="btn" data-a="settings">Bedrag instellen</button>' : ym < '2027-01' ? '<span class="mut gs">start in januari</span>' : `<button class="gck" id="inv" data-a="invest" data-m="${ym}" role="checkbox" aria-checked="${!!inv}" aria-label="Ingelegd"><i class="hc"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M6.5 12.5l4 4 7.500-9"/></svg></i><span>Ingelegd</span></button>`}</div></div>
  <div class="row sp hvr"><span class="mut">${hevyTxt()}</span><button class="ib" id="hv" data-a="hevy" aria-label="Hevy bijwerken">${IC.sync}</button></div></section>
  </div></div>`;
}
function hevyTxt() {
  if (hv) return esc(hv);
  const h = S.meta.hevy, l = [...trained()].sort().pop();
  return `${l ? `Laatste training: ${nice(l)}. ` : ''}${h?.at ? `Hevy bijgewerkt op ${esc(new Date(h.at).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}.` : ''}`;
}

function vWeek() {
  if (wkView === 'maand') return vMonth();
  const t = today(), p = P(), ds = [0,1,2,3,4,5,6].map(i => add(wkM, i));
  const now = wkM === mon(t), tr = trainWk(wkM), pl = planned().length, past = now ? ds.filter(d => d < t) : [], cnt = d => evsOn(d).length + itemsOn(d).length, op = past.reduce((a, d) => a + itemsOn(d).filter(i => !isDone(i, d)).length, 0);
  return `<div class="hero sub nav"><h1>${D(wkM).getDate()} ${MN[D(wkM).getMonth()]} – ${D(ds[6]).getDate()} ${MN[D(ds[6]).getMonth()]}</h1><div class="row"><button class="btn" data-a="wk" data-n="-7" aria-label="Vorige week">${ico('terug')}</button><button class="btn" data-a="wk" data-n="7" aria-label="Volgende week">${ico('verder')}</button></div></div>
  <div class="strips one">${vtog()}<div class="dstr">${ds.map(d => { const n = cnt(d); return `<button data-a="goday" data-d="${d}" class="${d === t ? 'now' : ''}" aria-label="${nice(d)}, ${n} gepland"><small>${DN[dow(d) - 1]}</small><b class="num">${D(d).getDate()}</b><span>${'<i></i>'.repeat(Math.min(4, n))}</span></button>`; }).join('')}</div>
  <div class="row sp trw"><span>Training: <b>${tr}</b> gedaan, <b>${pl}</b> gepland, doel <b>${doelWk(wkM)}</b></span>${tr + pl < doelWk(wkM) && ds[6] >= t ? `<button class="btn p wi" id="pt" data-a="plantrain">${ico('plan')}Plan trainingen</button>` : ''}${now ? '' : `<button class="btn ibt" data-a="wk" data-n="0" aria-label="Naar deze week">${ico('nu')}</button>`}</div></div>${clashCard()}
  ${past.length ? `<div class="pstf">${foldB('pastw', `${past.length === 1 ? 'Gisteren' : 'Eerder deze week'}${op ? `: nog ${op} open` : ''}`)}</div>` : ''}
  <div class="wk ${openB.pastw ? 'all' : ''}">${ds.map(d => { const h = dayRows(d); return `<section class="card day ${d === t ? 'now' : d < t && now ? 'past' : ''} ${h ? '' : 'mt'}" id="d_${d}" data-day="${d}"><header><span class="row"><b class="num">${DN[dow(d) - 1]} ${D(d).getDate()}</b><span class="mut">${[d === t && 'vandaag', p.work.includes(dow(d)) && (thuis(d) ? 'thuiswerkdag' : 'werkdag'), isWerk(d) && ruimte(d) && 'ruimte ' + { o: 'in de ochtend', l: 'rond de lunch', m: 'in de middag' }[wdv(d)], trained().has(d) && 'getraind', !h && 'niets gepland'].filter(Boolean).join(', ')}</span></span><button class="ib" data-a="new" data-d="${d}" aria-label="Toevoegen op ${nice(d)}">${IC.add}</button></header><ul>${h}</ul></section>`; }).join('')}</div>${now ? vbKaart() : ''}${calLine()}${foldB('hulp', 'Kleuren en verplaatsen')}${openB.hulp ? `<div class="hlp">${legend()}<p class="mut">Tik op een afspraak om hem te verplaatsen. Een taak kun je naar een andere dag slepen: op je telefoon eerst even vasthouden.</p></div>` : ''}`;
}
const planned = (m = wkM) => [0,1,2,3,4,5,6].map(i => add(m, i)).filter(d => d >= today() && !trained().has(d) && (itemsOn(d).some(x => x.k === 'train' && !isDone(x, d)) || evsOn(d).some(e => e.c === 'sporten' && (e.tm || /sport|gym|train|fitness|hardlo|kracht/i.test(e.t)))));

/* projecten: de volgende stap is altijd de eerste open taak die aan het project hangt */
const PS = [['nu', 'Nu', 'hier gaat je tijd naartoe'], ['wacht', 'Wacht', 'op antwoord of een besluit'], ['claude', 'Loopt bij Claude', 'kost jou geen tijd'], ['later', 'Later', 'bewust geparkeerd']];
/* Twee lagen: hoofdprojecten (top: 1, dezelfde titels als in Claude, met icoon ic en kleur kl) en subprojecten (h = hoofdproject).
   Een subproject is ook een doel: goal klaar als, b op basis van, by uiterste datum, tg meetbaar {nu, tot, e}. */
const PIC = { maan: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500Z',
  grafiek: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM7.5 15.4l2.300-3.500 3.200 2 3.800-5.200',
  wegwijzer: 'M12 2.300v1.500M12 9.800v4.300M12 20.200v1.500M6.500 3.800h10l4.300 3-4.300 3h-10A1.500 1.500 0 0 1 5 8.300v-3a1.500 1.500 0 0 1 1.500-1.500zM17.500 14.100H7l-3.800 3L7 20.200h10.500a1.500 1.500 0 0 0 1.500-1.500v-3.100a1.500 1.500 0 0 0-1.500-1.500z',
  figuur: 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zM12 6a.6.6 0 1 0 0 1.200A.6.6 0 0 0 12 6zM6.700 10.200h10.600M12 10.200v3.600M9.200 17.600l2.800-3.800 2.800 3.800',
  weegschaal: 'M5.700 3.300h12.600M12 3.300v17.100M7.600 20.400h8.800M5.700 3.300 2.700 10a3.200 3.200 0 1 0 6 0zM18.300 3.300l-3 6.700a3.200 3.200 0 1 0 6 0z',
  boeken: 'M4 3.600h2.800a1.300 1.300 0 0 1 1.300 1.300v13.600a1.300 1.300 0 0 1-1.300 1.300H4a1.300 1.300 0 0 1-1.300-1.300V4.900A1.300 1.300 0 0 1 4 3.600zM9.400 3.600h2.800a1.300 1.300 0 0 1 1.300 1.300v13.600a1.300 1.300 0 0 1-1.300 1.300H9.400a1.300 1.300 0 0 1-1.300-1.300V4.900a1.300 1.300 0 0 1 1.300-1.300zM15.300 4.300l2.700-.5a1.300 1.300 0 0 1 1.500 1.100l2 12.700a1.300 1.300 0 0 1-1 1.500l-2.700.5a1.300 1.300 0 0 1-1.500-1.100l-2-12.700a1.300 1.300 0 0 1 1-1.500z',
  letters: 'M8.700 4.500h11.800M14.600 4.500v14.800M3.500 10h6.800M6.900 10v9.300',
  schijven: 'M12 3.900c4.600 0 8.300 1.400 8.300 3.200s-3.700 3.200-8.300 3.200-8.300-1.400-8.300-3.200S7.400 3.900 12 3.900zM3.700 7.100v10c0 1.900 3.700 3.400 8.300 3.400s8.300-1.500 8.300-3.400v-10M3.700 12.100c0 1.900 3.700 3.400 8.300 3.400s8.300-1.500 8.300-3.400',
  bliksem: 'M13.900 1.900 5.300 11.700a.8.8 0 0 0 .6 1.300h3.900a1 1 0 0 1 1 1.200l-1 6.500a.6.600 0 0 0 1 .5l8.800-9.800a.8.8 0 0 0-.6-1.300h-3.300a1 1 0 0 1-1-1.200l.6-6.500a.8.8 0 0 0-1.400-.5z',
  kubus: 'M12 2.500l8.500 4.700v9.600L12 21.500l-8.500-4.700V7.200zM3.700 7.300 12 12l8.300-4.700M12 12v9.300',
  koffer: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', groei: 'M4 18l5-6 4 3 7-9M15 6h5v5', vlieg: 'M3 13l18-8-6 15-3.500-6zM11.500 14 21 5', halter: 'M7 7v10M17 7v10M4 10v4M20 10v4M7 12h10', munt: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15.500 9a4 4 0 1 0 0 6M7 11h6M7 13.500h5', huis: 'M10.800 2.700 4.200 7.500A2.900 2.900 0 0 0 3 9.900v8.600A1.700 1.700 0 0 0 4.700 20.200h3.200a1.500 1.500 0 0 0 1.500-1.500v-2.900a2 2 0 0 1 2-2h1.200a2 2 0 0 1 2 2v2.900a1.500 1.500 0 0 0 1.500 1.500h3.200a1.700 1.700 0 0 0 1.700-1.700V9.900a2.900 2.900 0 0 0-1.200-2.400L13.200 2.700a2 2 0 0 0-2.400 0z', raket: 'M12 3c4 3 5 7 4 12H8c-1-5 0-9 4-12M8 11l-3 4v3l3-2M16 11l3 4v3l-3-2M12 8v2M12 18v3', spruit: 'M12 21v-9M12 12C12 8 9 6 4 6c0 5 3 7 8 6M12 10c0-4 3-6 8-6 0 5-3 7-8 6', hart: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11', boek: 'M5 4h13v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11', ster: 'M12 4l2.500 5.200 5.500.8-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.500-.8z', lamp: 'M9 17h6M10 20h4M8 13a5.500 5.500 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4', mens: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20c1-4 4-5 7-5s6 1 7 5', map: 'M4 6h6l2 2h8v11H4z', kruis: 'M12 5v14M5 12h14', praat: 'M4 5h16v11H11l-4 4v-4H4z', zon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 3v2M12 19v2M3 12h2M19 12h2', camera: 'M4 7h4l2-2h4l2 2h4v12H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6' };
const PKL = ['#6799e3', '#c89230', '#5eb64e', '#e27842', '#9586e8', '#d86a68', '#53b596', '#ec5fa3', '#4b6bff', '#a3b1dd'];
const hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : PKL[0];
const pic = (x, k = '') => `<i class="pic ${k}" style="--pc:${hex(x?.kl)}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${PIC[x?.ic] || PIC.map}"/></svg></i>`;
const topV = id => { const x = S.projects[id]; return x?.top ? x : S.projects[x?.h]; };
const pnaam = id => `<span class="pnm">${topV(id) ? pic(topV(id), 'mini') : ''}${esc(S.projects[id].n)}</span>`;
const tops = () => Object.entries(S.projects).filter(e => e[1].top).map(([id, x]) => ({ id, ...x })).sort((a, b) => (a.o ?? 99) - (b.o ?? 99) || String(a.n).localeCompare(String(b.n)));
const subsV = id => projs().filter(x => (S.projects[x.h]?.top ? x.h : '') === id);
/* Bij welk project hoort dit? Eerst jouw keuze (taak: p, afspraak: meta/evp per naam), dan de herkenningswoorden (meta/evr: [[patroon, project], ...], laatste zonder patroon = de rest) */
let evR = [null, []];
const auto = t => { const l = arr(S.meta.evr?.l); if (evR[0] !== l) { if (JSON.stringify(evR[0]) !== JSON.stringify(l)) evR[1] = l.flatMap(([a, b]) => { try { return [[new RegExp(a || '', 'iu'), b]]; } catch { return []; } }); evR[0] = l; } return evR[1].find(([a, b]) => S.projects[b] && a.test(t))?.[1] || ''; };
const projI = x => S.projects[x.p] ? x.p : auto(x.t || ''), projE = e => { const k = (S.meta.evp || {})[e.t.trim().toLowerCase()]; return S.projects[k] ? k : auto(e.t); };
const pjV = id => topV(id) ? [' pj', ` style="--pc:${hex(topV(id).kl)}"`, `<span class="pji" role="img" aria-label="${esc(topV(id).n)}">${pic(topV(id), 'rij')}</span>`] : ['', '', ''];
const PSN = { nu: 'Nu', wacht: 'Wacht', claude: 'Bij Claude', later: 'Later' };
const prSel = (id, cur, leeg) => `<option value="">${leeg}</option>${[...tops(), { id: '', n: 'Overig' }].map(t => { const l = subsV(t.id); return l.length || t.id ? `<optgroup label="${esc(t.n)}">${t.id ? `<option value="${esc(t.id)}" ${cur === t.id ? 'selected' : ''}>${esc(t.n)}, algemeen</option>` : ''}${l.map(j => `<option value="${esc(j.id)}" ${cur === j.id ? 'selected' : ''}>${esc(j.n)}</option>`).join('')}</optgroup>` : ''; }).join('')}`;
const telD = x => x.tg && +x.tg.tot ? `${komma(+x.tg.nu || 0)}/${komma(+x.tg.tot)}${x.tg.e ? ' ' + esc(x.tg.e) : ''}` : '';
let pf = null;
const toonP = id => { pf = null; const h = S.projects[id]?.top ? id : S.projects[id]?.h || ''; openB['t_' + h] = true; openP = S.projects[id]?.top ? null : id; };
const projs = () => Object.entries(S.projects).filter(e => !e[1].top).map(([id, x]) => ({ id, ...x })).sort((a, b) => (a.o ?? 99) - (b.o ?? 99) || String(a.n).localeCompare(String(b.n)));
const steps = id => all().filter(x => x.p === id && !x.rep && !x.fq);
/* ---------- terugkerende doelen ----------
   Een doel met een ritme (veld fr: {n keer, per w of m, m minuten, d liefst op}) krijgt vanzelf momenten in de planning: deze week plus drie, of deze maand plus een.
   fp = tot en met welke periode er gepland is, fs = met welke instelling. Wat Koen weghaalt komt dus niet terug; wat hij verzet blijft staan. */
const frDuur = n => /\b(bel|app|mail|stuur|kaart)/i.test(n) ? 15 : /afspre|date|uitje|uit eten|bezoek|verras|samen/i.test(n) ? 120 : 30;
const frq = x => { if (x?.fr?.n) return { n: +x.fr.n, per: x.fr.per === 'm' ? 'm' : 'w', m: +x.fr.m || frDuur(x.n), d: arr(x.fr.d) };
  const e = x?.tg?.e || '', per = /\b(pw|p\/w|per week|wekelijks)\b/i.test(e) ? 'w' : /\b(pm|p\/m|per maand|maandelijks)\b/i.test(e) ? 'm' : ''; return per && +x.tg.tot ? { n: Math.min(per === 'w' ? 7 : 12, Math.round(+x.tg.tot)) || 1, per, m: frDuur(x.n), d: [] } : null; };
const frPer = (per, d) => per === 'w' ? mon(d) : d.slice(0, 7), frNa = (per, k, n = 1) => per === 'w' ? add(k, 7 * n) : mPlus(k, n), frEind = (per, k) => per === 'w' ? add(k, 6) : add(mPlus(k, 1) + '-01', -1), frBeg = (per, k) => per === 'w' ? k : k + '-01';
const frIn = (x, f, k = frPer(f.per, today())) => all().filter(i => i.p === x.id && !i.rep && (i.done ? i.dd >= frBeg(f.per, k) && i.dd <= frEind(f.per, k) : i.fq && i.d >= frBeg(f.per, k) && i.d <= frEind(f.per, k)));
const frKlaar = (x, f) => frIn(x, f).filter(i => i.done).length, frOpen = x => all().filter(i => i.fq && i.p === x.id && !i.done && i.d >= today()).sort(byDate);
const frZin = f => `${f.n} per ${f.per === 'w' ? 'week' : 'maand'}`;
const frWeg = id => frOpen({ id }).filter(i => !arr(i.mv).length).forEach(i => put('items', i.id, null));
function frPlan(x) {
  const f = frq(x), t = today(); if (!f || (x.s || 'later') !== 'nu') { if (x.fs) { frWeg(x.id); const { fs, fp, ...o } = S.projects[x.id]; put('projects', x.id, o); } return; }
  const fs = [f.n, f.per, f.m, f.d.join('')].join('|'), nu = frPer(f.per, t), tot = frNa(f.per, nu, f.per === 'w' ? 3 : 1), nieuw = x.fs !== fs; if (nieuw) frWeg(x.id); if (!nieuw && (x.fp || '') >= tot) return;
  for (let k = nieuw || !x.fp || x.fp < nu ? (x.fp && !nieuw ? (frNa(f.per, x.fp) > nu ? frNa(f.per, x.fp) : nu) : nu) : frNa(f.per, x.fp); k <= tot; k = frNa(f.per, k)) {
    const b = frBeg(f.per, k), dg = diff(b, frEind(f.per, k)) + 1, had0 = frIn(x, f, k), had = had0.length, bezet = new Set(had0.map(i => i.done ? i.dd : i.d));
    for (let i = had; i < f.n; i++) {
      const van0 = add(b, Math.floor(i * dg / f.n)), eind = add(b, Math.floor((i + 1) * dg / f.n) - 1), van = van0 < t ? t : van0;
      if (eind < t || van > van0 && diff(van, eind) + 1 < diff(van0, eind) / 3 || x.by && van > x.by) continue;
      const lang = f.m > 60, L0 = plekken({ m: f.m, tm: lang && !/\b(date|verras\w*|uit eten)\b/i.test(x.n) ? null : '19:30' }, [], van, diff(van, eind)).filter(p => !p.w && !bezet.has(p.d) && (!lang || p.s >= 600)), L1 = lang ? L0.filter(p => p.d >= add(t, 7)) : L0, L = L1.length ? L1 : L0, w = p => (f.d.length ? f.d.includes(dow(p.d)) ? 0 : 1e4 : lang && isWerk(p.d) ? 1e3 : 0) + (/-12-(24|31)$/.test(p.d) ? 200 : 0) + p.k, p = L.sort((a, c) => w(a) - w(c))[0];
      let id, j = i; do id = `f_${x.id}_${k.replace(/-/g, '')}_${j++}`; while (S.items[id]);
      const bel = /\b(bel|bellen)\b/i.test(x.n);
      put('items', id, { t: x.n.slice(0, 60), why: x.b || `Je doel is ${frZin(f)}.`, sp: bel ? [{ t: 'Kies wie je belt' }, { t: 'Bel en vink daarna af' }] : lang ? [{ t: 'Spreek af met wie, waar en hoe laat' }, { t: 'Doe het en vink daarna af' }] : [{ t: 'Doe het en vink daarna af' }], kl: 'Je hebt het gedaan. Dan telt het mee voor je doel.', d: p?.d || eind, tm: p?.tm || null, m: f.m, p: x.id, fq: k, rep: null, done: false, c: Date.now() });
    }
  }
  put('projects', x.id, { ...S.projects[x.id], fs, fp: tot });
}
let frS = '';
const frRun = () => { if (!ready) return; const l = projs(), q = today() + JSON.stringify(l.map(x => [x.id, x.s, frq(x), x.fs, x.fp])); if (q === frS) return; frS = q; let n = 0; const voor = Object.keys(S.items).length; for (const x of l) frPlan(x); n = Object.keys(S.items).length - voor; frS = today() + JSON.stringify(projs().map(x => [x.id, x.s, frq(x), x.fs, x.fp])); if (n) draw(); };
const byDate = (a, b) => (a.d || '9999').localeCompare(b.d || '9999') || cmp(a, b);
/* Op iPhone en iPad openen Gmail- en WhatsApp-links meteen de app zelf. Werkt dat niet, dan biedt de melding de webversie aan */
const IOS = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const appU = u => {
  if (/^https:\/\/mail\.google\.com\//.test(u)) return 'googlegmail://'; // een link naar één gesprek bestaat niet voor de iPhone-app
  const w = u.match(/^https:\/\/wa\.me\/(\d+)(?:\?text=(.*))?$/); return w ? `whatsapp://send?phone=${w[1]}${w[2] ? '&text=' + w[2] : ''}` : '';
};
if (IOS) document.addEventListener('click', ev => {
  const l = ev.target.closest?.('a[href^="https://"]:not(.web)'), a = l && appU(l.href); if (!a) return; ev.preventDefault();
  let weg = false; const m = () => { weg = true; }; document.addEventListener('visibilitychange', m, { once: true }); addEventListener('pagehide', m, { once: true });
  location.href = a;
  setTimeout(() => { document.removeEventListener('visibilitychange', m); removeEventListener('pagehide', m); if (weg || document.hidden) return; toast('App niet geopend?'); clearTimeout(tt); const b = document.createElement('a'); b.className = 'web'; b.href = l.href; b.target = '_blank'; b.rel = 'noopener'; b.textContent = 'Open op het web'; $('#toast').append(b); tt = setTimeout(() => { $('#toast').style.display = 'none'; }, 8000); }, 3000);
});
const safe = u => /^https:\/\/\S+$/.test(u || '') ? u : '';
let openP = null;
function projCard(x) {
  const fr = frq(x), st = steps(x.id), op = [...st.filter(i => !i.done), ...(fr ? frOpen(x) : [])].sort(byDate), full = openP === x.id, nu = x.s === 'nu', dn = st.filter(i => i.done).length, k = esc(x.id), nx = op[0];
  const line = x.s === 'claude' && x.cl ? 'Claude ' + x.cl : nx ? `${nx.d ? nice(nx.d) + ': ' : ''}${nx.t}` : x.st || x.goal || '';
  return `<section class="card proj ${full ? 'open' : ''}" id="p_${k}"><button class="ph" id="pm_${k}" data-a="pmore" data-id="${k}" aria-expanded="${full}"><span><b>${esc(x.n)}</b>${!full && !nu && line ? `<small>${esc(line)}</small>` : ''}</span><span class="pst ${esc(x.s || 'later')}">${PSN[x.s] || 'Later'}</span>${st.length ? `<em>${dn}/${st.length}</em>` : ''}${CHEV}</button>
  ${full ? `<div class="row pac"><button class="btn wi" data-a="new" data-d="" data-p="${k}">${ico('plus')}Stap</button><button class="btn ibt" data-a="pedit" data-id="${k}" aria-label="Aanpassen">${ico('pen')}</button>${safe(x.u) ? `<a class="btn ibt" href="${esc(safe(x.u))}" target="_blank" rel="noopener" aria-label="Open document">${ico('doc')}</a>` : ''}</div>` : ''}
  ${st.length && (nu || full) ? `<div class="bar thin"><i style="width:${dn / st.length * 100}%"></i></div>` : ''}${full ? `${x.goal ? `<p><span class="mut">Doel</span><br>${esc(x.goal)}${x.by ? ` <span class="mut">Uiterlijk ${nice(x.by)}.</span>` : ''}${fr ? `<br><b>${frZin(fr)}, ${frKlaar(x, fr)} gedaan</b>` : telD(x) ? `<br><b>${telD(x)}</b>` : ''}</p>` : ''}${x.st ? `<p><span class="mut">Stand van zaken</span><br>${esc(x.st)}</p>` : ''}${x.cl ? `<p class="cl"><b>Claude</b> ${esc(x.cl)}</p>` : ''}` : ''}
  ${(full ? op : nu ? op.slice(0, 1) : []).length ? `<ul>${(full ? op : op.slice(0, 1)).map(i => itemRow(i, '', true)).join('')}</ul>` : nu && !op.length ? '<p class="warn">Geen volgende stap. Voeg er een toe of zet het project op Later.</p>' : ''}</section>`;
}
const steps0 = id => subsV(id).flatMap(x => steps(x.id)).concat(id ? steps(id) : []);
const id0 = x => { const l = x.id ? steps(x.id).filter(i => !i.done).sort(byDate) : []; return l.length ? `<ul>${l.map(i => itemRow(i, '', true)).join('')}</ul>` : ''; };
function topCard(x, l) {
  const st = steps0(x.id), op = st.filter(i => !i.done).sort(byDate), k = esc(x.id), full = !!(pf || openB['t_' + x.id]), nx = op[0], ov = !x.id;
  const line = nx ? `${nx.d ? nice(nx.d) + ': ' : ''}${nx.t}` : l.length ? l.map(y => y.n).join(', ') : 'Nog geen doel';
  return `<section class="card topc ${full ? 'open' : ''}" id="t_${k}" style="--pc:${hex(x.kl)}"><button class="ph" id="tm_${k}" data-a="topen" data-id="${k}" aria-expanded="${full}">${pic(x)}<span><b>${esc(x.n)}${(w => w.k ? `<i class="wlc">${esc(wn(w.k))} ${w.v}</i>` : '')(x.id ? wielP(x) : {})}</b>${full ? '' : `<small>${esc(line)}</small>`}</span>${op.length ? `<em aria-label="${op.length} open">${op.length}</em>` : ''}${CHEV}</button>
  ${full ? `${ov ? '' : `<div class="row pac"><button class="btn wi" data-a="dnew" data-id="${k}">${ico('plus')}Doel</button><button class="btn ibt" data-a="pedit" data-id="${k}" aria-label="Titel, icoon en kleur aanpassen">${ico('pen')}</button>${safe(x.ch) ? `<a class="btn ibt" href="${esc(safe(x.ch))}" target="_blank" rel="noopener" aria-label="Open chat">${ico('chat')}</a>` : ''}</div>`}<div class="pg">${id0(x)}${l.map(projCard).join('') || '<p class="mut">Nog geen subproject of doel.</p>'}</div>` : ''}</section>`;
}
/* volgorde in Projecten: het laagste cijfer in het levenswiel eerst. Een project telt mee voor de gebieden van zijn doelen (veld lg) en zijn eigen lg; bij gelijke stand het laagste gemiddelde, daarna de eigen volgorde */
const wielP = x => { const w = S.meta.wheel || {}, l = [...new Set([x.lg, ...subsV(x.id).map(y => y.lg)])].filter(k => w[k]).map(k => [k, w[k]]).sort((a, b) => a[1] - b[1]); return l.length ? { k: l[0][0], v: l[0][1], g: l.reduce((a, q) => a + q[1], 0) / l.length } : { v: 99, g: 99 }; };
const opWiel = l => l.map(x => [x, wielP(x)]).sort(([, a], [, b]) => a.v - b.v || a.g - b.g).map(q => q[0]);
function vProj() {
  const t = today(), ps = projs(), wk = all().filter(x => x.p && !x.rep && !x.done && x.d && x.d <= add(t, 6)), min = wk.reduce((a, x) => a + (+x.m || 0), 0), ok = x => !pf || (x.s || 'later') === pf, nuT = [...new Set(ps.filter(x => x.s === 'nu').map(x => x.h || x.id))].length;
  const gr = PS.map(([k, , h]) => [k, h, ps.filter(x => (x.s || 'later') === k).length]).filter(g => g[2]), L = [...opWiel(tops()), { id: '', n: 'Overig', o: 999 }].map(x => [x, subsV(x.id).filter(ok)]).filter(([x, l]) => l.length || x.id && !pf);
  return `<div class="hero sub nav"><h1>Projecten</h1><button class="btn" data-a="tnew" aria-label="Nieuw project">${ico('plus')}</button></div>
  <div class="strips one">${gr.length ? `<div class="tls pt" role="group" aria-label="Filter op status" style="--n:${gr.length}">${gr.map(([k, , n]) => `<button class="tl" id="gf_${k}" data-a="gogrp" data-k="${k}" aria-pressed="${pf === k}"><b class="num">${n}</b><small>${PSN[k]}</small></button>`).join('')}</div>` : ''}<p>${pf ? `Alleen ${PSN[pf]}: ${PS.find(x => x[0] === pf)[2]}.` : `Komende 7 dagen: <b>${wk.length} ${wk.length === 1 ? 'stap' : 'stappen'}</b>${min ? `, samen ongeveer <b>${min < 90 ? min + ' minuten' : (min / 60).toFixed(1).replace('.', ',') + ' uur'}</b>` : ''}.`}</p>${nuT > 4 ? `<p class="warn">In ${nuT} projecten tegelijk bezig is te veel.</p>${foldB('plat', 'Kies wat kan wachten')}${openB.plat ? `<ul class="rbl">${ps.filter(x => x.s === 'nu').map(x => `<li><span>${esc(x.n)}<small class="mut">${cnt(steps(x.id).filter(i => !i.done).length, 'stap', 'stappen')} open</small></span><button class="btn wi" id="pl_${esc(x.id)}" data-a="plater" data-id="${esc(x.id)}" aria-label="Zet op Later">${ico('later')}Later</button></li>`).join('')}</ul>` : ''}` : ''}</div>
  ${!pf && S.meta.wheel ? '<p class="mut wlu">Bovenaan staat wat volgens je levenswiel de meeste aandacht vraagt.</p>' : ''}<div class="pg tpg">${L.map(([x, l]) => topCard(x, l)).join('') || '<section class="card"><p class="mut">Nog geen projecten.</p></section>'}</div>`;
}
/* Doelen per project op de pagina Doelen: tik op een doel om het in te vullen of te wijzigen */
/* Alle doelen: elk doel staat onder het levensgebied waarvoor het meetelt, het laagste cijfer eerst. De vaste doelen (trainen, rust, beleggen) staan ertussen */
let df = { p: '', t: 'alles' };
const DPT = [['alles', 'Alles'], ['week', 'Week'], ['maand', 'Maand'], ['kwart', 'Kwartaal'], ['jaar', 'Jaar']];
const dTot = k => { const t = today(); return k === 'week' ? add(t, 6) : k === 'maand' ? add(t, 30) : k === 'kwart' ? add(t, 91) : k === 'jaar' ? (t.slice(0, 4) < '2027' ? '2027' : t.slice(0, 4)) + '-12-31' : ''; };
/* Een doel hoort bij een periode als er dan een stap staat, een uiterste datum valt of een vast ritme loopt */
const dStap = (x, tot) => steps(x.id).filter(i => !i.done && i.d && (!tot || i.d <= tot)).sort((a, b) => (a.d + (a.tm || '99')).localeCompare(b.d + (b.tm || '99')));
const dIn = (x, k, tot) => k === 'alles' || (frq(x) ? frq(x).per === 'w' || k !== 'week' || frOpen(x).some(i => i.d <= tot) : false) || !!dStap(x, tot).length || !!x.by && x.by <= tot || all().some(i => i.p === x.id && i.rep);
/* periode als kalenderblad met het aantal dagen erin; status als icoon, het woord staat in het geopende doel */
const DTI = { week: '7', maand: '30', kwart: '90', jaar: '365' }, dti = k => k === 'alles' ? ico('lijst') : `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.500h12A1.500 1.500 0 0 1 19.500 7v11a1.500 1.500 0 0 1-1.500 1.500H6A1.500 1.500 0 0 1 4.500 18V7A1.500 1.500 0 0 1 6 5.500ZM8.500 3.500v3M15.500 3.500v3"/><text x="12" y="${k === 'jaar' ? 15.800 : 16.500}" text-anchor="middle" font-size="${k === 'jaar' ? 7 : 9}" font-weight="700" fill="currentColor" stroke="none">${DTI[k]}</text></svg>`;
const PSI = { nu: 'nu', wacht: 'zand', claude: 'ster', later: 'later' }, psi = s => `<i class="psi ${esc(s || 'later')}" role="img" aria-label="${PSN[s] || 'Later'}">${ico(PSI[s] || 'later')}</i>`;
function doelen(vast) {
  const t = today(), tot = dTot(df.t), v = wheel(), bs = S.meta.basis || {}, ps = projs(), met = ps.filter(x => x.b), vrij = df.p === '' && df.t === 'alles';
  const stapT = x => `<span class="step open rbs"><button id="tg_${esc(x.id)}m" data-a="tgp" data-id="${esc(x.id)}" data-v="-1" aria-label="Eén minder" ${+x.tg.nu > 0 ? '' : 'disabled'}>−</button><button id="tg_${esc(x.id)}p" data-a="tgp" data-id="${esc(x.id)}" data-v="1" aria-label="Eén meer">+</button></span>`;
  const rij = (id, pc, n, sub, st, f, open, x = '') => `<li id="${x || 'dg_' + esc(id)}"${open ? ' class="op1"' : ''}><button class="dgr" id="dd_${esc(id)}" data-a="dlo" data-id="${esc(id)}" aria-expanded="${!!open}">${pc}<span><b>${esc(n)}</b><small>${sub}</small></span>${st}${CHEV}</button>${f == null ? '' : `<div class="bar thin"><i style="width:${Math.min(1, f) * 100}%"></i></div>`}${open || ''}</li>`;
  /* zelfde opbouw als trainen en rust: ritme met plus en min, stand van deze periode, balk en daaronder de geplande momenten */
  const ritme = (x, f) => { const n = frKlaar(x, f), op = frOpen(x), hier = frIn(x, f).filter(i => !i.done && i.d >= t).length, o = openB.dl === x.id, dz = f.per === 'w' ? 'deze week' : 'deze maand';
    return rij(x.id, pic(topV(x.id), 'rij'), x.n, `${frZin(f)}, ${dz} ${n}`, x.s === 'nu' ? '' : psi(x.s), n / f.n, o && `<div class="dgo dgk"><div class="dlv"><span>${frZin(f)}</span>${stapB('frs" data-id="' + esc(x.id), 'fr_' + esc(x.id), 1, 1, f.n, 'Aantal keer')}</div><div class="row sp"><p class="num big">${n}<small> van ${f.n} ${dz}</small></p>${n >= f.n ? koers(1, 'Gehaald') : x.s !== 'nu' ? koers(0, 'Gepauzeerd') : n + hier >= f.n ? koers(1, 'Op koers') : koers(0, `${f.n - n - hier} niet gepland`)}</div><div class="bar thin"><i style="width:${Math.min(1, n / f.n) * 100}%"></i></div>${op.length ? `<ul class="dgs">${op.slice(0, 4).map(i => `<li class="mck">${ckT('d', i.id)}<button data-a="edit" data-id="${esc(i.id)}" data-d="${esc(i.d)}"><span>${nice(i.d)}${i.tm ? ' ' + i.tm : ''}<small>${i.m} min, in je agenda</small></span>${ico('verder')}</button></li>`).join('')}</ul>` : ''}<div class="row"><button class="btn p ibt" id="fd_${esc(x.id)}" data-a="frd" data-id="${esc(x.id)}" aria-label="Vandaag gedaan">${ico('klaar')}</button><button class="btn ibt" id="dp_${esc(x.id)}" data-a="lgo" data-id="${esc(x.id)}" aria-label="Naar project">${ico('ga')}</button><button class="btn ibt" id="dw_${esc(x.id)}" data-a="pedit" data-id="${esc(x.id)}" aria-label="Wijzig doel">${ico('pen')}</button></div></div>`); };
  const proj = x => { const fr = frq(x); if (fr) return ritme(x, fr); const st = steps(x.id), dn = st.filter(i => i.done).length, tel = telD(x), op = dStap(x, tot), f = tel ? (+x.tg.nu || 0) / x.tg.tot : st.length ? dn / st.length : null, o = openB.dl === x.id;
    const sub = [df.t !== 'alles' && op.length ? `${cnt(op.length, 'stap', 'stappen')}, eerst ${nice(op[0].d)}` : tel || (st.length ? `${dn} van ${cnt(st.length, 'stap', 'stappen')} klaar` : 'nog geen stappen'), x.by && `uiterlijk ${nice(x.by)}`].filter(Boolean).join(', ');
    const zon = st.filter(i => !i.done && !i.d), stp = [...op, ...(tot ? [] : zon)];
    return rij(x.id, pic(topV(x.id), 'rij'), x.n, sub, psi(x.s), f, o && `<div class="dgo"><p class="dgst">${psi(x.s)}${PSN[x.s] || 'Later'}</p>${x.goal ? `<p><b>Klaar als</b> ${esc(x.goal)}</p>` : '<p class="mut">Vul in wanneer dit klaar is.</p>'}${x.st ? `<p class="mut">${esc(x.st)}</p>` : ''}${tel ? `<div class="dlv"><span>${tel}</span>${stapT(x)}</div>` : ''}${stp.length ? `<ul class="dgs">${stp.slice(0, 5).map(i => `<li class="mck">${ckT('d', i.id)}<button data-a="edit" data-id="${esc(i.id)}" data-d="${esc(i.d || '')}"><span>${esc(i.t)}<small>${i.d ? nice(i.d) + (i.tm ? ' ' + i.tm : '') : 'zonder datum'}</small></span>${ico('verder')}</button></li>`).join('')}</ul>` : ''}<div class="row"><button class="btn ibt" id="dp_${esc(x.id)}" data-a="lgo" data-id="${esc(x.id)}" aria-label="Naar project">${ico('ga')}</button><button class="btn ibt" id="dw_${esc(x.id)}" data-a="pedit" data-id="${esc(x.id)}" aria-label="Wijzig doel">${ico('pen')}</button></div></div>`); };
  const L = [...ps.filter(x => dIn(x, df.t, tot)).map(x => ({ lg: x.lg || '', h: S.projects[x.h]?.top ? x.h : '', html: () => proj(x) })), ...vast.filter(x => x.in(df.t, tot)).map(x => ({ lg: x.lg, h: x.h, html: () => rij(x.id, x.pic, x.n, x.sub, '', x.f, openB.dl === x.id && `<div class="dgo dgk">${x.body}</div>`, x.anker) }))].filter(x => !df.p || x.h === (df.p === '-' ? '' : df.p));
  const G = [...WH.map((k, i) => [k, v[i]]).sort((a, b) => (a[1] ?? 99) - (b[1] ?? 99)), ['', null]].map(([k, c]) => [k, c, L.filter(x => x.lg === k)]).filter(([k, , l]) => l.length || k && vrij);
  const tl = tops(), tp = tl.find(x => x.id === df.p), nm = df.p === '-' ? 'Zonder project' : tp?.n, fo = !!openB.flt, nf = (df.p ? 1 : 0) + (df.t !== 'alles' ? 1 : 0);
  const kn = (id, v, a, on, ic, n) => `<button class="fk" id="${id}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${on}">${ic}<small>${esc(n)}</small></button>`, chip = (id, w, ic, n) => `<button class="fc" id="${id}" data-a="dfx" data-v="${w}" aria-label="Haal filter ${esc(n)} weg">${ic}<span>${esc(n)}</span>${ico('sluit')}</button>`;
  return `<div class="dfl" id="dpp"><div class="jkop"><p>${cnt(L.length, 'doel', 'doelen')}${tot ? ` t/m ${nice(tot)}${df.t === 'jaar' ? ' ' + tot.slice(0, 4) : ''}` : ''}</p><button class="btn ibt flb${nf ? ' aan' : ''}" id="flt" data-a="fold" data-k="flt" aria-expanded="${fo}" aria-label="Filter${nf ? `, ${nf} actief` : ''}">${ico('filter')}</button></div>
  ${fo ? `<section class="card flp" aria-label="Filter"><div class="fg" role="group" aria-label="Tijd">${DPT.map(([k, n]) => kn('dt_' + k, k, 'dft', df.t === k, dti(k), n)).join('')}</div><div class="fg pj4" role="group" aria-label="Project">${kn('dp_alle', '', 'dfp', !df.p, ico('lijst'), 'Alles')}${tl.map(x => kn('dp_' + esc(x.id), x.id, 'dfp', df.p === x.id, pic(x, 'rij'), x.n)).join('')}${ps.some(x => !S.projects[x.h]?.top) || df.p === '-' ? kn('dp_los', '-', 'dfp', df.p === '-', ico('los'), 'Overig') : ''}</div></section>`
    : nf ? `<div class="fcs">${df.t !== 'alles' ? chip('fx_t', 't', dti(df.t), DPT.find(x => x[0] === df.t)[1]) : ''}${df.p ? chip('fx_p', 'p', tp ? pic(tp, 'rij') : ico('los'), nm) : ''}</div>` : ''}</div>
  ${G.length ? `<div class="dgl">${G.map(([k, c, l]) => `<section class="card dga"><header><h2>${k ? esc(wn(k)) : 'Zonder levensgebied'}</h2>${k && c ? `<span class="dgc" aria-label="Cijfer ${c}">${c}</span>` : ''}</header>${l.length ? `<ul>${l.map(x => x.html()).join('')}</ul>` : `<button class="dgn" id="dn_${k}" data-a="dnew" data-id="${esc(arr((S.meta.wact || {})[k])[0]?.p || '')}" data-lg="${k}" aria-label="Nieuw doel voor ${esc(wn(k))}"><span>Nog geen doel</span><i class="dgp" aria-hidden="true">${ico('plus')}</i></button>`}</section>`).join('')}</div>` : `<section class="card dga leeg"><p>Geen doelen in deze selectie.</p><button class="btn ibt" id="dfx" data-a="dfx" aria-label="Haal filters weg">${ico('sluit')}</button></section>`}
  ${Object.keys(bs).length || met.length ? `${foldB('basis', 'Waar komen deze doelen vandaan?')}${openB.basis ? `<section class="card" id="bss"><ul class="bsl">${[...Object.values(bs).map(v => [v[0], v[1]]), ...met.map(x => [x.n, x.b])].map(([a, b]) => `<li><b>${esc(a)}</b><small>${esc(b)}</small></li>`).join('')}</ul></section>` : ''}` : ''}`;
}
const kies = e => { for (const k of e.parentNode.children) k.setAttribute('aria-pressed', k === e); };
function openProj(id, h, top, lg) {
  const x = id ? S.projects[id] : { s: 'nu', h, lg }; if (!x) return; ed = { lg, pid: id, s: x.s || 'later', top: top || x.top, ic: x.ic || 'map', kl: hex(x.kl) }; const tl = tops(), fr0 = frq(x); ed.fp = fr0?.per || ''; ed.fd = [...arr(fr0?.d)];
  const knop = '</form>', kopj = t => kop(t, 'psave', id ? [['pdel', 'weg', 'Verwijder']] : []).replace('e_ok', 'j_ok') + '<p class="mut cerr" id="j_f" role="status"></p>';
  $('#dlg').innerHTML = ed.top ? `<form method="dialog">${kopj(id ? 'Project aanpassen' : 'Nieuw project')}<label>Titel<input type="text" id="j_n" value="${esc(x.n)}" autocomplete="off"></label><span class="mut">Icoon</span><div class="tog pig" role="group" aria-label="Icoon">${Object.entries(PIC).map(([k, d]) => `<button type="button" data-a="pic" data-n="${k}" aria-label="${k}" aria-pressed="${ed.ic === k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`).join('')}</div><span class="mut">Kleur</span><div class="pkg" role="group" aria-label="Kleur">${[...new Set([...PKL, ed.kl])].map((c, i) => `<button type="button" data-a="pkl" data-n="${c}" style="--pc:${c}" aria-label="Kleur ${i + 1}" aria-pressed="${ed.kl === c}"></button>`).join('')}</div>${knop}`
    : `<form method="dialog">${kopj(id ? 'Doel aanpassen' : 'Nieuw doel')}<label>Naam<input type="text" id="j_n" value="${esc(x.n)}" placeholder="Kort, bijvoorbeeld Halve marathon" autocomplete="off"></label><label>Doel: klaar als<textarea id="j_g" rows="2" placeholder="Waaraan zie je dat het gelukt is?">${esc(x.goal)}</textarea></label>
    <label>Hoort bij project<select id="j_h"><option value="">Geen project</option>${tl.map(t => `<option value="${esc(t.id)}" ${x.h === t.id ? 'selected' : ''}>${esc(t.n)}</option>`).join('')}</select></label><label>Telt mee voor levensgebied<select id="j_lg"><option value="">Geen</option>${WH.map(k => `<option value="${k}" ${x.lg === k ? 'selected' : ''}>${esc(wn(k))}</option>`).join('')}</select></label><label>Uiterste datum, mag leeg<input type="date" id="j_d" value="${esc(x.by || '')}"></label>
    <span class="mut">Hoe vaak</span><div class="tog p3" role="group" aria-label="Hoe vaak">${[['', 'Eenmalig'], ['w', 'Per week'], ['m', 'Per maand']].map(([k, n]) => `<button type="button" id="j_p${k}" data-a="frp" data-n="${k}" aria-pressed="${ed.fp === k}">${n}</button>`).join('')}</div>
    <div id="j_rit" ${ed.fp ? '' : 'hidden'}><div class="two"><label>Aantal keer<input type="number" id="j_fn" min="1" max="12" inputmode="numeric" value="${fr0?.n || 1}"></label><label>Minuten per keer<input type="number" id="j_fm" min="5" max="480" step="5" inputmode="numeric" value="${fr0?.m || ''}" placeholder="vanzelf"></label></div><span class="mut">Liefst op, mag leeg</span>${tog(ed.fd, 'fd')}<p class="mut">Ik zet de momenten vanzelf in je agenda.</p></div>
    <div id="j_een" ${ed.fp ? 'hidden' : ''}><span class="mut">Meetbaar maken, mag leeg</span><div class="mtg"><label>Nu<input type="text" inputmode="decimal" id="j_nu" value="${esc(!fr0 && x.tg ? komma(+x.tg.nu || 0) : '')}" placeholder="0"></label><label>Doel<input type="text" inputmode="decimal" id="j_t" value="${esc(!fr0 && x.tg ? komma(+x.tg.tot) : '')}" placeholder="12"></label><label>Eenheid<input type="text" id="j_e" value="${esc(fr0 ? '' : x.tg?.e)}" placeholder="boeken" maxlength="12"></label></div></div>
    <label>Waarom of op basis waarvan<textarea id="j_b" rows="2">${esc(x.b)}</textarea></label><label>Stand van zaken<textarea id="j_s" rows="2">${esc(x.st)}</textarea></label><span class="mut">Status</span><div class="tog p4">${PS.map(([k, n]) => `<button type="button" data-a="pstat" data-n="${k}" aria-pressed="${ed.s === k}">${n}</button>`).join('')}</div>${knop}`;
  openDlg(1);
}

const WH = ['Lichaam','Rust','Geld','Werk','Relatie','Gezin','Familie','Vrienden','Plezier','Groei'];
/* gebied zonder cijfer is null, nooit een verzonnen 5. Eigen namen staan in meta.whn; de sleutel blijft gelijk, zodat de geschiedenis klopt */
const wheel = () => { const w = S.meta.wheel || {}; return WH.map(k => w[k] || null); };
const wn = k => (S.meta.whn || {})[k] || k;
const wLees = () => Object.fromEntries(WH.map((k, i) => [k, $('#w' + i)]).filter(([, e]) => e.dataset.z).map(([k, e]) => [k, +e.value]));
const wVol = v => WH.map(k => v[k] || null);
function radar(v, oud, id = 'radar') {
  const pt = (i, r) => { const a = i / WH.length * Math.PI * 2 - Math.PI / 2; return [150 + Math.cos(a) * r, 130 + Math.sin(a) * r]; }, poly = f => WH.map((_, i) => f(i) == null ? '' : pt(i, f(i)).map(n => n.toFixed(1)).join()).filter(Boolean).join(' '), x9 = a => a == null ? null : a * 9;
  return `<svg id="${id}" viewBox="-28 0 356 260" role="img" aria-label="Levenswiel">${[5,10].map(n => `<polygon points="${poly(() => n * 9)}" fill="none" stroke="#3f66ff73"/>`).join('')}${oud ? `<polygon points="${poly(i => x9(oud[i]))}" fill="none" stroke="#8ea6ff" stroke-width="2" stroke-dasharray="4 4" stroke-linejoin="round"/>` : ''}<polygon points="${poly(i => x9(v[i]))}" fill="#3f66ff40" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>${v.map((n, i) => { if (n == null) return ''; const [x, y] = pt(i, n * 9); return `<circle cx="${x}" cy="${y}" r="3.500" fill="#ffffff"/>`; }).join('')}${WH.map((k, i) => { const [x, y] = pt(i, 108); return `<text x="${x}" y="${y + 4}" fill="#dddddd" font-size="13" text-anchor="${Math.abs(x - 150) < 5 ? 'middle' : x > 150 ? 'start' : 'end'}">${esc(wn(k).length > 10 ? wn(k).slice(0, 9) + '…' : wn(k))}</text>`; }).join('')}</svg>`;
}
/* ---------- doelen: kijkt vooruit ---------- */
const rustD = () => S.meta.profile?.hg || 5, rustWk = m => { const h = P().habits[0]; return h ? reeks(m, add(m, 6)).filter(d => (day(d).h || {})[h.id]).length : 0; };
/* Een voorstel komt pas na twee hele weken onder het doel, en daarna twee weken niet meer */
const missen = () => { const t = today(), a = add(mon(t), -14), b = add(mon(t), -7), q = [], g = S.meta.gh || {}, vrij = k => !g[k] || diff(g[k], t) >= 14, h = P().habits[0];
  if (a >= JW1 && vrij('tr') && doelWk(b) === P().train && trainWk(a) < doelWk(a) && trainWk(b) < doelWk(b)) q.push(['tr', 'trainen', trainWk(a), trainWk(b), P().train]);
  if (h && a >= mon(add(eerste(), 6)) && vrij('ru') && rustWk(a) < rustD() && rustWk(b) < rustD()) q.push(['ru', shortN(h.n), rustWk(a), rustWk(b), rustD()]); return q; };
const misKaart = n => missen().slice(0, n).map(([k, n, x, y, d]) => `<section class="card note" id="mis_${k}"><h2>Twee weken onder je doel</h2><p>${esc(n[0].toUpperCase() + n.slice(1))}: ${x} en ${y} keer, je doel is ${d} per week.${d > 1 ? ' Een lager doel dat je haalt, werkt beter dan een hoog doel dat je mist.' : ' Plan een vast moment in.'}</p><div class="row">${d > 1 ? `<button class="btn p" data-a="mis" data-k="${k}" data-v="${d - 1}">Naar ${d - 1} per week</button>` : ''}<button class="btn" data-a="mis" data-k="${k}" data-v="0">Houden</button></div></section>`).join('');
const stapB = (a, id, min, plus, n, naam) => `<span class="step open rbs"><button type="button" id="${id}m" data-a="${a}" data-v="${-plus}" aria-label="${naam} lager" ${n <= min ? 'disabled' : ''}>−</button><button type="button" id="${id}p" data-a="${a}" data-v="${plus}" aria-label="${naam} hoger">+</button></span>`;
const koers = (ok, x) => `<span class="rbk ${ok ? 'ok' : ''}">${ok ? TICK : ''}${x}</span>`;
function maandcheck(t) {
  const k = t.slice(0, 7), m = +k.slice(5) - 1, gd = (S.meta.mc || {})[k], vlg = mPlus(k, 1) + '-01';
  if (k < '2027-01') return '<p class="mut rbt">Eerste maandcheck: vr 1 jan. Hier pas je je doelen aan.</p>';
  if (gd) return `<p class="rbt ok">${TICK}Maandcheck ${ML[m]} gedaan op ${nice(gd)}. Volgende: ${nice(vlg)}.</p>`;
  const rij = (ok, n, x) => `<li><span class="mcs ${ok ? 'ok' : ''}">${ok ? TICK : '<i class="rgo" aria-label="nog open"></i>'}<span>${n}</span></span>${x}</li>`, knop = (l, d) => `<button class="btn ibt" data-a="look" data-q="${d}" aria-label="${l}">${ico('ga')}</button>`;
  return `<section class="card" id="mck"><header><h2>Maandcheck ${ML[m]}</h2><span class="mut">ongeveer ${m % 3 ? 5 : 15} min</span></header><ul class="rbl">${rij((S.meta.invest || {})[k], 'Inleg afvinken', knop('Naar inleg', '#m' + m))}${rij((S.meta.whl || {})[k], 'Levenswiel bijwerken', knop('Naar wiel', '#wielk'))}${rij(!!S.items[(S.meta.wf || {})[k]?.id], 'Eén gebied kiezen, één actie plannen', knop(S.items[(S.meta.wf || {})[k]?.id] ? 'Bekijk' : 'Kies', '#wfk'))}${rij(false, 'Doelen: houden, lager of hoger', knop('Bekijk', '#dl_tr'))}${m % 3 ? '' : rij(false, 'Kwartaal: loop je projecten langs', `<a class="btn ibt" href="#projecten" aria-label="Naar projecten">${ico('ga')}</a>`)}</ul><button class="btn p wi" id="mckb" data-a="mck">${ico('klaar')}Maandcheck klaar</button></section>`;
}
/* ---------- van levenswiel naar actie ----------
   Eén gebied per maand, één actie in de planning. De acties staan in de gegevens (meta.wact), niet in de code. Vóór 2027 kies je alvast voor januari. */
const wfK = () => { const k = today().slice(0, 7); return k < '2027-01' ? '2027-01' : k; };
const laag = v => { const m = Math.min(...v.filter(x => x != null)); return WH.filter((_, i) => v[i] === m); };
const wfPlek = x => plekken({ m: x.m || 30, tm: x.tm || null }, [])[0];
const wlT = v => v.some(x => x != null) ? `Laagste (${Math.min(...v.filter(x => x != null))}): ${laag(v).map(wn).join(', ')}` : 'Schuif om je eerste cijfer te geven';
/* Gebied, doelen en gedrag. Een doel telt mee voor één gebied (veld lg); de vaste jaardoelen horen altijd bij Lichaam, Rust en Geld */
const lgD = k => projs().filter(x => x.lg === k);
const lgV = k => { const p = P(), h = p.habits[0]; return k === 'Lichaam' ? [['Trainen', `${p.train} per week`]] : k === 'Rust' && h ? [[shortN(h.n), `${rustD()} dagen per week`]] : k === 'Geld' && +p.amount ? [['Beleggen', `€ ${Number(p.amount).toLocaleString('nl-NL')} per maand`]] : []; };
const lgM = { Lichaam: /^(tr|wa|en)$/, Rust: /^(st|h.*)$/ }, lgH = /rust|telefoon|slaap|scherm/i;
function gebied(k, i, c) {
  const o = openB.lg === k, D = lgD(k), F0 = lgV(k), n = D.length + F0.length;
  return `<div class="gbd${o ? ' op' : ''}"><div class="sl"><button class="gbn" id="gb${i}" data-a="lgb" data-k="${k}" aria-expanded="${o}"><b>${esc(wn(k))}</b><small${n ? '' : ' class="gn"'}>${n ? cnt(n, 'doel', 'doelen') : 'geen doel'}</small></button><input type="range" id="w${i}" min="1" max="10" value="${c ?? 5}"${c == null ? ' class="nz"' : ' data-z="1"'} style="--v:${c == null ? 0 : ((c - 1) / 9 * 100).toFixed(1)}" data-w="${i}" aria-label="${esc(wn(k))}"><output id="o${i}">${c ?? '–'}</output></div>${o ? gebiedO(k, D, F0) : ''}</div>`;
}
function gebiedO(k, D, F0) {
  const t = today(), m = t.slice(0, 7), ds = reeks(m + '-01', t), ids = new Set(D.map(x => x.id)), kl = Object.values(S.items).filter(x => x.done && ids.has(x.p) && (x.dd || '').startsWith(m)).length, w = (S.meta.wf || {})[wfK()], a = w?.k === k && S.items[w.id];
  const M = lgM[k] ? scores([['', ds]]).filter(x => x.tot != null && lgM[k].test(x.k) && (x.k[0] !== 'h' || lgH.test(x.n))).map(x => [x.n, x.uit]) : [], inl = k === 'Geld' && m >= '2027-01' ? [['Inleg', (S.meta.invest || {})[m] ? 'gedaan' : 'nog niet afgevinkt']] : [];
  const deed = [...M, ...inl, ...(kl ? [['Afgerond', cnt(kl, 'taak', 'taken') + ' bij deze doelen']] : []), ...(a ? [['Maandactie', `${a.t}${a.done ? ', gedaan' : a.d ? ', ' + nice(a.d) : ''}`]] : [])];
  return `<div class="gbo">${openB.lgn ? `<div class="wfe"><input type="text" id="lg_n" maxlength="12" value="${esc(F.lg_n ?? wn(k))}" aria-label="Naam van dit gebied" autocomplete="off"><button class="btn ibt" data-a="lgn" data-v="1" id="lgns" aria-label="Bewaar naam">${ico('klaar')}</button></div>` : ''}${(S.meta.whu || {})[k] ? `<p class="mut gbu">${esc(S.meta.whu[k])}</p>` : ''}
  <p class="gbk">Doelen</p>${F0.length + D.length ? `<ul>${F0.map(([n, u]) => `<li><button data-a="dlt" data-id="${{ Lichaam: 'f_tr', Rust: 'f_ru', Geld: 'f_ge' }[k]}"><span>${esc(n)}<small>${esc(u)}</small></span>${ico('verder')}</button></li>`).join('')}${D.map(x => { const st = steps(x.id), dn = st.filter(i => i.done).length; return `<li><button data-a="dlt" data-id="${esc(x.id)}">${pic(topV(x.id), 'rij')}<span>${esc(x.n)}<small>${[PSN[x.s] || 'Later', (frq(x) && `${frZin(frq(x))}, ${frKlaar(x, frq(x))} gedaan`) || telD(x) || (st.length ? `${dn} van ${st.length} stappen klaar` : '')].filter(Boolean).join(', ')}</small></span>${ico('verder')}</button></li>`; }).join('')}</ul>` : '<p class="mut">Nog geen doel voor dit gebied.</p>'}
  <p class="gbk">Deze maand</p>${deed.length ? `<ul class="gbm">${deed.map(([n, u]) => `<li><span>${esc(n)}</span><small>${esc(u)}</small></li>`).join('')}</ul>` : '<p class="mut">Nog niets gemeten of afgerond.</p>'}
  <div class="row"><button class="btn wi" id="lgd" data-a="dnew" data-id="${esc(arr((S.meta.wact || {})[k])[0]?.p || '')}" data-lg="${k}">${ico('plus')}Doel</button>${openB.lgn ? '' : `<button class="btn ibt" id="lgp" data-a="lgn" aria-label="Naam aanpassen">${ico('pen')}</button>`}</div></div>`;
}
function wfKaart() {
  const k = wfK(), v = wheel(), c = n => v[WH.indexOf(n)], f = (S.meta.wf || {})[k], M = ML[+k.slice(5) - 1], pm = mPlus(k, -1), pf = (S.meta.wf || {})[pm], klaar = (S.meta.whl || {})[k] || today() < '2027-01-01', it = f?.id && S.items[f.id];
  const oud = pf && (S.meta.whl || {})[k] ? `<p class="wfo">In ${ML[+pm.slice(5) - 1]} koos je <b>${esc(wn(pf.k))}</b>. Je cijfer ${c(pf.k) === pf.v ? `bleef ${pf.v}` : `ging van ${pf.v} naar <b>${c(pf.k)}</b>`}.</p>` : '';
  const kop = (n, sub, x) => `<section class="card yc wfk full" id="wfk"><header>${x ? `<button class="btn ibt" id="wfx" data-a="wfx" aria-label="Kies een ander gebied">${ico('terug')}</button>` : ''}<div><h2>${n}</h2><span class="mut">${sub}</span></div></header>${oud}`;
  if (!S.meta.wheel) return kop('Van cijfer naar actie', 'Vul eerst je levenswiel in. Daarna kies je hier één gebied.') + '</section>';
  if (!klaar) return kop('Klopt je wiel nog?', `Schuif hierboven bij wat veranderd is. Klopt alles voor ${M}? Tik dan op Cijfers kloppen.`) + `<div class="row"><button class="btn p wi" id="wsame" data-a="wsame">${ico('klaar')}Cijfers kloppen</button></div></section>`;
  if (!f) { const l = WH.map((n, i) => [n, v[i]]).filter(x => x[1] != null).sort((a, b) => a[1] - b[1]), t = openB.wfa ? l : l.slice(0, Math.max(4, laag(v).length));
    return kop('Wat wil je verbeteren?', `Kies één gebied voor ${M}. De laagste staan bovenaan.`) + `<div class="wfg">${t.map(([n, x]) => `<button class="tl" id="wf_${n}" data-a="wfk" data-k="${n}"><b>${esc(wn(n))}</b><span class="num">${x}</span></button>`).join('')}</div>${t.length < l.length || openB.wfa ? foldB('wfa', openB.wfa ? 'Toon alleen de laagste' : 'Toon alle gebieden') : ''}</section>`; }
  if (it) return kop(`${esc(wn(f.k))} in ${M}`, `Cijfer bij de start: ${f.v}`, 1) + `<ul>${itemRow({ id: f.id, ...it }, '', true)}</ul><p class="mut">${it.done ? 'Actie gedaan. ' : ''}Bij de volgende maandcheck zie je of je cijfer is veranderd.</p></section>`;
  const l = arr((S.meta.wact || {})[f.k]);
  return kop(`${esc(wn(f.k))}: kies één actie`, `Je cijfer is ${f.v}. Eén kleine stap is genoeg.`, 1) + `${l.length ? `<ul class="wfa">${l.map((x, i) => { const p = wfPlek(x); return `<li><div><b>${esc(x.t)}</b><small>${esc(x.why)}</small></div><button class="btn wi ${i ? '' : 'p'}" id="wfp${i}" data-a="wfp" data-i="${i}" aria-label="Plan in${p ? ` op ${nice(p.d)} om ${p.tm}` : ''}">${ico('plan')}${p ? `${nice(p.d)} ${p.tm}` : 'Plan in'}</button></li>`; }).join('')}</ul>` : ''}<div class="wfe"><input type="text" id="wf_e" value="${esc(F.wf_e || '')}" maxlength="60" placeholder="Of bedenk zelf iets" aria-label="Eigen actie" autocomplete="off"><button class="btn" id="wfeb" data-a="wfp" data-i="-1" aria-label="Plan in">${ico('stuur')}</button></div></section>`;
}
/* Doelen heeft drie delen; een verwijzing opent vanzelf het goede deel */
let jv = 'doel';
const JT = q => ['#wielk', '#radar', '#wfk'].includes(q) ? 'wiel' : ['#dl_tr', '#dl_ru', '#dl_ge', '#mck', '#dpp'].includes(q) || /^#(m\d+|dg_.+)$/.test(q) ? 'doel' : q === '#gew' ? 'gew' : '';
const naarJ = q => { const v = JT(q); if (!v) return; jv = v; if (v === 'doel') df = { p: '', t: 'alles' }; if (q === '#dl_tr') openB.dl = 'f_tr'; else if (q === '#dl_ru') openB.dl = 'f_ru'; else if (/^#m\d+$/.test(q)) openB.dl = 'f_ge'; else if (q.startsWith('#dg_')) openB.dl = q.slice(4); };
function vYear() {
  const t = today(), p = P(), cur = mon(t), wks = Array.from({ length: 52 }, (_, i) => add(JW1, i * 7)), sum = wks.reduce((a, w) => a + trainWk(w), 0), tot = wks.reduce((a, w) => a + doelWk(w), 0), af = wks.filter(w => w < cur), moet = af.reduce((a, w) => a + doelWk(w), 0), had = af.reduce((a, w) => a + trainWk(w), 0);
  const inv = S.meta.invest || {}, ms = Array.from({ length: 12 }, (_, i) => '2027-' + p2(i + 1)), im = ms.filter(m => inv[m]), eur = im.reduce((a, m) => a + (Number(inv[m]) > 1 ? Number(inv[m]) : 0), 0), mis = ms.filter(m => m < t.slice(0, 7) && !inv[m]);
  const h0 = p.habits[0], rw = rustWk(cur), rd = rustD(), over = 7 - dow(t) + ((day(t).h || {})[h0?.id] ? 0 : 1), v = wheel();
  const mijl = arr(S.meta.mijl).filter(x => x.d > t);
  const vind = r => tops().find(x => r.test(x.n)), sp = vind(/sport/i), fi = vind(/financ/i), ze = vind(/zelf/i), balk = (a, b) => `<div class="bar thin"><i style="width:${b ? Math.min(100, a / b * 100) : 0}%"></i></div>`, vkop = (n, st) => `<div class="dlv"><span>${n}</span>${st}</div>`;
  const vast = () => [
    { id: 'f_tr', anker: 'dl_tr', lg: 'Lichaam', h: sp?.id || '', pic: pic(sp || { ic: 'sport' }, 'rij'), n: 'Trainen', sub: `${p.train} per week, deze week ${trainWk(cur)}`, f: trainWk(cur) / (doelWk(cur) || 1), in: () => true,
      body: `${vkop(`<span data-n="dt">${p.train} per week</span>`, stapB('dtr', 'dtr', 1, 1, p.train, 'Trainingen per week'))}<div class="row sp"><p class="num big"><span data-n="ys">${sum}</span><small> van ${tot} dit jaar</small></p>${t < JW1 ? koers(0, 'Start ma 4 jan') : had >= moet ? koers(1, 'Op koers') : koers(0, `${moet - had} achter`)}</div>${balk(sum, tot)}${mijl.map(x => { const f = mon(x.d), n = doelWk(f), o = Math.max(3, p.train), wn = wks.filter(w => w >= f).length; return `<div class="rbm"><p>${esc(x.t)} op ${nice(x.d)}. Daarna nog ${wn} weken. Hoe vaak per week past dan?</p><div class="tog" style="--k:${o}">${Array.from({ length: o }, (_, i) => `<button id="ml${i}" data-a="dml" data-d="${f}" data-v="${i + 1}" aria-pressed="${n === i + 1}">${i + 1}</button>`).join('')}</div></div>`; }).join('')}` },
    ...(h0 ? [{ id: 'f_ru', anker: 'dl_ru', lg: 'Rust', h: ze?.id || '', pic: pic({ ic: 'maan', kl: '#8ea6ff' }, 'rij'), n: shortN(h0.n), sub: `${rd} dagen per week, deze week ${rw}`, f: rw / rd, in: () => true,
      body: `${vkop(`${rd} dagen per week`, stapB('dru', 'dru', 1, 1, rd, 'Dagen rust per week'))}<div class="row sp"><p class="num big"><span data-n="rw">${rw}</span><small> van ${rd} deze week</small></p>${rw >= rd ? koers(1, 'Gehaald') : rw + over >= rd ? koers(1, 'Op koers') : koers(0, 'Niet meer haalbaar')}</div>${balk(rw, rd)}` }] : []),
    { id: 'f_ge', anker: 'dl_ge', lg: 'Geld', h: fi?.id || '', pic: pic(fi || { ic: 'munten' }, 'rij'), n: 'Beleggen', sub: `€ ${Number(p.amount || 0).toLocaleString('nl-NL')} per maand, ${im.length} van 12 gedaan`, f: im.length / 12, in: (k, e) => k === 'alles' || ms.some(m => m <= e.slice(0, 7) && !inv[m]),
      body: `${vkop(`€ ${Number(p.amount || 0).toLocaleString('nl-NL')} per maand`, stapB('dge', 'dge', 0, 25, +p.amount || 0, 'Bedrag per maand'))}<div class="row sp"><p class="num big"><span data-n="yi">${im.length}</span><small> van 12 maanden</small></p>${t < '2027-01-01' ? koers(0, 'Start in januari') : mis.length ? koers(0, `${cnt(mis.length, 'maand', 'maanden')} open`) : koers(1, 'Op koers')}</div><div class="months">${ms.map((m, i) => `<button id="m${i}" data-a="invest" data-m="${m}" aria-pressed="${!!inv[m]}">${MN[i]}</button>`).join('')}</div><p class="mut"><span data-n="eur">€ ${eur.toLocaleString('nl-NL')} ingelegd</span>. Met dit bedrag eindig je op € ${(eur + (12 - im.length) * (+p.amount || 0)).toLocaleString('nl-NL')}.</p>` }];
  const mc = maandcheck(t), mcO = mc.startsWith('<section');
  /* gewoontes en werkdagen: eerst zien, aanpassen met de pen */
  const wd = reeks(cur, add(cur, 6)), W = WT(), dn = l => arr(l).length ? [...l].sort().map(d => DN[d - 1]).join(', ') : 'geen', pen = `<button class="btn ibt" data-a="settings" aria-label="Aanpassen">${ico('pen')}</button>`;
  const hab = (n, f, sub) => { const k = wd.filter(f).length; return `<li><div><b>${esc(n)}</b><small>${sub ? sub + ', ' : ''}${k} van 7 dagen</small></div><span class="hbd" aria-hidden="true">${wd.map(d => `<i class="${f(d) ? 'on' : ''}${d === t ? ' nu' : ''}"></i>`).join('')}</span></li>`; };
  const feit = (a, b) => `<li><span>${a}</span><b>${b}</b></li>`;
  const gew = () => `<div class="yr" id="gew"><section class="card yc dgk full"><header><div><h2>Dagelijkse gewoontes</h2><span class="mut">Deze week, van maandag tot zondag</span></div>${pen}</header><ul class="hbl">${p.habits.map((h, i) => hab(shortN(h.n), d => !!(day(d).h || {})[h.id], i ? '' : `doel ${rd} per week`)).join('')}${hab('Water', d => glasses(d) >= 8, '2 liter per dag')}</ul></section>
  <section class="card yc dgk"><header><div><h2>Trainen</h2></div>${pen}</header><ul class="gfl">${feit('Per week', p.train)}${feit('Liefst op', dn(p.trainDays))}</ul></section>
  <section class="card yc dgk"><header><div><h2>Werkdagen</h2></div>${pen}</header><ul class="gfl">${feit('Dagen', dn(p.work))}${feit('Tijden', `${clock(wt('9')[0])}–${clock(wt('9')[1])}`)}${feit('Meestal thuis', dn(W.th))}</ul></section></div>`;
  const wiel = () => `<div class="yr"><section class="card yc full" id="wielk"><header><div><h2>Levenswiel</h2><span class="mut" id="wl">${esc(wlT(v))}</span></div></header><div class="g2 mid"><div id="rd">${radar(v)}</div><div><div class="sls">${WH.map((k, i) => gebied(k, i, v[i])).join('')}</div></div></div></section>${wfKaart()}</div><a class="fold rbn" href="#terugblik"><span>Terugkijken naar je cijfers</span>${CHEV}</a>`;
  return `<div class="hero sub nav"><h1>Doelen</h1><button class="btn" id="dnw" data-a="dnew" aria-label="Nieuw doel">${ico('plus')}</button></div>
  <div class="strips one"><div class="seg vt rb3" role="group" aria-label="Onderdeel">${[['doel', 'Alle doelen'], ['wiel', 'Levenswiel'], ['gew', 'Gewoontes']].map(([k, n]) => `<button id="jv_${k}" data-a="jv" data-v="${k}" aria-pressed="${jv === k}">${n}</button>`).join('')}</div></div>
  ${jv === 'wiel' ? wiel() : jv === 'gew' ? gew() : `${mcO ? mc : ''}${misKaart()}${doelen(vast())}${mcO ? '' : mc}`}`;
}

/* ---------- terugblik: kijkt achterom ---------- */
const RQ = [['prof','Wat deed je deze week voor je professionele ontwikkeling?'],['uitstel','Wat stelde je uit, en waarom?'],['stap','Heb je de stap van vorige week gedaan?']];
const RQ_OUD = [['good','Wat lukte?'],['hard','Wat zat in de weg?'],['next','Wat pas je volgende week aan?']];
const leegF = () => { RQ.forEach(([k]) => delete F['r_' + k]); delete F.r_nstap; stD = null; };
const stapDag = r => { const t = today(), l = reeks(add(rvM, 7), add(rvM, 13)), w = stD || r.n?.d; return l.includes(w) && (w >= t || w === r.n?.d) ? w : l.find(d => d >= t) || t; };
/* weekvragen en de ene stap vastleggen; gebruikt door Terugblik en door de zondagtaak (veld wd) */
function bewaarRv(m, v, t, d) {
  const r = { ...S.weeks[m], ...v }; let bij = '';
  if (t) {
    const bestaat = r.n && S.items[r.n.id]; if (!bestaat || bestaat.t !== t || bestaat.d !== d) {
      const f = freeSlot(d, 30, P().work.includes(dow(d)) && !isOff(d) ? '19:30' : '10:00', r.n?.id, 1), id = r.n?.id || uid();
      put('items', id, { ...(bestaat || { c: Date.now(), rep: null, done: false, m: 30, why: 'Dit koos je zelf in je weekterugblik.' }), t, d, tm: f?.tm || null }); r.n = { t, d, id }; bij = ` Je stap staat op ${nice(d)}${f ? ' ' + f.tm : ''}.`;
    }
  } else if (r.n) { if (S.items[r.n.id] && !S.items[r.n.id].done) put('items', r.n.id, null); delete r.n; }
  put('weeks', m, r); return bij;
}
/* terugblik in de zondagtaak. meta.rvp = {m: maandag, v: {prof, uitstel, stap, nstap}}: wat Claude vooraf invult, jij corrigeert */
const WR = {}; document.addEventListener('input', e => { if (e.target.id?.startsWith('w_')) WR[e.target.id.slice(2)] = e.target.value; });
const wrV = (m, k) => WR[k] ?? (k === 'nstap' ? S.weeks[m]?.n?.t : S.weeks[m]?.[k]) ?? (S.meta.rvp?.m === m ? S.meta.rvp.v?.[k] : '') ?? '';
const wrKan = d => d && d <= today(), wrDagen = m => reeks(add(m, 7), add(m, 13)).filter(x => x >= today());
const wrDag = m => { const l = wrDagen(m), w = WR.d || S.weeks[m]?.n?.d; return l.includes(w) ? w : l[0]; };
function wdTerug(d) {
  if (!wrKan(d)) return ''; const m = mon(d), sd = wrDag(m), vs = S.weeks[add(m, -7)]?.n, vi = vs && S.items[vs.id], voor = S.meta.rvp?.m === m && !vraagN(m);
  return `<div class="vrb" id="wrb"><div class="vbd"><h3>Kijk terug</h3>${voor ? '<p class="mut">Ik vulde dit vooraf in. Pas aan wat niet klopt.</p>' : ''}
  ${RQ.map(([k, q]) => `<label for="w_${k}">${q}${k === 'stap' && vs ? `<small class="mut">Je stap was: ${esc(vs.t)}. ${vi ? vi.done ? 'Afgevinkt.' : 'Nog open.' : 'Verwijderd.'}</small>` : ''}</label><textarea id="w_${k}" rows="2">${esc(wrV(m, k))}</textarea>`).join('')}
  <label for="w_nstap">Mijn ene stap voor komende week</label><textarea id="w_nstap" rows="2" placeholder="Eén kleine, concrete handeling">${esc(wrV(m, 'nstap'))}</textarea>
  ${sd ? `<div class="tog" role="group" aria-label="Dag voor je stap">${wrDagen(m).map(x => `<button type="button" id="ws${dow(x)}" data-a="wsd" data-d="${x}" aria-pressed="${x === sd}">${DN[dow(x) - 1]}</button>`).join('')}</div>` : ''}</div></div>`;
}
const wrBewaar = d => { if (!wrKan(d)) return ''; const m = mon(d), v = Object.fromEntries(RQ.map(([k]) => [k, wrV(m, k).trim()])), t = wrV(m, 'nstap').trim(), sd = wrDag(m); for (const k in WR) delete WR[k]; return Object.values(v).some(Boolean) || t ? bewaarRv(m, v, sd ? t : S.weeks[m]?.n?.t || '', sd || S.weeks[m]?.n?.d) : ''; };
const vraagN = m => RQ.filter(([k]) => (S.weeks[m]?.[k] || '').trim()).length;
function vragen() {
  (P().rq || []).forEach((v, i) => { if (RQ[i] && v) RQ[i][1] = v; });
  const t = today(), r = S.weeks[rvM] || {}, n = RQ.filter(([k]) => (F['r_' + k] ?? r[k] ?? '').trim()).length, vol = vraagN(rvM) === 3, moment = !vol && (rvM < mon(t) || dow(t) === 7), op = openB.rvq ?? moment;
  const vs = S.weeks[add(rvM, -7)]?.n, vi = vs && S.items[vs.id], sd = stapDag(r), old = Object.keys(S.weeks).filter(k => k !== rvM).sort().reverse();
  const kaart = `<section class="card" id="rvc"><button class="fold rbf" id="fo_rvq" data-a="fold" data-k="rvq" data-def="${moment ? 1 : ''}" aria-expanded="${op}"><span>Weekvragen<small class="mut">${vol ? 'ingevuld' : `${n} van 3 ingevuld${moment ? '' : ', op zondag aan de beurt'}`}</small></span>${CHEV}</button>
  ${op ? `${RQ.map(([k, q]) => `<label>${q}${k === 'stap' && vs ? `<small class="mut">Je stap was: ${esc(vs.t)}. ${vi ? vi.done ? 'Afgevinkt.' : `Nog open, staat op ${vi.d ? nice(vi.d) : 'geen datum'}.` : 'Verwijderd.'}</small>` : ''}<textarea id="r_${k}" class="gr" rows="1" placeholder="Typ of spreek in">${esc(F['r_' + k] ?? r[k] ?? '')}</textarea></label>`).join('')}
  <label>Mijn ene stap voor de week erna<textarea id="r_nstap" class="gr" rows="1" placeholder="Eén kleine, concrete handeling">${esc(F.r_nstap ?? r.n?.t ?? '')}</textarea></label><div class="tog" role="group" aria-label="Dag voor je stap">${reeks(add(rvM, 7), add(rvM, 13)).map(d => `<button id="sd${dow(d)}" data-a="std" data-d="${d}" aria-pressed="${d === sd}" ${d < t ? 'disabled' : ''}>${DN[dow(d) - 1]}</button>`).join('')}</div><p class="mut">Je stap komt als taak op ${nice(sd)} in je planning.</p><button class="btn p wi" id="rvs" data-a="review">${ico('klaar')}Bewaar</button>` : ''}</section>`;
  return [moment, kaart, old.length ? `<section class="card"><details><summary>${PM}Eerdere weekvragen (${old.length})</summary>${old.map(k => `<div class="goal"><b>Week van ${nice(k)}</b>${[...RQ, ...RQ_OUD].map(([f, q]) => S.weeks[k][f] ? `<p><span class="mut">${q}</span><br>${esc(S.weeks[k][f])}</p>` : '').join('')}${S.weeks[k].n ? `<p><span class="mut">Gekozen stap</span><br>${esc(S.weeks[k].n.t)}</p>` : ''}</div>`).join('')}</details></section>` : ''];
}
/* Verband: alleen bij genoeg dagen en een duidelijk verschil. Het zegt niets over oorzaak */
function verbanden() {
  const ds = Object.keys(S.days).filter(d => d <= today()), uit = [], f = [...P().habits.map(h => [shortN(h.n), d => !!(day(d).h || {})[h.id]]), ['een training', d => trained().has(d)], ['2 liter water', d => glasses(d) >= 8]];
  const vol = Math.max(...['mood', 'energy'].map(k => ds.filter(d => day(d)[k]).length), 0);
  if (vol < MV0) return `<section class="card"><header><h2>Verbanden</h2><span class="mut">${vol} van ${MV0} dagen</span></header><div class="bar thin"><i style="width:${vol / MV0 * 100}%"></i></div><p class="mut">Bijvoorbeeld of je meer energie hebt op dagen met rust. Dat kan eerlijk vanaf ${MV0} ingevulde dagen.</p></section>`;
  for (const [k, n] of [['energy', 'energie'], ['mood', 'stemming']]) { const l = ds.filter(d => day(d)[k]); if (l.length < MV0) continue; for (const [naam, g] of f) { const a = l.filter(g).map(d => day(d)[k]), b = l.filter(d => !g(d)).map(d => day(d)[k]); if (a.length < 7 || b.length < 7) continue; const v = gem(a) - gem(b); if (Math.abs(v) >= .3) uit.push([Math.abs(v), `Met ${naam[0].toLowerCase() + naam.slice(1)}: ${n} ${komma(gem(a))}. Zonder: ${komma(gem(b))}. (${a.length} en ${b.length} dagen)`]); } }
  return `<section class="card" id="vbd"><header><h2>Verbanden</h2></header>${uit.length ? `<ul class="rbl">${uit.sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => `<li><span>${esc(x[1])}</span></li>`).join('')}</ul><p class="mut">Dit gaat samen. Het bewijst niet dat het een het ander veroorzaakt.</p>` : '<p class="mut">Nog geen duidelijke verschillen gevonden.</p>'}</section>`;
}
/* ---------- scorekaart ----------
   Per gebied een cijfer van 0 tot 10 per dag, week of maand. 10 = doel gehaald. Alleen wat is ingevuld telt; vandaag telt pas mee als het gedaan is. */
const HK = ['#1d2b73', '#3046ad', '#5470ea', '#9aaeff', '#ffffff'], hkl = c => HK[c >= 9 ? 4 : c >= 7 ? 3 : c >= 5 ? 2 : c >= 3 ? 1 : 0];
let smV = 'doe', smR = null;
function scores(blok) { // blok = lijst van [naam, dagen]; geeft per gebied {k, n, c: cijfers, tot, uit: uitleg}
  const t = today(), e0 = eerste(), tr = trained(), H = P().habits, alles = blok.flatMap(b => b[1]), c10 = f => Math.max(0, Math.min(10, f * 10));
  const G = [['tr', 'Trainen', ds => { const l = ds.filter(d => d >= JW1 && d <= t), had = l.filter(d => tr.has(d)).length, w = l.filter(d => d < t || tr.has(d)).reduce((a, d) => a + doelWk(mon(d)) / 7, 0); return had || w >= .99 ? [c10(had / Math.max(w, had ? 1 : 0)), `${had} van ${Math.max(1, Math.round(w))} trainingen`] : null; }],
    ...H.map((h, i) => ['h' + h.id, shortN(h.n), ds => { const l = ds.filter(d => d >= e0 && (d < t || d === t && (day(d).h || {})[h.id])), had = l.filter(d => (day(d).h || {})[h.id]).length, w = l.length * (i ? 1 : rustD() / 7); return l.length ? [c10(had / w), `${had} van ${l.length} dagen${i || rustD() === 7 ? '' : `, doel ${rustD()} per week`}`] : null; }]),
    ['wa', 'Water', ds => { const l = ds.filter(d => glasses(d) && (d < t || glasses(d) >= 8)); return l.length ? [c10(gem(l.map(glasses)) / 8), `gemiddeld ${komma(gem(l.map(glasses)) * .25)} van 2 liter`] : null; }],
    ...[['st', 'Stemming', 'mood'], ['en', 'Energie', 'energy']].map(([k, n, f]) => [k, n, ds => { const l = ds.map(d => day(d)[f]).filter(Boolean); return l.length ? [c10(gem(l) / 5), `gemiddeld ${komma(gem(l))} van 5`] : null; }]),
    ['ta', 'Taken op tijd', ds => { const l = ds.length ? tijdL(ds[0], ds.at(-1)) : [], a = l.filter(o => o.v.s === 'voor' || o.v.s === 'op').length; return l.length ? [c10(a / l.length), `${a} van ${l.length} op tijd of eerder`] : null; }]];
  return G.map(([k, n, f]) => { const c = blok.map(b => f(b[1])), T = f(alles); return { k, n, c: c.map(x => x && x[0]), l: c.map(x => x && x[1]), tot: T && Math.round(T[0]), uit: T ? T[1] : 'nog geen gegevens' }; });
}
function scorekaart(V, alles) {
  const t = today(), L = S.meta.whl || {}, wielM = V === 'jaar' ? Array.from({ length: 12 }, (_, i) => `${rvJ}-${p2(i + 1)}`) : Array.from({ length: 6 }, (_, i) => mPlus(rvA, i - 5)), kan = V !== 'week' && wielM.some(m => L[m]), wiel = kan && smV === 'wiel';
  let R, kol;
  if (wiel) { kol = wielM.map(m => [MN[+m.slice(5) - 1], V === 'jaar' ? MN[+m.slice(5) - 1][0] : MN[+m.slice(5) - 1]]); R = WH.map(k => { const c = wielM.map(m => L[m]?.[k] ?? null), g = c.filter(x => x != null); return { k, n: wn(k), c, l: c.map(x => x == null ? null : `cijfer ${x}`), tot: g.at(-1) ?? null, uit: g.length > 1 ? `van ${g[0]} naar ${g.at(-1)}` : 'één meting' }; }); }
  else {
    const blok = V === 'week' ? alles.map(d => [nice(d), [d], DN[dow(d) - 1]]) : V === 'maand' ? [...new Set(alles.map(mon))].map(m => { const l = alles.filter(d => mon(d) === m); return [`${nice(l[0])} tot en met ${nice(l.at(-1))}`, l, String(D(l[0]).getDate())]; }) : wielM.map((m, i) => [`${ML[i]} ${rvJ}`, reeks(m + '-01', mEnd(m)), MN[i][0]]);
    kol = blok.map(b => [b[0], b[2]]); R = scores(blok);
  }
  const met = R.filter(x => x.tot != null).sort((a, b) => b.tot - a.tot), zonder = R.filter(x => x.tot == null), goed = met.filter(x => x.tot >= 7), min = met.filter(x => x.tot < 5).reverse(), cf = x => String(Math.round(x)), nm = l => esc(l.slice(0, 3).map(x => x.n).join(', '));
  const rij = x => { const o = smR === x.k, w = x.c.map((c, i) => [c, i]).filter(z => z[0] != null), bst = w.length > 1 && w.reduce((a, b) => b[0] > a[0] ? b : a), sl = w.length > 1 && w.reduce((a, b) => b[0] < a[0] ? b : a);
    return `<li><button class="smr" id="sm_${esc(x.k)}" data-a="smr" data-k="${esc(x.k)}" aria-expanded="${o}" aria-label="${esc(x.n)}: ${x.tot == null ? 'nog geen cijfer' : cf(x.tot) + ' van 10'}"><span>${esc(x.n)}</span><i class="smc" style="--n:${kol.length}">${x.c.map((c, i) => `<b${c == null ? ' class="lg"' : ` style="background:${hkl(c)}"`} title="${esc(kol[i][0])}${x.l[i] ? ': ' + esc(x.l[i]) : ''}"></b>`).join('')}</i><em>${x.tot == null ? '–' : cf(x.tot)}</em></button>${o ? `<p class="smu">${esc(x.uit)}${bst && bst[0] - sl[0] >= 1 ? `. Best: ${esc(kol[bst[1]][0])}. Zwakst: ${esc(kol[sl[1]][0])}` : ''}.</p>` : ''}</li>`; };
  return `<section class="card smk" id="smk"><header><h2>Waar scoor je goed?</h2><span class="mut">${wiel ? '' : cnt(alles.filter(d => d <= t && act(d)).length, 'dag', 'dagen') + ' ingevuld'}</span></header>${kan ? `<div class="seg vt sm2" role="group" aria-label="Bron">${[['doe', 'Wat je deed'], ['wiel', 'Levenswiel']].map(([k, n]) => `<button id="sv_${k}" data-a="smv" data-v="${k}" aria-pressed="${(wiel ? 'wiel' : 'doe') === k}">${n}</button>`).join('')}</div>` : ''}
  ${met.length ? `<div class="smt"><p><small>Sterk</small><b>${goed.length ? nm(goed) : 'Nog niets op 7 of hoger'}</b></p><p><small>Aandacht</small><b>${min.length ? nm(min) : 'Niets onder de 5'}</b></p></div>
  <div class="smh" aria-hidden="true"><span></span><i class="smc" style="--n:${kol.length}">${kol.map(k => `<small>${k[1]}</small>`).join('')}</i><em></em></div><ul>${[...met, ...zonder].map(rij).join('')}</ul>
  <p class="sml"><span>laag</span>${HK.map(c => `<i style="background:${c}"></i>`).join('')}<span>${wiel ? 'hoog' : 'doel gehaald'}</span><i class="lg"></i><span>geen gegevens</span></p>` : '<p class="mut">Nog geen gegevens in deze periode.</p>'}</section>`;
}
function vReview() {
  const t = today(), V = rvV, [a, b] = spanV(V), [c, e] = spanV(V, -1), alles = reeks(a, b), ds = alles.filter(d => d <= t), loopt = b >= t && a <= t, vd = reeks(c, e).slice(0, loopt ? ds.length : undefined), H = P().habits, inv = S.meta.invest || {};
  const naam = V === 'week' ? `${D(a).getDate()} ${MN[D(a).getMonth()]} – ${D(b).getDate()} ${MN[D(b).getMonth()]}` : V === 'maand' ? `${ML[+rvA.slice(5) - 1]} ${rvA.slice(0, 4)}` : String(rvJ), vor = { week: 'vorige week', maand: 'vorige maand', jaar: 'vorig jaar' }[V];
  const kk = Object.keys(MT).filter(k => V === 'week' || k !== 'iv'), K = kk.includes(rvK) ? rvK : 'tr';
  const kan = kk.filter(k => vglOk(k, vd)), doel = V === 'week' ? doelWk(rvM) : 0;
  const tegel = k => { const [n, , , f] = MT[k], v = tel(k, ds); return `<button class="rbtl" id="mt_${k}" data-a="rvk" data-k="${k}" aria-pressed="${k === K}"><small>${n}</small><b class="num" data-n="mt${k}">${f(v)}${k === 'tr' && doel ? `<i>/${doel}</i>` : k === 'iv' ? `<i>/${ds.length}</i>` : ''}</b><em>${kan.includes(k) ? 'was ' + f(tel(k, vd)) : '&nbsp;'}</em></button>`; };
  const ink = V === 'maand' ? [inv[rvA] ? 'Ja' : rvA < '2027-01' ? '–' : 'Nee', ''] : [Object.keys(inv).filter(m => m.startsWith(rvJ + '-') && inv[m]).length, '/12'];
  /* grafiek: één maat tegelijk, per dag of in het jaar per maand */
  const [mn, mf, mx, mt] = MT[K], pun = V === 'jaar' ? Array.from({ length: 12 }, (_, i) => { const m = `${rvJ}-${p2(i + 1)}`; return [m, m + '-01' > t ? null : tel(K, reeks(m + '-01', mEnd(m))), `${ML[i]} ${rvJ}`, MN[i][0]]; }) : alles.map((d, i) => [d, d > t ? null : mf(d), nice(d), V === 'week' ? DN[dow(d) - 1] : i % 7 ? '' : String(i + 1)]);
  const top = Math.max(1, V === 'jaar' && MT[K][4] === 'som' ? 0 : mx, ...pun.map(x => x[1] || 0)), leeg = !pun.some(x => x[1]), sel = rvB ?? Math.max(0, pun.findLastIndex(x => leeg ? x[1] != null : x[1])), sp = pun[Math.min(sel, pun.length - 1)];
  const zin = v => v == null ? 'niet ingevuld' : (K === 'tr' || K === 'iv') && V !== 'jaar' ? (v ? (K === 'tr' ? 'getraind' : 'ingevuld') : (K === 'tr' ? 'niet getraind' : 'niet ingevuld')) : mt(v) + (K === 'st' || K === 'en' ? ' van 5' : K === 'ta' ? ' taken' : K === 'vz' ? ' keer verzet' : '');
  const graf = `<section class="card" id="rvg"><header><h2>${mn}</h2><span class="mut" role="status">${sp[2]}: ${zin(sp[1])}</span></header><div class="rbg ${V}">${pun.map((x, i) => `<button id="rb${i}" data-a="rvb" data-n="${i}" class="${i === sel ? 'n' : ''}" aria-label="${x[2]}: ${zin(x[1])}"><i><b style="height:${x[1] ? Math.max(6, x[1] / top * 100).toFixed(0) : 0}%"></b></i><small>${x[3]}</small></button>`).join('')}</div>${leeg ? `<p class="mut">${K === 'vz' ? 'Niets verzet. Dit telt mee vanaf 30 december 2026.' : 'Nog geen gegevens in deze periode.'}</p>` : ''}</section>`;
  const hds = ds.filter(d => d >= eerste()), gew = H.length && hds.length ? `<section class="card"><header><h2>Per gewoonte</h2><span class="mut">${cnt(hds.length, 'dag', 'dagen')}</span></header><ul class="rbl rbh">${H.map(h => { const n = hds.filter(d => (day(d).h || {})[h.id]).length; return `<li><span>${esc(shortN(h.n))}</span><b class="num">${n}/${hds.length}</b><div class="bar thin"><i style="width:${n / hds.length * 100}%"></i></div></li>`; }).join('')}</ul></section>` : '';
  const wk52 = V === 'jaar' && rvJ === 2027 ? `<section class="card"><header><h2>Trainen per week</h2><span class="mut">${(l => l.length ? `${l.filter(w => trainWk(w) >= doelWk(w)).length} van ${l.length} weken gehaald` : 'telt vanaf 4 jan')(Array.from({ length: 52 }, (_, i) => add(JW1, i * 7)).filter(w => add(w, 6) < t))}</span></header>${bars('52 weken training', Array.from({ length: 52 }, (_, i) => add(JW1, i * 7)).map(w => [trainWk(w) / doelWk(w), w === mon(t)]))}</section>` : '';
  let wiel = ''; if (V !== 'week') { const L = S.meta.whl || {}, tot = V === 'maand' ? rvA : rvJ + '-12', l = Object.keys(L).filter(m => m <= tot).sort(), nu = l.at(-1), oud = V === 'maand' ? l.at(-2) : l.find(m => m.startsWith(String(rvJ)) && m !== nu) || l.at(-2), vv = m => wVol(L[m]), nm = m => `${MN[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
    if (nu) { const x = vv(nu), y = oud && vv(oud), dv = y ? WH.map((k, i) => [k, y[i], x[i]]).filter(z => z[1] != null && z[2] != null && z[1] !== z[2]).sort((p, q) => Math.abs(q[2] - q[1]) - Math.abs(p[2] - p[1])) : []; wiel = `<section class="card"><header><h2>Levenswiel</h2><span class="mut">${nm(nu)}</span></header>${radar(x, y, 'radar2')}${y ? `<p class="mut"><span class="rbd" aria-hidden="true"></span>stippellijn: ${nm(oud)}</p>${dv.length ? `<ul class="rbl">${dv.map(z => `<li><span>${esc(wn(z[0]))}</span><span>${z[1]} naar <b>${z[2]}</b></span></li>`).join('')}</ul>` : '<p>Niets veranderd.</p>'}` : '<p class="mut">Vergelijken kan na de volgende maandcheck.</p>'}</section>`; } }
  const [eerst, kaart, oud] = V === 'week' ? vragen() : [0, '', ''], pm = add(mon(t), -7), nog = V === 'week' && rvM === mon(t) && dow(t) <= 3 && pm >= mon(eerste()) && ![...RQ, ...RQ_OUD].some(([k]) => (S.weeks[pm]?.[k] || '').trim());
  return `<div class="hero sub nav"><h1 class="rbn1">${naam}</h1><div class="row"><button class="btn" id="rvp" data-a="rv" data-n="-1" aria-label="${vor}">${ico('terug')}</button>${b < t ? `<button class="btn" id="rvn" data-a="rv" data-n="1" aria-label="Volgende periode">${ico('verder')}</button>` : ''}</div></div>
  <div class="strips one"><div class="seg vt rb3" role="group" aria-label="Periode">${[['week', 'Week'], ['maand', 'Maand'], ['jaar', 'Jaar']].map(([k, n]) => `<button id="rv_${k}" data-a="rvv" data-v="${k}" aria-pressed="${V === k}">${n}</button>`).join('')}</div>${nog ? `<button class="btn wi" data-a="rv" data-n="-1">${ico('pen')}Vragen van vorige week invullen</button>` : ''}</div>
  ${eerst ? kaart : ''}
  ${scorekaart(V, alles)}
  ${tijdKaart(a, b)}
  <section class="rbts"><div class="rbtg">${kk.map(tegel).join('')}${V === 'week' ? '' : `<a class="rbtl" href="#jaar"><small>Inleg</small><b class="num">${ink[0]}${ink[1] ? `<i>${ink[1]}</i>` : ''}</b><em>&nbsp;</em></a>`}</div><p class="mut">${kan.length ? `"Was" is ${vor}${loopt ? ', tot en met dezelfde dag' : ''}. ` : 'Nog geen vorige periode om mee te vergelijken. '}Tik op een vak voor de grafiek.</p></section>
  ${graf}<div class="g2">${gew}${wk52}${V === 'week' ? '' : verbanden()}${wiel}</div>${eerst ? '' : kaart}${oud}`;
}

/* ---------- tekenen ---------- */
let dirty = false, lastHtml = null;
const TABS = ['vandaag', 'week', 'projecten', 'jaar', 'terugblik'];
const page = () => [TABS.indexOf(tab), tab === 'week' && wkView === 'maand' ? 1 : 0, tab === 'week' ? (wkView === 'maand' ? moM : wkM) : tab === 'terugblik' ? rvV + (rvV === 'week' ? rvM : rvV === 'maand' ? rvA : rvJ) : ''];
let schuif = false; /* tijdens het schuiven niet hertekenen: iOS geeft een schuifje geen focus */
const typing = () => { if (schuif) return true; const a = document.activeElement; return a && $('#app').contains(a) && a.matches('textarea,input'); };
function draw(force) {
  if (ready) setTimeout(frRun, 400);
  if (vbDlg() && !(dr?.on || !force && typing())) { const h = taakB(), d = $('#dlg'); if (h !== d.dataset.h) { taakV(); d.dataset.h = h; } }
  if (dr?.on || !force && typing()) { dirty = true; return; }
  dirty = false;
  const a = document.activeElement?.id, y = scrollY;
  ambient();
  const html = { vandaag: vToday, week: vWeek, projecten: vProj, jaar: vYear, terugblik: vReview }[tab](), app = $('#app');
  if (html === lastHtml && ![...app.querySelectorAll('textarea,input')].some(e => e.value !== e.defaultValue)) return; // niets veranderd: lopende beweging met rust laten
  Motion.before(app); app.innerHTML = lastHtml = html;
  const w = $('#liq'); if (w) { w.style.transform = `translateY(${liqY}px)`; w.getBoundingClientRect(); liqY = +w.dataset.y; w.style.transform = `translateY(${liqY}px)`; }
  for (const l of document.querySelectorAll('nav a')) l.hash === '#' + tab ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
  Glas.open(TABS.indexOf(tab));
  if (a && !typing()) { const e = document.getElementById(a); if (e && $('#app').contains(e)) e.focus({ preventScroll: true }); }
  scrollTo(0, y);
  titled(); Motion.after(app, page());
}
/* tabbalk krimpt bij omlaag scrollen en groeit terug bij omhoog */
let sy = 0;
addEventListener('scroll', () => { const y = scrollY, n = $('nav'); if (y < 40 || y < sy - 6) n.classList.remove('min'); else if (y > sy + 6) n.classList.add('min'); if (Math.abs(y - sy) > 6 || y < 40) sy = y; }, { passive: true });
let tt, ta;
function toast(msg, undo) {
  const e = $('#toast'), was = e.style.display === 'flex'; e.textContent = msg; if (undo || /bewaard|toegevoegd|verstuurd|klaar\b|gedaan/i.test(msg) && !/\bniet\b|lukt/i.test(msg)) e.insertAdjacentHTML('afterbegin', '<svg class="tok" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5.500 12.500l4.500 4.500L19 7.500"/></svg>'); e.style.display = 'flex'; ta?.cancel();
  const go = (k, o) => Motion.off ? null : e.animate(k, { easing: Motion.SPRING, duration: 380, ...o });
  if (!was) ta = go([{ transform: 'translate(-50%,24px) scale(.92)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }]);
  const hide = () => { ta?.cancel(); ta = go([{ transform: 'translate(-50%,0)', opacity: 1 }, { transform: 'translate(-50%,16px) scale(.96)', opacity: 0 }], { duration: 220, easing: 'ease-in' }); if (ta) ta.onfinish = () => { e.style.display = 'none'; }; else e.style.display = 'none'; };
  if (undo) {
    const b = document.createElement('button'); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="ring" cx="12" cy="12" r="11" pathLength="1"/><path d="M8.500 7.500 6 10l2.500 2.500M6 10h7a3.500 3.500 0 0 1 0 7h-2"/></svg><span>Herstel</span>';
    b.onclick = () => { if (b.disabled) return; b.disabled = true; clearTimeout(tt); Motion.undo(); undo(); draw(true); if ($('#toast button') !== b) return; if (!Motion.off) b.firstChild.animate([{ transform: 'none' }, { transform: 'rotate(-360deg)' }], { duration: 420, easing: Motion.OUT }); tt = setTimeout(hide, 320); }; e.append(b);
  }
  clearTimeout(tt); tt = setTimeout(hide, 6000);
}

/* ---------- dialogen ---------- */
let ed = null;
{ const d = $('#dlg'), dc = d.close.bind(d); d.close = () => { Motion.closeTo(d); dc(); }; d.addEventListener('cancel', () => Motion.closeTo(d)); d.addEventListener('close', () => { const t = terug; terug = null; if (t && S.items[t.id]) openTaak(t.id, t.d); }); }
const openDlg = cal => { const d = $('#dlg'); if (d.open) { d.classList.toggle('cal', !!cal); d.scrollTop = 0; return; } d.classList.toggle('cal', !!cal); d.style.animation = ''; stage(); d.showModal(); d.scrollTop = 0; Motion.openFrom(d); };
/* stage the focus: de rest van het scherm wijkt terug terwijl je met één ding bezig bent */
const stage = () => document.documentElement.style.setProperty('--oy', scrollY + innerHeight / 2 + 'px');
const tog = (sel, a) => `<div class="tog">${DN.map((n, i) => `<button type="button" data-a="${a}" data-n="${i + 1}" aria-pressed="${sel.includes(i + 1)}">${n}</button>`).join('')}</div>`;
/* Taak en afspraak hebben de indeling van Apple Agenda. Het echte veld ligt onzichtbaar over de tekst: zo opent de kiezer van iOS en bepaalt iOS niet de breedte */
const shown = e => e.tagName === 'SELECT' ? e.selectedOptions[0]?.text : !e.value ? e.dataset.leeg : e.type === 'date' ? `${D(e.value).getDate()} ${MN[D(e.value).getMonth()]} ${e.value.slice(0, 4)}` : e.value;
const pill = (id, type, v, name, leeg) => `<span class="pil"><span aria-hidden="true"></span><input type="${type}" id="${id}" value="${esc(v || '')}" aria-label="${name}" data-leeg="${leeg}"></span>`;
const selRow = (name, id, opts) => `<label class="fr"><span>${name}</span><span class="pil kzl"><span aria-hidden="true"></span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6l3-3 3 3M5 10l3 3 3-3"/></svg><select id="${id}">${opts}</select></span></label>`;
/* keuze in het venster: hoe vaak, om de hoeveel, op welke dagen en tot wanneer */
const repUit = d => { const f = ed.rf, a = d || today(); if (!f) return { rep: null, rp: null }; const rep = f === 'w' ? (ed.rep.length ? [...ed.rep].sort() : [dow(a)]) : [1,2,3,4,5,6,7], rp = f !== 'w' && f !== 'd' || ed.rn > 1 || ed.ru ? { f, n: ed.rn, ...(ed.ru ? { u: ed.ru } : {}) } : null; return { rep, rp }; };
const repVak = x => { ed.f0 = x.rep && x.from; ed.rep = [...(x.rep || [])]; ed.rn = x.rp?.n || 1; ed.ru = x.rp?.u || ''; ed.rf = x.rep ? x.rp?.f || (x.rep.length === 7 ? 'd' : 'w') : '';
  return `<div class="grp">${selRow('Herhaal', 'e_rf', [['', 'Nooit'], ['d', 'Per dag'], ['w', 'Per week'], ['m', 'Per maand'], ['j', 'Per jaar']].map(([k, n]) => `<option value="${k}" ${ed.rf === k ? 'selected' : ''}>${n}</option>`).join(''))}
    <div id="e_rx"><div class="fr"><span id="e_rn"></span>${stapB('rn', 'rn', 1, 1, 2, 'Aantal')}</div><div id="e_rw">${tog(ed.rep, 'rep')}</div><div class="fr"><span>Stopt na</span><span class="wnn">${pill('e_ru', 'date', ed.ru, 'Laatste dag van de herhaling', 'Nooit')}</span></div><p class="mut rpz" id="e_rz" role="status"></p></div></div>`; };
function repSync() {
  const f = $('#e_rf').value, a = $('#e_d').value || today(); if (f !== ed.rf) { if (f === 'w' && (!ed.rep.length || ed.rep.length === 7)) ed.rep = [dow(a)]; if (!f || ed.rf) ed.rn = 1; ed.rf = f; }
  ed.ru = $('#e_ru').value; $('#e_rx').hidden = !f; if (!f) return; const { rep, rp } = repUit(a), g = D(a).getDate();
  $('#e_rn').textContent = ed.rn < 2 ? `${f === 'j' ? 'Elk' : 'Elke'} ${RF[f][0]}` : `Elke ${ed.rn} ${RF[f][1]}`; $('#rnm').disabled = ed.rn < 2; $('#rnp').disabled = ed.rn > 29;
  $('#e_rw').hidden = f !== 'w'; for (const b of document.querySelectorAll('#e_rw button')) b.setAttribute('aria-pressed', ed.rep.includes(+b.dataset.n));
  const z = repZin(rep, rp, ed.f0 && ($('#e_d').value || '') === (ed.d || '') ? ed.f0 : a); $('#e_rz').textContent = z[0].toUpperCase() + z.slice(1) + '.' + (f === 'm' && g > 28 ? ' In kortere maanden op de laatste dag.' : '');
}
function syncDlg() {
  if (!$('#dlg').classList.contains('cal')) return;
  for (const e of document.querySelectorAll('#dlg .pil>input,#dlg .pil>select')) e.parentNode.firstChild.textContent = shown(e) || '';
  if ($('#e_rf')) repSync();
  if ($('#e_xt')) { const c = !!$('#e_c')?.value, was = $('#e_xt').hidden; $('#e_xt').hidden = c; $('#e_xh').hidden = !c; $('#e_sp').classList.toggle('rep', !!ed.rf); if (was && !c) srFit(); }
  if (!$('#e_a')) return; const all = $('#e_a').checked, a = $('#e_m').value, z = $('#e_z').value, d = ($('#e_d') || $('#v_d')).value;
  $('#e_m').parentNode.hidden = $('#e_zr').hidden = all; $('#e_zd').textContent = a && z && z <= a && d ? nice(add(d, 1)) : '';
}
const wanneer = (dId, d, a, b) => { ed.v0 = a || ''; ed.t0 = b || ''; ed.vl = a || ''; return `<div class="grp"><label class="fr"><span>Hele dag</span><input type="checkbox" role="switch" class="swi" id="e_a" ${a ? '' : 'checked'}></label><div class="fr"><span>Begint</span><span class="wnn">${pill(dId, 'date', d, 'Begint, datum', 'Geen datum')}${pill('e_m', 'time', a, 'Begint, tijd', 'Tijd')}</span></div><div class="fr" id="e_zr"><span>Eindigt</span><span class="wnn"><span class="mut" id="e_zd"></span>${pill('e_z', 'time', b, 'Eindigt, tijd', 'Geen')}</span></div></div><p class="thint" id="e_h" role="status"></p>`; };
/* alle handelingen staan bovenaan: x is een rij extra iconen [actie, icoon, naam, attributen] */
const kop = (t, a, x = []) => `<header class="kph${x.length ? ' kx' : ''}"><button class="ib" type="button" data-a="close" aria-label="Annuleer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2>${t}</h2>${x.map(([k, i, n, at = '']) => `<button class="ib" type="button" data-a="${k}" aria-label="${n}" title="${n}" ${at}>${ico(i)}</button>`).join('')}${a ? `<button class="ib ok2" type="button" id="e_ok" data-a="${a}" aria-label="Bewaar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></button>` : '<span></span>'}</header>`;
const totOk = () => { const a = $('#e_m').value, b = $('#e_z').value; if (!b || a === ed.v0 && b === ed.t0 || a && span(a, b)) return true; $('#e_h').textContent = a ? 'De eindtijd moet na de begintijd liggen, met hooguit twaalf uur ertussen.' : 'Kies ook een begintijd.'; $('#e_h').classList.add('cerr'); $(a ? '#e_z' : '#e_m').focus(); return false; };
/* Taakscherm: eerst wat je moet doen, bewerken zit achter Wijzig. Velden: why waarom, sp stappen [{t,u,ok}], kl klaar als, hulp vraag om herschrijven */
/* noemt een stap de chat, dan hoort de link naar de projectchat (veld ch van het hoofdproject) erbij */
const stapU = (s, x) => safe(s.u) || (/\bchat\b/i.test(s.t) ? safe((tops().find(t => new RegExp('\\bchat (van )?(project )?' + t.n.replace(/[^\w ]/g, '.'), 'i').test(s.t)) || topV(x.p))?.ch) : '');
const vgT = {}; document.addEventListener('input', e => { if (e.target.id === 'vgx') vgT[ed.id] = e.target.value; });
/* antwoord vastleggen; ontbreekt het, dan blijft de taak open en opent het scherm bij de vraag */
const vgKan = id => { const x = S.items[id]; if (!x?.vg?.q || x.done || x.vg.ok) return true; const v = (vgT[id] ?? x.vg.x ?? '').trim(); if (v) { if (v !== x.vg.x) mod(id, y => { y.vg.x = v.slice(0, 600); }); delete vgT[id]; return true; }
  if (!$('#dlg').open || ed.id !== id || !$('#vgx')) openTaak(id); setTimeout(() => $('#vgx')?.focus()); toast('Vul eerst in wat ik nodig heb. Dan ga ik verder.'); return false; };
function taakB() {
  const { id, d } = ed, x = S.items[id]; if (!x) return ''; const af = isDone(x, d), sp = arr(x.sp), later = x.d && x.d > today(), h = x.hulp, u = safe(x.u);
  const blok = (k, t) => t ? `<div class="nt"><span>${k}</span><p class="mut">${esc(t)}</p></div>` : '';
  const wie = [x.d ? nice(x.d) : d && nice(d), esc(tms(x)), x.m && esc(x.m) + ' min', x.p && S.projects[x.p] && pnaam(x.p), hard(x)].filter(Boolean).join(', ');
  return `<form method="dialog"><header class="kph kpt"><button class="ib" type="button" data-a="close" aria-label="Sluit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><span></span><button class="ib" type="button" id="tk_w" data-a="tkw" aria-label="Wijzig">${ico('pen')}</button></header>
    <div class="tkt"><h2>${esc(x.t)}</h2>${wie ? `<p class="mut">${wie}</p>` : ''}${af ? `<p class="ok">${TICK}Gedaan</p>` : ''}</div>
    ${h?.ok && h.r && !af ? `<div class="grp antw">${blok('Antwoord op je vraag', h.r)}</div>` : ''}
    ${x.vg ? `<div class="grp antw">${x.vg.ok ? `<div class="nt"><span>Hiermee ben ik verdergegaan</span><p class="mut">${esc(x.vg.r)}</p>${lnk(x.vg.u, 'Openen')}</div>` : blok(af ? 'Ik ga nu verder' : 'Als jij klaar bent, ga ik direct verder', x.vg.t)}${x.vg.q && !x.vg.ok ? `<div class="nt tkq"><label for="vgx">${esc(x.vg.q)}</label>${af ? `<p class="mut">${esc(x.vg.x || 'Niets ingevuld.')}</p>` : `<textarea id="vgx" rows="2" maxlength="600">${esc(vgT[id] ?? x.vg.x)}</textarea>`}</div>` : ''}${chatB(x.vg.k || id, 't')}</div>` : ''}
    ${x.why && !x.wd ? `<div class="grp">${blok('Waarom', x.why)}</div>` : ''}
    ${x.wd ? (af ? '' : wdTerug(d)) + vooruit(vbWeek(d)) : ''}
    ${sp.length && !x.wd ? `<div class="grp stps"><p class="tkh"><span>Stappen</span>${x.rep ? '' : `<span class="mut">${sp.filter(s => s.ok).length} van ${sp.length}</span>`}</p>${sp.map((s, n) => `<div class="tks${s.ok ? ' af' : ''}">${x.rep ? `<p>${n + 1}. ${esc(s.t)}</p>` : `<button type="button" id="sp${n}" data-a="stap" data-n="${n}" role="checkbox" aria-checked="${!!s.ok}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 12.5l4 4 7.500-9"/></svg></i><span>${esc(s.t)}</span></button>`}${s.q && TABS.includes(s.q.split(' ')[0]) && !s.ok ? `<button class="btn ibt" type="button" id="sq${n}" data-a="stapg" data-n="${n}" aria-label="Open in de app">${ico('ga')}</button>` : stapU(s, x) && !s.ok ? `<a class="btn ibt" href="${esc(stapU(s, x))}" target="_blank" rel="noopener" aria-label="${/^https:\/\/wa\.me/.test(s.u || '') ? 'Open WhatsApp' : safe(s.u) ? 'Openen' : 'Open chat'}">${ico(safe(s.u) && !/^https:\/\/wa\.me/.test(s.u) ? 'uit' : 'chat')}</a>` : ''}</div>`).join('')}</div>` : ''}
    ${x.kl || x.n ? `<div class="grp">${blok('Klaar als', x.kl)}${blok('Omschrijving', x.n)}</div>` : ''}
    ${af ? '' : `<div class="grp">${h && !h.ok ? `<div class="nt"><span class="ok">${TICK}${h.w ? 'Ik neem dit over' : 'Vraag verstuurd'}</span><p class="mut">${h.w ? 'Ik doe wat zonder jou kan. Wat overblijft staat' : `${h.x ? esc(h.x) + '<br>' : ''}Je antwoord komt`} ${antwAt(h.at)} in dit scherm. Je krijgt ook een melding.</p></div>` : openB.hulpt ? `<div class="nt tkq"><label for="hlpt">Wat is onduidelijk? Leeg laten mag.</label><textarea id="hlpt" rows="2"></textarea><button class="btn p ibt rs" type="button" id="hlpb" data-a="hulpt" data-v="1" aria-label="Verstuur">${ico('stuur')}</button></div>` : `${x.rep || x.wd || x.k === 'train' ? '' : `<button class="fr" type="button" id="hlpn" data-a="neem"><span>Neem dit over</span><span class="mut">zo ver als kan</span></button>`}<button class="fr" type="button" id="hlpo" data-a="hulpt"><span>Ik snap dit niet</span><span class="mut">${h?.ok ? 'stel nog een vraag' : 'stel een vraag'}</span></button>`}</div>`}
    <div class="tkv"><button class="btn wi${af ? '' : ' p'}" type="button" id="tk_g" data-a="tkg">${ico(af ? 'terug' : 'klaar')}${af ? 'Toch niet klaar' : 'Gedaan'}</button>${af ? '' : x.rep ? (d ? `<button class="btn wi" type="button" data-a="skip">${ico('slaover')}Sla over</button>` : '') : `<button class="btn wi" type="button" id="tk_m" data-a="tkm">${ico('later')}${later ? 'Dag later' : 'Morgen'}</button>`}${TABS.includes(x.go) && !x.wd && !af ? `<button class="btn ibt" type="button" id="tk_go" data-a="tkgo" aria-label="Openen">${ico('ga')}</button>` : ''}${u && !af ? `<a class="btn ibt" href="${esc(u)}" target="_blank" rel="noopener" aria-label="Openen">${ico('uit')}</a>` : ''}</div></form>`;
}
const taakV = () => { const d = $('#dlg'), y = d.scrollTop, f = document.activeElement?.id; d.innerHTML = taakB(); d.scrollTop = y; if (f) document.getElementById(f)?.focus({ preventScroll: true }); };
function openTaak(id, d) { if (!S.items[id]) return; if (S.items[id].wd && WR.m !== d) { for (const k in WR) delete WR[k]; WR.m = d; } ed = { id, d }; openB.hulpt = false; $('#dlg').innerHTML = taakB(); openDlg(1); }
/* checklist in het bewerkscherm: elke stap een eigen regel, onderaan staat altijd een lege. data-i wijst naar de oude stap, zodat link en vinkje blijven */
const stapR = (s, i) => `<div class="sr${s.ok ? ' af' : ''}" data-i="${s.t ? i : ''}"><button type="button" class="srk" data-a="srck" role="checkbox" aria-checked="${!!s.ok}" aria-label="Stap klaar"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 12.5l4 4 7.500-9"/></svg></i></button><textarea class="srt" rows="1" maxlength="300" aria-label="Stap" placeholder="Voeg een stap toe" enterkeyhint="next">${esc(s.t)}</textarea><button type="button" class="srx" data-a="srdel" aria-label="Verwijder stap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>`;
const srs = () => [...document.querySelectorAll('#e_sp .sr')], srT = e => e.querySelector('.srt');
const srNa = (e, t) => { const h = document.createElement('div'); h.innerHTML = stapR({ t: '' }); const n = h.firstChild; srT(n).value = t; e.after(n); return n; };
function srFit() { // hoogte volgt de tekst; precies één lege regel aan het eind, hooguit twaalf stappen
  const o = $('#e_n'); if (o) { o.style.height = '0'; o.style.height = Math.max(96, o.scrollHeight) + 'px'; }
  const l = srs(); if (!l.length) return; if (l.length < 12 && srT(l.at(-1)).value.trim()) srNa(l.at(-1), '');
  for (const e of srs()) { const a = srT(e); a.style.height = '0'; a.style.height = Math.max(48, a.scrollHeight) + 'px'; e.classList.toggle('leeg', !a.value.trim()); }
}
document.addEventListener('input', ev => {
  const a = ev.target; if (a.id === 'e_n') return srFit(); if (!a.classList?.contains('srt')) return;
  if (a.value.includes('\n')) { // Enter of een geplakte lijst: elke regel een eigen stap
    const [t, ...r] = a.value.split('\n'), leeg = !a.value.trim(); a.value = t; let e = a.closest('.sr');
    if (!leeg) { for (const x of r) if (srs().length < 12) { const v = e.nextElementSibling; e = !x.trim() && v && !srT(v).value.trim() ? v : srNa(e, x.trim()); } srT(e).focus(); }
  }
  srFit();
});
document.addEventListener('keydown', ev => { const a = ev.target; if (ev.key !== 'Backspace' || !a.classList?.contains('srt') || a.value) return; const e = a.closest('.sr'), v = e.previousElementSibling; if (!v?.classList.contains('sr')) return; ev.preventDefault(); if (e.nextElementSibling) { e.remove(); ed.sr = 1; } const b = srT(v); b.focus(); b.setSelectionRange(b.value.length, b.value.length); srFit(); });
function openItem(id, d, p) {
  const x = id ? S.items[id] : { t: '', d, tm: null, rep: null, p }; if (!x) return;
  ed = { id, d, sp: arr(x.sp) };
  const cal = calW().length && !x.p, pr = projs();
  $('#dlg').innerHTML = `<form method="dialog">${kop(id ? 'Wijzig' : 'Nieuw', 'save', id ? [...(x.rep && d ? [['skip', 'slaover', `Sla ${nice(d)} over`]] : []), ['del', 'weg', 'Verwijder taak', `data-id="${esc(id)}"`]] : [])}
    <div class="grp"><input type="text" id="e_t" class="ti" value="${esc(x.t)}" placeholder="Titel" aria-label="Titel" autocomplete="off"></div>
    ${wanneer('e_d', x.d || (x.rep ? d : '') || '', x.tm, x.te)}
    ${repVak(x)}
    ${cal || pr.length ? `<div class="grp">${cal ? selRow('Agenda', 'e_c', `<option value="">Planner, als taak</option>${calW().map(([k, c]) => `<option value="${k}" ${!id && k === 'koen' ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}`) : ''}${pr.length ? selRow('Project', 'e_p', prSel(id, x.p, 'Automatisch')) : ''}</div>` : ''}
    <div id="e_xt"><div class="grp stps" id="e_sp"><p class="tkh"><span>Stappen</span></p>${[...arr(x.sp), ...(arr(x.sp).length < 12 ? [{ t: '' }] : [])].map(stapR).join('')}</div>
    <div class="grp"><label class="nt tkq"><span>Omschrijving</span><textarea id="e_n" rows="3" maxlength="2000" placeholder="Extra uitleg">${esc(x.n)}</textarea></label></div></div><p class="thint" id="e_xh" hidden>Stappen en een omschrijving kunnen alleen bij een taak. Kies bij Agenda voor Planner, als taak.</p>
    <div class="grp">${remSel(cal && !id ? null : x.rm === -1 ? null : x.rm ?? 15)}</div>
    ${x.by || safe(x.u) ? `<div class="grp">${x.by ? `<div class="fr"><span>Uiterste datum</span>${hard({ by: x.by })}</div>` : ''}${safe(x.u) ? `<a class="fr" href="${esc(safe(x.u))}" target="_blank" rel="noopener"><span>Link openen</span>${ico('uit')}</a>` : ''}</div>` : ''}</form>`;
  openDlg(1); syncDlg(); srFit();
}
function openSettings() {
  const p = P(); ed = { work: [...p.work], td: [...p.trainDays], th: [...arr(WT().th)] };
  $('#dlg').innerHTML = `<form method="dialog">${kop('Aanpassen', 'saveset')}<div class="two"><label>Trainingen per week<input type="number" id="s_t" min="1" max="7" inputmode="numeric" value="${esc(p.train)}"></label><label>Inleg per maand (€)<input type="number" id="s_a" min="0" inputmode="numeric" value="${esc(p.amount || '')}" placeholder="0"></label></div><span class="mut">Liefst trainen op</span>${tog(ed.td, 'td')}<span class="mut">Werkdagen</span>${tog(ed.work, 'work')}<div class="two"><label>Werk begint<input type="time" id="s_ws" value="${clock(wt('9')[0])}"></label><label>Werk eindigt<input type="time" id="s_wz" value="${clock(wt('9')[1])}"></label></div><span class="mut">Meestal thuis op</span>${tog(ed.th, 'th')}<label class="sb">Dagelijkse gewoontes, maximaal 5</label><p class="mut sb">De bovenste is je minimum op een lichte dag. Leeg maken verwijdert een gewoonte.</p>${[0,1,2,3,4].map(i => `<input type="text" id="s_h${i}" class="sb" aria-label="Gewoonte ${i + 1}" value="${esc(p.habits[i]?.n || '')}">`).join('')}</form>`;
  openDlg(1);
}

/* ---------- Hevy ---------- */
let hv = '';
async function hevy(auto) {
  if (window.GH) { if (!auto) { GH.vraag('hevy'); toast('Aangevraagd. Hevy wordt bij de volgende ronde bijgewerkt.'); } return; }
  if (hv && !auto) return;
  const mcp = await window.claude?.use?.('mcp');
  if (!mcp) { if (!auto) toast('Hevy is hier niet beschikbaar. Je kunt een training wel zelf afvinken.'); return; }
  hv = 'Hevy wordt gelezen…'; draw();
  try {
    const w = { ...(S.meta.hevy?.w || {}) }; let n = 0;
    for (let page = 1; page <= 30; page++) {
      const r = await mcp.callTool('Hevy', 'get_user_workouts', { page, pageSize: 10 });
      let q = r.payload; if (typeof q === 'string') q = JSON.parse(q);
      if (!Array.isArray(q?.workouts)) throw { code: 'shape' };
      let known = 0;
      for (const x of q.workouts) { if (/^Template session/.test(x.description || '')) continue; if (w[x.id]) known++; else n++; w[x.id] = iso(new Date(x.start_time)); }
      if (page >= q.page_count || known) break;
    }
    put('meta', 'hevy', { w, at: Date.now(), on: true }); hv = '';
    if (!auto) toast(n ? `${n} nieuwe ${n === 1 ? 'training' : 'trainingen'} uit Hevy.` : 'Geen nieuwe trainingen in Hevy.');
  } catch (e) { hv = ''; if (!auto) toast(['server_not_connected', 'needs_reauth'].includes(e?.code) ? 'Hevy is niet verbonden. Verbind Hevy opnieuw bij de connectoren in Claude.' : e?.code === 'consent_required' || e?.code === 'not_granted' ? 'Zonder toestemming kan ik Hevy niet lezen.' : 'Hevy lezen lukte niet. Probeer het later opnieuw.'); }
  draw();
}
const autoHevy = () => { const h = S.meta.hevy; if (h?.on && Date.now() - (h.at || 0) > 36e5) hevy(true); };

/* ---------- Apple Agenda ----------
   cal/ev = momentopname uit iCloud, geschreven door de synchronisatie: { ev, cals, win, ok, at, err, done, fail, write }
   calq/{id} = wijziging van hier die nog naar iCloud moet. De pagina zelf heeft geen toegang tot iCloud. */
const C = () => S.cal.ev || {}, calW = () => Object.entries(C().cals || {}).filter(([, c]) => c.w);
/* geen kleur: Koen is vol, Love is open, een andere agenda is gestreept. Taken van de planner krijgen een streepje */
const col = k => ({ koen: 'k0', love: 'k1' })[k] || 'k2';
const cname = k => C().cals?.[k]?.n || k;
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3), clock = m => p2(Math.floor(m / 60) % 24) + ':' + p2(m % 60);
const wasOf = e => ({ t: e.t, d: e.d, tm: e.tm || null });
function evList() {
  const q = S.calq, done = new Set(C().done || []), fail = C().fail || {}, open = Object.entries(q).filter(([id]) => !done.has(id) && !fail[id]), hit = {};
  for (const [id, o] of open) if (o.i) hit[o.i] = { ...o, q: id };
  const shape = (o, q) => ({ ...o, dl: o.d, e: o.tm ? clock(mins(o.tm) + (o.len || 60)) : null, al: o.al == null ? null : [o.al], wait: 1, q });
  return [...(C().ev || []).flatMap(e => { const h = hit[e.i]; return !h ? [e] : h.op === 'del' ? [] : [{ ...e, ...shape(h, h.q), al: h.al === undefined ? e.al : h.al == null ? null : [h.al] }]; }), ...open.filter(([, o]) => o.op === 'add').map(([id, o]) => ({ ...shape(o, id), i: 'q:' + id }))];
}
const evsOn = d => evList().filter(e => e.rep?.length ? opDag(e.rep, e.rp, e.d, d) : e.d <= d && e.dl >= d).map(e => e.rep?.length ? { ...e, d, dl: d } : e).map(e => ({ ...e, tm: e.d < d ? null : e.tm, cont: e.d < d })).sort((a, b) => (a.tm || '00').localeCompare(b.tm || '00'));
const evSub = (e, r) => [e.tm ? (r ? e.e && e.dl === e.d && 'tot ' + esc(e.e) : `${esc(e.tm)}${e.e && e.dl === e.d ? '–' + esc(e.e) : ''}`) : 'hele dag', esc(cname(e.c)), e.loc && esc(e.loc), e.r || e.rep?.length ? 'herhaalt' : '', e.wait && '<em>wacht op synchronisatie</em>'].filter(Boolean).join(', ');
/* korte taken en sport in de agenda zijn afvinkbaar. Het vinkje staat alleen in de planner (days/{dag}.ev); Apple Agenda verandert niet. Per naam aan of uit te zetten (meta/tk) */
const SPT = /\b(sport\w*|gym|\w*train(en|ing)\w*|fitness|hardlopen|yoga|zwemmen)\b/i, NTK = /jarig|verjaardag|trouwdag|bruiloft|afspraak|kennis ?ma|doorbreng|plannen maken/i;
const TKW = /\b(planten|water geven|bellen|mailen|appen|sturen|versturen|betalen|overmaken|doorgeven|aanvragen|regelen|opruimen|schoonmaken|stofzuigen|dweilen|wassen|strijken|poetsen|boodschappen|ophalen|wegbrengen|terugbrengen|inleveren|bestellen|invullen|opzeggen|verlengen|controleren|checken|kopen|vervangen|afval|vuilnis|kliko|container|kattenbak|voeren|verschonen|\w*(halen|brengen|zetten|ruimen|leveren|vullen|sturen|wassen|pakken|printen|hangen|laden|boeken|melden|maken)|reserveren|repareren|monteren|installeren|annuleren|plaatsen|inschrijven|tanken|koken|snoeien|maaien|scannen|updaten|apk|\w*angifte|\w+controle|\w*evaluatie)\b/i;
const tkKey = e => e.t.trim().toLowerCase(), oneDay = e => !e.cont && e.d === e.dl;
const isTk = e => { if (!oneDay(e)) return false; const z = (S.meta.tk || {})[tkKey(e)]; if (z != null) return z; const sp = SPT.test(e.t); return !e.x && !NTK.test(e.t) && (sp || TKW.test(e.t)) && (!e.tm || (e.len || 60) <= (sp ? 180 : 120)); };
const evKey = e => evsOn(e.d).filter(x => tkKey(x) === tkKey(e)).length > 1 ? tkKey(e) + '|' + (e.tm || '') : tkKey(e);
/* code van een agenda-item voor de widget: een getal uit het willekeurige agenda-id, dus zonder naam. Zelfde rekenregel in sync/stand.py van de privé-opslag */
const evCode = e => { let h = 2166136261; for (const c of e.i.replace(/^q:/, 'planner-') + '|' + e.d) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
const evZet = (x, k, on) => { x.ev = Object.fromEntries([...Object.entries(x.ev || {}).filter(y => y[0] !== k), ...(on ? [[k, 1]] : [])]); };
const evDone = e => isTk(e) && (SPT.test(e.t) ? trained().has(e.d) : !!(day(e.d).ev || {})[evKey(e)]);
const evRow = (e, r, cls = '', [a, b, c] = pjV(projE(e))) => `<li class="it ev${a}${cls}${evDone(e) ? ' done' : ''}"${b}>${isTk(e) ? check('v' + e.i + e.d, evDone(e), `data-a="evck" data-i="${esc(e.i)}" data-d="${e.d}"`, e.t) : `<span class="evm" aria-hidden="true"><i class="${col(e.c)}"></i></span>`}${c}<button class="tx" data-a="ev" data-i="${esc(e.i)}">${esc(e.t)}<small>${evSub(e, r)}</small></button>${r && e.tm ? `<span class="rt">${esc(e.tm)}</span>` : ''}</li>`;
const dayRows = d => [...evsOn(d).map(e => [e.tm || '00', evRow(e, 1)]), ...itemsOn(d).map(i => [i.tm || '99', itemRow(i, d, false, 1)])].sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]).join('');

/* bezet, vrij en conflicten */
const TRAVEL = 30; // reistijd bij een locatie
const FEEST = new Set(['2026-12-25', '2026-12-26', '2027-01-01', '2027-03-29', '2027-04-27', '2027-05-06', '2027-05-17', '2027-12-25', '2027-12-26']);
/* vrij alleen op een feestdag of als het in de eigen agenda staat; 'Vrij' in Love kan ook van de ander zijn */
const isOff = d => FEEST.has(d) || evsOn(d).some(e => e.c === 'koen' && (!e.tm || e.cont) && /^(vrij|verlof|vakantie|feestdag)\b(?! houden)/i.test(e.t.trim()));
const occ = (d, not) => [...evsOn(d).filter(e => e.tm && e.i !== not).map(e => ({ k: 'ev', id: e.i, x: e, t: e.t, s: mins(e.tm), z: e.dl > d ? 1440 : mins(e.tm) + (e.len || 60), loc: e.loc || '' })), ...itemsOn(d).filter(i => i.tm && !isDone(i, d) && i.id !== not).map(i => ({ k: 'it', id: i.id, x: i, t: i.t, s: mins(i.tm), z: mins(i.tm) + tlen(i), loc: '' }))].sort((a, b) => a.s - b.s);
/* werktijd. profile.wt = {v: vanaf, s, z, th: thuiswerkdagen}. meta.wd = {dag: 'n' | 'o' | 'l' | 'm'}: is er ruimte voor taken, en zo ja in welk dagdeel (ochtend, lunch, middag).
   Koen vult dat zelf in; zijn werkafspraken worden nergens gevraagd of bewaard. Kleine taken (hooguit 30 minuten, twee per dag) mogen dan in dat dagdeel. Niet ingevuld of nee: werktijd blijft vrij van taken */
const KLEIN = 30, WT = () => P().wt || {}, wt = d => { const w = WT(); return w.s && w.z && d >= (w.v || '') ? [mins(w.s), mins(w.z)] : [540, 1050]; };
const isWerk = d => P().work.includes(dow(d)) && !isOff(d), thuis = d => isWerk(d) && d >= (WT().v || '9') && arr(WT().th).includes(dow(d));
const DDL = { o: 'Ochtend', l: 'Lunch', m: 'Middag' }, wdv = d => (S.meta.wd || {})[d];
const ruimte = d => { const k = wdv(d), [a, z] = wt(d); return { o: [a, 720], l: [720, 810], m: [810, z] }[k] || null; };
/* rustige werkdagen: Koen vult zelf in, op volgorde van de week. Niet ingevuld = geen taken onder werktijd */
const wdDagen = m => reeks(m, add(m, 6)).filter(d => d >= today() && d >= (WT().v || '9') && isWerk(d));
const wdLijst = m => { const sg = (d, l, n) => `<div class="seg vt" style="--n:${l.length}" role="group" aria-label="${n}, ${nice(d)}">${l.map(([v, t, on]) => `<button id="wd${v}${l.length}${d.replace(/-/g, '')}" data-a="wdk" data-d="${d}" data-v="${v}" aria-pressed="${on}">${t}</button>`).join('')}</div>`;
  return `<ul class="wdl">${wdDagen(m).map(d => { const w = wdv(d), ja = !!DDL[w];
    return `<li><div><b>${DN[dow(d) - 1]} ${D(d).getDate()}</b>${thuis(d) ? '<small>thuis</small>' : ''}</div>${sg(d, [['n', 'Nee', w === 'n'], [ja ? w : 'l', 'Ja', ja]], 'Ruimte voor taken')}${ja ? sg(d, Object.entries(DDL).map(([k, t]) => [k, t, k === w]), 'Wanneer') : ''}</li>`; }).join('')}</ul><p class="mut">Bij ja plan ik hooguit twee korte taken in dat dagdeel, van maximaal 30 minuten.</p>`; };
function werkVrij(d, m, len, klein, B) {
  if (!isWerk(d)) return true; const [a, z] = wt(d); if (m >= z || m + len <= a) return true;
  const r = ruimte(d); if (!klein || len > KLEIN || !r || d < (WT().v || '9') || m < r[0] || m + len > r[1]) return false;
  return B.filter(x => x.k !== 'ev' && x.s < z && x.z > a).length < 2;
}
const gapFor = (a, b) => (a.loc || b.loc) && a.loc !== b.loc ? TRAVEL : 0;
function freeSlot(from, len, pref, not, days = 10, loc = '', klein = false, vast = []) {
  const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes() + 30;
  for (let i = 0; i < days; i++) {
    const d = add(from, i), B = [...occ(d, not), ...vast.filter(v => v.d === d)];
    const c = []; for (let m = 420; m + len <= 1290; m += 30) c.push(m);
    if (pref) { const p = mins(pref); if (!c.includes(p)) c.push(p); c.sort((a, b) => Math.abs(a - p) - Math.abs(b - p) || a - b); }
    const ok = c.find(m => (d !== today() || m >= nowM) && werkVrij(d, m, len, klein, B) && B.every(b => { const g = gapFor({ loc }, b); return m >= b.z + g || m + len + g <= b.s; }));
    if (ok !== undefined) return { d, tm: clock(ok) };
  }
  return null;
}
/* gemiste taken: per dag het vrije moment dat het dichtst bij de oude tijd ligt. Dichtbij in tijd weegt zwaarder dan snel.
   In werktijd alleen volgens werkVrij, liever niet op feestdagen en vrijgehouden dagen, en voor de uiterste datum. Vanaf anderhalf uur na nu, dan is er altijd nog een melding. */
const BUSY = /vrij ?houden|vakantie|weekend weg/i;
function plekken(x, vast, van = today(), tot = 13) {
  const t = van, nu = today(), n = new Date(), nowM = n.getHours() * 60 + n.getMinutes() + 90, len = tlen(x), out = [], max = x.by && x.by >= t ? Math.min(tot, diff(t, x.by)) : tot;
  for (let i = 0; i <= max; i++) {
    const d = add(t, i), work = isWerk(d), klein = !!x.m && x.m <= KLEIN, straf = FEEST.has(d) || /-12-(24|31)$/.test(d) || evsOn(d).some(e => !e.tm && BUSY.test(e.t)) ? 240 : 0;
    const B = [...occ(d, x.id), ...vast.filter(v => v.d === d)], p = x.tm ? Math.round(mins(x.tm) / 15) * 15 : work ? 1140 : 600, c = [p]; for (let m = 480; m + len <= 1290; m += 30) if (m !== p) c.push(m);
    const vrij = c.sort((a, b) => Math.abs(a - p) - Math.abs(b - p) || a - b).filter(m => m + len <= 1440 && (d !== nu || m >= nowM) && werkVrij(d, m, len, klein, B) && B.every(b => { const g = gapFor({ loc: '' }, b); return m >= b.z + g || m + len + g <= b.s; }));
    const m1 = vrij[0], m2 = vrij.find(m => Math.abs(m - m1) >= 120); // hooguit twee momenten per dag
    for (const m of [m1, m2]) if (m !== undefined) out.push({ d, tm: clock(m), s: m, z: m + len, loc: '', k: straf + i * 60 + Math.abs(m - p) * 2 });
    /* onder werktijd: liefst op een thuiswerkdag, en dan rond de lunch */
    if (work && klein) { const [a, z] = wt(d), w = vrij.filter(m => m >= a && m + len <= z).sort((e, f) => Math.abs(e - 750) - Math.abs(f - 750))[0]; if (w !== undefined) out.push({ d, tm: clock(w), s: w, z: w + len, loc: '', w: 1, k: straf + i * 60 + (thuis(d) ? -30 : 150) }); }
  }
  return out.sort((a, b) => a.k - b.k || a.d.localeCompare(b.d));
}
/* voorstellen staan altijd op volgorde van tijd; zonder voorstel achteraan */
const chron = l => l.sort((a, b) => ((a.v?.d || '9') + (a.v?.tm || '')).localeCompare((b.v?.d || '9') + (b.v?.tm || '')));
const lateOf = t => all().filter(i => !i.rep && i.d && i.d < t && !i.done && !(i.fq && frEind(i.fq.length > 7 ? 'w' : 'm', i.fq) < t)).sort((a, b) => (a.by || '9').localeCompare(b.by || '9') || a.d.localeCompare(b.d)), alt = {};
function voorstel(t) { const vast = []; return chron(lateOf(t).map(x => { const l = plekken(x, vast), v = l.length ? l[(alt[x.id] || 0) % l.length] : null; if (v) vast.push(v); return { x, v, n: l.length }; })); }
const hpRij = ({ x, v, n }) => { const id = `data-id="${esc(x.id)}"`, dag = v && evsOn(v.d).filter(e => !e.tm).map(e => e.t)[0];
    const pj = pjV(projI(x)); return `<li class="it hp${pj[0]}"${pj[1]}>${ckT('h', x.id)}${pj[2]}<button class="tx" data-a="edit" ${id}>${ttl(x.t)}<small>${!x.d ? 'nog geen datum' : x.d < today() ? `was ${nice(x.d)}${x.tm ? ' ' + esc(x.tm) : ''}` : nice(x.d) + ', nog geen tijd'}${x.by ? (x.by < today() ? ', uiterste datum voorbij' : ', uiterlijk ' + nice(x.by)) : ''}</small>${v ? (dag ? `<small>${nice(v.d)} ook: ${esc(dag)}</small>` : '') : '<small>Geen vrij moment gevonden. Kies zelf een moment.</small>'}</button><div class="row">${v ? `<button class="btn p wi" data-a="plek" ${id} data-d="${v.d}" data-tm="${v.tm}">${ico('plan')}${nice(v.d)} ${v.tm}</button>` : ''}${n > 1 ? `<button class="btn ibt" data-a="ander" ${id} aria-label="Ander moment">${ico('ander')}</button>` : ''}<button class="btn ibt" data-a="edit" ${id} aria-label="Zelf kiezen">${ico('pen')}</button><button class="btn ibt" data-a="del" ${id} aria-label="Laat los">${ico('weg')}</button></div></li>`; };
/* vooruitblik: de inhoud van de taak met veld wd ('Bereid je week voor'). Alles wat je voor een week moet regelen op een plek; de Agenda toont op zondag een kaart die hem opent */
const inWk = (x, m) => x.d >= m && x.d <= add(m, 6);
const losse = m => { const t = today(), van = m > t ? m : t, vast = [];
  return chron([...lateOf(t), ...all().filter(i => !i.rep && !i.done && !i.tm && (!i.d || i.d >= t && inWk(i, m)))].map(x => {
    let l = plekken(x, vast, van, diff(van, add(m, 6))); if (x.d && inWk(x, m)) l = [...l.filter(p => p.d === x.d), ...l.filter(p => p.d !== x.d)];
    const v = l.length ? l[(alt[x.id] || 0) % l.length] : null; if (v) vast.push(v); return { x, v, n: l.length }; })); };
const vbWeek = d => add(mon(d || today()), 7);
const vbIn = m => { const x = all().find(i => i.wd); if (x) openTaak(x.id, add(m, -1)); };
/* onderaan deze week, na zondag: alleen op zondag en zolang de week nog niet is voorbereid */
const vbKaart = () => {
  const t = today(), m = vbWeek(t), x = dow(t) === 7 && all().find(i => i.wd && on(i, t)); if (!x || isDone(x, t)) return '';
  const n = Math.max(0, doelWk(m) - trainWk(m) - planned(m).length) + losse(m).length, w = wdDagen(m).filter(d => !wdv(d)).length;
  return `<button class="card fr vbg" id="vbg" data-a="edit" data-id="${esc(x.id)}" data-d="${t}"><span>Vooruitblik volgende week<small class="mut">${nice(m)} tot en met ${nice(add(m, 6))}. ${[n && `Nog ${n} in te plannen`, w && `${cnt(w, 'werkdag', 'werkdagen')} in te vullen`].filter(Boolean).join(', ') || 'Alles heeft een tijd'}</small></span>${ico('ga')}</button>`;
};
const vbDlg = () => !!($('#dlg').open && $('#vb'));
let terug = null; /* taak geopend vanuit de vooruitblik: na sluiten kom je daar terug */
function vooruit(m) {
  const t = today(), ds = reeks(m, add(m, 6)).filter(d => d >= t); if (!ds.length) return '';
  const pl = planned(m), nog = Math.max(0, doelWk(m) - trainWk(m) - pl.length), l = losse(m), wd = wdDagen(m), n = nog + l.length;
  const af = ds.reduce((a, d) => a + evsOn(d).length, 0), ta = ds.reduce((a, d) => a + itemsOn(d).filter(i => !isDone(i, d)).length, 0), dr = ds.map(d => [d, evsOn(d).length + itemsOn(d).length]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const deel = (h, r, b) => `<div class="vbd"><h3>${h}${r ? `<span>${r}</span>` : ''}</h3>${b}</div>`;
  const tr = pl.flatMap(d => [...itemsOn(d).filter(x => x.k === 'train' && !isDone(x, d)).map(x => `<button class="btn" data-a="edit" data-id="${esc(x.id)}" data-d="${d}">${DN[dow(d) - 1]} ${D(d).getDate()}${x.tm ? ', ' + esc(x.tm) : ''}</button>`)]);
  return `<div class="vrb" id="vb"><p class="mut">Week van ${nice(m)}. ${n ? `Nog ${n} in te plannen` : 'Alles heeft een tijd'}. ${cnt(af, 'afspraak', 'afspraken')} en ${cnt(ta, 'taak', 'taken')}${dr[1] ? `, drukste dag is ${nice(dr[0])}` : ''}.</p>
  ${wd.length ? deel('Ruimte voor taken?', `${wd.filter(wdv).length} van ${wd.length} ingevuld`, wdLijst(m)) : ''}
  ${deel('Trainingen', `${trainWk(m) + pl.length} van ${doelWk(m)}`, `${tr.length ? `<div class="row vbt">${tr.join('')}</div>` : ''}${nog ? `<button class="btn p wi" id="pt" data-a="plantrain">${ico('plan')}Plan ${cnt(nog, 'training', 'trainingen')}</button>` : `<p class="ok">${TICK}Alles gepland</p>`}`)}
  ${deel('Taken zonder tijd', l.length ? String(l.length) : '', l.length ? `<ul>${(openB.vbl ? l : l.slice(0, 4)).map(hpRij).join('')}</ul>${l.length > 4 ? foldB('vbl', openB.vbl ? 'Toon minder' : `Toon nog ${l.length - 4}`) : ''}` : `<p class="ok">${TICK}Alles heeft een tijd</p>`)}</div>`.replace(/<button (?!type)/g, '<button type="button" ');
}
function herplan(t) {
  const l = voorstel(t); if (!l.length) return '';
  return `<section class="card" id="herplan"><header><h2>Geef een nieuw moment</h2><span class="mut">${cnt(l.length, 'taak', 'taken')}</span></header><ul>${(openB.hp ? l : l.slice(0, 2)).map(hpRij).join('')}</ul>${l.length > 2 ? foldB('hp', openB.hp ? 'Toon minder' : `Toon nog ${l.length - 2}`) : ''}${l.filter(o => o.v).length > 1 && (openB.hp || l.length <= 2) ? `<div class="row"><button class="btn wi" data-a="plekall">${ico('klaar')}Alle voorstellen overnemen</button></div>` : ''}</section>`;
}
const verplaats = (id, d, tm) => mod(id, x => { if (x.te) x.te = clock(mins(tm) + tlen(x)); x.d = d; x.tm = tm; });
function clashes(days = 14) {
  const out = [], t = today(); if (!C().ok) return out;
  for (let i = 0; i < days; i++) { const d = add(t, i), B = occ(d); for (let a = 0; a < B.length; a++) for (let b = a + 1; b < B.length; b++) { const x = B[a], y = B[b]; if (x.k === 'it' && y.k === 'it' && x.id === y.id) continue; const lap = y.s < x.z; if (lap || y.s < x.z + gapFor(x, y)) out.push({ d, x, y, lap }); } }
  return out.slice(0, 5);
}
const canMove = b => b.k === 'it' ? !b.x.rep : !!C().cals?.[b.x.c]?.w && !b.x.x && !b.x.wait;
/* per botsing een kaartje: wat kan schuiven, waarmee het botst en het nieuwe moment. Voorstellen houden rekening met elkaar, dus nooit twee keer hetzelfde moment */
const clashRows = () => { const vast = [], gehad = new Set(); return clashes().map(c => {
    const m = [c.y, c.x].filter(canMove).sort((a, b) => (a.k === 'ev') - (b.k === 'ev'))[0], o = m === c.y ? c.x : c.y, tt = q => `${clock(q.s)} tot ${clock(q.z)}`;
    if (m && gehad.has(m.k + m.id)) return ''; if (m) gehad.add(m.k + m.id);
    const s = m && freeSlot(c.d, m.z - m.s, m.x.tm, m.id, 10, m.loc, m.k === 'it' && !!m.x.m && m.x.m <= KLEIN, vast);
    if (s) vast.push({ d: s.d, s: mins(s.tm), z: mins(s.tm) + m.z - m.s, loc: m.loc });
    const w = m || c.y, id = `data-id="${esc(w.id)}"`, pj = pjV(w.k === 'it' ? projI(w.x) : projE(w.x)), op = w.k === 'it' ? `data-a="edit" ${id} data-d="${c.d}"` : `data-a="ev" data-i="${esc(w.id)}"`;
    return `<li class="it hp clash${pj[0]}"${pj[1]}>${pj[2]}<button class="tx" ${op}>${ttl(w.t)}<small>${nice(c.d)}, ${tt(w)}</small><small>${c.lap ? 'Overlapt met' : `Minder dan ${TRAVEL} minuten reistijd vanaf of naar`} ${ttl(o.t)}, ${tt(o)}</small>${s ? '' : `<small>${m ? 'Geen vrij moment gevonden in de komende tien dagen.' : 'Deze kan ik niet verzetten, dat beslis je zelf.'}</small>`}</button>${m ? `<div class="row">${s ? `<button class="btn p wi" data-a="fix" data-k="${m.k}" ${id} data-d="${s.d}" data-tm="${s.tm}">${ico('plan')}Verzet naar ${s.d === c.d ? '' : nice(s.d) + ' '}${s.tm}</button>` : ''}<button class="btn ibt" ${op} aria-label="Zelf kiezen">${ico('pen')}</button></div>` : ''}</li>`; }).filter(Boolean); };
const clashCard = () => { const l = clashRows(); return l.length ? `<section class="card note"><header><h2>Conflicten</h2><span class="mut">komende 14 dagen</span></header><ul>${l.join('')}</ul></section>` : ''; };

/* status */
let calMsg = '';
const stamp = n => new Date(n).toLocaleString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function calLine() {
  const c = C(), f = Object.entries(c.fail || {}).filter(([id]) => S.calq[id]), n = Object.keys(S.calq).filter(id => !(c.done || []).includes(id) && !(c.fail || {})[id]).length;
  if (!c.at) return '<p class="mut calb">Apple Agenda is nog niet gekoppeld.</p>';
  const old = c.ok && Date.now() - c.ok > 15 * 36e5;
  return `<div class="calb"><div class="row sp"><span class="mut" role="status">${calMsg || (c.ok ? `Agenda bijgewerkt ${stamp(c.ok)}${old ? ' (verouderd)' : ''}` : 'Nog niet gelukt om je agenda te lezen')}${n ? `. ${n} ${n === 1 ? 'wijziging wacht' : 'wijzigingen wachten'}` : ''}</span>${S.meta.calset?.trig ? '<button class="ib" id="calb" data-a="calnow" aria-label="Agenda nu synchroniseren">' + IC.sync + '</button>' : ''}</div>${c.err ? `<p class="cerr">Fout op ${stamp(c.at)}: ${esc(c.err)}</p>` : ''}${f.map(([id, m]) => `<p class="cerr">${esc(S.calq[id].t || 'Verwijderen')}: ${esc(m)} <button class="btn ibt" data-a="qdrop" data-id="${esc(id)}" aria-label="Sluit melding">${ico('sluit')}</button></p>`).join('')}</div>`;
}
const legend = () => { const c = Object.entries(C().cals || {}); return c.length ? `<div class="row leg">${c.map(([k, v]) => `<span><i class="${col(k)}"></i>${esc(v.n)}</span>`).join('')}<span><i class="pl"></i>Planner</span></div>` : ''; };
async function calNow() {
  if (window.GH) { GH.vraag('cal'); calMsg = 'Aangevraagd. Gebeurt bij de volgende ronde'; return draw(); }
  const id = S.meta.calset?.trig, m = await window.claude?.use?.('mcp'); if (!id || !m) return toast('Handmatig synchroniseren kan hier niet. Het gebeurt automatisch volgens schema.');
  calMsg = 'Synchronisatie wordt gestart…'; draw(); const was = C().at;
  try { await m.callTool('Claude Code Remote', 'fire_trigger', { trigger_id: id }); calMsg = 'Synchronisatie loopt, dit duurt een paar minuten'; setTimeout(() => { if (C().at === was) { calMsg = ''; draw(); } }, 6e5); }
  catch (e) { calMsg = `Starten via de knop lukte niet (${esc(e?.code || 'onbekende fout')}). De automatische synchronisatie gaat gewoon door`; }
  draw();
}
let calSeen = 0;
function calClean() { const c = C(); if (c.at !== calSeen) { calSeen = c.at; calMsg = ''; } for (const id of c.done || []) if (S.calq[id]) put('calq', id, null); }
function queue(o, msg) { const id = uid(); put('calq', id, { ...o, at: Date.now() }); toast(msg, () => { if ((C().done || []).includes(id) || !S.calq[id]) return toast('Al verwerkt in je agenda.'); put('calq', id, null); }); return id; }
/* een nog niet verstuurde wijziging wordt vervangen in plaats van gestapeld */
function change(e, o) {
  if (e.q) { const q = S.calq[e.q]; if (q) { if (!o) { put('calq', e.q, null); if (q.op === 'add') return toast('Verwijderd.', () => put('calq', e.q, q)); } else { put('calq', e.q, { ...q, ...o }); return toast('Aangepast. Gaat mee met de volgende synchronisatie.'); } e = (C().ev || []).find(x => x.i === e.i) || e; } }
  queue({ op: o ? 'edit' : 'del', c: e.c, i: e.i, was: wasOf(e), ...(o || {}) }, o ? 'Aangepast. Gaat mee met de volgende synchronisatie.' : 'Verwijderd. Gaat mee met de volgende synchronisatie.');
}
const REM = [['', 'Geen'], [0, 'Op het moment zelf'], [10, '10 minuten ervoor'], [15, '15 minuten ervoor'], [30, '30 minuten ervoor'], [60, '1 uur ervoor'], [1440, '1 dag ervoor']];
const remTxt = m => m === 0 ? 'op het moment zelf' : m % 1440 === 0 ? `${m / 1440} ${m === 1440 ? 'dag' : 'dagen'} ervoor` : m % 60 === 0 ? `${m / 60} uur ervoor` : `${m} minuten ervoor`;
const remSel = v => selRow('Melding', 'e_al', `${REM.some(r => r[0] === v) || v == null ? '' : `<option value="${v}" selected>${remTxt(v)}</option>`}${REM.map(([a, n]) => `<option value="${a}" ${(v ?? '') === a ? 'selected' : ''}>${n}</option>`).join('')}`);
const tkRow = e => oneDay(e) ? `<div class="grp"><label class="fr"><span>Afvinkbaar</span><input type="checkbox" role="switch" class="swi" id="e_tk" ${isTk(e) ? 'checked' : ''}></label></div><p class="thint">Geldt voor elke afspraak met deze naam. Het vinkje staat alleen in je planner.</p>` : '';
const pjRow = e => tops().length ? `<div class="grp">${selRow('Project', 'e_pj', prSel('e_pj', (S.meta.evp || {})[tkKey(e)] || '', `Automatisch${auto(e.t) ? ': ' + esc(S.projects[auto(e.t)].n) : ''}`))}</div><p class="thint">Geldt voor elke afspraak met deze naam. Apple Agenda verandert niet.</p>` : '';
function openEv(i) {
  const e = evList().find(x => x.i === i); if (!e) return; ed = { ev: e };
  const w = C().cals?.[e.c]?.w && !e.x;
  $('#dlg').innerHTML = `<form method="dialog">${kop(w ? 'Wijzig' : 'Details', w && 'evsave', w ? [['evdel', 'weg', 'Verwijder afspraak']] : [])}
    ${w ? `<div class="grp"><input type="text" id="v_t" class="ti" value="${esc(e.t)}" placeholder="Titel" aria-label="Titel" autocomplete="off"></div>${wanneer('v_d', e.d, e.tm, e.tm && clock(mins(e.tm) + (e.len || 60)))}<div class="grp"><div class="nt"><span>Agenda</span><p class="mut">${evSub(e)}</p></div></div><div class="grp">${remSel(e.al?.[0])}</div>${pjRow(e)}${tkRow(e)}${e.r ? '<p class="thint">Je past alleen deze ene keer aan, niet de hele reeks.</p>' : ''}`
    : `<div class="grp"><div class="nt"><b>${esc(e.t)}</b><p class="mut">${nice(e.d)}, ${evSub(e)}</p></div>${e.al?.length ? `<div class="fr"><span>Melding</span><span class="mut">${e.al.map(remTxt).join(', ')}</span></div>` : ''}</div>${pjRow(e)}${tkRow(e)}<p class="thint">${e.x ? 'Deze afspraak is van of met anderen en wordt hier nooit gewijzigd.' : 'Alleen lezen. Aanpassen doe je in Apple Agenda.'}</p>`}</form>`;
  openDlg(1); syncDlg();
}

/* maand */
let wkView = 'week', moM = today().slice(0, 7), moD = today();
const vtog = () => `<div class="seg vt" role="group" aria-label="Weergave">${[['week', 'Week'], ['maand', 'Maand']].map(([k, n]) => `<button id="vt${k}" data-a="wview" data-v="${k}" aria-pressed="${wkView === k}">${n}</button>`).join('')}</div>`;
function vMonth() {
  const f = moM + '-01', s = mon(f), n = new Date(+moM.slice(0, 4), +moM.slice(5), 0).getDate(), rows = Math.ceil((dow(f) - 1 + n) / 7), t = today();
  const cell = d => { const m = [...evsOn(d).map(e => [col(e.c), e.t]), ...itemsOn(d).map(i => ['', i.t])]; return `<button class="md ${d.slice(0, 7) === moM ? '' : 'out'} ${d === t ? 'now' : ''}" id="m${d}" data-a="mday" data-d="${d}" aria-pressed="${d === moD}" aria-label="${nice(d)}, ${m.length} gepland"><b>${D(d).getDate()}</b><span class="mk">${m.slice(0, 4).map(x => `<i class="${x[0] || 'pl'}"></i>`).join('')}</span></button>`; };
  const mr = dayRows(moD);
  return `<div class="hero sub nav"><h1>${ML[+moM.slice(5) - 1]} ${moM.slice(0, 4)}</h1><div class="row"><button class="btn" data-a="mo" data-n="-1" aria-label="Vorige maand">${ico('terug')}</button><button class="btn" data-a="mo" data-n="1" aria-label="Volgende maand">${ico('verder')}</button></div></div><div class="strips one">${vtog()}${moM === t.slice(0, 7) && moD === t ? '' : `<div class="row"><button class="btn wi" data-a="mo" data-n="0">${ico('nu')}Vandaag</button></div>`}</div>
  <section class="card"><div class="mg" aria-hidden="true">${DN.map(x => `<span class="mut">${x}</span>`).join('')}</div><div class="mg">${Array.from({ length: rows * 7 }, (_, i) => cell(add(s, i))).join('')}</div>${legend()}</section>
  <section class="card" data-day="${moD}"><header><h2>${DL[dow(moD) - 1]} ${D(moD).getDate()} ${ML[D(moD).getMonth()]}</h2><button class="ib" data-a="new" data-d="${moD}" aria-label="Toevoegen op ${nice(moD)}">${IC.add}</button></header>${mr ? `<ul>${mr}</ul>` : '<p class="mut">Niets gepland.</p>'}${calLine()}</section>`;
}

/* ---------- handelingen ---------- */
const mod = (id, f) => { const x = JSON.parse(JSON.stringify(S.items[id])); f(x); put('items', id, x); };
function removeItem(id) { const old = S.items[id]; if (!old) return; put('items', id, null); toast('Verwijderd.', () => put('items', id, old)); }
const A = {
  pushon: () => { GH.aan().then(s => { if (s) { put('meta', 'push', s); toast('Meldingen staan aan.'); } draw(true); }).catch(() => toast('Aanzetten lukte niet. Probeer het opnieuw.')); return false; },
  habit: b => setDay(today(), x => { x.h = { ...x.h, [b.id]: !(x.h || {})[b.id] }; x.hs = { ...x.hs, [b.id]: after(x.hs?.[b.id]) }; }),
  feel: b => { more = false; setDay(today(), x => { x[b.k] = x[b.k] === +b.v ? null : +b.v; }); },
  water: b => setDay(today(), x => { x.w = Math.max(0, Math.min(20, glasses(today()) + +b.v)) - (x.ww || 0); }),
  more: () => { more = !more; },
  train: () => setDay(today(), x => { x.trained = !x.trained; x.hs = { ...x.hs, train: after(x.hs?.train) }; }),
  hevy: () => hevy(), calnow: () => { calNow(); }, qdrop: b => put('calq', b.id, null), ev: b => { openEv(b.i); return false; },
  wview: b => { wkView = b.v; }, mday: b => { moD = b.d; if (b.d.slice(0, 7) !== moM) moM = b.d.slice(0, 7); }, mo: b => { if (+b.n) { const x = new Date(+moM.slice(0, 4), +moM.slice(5) - 1 + +b.n, 1, 12); moM = iso(x).slice(0, 7); moD = moM === today().slice(0, 7) ? today() : iso(x); } else { moM = today().slice(0, 7); moD = today(); } },
  evdel: () => { $('#dlg').close(); change(ed.ev, null); },
  evsave: () => { const t = $('#v_t').value.trim(), d = $('#v_d').value; if (!t || !d) { $(t ? '#v_d' : '#v_t').focus(); return false; } if (!totOk()) return false; const al = $('#e_al').value, a = $('#e_m').value, z = $('#e_z').value, same = a === ed.v0 && z === ed.t0; $('#dlg').close(); change(ed.ev, { t, d, tm: a || null, len: same ? ed.ev.len || 60 : a && z && span(a, z) || 60, ...(String(ed.ev.al?.[0] ?? '') !== al ? { al: al === '' ? null : +al } : {}) }); },
  fix: b => { if (b.k === 'it') { const o = S.items[b.id]; mod(b.id, x => { if (x.te) x.te = clock(mins(b.tm) + tlen(x)); x.d = b.d; x.tm = b.tm; }); toast('Verzet.', () => put('items', b.id, o)); } else { const e = evList().find(x => x.i === b.id); if (e) change(e, { t: e.t, d: b.d, tm: b.tm, len: e.len || 60 }); } },
  invest: b => { const v = { ...(S.meta.invest || {}) }; v[b.m] = v[b.m] ? 0 : (P().amount || 1); v.at = { ...v.at, [b.m]: after(v.at?.[b.m]) }; put('meta', 'invest', v); },
  evck: b => {
    const e = evsOn(b.d).find(x => x.i === b.i); if (!e) return;
    if (SPT.test(e.t)) {
      if (b.d > today()) return toast('Een training vink je af op de dag zelf.');
      if (evDone(e) && !day(b.d).trained) return toast('Deze training komt uit Hevy en blijft staan.');
      kort(b.i); return setDay(b.d, x => { x.trained = !x.trained; x.hs = { ...x.hs, train: after(x.hs?.train) }; });
    }
    kort(b.i); const k = evKey(e), on = !evDone(e); const c = 'e' + evCode(e); setDay(b.d, x => { evZet(x, k, on); x.hs = { ...x.hs, [c]: after(x.hs?.[c]) }; });
  },
  item: b => { const x = S.items[b.id]; if (!x) return; if (!vgKan(b.id)) return false; kort(b.id); if (x.rep) setDay(b.d, y => { y.r = { ...y.r, [b.id]: !(y.r || {})[b.id] }; }); else mod(b.id, y => { y.done = !y.done; y.dd = y.done ? today() : null; }); },
  dump: () => {
    const ls = ($('#dump').value || '').split('\n').map(s => s.trim()).filter(Boolean); if (!ls.length) return $('#dump').focus();
    const ids = [], out = [];
    ls.forEach((l, i) => { const r = parse(l), id = uid() + i; if (r.rep) r.from = r.d ? r.d : r.tm && r.tm < p2(new Date().getHours()) + ':' + p2(new Date().getMinutes()) ? add(today(), 1) : today(); if (r.rep) r.d = null; if (/\b(sport|gym|train|fitness)/i.test(r.t)) r.k = 'train'; put('items', id, { ...r, c: Date.now() + i }); ids.push(id); out.push(r); });
    if (ids.some(i => remSoon(S.items[i]))) remind();
    F.dump = '';
    const r = out[0]; toast(ls.length === 1 ? `${r.t}: ${r.rep ? repZin(r.rep, r.rp, r.from) : r.d ? nice(r.d) : 'zonder datum'}${r.tm ? (r.te ? ' ' : ' om ') + tms(r) : ''}` : `${ls.length} toegevoegd: ${out.filter(x => x.d || x.rep).length} met datum, ${out.filter(x => !x.d && !x.rep).length} zonder.`, () => { ids.forEach(i => put('items', i, null)); F.dump = ls.join('\n'); });
  },
  plek: b => { const o = S.items[b.id]; verplaats(b.id, b.d, b.tm); delete alt[b.id]; toast(`${nice(b.d)} ${b.tm}.`, () => put('items', b.id, o)); },
  ander: b => { alt[b.id] = (alt[b.id] || 0) + 1; },
  plekall: () => { const l = voorstel(today()).filter(o => o.v), o = l.map(({ x }) => [x.id, S.items[x.id]]); l.forEach(({ x, v }) => verplaats(x.id, v.d, v.tm)); toast(`${l.length} taken ingepland.`, () => o.forEach(([i, v]) => put('items', i, v))); },
  del: b => { $('#dlg').open && $('#dlg').close(); removeItem(b.id); },
  goday: b => { if (b.d < today() && wkM === mon(today())) openB.pastw = true; setTimeout(() => $('#d_' + b.d)?.scrollIntoView({ block: 'start', behavior: Motion.off ? 'auto' : 'smooth' })); },
  gogrp: b => { pf = pf === b.k ? null : b.k; openP = null; },
  akv: () => { openB.akn = ((openB.akn || 0) + 1) % (akNu().length || 1); openB.ans = openB.mla = openB.mll = null; },
  pan: b => { openB.akn = 0; openPan(pan === b.k ? null : b.k); },
  fold: b => { openB[b.k] = !(openB[b.k] ?? !!b.def); if (/^n\d+$/.test(b.k) && openB[b.k]) lees([S.meta.news.items[b.k.slice(1)]]); },
  nall: () => { lees(arr(S.meta.news?.items)); },
  ngl: () => { const d = S.meta.night?.d, o = S.meta.ngl || {}; if (!d) return false; put('meta', 'ngl', { d, at: Date.now() }); toast('Gelezen. Je vindt het terug onder Eerdere nachten.', () => put('meta', 'ngl', o)); },
  gd: b => {
    const n = S.meta.night, i = goL(n)[b.n]; if (!i) return; const it = i.id && S.items[i.id], was = isGd(i);
    const zet = v => { if (it) mod(i.id, x => { x.done = v; x.dd = v ? today() : null; }); else put('meta', 'gd', Object.fromEntries([...Object.entries(S.meta.gd || {}).filter(e => e[0] !== i.key && e[0].startsWith(n.d)), ...(v ? [[i.key, Date.now()]] : [])])); };
    zet(!was); toast(was ? 'Staat weer open.' : 'Gedaan.', () => { zet(was); draw(true); });
  },
  ans: b => {
    const i = arr(S.meta[b.w]?.ask)[b.n], id = b.w + b.n; if (!i) return;
    if (b.v === 'anders') { openB.ans = openB.ans === id ? null : id; F.antx = ''; if (openB.ans) setTimeout(() => $('#antx')?.focus()); return; }
    const x = b.v === 'x' ? $('#antx').value.trim() : ''; if (b.v === 'x' && !x) { $('#antx').focus(); return false; }
    const k = i.k || i.t, old = ansOf(i), zet = v => put('meta', 'ans', Object.fromEntries([...Object.entries(S.meta.ans || {}).filter(e => e[0] !== k), ...(v ? [[k, v]] : [])]));
    if (old?.ok) return toast('Dit antwoord is al verwerkt.');
    zet({ q: i.t, a: b.v === 'x' ? 'anders' : b.v, ...(x ? { x } : {}), at: Date.now() }); openB.ans = null; F.antx = ''; toast('Antwoord verstuurd.', () => zet(old));
  },
  nco: b => { openB.nc = openB.nc === b.v + b.k ? '' : b.v + b.k; if ($('#dlg').open) { taakV(); return false; } },
  nca: (b, el) => { const e = el.closest('.ncl').querySelector('.nct'), x = (ncT[b.k] ?? e.value).trim(); if (!x) { e.focus(); return false; } put('meta', 'nc', { ...(S.meta.nc || {}), [b.k]: [...ncL(b.k), { x: x.slice(0, 600), at: Date.now() }].slice(-20) }); delete ncT[b.k]; toast('Verstuurd.'); if ($('#dlg').open) { taakV(); return false; } },
  nrx: b => { const o = S.meta.nr; put('meta', 'nr', { l: arr(o?.l).filter(i => i.id !== b.id) }); toast('Richtlijn weggehaald.', () => put('meta', 'nr', o)); },
  npx: b => { const o = S.meta.nx || {}, was = !!o[b.k], n = Object.fromEntries(Object.entries(o).filter(e => e[0] !== b.k && npL().some(i => i.k === e[0]))); put('meta', 'nx', was ? n : { ...n, [b.k]: Date.now() }); toast(was ? 'Doe ik vannacht.' : 'Sla ik over.', () => put('meta', 'nx', o)); },
  nwa: () => { const t = $('#nw_t').value.trim(); if (!t) { $('#nw_t').focus(); return false; } put('meta', 'nw', { l: [...nwL(), { id: uid(), t, at: Date.now() }].slice(-5) }); F.nw_t = ''; toast('Staat klaar voor vannacht.'); },
  nwx: b => { const o = S.meta.nw; put('meta', 'nw', { l: nwL().filter(i => i.id !== b.id) }); toast('Weggehaald.', () => put('meta', 'nw', o)); },
  answ: b => { const a = ansOf(arr(S.meta[b.w]?.ask)[b.n] || {}); openB.ans = b.w + b.n; F.antx = a?.x || ''; },
  mlo: b => { const k = b.k, i = mlAl().find(x => x.k === k), t = S.items[i?.id]; if (!i) return false; mlZ(k, { s: 'ok', at: Date.now() }); if (t && !t.done) mod(i.id, y => { y.done = true; y.dd = today(); }); toast(i.doe ? 'Gedaan.' : 'Gelezen.', () => { mlZ(k); if (t && !t.done) put('items', i.id, t); }); },
  mll: b => { const k = b.k, was = S.meta.mll?.[k]; if (b.d === undefined) { openB.mll = openB.mll === k ? null : k; return; } openB.mll = openB.ml = openB.mla = null; mlZ(k, b.d || null, 'mll'); toast(b.d ? `Komt terug op ${nice(b.d)}.` : 'Staat weer in je lijst.', () => mlZ(k, was || null, 'mll')); },
  mlb: b => { openB.ml = b.k; openB.mla = null; },
  mlt: b => { const i = mlAl().find(x => x.k === b.k); if (!i || mlR(i)?.st) return toast('Ik ben er al mee bezig.'); mlZ(b.k, null, 'mla'); toast('Ingetrokken. Er gebeurt niets.'); },
  /* toestemming: bewaart de ontvanger en de tekst die op het scherm stonden. Claude voert alleen dat uit */
  mlv: b => {
    const k = b.k, i = mlL().find(x => x.k === k), v = i?.vs; if (!v) return false;
    if (b.v === 'anders') { openB.mla = openB.mla === k ? null : k; openB.ml = k; F.mla_x = ''; if (openB.mla) setTimeout(() => $('#mla_x')?.focus()); return; }
    if (b.v === 'nee') { mlZ(k, { s: 'nee', at: Date.now() }); return toast('Ik doe niets met deze mail.', () => mlZ(k)); }
    const at = Date.now();
    if (b.v === 'x') { const x = $('#mla_x').value.trim().slice(0, 600); if (!x) { $('#mla_x').focus(); return false; } mlZ(k, { a: 'anders', x, v: v.at, at }, 'mla'); F.mla_x = ''; openB.mla = openB.ml = null; return toast('Verstuurd. Ik pas het voorstel aan.', () => mlZ(k, null, 'mla')); }
    const tx = v.w === 'mail' ? $('#mx_' + CSS.escape(k)).value.trim() : ''; if (v.w === 'mail' && !tx) return toast('De mail is leeg.');
    mlZ(k, { a: 'ja', v: v.at, at, w: v.w, zin: v.zin, ...(v.w === 'mail' ? { to: v.to, cc: arr(v.cc), ond: v.ond, tx } : { ids: arr(v.ids) }) }, 'mla'); delete F['mx_' + k]; openB.ml = null; toast('Akkoord. Ik ga ermee aan de slag.', () => mlZ(k, null, 'mla'));
  },
  mlp: b => { const k = b.k, i = mlL().find(x => x.k === k); if (!i) return false; const id = uid(), d = i.d && i.d >= today() ? i.d : add(today(), 1); put('items', id, { t: i.t, ...(i.why ? { why: i.why } : {}), ...(arr(i.sp).length ? { sp: arr(i.sp) } : {}), ...(i.kl ? { kl: i.kl } : {}), d, tm: i.tm || null, rep: null, done: false, c: Date.now(), ...(i.m ? { m: +i.m } : {}), ...(i.by ? { by: i.by } : {}), ...(i.p && S.projects[i.p] ? { p: i.p } : {}), ...(safe(i.u) ? { u: i.u } : {}) }); mlZ(k, { s: 'plan', at: Date.now(), id }); toast(`Staat in je planning: ${nice(d)}${i.tm ? ' om ' + i.tm.replace(':', '.') : ''}.`); },
  evadd: b => { const i = arr(S.meta.eve?.acts)[b.n]; if (!i) return; const id = uid(); put('items', id, { t: i.t, ...(i.why ? { why: i.why } : {}), ...(arr(i.sp).length ? { sp: arr(i.sp) } : {}), ...(i.kl ? { kl: i.kl } : {}), d: b.v ? today() : i.d || add(today(), 1), tm: b.v ? null : i.tm || null, ...(!b.v && i.tm && i.te ? { te: i.te } : {}), rep: null, done: !!b.v, ...(b.v ? { dd: today() } : {}), c: Date.now(), ...(i.m ? { m: +i.m } : {}), ...(i.by ? { by: i.by } : {}), ...(i.p && S.projects[i.p] ? { p: i.p } : {}), ...(safe(i.u) ? { u: i.u } : {}) }); const e = JSON.parse(JSON.stringify(S.meta.eve)); e.acts[b.n].id = id; put('meta', 'eve', e); toast(b.v ? 'Gedaan.' : 'Staat in je planner.'); },
  edit: b => { if (vbDlg()) terug = { id: ed.id, d: ed.d }; openTaak(b.id, b.d); return false; }, tkw: () => { openItem(ed.id, ed.d); return false; },
  stap: b => {
    let vol; mod(ed.id, y => { const s = y.sp[b.n]; s.ok = !s.ok; vol = y.sp.every(q => q.ok) && (!y.vg?.q || !!(vgT[ed.id] ?? y.vg.x ?? '').trim()); if (vol && y.vg?.q) y.vg.x = (vgT[ed.id] ?? y.vg.x).trim().slice(0, 600); if (vol) { y.done = true; y.dd = today(); } else if (y.done) { y.done = false; y.dd = null; } });
    if (vol) { kort(ed.id); toast('Alle stappen klaar. Taak afgevinkt.'); } taakV();
  },
  tkg: () => { const { id, d } = ed; if (!vgKan(id)) return false; const was = isDone(S.items[id], d), bij = !was && S.items[id].wd ? wrBewaar(d) : ''; A.item({ id, d }); if (was) return taakV(); $('#dlg').close(); toast('Gedaan.' + bij, () => { A.item({ id, d }); draw(true); }); },
  /* stap die binnen de app wordt gedaan: q = 'tab #onderdeel' */
  stapg: b => {
    const [g, q] = arr(S.items[ed.id].sp)[+b.n].q.split(' '); $('#dlg').close();
    if (g === 'terugblik') { rvV = 'week'; rvM = mon(today()); openB.rvq = true; } if (g === 'jaar') naarJ(q || '');
    go(g, () => { draw(true); setTimeout(() => { look(q || 'h1'); const e = q && $(q); if (e && !Motion.off) e.animate([{ boxShadow: '0 0 0 3px #fff' }, { boxShadow: '0 0 0 3px #fff', offset: .6 }, { boxShadow: '0 0 0 3px #fff0' }], { duration: 1600 }); }, 60); }); return false;
  },
  tkgo: () => { const g = S.items[ed.id].go; $('#dlg').close(); if (g === 'terugblik') { rvV = 'week'; rvM = mon(today()); openB.rvq = true; } go(g); return false; },
  tkm: () => {
    const id = ed.id, o = S.items[id], t = today(), d = add(o.d && o.d > t ? o.d : t, 1), lap = o.tm && occ(d, id).find(q => mins(o.tm) < q.z && mins(o.tm) + tlen(o) > q.s);
    if (o.tm) verplaats(id, d, o.tm); else mod(id, y => { y.d = d; }); $('#dlg').close();
    toast(`Verzet naar ${nice(d)}${o.tm ? ' ' + o.tm : ''}.${o.by && d > o.by ? ` Let op: de uiterste datum is ${nice(o.by)}.` : ''}${lap ? ` Let op: overlapt met ${lap.t}.` : ''}`, () => put('items', id, o));
  },
  neem: () => { mod(ed.id, y => { y.hulp = { at: Date.now(), w: 'over' }; }); openB.hulpt = false; taakV(); return false; },
  hulpt: b => { if (!b.v) { openB.hulpt = true; taakV(); setTimeout(() => { $('#hlpt')?.focus({ preventScroll: true }); $('#dlg').scrollTop = 1e6; }); return false; } const x = $('#hlpt').value.trim().slice(0, 400); mod(ed.id, y => { y.hulp = { at: Date.now(), ...(x ? { x } : {}) }; }); openB.hulpt = false; taakV(); }, new: b => { openItem(null, b.d, b.p); return false; },
  pmore: b => { openP = openP === b.id ? null : b.id; }, pedit: b => { openProj(b.id); return false; },
  pstat: (b, e) => { ed.s = b.n; for (const k of e.parentNode.children) k.setAttribute('aria-pressed', k === e); return false; },
  psave: () => {
    const n = $('#j_n').value.trim(); if (!n) { $('#j_n').focus(); return false; } const o = S.projects[ed.pid] || {}, h = $('#j_h')?.value;
    if (o.top || ed.top) { const id = ed.pid || uid(); put('projects', id, { ...o, n, top: 1, ic: ed.ic || o.ic || 'map', kl: ed.kl || o.kl || PKL[0], o: o.o ?? 90 }); openB['t_' + id] = true; $('#dlg').close(); return toast('Project bewaard.'); }
    const x = { ...o, n, goal: $('#j_g').value.trim(), b: $('#j_b').value.trim(), st: $('#j_s').value.trim(), s: ed.s }, tot = +$('#j_t').value.replace(',', '.'), by = $('#j_d').value;
    if (h) x.h = h; else delete x.h; if ($('#j_lg').value) x.lg = $('#j_lg').value; else delete x.lg; if (by) x.by = by; else delete x.by; if (tot > 0) x.tg = { nu: +$('#j_nu').value.replace(',', '.') || 0, tot, e: $('#j_e').value.trim().slice(0, 12) }; else delete x.tg;
    delete x.fr; if (ed.fp) { delete x.tg; x.fr = { n: Math.min(ed.fp === 'w' ? 7 : 12, Math.max(1, Math.round(+$('#j_fn').value) || 1)), per: ed.fp, m: Math.min(480, Math.max(5, Math.round(+$('#j_fm').value) || frDuur(n))), d: [...ed.fd].sort() }; } else { const e = frq(x); if (e) { x.fr = e; delete x.tg; } }
    const nid = uid(); put('projects', ed.pid || nid, x); if (tab === 'projecten') openB['t_' + (h || '')] = true; else { openB.dl = ed.pid || nid; if (!ed.lg || jv === 'doel') { jv = 'doel'; df = { p: '', t: 'alles' }; } } $('#dlg').close(); toast(x.fr && x.s === 'nu' ? 'Doel bewaard. De momenten komen in je agenda.' : 'Doel bewaard.');
  },
  pic: (b, e) => { ed.ic = b.n; kies(e); return false; }, pkl: (b, e) => { ed.kl = b.n; kies(e); return false; },
  topen: b => { openB['t_' + b.id] = !openB['t_' + b.id]; }, dnew: b => { openProj('', b.id || '', 0, b.lg); return false; }, tnew: () => { openProj('', '', 1); return false; },
  frp: (b, e) => { ed.fp = b.n; kies(e); $('#j_rit').hidden = !b.n; $('#j_een').hidden = !!b.n; return false; }, fd: (b, e) => pick(ed.fd, b, e),
  frs: b => { const o = S.projects[b.id], f = frq({ ...o }), n = Math.min(f.per === 'w' ? 7 : 12, Math.max(1, f.n + +b.v)), { tg, ...q } = o; put('projects', b.id, { ...q, fr: { ...f, n } }); toast(`Doel: ${frZin({ ...f, n })}. Je agenda past zich aan.`, () => put('projects', b.id, { ...S.projects[b.id], fr: f })); },
  frd: b => { const x = { ...S.projects[b.id], id: b.id }, f = frq(x), i = frIn(x, f).filter(q => !q.done).sort(byDate)[0], id = i?.id || uid(), o = S.items[id]; put('items', id, { ...(o || { t: x.n.slice(0, 60), d: today(), m: f.m, p: b.id, fq: frPer(f.per, today()), rep: null, c: Date.now() }), done: true, dd: today() }); toast('Gedaan. Telt mee voor je doel.', () => put('items', id, o || null)); },
  tgp: b => { const o = S.projects[b.id], v = Math.max(0, (+o.tg.nu || 0) + +b.v); put('projects', b.id, { ...o, tg: { ...o.tg, nu: v } }); if (v >= +o.tg.tot && (+o.tg.nu || 0) < +o.tg.tot) toast('Doel gehaald.'); },
  pdel: () => { const id = ed.pid, old = S.projects[id]; if (old.top && subsV(id).length) { $('#j_f').textContent = 'Verplaats of verwijder eerst de subprojecten.'; return false; } $('#dlg').close(); frWeg(id); put('projects', id, null); toast('Project verwijderd. De stappen blijven in je planner staan.', () => { const { fs, fp, ...o } = old; put('projects', id, o); }); },
  settings: () => { openSettings(); return false; }, close: () => { $('#dlg').close(); return false; },
  wk: b => { wkM = +b.n ? add(wkM, +b.n) : mon(today()); }, rv: b => { if (rvV === 'week') { rvM = +b.n ? add(rvM, b.n * 7) : mon(today()); leegF(); } else if (rvV === 'maand') rvA = +b.n ? mPlus(rvA, +b.n) : today().slice(0, 7); else rvJ += +b.n; rvB = null; },
  wdk: b => { const n = Object.fromEntries(Object.entries(S.meta.wd || {}).filter(([d]) => d >= add(today(), -7) && d !== b.d)); if (wdv(b.d) !== b.v) n[b.d] = b.v; put('meta', 'wd', n); },
  tvk: b => { tvK = tvK === b.k ? null : b.k; openB.tvm = false; },
  smr: b => { smR = smR === b.k ? null : b.k; }, smv: b => { smV = b.v; smR = null; },
  rvv: b => { rvV = b.v; rvB = null; smR = null; }, rvk: b => { rvK = b.k; }, rvb: b => { rvB = +b.n; },
  look: b => { jv = JT(b.q) || jv; setTimeout(() => look(b.q)); },
  jv: b => { jv = b.v; }, dlo: b => { openB.dl = openB.dl === b.id ? null : b.id; }, dlt: b => { const q = { f_tr: '#dl_tr', f_ru: '#dl_ru' }[b.id] || (b.id === 'f_ge' ? '#m0' : '#dg_' + b.id); naarJ(q); draw(true); setTimeout(() => look(b.id === 'f_ge' ? '#dl_ge' : q.startsWith('#dg_') ? '#dg_' + CSS.escape(b.id) : q), 60); return false; },
  dft: b => { df.t = b.v; }, dfp: b => { df.p = b.v; }, dfx: b => { df = b.v === 't' ? { ...df, t: 'alles' } : b.v === 'p' ? { ...df, p: '' } : { p: '', t: 'alles' }; },
  lgb: b => { openB.lg = openB.lg === b.k ? null : b.k; openB.lgn = false; delete F.lg_n; },
  lgn: b => { if (!b.v) { openB.lgn = true; return; } const k = openB.lg, n = $('#lg_n').value.trim(), o = { ...(S.meta.whn || {}) }; if (n && n !== k) o[k] = n; else delete o[k]; openB.lgn = false; delete F.lg_n; put('meta', 'whn', Object.keys(o).length ? o : null); toast('Naam bewaard.'); },
  lgo: b => { go('projecten', () => { toonP(b.id); draw(true); setTimeout(() => look('#p_' + CSS.escape(b.id)), 60); }); return false; },
  wsame: () => { put('meta', 'whl', { ...(S.meta.whl || {}), [wfK()]: { ...S.meta.wheel } }); toast('Cijfers bewaard.'); },
  wfk: b => { put('meta', 'wf', { ...(S.meta.wf || {}), [wfK()]: { k: b.k, v: wheel()[WH.indexOf(b.k)] } }); openB.wfa = false; setTimeout(() => look('#wfk')); },
  wfx: () => { const o = S.meta.wf, k = wfK(), i = o[k]?.id, oi = i && S.items[i], n = { ...o }; delete n[k]; if (oi && !oi.done) put('items', i, null); put('meta', 'wf', Object.keys(n).length ? n : null); if (oi && !oi.done) toast('Actie uit je planning gehaald.', () => { put('items', i, oi); put('meta', 'wf', o); }); },
  wfp: b => {
    const k = wfK(), o = S.meta.wf, f = o[k], l = arr((S.meta.wact || {})[f.k]), e = $('#wf_e').value.trim(); if (+b.i < 0 && !e) { $('#wf_e').focus(); return false; }
    const { tm, ...x } = +b.i < 0 ? { t: e, m: 30, p: l[0]?.p, why: `Je koos ${wn(f.k)} om te verbeteren.` } : l[+b.i], v = wfPlek({ ...x, tm }), id = uid(), i = { ...x, c: Date.now(), d: v?.d || add(today(), 1), tm: v?.tm || null, rep: null }; if (!i.p) delete i.p;
    delete F.wf_e; put('items', id, i); put('meta', 'wf', { ...o, [k]: { ...f, id } }); toast(`Ingepland: ${nice(i.d)}${i.tm ? ' ' + i.tm : ''}.`, () => { put('items', id, null); put('meta', 'wf', o); }); remind();
  },
  std: b => { stD = b.d; }, plater: b => { const o = S.projects[b.id]; put('projects', b.id, { ...o, s: 'later' }); toast(`${o.n} staat op Later. De stappen blijven gepland.`, () => put('projects', b.id, o)); },
  dtr: b => { const o = S.meta.profile; setTrain(Math.min(7, Math.max(1, P().train + +b.v))); toast(`Doel: ${P().train} per week, vanaf deze week.`, () => put('meta', 'profile', o)); },
  dml: b => { const o = S.meta.profile; setTrain(+b.v, b.d); toast(`Vanaf ${nice(b.d)}: ${b.v} per week.`, () => put('meta', 'profile', o)); },
  dru: b => { const o = S.meta.profile; put('meta', 'profile', { ...o, hg: Math.min(7, Math.max(1, rustD() + +b.v)) }); toast(`Doel: ${rustD()} dagen per week.`, () => put('meta', 'profile', o)); },
  dge: b => { const o = S.meta.profile; put('meta', 'profile', { ...o, amount: Math.max(0, (+P().amount || 0) + +b.v) }); toast(`Doel: € ${P().amount} per maand.`, () => put('meta', 'profile', o)); },
  mis: b => { const o = S.meta.profile, g = S.meta.gh || null; if (+b.v) { if (b.k === 'tr') setTrain(+b.v); else put('meta', 'profile', { ...o, hg: +b.v }); } put('meta', 'gh', { ...(g || {}), [b.k]: today() }); toast(+b.v ? 'Doel verlaagd.' : 'Doel blijft staan.', () => { put('meta', 'profile', o); put('meta', 'gh', g); }); },
  mck: () => { const k = today().slice(0, 7), o = S.meta.mc || null, i = all().find(x => x.go === 'jaar' && !x.done && (x.d || '').slice(0, 7) === k), was = i && S.items[i.id]; put('meta', 'mc', { ...(o || {}), [k]: today() }); if (i) mod(i.id, x => { x.done = true; x.dd = today(); }); toast('Maandcheck klaar.', () => { put('meta', 'mc', o); if (was) put('items', i.id, was); }); },
  plantrain: () => { const m0 = vbDlg() ? vbWeek(ed.d) : wkM;
    const p = P(), ids = [], t = today(); let need = doelWk(m0) - trainWk(m0) - planned(m0).length;
    const ds = [0,1,2,3,4,5,6].map(i => add(m0, i)).filter(d => d >= t && !trained().has(d) && !planned(m0).includes(d)), rank = d => p.trainDays.includes(dow(d)) ? 0 : p.work.includes(dow(d)) ? 2 : 1;
    ds.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    for (const d of ds) { if (need <= 0) break; const f = freeSlot(d, 60, p.work.includes(dow(d)) && !isOff(d) ? '18:30' : '10:00', null, 1); if (!f) continue; need--; const id = uid() + d; put('items', id, { t: 'Trainen', d, tm: f.tm, m: 60, rep: null, k: 'train', c: Date.now() }); ids.push(id); }
    toast(ids.length ? `Voorstel ingepland. Tik erop om de tijd te veranderen.` : 'Deze week is geen vrij moment meer gevonden naast je afspraken.', ids.length && (() => ids.forEach(i => put('items', i, null))));
  },
  wsd: b => { WR.d = b.d; taakV(); },
  review: () => { const v = Object.fromEntries(RQ.map(([k]) => [k, $('#r_' + k).value.trim()])), bij = bewaarRv(rvM, v, $('#r_nstap').value.trim(), stapDag(S.weeks[rvM] || {})); leegF(); openB.rvq = false;
    const i = RQ.some(([k]) => v[k]) && all().find(x => x.go === 'terugblik' && !x.done && x.d >= rvM && x.d <= add(rvM, 8)); if (i) mod(i.id, x => { x.done = true; x.dd = today(); });
    toast('Terugblik bewaard.' + bij);
  },
 
  rep: (b, e) => pick(ed.rep, b, e), rn: b => { ed.rn = Math.min(30, Math.max(1, ed.rn + +b.v)); syncDlg(); return false; }, td: (b, e) => pick(ed.td, b, e), work: (b, e) => pick(ed.work, b, e), th: (b, e) => pick(ed.th, b, e),
  srck: (b, e) => { const r = e.closest('.sr'); if (!srT(r).value.trim()) { srT(r).focus(); return false; } e.setAttribute('aria-checked', r.classList.toggle('af')); ed.sr = 1; return false; },
  srdel: (b, e) => { const r = e.closest('.sr'), v = r.nextElementSibling; r.remove(); ed.sr = 1; srFit(); v?.querySelector('.srk').focus({ preventScroll: true }); return false; },
  save: () => {
    const t = $('#e_t').value.trim(); if (!t) { $('#e_t').focus(); return false; }
    if (!totOk()) return false; const te = $('#e_m').value && $('#e_z').value || null;
    const hr = repUit($('#e_d').value); if (hr.rep && ed.ru && ed.ru < ($('#e_d').value || today())) { $('#e_rz').textContent = 'De laatste dag ligt vóór de begindag.'; $('#e_ru').focus(); return false; }
    if ($('#e_c')?.value) {
      const d = $('#e_d').value || (hr.rep ? today() : ''); if (!d) { $('#e_d').focus(); return false; }
      const al = $('#e_al').value, tm = $('#e_m').value || null, len = tm && te && span(tm, te) || Math.min(1440, Math.max(5, +S.items[ed.id]?.m || 60)), c = $('#e_c').value; if (ed.id) put('items', ed.id, null); $('#dlg').close();
      const hit = tm && occ(d).find(b => mins(tm) < b.z && mins(tm) + len > b.s);
      queue({ op: 'add', c, t, d, tm, len, al: al === '' ? null : +al, rep: hr.rep, ...(hr.rp ? { rp: hr.rp } : {}) }, hit ? `Let op: overlapt met ${hit.t} om ${clock(hit.s)}. Wel toegevoegd.` : 'Toegevoegd. Gaat mee met de volgende synchronisatie.'); return;
    }
    const o = ed.id ? S.items[ed.id] : { c: Date.now() }, d = $('#e_d').value || null, rep = hr.rep, x = { ...o, t, tm: $('#e_m').value || null, rep, d: rep ? null : d }; if ($('#e_p')) { if ($('#e_p').value) x.p = $('#e_p').value; else delete x.p; }
    if (hr.rp) x.rp = hr.rp; else delete x.rp;
    /* gewoon elke week: de begindag blijft, dan blijft ook wat al gedaan is staan. Anders bepaalt de begindag op welke dagen het valt */
    if (rep) { const zelfde = o.rep && (!hr.rp && !o.rp || JSON.stringify(hr.rp) === JSON.stringify(o.rp) && (d || '') === (ed.d || '')); x.from = zelfde ? o.from : d || today(); x.done = false; } else delete x.from;
    { const sp = srs().map(e => { const { ok, ...s } = ed.sp[e.dataset.i || -1] || {}; return { ...s, t: srT(e).value.trim(), ...(!rep && e.classList.contains('af') ? { ok: true } : {}) }; }).filter(s => s.t).slice(0, 12); if (sp.length) x.sp = sp; else delete x.sp; }
    { const n = $('#e_n').value.trim(); if (n) x.n = n; else delete x.n; }
    if (te) x.te = te; else delete x.te; if (/\b(sport|gym|train|fitness)/i.test(t)) x.k = 'train'; else delete x.k;
    if ($('#e_al')) { const al = $('#e_al').value; if (al === '15') delete x.rm; else x.rm = al === '' ? -1 : +al; }
    put('items', ed.id || uid(), x); $('#dlg').close(); if (remSoon(x)) remind();
  },
  skip: () => { const id = ed.id, o = S.items[id]; mod(id, x => { x.skip = { ...x.skip, [ed.d]: 1 }; }); $('#dlg').close(); toast(`${nice(ed.d)} overgeslagen.`, () => put('items', id, o)); },
  saveset: () => {
    const p = P(), used = new Set(), hs = [0,1,2,3,4].map(i => { const n = $('#s_h' + i).value.trim(); if (!n) return; const same = p.habits.find(h => h.n === n && !used.has(h.id)); const id = same?.id || (p.habits[i] && !p.habits.some((h, j) => j !== i && h.n === n) && !used.has(p.habits[i].id) && ![0,1,2,3,4].some(j => $('#s_h' + j).value.trim() === p.habits[i].n) ? p.habits[i].id : uid() + i); used.add(id); return { id, n }; }).filter(Boolean);
    put('meta', 'profile', { ...p, habits: hs, amount: Math.max(0, +$('#s_a').value || 0), work: ed.work, trainDays: ed.td, ...($('#s_ws').value && $('#s_wz').value > $('#s_ws').value ? { wt: { ...WT(), s: $('#s_ws').value, z: $('#s_wz').value, th: ed.th } } : {}) }); $('#dlg').close();
    { const n = Math.min(7, Math.max(1, Math.round(+$('#s_t').value) || p.train)); if (n !== p.train) setTrain(n); }
    if (JSON.stringify(hs) !== JSON.stringify(p.habits) && S.meta.calset?.trig && window.claude?.use) { toast('Aangepast. Je widget volgt na de synchronisatie.'); calNow(); } else toast('Aangepast.');
  }
};
const pick = (arr, b, e) => { const n = +b.n, i = arr.indexOf(n); i < 0 ? arr.push(n) : arr.splice(i, 1); e.setAttribute('aria-pressed', i < 0); syncDlg(); return false; };
document.addEventListener('click', ev => { const e = ev.target.closest('[data-a]'); if (!e || !ready) return; Motion.touch(); const k = e.dataset.a, id = e.id, was = k === 'dump' ? $('#dump').value.trim() : k === 'feel' ? day(today())[e.dataset.k] : ''; if (A[k](e.dataset, e) !== false) { draw(true); confirmed(k, id, e.dataset, was); } });
/* pulse to confirm: alleen als er echt iets is gelukt */
const laad = (n, v) => { const e = $('.bat .lv'); if (e && !Motion.off) Motion.run('bat', () => $('.bat .lv'), [{ transform: `scaleX(${(v || 0) / 5})` }, { transform: `scaleX(${(n || 0) / 5})` }], { duration: 520 }); };
function confirmed(k, id, b, was) {
  if (k === 'water') { if (+b.v > 0) Motion.pulse($('#glass')); }
  else if (k === 'akv' || (k === 'mlv' || k === 'ans') && pan === 'ak') Motion.stack(() => $('#pan .stk'));
  else if (k === 'feel') { const l = [1, 2, 3, 4, 5].map(i => document.getElementById(b.k + (i - 1))), n = day(today())[b.k]; if (n) Motion.wave(l.slice(0, n).filter(Boolean)); if (b.k === 'energy') laad(n, was); }
  else if (k === 'habit') { const e = document.getElementById(id); if (e?.getAttribute('aria-checked') === 'true') Motion.pulse(e.querySelector('i')); }
  else if (k === 'train') { if (day(today()).trained) Motion.pulse(document.getElementById(id)); }
  else if (k === 'invest') { const e = document.getElementById(id); if (e?.getAttribute('aria-pressed') === 'true') Motion.pulse(e); }
  else if (k === 'dump') { if (was) { Motion.pulse($('#sort')); if (!Motion.off) Motion.sentTick(); } }
}
document.addEventListener('change', ev => {
  if (!ed || !['e_m', 'e_z'].includes(ev.target.id)) return; const h = $('#e_h'), a = $('#e_m').value, z = $('#e_z');
  if (ev.target.id === 'e_m') { const n = a && z.value && ed.vl && span(ed.vl, z.value); if (n) z.value = clock(mins(a) + n); if (a) ed.vl = a; }
  if (h.classList.contains('cerr')) { h.classList.remove('cerr'); h.textContent = ''; }
});
document.addEventListener('change', ev => { if (ev.target.id === 'e_al' && ed) ed.al = 1; if (ev.target.id === 'e_c' && ed && !ed.al) $('#e_al').value = ev.target.value ? '' : '15'; });
document.addEventListener('change', ev => { if (ev.target.id === 'e_pj' && ed?.ev) { const o = { ...(S.meta.evp || {}) }, k = tkKey(ed.ev); if (ev.target.value) o[k] = ev.target.value; else delete o[k]; put('meta', 'evp', o); draw(true); toast('Project bewaard.'); } if (ev.target.id === 'e_tk' && ed?.ev) { put('meta', 'tk', { ...(S.meta.tk || {}), [tkKey(ed.ev)]: ev.target.checked }); draw(true); } });
/* Hele dag wist de tijden; weer uit zet ze terug of kiest het volgende hele uur */
document.addEventListener('change', ev => {
  if (!ed || ev.target.id !== 'e_a') return; const a = $('#e_m'), z = $('#e_z'), h = $('#e_h'); h.classList.remove('cerr'); h.textContent = '';
  if (ev.target.checked) { ed.tw = [a.value, z.value]; a.value = z.value = ''; }
  else { const n = clock((new Date().getHours() + 1) % 24 * 60); [a.value, z.value] = ed.tw?.[0] ? ed.tw : [n, ed.ev || $('#e_c')?.value ? clock(mins(n) + 60) : '']; ed.vl = a.value; }
});
for (const k of ['change', 'input']) document.addEventListener(k, ev => { if ($('#dlg').contains(ev.target)) syncDlg(); });
$('#dlg').addEventListener('click', ev => { if (ev.target.matches('.pil>input') && matchMedia('(hover:hover)').matches) try { ev.target.showPicker(); } catch {} });
document.addEventListener('input', ev => {
  const e = ev.target;
  if (e.dataset.w) { e.dataset.z = 1; e.classList.remove('nz'); $('#o' + e.dataset.w).textContent = e.value; e.style.setProperty('--v', (e.value - 1) / 9 * 100); const v = wVol(wLees()); $('#rd').innerHTML = radar(v); $('#wl').textContent = wlT(v); }
  else if ($('#app').contains(e) && e.id) F[e.id] = e.value;
});
document.addEventListener('change', ev => { if (ev.target.dataset.w) { const w = wLees(); put('meta', 'wheel', w); put('meta', 'whl', { ...(S.meta.whl || {}), [today().slice(0, 7)]: w }); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ['e_t', 'v_t'].includes(ev.target.id)) { ev.preventDefault(); $('#e_ok').click(); } });
document.addEventListener('pointerdown', e => { if (e.target.matches?.('input[type=range]')) schuif = true; }, true);
for (const k of ['pointerup', 'pointercancel', 'touchend']) document.addEventListener(k, () => { if (schuif) setTimeout(() => { schuif = false; if (dirty && !typing()) draw(); }, 200); }, true);
document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !typing()) draw(); }, 300));
/* ---------- slepen ----------
   Muis: pakken en schuiven. Vinger: even vasthouden. Naar een andere dag, naar vandaag, of een plek in de lijst zonder datum. */
let dr = null;
const dragEnd = ok => {
  const g = dr; dr = null; if (!g) return; clearTimeout(g.hold); if (!g.on) return;
  document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); document.body.classList.remove('dragging');
  const r = g.ghost.getBoundingClientRect(), o = S.items[g.id]; g.ghost.remove(); g.li.classList.remove('lifted'); Motion.dropAt(g.id, r);
  const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 60);
  if (ok && o && g.day && g.day !== o.d) { mod(g.id, x => { x.d = g.day; }); toast(`Verzet naar ${nice(g.day)}.`, () => put('items', g.id, o)); }
  else if (ok && o && g.moved) { const l = [...g.li.parentNode.children], i = l.indexOf(g.li), at = e => e && S.items[e.dataset.id] && !S.items[e.dataset.id].done ? ord(S.items[e.dataset.id]) : null, a = at(l[i - 1]), b = at(l[i + 1]); mod(g.id, x => { x.o = a == null ? (b ?? ord(x)) - 1000 : b == null ? a + 1000 : (a + b) / 2; }); }
  lastHtml = null; draw(true);
};
const lift = () => {
  const g = dr; if (!g || !g.li.isConnected) { dr = null; return; } const r = g.li.getBoundingClientRect(); g.on = true; g.ox = g.x - r.left; g.oy = g.y - r.top;
  const c = g.ghost = g.li.cloneNode(true); c.className += ' ghost'; c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); c.style.width = r.width + 'px'; document.body.append(c); document.body.classList.add('dragging'); g.li.classList.add('lifted');
  getSelection()?.removeAllRanges(); navigator.vibrate?.(8); follow(); roll();
};
const follow = () => {
  const g = dr; g.ghost.style.translate = `${g.x - g.ox}px ${g.y - g.oy}px`;
  const u = document.elementFromPoint(g.x, g.y), day = u?.closest('[data-day]'), row = u?.closest('[data-sort]>.it'), ul = g.li.parentNode; g.day = null;
  if (row && ul.matches('[data-sort]') && row.parentNode === ul) { if (row !== g.li && !row.classList.contains('done')) { const b = row.getBoundingClientRect(), late = g.y > b.top + b.height / 2, l = [...ul.children], down = l.indexOf(row) > l.indexOf(g.li); if (late === down) Motion.moveList(ul, () => down ? row.after(g.li) : row.before(g.li)); g.moved = true; } }
  else if (day) g.day = day.dataset.day;
  document.querySelectorAll('.over').forEach(x => (x !== day || !g.day) && x.classList.remove('over')); if (day && g.day) day.classList.add('over');
};
const roll = () => { if (!dr?.on) return; const v = dr.y < 96 ? (dr.y - 96) / 8 : dr.y > innerHeight - 128 ? (dr.y - innerHeight + 128) / 8 : 0; if (v) { scrollBy(0, v); follow(); } requestAnimationFrame(roll); };
document.addEventListener('pointerdown', e => { const li = e.target.closest?.('#app [data-drag]'); if (!li || !ready || e.button || dr || !e.isPrimary) return; dr = { li, id: li.dataset.id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch: e.pointerType !== 'mouse' }; if (dr.touch) dr.hold = setTimeout(lift, 340); });
document.addEventListener('pointermove', e => { if (!dr || !e.isPrimary) return; dr.x = e.clientX; dr.y = e.clientY; if (dr.on) return follow(); if (Math.hypot(dr.x - dr.x0, dr.y - dr.y0) > 8) { if (dr.touch) { clearTimeout(dr.hold); dr = null; } else lift(); } });
document.addEventListener('pointerup', e => { if (e.isPrimary) dragEnd(true); });
document.addEventListener('pointercancel', () => dragEnd(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && dr?.on) dragEnd(false); });
document.addEventListener('touchmove', e => { if (dr?.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (dr?.on || dr?.touch) e.preventDefault(); });
/* ---------- widget ----------
   De widget opent de planner met #sync-v<stempel>-<dag>-g<glazen>-<letter, x+id_ of e+code_><0|1><stempel>-m<jaarmaand>-i<0|1><stempel>, met -leeg erachter als hij bij Hoofd leegmaken moet openen.
   De andere kant op zet de synchronisatie data.json bij de widget. */
const WK = { r: 'rust', s: 'tel', p: 'plan', t: 'train' };
function fromWidget(h) {
  const q = h.split('-'); if (q[0] !== 'sync') return false;
  const n36 = z => parseInt(z, 36) || 0, lim = nowMin() + 60, v = n36((q[1] || '').slice(1)); if (!/^v[0-9a-z]+$/.test(q[1] || '') || v > lim) return true;
  const fresh = v > (S.meta.widget?.v || 0); let d = null, m = null; const ch = {}, inv = { ...(S.meta.invest || {}) }; let iv = false;
  for (const k of q.slice(2, 80)) {
    let z;
    if (/^20\d{6}$/.test(k)) { d = k.slice(0, 4) + '-' + k.slice(4, 6) + '-' + k.slice(6); if (iso(D(d)) !== d || d > today() || diff(d, today()) > 10) d = null; else ch[d] ??= JSON.parse(JSON.stringify(day(d))); m = null; }
    else if (z = k.match(/^m(20\d\d)(0[1-9]|1[0-2])$/)) { m = z[1] + '-' + z[2]; d = null; }
    else if (d && (z = k.match(/^g(n?)(\d{1,2})$/))) { if (fresh) ch[d].ww = (z[1] ? -1 : 1) * Math.min(20, +z[2]); }
    else if (d && (z = k.match(/^x([a-z0-9]{1,24})_([01])([0-9a-z]{1,7})$/))) { // gewoonte die Koen zelf heeft toegevoegd
      const id = z[1], at = n36(z[3]); if (at <= lim && P().habits.some(h => h.id === id) && at > (ch[d].hs?.[id] || 0)) { ch[d].h = { ...ch[d].h, [id]: z[2] === '1' }; ch[d].hs = { ...ch[d].hs, [id]: at }; }
    }
    else if (d && (z = k.match(/^e([0-9a-z]{1,7})_([01])([0-9a-z]{1,7})$/))) { // agenda-item dat een korte taak is
      const c = 'e' + z[1], at = n36(z[3]), e = at <= lim && at > (ch[d].hs?.[c] || 0) && evsOn(d).find(e => isTk(e) && !SPT.test(e.t) && evCode(e) === z[1]);
      if (e) { evZet(ch[d], evKey(e), z[2] === '1'); ch[d].hs = { ...ch[d].hs, [c]: at }; }
    }
    else if (z = k.match(/^([rspti])([01])([0-9a-z]{1,7})$/)) {
      const on = z[2] === '1', at = n36(z[3]); if (at > lim) continue;
      if (z[1] === 'i') { if (m && at > (inv.at?.[m] || 0)) { inv[m] = on ? P().amount || 1 : 0; inv.at = { ...inv.at, [m]: at }; iv = true; } }
      else if (d && at > (ch[d].hs?.[WK[z[1]]] || 0)) { const id = WK[z[1]], x = ch[d]; if (id === 'train') x.trained = on; else x.h = { ...x.h, [id]: on }; x.hs = { ...x.hs, [id]: at }; }
    }
  }
  let any = iv; for (const [k, x] of Object.entries(ch)) if (JSON.stringify(x) !== JSON.stringify(day(k))) { put('days', k, x); any = true; }
  if (iv) put('meta', 'invest', inv);
  if (fresh) put('meta', 'widget', { v }); if (any) toast('Bijgewerkt vanuit je widget.');
  return true;
}
/* Widget en app werken elkaar bij via ntfy.sh, met alleen codes: dagnummer, glazen, vinkjes en hun tijdstempel. Het adres staat in de privé-opslag (meta.relay).
   w = van de widget naar hier. Terug (a) stuurt de privé-opslag zelf na elke wijziging: sync/stand.py. Elk bericht bevat de hele stand, dus een gemist of dubbel bericht is geen probleem. */
const relay = (() => {
  const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const url = k => /^[a-z0-9]{30,60}$/.test(S.meta.relay?.t || '') ? 'https://ntfy.sh/' + S.meta.relay.t + k : null;
  let busy = false, fresh = false;
  async function binnen() {
    const u = url('w'); if (!u) return; const c = get('p.rl');
    const r = await fetch(u + '/json?poll=1&since=' + (c || 'all'), { cache: 'no-store', referrerPolicy: 'no-referrer' }); if (!r.ok) return;
    const l = (await r.text()).split('\n').filter(Boolean).map(x => { try { return JSON.parse(x); } catch { return {}; } }).filter(m => m.event === 'message' && m.id !== c); if (!l.length) return;
    if (window.GH && !await GH.vers()) return;
    for (const m of l) if (/^sync-v[a-z0-9_-]{1,900}$/.test(m.message)) fromWidget(m.message);
    set('p.rl', l[l.length - 1].id); draw();
  }
  const ronde = async () => { if (busy || !ready || document.hidden) return; busy = true; try { if (!fresh) fresh = !window.GH || await GH.vers(); await binnen(); } catch {} finally { busy = false; } };
  setInterval(ronde, 8000); document.addEventListener('visibilitychange', () => { if (document.hidden) fresh = false; else ronde(); });
  return { ronde };
})();
const taakIn = id => { if (id === 'mail') { if ($('#dlg').open) return; go('vandaag'); pan = mlL().some(i => i.vs) ? 'ak' : 'mail'; draw(true); setTimeout(() => look('#tl_' + pan), 100); return; } if (id === 'eve') { if ($('#dlg').open) return; go('vandaag'); pan = akNu().length ? 'ak' : 'eve'; openB.akn = 0; draw(true); setTimeout(() => look('#tl_' + pan), 100); return; } if (!S.items[id]) return; const d = $('#dlg'); if (d.open && !d.querySelector('#tk_w')) return; go('vandaag'); openTaak(id, S.items[id].rep ? today() : S.items[id].d || ''); };
const takeHash = async () => {
  if (ready && location.hash.startsWith('#taak-')) { const id = decodeURIComponent(location.hash.slice(6)); try { history.replaceState(null, '', '#vandaag'); } catch {} setTimeout(() => taakIn(id), 50); return; }
  if (!ready || !location.hash.startsWith('#sync-')) return;
  const h = location.hash.slice(1); try { history.replaceState(null, '', '#vandaag'); } catch { location.hash = 'vandaag'; }
  if (window.GH) {
    toast('Widget bijwerken…');
    if (!await GH.vers()) { toast('Geen verbinding. Tik later opnieuw op Bijwerken in de widget.'); return; }
  }
  fromWidget(h); if (window.GH && !GH.app && !S.meta.saf) put('meta', 'saf', { ok: Date.now() }); draw(true);
  if (window.GH) { await new Promise(r => setTimeout(r, 900)); toast(await GH.klaarmet() ? 'Widget en planner zijn bijgewerkt.' : 'Nog niet opgeslagen. Laat deze pagina even open.'); }
  if (/-leeg$/.test(h)) setTimeout(() => look('#dump'), 250);
};
const route = () => { shut(); takeHash(); const h = location.hash.slice(1); tab = TABS.includes(h) ? h : 'vandaag'; draw(true); scrollTo(0, 0); };
addEventListener('hashchange', route);
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.taak && ready) return S.items[e.data.taak] || e.data.taak === 'eve' || e.data.taak === 'mail' ? taakIn(e.data.taak) : go('vandaag'); if (e.data === 'vandaag' && !$('#dlg').open) { go('vandaag'); scrollTo(0, 0); } });
let last = today();
setInterval(() => { if (ready && tab === 'vandaag' && !document.hidden && !document.querySelector('dialog[open]')) draw(); }, 6e4);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ready) { if (today() !== last) { last = today(); wkM = rvM = mon(last); rvA = last.slice(0, 7); rvJ = +last.slice(0, 4); rvB = null; more = false; } draw(); autoHevy(); } });

/* ---------- navigatie ----------
   Balk krimpt en zweeft (zie boven). Groeit uit tot menu met zoeken onderaan, lade die de pagina opzij duwt, vegen, vasthouden, titel die inklapt.
   Vegen naar rechts is altijd terug: eerst wat open staat, anders het vorige tabblad, en vanaf Vandaag de lade. */
const go = (t, f) => { if (tab === t) { f?.(); return; } Motion.touch(); try { history.pushState(null, '', '#' + t); route(); f?.(); } catch { location.hash = t; setTimeout(() => f?.(), 80); } };
const look = sel => { if (tab === 'jaar' && JT(sel) && (JT(sel) !== jv || !$(sel))) { naarJ(sel); draw(true); } const e = $(sel); if (!e) return; e.scrollIntoView({ block: 'center', behavior: Motion.off ? 'auto' : 'smooth' }); if (e.matches('textarea,input')) e.focus({ preventScroll: true }); };
const run = (a, b = {}) => { Motion.touch(); if (A[a](b, document.body) !== false) draw(true); };
const HOLD = {
  vandaag: [['Taak toevoegen', () => run('new', { d: today() })], ['Glas water erbij', () => run('water', { v: 1 })], ['Hoofd leegmaken', () => showPan('dump')], ['Nieuws', () => showPan('news')], ['Vannacht', () => showPan('night')]],
  week: [['Volgende week voorbereiden', () => vbIn(add(mon(today()), 7))], ['Deze week bijstellen', () => vbIn(mon(today()))], ['Deze week', () => { wkView = 'week'; run('wk', { n: 0 }); }], ['Maandoverzicht', () => run('wview', { v: 'maand' })], ['Plan trainingen', () => { wkView = 'week'; run('plantrain'); }]],
  projecten: [['Nieuw project', () => run('tnew')], ['Nieuw doel', () => run('dnew')], ['Alle projecten', () => drawer(true)]],
  jaar: [['Levenswiel', () => look('#radar')], ['Nieuw doel', () => run('dnew')], ['Gewoontes en werkdagen', () => run('settings')]],
  terugblik: [['Deze week', () => { rvV = 'week'; run('rv', { n: 0 }); }], ['Deze maand', () => { rvA = today().slice(0, 7); run('rvv', { v: 'maand' }); }], ['Dit jaar', () => { rvJ = +today().slice(0, 4); run('rvv', { v: 'jaar' }); }], ['Weekvragen invullen', () => { rvV = 'week'; rvM = mon(today()); openB.rvq = true; draw(true); look('#r_prof'); }]]
};
const QUICK = [['Taak of afspraak toevoegen', () => run('new', { d: today() })], ['Glas water erbij', () => run('water', { v: 1 })], ['Hoofd leegmaken', () => go('vandaag', () => showPan('dump'))], ['Akkoord geven', () => go('vandaag', () => showPan('ak'))], ['Mail', () => go('vandaag', () => showPan('mail'))], ['Nieuws', () => go('vandaag', () => showPan('news'))]];
const EXTRA = [['Nieuw project', () => go('projecten', () => run('tnew'))], ['Levenswiel', () => go('jaar', () => look('#radar'))], ['Doelen en gewoontes aanpassen', () => run('settings')], ['Agenda synchroniseren', () => run('calnow')]];
let mAll = false;
let layer = null, picks = [], back = null;
const opt = (l, sub, f) => { picks.push(f); return `<button class="op" data-k="${picks.length - 1}"><span>${esc(l)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`; };
const plain = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function found(q) {
  const ws = plain(q).split(/\s+/).filter(Boolean), t = today(), hit = v => { const p = plain(v); return ws.every(w => p.includes(w)); }, out = [];
  for (const x of tops()) if (hit(x.n)) out.push([x.n, 'Project', () => go('projecten', () => { toonP(x.id); draw(true); look('#t_' + CSS.escape(x.id)); })]);
  for (const x of projs()) if (hit(x.n + ' ' + (x.goal || ''))) out.push([x.n, 'Subproject', () => go('projecten', () => { toonP(x.id); draw(true); look('#p_' + CSS.escape(x.id)); })]);
  for (const x of all().sort((a, b) => !!a.done - !!b.done || byDate(a, b))) if (hit(x.t)) out.push([x.t, [x.done ? 'Gedaan' : 'Taak', x.d && nice(x.d), tms(x)].filter(Boolean).join(', '), () => openTaak(x.id, x.d || '')]);
  for (const e of evList().filter(e => (e.dl || e.d) >= t || e.rep?.length).sort((a, b) => a.d.localeCompare(b.d))) if (hit(e.t)) out.push([e.t, [cname(e.c), nice(e.d), e.tm].filter(Boolean).join(', '), () => openEv(e.i)]);
  return out.slice(0, 8);
}
function fillMenu() {
  const q = $('#mq').value.trim(); picks = []; const l = q ? found(q) : [];
  $('#mres').innerHTML = q ? l.map(x => opt(...x)).join('') + (l.length ? '' : '<p class="mut">Niets gevonden.</p>') + opt('Nieuwe taak: ' + q, '', () => { openItem(null, today()); $('#e_t').value = q; }) : QUICK.concat(mAll ? EXTRA : []).map(x => opt(x[0], '', x[1])).join('') + (mAll ? '' : `<button class="fold" id="mmore"><span>Meer</span>${CHEV}</button>`);
}
const veil = on => { stage(); document.body.classList.toggle('stage', on && layer !== 'drawer'); $('#scrim').hidden = !on; if (ready) $('#app').inert = on; };
const grow = (e, kf, o) => Motion.off ? null : e.animate(kf, { duration: 340, easing: Motion.OUT, ...o });
function menu(on) {
  const e = $('#menu'), n = $('nav'); if (on === (layer === 'menu')) return; e.getAnimations().forEach(a => a.cancel());
  if (on) { shut(); back = document.activeElement; layer = 'menu'; $('#mq').value = ''; mAll = false; fillMenu(); e.hidden = false; veil(true); }
  const m = e.getBoundingClientRect(), b = n.getBoundingClientRect(), small = `inset(${m.height - b.height}px ${m.right - b.right}px 0px ${b.left - m.left}px round 28px)`, big = 'inset(0px 0px 0px 0px round 32px)';
  n.classList.toggle('gone', on); if (on) Motion.swap($('#mx .a'), $('#mx .b')); else Motion.swap($('#mx .b'), $('#mx .a'));
  if (on) { grow(e, [{ clipPath: small }, { clipPath: big }], { easing: Motion.SPRING }); grow($('#mres'), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }]); if (matchMedia('(pointer:fine)').matches) $('#mq').focus(); else e.focus(); }
  else { layer = null; veil(false); const a = grow(e, [{ clipPath: big }, { clipPath: small, opacity: .4 }], { duration: 220 }); if (a) a.onfinish = () => { if (layer !== 'menu') e.hidden = true; }; else e.hidden = true; back?.isConnected && back.focus({ preventScroll: true }); }
}
const DW = () => Math.min(304, innerWidth - 72);
function drawer(on) {
  const e = $('#drawer'); if (on && layer !== 'drawer') {
    shut(); back = document.activeElement; layer = 'drawer'; picks = [];
    e.innerHTML = `${opt('Zoeken', 'taken, afspraken en projecten', () => menu(true))}<h2>Overzicht</h2>${tops().map(x => { const l = steps0(x.id).filter(i => !i.done).length; picks.push(() => go('projecten', () => { toonP(x.id); draw(true); look('#t_' + CSS.escape(x.id)); })); return `<button class="op opp" data-k="${picks.length - 1}">${pic(x)}<span>${esc(x.n)}${l ? `<small>${cnt(l, 'stap', 'stappen')} open</small>` : ''}</span></button>`; }).join('')}<p class="mut">Meer</p>${opt('Levenswiel', '', () => go('jaar', () => look('#radar')))}${opt('Doelen en gewoontes aanpassen', '', () => run('settings'))}`;
    e.inert = false; veil(true);
  } else if (!on && layer === 'drawer') { layer = null; e.inert = true; veil(false); back?.isConnected && back.focus({ preventScroll: true }); }
  document.body.classList.toggle('dopen', on); document.body.style.removeProperty('--dx'); $('#ham').setAttribute('aria-expanded', on); if (on) e.focus();
}
function hold(a) {
  const e = $('#hold'); if (!a) { if (layer === 'hold') { layer = null; veil(false); e.hidden = true; } return; }
  shut(); layer = 'hold'; picks = []; const t = a.hash.slice(1); e.innerHTML = HOLD[t].map(([l, f]) => opt(l, '', () => go(t, f))).join(''); e.hidden = false; veil(true); navigator.vibrate?.(8);
  const r = a.getBoundingClientRect(), w = e.offsetWidth, x = Math.max(16, Math.min(innerWidth - w - 16, r.left + r.width / 2 - w / 2)); e.style.left = x + 'px'; e.style.bottom = innerHeight - $('nav').getBoundingClientRect().top + 8 + 'px'; e.style.transformOrigin = `${r.left + r.width / 2 - x}px 100%`;
  grow(e, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { easing: Motion.SPRING });
}
function shut() { if (layer === 'menu') menu(false); else if (layer === 'drawer') drawer(false); else if (layer === 'hold') hold(null); }
const choose = b => { const f = picks[+b.dataset.k]; shut(); f?.(); };
document.addEventListener('click', e => { const b = e.target.closest('.op'); if (b) choose(b); });
$('#scrim').addEventListener('click', shut); $('#mx').addEventListener('click', shut); $('#ham').addEventListener('click', () => ready && drawer(layer !== 'drawer'));
$('#mres').addEventListener('click', e => { if (!e.target.closest('#mmore')) return; mAll = true; fillMenu(); const l = $('#mres').children; if (!Motion.off) [...l].slice(QUICK.length).forEach((x, i) => Motion.reveal('mm' + i, () => x)); l[QUICK.length]?.focus({ preventScroll: true }); l[l.length - 1]?.scrollIntoView({ block: 'nearest' }); });
$('#mq').addEventListener('input', fillMenu); $('#mq').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = $('#mres .op'); if (b && $('#mq').value.trim()) choose(b); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && layer) shut(); });
/* toetsenbord van de telefoon: het zoekveld schuift mee omhoog */
visualViewport?.addEventListener('resize', () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'));

/* Menubalk zoals de tabbalk van iOS 26. Zodra je hem aanraakt komt de markering los als een heldere lens, gaat naar je vinger, vergroot wat eronder ligt
   en rekt mee met de snelheid. Loslaten opent het onderdeel en de lens zakt terug tot een vlakke markering. Alles loopt over veren, dus elke beweging is te onderbreken */
{ const nv = $('nav'), links = [...nv.querySelectorAll('a')], lz = $('.lz'), all2 = [...links, ...lz.children]; let nd = null;
  const maat = () => { lz.style.width = nv.clientWidth - 8 + 'px'; }; new ResizeObserver(maat).observe(nv); maat();
  let raf = 0, was = 0, doel = 0, p = 0, v = 0, l = 0, lv = 0, r = 0, los = false;
  const zet = () => { const q = Math.min(.2, Math.abs(r) * .02) * Math.min(1, l), st = nv.style; st.setProperty('--i', p.toFixed(4)); st.setProperty('--l', Math.max(0, l).toFixed(3)); st.setProperty('--sx', (1 + q).toFixed(3)); st.setProperty('--sy', (1 - q * .55).toFixed(3)); };
  const stap = t => {
    let dt = Math.min(.04, was ? (t - was) / 1e3 : .016); was = t;
    const vast = !!nd, ld = vast || los && Math.abs(doel - p) > .3 ? 1 : 0; if (!ld) los = false;
    for (; dt > 0; dt -= .004) { const h = Math.min(.004, dt);
      v += ((doel - p) * (vast ? 900 : 340) - v * (vast ? 56 : 28)) * h; p += v * h;
      lv += ((ld - l) * (ld ? 620 : 300) - lv * (ld ? 34 : 25)) * h; l += lv * h; r += (v - r) * Math.min(1, h * 22); }
    if (!nd && Math.abs(doel - p) < .002 && Math.abs(v) < .02 && Math.abs(l) < .004 && Math.abs(lv) < .04) { p = doel; v = l = lv = r = 0; zet(); raf = 0; return; }
    zet(); raf = requestAnimationFrame(stap);
  };
  const loop = () => { if (Motion.off) { p = doel; v = l = lv = r = 0; zet(); } else if (!raf) { was = 0; raf = requestAnimationFrame(stap); } };
  let eerst = true, nu = -1;
  window.Glas = { open(k) { if (nd || k === nu) return; nu = k; for (const e of all2) e.classList.toggle('go', e.dataset.t === TABS[k]); if (doel !== k) { doel = k; los = !eerst; } if (eerst) { eerst = false; p = k; } loop(); } };
  /* eerst het glas laten vertrekken, dan pas het nieuwe scherm tekenen: zo hapert de beweging niet */
  const naar = k => { doel = k; los = true; loop(); requestAnimationFrame(() => setTimeout(() => go(links[k].hash.slice(1)))); };
  nv.addEventListener('click', e => { const k = links.indexOf(e.target.closest('a')); if (k < 0 || !ready || e.defaultPrevented || e.metaKey || e.ctrlKey || links[k].hash === '#' + tab) return; e.preventDefault(); naar(k); });
  nv.addEventListener('pointerdown', e => { const k = links.indexOf(e.target.closest('a')); if (e.button || !e.isPrimary || !ready || layer || k < 0) return; nd = { id: e.pointerId, x: e.clientX, at: k }; doel = k; loop(); });
  addEventListener('pointermove', e => {
    if (!nd || e.pointerId !== nd.id || hp?.on) return;
    if (!nd.on) { if (Math.abs(e.clientX - nd.x) < 8) return; if (hp) { clearTimeout(hp.t); hp = null; } nd.on = true; try { nv.setPointerCapture(e.pointerId); } catch {} }
    const b = nv.getBoundingClientRect(), raw = (e.clientX - b.left - 4) / ((b.width - 8) / 5) - .5, at = Math.max(0, Math.min(4, raw));
    nd.at = at; doel = at + Motion.rub(raw - at, .2); loop();
  });
  const drop = (e, ok) => {
    if (!nd || e.pointerId !== nd.id) return; const d = nd; nd = null; los = true; const old = TABS.indexOf(tab);
    if (!d.on) { const op = ok && !hp?.on && links.indexOf(document.elementFromPoint(e.clientX, e.clientY)?.closest?.('nav a')) === d.at; if (!op) doel = old; return loop(); }
    eat(); const k = ok ? Math.round(d.at) : old; if (k === old) { doel = old; loop(); } else naar(k);
  };
  document.addEventListener('pointerup', e => drop(e, true), true); document.addEventListener('pointercancel', e => drop(e, false), true); }

/* vasthouden op een tabblad, of rechtsklikken op een pc */
let hp = null;
const eat = () => { const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 80); };
$('nav').addEventListener('pointerdown', e => { const a = e.target.closest('a'); if (!a || !ready || e.button) return; hp = { a, x: e.clientX, y: e.clientY, t: setTimeout(() => { hp.on = true; hold(a); }, 520) }; });
$('nav').addEventListener('contextmenu', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); if (ready && !hp) hold(a); });
$('nav').addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('pointermove', e => { if (!hp) return; if (!hp.on && Math.hypot(e.clientX - hp.x, e.clientY - hp.y) > 10) { clearTimeout(hp.t); hp = null; } else if (hp.on) for (const b of document.querySelectorAll('#hold .op')) b.classList.toggle('at', b === document.elementFromPoint(e.clientX, e.clientY)?.closest('.op')); });
document.addEventListener('pointerup', e => { if (!hp) return; clearTimeout(hp.t); const on = hp.on; hp = null; if (!on) return; eat(); const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#hold .op'); if (b) choose(b); });
document.addEventListener('pointercancel', () => { if (hp) clearTimeout(hp.t); hp = null; });

/* vegen, alleen met een vinger. De randen van het scherm blijven van iOS */
/* keuzebalk: de witte ballon is te slepen. Loslaten kiest de dichtstbijzijnde optie; binnen de balk veegt de pagina niet mee */
let sg = null;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('.seg'); if (!el || !ready || e.button || !e.isPrimary || sg) return;
  const bs = [...el.children].filter(b => !b.disabled), on = bs.find(b => b.getAttribute('aria-pressed') === 'true'), raak = e.target.closest('button');
  if (bs.length > 1) sg = { el, bs, on, x: e.clientX, y: e.clientY, r: bs.map(b => { const q = b.getBoundingClientRect(); return { l: q.left, w: q.width, m: q.left + q.width / 2 }; }), vast: !!on && raak === on };
});
const sgStop = () => { const g = sg; sg = null; if (!g) return; g.el.classList.remove('slp', 'los'); g.bs.forEach(b => b.classList.remove('ond')); g.on?.style.removeProperty('--sx'); };
document.addEventListener('pointermove', e => {
  if (!sg || !e.isPrimary || sg.klaar) return; const g = sg, dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.go) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sg = null; return; } if (Math.abs(dx) < 5) return; g.go = true; schuif = true; g.el.classList.add('slp'); }
  const n = g.r.length - 1, k = g.on ? g.bs.indexOf(g.on) : -1, c = Math.min(g.r[n].m, Math.max(g.r[0].m, g.vast ? g.r[k].m + dx : e.clientX));
  g.i = g.r.reduce((a, q, i) => Math.abs(q.m - c) < Math.abs(g.r[a].m - c) ? i : a, 0);
  g.bs.forEach((b, i) => b.classList.toggle('ond', i === g.i)); if (k >= 0) g.on.style.setProperty('--sx', c - g.r[k].m + 'px');
});
document.addEventListener('pointerup', e => {
  if (!sg || !e.isPrimary || sg.klaar) return; const g = sg; if (!g.go) { sg = null; return; }
  g.klaar = true; eat(); const b = g.bs[g.i], k = g.on ? g.bs.indexOf(g.on) : -1; g.el.classList.add('los'); if (k >= 0) g.on.style.setProperty('--sx', g.r[g.i].m - g.r[k].m + 'px');
  setTimeout(() => { sgStop(); if (b && b !== g.on && b.isConnected) b.click(); }, Motion.off ? 90 : 190);
});
document.addEventListener('pointercancel', () => { if (sg && !sg.klaar) sgStop(); });
let sw = null;
const edited = () => !!ed?.sr || [...$('#dlg').querySelectorAll('input,textarea')].some(i => i.value !== i.defaultValue);
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || !e.isPrimary || !ready || hp || e.clientX < 24 || e.clientX > innerWidth - 24 || e.target.closest('input,textarea,select,nav,.seg')) { sw = null; return; } sw = { x: e.clientX, y: e.clientY, t: performance.now() }; });
document.addEventListener('pointermove', e => {
  if (!sw || !e.isPrimary) return; if (dr?.on) { sw = null; return; } const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.go) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; } if (Math.abs(dx) < 14 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    const i = TABS.indexOf(tab), right = dx > 0; sw.go = $('#dlg').open ? 'dlg' : layer ? layer : right && tab === 'week' && wkView === 'maand' ? 'maand' : right && !i ? 'lade' : 'tab'; sw.dir = right ? 1 : -1; sw.end = sw.go === 'tab' && !TABS[i - sw.dir]; if (sw.go === 'lade') { drawer(true); document.body.classList.remove('dopen'); } }
  const w = DW(), s = sw; s.dx = dx; document.body.classList.add('swipe');
  if (s.go === 'drawer' || s.go === 'lade') document.body.style.setProperty('--dx', (x => x > w ? w + Motion.rub(x - w, 48) : Math.max(0, x))((s.go === 'lade' ? 0 : w) + dx) + 'px');
  else { const el = s.go === 'dlg' ? $('#dlg') : s.go === 'menu' ? $('#menu') : s.go === 'hold' ? $('#hold') : $('#app'); s.el = el; el.style.translate = (s.end || (s.go !== 'tab' && dx < 0) ? Motion.rub(dx) : dx * .7) + 'px'; }
});
const swiped = ok => {
  const s = sw; sw = null; if (!s?.go) return; document.body.classList.remove('swipe'); eat(); const v = s.dx / (performance.now() - s.t), far = ok && Math.sign(s.dx) === s.dir && (Math.abs(s.dx) > 72 || Math.abs(v) > .5 && Math.abs(s.dx) > 32);
  if (s.go === 'lade') return drawer(far); if (s.go === 'drawer') return drawer(!(far && s.dir < 0));
  const el = s.el, x = el.style.translate; el.style.translate = ''; const yes = far && !s.end && (s.go === 'tab' || s.dir > 0) && !(s.go === 'dlg' && edited());
  if (!yes) { grow(el, [{ translate: x }, { translate: '0px' }], { duration: 300, easing: Motion.SPRING }); return; }
  if (s.go === 'tab') return go(TABS[TABS.indexOf(tab) - s.dir]); if (s.go === 'maand') return run('wview', { v: 'week' }); if (s.go !== 'dlg') return shut();
  const a = grow(el, [{ translate: x, opacity: 1 }, { translate: '100vw', opacity: 0 }], { duration: 200, easing: 'ease-in' }); if (a) a.onfinish = () => el.close(); else el.close();
};
document.addEventListener('pointerup', e => { if (e.isPrimary) swiped(true); }); document.addEventListener('pointercancel', () => swiped(false));

/* grote titel klapt in tot een kleine titel bovenaan */
const fold = () => { const p = Math.max(0, Math.min(1, scrollY / 96)), h1 = $('.hero h1'); if (!h1) return; h1.style.setProperty('--p', p.toFixed(3)); $('#bar').classList.toggle('on', p > .45); };
addEventListener('scroll', fold, { passive: true });
function titled() { const h1 = $('.hero h1'); if (h1) $('#bt').textContent = tab === 'vandaag' ? nice(today()) : h1.textContent; fold(); }

/* ---------- start ---------- */
const start = s => { if (s) { Object.assign(F, s.F || {}); } route(); connect(); };
window.claude?.hot?.snapshot?.(() => ({ F }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
window.__planner = { parse, fromWidget };
}
