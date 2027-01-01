/* Beweging. planner.js tekent het hele scherm opnieuw; deze module meet ervoor en erna en laat het verschil bewegen.
   Alles is te onderbreken: een nieuwe beweging begint waar de vorige op dat moment is. Bij "Verminder beweging" staat alles uit. */
window.Motion = (() => {
  const q = matchMedia('(prefers-reduced-motion:reduce)'), fine = matchMedia('(hover:hover) and (pointer:fine)');
  const SPRING = 'cubic-bezier(.3,1.3,.45,1)', OUT = 'cubic-bezier(.2,.8,.2,1)';
  const live = new Map(), shown = new Map(), from = new Map(); // lopende bewegingen, zichtbare getallen, startplek na slepen
  let old = null, acted = 0, undoing = false, page = null;
  const touch = () => { acted = performance.now(); }, busy = () => performance.now() - acted < 1500;
  /* sleutel -> beweging. Wordt het element vervangen, dan gaat de beweging op dezelfde plek verder */
  function run(key, find, kf, o) {
    live.get(key)?.a?.cancel();
    const r = { find, kf, o: { easing: OUT, duration: 320, fill: 'backwards', ...o }, t0: performance.now() }; live.set(key, r); play(key, r); return r;
  }
  function play(key, r) {
    const e = r.find(), t = performance.now() - r.t0; if (!e || t >= r.o.duration * (r.o.iterations || 1) + (r.o.delay || 0)) { live.delete(key); return; }
    const a = r.a = e.animate(r.kf, r.o); a.currentTime = t; a.onfinish = () => { if (live.get(key) === r) live.delete(key); };
  }
  const prog = key => { const a = live.get(key)?.a, p = a?.effect?.getComputedTiming().progress; return p == null ? 1 : p; };
  const keyed = (app, sel, name) => { const m = new Map(), n = {}; for (const e of app.querySelectorAll(sel)) { let k = name(e); if (!k) continue; n[k] = (n[k] || 0) + 1; if (n[k] > 1) k += '#' + n[k]; m.set(k, e); } return m; };
  const cards = app => keyed(app, '.card', e => e.id || (e.dataset.day && 'd' + e.dataset.day) || e.querySelector('h2')?.textContent);
  const items = app => keyed(app, '.it[data-id]', e => e.dataset.id);
  const bars = app => { const m = new Map(); for (const [k, c] of cards(app)) [...c.querySelectorAll('.bar i')].forEach((e, i) => { if (e.closest('.card') === c) m.set(k + '|' + i, e); }); return m; };
  const near = r => r.bottom > -240 && r.top < innerHeight + 240;
  const css = s => CSS.escape(s);

  function before(app) {
    if (q.matches) { old = null; return; }
    const seg = new Map(); for (const s of app.querySelectorAll('.seg')) { const b = s.querySelector('[aria-pressed=true]'); if (b) { const k = s.getAttribute('aria-label'), r = live.get('seg' + k); seg.set(k, b.offsetLeft + (r ? r.dx * (1 - prog('seg' + k)) : 0)); } }
    const st = new Map(); for (const e of app.querySelectorAll('[role=checkbox][id],[aria-expanded][id]')) st.set(e.id, e.getAttribute('aria-checked') || e.getAttribute('aria-expanded'));
    const cr = new Map([...cards(app)].map(([k, e]) => { const r = e.getBoundingClientRect(), c = live.get('clip' + k); return [k, { r, h: r.height - (c ? c.cut * (1 - prog('clip' + k)) : 0) }]; }));
    const br = new Map([...bars(app)].map(([k, e]) => [k, e.getBoundingClientRect().width])), bd = new Map([...app.querySelectorAll('.bdg')].map(e => [e.parentNode.id, +e.textContent || 0]));
    old = { br, bd, cr, ir: new Map([...items(app)].map(([k, e]) => [k, e.getBoundingClientRect()])), seg, st, step: app.querySelector('.step')?.classList.contains('open') };
    for (const [k, r] of from) old.ir.set(k, r);
  }

  function after(app, pg) {
    const dir = page ? Math.sign(pg.map((v, i) => v === page[i] ? 0 : v > page[i] ? 1 : -1).find(Boolean) || 0) : 0, first = !page, sameTab = page && page[0] === pg[0]; page = pg;
    if (q.matches || !old) { from.clear(); undoing = false; for (const e of app.querySelectorAll('[data-n]')) shown.set(e.dataset.n, value(e.textContent)); return; }
    const o = old, seen = new Set(); old = null;
    if (dir) {
      for (const [k, r] of live) if (!k.startsWith('num')) { r.a?.cancel(); live.delete(k); }
      /* slide direction: verder in de tijd of naar rechts in de balk komt van rechts */
      const pick = i => () => [...app.children].filter(e => !e.matches('.hero') && !(sameTab && e.matches('.vt')))[i];
      for (let i = 0; i < Math.min(8, app.children.length); i++) if (pick(i)()) run('slide' + i, pick(i), [{ transform: `translateX(${dir * 72}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: i * 24 });
reveal('slideh', () => app.querySelector('.hero h1'));
    } else {
      for (const [k, r] of live) if (!k.startsWith('fl')) play(k, r);
      const moving = [...live.keys()].some(k => k.startsWith('fl'));
      if (busy() || moving || from.size) flip(app, o);
      icons(app, o); if (!first) grow(app, o);
    }
    thumbs(app, o, dir && !sameTab);
    numbers(app, dir && !sameTab, first); ping(app, o);
    from.clear(); undoing = false;
  }

  /* expanding cards, animated sorting, drag and drop, animated undo */
  function flip(app, o) {
    const cm = cards(app), im = items(app), nr = new Map([...cm].map(([k, e]) => [k, e.getBoundingClientRect()])), ir = new Map([...im].map(([k, e]) => [k, e.getBoundingClientRect()])), shift = new Map(), kof = new Map([...cm].map(([k, e]) => [e, k]));
    const into = new Set(); for (const [k, e] of im) { const c = kof.get(e.closest('.card')); if (o.ir.has(k) && from.has(k)) into.add(c); }
    for (const [k, e] of cm) {
      const a = o.cr.get(k), b = nr.get(k); live.delete('flc' + k); if (!near(b)) continue;
      if (!a) { if (busy()) run('new' + k, () => cards(app).get(k), [{ transform: 'translateY(16px) scale(.98)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320 }); continue; }
      const dx = a.r.left - b.left, dy = a.r.top - b.top;
      if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && Math.abs(dy) < innerHeight * 1.5) { shift.set(k, [dx, dy]); run('flc' + k, () => cards(app).get(k), [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 380 }); }
      const cut = b.height - a.h; if (cut > 8 && !into.has(k)) run('clip' + k, () => cards(app).get(k), [{ clipPath: `inset(-48px -48px ${cut}px -48px round 24px)` }, { clipPath: 'inset(-48px -48px -48px -48px round 24px)' }], { duration: 380 }).cut = cut;
    }
    let n = 0;
    for (const [k, e] of im) {
      const a = o.ir.get(k), b = ir.get(k), c = shift.get(kof.get(e.closest('.card'))) || [0, 0], find = () => items(app).get(k); live.delete('fli' + k); if (!near(b)) continue;
      if (a) { const dx = a.left - b.left - c[0], dy = a.top - b.top - c[1]; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { e.style.zIndex = from.has(k) ? 3 : 1; run('fli' + k, find, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 380, easing: SPRING }); } }
      else if (busy()) run('add' + k, find, undoing ? [{ transform: 'translateX(48px) scale(.96)', opacity: 0, backgroundColor: '#cdcdcd66' }, { transform: 'none', opacity: 1, backgroundColor: '#cdcdcd40', offset: .5 }, { transform: 'none', opacity: 1, backgroundColor: '#cdcdcd00' }] : [{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: undoing ? 400 : 280, delay: Math.min(8, n++) * 32 });
    }
  }
  /* icon morphing en de knop die uitklapt */
  function icons(app, o) {
    for (const [id, v] of o.st) {
      const e = document.getElementById(id), w = e && (e.getAttribute('aria-checked') || e.getAttribute('aria-expanded')); if (!e || w === v) continue; const on = w === 'true', at = s => () => document.getElementById(id)?.querySelector(s);
      if (e.matches('.ck')) { run('tick' + id, at('path'), [{ strokeDashoffset: on ? 1 : 0 }, { strokeDashoffset: on ? 0 : 1 }], { duration: 280, delay: on ? 90 : 0 }); run('dot' + id, at('i'), [{ transform: `scale(${on ? .6 : 1.15})` }, { transform: `scale(${on ? 1.2 : .92})`, offset: .5 }, { transform: 'none' }], { duration: 380 }); if (on) pulse(e.querySelector('i')); }
      else if (e.matches('[role=checkbox]')) { run('tick' + id, at('.hc path,path'), [{ strokeDashoffset: on ? 1 : 0 }, { strokeDashoffset: on ? 0 : 1 }], { duration: 280, delay: on ? 90 : 0 }); run('dot' + id, at('.hc'), [{ transform: `scale(${on ? .6 : 1.15})` }, { transform: `scale(${on ? 1.3 : .92})`, offset: .5 }, { transform: 'none' }], { duration: 420 }); }
      else run('pm' + id, at('.v'), [{ transform: `rotate(${on ? 0 : 90}deg)` }, { transform: `rotate(${on ? 90 : 180}deg)` }], { duration: 320, easing: SPRING });
      if (on && e.matches('.fold')) reveal('rv' + id, () => document.getElementById(id)?.nextElementSibling);
    }
    const s = app.querySelector('.step'); if (s && o.step !== undefined && o.step !== s.classList.contains('open')) { const op = !o.step; run('step', () => app.querySelector('.step>:first-child'), [{ width: op ? '0px' : '44px', opacity: op ? 0 : 1, visibility: 'visible' }, { width: op ? '44px' : '0px', opacity: op ? 1 : 0, visibility: 'visible' }], { duration: 380, easing: op ? SPRING : OUT }); }
  }
  /* battery/progress: een balk groeit van de oude stand naar de nieuwe */
  function grow(app, o) {
    for (const [k, e] of bars(app)) { const a = o.br.get(k), b = e.getBoundingClientRect().width; if (a == null || Math.abs(a - b) < 1) continue; run('bar' + k, () => bars(app).get(k), [{ width: a + 'px' }, { width: b + 'px' }], { duration: 520 }); }
  }
  /* ping: een rood bolletje zendt twee ringen uit zodra er iets bij komt, daarna is het stil */
  function ping(app, o) {
    for (const e of app.querySelectorAll('.bdg')) { const id = e.parentNode.id, n = +e.textContent || 0; if (!id || n <= (o.bd.get(id) || 0)) continue;
      run('ping' + id, () => document.getElementById(id)?.querySelector('.bdg'), [{ boxShadow: '0 0 0 2px #000,0 0 0 2px #ff4a5ccc' }, { boxShadow: '0 0 0 2px #000,0 0 0 14px #ff4a5c00' }], { duration: 900, iterations: 2, easing: 'ease-out' }); }
  }
  /* stack: het voorste besluit schuift weg, het volgende komt uit de stapel naar voren */
  function stack(find) { run('stack', find, [{ transform: 'translateY(14px) scale(.95)', opacity: .35 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: SPRING }); }
  /* rating: de gekozen stand en alles eronder veren na elkaar op */
  function wave(els) { if (!q.matches) els.forEach((e, i) => e.animate([{ transform: 'none' }, { transform: 'translateY(-5px)', offset: .4 }, { transform: 'none' }], { duration: 340, delay: i * 45, easing: OUT })); }
  /* tab indicator: het lichte vlak schuift naar de nieuwe keuze */
  function thumbs(app, o, skip) {
    for (const s of app.querySelectorAll('.seg')) {
      const k = s.getAttribute('aria-label'), b = s.querySelector('[aria-pressed=true]'), key = 'seg' + k; if (!b || skip || !o.seg.has(k)) continue;
      const dx = o.seg.get(k) - b.offsetLeft; live.get(key)?.a?.cancel(); live.delete(key); if (Math.abs(dx) < 1) continue;
      run(key, () => [...app.querySelectorAll('.seg')].find(x => x.getAttribute('aria-label') === k)?.querySelector('[aria-pressed=true]'), [{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 380, easing: SPRING, pseudoElement: '::before' }).dx = dx;
    }
  }
  /* number counter: één erbij rolt, grotere sprongen tellen door */
  const NUM = /^(\D*?)(\d[\d.]*(?:,\d+)?)([\s\S]*)$/, value = s => { const m = NUM.exec(s); return m ? +m[2].replace(/\./g, '').replace(',', '.') : null; };
  const tw = new Map();
  function numbers(app, fresh, first) {
    for (const e of app.querySelectorAll('[data-n]')) {
      const k = e.dataset.n, v = value(e.textContent); if (v == null) { shown.delete(k); tw.delete(k); continue; }
      const t = tw.get(k); if (t && t.to === v) { t.txt = e.textContent; paint(app, k, t); continue; }
      const a = shown.has(k) && !(fresh && !t) ? shown.get(k) : fresh ? 0 : v; tw.delete(k);
      if (Math.abs(v - a) <= 1 || first) { if (v !== a && !first) run('num' + k, () => app.querySelector(`[data-n="${css(k)}"]`), [{ transform: `translateY(${v > a ? 60 : -60}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: SPRING }); shown.set(k, v); continue; }
      const n = { a, to: v, txt: e.textContent, t0: performance.now() }; tw.set(k, n); paint(app, k, n);
    }
  }
  function paint(app, k, n) {
    const e = app.querySelector(`[data-n="${css(k)}"]`), p = Math.min(1, (performance.now() - n.t0) / 400); if (!e || tw.get(k) !== n) { if (tw.get(k) === n) { tw.delete(k); shown.set(k, n.to); } return; }
    if (p >= 1) { e.textContent = n.txt; shown.set(k, n.to); tw.delete(k); return; }
    const m = NUM.exec(n.txt), dec = (m[2].split(',')[1] || '').length, v = n.a + (n.to - n.a) * (1 - (1 - p) ** 3); shown.set(k, v);
    e.textContent = m[1] + v.toLocaleString('nl-NL', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3];
    if (!n.raf) { n.raf = 1; requestAnimationFrame(() => { n.raf = 0; paint(app, k, n); }); }
  }

  /* pulse to confirm: een ring op de plek van de tik. Staat los van het scherm, dus opnieuw tekenen stoort hem niet */
  const pt = { x: 0, y: 0, el: null };
  addEventListener('pointerdown', e => { pt.x = e.clientX; pt.y = e.clientY; pt.el = e.target; }, { passive: true, capture: true });
  function pulse(e) {
    if (q.matches || !e) return; const r = e.getBoundingClientRect(); if (!r.width || !near(r)) return;
    const c = document.createElement('i'), round = Math.abs(r.width - r.height) < 16; c.className = 'pls'; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${round ? '50%' : Math.min(28, r.height / 2) + 'px'}`; document.body.append(c);
    const sx = 1 + 28 / r.width, sy = 1 + 28 / r.height; c.animate([{ transform: 'none', opacity: .95 }, { transform: `scale(${sx},${sy})`, opacity: 0 }], { duration: 400, easing: OUT }).onfinish = () => c.remove();
    navigator.vibrate?.(8);
  }
  /* crossfade icons with blur: het ene teken lost op terwijl het andere scherp wordt */
  const OFF = { opacity: 0, filter: 'blur(6px)', transform: 'scale(.6)' }, ON = { opacity: 1, filter: 'blur(0px)', transform: 'none' };
  function swap(a, b, o = {}) { if (q.matches) return; a?.animate([ON, OFF], { duration: 240, easing: OUT, ...o }); b?.animate([OFF, ON], { duration: 240, easing: OUT, ...o }); }
  function sentTick() { // pijl wordt even een vinkje en gaat dan terug
    run('swA', () => document.querySelector('#sort .a'), [ON, { ...OFF, offset: .16 }, { ...OFF, offset: .84 }, ON], { duration: 1400, easing: 'linear' });
    run('swB', () => document.querySelector('#sort .b'), [OFF, { ...ON, offset: .16 }, { ...ON, offset: .84 }, OFF], { duration: 1400, easing: 'linear' });
  }
  /* reveal with masks: een zachte rand schuift over de inhoud */
  const MASK = { maskImage: 'linear-gradient(#000 50%,transparent 75%)', maskSize: '100% 400%', maskRepeat: 'no-repeat' }, REVEAL = [{ ...MASK, maskPosition: '0 100%' }, { ...MASK, maskPosition: '0 0' }];
  const reveal = (key, find, o) => run(key, find, REVEAL, { duration: 380, ...o });
  /* rubber band past the edge: hoe verder je trekt, hoe stugger */
  const rub = (x, d = 96) => Math.sign(x) * (1 - 1 / (Math.abs(x) * .55 / d + 1)) * d;
  /* expand the same element: het venster groeit uit wat je aanraakte en krimpt er weer naar terug */
  let src = null;
  const seat = () => src && (src.id ? document.getElementById(src.id) : src.k ? [...document.querySelectorAll('.it[data-id]')].find(e => e.dataset.id === src.k) : src.e.isConnected ? src.e : null);
  function openFrom(dlg) {
    const e = pt.el?.closest?.('.it,.card>header .ib,.btn,.ib,.sent li,.op,[data-a]'); src = null; if (!e || dlg.contains(e) || e.closest('#menu,#hold,#drawer') || performance.now() - acted > 1200) return;
    src = { e, id: e.id, k: e.dataset.id && e.matches('.it') ? e.dataset.id : '' }; if (q.matches) return;
    const a = e.getBoundingClientRect(), b = dlg.getBoundingClientRect(); if (!a.width || !near(a)) return; dlg.style.animation = 'none';
    dlg.animate([{ transform: to(a, b), borderRadius: '24px', opacity: .5 }, { opacity: 1, offset: .35 }, { transform: 'none', borderRadius: '32px', opacity: 1 }], { duration: 380, easing: OUT });
    dlg.firstElementChild?.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: 380 });
  }
  const to = (a, b) => `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${Math.max(.05, a.width / b.width)},${Math.max(.03, a.height / b.height)})`;
  function closeTo(dlg) {
    if (q.matches || !dlg.open || !src) return; const b = dlg.getBoundingClientRect(), s = seat(), a = s?.getBoundingClientRect(); src = null; if (!a?.width || !near(a) || b.left > innerWidth - 40) return;
    const c = document.createElement('i'); c.className = 'gst'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`; document.body.append(c);
    c.animate([{ transform: 'none', opacity: .9 }, { transform: to(a, b), opacity: 0 }], { duration: 260, easing: OUT }).onfinish = () => c.remove();
  }

  /* mouse spotlight en magnetic buttons: alleen met muis of trackpad, nooit op een telefoon */
  let mag = null;
  addEventListener('pointermove', e => {
    if (!fine.matches || q.matches || e.pointerType !== 'mouse') return;
    const c = e.target.closest?.('.card'); if (c) spot(c, e);
    const b = [...document.querySelectorAll('.btn.p,.step button,.hero .btn')].map(x => { const r = x.getBoundingClientRect(); return { x, dx: e.clientX - r.left - r.width / 2, dy: e.clientY - r.top - r.height / 2, r }; }).find(v => Math.abs(v.dx) < v.r.width / 2 + 24 && Math.abs(v.dy) < v.r.height / 2 + 24);
    if (mag && mag !== b?.x) mag.style.translate = ''; mag = b?.x || null; if (b) mag.style.translate = `${(b.dx * .16).toFixed(1)}px ${(b.dy * .2).toFixed(1)}px`;
  }, { passive: true });
  const spot = (c, e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); };
  addEventListener('pointerdown', touch, { passive: true });

  return { stack, wave, before, after, run, touch, pulse, swap, sentTick, reveal, rub, openFrom, closeTo, SPRING, OUT, get off() { return q.matches; }, undo() { undoing = true; touch(); }, dropAt(id, r) { from.set(id, r); touch(); }, moveList(ul, change) {
    const els = [...ul.children], a = els.map(e => e.getBoundingClientRect().top); change(); if (q.matches) return;
    els.forEach((e, i) => { e.getAnimations().forEach(x => x.cancel()); const d = a[i] - e.getBoundingClientRect().top; if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: OUT }); });
  } };
})();
