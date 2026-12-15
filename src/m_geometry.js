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
  blurb: 'Gooi een dobbelsteen, spring halverwege naar een hoek, herhaal. Uit puur toeval ontstaat een perfecte Sierpinski-driehoek, of een varen.',
  info: `<p><b>Het chaosspel:</b> kies een paar hoekpunten. Begin ergens, kies willekeurig een hoek en spring een deel r van de weg daarheen. Zet een stip. Herhaal dat miljoenen keren. Bij 3 hoeken en r = ½ verschijnt de Sierpinski-driehoek. Met regels als "nooit twee keer dezelfde hoek" krijg je heel andere fractals.</p>
  <p><b>Iterated Function Systems (IFS):</b> elke regel is een affiene afbeelding x′ = ax + by + e, y′ = cx + dy + f, met een kans p. De fractal is de unieke vorm die gelijk is aan de vereniging van verkleinde kopieën van zichzelf. Barnsley liet zo met maar 4 regels zien hoe je een varen beschrijft. Bewerk de regels hieronder (a b c d e f p per regel) om je eigen fractal te maken.</p>
  <p>Bij de kleurmodus "per regel" krijgt elk punt de kleur van de regel die het laatst is toegepast. Zo zie je meteen welk deel welke kopie is.</p>`,
  defaults: { kind: 'ifs', preset: 'varen', maps: FX.IFS.varen.maps, n: 5, ratio: 0.5, rule: 'none', center: false, mode: 'kleur', pal: 'goud', gamma: 0.55, exposure: 1 },
  params: [
    { type: 'buttons', items: [['view', 'Beeld passend maken'], ['clear', 'Opnieuw']] },
    { key: 'kind', type: 'select', label: 'Soort', options: [['ifs', 'IFS (affiene afbeeldingen)'], ['game', 'Chaosspel met een veelhoek']] },
    { key: 'preset', type: 'select', label: 'Voorbeeld', options: Object.entries(FX.IFS).map(([k, v]) => [k, v.name]), show: s => s.kind === 'ifs' },
    { key: 'maps', type: 'area', label: 'Regels: a b c d e f p', rows: 6, show: s => s.kind === 'ifs' },
    { key: 'n', type: 'range', label: 'Aantal hoeken', min: 3, max: 12, step: 1, int: true, show: s => s.kind === 'game' },
    { key: 'ratio', type: 'range', label: 'Sprongfractie r', min: 0.05, max: 0.95, step: 0.001, show: s => s.kind === 'game' },
    { key: 'rule', type: 'select', label: 'Regel', options: [['none', 'Elke hoek mag'], ['norep', 'Niet twee keer dezelfde hoek'], ['noneigh', 'Niet de buur (tegen de klok in) van de vorige'], ['noopp', 'Niet twee hoeken verder dan de vorige']], show: s => s.kind === 'game' },
    { key: 'center', type: 'check', label: 'Middelpunt als extra doel', show: s => s.kind === 'game' },
    { type: 'head', label: 'Weergave' },
    { key: 'mode', type: 'select', label: 'Kleur', options: [['kleur', 'Per regel / hoek'], ['dicht', 'Dichtheid (palet)']] },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('seq'), show: s => s.mode === 'dicht' },
    { key: 'gamma', type: 'range', label: 'Gamma', min: 0.2, max: 2, step: 0.01 },
    { key: 'exposure', type: 'range', label: 'Belichting', min: 0.05, max: 50, step: 0.01, log: true },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const x = cv.getContext('2d'); let den, W, H, view = new FX.View2D(0, 0, 1), maps = [], cum = [], cols = [], P = [0, 0], prev = -1, total = 0, fr = 0;
    function parse() {
      if (s.kind === 'game') {
        const n = s.n | 0, r = s.ratio; maps = [];
        for (let i = 0; i < n; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / n, vx = Math.cos(a), vy = Math.sin(a); maps.push([1 - r, 0, 0, 1 - r, r * vx, r * vy, 1]); }
        if (s.center) maps.push([1 - r, 0, 0, 1 - r, 0, 0, 1]);
      } else {
        maps = String(s.maps).split('\n').map(l => l.trim().split(/[\s,;]+/).map(Number)).filter(m => m.length >= 6 && m.slice(0, 6).every(isFinite)).map(m => [...m.slice(0, 6), isFinite(m[6]) ? Math.max(0, m[6]) : 1]);
        if (!maps.length) maps = [[0.5, 0, 0, 0.5, 0, 0, 1]];
      }
      const tot = maps.reduce((a, m) => a + m[6], 0) || 1; let acc = 0; cum = maps.map(m => (acc += m[6] / tot));
      cols = maps.map((_, i) => FX.hsv(i / maps.length * 0.9 + 0.02, 0.7, 1));
    }
    function fit() {
      let px = 0, py = 0, mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; const r = FX.rng(5);
      for (let i = 0; i < 40000; i++) { const k = pick(r(), -1, true); const m = maps[k]; const nx = m[0] * px + m[1] * py + m[4], ny = m[2] * px + m[3] * py + m[5]; px = nx; py = ny; if (i > 50) { mnx = Math.min(mnx, px); mxx = Math.max(mxx, px); mny = Math.min(mny, py); mxy = Math.max(mxy, py); } }
      const hh = Math.max((mxy - mny) / 2, (mxx - mnx) / 2 * H / W) * 1.08 || 1;
      view.set((mnx + mxx) / 2, (mny + mxy) / 2, hh); restart();
    }
    function pick(u, pv, free) {
      for (let tries = 0; tries < 50; tries++) {
        let k = 0; while (k < cum.length - 1 && u > cum[k]) k++;
        if (free || s.kind !== 'game' || pv < 0 || k >= (s.n | 0) || pv >= (s.n | 0)) return k;
        const n = s.n | 0;
        if (s.rule === 'none') return k;
        if (s.rule === 'norep' && k !== pv) return k;
        if (s.rule === 'noneigh' && k !== (pv + 1) % n) return k;
        if (s.rule === 'noopp' && k !== (pv + 2) % n) return k;
        u = Math.random();
      }
      return 0;
    }
    function restart() { den && den.clear(); total = 0; P = [0, 0]; prev = -1; }
    function size() { const r = ctx.size(1); W = r.w; H = r.h; cv.width = W; cv.height = H; den = new FX.Density(W, H); restart(); }
    FX.panzoom(cv, { pan(dx, dy) { view.pan(dx, dy, ctx.ch()); restart(); }, zoom(f, mx, my) { view.zoom(f, mx, my, ctx.cw(), ctx.ch()); restart(); } });
    size(); parse(); fit();
    return {
      resize() { size(); fit(); },
      param(k) {
        if (['pal', 'gamma', 'exposure'].includes(k)) return;
        if (k === 'preset') { s.maps = FX.IFS[s.preset].maps; ctx.sync(); }
        if (k === 'mode') { restart(); return; }
        parse(); if (['rule'].includes(k)) restart(); else fit();
      },
      action(a) { if (a === 'view') fit(); if (a === 'clear') restart(); },
      frame() {
        const n = den.n, c = den.c, u = view.upp(H), x0 = view.cx - W / 2 * u, y0 = view.cy + H / 2 * u, col = s.mode === 'kleur';
        const t0 = performance.now(); let [px, py] = P, cnt = 0, pv = prev;
        /* kleur volgt de rij gekozen regels: mengen met de vorige kleur geeft zachte overgangen */
        let cr = 1, cg = 1, cb = 1;
        while (performance.now() - t0 < 14) {
          for (let i = 0; i < 20000; i++) {
            const k = pick(Math.random(), pv, false), m = maps[k];
            const nx = m[0] * px + m[1] * py + m[4], ny = m[2] * px + m[3] * py + m[5]; px = nx; py = ny; pv = k;
            const q = cols[k]; cr = (cr + q[0]) * 0.5; cg = (cg + q[1]) * 0.5; cb = (cb + q[2]) * 0.5;
            if (total + cnt + i < 30) continue;
            const ix = ((px - x0) / u) | 0, iy = ((y0 - py) / u) | 0;
            if (ix >= 0 && iy >= 0 && ix < W && iy < H) { const j = iy * W + ix; n[j]++; if (col) { c[j * 3] += cr; c[j * 3 + 1] += cg; c[j * 3 + 2] += cb; } }
          }
          cnt += 20000;
        }
        P = [px, py]; prev = pv; total += cnt;
        if (++fr % 4 === 0 || total < 3e5) den.render(x, { palette: s.pal, gamma: s.gamma, exposure: s.exposure, mode: s.mode });
        ctx.status(`${(total / 1e6).toFixed(1)} miljoen punten · ${maps.length} regels`);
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
