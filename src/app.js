/* ======================= App: indeling, navigatie, lus ======================= */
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
  nav.innerHTML = GROUPS.map(g => `<section><h2>${g}</h2><p>${NOTE[g]}</p><ul>${FX.modules.filter(m => m.group === g).map(m => `<li><a href="#${m.id}" data-id="${m.id}">${m.name}</a></li>`).join('')}</ul></section>`).join('');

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
    const m = FX.modules.find(m => m.id === id) || FX.modules[0];
    if (cur && inst) { try { inst.destroy(); } catch (e) { } store.set(cur.id, s); }
    inst = null; view.innerHTML = ''; err.hidden = true; statusText = '';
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
  function route() { open((location.hash || '#dubbele-slinger').slice(1)); }
  window.addEventListener('hashchange', route);

  $('#btn-reset').addEventListener('click', () => { if (!cur) return; store.set(cur.id, null); try { localStorage.removeItem('fx1:' + cur.id); } catch (e) { } s = null; const id = cur.id; inst && inst.destroy(); inst = null; cur = null; open(id); toast('Alle instellingen van deze weergave staan weer op standaard'); });
  $('#btn-hide').addEventListener('click', () => { document.body.classList.toggle('bare'); });
  $('#btn-full').addEventListener('click', () => { const a = $('#app'); (document.fullscreenElement ? document.exitFullscreen() : a.requestFullscreen?.())?.catch?.(() => toast('Volledig scherm is hier niet toegestaan')); });
  $('#btn-menu').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('#btn-shot').addEventListener('click', async () => {
    const c = view.querySelector('canvas'); if (!c) return;
    try {
      inst && inst.frame && inst.frame(0); /* opnieuw tekenen zodat de buffer gevuld is */
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('Afbeelding gekopieerd naar het klembord');
    } catch (e) { toast('Kopiëren van de afbeelding lukt niet in deze browser'); }
  });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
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
