/* ======================= Bifurcatiediagram ======================= */
FX.MAPS = {
  logistic: { name: 'Logistische afbeelding  x ← r·x(1−x)', f: (r, x) => r * x * (1 - x), df: (r, x) => r * (1 - 2 * x), view: [2.4, 4, 0, 1], x0: 0.5, rl: 'r' },
  sine: { name: 'Sinusafbeelding  x ← r·sin(πx)', f: (r, x) => r * Math.sin(Math.PI * x), df: (r, x) => r * Math.PI * Math.cos(Math.PI * x), view: [0.6, 1, 0, 1], x0: 0.5, rl: 'r' },
  tent: { name: 'Tentafbeelding  x ← r·min(x, 1−x)', f: (r, x) => r * Math.min(x, 1 - x), df: (r, x) => x < 0.5 ? r : -r, view: [0.9, 2, 0, 1], x0: 0.3, rl: 'r' },
  gauss: { name: 'Gauss-afbeelding  x ← e^(−αx²) + r', f: (r, x, a) => Math.exp(-a * x * x) + r, df: (r, x, a) => -2 * a * x * Math.exp(-a * x * x), view: [-1, 1, -1, 1.5], x0: 0, rl: 'r' },
  cubic: { name: 'Kubische afbeelding  x ← r·x(1−x²)', f: (r, x) => r * x * (1 - x * x), df: (r, x) => r * (1 - 3 * x * x), view: [1, 3, -1.2, 1.2], x0: 0.3, rl: 'r' },
};
FX.register({
  id: 'bifurcatie', group: 'Van orde naar chaos', name: 'Bifurcatiediagram (Feigenbaum)',
  blurb: 'Eén eenvoudige formule, en toch periodeverdubbeling, chaos en eilanden van orde. De Mandelbrotverzameling zit hier verstopt.',
  info: `<p>Kies een waarde r en herhaal x ← r·x(1−x) heel vaak. Na de inloopperiode plotten we waar x terechtkomt. Tot r = 3 is dat één punt (een evenwicht). Bij r = 3 splitst het in 2, bij r ≈ 3.449 in 4, dan in 8, 16, … steeds sneller. Dat heet een <b>periodeverdubbelingscascade</b>.</p>
  <p>De afstanden tussen opeenvolgende splitsingen worden telkens ongeveer <b>δ = 4.6692…</b> keer kleiner: de constante van Feigenbaum. Die waarde is <i>universeel</i>. Kies de sinusafbeelding en je vindt hetzelfde getal. Na r∞ ≈ 3.5699 begint de chaos, met daarin "vensters" van orde, zoals het periode-3-venster bij r ≈ 3.83.</p>
  <p>Zoom in op een stuk chaos en je ziet een kleine kopie van het hele diagram: het is zelf een fractal. De logistische afbeelding is via c = r/2 − r²/4 precies de reële as van de Mandelbrotverzameling. Daarom horen de knoppen van Mandelbrot bij deze splitsingen.</p>
  <p>Onder het diagram staat de <b>Lyapunov-exponent</b> λ(r): onder 0 (blauw) is het gedrag voorspelbaar, boven 0 (rood) chaotisch. Klik in het diagram voor een webdiagram (cobweb) van die r.</p>`,
  defaults: { map: 'logistic', alpha: 6.2, warm: 1000, samples: 3000, pal: 'wit', gamma: 1.1, exposure: 8, showFeig: true, showLyap: true, cobR: 3.7, view: null },
  params: [
    { type: 'buttons', items: [['view', 'Beeld resetten'], ['win3', 'Naar periode-3-venster'], ['self', 'Zelfgelijkenis']] },
    { key: 'map', type: 'select', label: 'Afbeelding', options: Object.entries(FX.MAPS).map(([k, v]) => [k, v.name]) },
    { key: 'alpha', type: 'range', label: 'α (Gauss)', min: 1, max: 20, step: 0.01, show: s => s.map === 'gauss' },
    { key: 'warm', type: 'range', label: 'Inloopiteraties', min: 10, max: 20000, step: 1, int: true, log: true },
    { key: 'samples', type: 'range', label: 'Punten per kolom', min: 100, max: 50000, step: 1, int: true, log: true },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('seq') },
    { key: 'gamma', type: 'range', label: 'Gamma', min: 0.2, max: 2, step: 0.01 },
    { key: 'exposure', type: 'range', label: 'Belichting', min: 0.05, max: 50, step: 0.01, log: true },
    { key: 'showFeig', type: 'check', label: 'Splitsingspunten markeren (logistisch)' },
    { key: 'showLyap', type: 'check', label: 'Lyapunov-exponent eronder tonen' },
    { type: 'head', label: 'Webdiagram' },
    { type: 'slot', key: 'cob' },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const x = cv.getContext('2d');
    const slot = ctx.slot('cob'); slot.innerHTML = `<canvas class="insp" width="560" height="560"></canvas><p class="note" id="cob-ro"></p>`;
    const cc = slot.querySelector('canvas'), cx = cc.getContext('2d'), cro = slot.querySelector('#cob-ro');
    let M = FX.MAPS[s.map], v = s.view || M.view.slice(), den, W, H, PH, LH, col = 0, pass = 0, lyap, rand = FX.rng(7), dirty = true;
    function size() {
      const r = ctx.size(1); W = r.w; H = r.h; cv.width = W; cv.height = H;
      LH = s.showLyap ? Math.round(H * 0.2) : 0; PH = H - LH;
      den = new FX.Density(W, PH); lyap = new Float32Array(W).fill(NaN); restart();
    }
    function restart() { dirty = true; den.clear(); col = 0; pass = 0; lyap.fill(NaN); s.view = v; }
    const rAt = px => v[0] + (px / W) * (v[1] - v[0]);
    function work(budget) {
      const t0 = performance.now(), f = M.f, df = M.df, a = s.alpha, per = Math.max(50, Math.min(s.samples, 4000));
      while (performance.now() - t0 < budget) {
        if (pass * per >= s.samples) return;
        const r = rAt(col + rand());
        let xx = M.x0 + (rand() - 0.5) * 0.02;
        if (pass === 0) for (let i = 0; i < s.warm; i++) xx = f(r, xx, a);
        else for (let i = 0; i < 64; i++) xx = f(r, xx, a);
        let ls = 0;
        const n = den.n, yr = PH / (v[3] - v[2]);
        for (let i = 0; i < per; i++) {
          xx = f(r, xx, a);
          if (pass === 0) ls += Math.log(Math.abs(df(r, xx, a)) + 1e-300);
          const py = Math.floor((v[3] - xx) * yr);
          if (py >= 0 && py < PH) n[py * W + col]++;
        }
        if (pass === 0) lyap[col] = ls / per;
        col++; if (col >= W) { col = 0; pass++; }
      }
    }
    const FEIG = [3, 3.449489742783178, 3.544090359551, 3.564407266095, 3.568759419544, 3.569691609801, 3.569891259378, 3.569945672];
    function draw() {
      den.render(x, { palette: s.pal, gamma: s.gamma, exposure: s.exposure, bg: [7, 8, 11] });
      const d = ctx.dpr();
      if (s.showFeig && s.map === 'logistic') {
        x.strokeStyle = 'rgba(143,168,255,.6)'; x.setLineDash([4 * d, 4 * d]); x.lineWidth = d;
        x.fillStyle = '#8fa8ff'; x.font = `${12 * d}px system-ui`;
        FEIG.forEach((r, i) => { const px = (r - v[0]) / (v[1] - v[0]) * W; if (px < 0 || px > W) return; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, PH); x.stroke(); if (i < 4) x.fillText('r' + (i + 1), px + 3 * d, 14 * d); });
        x.setLineDash([]);
      }
      if (LH) {
        x.fillStyle = '#0b0c10'; x.fillRect(0, PH, W, LH);
        const y0 = PH + LH * 0.5, sc = LH * 0.4 / 1.0;
        x.strokeStyle = '#3a3f4b'; x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0); x.stroke();
        for (let i = 0; i < W; i++) { const l = lyap[i]; if (isNaN(l)) continue; const L = Math.max(-1, Math.min(1, l)); x.fillStyle = L > 0 ? '#ff6b5a' : '#4f8cff'; x.fillRect(i, Math.min(y0, y0 - L * sc), 1, Math.abs(L * sc) + 1); }
        x.fillStyle = '#9aa1ad'; x.font = `${11 * d}px system-ui`; x.fillText('λ > 0: chaos', 6 * d, PH + 14 * d); x.fillText('λ < 0: orde', 6 * d, H - 6 * d);
      }
    }
    function cobweb() {
      const w = cc.width, f = M.f, a = s.alpha, r = s.cobR, [, , y0, y1] = M.view;
      const S = q => (q - y0) / (y1 - y0) * w;
      cx.fillStyle = '#0b0c10'; cx.fillRect(0, 0, w, w);
      cx.strokeStyle = '#3a3f4b'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(0, w); cx.lineTo(w, 0); cx.stroke();
      cx.strokeStyle = '#e8e8e8'; cx.lineWidth = 3; cx.beginPath();
      for (let i = 0; i <= 200; i++) { const q = y0 + (y1 - y0) * i / 200; const y = f(r, q, a); i ? cx.lineTo(S(q), w - S(y)) : cx.moveTo(S(q), w - S(y)); } cx.stroke();
      let q = M.x0 + 0.013; cx.strokeStyle = 'rgba(143,168,255,.75)'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(S(q), w);
      for (let i = 0; i < 300; i++) { const y = f(r, q, a); cx.lineTo(S(q), w - S(y)); cx.lineTo(S(y), w - S(y)); q = y; if (!isFinite(q)) break; } cx.stroke();
      cro.textContent = `r = ${r.toFixed(5)} — klik in het diagram om een andere r te kiezen.`;
    }
    FX.panzoom(cv, {
      pan(dx, dy) { const d = ctx.dpr(), sx = (v[1] - v[0]) / W * d, sy = (v[3] - v[2]) / PH * d; v = [v[0] - dx * sx, v[1] - dx * sx, v[2] + dy * sy, v[3] + dy * sy]; restart(); },
      zoom(f, px, py) {
        const d = ctx.dpr(), rx = v[0] + px * d / W * (v[1] - v[0]), ry = v[3] - py * d / PH * (v[3] - v[2]);
        v = [rx - (rx - v[0]) / f, rx + (v[1] - rx) / f, ry - (ry - v[2]) / f, ry + (v[3] - ry) / f]; restart();
      },
      click(px) { s.cobR = rAt(px * ctx.dpr()); cobweb(); },
    });
    size(); cobweb();
    let drawn = 0, cost = 0;
    return {
      resize: size,
      param(k) {
        if (k === 'map') { M = FX.MAPS[s.map]; v = M.view.slice(); s.cobR = (v[0] + v[1]) / 2 + (v[1] - v[0]) * 0.3; cobweb(); }
        if (k === 'showLyap') { size(); return; }
        if (['pal', 'gamma', 'exposure', 'showFeig'].includes(k)) { dirty = true; return; }
        if (k === 'alpha') cobweb();
        restart();
      },
      action(a) {
        M = FX.MAPS[s.map];
        if (a === 'view') v = M.view.slice();
        if (a === 'win3') { s.map = 'logistic'; M = FX.MAPS.logistic; v = [3.82, 3.86, 0, 1]; ctx.sync(); }
        if (a === 'self') { s.map = 'logistic'; M = FX.MAPS.logistic; v = [3.8494, 3.8574, 0.43, 0.54]; ctx.sync(); }
        restart(); cobweb();
      },
      frame() {
        const per = Math.max(50, Math.min(s.samples, 4000)), was = pass * per >= s.samples, t0 = performance.now(); work(7);
        if (dirty || (!was && (pass * per >= s.samples || t0 - drawn > Math.max(50, 8 * cost)))) { const a = performance.now(); draw(); drawn = performance.now(); cost = drawn - a; dirty = false; }
        const done = Math.min(1, (pass * Math.min(s.samples, 4000) + col / W * Math.min(s.samples, 4000)) / s.samples);
        ctx.status(`${M.rl} ∈ [${FX.fmt(v[0])}, ${FX.fmt(v[1])}] · x ∈ [${FX.fmt(v[2])}, ${FX.fmt(v[3])}]${done < 1 ? ' · ' + Math.round(done * 100) + '%' : ''}`);
      },
      idle: () => !dirty && pass * Math.max(50, Math.min(s.samples, 4000)) >= s.samples,
      destroy() { }
    };
  }
});

