/*planner-widget*/
/* Widget voor de app Scriptable. Leest en schrijft rechtstreeks in de privé-opslag; de sleutel staat in de sleutelhanger van de iPhone.
   OPSLAG (eigenaar/naam) komt uit het korte script dat de planner je laat kopiëren. */
const KEY = 'planner-sleutel', fm = FileManager.local(), file = n => fm.joinPath(fm.documentsDirectory(), 'planner-' + n + '.json');
const ls = { get: n => { try { return JSON.parse(fm.readString(file(n))); } catch (e) { return null; } }, set: (n, v) => fm.writeString(file(n), JSON.stringify(v)) };
const p2 = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const NOW = new Date(), T = iso(NOW), dag = n => { const d = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + n, 12); return iso(d); };
const minute = () => Math.floor(Date.now() / 60000), MA = -((NOW.getDay() + 6) % 7);
const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'], DOEL = 8;
const maand = NOW.getFullYear() < 2027 ? '2027-01' : T.slice(0, 7);

/* ---------- opslag ---------- */
async function api(path, opt = {}) {
  const r = new Request('https://api.github.com/repos/' + OPSLAG + path + (opt.method ? '' : '?t=' + Date.now()));
  r.method = opt.method || 'GET'; r.timeoutInterval = 15; if (opt.body) r.body = JSON.stringify(opt.body);
  r.headers = { Authorization: 'Bearer ' + Keychain.get(KEY), Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache' };
  const j = await r.loadJSON(), st = r.response.statusCode; if (st >= 300) throw Object.assign(new Error('GitHub ' + st), { st }); return j;
}
const lees = async c => { const j = await api('/contents/data/' + c + '.json'); return { sha: j.sha, d: JSON.parse(Data.fromBase64String(j.content.replace(/\s/g, '')).toRawString()) }; };
const glazen = x => Math.max(0, ((x || {}).w || 0) + ((x || {}).ww || 0));
const soort = o => o.a === 'invest' ? 'meta' : 'days';
/* Past een tik toe op de nieuwste gegevens. Alleen het aangetikte veld verandert. */
function pas(c, d, o) {
  if (c === 'meta') { const v = d.invest = { ...d.invest }; if (o.a === 'invest' && o.m > ((v.at || {})[o.k] || 0)) { v[o.k] = o.v ? (d.profile || {}).amount || 1 : 0; v.at = { ...v.at, [o.k]: o.m }; } return; }
  const x = d[o.d] = { ...d[o.d] }, hs = x.hs || {};
  if (o.a === 'water') { x.w = Math.max(0, Math.min(20, glazen(x) + o.v)) - (x.ww || 0); return; }
  if (o.m < (hs[o.a === 'train' ? 'train' : o.k] || 0)) return; // in de app is daarna nog iets gewijzigd
  if (o.a === 'train') { x.trained = !!o.v; x.hs = { ...hs, train: o.m }; } else { x.h = { ...x.h, [o.k]: !!o.v }; x.hs = { ...hs, [o.k]: o.m }; }
}
async function bewaar(ops) {
  for (const c of ['days', 'meta']) {
    const mijn = ops.filter(o => soort(o) === c); if (!mijn.length) continue;
    for (let i = 0; ; i++) {
      const b = await lees(c); mijn.forEach(o => pas(c, b.d, o));
      try { await api('/contents/data/' + c + '.json', { method: 'PUT', body: { message: 'widget', sha: b.sha, content: Data.fromString(JSON.stringify(b.d)).toBase64String() } }); }
      catch (e) { if ((e.st !== 409 && e.st !== 422) || i > 4) throw e; continue; }
      ls.set('wacht', (ls.get('wacht') || []).filter(o => !mijn.some(m => m.n === o.n))); break;
    }
  }
}
/* Tikken zonder verbinding blijven staan en gaan bij de volgende ronde alsnog mee. */
async function gegevens(zelf) {
  const w = ls.get('wacht') || [], klaar = zelf ? w : w.filter(o => Date.now() - o.n > 60000); let fout = null;
  try { if (klaar.length) await bewaar(klaar); const [a, b] = await Promise.all([lees('days'), lees('meta')]); ls.set('stand', { days: a.d, meta: { profile: { habits: (b.d.profile || {}).habits, train: (b.d.profile || {}).train, amount: (b.d.profile || {}).amount }, invest: b.d.invest, hevy: { w: (b.d.hevy || {}).w }, wid: b.d.wid }, at: Date.now() }); }
  catch (e) { fout = e; }
  const s = ls.get('stand') || { days: {}, meta: {} }; for (const o of ls.get('wacht') || []) pas(soort(o), soort(o) === 'meta' ? s.meta : s.days, o);
  return { ...s, fout };
}

/* ---------- vormgeving: zwart, donkerblauw, glas ---------- */
const K = (h, a = 1) => new Color('#' + h, a), WIT = K('FFFFFF'), ZACHT = K('B9C4E8'), INKT = K('06091A');
const verloop = (c, l, a = [0, 0], b = [0, 1]) => { const g = new LinearGradient(); g.colors = c; g.locations = l; g.startPoint = new Point(...a); g.endPoint = new Point(...b); return g; };
const ROND = URLScheme.forRunningScript(), url = (a, v, k = '') => `${ROND}?a=${a}&v=${v}&k=${encodeURIComponent(k)}`;
function tekst(s, t, f, k = WIT) { const x = s.addText(String(t)); x.font = f; x.textColor = k; x.lineLimit = 1; x.minimumScaleFactor = 0.7; return x; }
const vet = n => Font.boldSystemFont(n), half = n => Font.semiboldSystemFont(n), gewoon = n => Font.systemFont(n);
function glasBeeld(n, w, h) {
  const c = new DrawContext(); c.size = new Size(w, h); c.opaque = false; c.respectScreenScale = true;
  const L = y => w * (0.05 + 0.11 * y / h), vorm = (top, i, dicht) => {
    const p = new Path(), b = h - 2 - i; p.move(new Point(L(top) + i, top)); p.addLine(new Point(L(h * 0.86) + i, h * 0.86)); p.addQuadCurve(new Point(w * 0.27 + i, b), new Point(L(h) + i, b));
    p.addLine(new Point(w * 0.73 - i, b)); p.addQuadCurve(new Point(w - L(h * 0.86) - i, h * 0.86), new Point(w - L(h) - i, b)); p.addLine(new Point(w - L(top) - i, top)); if (dicht) p.closeSubpath(); return p;
  };
  c.addPath(vorm(3, 0, true)); c.setFillColor(K('3F66FF', 0.2)); c.fillPath();
  if (n > 0) {
    const i = w * 0.07, y = Math.min(h * 0.84, h - 4 - (h - 12) * Math.min(1, n / DOEL));
    c.addPath(vorm(y, i, true)); c.setFillColor(K('2F50E0')); c.fillPath();
    const r = new Path(); r.addEllipse(new Rect(L(y) + i, y - h * 0.03, w - 2 * (L(y) + i), h * 0.06)); c.addPath(r); c.setFillColor(K('8FA6FF')); c.fillPath();
  }
  c.addPath(vorm(3, 0)); c.setStrokeColor(WIT); c.setLineWidth(w > 50 ? 3 : 2.5); c.strokePath();
  const gl = new Path(); gl.move(new Point(w * 0.8, h * 0.16)); gl.addLine(new Point(w * 0.76, h * 0.58)); c.addPath(gl); c.setStrokeColor(K('FFFFFF', 0.35)); c.setLineWidth(2); c.strokePath();
  return c.getImage();
}
function vlak(s, b, h, aan, u) {
  const x = s.addStack(); x.size = new Size(b, h); x.cornerRadius = 14; x.centerAlignContent(); x.setPadding(0, 10, 0, 8); x.spacing = 7;
  x.backgroundGradient = aan ? verloop([WIT, K('DCE4FF')], [0, 1]) : verloop([K('2C44A8'), K('16225F'), K('0F1846')], [0, 0.45, 1], [1, 0], [0, 1]);
  x.borderWidth = 1; x.borderColor = aan ? WIT : K('5B78F0', 0.75); if (u) x.url = u; return x;
}
function vink(s, aan, n = 18) { const i = s.addImage(SFSymbol.named(aan ? 'checkmark.circle.fill' : 'circle').image); i.imageSize = new Size(n, n); i.tintColor = aan ? INKT : WIT; }
function rond(s, n, u) { const x = s.addStack(); x.size = new Size(n, n); x.cornerRadius = n / 2; x.centerAlignContent(); x.backgroundColor = K('1E2F7D'); x.borderWidth = 1; x.borderColor = K('5B78F0', 0.75); x.url = u; const i = x.addImage(SFSymbol.named('minus').image); i.imageSize = new Size(n / 2, n / 2); i.tintColor = WIT; }
const kort = n => { if (n === 'Morgen kort voorbereid') return 'Dag gepland'; const w = n.split(',')[0].replace(/\bminuten\b/, 'min').split(' '); let o = ''; while (w.length && (o + ' ' + w[0]).trim().length <= 16) o = (o + ' ' + w.shift()).trim(); return o || n.slice(0, 16); };
const klok = ms => { const d = new Date(ms); return p2(d.getHours()) + '.' + p2(d.getMinutes()); };

function maak(g, soortW) {
  const P = { habits: [], train: 2, amount: 0, ...g.meta.profile }, x = g.days[T] || {}, n = glazen(x), hb = (P.habits || []).slice(0, 5), aan = id => !!(x.h || {})[id];
  const hevy = new Set(Object.values((g.meta.hevy || {}).w || {})), getraind = d => hevy.has(d) || !!(g.days[d] || {}).trained, wk = [0, 1, 2, 3, 4, 5, 6].filter(i => getraind(dag(MA + i))).length;
  const w = new ListWidget(), klaar = hb.filter(h => aan(h.id)).length;
  const mn = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + 1, 0, 1), kw = new Date(Date.now() + 9e5); w.refreshAfterDate = kw < mn ? kw : mn;
  if (/^accessory/.test(soortW)) {
    if (soortW === 'accessoryInline') tekst(w, `${n}/${DOEL} water, ${klaar}/${hb.length} gewoontes`, gewoon(15));
    else if (soortW === 'accessoryCircular') { w.addAccessoryWidgetBackground = true; const a = tekst(w, `${n}/${DOEL}`, vet(18)); a.centerAlignText(); const b = tekst(w, 'water', gewoon(11)); b.centerAlignText(); }
    else { tekst(w, `Water ${n} van ${DOEL}`, half(15)); tekst(w, `${klaar} van ${hb.length} gewoontes`, gewoon(15)); const v = hb.find(h => !aan(h.id)); tekst(w, v ? kort(v.n) : 'Alles gedaan', gewoon(15)); }
    return w;
  }
  w.backgroundGradient = verloop([K('1B2F86'), K('080F30'), K('000000'), K('000000'), K('0E194C')], [0, 0.3, 0.5, 0.75, 1], [1, 0], [0, 1]); w.setPadding(14, 14, 14, 14);
  if (soortW === 'small') {
    w.url = url('water', 1); const a = w.addStack(); a.centerAlignContent(); const l = a.addStack(); l.layoutVertically(); tekst(l, 'Water', gewoon(14), ZACHT); tekst(l, `${n}/${DOEL}`, vet(32)); a.addSpacer(); const i = a.addImage(glasBeeld(n, 44, 56)); i.imageSize = new Size(44, 56);
    w.addSpacer(); for (const h of hb.slice(0, 3)) { const r = w.addStack(); r.centerAlignContent(); r.spacing = 6; const v = r.addImage(SFSymbol.named(aan(h.id) ? 'checkmark.circle.fill' : 'circle').image); v.imageSize = new Size(13, 13); v.tintColor = aan(h.id) ? WIT : K('7C93F5'); tekst(r, kort(h.n), gewoon(12), aan(h.id) ? WIT : ZACHT); w.addSpacer(3); }
    return w;
  }
  const groot = soortW !== 'medium', B = groot ? 308 : 308, rij = (s, h, b, hg) => { const v = vlak(s, b, hg, aan(h.id), url('habit', aan(h.id) ? 0 : 1, h.id)); vink(v, aan(h.id)); tekst(v, kort(h.n), half(13), aan(h.id) ? INKT : WIT); v.addSpacer(); };
  const oud = g.fout ? (g.fout.st === 401 ? 'Sleutel geweigerd' : g.at ? 'Stand van ' + klok(g.at) : 'Geen verbinding') : '';
  const trein = (s, b, hg, vol) => { const t = getraind(T), v = vlak(s, b, hg, t, hevy.has(T) ? null : url('train', t ? 0 : 1)); vink(v, t); if (vol) { const k = v.addStack(); k.layoutVertically(); tekst(k, 'Training', half(13), t ? INKT : WIT); tekst(k, `${wk}/${P.train} deze week`, gewoon(12), t ? INKT : ZACHT); } else tekst(v, `Training ${wk}/${P.train}`, half(13), t ? INKT : WIT); v.addSpacer(); };
  if (!groot) {
    const r = w.addStack(); r.centerAlignContent();
    const l = r.addStack(); l.layoutVertically(); l.size = new Size(116, 0);
    const kop = l.addStack(); kop.url = url('water', 1); const i = kop.addImage(glasBeeld(n, 58, 74)); i.imageSize = new Size(58, 74); kop.addSpacer();
    l.addSpacer(6); const o = l.addStack(); o.centerAlignContent(); o.spacing = 8; const c = o.addStack(); c.layoutVertically(); c.url = url('water', 1); tekst(c, `${n}/${DOEL}`, vet(26)); tekst(c, oud || String(n * 0.25).replace('.', ',') + ' liter', gewoon(12), ZACHT); rond(o, 30, url('water', -1));
    r.addSpacer(); const k = r.addStack(); k.layoutVertically(); k.spacing = 5; const lijst = hb.length > 3 ? [...hb.filter(h => !aan(h.id)), ...hb.filter(h => aan(h.id))].slice(0, 3) : hb; for (const h of lijst) rij(k, h, 178, 28); trein(k, 178, 28);
    return w;
  }
  const kop = w.addStack(); kop.centerAlignContent(); const dt = tekst(kop, `${NOW.getDate()} ${MND[NOW.getMonth()]}`, half(17)); kop.addSpacer(); if (oud) tekst(kop, oud, gewoon(12), ZACHT); w.addSpacer(10);
  const r = w.addStack(); r.centerAlignContent(); r.spacing = 16; const gw = r.addStack(); gw.url = url('water', 1); const i = gw.addImage(glasBeeld(n, 78, 100)); i.imageSize = new Size(78, 100);
  const m = r.addStack(); m.layoutVertically(); const o = m.addStack(); o.centerAlignContent(); o.spacing = 8; const c = o.addStack(); c.url = url('water', 1); c.bottomAlignContent(); c.spacing = 6; tekst(c, `${n}/${DOEL}`, vet(40)); tekst(c, String(n * 0.25).replace('.', ',') + ' l', gewoon(15), ZACHT); o.addSpacer(); rond(o, 36, url('water', -1));
  m.addSpacer(10); const wr = m.addStack(); wr.spacing = 5; 'mdwdvzz'.split('').forEach((a, j) => { const d = dag(MA + j), q = Math.min(1, glazen(g.days[d]) / DOEL), s = wr.addStack(); s.layoutVertically(); s.spacing = 4; const b = s.addStack(); b.size = new Size(25, 7); b.cornerRadius = 3.5; b.backgroundColor = q ? K('FFFFFF', 0.35 + 0.65 * q) : K('24378F'); const z = s.addStack(); z.size = new Size(25, 15); z.centerAlignContent(); tekst(z, a, d === T ? vet(12) : gewoon(12), d === T ? WIT : ZACHT); });
  w.addSpacer(); const veel = hb.length > 3; for (let j = 0; j < hb.length; j += veel ? 2 : 1) { const s = w.addStack(); s.spacing = 6; if (veel) { rij(s, hb[j], 151, 34); if (hb[j + 1]) rij(s, hb[j + 1], 151, 34); } else rij(s, hb[j], B, 34); w.addSpacer(6); }
  const s = w.addStack(); s.spacing = 6; trein(s, 151, 46, true); const inv = !!(g.meta.invest || {})[maand], v = vlak(s, 151, 46, inv, url('invest', inv ? 0 : 1, maand)); vink(v, inv); const k = v.addStack(); k.layoutVertically(); tekst(k, 'Beleggen', half(13), inv ? INKT : WIT); tekst(k, `€ ${P.amount} ${MND[+maand.slice(5) - 1].slice(0, 3)}`, gewoon(12), inv ? INKT : ZACHT); v.addSpacer();
  return w;
}
const leeg = t => { const w = new ListWidget(); w.backgroundColor = K('000000'); w.url = ROND; tekst(w, 'Planner', half(15)); tekst(w, t, gewoon(13), ZACHT).lineLimit = 3; return w; };

