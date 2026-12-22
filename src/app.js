/* ======================= App: indeling, navigatie, lus ======================= */
/*THUMBS*/
{
  const $ = q => document.querySelector(q);
  const view = $('#view'), err = $('#err'), menu = $('#menu'), nav = $('#nav'), find = $('#find'), pickBtn = $('#pick'), bar = $('#bar'), help = $('#help'), statusEl = $('#status');
  const GROUPS = ['Chaos in de natuurkunde', 'Van orde naar chaos', 'Vreemde attractoren', 'Complexe fractals', 'Meetkundige fractals', '3D-fractals'];
  const SHORT = {
    'dubbele-slinger': 'Elke pixel is een eigen slinger', slingerzwerm: 'Duizend bijna gelijke slingers', 'magnetische-slinger': 'Welke magneet wint?',
    bifurcatie: 'Eén formule, van orde naar chaos', lyapunov: 'Geel is orde, blauw is chaos', 'attractor-3d': 'Een wolk deeltjes die uitwaaiert', 'attractor-2d': 'Vier getallen, miljoenen punten',
    mandelbrot: 'Tot 10³⁰⁰ keer inzoomen', julia: 'Kies c in de Mandelbrot', 'burning-ship': 'Mandelbrot met absolute waarden', tricorn: 'Elke stap gespiegeld', multibrot: 'Mandelbrot met een andere macht',
    newton: 'Sleep de nulpunten', nova: 'Newton kruist Mandelbrot', buddhabrot: 'De banen van ontsnappende punten', 'fractals-3d': 'Vlieg om een fractal heen', chaosspel: 'Toeval dat een vorm tekent', 'l-systemen': 'Tekst die uitgroeit tot planten',
  };
  const START = [['dubbele-slinger--ontstaan', 'Zo ontstaat de slingerfractal', 'Van 30 slingers naar honderdduizenden'], ['dubbele-slinger--sporen', 'Galerij van slingersporen', 'Orde tekent lussen, chaos een kluwen'], ['chaosspel--stap', 'Het chaosspel, sprong voor sprong', 'Sleep de hoeken terwijl het loopt']];
  const T = FX.THUMBS || {}, bg = id => T[id] ? ` style="background-image:url(${T[id]})"` : '';
  const short = n => n.replace(/ \(.*\)$/, '');
  const ORDER = GROUPS.flatMap(g => FX.modules.filter(m => m.group === g));
  const inGroup = g => ORDER.filter(m => m.group === g);

  nav.innerHTML = `<div class="g"><a href="#start" data-id="start" style="padding:12px">Startpagina</a></div>` + GROUPS.map(g => `<section><h2>${g}</h2><div class="g">${inGroup(g).map(m => `<a href="#${m.id}" data-id="${m.id}"><i${bg(m.id)}></i>${short(m.name)}</a>`).join('')}</div></section>`).join('') + '<p class="note" id="none" hidden>Niets gevonden.</p>';
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const setMenu = on => { menu.hidden = !on; pickBtn.setAttribute('aria-expanded', on); if (on) { find.value = ''; filter(); if (matchMedia('(hover:hover)').matches) find.focus(); } };
  function filter() {
    const q = norm(find.value.trim()); let any = 0;
    nav.querySelectorAll('section').forEach(sec => { let n = 0; sec.querySelectorAll('a').forEach(a => { const m = FX.modules.find(m => m.id === a.dataset.id), hit = !q || norm(m.name + ' ' + m.blurb + ' ' + m.group).includes(q); a.hidden = !hit; n += hit; }); sec.hidden = !n; any += n; });
    $('#none').hidden = !!any;
  }
  find.addEventListener('input', filter);
  find.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = nav.querySelector('section:not([hidden]) a:not([hidden])'); if (a) a.click(); } });
  pickBtn.addEventListener('click', () => setMenu(menu.hidden));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#menu,#pick')) setMenu(false); }, true);

  /* ---------- startpagina: een zwerm slingers als levend titelbeeld ---------- */
  function home() {
    const card = (id, n, d) => `<a class="card" href="#${id}"><i${bg(id)}></i><b>${n}</b><span>${d}</span></a>`;
    return `<header class="hero"><canvas></canvas><div><h1>Orde, chaos en fractals</h1><p>Verschuif, zoom en verander alles. Je computer rekent live mee.</p><a class="go" href="#dubbele-slinger">Open de slingerfractal</a></div></header>
      <div class="home"><section class="big"><h2>Begin hier</h2><div class="cards">${START.map(c => card(...c)).join('')}</div></section>
      ${GROUPS.map(g => `<section><h2>${g}</h2><div class="cards">${inGroup(g).map(m => card(m.id, short(m.name), SHORT[m.id])).join('')}</div></section>`).join('')}</div>`;
  }
  function heroLoop(cv) {
    const x = cv.getContext('2d'), N = 420, P = { m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81, damp: 0 }, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let st = [], t = 0, W = 0, H = 0;
    const cols = Array.from({ length: N }, (_, i) => { const [r, g, b] = FX.hsvArr(i / N * .82 + .9, .85, 1); return `rgba(${r | 0},${g | 0},${b | 0},.5)`; });
    let first = null;
    const reset = () => { t = 4.2; if (!first) { st = Array.from({ length: N }, (_, i) => [2.1, 2.55 + i / N * .03, 0, 0]); step(520); first = st.map(v => v.slice()); } st = first.map(v => v.slice()); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); };
    const step = n => { for (let j = 0; j < n; j++) for (const v of st) FX.DP.rk4(v, P, .008, false); t += n * .008; };
    const draw = fade => {
      x.fillStyle = `rgba(0,0,0,${fade})`; x.fillRect(0, 0, W, H);
      const wide = W > 900 * ctx.dpr(), L = Math.min(H * .3, W * .24), ox = wide ? W * .72 : W * .5, oy = H * (wide ? .47 : .36); x.lineWidth = Math.max(1, W / 1300); 
      st.forEach((v, i) => { const a = ox + Math.sin(v[0]) * L, c = oy + Math.cos(v[0]) * L; x.strokeStyle = cols[i]; x.beginPath(); x.moveTo(ox, oy); x.lineTo(a, c); x.lineTo(a + Math.sin(v[1]) * L, c + Math.cos(v[1]) * L); x.stroke(); });
    };
    const size = () => { const r = cv.getBoundingClientRect(), d = ctx.dpr(); if (cv.width === Math.round(r.width * d) && cv.height === Math.round(r.height * d)) return; W = cv.width = Math.round(r.width * d); H = cv.height = Math.round(r.height * d); reset(); if (still) draw(1); };
    size();
    return { resize: size, frame() { if (still) return; step(2); draw(.2); if (t > 26) reset(); }, idle: () => still || view.scrollTop > cv.clientHeight, destroy() { } };
  }

  /* ---------- toestand per weergave ---------- */
  const store = {
    get(id) { try { return JSON.parse(localStorage.getItem('fx2:' + id) || 'null'); } catch (e) { return null; } },
    set(id, v) { try { v ? localStorage.setItem('fx2:' + id, JSON.stringify(v)) : localStorage.removeItem('fx2:' + id); } catch (e) { } },
  };
  let cur = null, inst = null, s = null, panel = null, plist = [], saveT = 0, lastT = performance.now(), statusText = '', shown = '', acts = new Set(), tab = {};
  /* CW, CH: maat van het beeld (één keer meten, niet elk beeld). tail: zoveel beelden nog tekenen; daarna rust. q: automatische resolutie */
  let CW = 1, CH = 1, tail = 0, asleep = false, compiled = false, openT = 0, q = 1, slow = 16, slowN = 0, statusT = 0;
  const measure = () => { CW = view.clientWidth || 1; CH = view.clientHeight || 1; };
  const toast = msg => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2800); };
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => cur && store.set(cur.id, s), 400); };
  const ctx = {
    get el() { return view; }, get s() { return s; },
    dpr: () => Math.min(window.devicePixelRatio || 1, 2),
    cw: () => CW, ch: () => CH, get q() { return q; }, wake: (n = 12) => { tail = Math.max(tail, n); },
    size(res = 1) { if (cur && cur.autoRes) res *= q; const d = ctx.dpr(), cw = ctx.cw(), ch = ctx.ch(); return { w: Math.max(1, Math.round(cw * d * res)), h: Math.max(1, Math.round(ch * d * res)), cw, ch, dpr: d }; },
    status(t) { statusText = t; },
    slot(k) { return document.getElementById('slot-' + k) || document.createElement('div'); },
    sync() { panel && panel.sync(); save(); },
    rebuild() { buildPanel(); },
    relabel(map) { for (const p of plist) if (map[p.key]) Object.assign(p, map[p.key]); buildPanel(true); },
    toast,
    copy(text) { navigator.clipboard?.writeText(text).then(() => toast('Gekopieerd'), () => toast(text)); },
  };
  const PULLED = ['toggle', 'restart', 'clear', 'view', 'in', 'out'];
  const act = a => { try { inst && inst.action && inst.action(a); } catch (e) { showErr(e); } panel && panel.sync(); save(); };
  function buildPanel(keep) {
    if (!keep) plist = (typeof cur.params === 'function' ? cur.params(s) : cur.params).map(p => ({ ...p }));
    acts = new Set(plist.filter(p => p.type === 'buttons').flatMap(p => p.items.map(i => i[0])));
    panel = FX.buildPanel($('#params'), plist, s, k => { try { inst && inst.param && inst.param(k); } catch (e) { showErr(e); } save(); }, act,
      { tabs: $('#tabs'), defaults: cur.defaults, arms: cur.arms, info: cur.info, tab: tab[cur.id], pulled: PULLED, onTab: l => tab[cur.id] = l });
  }
  function showErr(e) { console.error(e); err.hidden = false; err.textContent = e.message || String(e); }

  function open(hash) {
    const [id, scene] = hash.split('--');
    if (cur && scene !== undefined && cur.id === id && inst) { act('scene:' + scene); return; }
    if (inst) { try { inst.destroy(); } catch (e) { } } if (cur) store.set(cur.id, s);
    inst = null; cur = null; FX.pz = null; FX.jobs.clear(); FX.gl.wait = []; compiled = false; openT = performance.now(); slowN = 0; slow = 16; q = 1; ctx.wake(); view.innerHTML = ''; err.hidden = true; statusText = shown = '';
    setMenu(false);
    const m = FX.modules.find(m => m.id === id);
    document.body.classList.toggle('at-home', !m); measure();
    nav.querySelectorAll('a').forEach(a => a.toggleAttribute('aria-current', a.dataset.id === (m ? m.id : 'start')));
    if (!m) { view.innerHTML = home(); view.scrollTop = 0; document.title = 'Fractalverkenner'; inst = heroLoop(view.querySelector('.hero canvas')); return; }
    cur = m;
    s = { ...structuredClone(m.defaults), ...(store.get(m.id) || {}) };
    $('#name').textContent = short(m.name);
    document.title = short(m.name) + ', Fractalverkenner';
    buildPanel();
    try { inst = m.create(ctx); panel.sync(); if (scene) act('scene:' + scene); } catch (e) { showErr(e); }
    const tl = inst && inst.timeline;
    bar.hidden = !(tl || acts.has('toggle')); bar.classList.toggle('long', !!tl); $('#b-time').hidden = !tl; $('#b-tempo').hidden = !(tl && tl.speed);
    $('#b-stab').hidden = !(inst && inst.stable); $('#b-play').hidden = !acts.has('toggle'); $('#b-again').hidden = !(acts.has('restart') || acts.has('clear'));
    $('#zoom').hidden = !FX.pz; $('#btn-fit').hidden = !acts.has('view');
  }
  const route = () => open((location.hash || '#start').slice(1));
  window.addEventListener('hashchange', route);

  /* ---------- tijdbalk, zoomknoppen, gereedschap ---------- */
  const seek = $('#b-seek'), speed = $('#b-speed');
  const fill = el => el.style.setProperty('--p', (el.value - el.min) / (el.max - el.min) * 100 + '%');
  let seeking = false;
  seek.addEventListener('input', () => { seeking = true; inst.timeline.seek(+seek.value); fill(seek); });
  seek.addEventListener('change', () => { seeking = false; seek.blur(); });
  speed.addEventListener('input', () => { inst.timeline.speed(speed.value / 100); fill(speed); ctx.sync(); });
  const stabBtn = $('#b-stab');
  stabBtn.addEventListener('click', () => { inst.stable.toggle(); stabBtn.blur(); });
  $('#b-play').addEventListener('click', () => act('toggle'));
  $('#b-again').addEventListener('click', () => act(acts.has('restart') ? 'restart' : 'clear'));
  $('#btn-fit').addEventListener('click', () => act('view'));
  const zoomBy = f => { if (FX.pz && FX.pz.h.zoom) FX.pz.h.zoom(f, FX.pz.el.clientWidth / 2, FX.pz.el.clientHeight / 2); };
  document.querySelectorAll('#zoom [data-z]').forEach(b => b.addEventListener('click', () => zoomBy(+b.dataset.z)));
  const bare = () => document.body.classList.toggle('bare');
  $('#btn-hide').addEventListener('click', bare);
  $('#btn-help').addEventListener('click', () => help.hidden = false);
  $('#btn-reset').addEventListener('click', () => { if (!cur) return; const id = cur.id; if (inst) inst.destroy(); inst = null; cur = null; store.set(id, null); open(id); toast('Alles staat weer op standaard'); });
  $('#btn-full').addEventListener('click', () => { (document.fullscreenElement ? document.exitFullscreen() : $('#app').requestFullscreen?.())?.catch?.(() => toast('Volledig scherm is hier niet toegestaan')); });
  $('#btn-shot').addEventListener('click', async () => {
    const c = view.querySelector('canvas'); if (!c || !cur) return;
    try {
      inst && inst.frame && inst.frame(0); /* opnieuw tekenen zodat de buffer gevuld is */
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('Beeld gekopieerd');
    } catch (e) { toast('Kopiëren lukt niet in deze browser'); }
  });
  help.querySelector('.kl').innerHTML = `<dl class="keylist">${[['Slepen', 'verschuiven of draaien'], ['Scrollen, knijpen', 'zoomen'], ['Klikken', 'punt kiezen'], ['Spatie', 'pauze en verder'], ['+ en −', 'zoomen'], ['R', 'hele beeld'], ['H', 'instellingen verbergen'], ['S', 'stabiele punten (slingerfractal)'], ['F', 'volledig scherm'], ['[ en ]', 'vorige en volgende fractal'], ['/', 'zoeken']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  help.addEventListener('click', e => { if (e.target === help || e.target.closest('.close')) help.hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { help.hidden = true; setMenu(false); }
    if (e.target.closest('textarea,select,input:not([type=range]):not([type=checkbox])') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === '?') help.hidden = !help.hidden;
    else if (k === '/') { if (!cur) return; e.preventDefault(); setMenu(true); find.focus(); }
    else if (k === '[' || k === ']') { const i = cur ? ORDER.indexOf(cur) : -1, n = ORDER.length; location.hash = '#' + ORDER[(k === ']' ? i + 1 : (i < 0 ? 0 : i) - 1 + n) % n].id; }
    else if (!cur) return;
    else if (k === ' ' && acts.has('toggle') && !e.target.closest('button')) { e.preventDefault(); act('toggle'); }
    else if (k === 'f') $('#btn-full').click();
    else if (k === 'h') bare();
    else if (k === 's' && inst && inst.stable) inst.stable.toggle();
    else if (k === 'r' && acts.has('view')) act('view');
    else if (k === '+' || k === '=') zoomBy(1.6);
    else if (k === '-') zoomBy(.625);
  });

  new ResizeObserver(() => { const w = CW, h = CH; measure(); if (w === CW && h === CH) return; ctx.wake(); if (inst && inst.resize) try { inst.resize(); } catch (e) { showErr(e); } }).observe(view);

  /* elke handeling maakt de tekenlus even wakker */
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'input', 'change', 'click']) window.addEventListener(ev, () => ctx.wake(), { passive: true, capture: true });
  view.addEventListener('scroll', () => ctx.wake(), { passive: true });
  document.addEventListener('visibilitychange', () => { slowN = 0; ctx.wake(); });

  const put = (el, k, v) => { if (el[k] !== v) el[k] = v; };
  function ui(t) {
    if (statusText !== shown && t - statusT > 110) { statusT = t; shown = statusText; statusEl.textContent = statusText.split(' · ').slice(0, 2).join(', '); statusEl.title = statusText.replaceAll(' · ', '\n'); }
    if (bar._r !== !!s.running) bar.classList.toggle('run', bar._r = !!s.running);
    if (inst.stable) { FX.txt(stabBtn, inst.stable.text()); const on = String(!!inst.stable.on()); if (stabBtn._on !== on) stabBtn.setAttribute('aria-pressed', stabBtn._on = on); }
    const tl = inst.timeline;
    if (tl) {
      const T0 = tl.t(), b = tl.busy(), mx = tl.max(); FX.txt($b.t, T0.toFixed(1).replace('.', ',') + ' s');
      if (!seeking && (seek._v !== T0 || seek._m !== mx)) { seek.max = seek._m = mx; seek.value = seek._v = T0; fill(seek); }
      if (tl.speedPos && document.activeElement !== speed) { const v = tl.speedPos() * 100; if (speed._v !== v) { speed.value = speed._v = v; fill(speed); } }
      put($b.busy.style, 'width', b == null ? '0px' : Math.max(4, b * 100).toFixed(1) + '%');
    }
  }
  const $b = { t: $('#b-t'), busy: $('#b-busy') };
  function loop(t) {
    requestAnimationFrame(loop);
    const raw = t - lastT; lastT = t;
    if (document.hidden) return;
    if (FX.jobs.size) { const J = [...FX.jobs.values()]; FX.jobs.clear(); for (const f of J) try { f(); } catch (e) { showErr(e); } }
    if (!inst) return;
    if (!compiled) { compiled = FX.gl.ready(); if (!compiled) { if (cur && t - openT > 200) { statusText = 'laden…'; ui(t); } return; } }
    if (!(inst.idle && inst.idle())) tail = Math.max(tail, 3);
    if (tail <= 0) { asleep = true; if (cur) ui(t); return; } /* niets te doen: geen werk voor processor en videokaart */
    tail--;
    const dt = asleep ? 1 / 60 : Math.min(.1, raw / 1000), was = asleep; asleep = false;
    try { inst.frame(dt); } catch (e) { showErr(e); inst = null; return; }
    if (!cur) return;
    ui(t);
    /* te traag voor deze videokaart? dan een stapje minder resolutie */
    if (cur.autoRes && !was && raw < 400) { slow += (raw - slow) * .1; slowN += raw; if (slowN > 2000 && slow > 30 && q > .45) { q *= .75; slowN = 0; slow = 16; try { inst.resize(); } catch (e) { showErr(e); } toast('Resolutie verlaagd voor een vloeiend beeld'); } }
  }
  route();
  requestAnimationFrame(loop);
}