/* ======================= Lyapunov-fractal ======================= */
FX.register({
  id: 'lyapunov', group: 'Van orde naar chaos', name: 'Lyapunov-fractal (Markus)',
  blurb: 'De logistische afbeelding, maar r wisselt volgens een patroon tussen twee waarden a en b. Geel is orde, blauw is chaos.',
  info: `<p>Elke pixel heeft twee waarden: a (horizontaal) en b (verticaal). We herhalen x ← rₙ·x(1−x), waarbij rₙ het patroon volgt, bijvoorbeeld "AB" = a, b, a, b, … Daarna meten we de <b>Lyapunov-exponent</b> λ = gemiddelde van ln|rₙ(1 − 2x)|.</p>
  <p>λ &lt; 0: de beweging zakt in een stabiel ritme (geel/goud, helderder naarmate het stabieler is). λ &gt; 0: chaos (blauw tot zwart). Met de gele "zwaluwen" op een zwarte achtergrond is dit beeld bekend geworden. Mario Markus bedacht het in 1990.</p>
  <p>Probeer andere patronen, zoals AABAB, BBBBBBAAAAAA of AABBAB, en kijk hoe de vormen veranderen.</p>`,
  defaults: { seq: 'AB', N: 600, warm: 200, x0: 0.5, contrast: 1, posCol: '#1d3d8c', negCol: '#f2c21b', res: 1, aa: 1 },
  params: [
    { type: 'buttons', items: [['view', 'Beeld resetten'], ['zircon', 'Zirkoonstad (BBBBBBAAAAAA)']] },
    { key: 'seq', type: 'text', label: 'Patroon (letters A en B)' },
    { key: 'N', type: 'range', label: 'Iteraties voor λ', min: 20, max: 5000, step: 1, int: true, log: true },
    { key: 'warm', type: 'range', label: 'Inloopiteraties', min: 0, max: 2000, step: 1, int: true },
    { key: 'x0', type: 'range', label: 'Startwaarde x₀', min: 0.01, max: 0.99, step: 0.001 },
    { key: 'contrast', type: 'range', label: 'Contrast', min: 0.1, max: 10, step: 0.01, log: true },
    { key: 'negCol', type: 'color', label: 'Kleur voor orde (λ < 0)' },
    { key: 'posCol', type: 'color', label: 'Kleur voor chaos (λ > 0)' },
    { key: 'aa', type: 'select', label: 'Anti-aliasing', options: [[1, 'Uit'], [2, '2×2 monsters'], [3, '3×3 monsters']] },
    { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.25, max: 2, step: 0.25 },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const gl = FX.gl.create(cv), prog = new FX.Prog(gl);
    const view = new FX.View2D(3.0, 3.0, Math.min(1, ctx.ch() / ctx.cw())); if (s._view) view.set(...s._view);
    const P = FX.gl.program(gl, FX.GLSL_HEAD + `
uniform float S[64]; uniform int L, N, warm, aa; uniform float x0, contrast; uniform vec3 pc, nc; uniform vec4 view;
out vec4 o;
vec3 lyap(vec2 ab){
  if(ab.x<=0.||ab.y<=0.||ab.x>4.||ab.y>4.) return vec3(.03);
  float x=x0; int k=0;
  for(int i=0;i<warm;i++){ float r=S[k]>.5?ab.y:ab.x; x=r*x*(1.-x); k++; if(k>=L) k=0; }
  float sum=0.;
  for(int i=0;i<N;i++){ float r=S[k]>.5?ab.y:ab.x; x=r*x*(1.-x); sum+=log(abs(r*(1.-2.*x))+1e-30); k++; if(k>=L) k=0; }
  float l=sum/float(N);
  return l<0. ? nc*pow(clamp(-l*contrast,0.,1.),.6) : pc*(1.-clamp(l*contrast,0.,1.))*.9;
}
void main(){ vec3 acc=vec3(0.); vec2 dp=vec2(dFdx(uv.x),dFdy(uv.y))*2.*view.zw;
  for(int a=0;a<aa;a++) for(int b=0;b<aa;b++){ vec2 j=(vec2(a,b)+.5)/float(aa)-.5; acc+=lyap(view.xy+(uv*2.-1.)*view.zw+j*dp); }
  o=vec4(acc/float(aa*aa),1.); }`);
    let W, H;
    function size() { const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; prog.resize(W, H); }
    const changed = () => { s._view = [view.cx, view.cy, view.h]; prog.restart(); };
    FX.panzoom(cv, { pan(dx, dy) { view.pan(dx, dy, ctx.ch()); changed(); }, zoom(f, x, y) { view.zoom(f, x, y, ctx.cw(), ctx.ch()); changed(); } });
    size();
    const hex = c => [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16) / 255);
    return {
      resize: size,
      param(k) { if (k === 'res') { size(); return; } prog.restart(); },
      action(a) {
        if (a === 'view') { view.reset(); changed(); }
        if (a === 'zircon') { s.seq = 'BBBBBBAAAAAA'; view.set(2.95, 3.7, 0.3); ctx.sync(); changed(); }
      },
      frame(dt) {
        let q = (s.seq || 'AB').toUpperCase().replace(/[^AB]/g, '').slice(0, 64); if (!q) q = 'AB';
        const S = new Float32Array(64); [...q].forEach((c, i) => S[i] = c === 'B' ? 1 : 0);
        const v = view.vec(ctx.cw(), ctx.ch());
        prog.step(fb => P.use().set({ S, L: q.length, N: s.N | 0, warm: s.warm | 0, aa: fb === prog.prev ? 1 : +s.aa, x0: s.x0, contrast: s.contrast, pc: hex(s.posCol), nc: hex(s.negCol), view: v }).draw(fb));
        prog.show();
        const pr = prog.progress();
        ctx.status(`patroon ${q} · a ∈ [${FX.fmt(v[0] - v[2])}, ${FX.fmt(v[0] + v[2])}] · b ∈ [${FX.fmt(v[1] - v[3])}, ${FX.fmt(v[1] + v[3])}]${pr < 1 ? ' · rendert ' + Math.round(pr * 100) + '%' : ''}`);
      },
      idle: () => prog.done,
      destroy() { FX.gl.lose(gl); }
    };
  }
});