/* ---------- start ---------- */
async function koppel(msg) {
  const a = new Alert(); a.title = 'Planner koppelen'; a.message = msg || 'Plak de sleutel die je in de planner hebt gekopieerd.'; a.addSecureTextField('Sleutel', ''); a.addAction('Koppel'); a.addCancelAction('Annuleer');
  if (await a.presentAlert() < 0) return false; const t = a.textFieldValue(0).trim(); if (!t) return koppel('Er is niets ingevuld. Plak de sleutel.');
  const oud = Keychain.contains(KEY) ? Keychain.get(KEY) : null; Keychain.set(KEY, t);
  try {
    for (let i = 0; ; i++) { const b = await lees('meta'); b.d.wid = { ok: Date.now() }; try { await api('/contents/data/meta.json', { method: 'PUT', body: { message: 'widget gekoppeld', sha: b.sha, content: Data.fromString(JSON.stringify(b.d)).toBase64String() } }); break; } catch (e) { if ((e.st !== 409 && e.st !== 422) || i > 4) throw e; } }
    Pasteboard.copyString(''); return true;
  } catch (e) { if (oud) Keychain.set(KEY, oud); else Keychain.remove(KEY); return koppel(e.st === 401 ? 'Deze sleutel klopt niet. Kopieer hem opnieuw in de planner.' : e.st === 403 || e.st === 404 ? 'Deze sleutel heeft geen toegang tot je opslag.' : 'Geen verbinding met GitHub. Probeer het opnieuw.'); }
}
const heeft = Keychain.contains(KEY);
if (config.runsInWidget) { Script.setWidget(heeft ? maak(await gegevens(false), config.widgetFamily || 'medium') : leeg('Tik om te koppelen.')); }
else {
  const q = args.queryParameters || {}; let door = heeft || await koppel();
  if (door && ['water', 'habit', 'train', 'invest'].includes(q.a)) ls.set('wacht', [...(ls.get('wacht') || []), { n: Date.now(), a: q.a, v: +q.v, k: q.k || '', d: T, m: minute() }]);
  if (door) { let g = await gegevens(true); if (g.fout && g.fout.st === 401 && await koppel('Je sleutel is verlopen of ingetrokken. Plak een nieuwe.')) g = await gegevens(true); const w = maak(g, 'medium'); Script.setWidget(w); await w.presentMedium(); }
}
Script.complete();
