/* ======================= App: indeling, navigatie, lus ======================= */
/*THUMBS*/
{
  const $ = s => document.querySelector(s);
  const nav = $('#nav'), view = $('#view'), params = $('#params'), status = $('#status'), err = $('#err');
  const GROUPS = ['Chaos in de natuurkunde', 'Van orde naar chaos', 'Vreemde attractoren', 'Complexe fractals', 'Meetkundige fractals', '3D-fractals'];
  const NOTE = {
    'Chaos in de natuurkunde': 'Uit de video\'s: slingers en magneten',
    'Van orde naar chaos': 'Hoe één formule chaotisch wordt',
    'Vreemde attractoren': 'Waar chaos naartoe stroomt',
    'Complexe fractals': 'Herhalen in het complexe vlak',
    'Meetkundige fractals': 'Kopieën van zichzelf',
    '3D-fractals': 'Fractals in de ruimte',
  };
  nav.innerHTML = `<a href="#start" class="home-link" data-id="start">Startpagina en overzicht</a><input id="find" type="search" placeholder="Zoek een fractal…  ( / )" aria-label="Zoek een fractal" autocomplete="off">` +
    GROUPS.map(g => `<section><h2>${g}</h2><p>${NOTE[g]}</p><ul>${FX.modules.filter(m => m.group === g).map(m => `<li><a href="#${m.id}" data-id="${m.id}">${m.name}</a></li>`).join('')}</ul></section>`).join('') + `<p id="find-none" hidden>Niets gevonden.</p>`;
  const ORDER = GROUPS.flatMap(g => FX.modules.filter(m => m.group === g));
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const find = $('#find');
  find.addEventListener('input', () => {
    const q = norm(find.value.trim()); let any = 0;
    nav.querySelectorAll('section').forEach(sec => { let n = 0;
      sec.querySelectorAll('li').forEach(li => { const m = FX.modules.find(m => m.id === li.firstChild.dataset.id), hit = !q || norm(m.name + ' ' + m.blurb + ' ' + m.group + ' ' + (m.keywords || '')).includes(q); li.hidden = !hit; n += hit; });
      sec.hidden = !n; any += n; });
    $('#find-none').hidden = !!any;
  });
  find.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = nav.querySelector('li:not([hidden]) a'); if (a) { location.hash = a.getAttribute('href'); find.blur(); } } if (e.key === 'Escape') { find.value = ''; find.dispatchEvent(new Event('input')); find.blur(); } });

  /* startpagina */
  const VIDEOS = [
    ['Drew\'s Campfire', 'Pushing Simulations to the LIMIT', 'Vier miljoen dubbele slingers als één beeld, met afbeeldingen op de hoeken.', 'dubbele-slinger'],
    ['2swap', 'Double Pendulums are Chaoticn\'t', 'Eilanden van orde, periodieke banen en de vraag "wanneer slaat hij om?".', 'dubbele-slinger'],
    ['Chaos, fractals en natuurkunde', 'De magnetische slinger', 'Bij welke magneet komt de slinger tot rust? De grenzen zijn een fractal.', 'magnetische-slinger'],
  ];
  function home() {
    const T = FX.THUMBS || {};
    const card = m => `<a class="card" href="#${m.id}"><span class="thumb" style="${T[m.id] ? `background-image:url(${T[m.id]})` : ''}"></span><span class="cbody"><b>${m.name}</b><span>${m.blurb}</span></span></a>`;
    return `<div class="home"><header class="hero"><p class="kicker">Fractalverkenner</p><h1>Chaos en fractals, live in je browser</h1>
      <p class="lede">Elke weergave rekent op je eigen GPU. Sleep, zoom en verander alle instellingen. Rechts staat steeds uitgelegd wat je ziet en hoe het ontstaat.</p>
      <div class="vids">${VIDEOS.map(v => `<a class="vid" href="#${v[3]}"><small>${v[0]}</small><b>${v[1]}</b><span>${v[2]}</span></a>`).join('')}</div></header>
      ${GROUPS.map(g => `<section><h2>${g}</h2><p>${NOTE[g]}</p><div class="cards">${FX.modules.filter(m => m.group === g).map(card).join('')}</div></section>`).join('')}
      <section class="keys"><h2>Bediening</h2>${KEYS}</section></div>`;
  }
  const KEYS = `<dl class="keylist"><dt>Slepen</dt><dd>verschuiven of draaien</dd><dt>Scrollen / knijpen</dt><dd>zoomen</dd><dt>Spatie</dt><dd>pauze / verder</dd><dt>R</dt><dd>beeld resetten</dd><dt>H</dt><dd>panelen verbergen</dd><dt>F</dt><dd>volledig scherm</dd><dt>[ en ]</dt><dd>vorige / volgende weergave</dd><dt>/</dt><dd>zoeken</dd><dt>?</dt><dd>deze hulp</dd></dl>`;

  const store = {
    get(id) { try { return JSON.parse(localStorage.getItem('fx1:' + id) || 'null'); } catch (e) { return null; } },
    set(id, v) { try { localStorage.setItem('fx1:' + id, JSON.stringify(v)); } catch (e) { } },
  };
  let cur = null, inst = null, s = null, panel = null, plist = [], saveT = 0, lastT = performance.now(), fpsA = 60, statusText = '';

  const toast = msg => { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); };
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => cur && store.set(cur.id, s), 400); };
  const ctx = {
    get el() { return view; }, get s() { return s; },
    dpr: () => Math.min(window.devicePixelRatio || 1, 2),
    cw: () => view.clientWidth || 1, ch: () => view.clientHeight || 1,
    size(res = 1) { const d = ctx.dpr(), cw = ctx.cw(), ch = ctx.ch(); return { w: Math.max(1, Math.round(cw * d * res)), h: Math.max(1, Math.round(ch * d * res)), cw, ch, dpr: d }; },
    status(t) { statusText = t; },
    slot(k) { return document.getElementById('slot-' + k) || document.createElement('div'); },
    sync() { panel && panel.sync(); save(); },
    rebuild() { buildPanel(); },
    relabel(map) { for (const p of plist) if (map[p.key]) Object.assign(p, map[p.key]); buildPanel(true); },
    toast,
    copy(text) { navigator.clipboard?.writeText(text).then(() => toast('Gekopieerd'), () => toast(text)); },
  };
  function buildPanel(keep) {
    if (!keep) plist = (typeof cur.params === 'function' ? cur.params(s) : cur.params).map(p => ({ ...p }));
    panel = FX.buildPanel(params, plist, s, k => { try { inst && inst.param && inst.param(k); } catch (e) { showErr(e); } save(); }, a => { try { inst && inst.action && inst.action(a); } catch (e) { showErr(e); } panel.sync(); save(); });
  }
  function showErr(e) { console.error(e); err.hidden = false; err.textContent = e.message || String(e); }

  function open(id) {
    if (cur && inst) { try { inst.destroy(); } catch (e) { } store.set(cur.id, s); }
    inst = null; view.innerHTML = ''; err.hidden = true; statusText = '';
    if (id === 'start' || !id) {
      cur = null; document.body.classList.add('at-home'); view.innerHTML = home(); view.scrollTop = 0;
      nav.querySelectorAll('a').forEach(a => a.toggleAttribute('aria-current', a.dataset.id === 'start'));
      document.title = 'Fractalverkenner'; document.body.classList.remove('nav-open'); return;
    }
    document.body.classList.remove('at-home');
    const m = FX.modules.find(m => m.id === id) || FX.modules[0];
    cur = m;
    const saved = store.get(m.id);
    s = { ...structuredClone(m.defaults), ...(saved || {}) };
    nav.querySelectorAll('a').forEach(a => a.toggleAttribute('aria-current', a.dataset.id === m.id));
    $('#group').textContent = m.group; $('#name').textContent = m.name; $('#blurb').textContent = m.blurb;
    $('#info').innerHTML = m.info;
    document.title = m.name + ' · Fractalverkenner';
    buildPanel();
    try { inst = m.create(ctx); panel.sync(); } catch (e) { showErr(e); }
    document.body.classList.remove('nav-open');
  }
  function route() { open((location.hash || '#start').slice(1)); }
  window.addEventListener('hashchange', route);

  $('#btn-help').addEventListener('click', () => help.hidden = false);
  $('#btn-reset').addEventListener('click', () => { if (!cur) return; store.set(cur.id, null); try { localStorage.removeItem('fx1:' + cur.id); } catch (e) { } s = null; const id = cur.id; inst && inst.destroy(); inst = null; cur = null; open(id); toast('Alle instellingen van deze weergave staan weer op standaard'); });
  $('#btn-hide').addEventListener('click', () => { document.body.classList.toggle('bare'); });
  $('#btn-full').addEventListener('click', () => { const a = $('#app'); (document.fullscreenElement ? document.exitFullscreen() : a.requestFullscreen?.())?.catch?.(() => toast('Volledig scherm is hier niet toegestaan')); });
  $('#btn-menu').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('#btn-shot').addEventListener('click', async () => {
    const c = view.querySelector('canvas'); if (!c || !cur) return;
    try {
      inst && inst.frame && inst.frame(0); /* opnieuw tekenen zodat de buffer gevuld is */
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('Afbeelding gekopieerd naar het klembord');
    } catch (e) { toast('Kopiëren van de afbeelding lukt niet in deze browser'); }
  });
  const help = $('#help');
  help.querySelector('.kl').innerHTML = KEYS;
  help.addEventListener('click', e => { if (e.target === help || e.target.closest('.close')) help.hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { help.hidden = true; document.body.classList.remove('nav-open'); }
    if (e.target.closest('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '?') { help.hidden = !help.hidden; return; }
    if (e.key === '/') { e.preventDefault(); document.body.classList.add('nav-open'); find.focus(); find.select(); return; }
    if (e.key === '[' || e.key === ']') { const i = cur ? ORDER.indexOf(cur) : -1, n = ORDER.length; location.hash = '#' + ORDER[((e.key === ']' ? i + 1 : i - 1) + n) % n].id; return; }
    if ((e.key === 'f' || e.key === 'F') && cur) { $('#btn-full').click(); return; }
    if (!cur) return;
    if (e.key === ' ' && inst && inst.action) { e.preventDefault(); inst.action('toggle'); panel.sync(); }
    if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('bare');
    if ((e.key === 'r' || e.key === 'R') && inst && inst.action) inst.action('view');
  });

  new ResizeObserver(() => { if (inst && inst.resize) try { inst.resize(); } catch (e) { showErr(e); } }).observe(view);

  function loop(t) {
    const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
    fpsA = fpsA * 0.95 + (dt > 0 ? 1 / dt : 60) * 0.05;
    if (inst && !document.hidden) { try { inst.frame(dt); } catch (e) { showErr(e); inst = null; } }
    status.textContent = statusText + (statusText ? ' · ' : '') + Math.round(fpsA) + ' fps';
    requestAnimationFrame(loop);
  }
  /* WebGL-shaders voor de drawing buffer bij screenshots: preserveDrawingBuffer staat uit, daarom tekenen we vlak voor toBlob opnieuw */
  route();
  requestAnimationFrame(loop);
}
