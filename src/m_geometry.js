/* ======================= Chaosspel en IFS ======================= */
FX.IFS = {
  varen: { name: 'Barnsley-varen', maps: `0 0 0 0.16 0 0 0.01\n0.85 0.04 -0.04 0.85 0 1.6 0.85\n0.2 -0.26 0.23 0.22 0 1.6 0.07\n-0.15 0.28 0.26 0.24 0 0.44 0.07` },
  sierpinski: { name: 'Sierpinski-driehoek', maps: `0.5 0 0 0.5 0 0 1\n0.5 0 0 0.5 0.5 0 1\n0.5 0 0 0.5 0.25 0.4330127 1` },
  tapijt: { name: 'Sierpinski-tapijt', maps: [0, 1, 2].flatMap(i => [0, 1, 2].filter(j => !(i === 1 && j === 1)).map(j => `0.33333 0 0 0.33333 ${(i / 3).toFixed(5)} ${(j / 3).toFixed(5)} 1`)).join('\n') },
  draak: { name: 'Heighway-draak', maps: `0.5 -0.5 0.5 0.5 0 0 1\n-0.5 -0.5 0.5 -0.5 1 0 1` },
  levy: { name: 'Lévy C-kromme', maps: `0.5 -0.5 0.5 0.5 0 0 1\n0.5 0.5 -0.5 0.5 0.5 0.5 1` },
  koch: { name: 'Koch-kromme', maps: `0.33333 0 0 0.33333 0 0 1\n0.16667 -0.288675 0.288675 0.16667 0.33333 0 1\n0.16667 0.288675 -0.288675 0.16667 0.5 0.288675 1\n0.33333 0 0 0.33333 0.66667 0 1` },
  boom: { name: 'Fractale boom', maps: `0 0 0 0.5 0 0 0.05\n0.42 -0.42 0.42 0.42 0 0.2 0.4\n0.42 0.42 -0.42 0.42 0 0.2 0.4\n0.1 0 0 0.1 0 0.2 0.15` },
  spiraal: { name: 'Spiraal', maps: `0.787879 -0.424242 0.242424 0.859848 1.758647 1.408065 0.9\n-0.121212 0.257576 0.151515 0.05303 -6.721654 1.377236 0.05\n0.181818 -0.136364 0.090909 0.181818 6.086107 1.568035 0.05` },
  esdoorn: { name: 'Esdoornblad', maps: `0.14 0.01 0 0.51 -0.08 -1.31 0.1\n0.43 0.52 -0.45 0.5 1.49 -0.75 0.35\n0.45 -0.49 0.47 0.47 -1.62 -0.74 0.35\n0.49 0 0 0.51 0.02 1.62 0.2` },
};
FX.register({
  id: 'chaosspel', group: 'Meetkundige fractals', name: 'Chaosspel en IFS',
  blurb: 'Spring steeds een stuk naar een willekeurige hoek. Uit toeval ontstaat een Sierpinski-driehoek of een varen.',
  info: `<p><b>Het chaosspel.</b> Kies steeds een willekeurige hoek, spring een deel r van de weg daarheen en zet een stip. Bij drie hoeken en r = ½ verschijnt de Sierpinski-driehoek. Sleep de hoeken om de vorm te veranderen.</p>
  <p><b>Kopieën.</b> Een varen werkt net zo. In plaats van naar een hoek te springen, kies je steeds één van de gekleurde kaders: elk kader is een verkleinde kopie van de hele varen. Versleep een kader aan het midden, of trek aan de twee ronde hoeken om te draaien, rekken en scheeftrekken.</p>
  <p><b>Kleur.</b> Elk punt krijgt de kleur van de laatste sprongen. Zo zie je welk deel bij welke kopie hoort.</p>
  <p>Achter elk kader zit een regel: x′ = ax + by + e, y′ = cx + dy + f, met een kans p.</p>`,
  defaults: { kind: 'game', preset: 'varen', maps: FX.IFS.varen.maps, n: 3, pts: null, ratio: 0.5, rule: 'none', center: false, play: 'snel', rate: 3, handles: true, mode: 'kleur', pal: 'goud', gamma: 0.55, exposure: 1, running: true },
  params: [
    { type: 'buttons', items: [['toggle', ''], ['clear', ''], ['view', '']] },
    { key: 'kind', type: 'select', label: 'Soort', options: [['game', 'Chaosspel met hoeken'], ['ifs', 'Kopieën van zichzelf (IFS)']] },
    { key: 'preset', type: 'select', label: 'Vorm', options: Object.entries(FX.IFS).map(([k, v]) => [k, v.name]), show: s => s.kind === 'ifs' },
    { key: 'n', type: 'range', label: 'Aantal hoeken', min: 3, max: 12, step: 1, int: true, show: s => s.kind === 'game' },
    { key: 'ratio', type: 'range', label: 'Sprong r', min: 0.05, max: 0.95, step: 0.001, show: s => s.kind === 'game' },
    { key: 'rule', type: 'select', label: 'Welke hoek mag?', options: [['none', 'Elke hoek'], ['norep', 'Niet dezelfde als net'], ['noneigh', 'Niet de volgende linksom'], ['noopp', 'Niet twee verder']], show: s => s.kind === 'game' },
    { key: 'center', type: 'check', label: 'Ook naar het midden springen', show: s => s.kind === 'game' },
    { type: 'buttons', items: [['regular', 'Hoeken weer regelmatig']], show: s => s.kind === 'game' && !!s.pts },
    { type: 'buttons', items: [['add', 'Kopie erbij'], ['del', 'Kopie weg']], show: s => s.kind === 'ifs' },
    { key: 'handles', type: 'check', label: 'Grepen tonen' },
    { type: 'head', label: 'Springen' },
    { key: 'play', type: 'select', label: 'Tempo', options: [['snel', 'Miljoenen sprongen tegelijk'], ['stap', 'Sprong voor sprong']] },
    { key: 'rate', type: 'range', label: 'Sprongen per seconde', min: 0.5, max: 5000, step: 0.1, log: true, show: s => s.play === 'stap' },
    { type: 'buttons', items: [['one', 'Eén sprong']], show: s => s.play === 'stap' },
    { type: 'head', label: 'Kleur' },
    { key: 'mode', type: 'select', label: 'Kleur', options: [['kleur', 'Per hoek of kopie'], ['dicht', 'Dichtheid']] },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('seq'), show: s => s.mode === 'dicht' },
    { key: 'gamma', type: 'range', label: 'Gamma', min: 0.2, max: 2, step: 0.01 },
    { key: 'exposure', type: 'range', label: 'Belichting', min: 0.05, max: 50, step: 0.01, log: true },
    { type: 'head', label: 'Regels' },
    { key: 'maps', type: 'area', label: 'a b c d e f p, per kopie een regel', rows: 9, show: s => s.kind === 'ifs' },
    { type: 'note', label: 'Kies "Kopieën van zichzelf" om de regels te bewerken.', show: s => s.kind !== 'ifs' },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'), ov = document.createElement('canvas'); ov.className = 'overlay'; ctx.el.append(cv, ov);
    const x = cv.getContext('2d'), o = ov.getContext('2d');
    let den, W, H, view = new FX.View2D(0, 0, 1), maps = [], cum = [], cols = [], P = [0, 0], prev = -1, total = 0, fr = 0, box = [0, 0, 1, 1], log = [], last = null, acc = 0, grab = null, redraw = false, col = [1, 1, 1];
    const corners = () => { const n = s.n | 0; return s.pts && s.pts.length === n ? s.pts : Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + i * 2 * Math.PI / n; return [Math.cos(a), Math.sin(a)]; }); };
    const apply = (m, a, b) => [m[0] * a + m[1] * b + m[4], m[2] * a + m[3] * b + m[5]];
    function parse() {
      if (s.kind === 'game') {
        const r = s.ratio, C = corners(); maps = C.map(([a, b]) => [1 - r, 0, 0, 1 - r, r * a, r * b, 1]);
        if (s.center) { const mx = C.reduce((q, c) => q + c[0], 0) / C.length, my = C.reduce((q, c) => q + c[1], 0) / C.length; maps.push([1 - r, 0, 0, 1 - r, r * mx, r * my, 1]); }
      } else {
        maps = String(s.maps).split('\n').map(l => l.trim().split(/[\s,;]+/).map(Number)).filter(m => m.length >= 6 && m.slice(0, 6).every(isFinite)).map(m => [...m.slice(0, 6), isFinite(m[6]) ? Math.max(0, m[6]) : 1]);
        if (!maps.length) maps = [[0.5, 0, 0, 0.5, 0, 0, 1]];
      }
      const tot = maps.reduce((a, m) => a + m[6], 0) || 1; let c = 0; cum = maps.map(m => (c += m[6] / tot));
      cols = maps.map((_, i) => FX.hsv(i / maps.length * 0.9 + 0.02, 0.72, 1));
    }
    function fit() {
      let px = 0, py = 0, q = [1e9, 1e9, -1e9, -1e9]; const r = FX.rng(5);
      const put = (a, b) => { q[0] = Math.min(q[0], a); q[1] = Math.min(q[1], b); q[2] = Math.max(q[2], a); q[3] = Math.max(q[3], b); };
      for (let i = 0; i < 40000; i++) { [px, py] = apply(maps[pick(r(), -1, true)], px, py); if (i > 50) put(px, py); }
      if (![...q].every(isFinite) || q[2] - q[0] > 1e6) q = [-1, -1, 1, 1];
      if (s.kind === 'ifs') box = q.slice(); else corners().forEach(c => put(...c));
      const u = ctx.cw() < 700 ? 1.2 : 1.32;
      view.set((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, Math.max((q[3] - q[1]) / 2, (q[2] - q[0]) / 2 * H / W) * u || 1); restart();
    }
    function pick(u, pv, free) {
      for (let tries = 0; tries < 50; tries++) {
        let k = 0; while (k < cum.length - 1 && u > cum[k]) k++;
        if (free || s.kind !== 'game' || pv < 0 || k >= (s.n | 0) || pv >= (s.n | 0)) return k;
        const n = s.n | 0;
        if (s.rule === 'none' || (s.rule === 'norep' && k !== pv) || (s.rule === 'noneigh' && k !== (pv + 1) % n) || (s.rule === 'noopp' && k !== (pv + 2) % n)) return k;
        u = Math.random();
      }
      return 0;
    }
    function restart() { if (den) den.clear(); total = 0; prev = -1; log = []; last = null; acc = 0; P = s.kind === 'game' ? [.15, .1] : [box[0] * .5 + box[2] * .5, box[1] * .5 + box[3] * .5]; redraw = true; }
    function size() { const r = ctx.size(1); W = r.w; H = r.h; cv.width = ov.width = W; cv.height = ov.height = H; den = new FX.Density(W, H); }
    const sc = q => view.toScreen(q[0], q[1], ctx.cw(), ctx.ch());

    /* ---------- grepen: hoeken van het spel, of kaders (oorsprong + twee assen) van elke kopie ---------- */
    const frame = m => { const [a, b, c, d] = box; return [apply(m, a, b), apply(m, c, b), apply(m, c, d), apply(m, a, d)]; };
    function hit(mx, my) {
      if (!s.handles) return null; const near = (q, r) => { const [a, b] = sc(q); return Math.hypot(a - mx, b - my) < r; };
      if (s.kind === 'game') { const C = corners(); for (let i = 0; i < C.length; i++) if (near(C[i], 24)) return { t: 'c', i }; return null; }
      for (let i = 0; i < maps.length; i++) { const f = frame(maps[i]); if (near(f[1], 16)) return { t: 'u', i }; if (near(f[3], 16)) return { t: 'v', i }; }
      for (let i = 0; i < maps.length; i++) { const f = frame(maps[i]); if (near([(f[0][0] + f[2][0]) / 2, (f[0][1] + f[2][1]) / 2], 18)) return { t: 'm', i }; }
      return null;
    }
    function moveTo(mx, my) {
      const w = view.toWorld(mx, my, ctx.cw(), ctx.ch());
      if (grab.t === 'c') { const C = corners().map(c => c.slice()); C[grab.i] = w; s.pts = C; }
      else {
        const m = maps[grab.i], f = frame(m), bw = box[2] - box[0] || 1, bh = box[3] - box[1] || 1;
        if (grab.t === 'm') { m[4] += w[0] - (f[0][0] + f[2][0]) / 2; m[5] += w[1] - (f[0][1] + f[2][1]) / 2; }
        else {
          const og = f[0]; if (grab.t === 'u') { m[0] = (w[0] - og[0]) / bw; m[2] = (w[1] - og[1]) / bw; } else { m[1] = (w[0] - og[0]) / bh; m[3] = (w[1] - og[1]) / bh; }
          /* een kopie moet kleiner zijn dan het origineel, anders loopt het spel weg */
          for (const j of [0, 1]) { const L = Math.hypot(m[j], m[j + 2]); if (L > .97) { m[j] *= .97 / L; m[j + 2] *= .97 / L; } }
          m[4] = og[0] - m[0] * box[0] - m[1] * box[1]; m[5] = og[1] - m[2] * box[0] - m[3] * box[1];
        }
        s.maps = maps.map(q => q.map(v => +v.toFixed(5)).join(' ')).join('\n');
      }
      parse(); restart(); ctx.sync();
    }
    FX.panzoom(ov, {
      grab(mx, my) { grab = hit(mx, my); return !!grab; }, grabMove(mx, my) { moveTo(mx, my); }, grabEnd() { grab = null; },
      hover(mx, my) { ov.style.cursor = hit(mx, my) ? 'grab' : ''; },
      pan(dx, dy) { view.pan(dx, dy, ctx.ch()); refresh(); }, zoom(f, mx, my) { view.zoom(f, mx, my, ctx.cw(), ctx.ch()); refresh(); },
    });
    function refresh() { if (s.play === 'stap') redraw = true; else restart(); }

    /* ---------- sprong voor sprong ---------- */
    const dotR = () => Math.max(.7, 5 / (1 + log.length / 250)) * ctx.dpr();
    function dot(q) { const [a, b] = sc(q), d = ctx.dpr(), c = q[2]; x.fillStyle = s.mode === 'kleur' ? `rgb(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0})` : '#fff'; const r = dotR(); if (r < 1.5) x.fillRect(a * d - r, b * d - r, 2 * r, 2 * r); else { x.beginPath(); x.arc(a * d, b * d, r, 0, 7); x.fill(); } }
    function jump() {
      const k = pick(Math.random(), prev, false), from = P, to = apply(maps[k], ...P); col = col.map((v, i) => (v + cols[k][i]) / 2); prev = k; P = to; last = { from, to, k };
      total++; const q = [...to, cols[k]]; log.push(q); if (log.length > 150000) log.splice(0, 50000);
      if (log.length < 2500 && log.length % 40 === 0) redraw = true; else dot(q);
    }
    function overlay() {
      const d = ctx.dpr(), rgb = (i, a) => `rgba(${cols[i].map(v => v * 255 | 0).join()},${a})`; o.setTransform(d, 0, 0, d, 0, 0); o.clearRect(0, 0, ctx.cw() + 1, ctx.ch() + 1); o.lineJoin = o.lineCap = 'round';
      if (s.handles && s.kind === 'ifs') maps.forEach((m, i) => {
        const f = frame(m).map(sc), on = last && s.play === 'stap' && last.k === i, L = p => { o.beginPath(); f.forEach((q, j) => j ? o.lineTo(...q) : o.moveTo(...q)); o.closePath(); };
        L(); o.fillStyle = rgb(i, on ? .3 : .08); o.fill(); o.strokeStyle = 'rgba(0,0,0,.7)'; o.lineWidth = 5; o.stroke(); o.strokeStyle = rgb(i, 1); o.lineWidth = 2; o.stroke();
        for (const q of [f[1], f[3]]) { o.beginPath(); o.arc(...q, 7, 0, 7); o.fillStyle = '#fff'; o.fill(); o.lineWidth = 3; o.stroke(); }
        const c = [(f[0][0] + f[2][0]) / 2, (f[0][1] + f[2][1]) / 2]; o.beginPath(); o.arc(...c, 11, 0, 7); o.fillStyle = rgb(i, 1); o.fill(); o.strokeStyle = '#000'; o.lineWidth = 2; o.stroke(); o.beginPath(); o.moveTo(c[0] - 5, c[1]); o.lineTo(c[0] + 5, c[1]); o.moveTo(c[0], c[1] - 5); o.lineTo(c[0], c[1] + 5); o.stroke();
      });
      if (s.handles && s.kind === 'game') corners().forEach((c, i) => { const [a, b] = sc(c), on = last && s.play === 'stap' && last.k === i; o.beginPath(); o.arc(a, b, on ? 19 : 14, 0, 7); o.fillStyle = rgb(i, 1); o.fill(); o.lineWidth = 3; o.strokeStyle = '#fff'; o.stroke(); o.fillStyle = '#000'; o.font = '700 14px Archivo, sans-serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(i + 1, a, b + 1); });
      if (s.play === 'stap' && last && s.rate <= 30) {
        const A = sc(last.from), B = sc(last.to), T = s.kind === 'game' && last.k < (s.n | 0) ? sc(corners()[last.k]) : B;
        o.setLineDash([2, 7]); o.strokeStyle = 'rgba(255,255,255,.6)'; o.lineWidth = 2; o.beginPath(); o.moveTo(...B); o.lineTo(...T); o.stroke(); o.setLineDash([]);
        o.strokeStyle = '#000'; o.lineWidth = 6; o.beginPath(); o.moveTo(...A); o.lineTo(...B); o.stroke(); o.strokeStyle = rgb(last.k, 1); o.lineWidth = 3; o.stroke();
        o.beginPath(); o.arc(...A, 4, 0, 7); o.fillStyle = '#fff'; o.fill(); o.beginPath(); o.arc(...B, 8, 0, 7); o.fillStyle = rgb(last.k, 1); o.fill(); o.strokeStyle = '#fff'; o.lineWidth = 2.5; o.stroke();
      }
    }
    size(); parse(); fit();
    return {
      resize() { size(); fit(); },
      param(k) {
        if (['pal', 'gamma', 'exposure', 'handles', 'rate'].includes(k)) return;
        if (k === 'preset') { s.maps = FX.IFS[s.preset].maps; ctx.sync(); }
        if (k === 'n') { s.pts = null; ctx.sync(); }
        if (['mode', 'play'].includes(k)) { restart(); return; }
        parse(); if (k === 'rule' || k === 'ratio' || k === 'center') restart(); else fit();
      },
      action(a) {
        if (a === 'scene:stap') { Object.assign(s, { kind: 'game', n: 3, pts: null, ratio: .5, rule: 'none', center: false, play: 'stap', rate: 3, handles: true, running: true }); parse(); fit(); ctx.sync(); }
        if (a === 'toggle') s.running = !s.running;
        if (a === 'view') fit(); if (a === 'clear') { s.running = true; restart(); }
        if (a === 'one') { s.running = false; jump(); }
        if (a === 'regular') { s.pts = null; parse(); fit(); }
        if (a === 'add') { const w = (box[0] + box[2]) / 2, h = (box[1] + box[3]) / 2; s.maps += `\n0.4 0 0 0.4 ${(w * .6).toFixed(4)} ${(h * .6).toFixed(4)} ${(maps.reduce((q, m) => q + m[6], 0) / maps.length).toFixed(3)}`; parse(); restart(); }
        if (a === 'del' && maps.length > 1) { s.maps = String(s.maps).trim().split('\n').slice(0, -1).join('\n'); parse(); restart(); }
      },
      frame(dt) {
        if (s.play === 'stap') {
          if (s.running) { acc += dt * s.rate; const n = Math.min(4000, Math.floor(acc)); acc -= n; for (let i = 0; i < n; i++) jump(); }
          if (redraw) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); log.forEach(dot); redraw = false; }
          overlay(); ctx.status(`${total.toLocaleString('nl')} sprongen · ${last ? (s.kind === 'game' ? 'naar hoek ' : 'met kopie ') + (last.k + 1) : ''}`); return;
        }
        if (s.running || total < 2e5) {
          const n = den.n, c = den.c, u = view.upp(H), x0 = view.cx - W / 2 * u, y0 = view.cy + H / 2 * u, useCol = s.mode === 'kleur', t0 = performance.now(); let [px, py] = P, cnt = 0, pv = prev, [cr, cg, cb] = col;
          while (performance.now() - t0 < 12) {
            for (let i = 0; i < 20000; i++) {
              const k = pick(Math.random(), pv, false), m = maps[k], nx = m[0] * px + m[1] * py + m[4], ny = m[2] * px + m[3] * py + m[5]; px = nx; py = ny; pv = k;
              const q = cols[k]; cr = (cr + q[0]) * 0.5; cg = (cg + q[1]) * 0.5; cb = (cb + q[2]) * 0.5;
              if (total + cnt + i < 30) continue;
              const ix = Math.floor((px - x0) / u), iy = Math.floor((y0 - py) / u);
              if (ix >= 0 && iy >= 0 && ix < W && iy < H) { const j = iy * W + ix; n[j]++; if (useCol) { c[j * 3] += cr; c[j * 3 + 1] += cg; c[j * 3 + 2] += cb; } }
            }
            cnt += 20000;
          }
          if (!isFinite(px) || Math.abs(px) > 1e9) { px = py = 0; }
          P = [px, py]; prev = pv; col = [cr, cg, cb]; total += cnt; redraw = true;
        }
        if (++fr % 4 === 0 || total < 1.5e6) { den.render(x, { palette: s.pal, gamma: s.gamma, exposure: s.exposure, mode: s.mode }); }
        overlay(); ctx.status(`${(total / 1e6).toFixed(1).replace('.', ',')} miljoen sprongen · ${maps.length} ${s.kind === 'game' ? 'doelen' : 'kopieën'}`);
      },
      destroy() { }
    };
  }
});

/* ======================= L-systemen ======================= */
FX.LSYS = {
  koch: { name: 'Koch-sneeuwvlok', axiom: 'F--F--F', rules: 'F=F+F--F+F', angle: 60, iter: 4, draw: 'F' },
  kochq: { name: 'Kwadratische Koch-eiland', axiom: 'F+F+F+F', rules: 'F=F+F-F-FF+F+F-F', angle: 90, iter: 3, draw: 'F' },
  pijl: { name: 'Sierpinski-pijlpunt', axiom: 'A', rules: 'A=B-A-B\nB=A+B+A', angle: 60, iter: 7, draw: 'AB' },
  sier: { name: 'Sierpinski-driehoek', axiom: 'F-G-G', rules: 'F=F-G+F+G-F\nG=GG', angle: 120, iter: 6, draw: 'FG' },
  draak: { name: 'Drakenkromme', axiom: 'FX', rules: 'X=X+YF+\nY=-FX-Y', angle: 90, iter: 12, draw: 'F' },
  hilbert: { name: 'Hilbertkromme', axiom: 'X', rules: 'X=+YF-XFX-FY+\nY=-XF+YFY+FX-', angle: 90, iter: 6, draw: 'F' },
  gosper: { name: 'Gosperkromme', axiom: 'A', rules: 'A=A-B--B+A++AA+B-\nB=+A-BB--B-A++A+B', angle: 60, iter: 4, draw: 'AB' },
  levy: { name: 'Lévy C-kromme', axiom: 'F', rules: 'F=+F--F+', angle: 45, iter: 14, draw: 'F' },
  plant: { name: 'Fractale plant', axiom: 'X', rules: 'X=F+[[X]-X]-F[-FX]+X\nF=FF', angle: 25, iter: 6, draw: 'F', start: 65 },
  struik: { name: 'Struik', axiom: 'F', rules: 'F=FF+[+F-F-F]-[-F+F+F]', angle: 22.5, iter: 4, draw: 'F', start: 90 },
  zeewier: { name: 'Zeewier', axiom: 'F', rules: 'F=F[+F]F[-F]F', angle: 25.7, iter: 5, draw: 'F', start: 90 },
  peano: { name: 'Peanokromme', axiom: 'X', rules: 'X=XFYFX+F+YFXFY-F-XFYFX\nY=YFXFY-F-XFYFX+F+YFXFY', angle: 90, iter: 4, draw: 'F' },
};
FX.register({
  id: 'l-systemen', group: 'Meetkundige fractals', name: 'L-systemen (krommen en planten)',
  blurb: 'Herschrijfregels voor tekst, getekend door een schildpad. Zo maak je sneeuwvlokken, ruimtevullende krommen en levensecht vertakte planten.',
  info: `<p>Een L-systeem (Lindenmayer, 1968) begint met een woord, het <i>axioma</i>. Bij elke generatie vervang je elke letter volgens de regels. "F=F+F--F+F" betekent bijvoorbeeld: vervang elke F door F+F--F+F.</p>
  <p>Daarna loopt een "schildpad" de tekst af: <b>F</b> (of een andere tekenletter) = vooruit met een lijn, <b>f</b> = vooruit zonder lijn, <b>+</b> en <b>−</b> = draai links of rechts over de hoek, <b>[</b> = onthoud de positie, <b>]</b> = ga terug naar de onthouden positie, <b>|</b> = keer om. Met [ en ] ontstaan takken.</p>
  <p>De Koch-sneeuwvlok heeft een oneindige omtrek maar een eindige oppervlakte. Zijn dimensie is log 4 / log 3 ≈ 1.26. De Hilbert- en Peanokrommen vullen in de limiet een heel vierkant (dimensie 2).</p>`,
  defaults: { preset: 'koch', ...(({ axiom, rules, angle, iter, draw }) => ({ axiom, rules, angle, iter, draw }))(FX.LSYS.koch), start: 0, jitter: 0, width: 1.2, grow: 1, animate: false, colorMode: 'pad', pal: 'regenboog', seed: 1, decay: 1 },
  params: [
    { type: 'buttons', items: [['view', 'Beeld passend maken'], ['play', 'Laten groeien']] },
    { key: 'preset', type: 'select', label: 'Voorbeeld', options: Object.entries(FX.LSYS).map(([k, v]) => [k, v.name]) },
    { key: 'axiom', type: 'text', label: 'Axioma' },
    { key: 'rules', type: 'area', label: 'Regels (één per regel, bv. F=F+F)', rows: 3 },
    { key: 'draw', type: 'text', label: 'Tekenletters' },
    { key: 'iter', type: 'range', label: 'Generaties', min: 0, max: 16, step: 1, int: true },
    { key: 'angle', type: 'range', label: 'Hoek (°)', min: 1, max: 180, step: 0.1 },
    { key: 'start', type: 'range', label: 'Beginrichting (°)', min: 0, max: 360, step: 1 },
    { key: 'decay', type: 'range', label: 'Takken korter per vertakking', min: 0.4, max: 1, step: 0.01 },
    { key: 'jitter', type: 'range', label: 'Natuurlijke afwijking (°)', min: 0, max: 30, step: 0.1 },
    { key: 'seed', type: 'range', label: 'Toevalszaad', min: 1, max: 100, step: 1, int: true, show: s => s.jitter > 0 },
    { type: 'head', label: 'Weergave' },
    { key: 'grow', type: 'range', label: 'Getekend deel', min: 0, max: 1, step: 0.001 },
    { key: 'colorMode', type: 'select', label: 'Kleur', options: [['pad', 'Verloop langs het pad'], ['diepte', 'Naar vertakkingsdiepte'], ['wit', 'Wit']] },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('cyc'), show: s => s.colorMode !== 'wit' },
    { key: 'width', type: 'range', label: 'Lijndikte', min: 0.2, max: 6, step: 0.1 },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const x = cv.getContext('2d'); let seg = null, nseg = 0, depth = null, view = new FX.View2D(0, 0, 1), W, H, dirty = true, info = '', playing = false;
    function expand() {
      const rules = {}; String(s.rules).split(/\n|;/).forEach(l => { const m = l.split(/=|->|→/); if (m.length >= 2 && m[0].trim()) rules[m[0].trim()[0]] = m.slice(1).join('=').trim(); });
      let str = String(s.axiom || ''), too = false;
      for (let i = 0; i < (s.iter | 0); i++) {
        let len = 0; for (const ch of str) len += rules[ch] ? rules[ch].length : 1;
        if (len > 6e6) { too = true; break; }
        let out = []; for (const ch of str) out.push(rules[ch] ?? ch); str = out.join('');
      }
      return [str, too];
    }
    function build() {
      const [str, too] = expand(), drawSet = new Set(String(s.draw || 'F')), r = FX.rng(s.seed | 0);
      const a = s.angle * Math.PI / 180, j = s.jitter * Math.PI / 180;
      let px = 0, py = 0, dir = s.start * Math.PI / 180, len = 1, dep = 0; const stack = [];
      const buf = []; const dp = [];
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (drawSet.has(ch) || ch === 'f') {
          const d = dir + (j ? (r() - 0.5) * 2 * j : 0);
          const nx = px + Math.cos(d) * len, ny = py + Math.sin(d) * len;
          if (ch !== 'f') { buf.push(px, py, nx, ny); dp.push(dep); }
          px = nx; py = ny;
        } else if (ch === '+') dir += a; else if (ch === '-') dir -= a; else if (ch === '|') dir += Math.PI;
        else if (ch === '[') { stack.push([px, py, dir, len, dep]); dep++; len *= s.decay; }
        else if (ch === ']') { const q = stack.pop(); if (q) [px, py, dir, len, dep] = q; }
      }
      seg = new Float32Array(buf); nseg = buf.length / 4; depth = new Uint8Array(dp.map(v => Math.min(255, v)));
      info = `${str.length.toLocaleString('nl')} tekens · ${nseg.toLocaleString('nl')} lijnstukken${too ? ' · gestopt: te groot' : ''}`;
      fit();
    }
    function fit() {
      if (!nseg) { view.set(0, 0, 1); return; }
      let a = 1e18, b = -1e18, c = 1e18, d = -1e18;
      for (let i = 0; i < seg.length; i += 2) { const X = seg[i], Y = seg[i + 1]; if (X < a) a = X; if (X > b) b = X; if (Y < c) c = Y; if (Y > d) d = Y; }
      const cw = ctx.cw(), ch = ctx.ch();
      view.set((a + b) / 2, (c + d) / 2, Math.max((d - c) / 2, (b - a) / 2 * ch / cw) * 1.08 || 1); dirty = true;
    }
    function size() { const r = ctx.size(1); W = r.w; H = r.h; cv.width = W; cv.height = H; dirty = true; }
    function draw() {
      const dpr = ctx.dpr(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#07080b'; x.fillRect(0, 0, W, H);
      if (!nseg) return;
      const u = view.upp(ctx.ch()) / dpr, ox = view.cx - W / 2 * u, oy = view.cy + H / 2 * u;
      const n = Math.floor(nseg * s.grow), B = 96, pal = FX.palData('cyc', s.pal, 256);
      x.lineWidth = s.width * dpr; x.lineCap = 'round'; x.lineJoin = 'round';
      let maxD = 1; if (s.colorMode === 'diepte') for (let i = 0; i < n; i++) if (depth[i] > maxD) maxD = depth[i];
      const colOf = i => { if (s.colorMode === 'wit') return '#e8e8e8'; const t = s.colorMode === 'pad' ? i / Math.max(1, nseg) * 0.85 : depth[i] / maxD * 0.85, k = Math.floor(t * 255) * 4; return `rgb(${pal[k]},${pal[k + 1]},${pal[k + 2]})`; };
      if (s.colorMode === 'diepte') {
        for (let dv = 0; dv <= maxD; dv++) { x.strokeStyle = colOf(depth.indexOf(dv) >= 0 ? depth.indexOf(dv) : 0); x.beginPath(); let any = false; for (let i = 0; i < n; i++) if (depth[i] === dv) { const k = i * 4; x.moveTo((seg[k] - ox) / u, (oy - seg[k + 1]) / u); x.lineTo((seg[k + 2] - ox) / u, (oy - seg[k + 3]) / u); any = true; } if (any) x.stroke(); }
        return;
      }
      const per = Math.max(1, Math.ceil(n / B));
      for (let b = 0; b < n; b += per) {
        x.strokeStyle = colOf(b); x.beginPath();
        let lx = NaN, ly = NaN;
        for (let i = b; i < Math.min(n, b + per); i++) {
          const k = i * 4, ax = (seg[k] - ox) / u, ay = (oy - seg[k + 1]) / u;
          if (Math.abs(ax - lx) > 0.01 || Math.abs(ay - ly) > 0.01) x.moveTo(ax, ay);
          lx = (seg[k + 2] - ox) / u; ly = (oy - seg[k + 3]) / u; x.lineTo(lx, ly);
        }
        x.stroke();
      }
    }
    FX.panzoom(cv, { pan(dx, dy) { view.pan(dx, dy, ctx.ch()); dirty = true; }, zoom(f, mx, my) { view.zoom(f, mx, my, ctx.cw(), ctx.ch()); dirty = true; } });
    size(); build();
    return {
      resize() { size(); fit(); },
      param(k) {
        if (k === 'preset') { const p = FX.LSYS[s.preset]; Object.assign(s, { axiom: p.axiom, rules: p.rules, angle: p.angle, iter: p.iter, draw: p.draw, start: p.start || 0, decay: 1, jitter: 0 }); ctx.sync(); build(); return; }
        if (['grow', 'colorMode', 'pal', 'width'].includes(k)) { dirty = true; return; }
        build();
      },
      action(a) { if (a === 'view') fit(); if (a === 'play') { s.grow = 0; playing = true; } },
      frame(dt) {
        if (playing) { s.grow = Math.min(1, s.grow + dt * 0.25); dirty = true; if (s.grow >= 1) playing = false; ctx.sync(); }
        if (dirty) { draw(); dirty = false; }
        ctx.status(info);
      },
      destroy() { }
    };
  }
});
