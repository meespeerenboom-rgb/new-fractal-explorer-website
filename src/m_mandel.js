/* ======================= Mandelbrot: wiskunde (los van de pagina, ook testbaar in Node) =======================
   - referentiebaan in BigInt-vastekomma, opgeslagen als (mantisse, exponent) zodat ook piepkleine waarden kloppen
   - BLA-tabel (bilineaire benadering, Zhuoran 2021): sla tot duizenden iteraties in één keer over
   - kern van een mini-Mandelbrot vinden met de methode van Newton, plus een schatting van zijn grootte */
FX.MB = {
  EPS: Math.pow(2, -24),
  /* b/2^prec als [m, e] met waarde m·2^e en 0.5 ≤ |m| < 1 */
  bexp(b, prec, SH) {
    if (b === 0n) return [0, -9999];
    const neg = b < 0n; if (neg) b = -b;
    let a = Number(b >> SH), e0 = -60;
    if (a < 1048576) { const L = b.toString(16).length * 4, s = Math.max(0, L - 64); a = Number(b >> BigInt(s)); e0 = s - prec; }
    const e = Math.floor(Math.log2(a)) + 1;
    return [(neg ? -a : a) / Math.pow(2, e), e + e0];
  },
  /* referentiebaan als generator; levert {data (RGBA32F: mx,my,e,0), zr, zi (double), len, period} */
  * reference(cx, cy, prec, N, useDouble) {
    const W = 4096, rows = Math.ceil((N + 2) / W);
    const data = new Float32Array(W * rows * 4), zr = new Float64Array(N + 2), zi = new Float64Array(N + 2);
    let n = 0, minA = Infinity, period = 0;
    const put = (n, mx, ex, my, ey) => {
      const E = Math.max(ex, ey);
      const a = mx * Math.pow(2, ex - E), b = my * Math.pow(2, ey - E);
      data[4 * n] = a; data[4 * n + 1] = b; data[4 * n + 2] = E;
      zr[n] = a * Math.pow(2, E); zi[n] = b * Math.pow(2, E);
    };
    if (useDouble) {
      const cr = FX.Big.toNum(cx, prec), ci = FX.Big.toNum(cy, prec); let x = 0, y = 0;
      for (; n <= N; n++) {
        const ax = Math.abs(x), ay = Math.abs(y);
        const ex = ax ? Math.floor(Math.log2(ax)) + 1 : -9999, ey = ay ? Math.floor(Math.log2(ay)) + 1 : -9999;
        put(n, ax ? x / Math.pow(2, ex) : 0, ex, ay ? y / Math.pow(2, ey) : 0, ey);
        const r = x * x + y * y;
        if (n > 0 && r < minA) { minA = r; period = n; }
        if (r > 1e6) { n++; break; }
        const t = x * x - y * y + cr; y = 2 * x * y + ci; x = t;
        if ((n & 8191) === 8191) yield n / N;
      }
    } else {
      const p = BigInt(prec), p1 = p - 1n, SH = BigInt(prec - 60); let x = 0n, y = 0n;
      for (; n <= N; n++) {
        const [mx, ex] = this.bexp(x, prec, SH), [my, ey] = this.bexp(y, prec, SH);
        put(n, mx, ex, my, ey);
        const r = zr[n] * zr[n] + zi[n] * zi[n];
        if (n > 0 && r < minA) { minA = r; period = n; }
        if (r > 1e6) { n++; break; }
        const t = ((x + y) * (x - y)) >> p; y = ((x * y) >> p1) + cy; x = t + cx;
        if ((n & 1023) === 1023) yield n / N;
      }
    }
    return { data, zr, zi, len: Math.min(n, N + 1), rows, period };
  },
  /* BLA-tabel. cmax = grootste |dc| in het beeld. Niveau j, blok b: stappen m = b·2^j + 1 … (b+1)·2^j */
  bla(ref, cmax) {
    const { zr, zi, len } = ref, W = 4096;
    const cnt = [], off = []; let c0 = Math.max(0, len - 2), tot = 0;
    for (let j = 0; j < 32 && c0 >= 1; j++) { cnt.push(c0); off.push(tot); tot += c0; c0 = c0 >> 1; }
    const rows = Math.max(1, Math.ceil(tot / W));
    const AB = new Float32Array(W * rows * 4), LR = new Float32Array(W * rows).fill(-1e30);
    const Ar = new Float64Array(tot), Ai = new Float64Array(tot), Br = new Float64Array(tot), Bi = new Float64Array(tot), R = new Float64Array(tot);
    const BIG = Math.pow(2, 60), eps = this.EPS;
    for (let k = 0; k < cnt[0] || 0; k++) {
      const m = k + 1, a = Math.hypot(zr[m], zi[m]);
      Ar[k] = 2 * zr[m]; Ai[k] = 2 * zi[m]; Br[k] = 1; Bi[k] = 0; R[k] = eps * a;
    }
    for (let j = 1; j < cnt.length; j++) {
      for (let b = 0; b < cnt[j]; b++) {
        const x = off[j - 1] + 2 * b, y = x + 1, o = off[j] + b;
        const ar = Ar[y] * Ar[x] - Ai[y] * Ai[x], ai = Ar[y] * Ai[x] + Ai[y] * Ar[x];
        const br = Ar[y] * Br[x] - Ai[y] * Bi[x] + Br[y], bi = Ar[y] * Bi[x] + Ai[y] * Br[x] + Bi[y];
        const ax = Math.hypot(Ar[x], Ai[x]), bx = Math.hypot(Br[x], Bi[x]);
        let r = Math.min(R[x], Math.max(0, (R[y] - bx * cmax) / ax));
        const big = !(Math.hypot(ar, ai) < BIG && Math.hypot(br, bi) < BIG);
        Ar[o] = big ? 0 : ar; Ai[o] = big ? 0 : ai; Br[o] = big ? 0 : br; Bi[o] = big ? 0 : bi; R[o] = big || !(r > 0) ? 0 : r;
      }
    }
    for (let k = 0; k < tot; k++) {
      AB[4 * k] = Ar[k]; AB[4 * k + 1] = Ai[k]; AB[4 * k + 2] = Br[k]; AB[4 * k + 3] = Bi[k];
      LR[k] = R[k] > 0 ? Math.log2(R[k]) : -1e30;
    }
    return { AB, LR, rows, cnt, off, levels: cnt.length };
  },
  /* periode van het "atoomdomein" van c: laatste n waarop |z_n| een nieuw minimum bereikte */
  * period(cx, cy, prec, N) {
    const r = yield* this.reference(cx, cy, prec, N, prec <= 64);
    return r.period;
  },
  /* kern van de mini-Mandelbrot met periode p bij c (Newton in BigInt) + grootte */
  * nucleus(cx, cy, prec, p) {
    const P = BigInt(prec), P1 = P - 1n, ONE = 1n << P;
    let cr = cx, ci = cy, ok = false;
    for (let it = 0; it < 64; it++) {
      let x = 0n, y = 0n, dr = 0n, di = 0n;
      for (let n = 0; n < p; n++) {
        const ndr = ((x * dr - y * di) >> P1) + ONE, ndi = (x * di + y * dr) >> P1;
        const t = ((x + y) * (x - y)) >> P; y = ((x * y) >> P1) + ci; x = t + cr; dr = ndr; di = ndi;
        if ((n & 511) === 511) yield it / 64;
      }
      const den = (dr * dr + di * di) >> P;
      if (den === 0n) return null;
      const sr = (x * dr + y * di) / den, si = (y * dr - x * di) / den;
      cr -= sr; ci -= si;
      const st = Math.abs(FX.Big.toNum(sr, prec)) + Math.abs(FX.Big.toNum(si, prec));
      if (st < Math.pow(2, -(prec - 24))) { ok = true; break; }
      if (!isFinite(st)) return null;
    }
    if (!ok) return null;
    /* grootte: z=0, l=1, b=1; voor n=1..p-1: z←z²+c, l←2zl, b←b+1/l; grootte = 1/(b·l²) */
    let x = 0n, y = 0n, lr = 1, li = 0, br = 1, bi = 0;
    for (let n = 1; n < p; n++) {
      const t = ((x + y) * (x - y)) >> P; y = ((x * y) >> P1) + ci; x = t + cr;
      const zx = FX.Big.toNum(x, prec), zy = FX.Big.toNum(y, prec);
      const nr = 2 * (zx * lr - zy * li), ni = 2 * (zx * li + zy * lr); lr = nr; li = ni;
      const q = lr * lr + li * li; br += lr / q; bi -= li / q;
      if ((n & 511) === 511) yield 1;
    }
    const l2r = lr * lr - li * li, l2i = 2 * lr * li, dr = br * l2r - bi * l2i, di = br * l2i + bi * l2r;
    const size = 1 / Math.hypot(dr, di);
    return { cr, ci, size: isFinite(size) ? size : 0, angle: -Math.atan2(di, dr) };
  },
};

/* ======================= Mandelbrot-module ======================= */
FX.register({
  id: 'mandelbrot', group: 'Complexe fractals', name: 'Mandelbrot (diepe zoom)',
  blurb: 'De bekendste fractal, nu tot 10³⁰⁰ keer inzoomen. Beweeg de muis om de baan van een punt te zien. Druk op "Zoek mini-Mandelbrot" en laat je automatisch naar binnen zoomen.',
  info: `<p>Neem een complex getal <i>c</i> en reken steeds z ← z² + c, beginnend bij z = 0. Blijft z begrensd, dan hoort c bij de Mandelbrotverzameling (zwart). Ontsnapt z (|z| > 2), dan bepaalt de snelheid van ontsnappen de kleur.</p>
  <p><b>Zie het zelf gebeuren.</b> Beweeg de muis over het beeld: de witte lijn is de baan z₀, z₁, z₂, … van dat punt. Binnen de grote hartvorm valt de baan naar één punt, in de grote cirkel links springt ze tussen twee punten, in de knoppen erboven tussen drie, enzovoort. Met <b>Zie de verzameling ontstaan</b> loopt het aantal stappen op van 1: eerst een cirkel, dan een ovaal, een peer, en steeds meer details.</p>
  <p><b>Zo werkt de diepe zoom.</b> Een grafische kaart rekent met ongeveer 7 cijfers. Daarom rekent de computer één <i>referentiebaan</i> Zₙ met BigInt-getallen (tot meer dan duizend bits). Voor elke pixel volgt de GPU alleen het kleine verschil δ: δ ← 2Zₙδ + δ² + δc. Wordt |Z + δ| kleiner dan |δ|, dan begint de pixel opnieuw vooraan de referentiebaan (<i>rebasing</i>, de methode van Zhuoran). Zo ontstaan er geen glitches.</p>
  <p><b>Waarom dieper en sneller.</b> Onder 10⁻³⁸ zijn de verschillen te klein voor een gewoon 32-bit getal. Daarom krijgt δ een eigen exponent (een "floatexp"). Daarnaast slaat <b>BLA</b> (bilineaire benadering) hele blokken iteraties in één keer over: zolang δ klein is, geldt δ ← A·δ + B·δc, en A en B voor 2, 4, 8, … stappen staan klaar in een tabel. Dat scheelt bij diepe zooms vaak een factor 10 tot 1000.</p>
  <p><b>Mini-Mandelbrots.</b> Overal aan de rand liggen kleine kopieën. "Zoek mini-Mandelbrot" bepaalt de periode p van het dichtstbijzijnde exemplaar (via het atoomdomein) en vindt met de methode van Newton zijn exacte kern, tot op honderden cijfers. Daarna zoomt "Automatisch inzoomen" er vloeiend naartoe.</p>
  <p><b>Kleurmethodes.</b> <i>Glad</i> gebruikt ν = n + 1 − log₂(ln|z|). <i>Banden</i> laat de echte gehele stappen zien. <i>Binaire ontbinding</i> kleurt op het teken van Im z en laat de "ontsnappingsrichtingen" zien. <i>Veldlijnen</i> volgt de hoek van z, als de lijnen van een elektrisch veld. <i>Streepgemiddelde</i> middelt sin(k·arg z) over de baan. <i>Baanval</i> kleurt op hoe dicht de baan bij een punt of kruis komt. <i>Lijntekening</i> gebruikt alleen de afstandsschatting.</p>
  <p>Bediening: scrollen of knijpen = zoomen, slepen = verschuiven, dubbelklik = ×4 inzoomen.</p>`,
  defaults: { ...FX.colorDefaults, maxIter: 1000, autoIter: true, method: 'smooth', shading: 'none', lightAng: 45, stripeD: 5, trap: 'point', trapX: 0, trapY: 0, aa: 1, res: 1, bla: true, showOrbit: true, juliaPrev: false, zoomSpeed: 1.5, cx: '-0.5', cy: '0', h: 1.25, goRe: '', goIm: '', goZoom: '', growSpeed: 2 },
  params: [
    { type: 'buttons', items: [['view', 'Beeld resetten'], ['out', 'Uitzoomen ×4'], ['in', 'Inzoomen ×4']] },
    { type: 'head', label: 'Verkennen' },
    { key: 'preset', type: 'select', label: 'Ga naar', options: [['', 'Kies een plek…'], ['sea', 'Zeepaardjesvallei'], ['ele', 'Olifantenvallei'], ['mini', 'Mini-Mandelbrot op de reële as'], ['mis', 'Misiurewicz-punt c = i'], ['feig', 'Feigenbaum-punt (10⁻¹⁰)'], ['deep', 'Diepe spiraal (10⁻¹²)'], ['deeper', 'Nog dieper (10⁻²⁴)'], ['d33', 'Mini-Mandelbrot van periode 16.014 (10⁻³³)'], ['d45', 'Mini-Mandelbrot van periode 144.126 (10⁻⁴⁵)'], ['i100', 'Spiraal bij c = i op 10⁻¹⁰⁰'], ['i250', 'Spiraal bij c = i op 10⁻²⁵⁰'], ['tip150', 'Punt c = −2 op 10⁻¹⁵⁰']] },
    { type: 'buttons', items: [['mini', 'Zoek mini-Mandelbrot'], ['auto', 'Automatisch inzoomen'], ['grow', 'Zie de verzameling ontstaan']] },
    { key: 'zoomSpeed', type: 'range', label: 'Snelheid van automatisch zoomen', min: 1.05, max: 4, step: 0.01, log: true },
    { key: 'showOrbit', type: 'check', label: 'Baan onder de muis tonen' },
    { key: 'juliaPrev', type: 'check', label: 'Julia-verzameling onder de muis tonen' },
    { type: 'slot', key: 'orbit' },
    { type: 'head', label: 'Iteraties' },
    { key: 'maxIter', type: 'range', label: 'Maximum aantal iteraties', min: 20, max: 1000000, step: 1, int: true, log: true },
    { key: 'autoIter', type: 'check', label: 'Automatisch verhogen bij inzoomen' },
    { key: 'bla', type: 'check', label: 'BLA: iteraties overslaan (veel sneller)' },
    { type: 'head', label: 'Kleurmethode' },
    { key: 'method', type: 'select', label: 'Methode', options: [['smooth', 'Glad (ontsnappingstijd)'], ['bands', 'Banden (gehele stappen)'], ['binary', 'Binaire ontbinding'], ['field', 'Veldlijnen (hoek van z)'], ['stripe', 'Streepgemiddelde'], ['trap', 'Baanval (orbit trap)'], ['line', 'Lijntekening (afstand)']] },
    { key: 'stripeD', type: 'range', label: 'Aantal strepen k', min: 1, max: 20, step: 1, int: true, show: s => s.method === 'stripe' },
    { key: 'trap', type: 'select', label: 'Soort val', options: [['point', 'Punt'], ['cross', 'Kruis (de assen)'], ['circle', 'Cirkel |z| = 1']], show: s => s.method === 'trap' },
    { key: 'trapX', type: 'range', label: 'Val: x', min: -2, max: 2, step: 0.001, show: s => s.method === 'trap' && s.trap === 'point' },
    { key: 'trapY', type: 'range', label: 'Val: y', min: -2, max: 2, step: 0.001, show: s => s.method === 'trap' && s.trap === 'point' },
    ...FX.colorParams.slice(1),
    { key: 'shading', type: 'select', label: 'Belichting', options: [['none', 'Geen'], ['de', 'Afstandsschatting (scherpe randen)'], ['relief', 'Reliëf (3D-licht)']] },
    { key: 'lightAng', type: 'range', label: 'Lichtrichting (°)', min: 0, max: 360, step: 1, show: s => s.shading === 'relief' },
    { type: 'head', label: 'Kwaliteit' },
    { key: 'aa', type: 'select', label: 'Anti-aliasing', options: [[1, 'Uit'], [2, '2×2 monsters'], [3, '3×3 monsters']] },
    { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.25, max: 2, step: 0.25 },
    { type: 'head', label: 'Coördinaten' },
    { key: 'goRe', type: 'text', label: 'Reëel deel' },
    { key: 'goIm', type: 'text', label: 'Imaginair deel' },
    { key: 'goZoom', type: 'text', label: 'Halve hoogte van het beeld (bv. 1e-50)' },
    { type: 'buttons', items: [['go', 'Ga naar deze coördinaat'], ['copy', 'Kopieer huidige coördinaat']] },
  ],
  create(ctx) {
    const s = ctx.s, el = ctx.el, B = FX.Big, MB = FX.MB;
    const cv = document.createElement('canvas'), ov = document.createElement('canvas'); ov.className = 'overlay'; el.append(cv, ov);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    const P = FX.gl.program(gl, FX.GLSL_HEAD + FX.COLOR_GLSL + `
uniform highp sampler2D ref, blaA, blaR;
uniform int refLen, maxIter, shading, aa, method, needDer, useBla, blaL, trapT;
uniform int blaOff[32], blaCnt[32];
uniform float sExp, hs, halfH, stripeD, bail;
uniform vec2 off, asp, light, trapP;
out vec4 o;
ivec2 tc(int n){ return ivec2(n & 4095, n >> 12); }
float mx2(vec2 v){ return max(abs(v.x), abs(v.y)); }
float trapD(vec2 z){ return trapT==0 ? length(z-trapP) : trapT==1 ? min(abs(z.x),abs(z.y)) : abs(length(z)-1.); }
vec3 shade1(vec2 d){
  bool sc = sExp < -60.;
  vec2 w = vec2(0.), dc = d*exp2(sExp), u = vec2(0.), z = vec2(0.);
  float k = sExp, kq = sExp, r2 = 0., st = 0., stPrev = 0., trp = 1e20;
  int n = 0, i = 0, stN = 0; bool esc = false;
  for(int g=0; g<4000000; g++){
    if(i >= maxIter) break;
    vec4 t = texelFetch(ref, tc(n), 0); vec2 Z = t.xy*exp2(t.z);
    if(sc){
      z = Z; r2 = dot(Z,Z);
      if(r2 > bail){ esc = true; break; }
      if(n > 0 && t.z - k < 24.){ vec2 zk = t.xy*exp2(t.z-k) + w; if(dot(zk,zk) < dot(w,w)){ w = zk; n = 0; Z = vec2(0.); } }
    } else {
      z = Z + w; r2 = dot(z,z);
      if(r2 > bail){ esc = true; break; }
      if(r2 < dot(w,w) || n >= refLen-1){ w = z; n = 0; Z = vec2(0.); }
    }
    /* BLA: sla 2^j stappen over zolang |δ| klein genoeg is */
    if(useBla==1 && n > 0){
      float lw = log2(mx2(w)) + .5 + (sc ? k : 0.);
      int m = n-1, best = -1, jb = 0;
      for(int j=0; j<32; j++){
        if(j >= blaL) break;
        if(j > 0 && (m & ((1<<j)-1)) != 0) break;
        int b = m >> j; if(b >= blaCnt[j]) break;
        int idx = blaOff[j] + b;
        if(lw < texelFetch(blaR, tc(idx), 0).x){ best = idx; jb = j; } else break;
      }
      if(best >= 0){
        vec4 AB = texelFetch(blaA, tc(best), 0);
        w = cm(AB.xy, w) + cm(AB.zw, sc ? d*exp2(sExp-k) : dc);
        if(needDer==1) u = cm(AB.xy, u) + AB.zw*exp2(sExp-kq);
        int L = 1 << jb; n += L; i += L;
        if(sc){ float m2 = mx2(w); if(m2 > 1048576. || (m2 < 1e-6 && m2 > 0.)){ float e = floor(log2(m2)); w *= exp2(-e); k += e; } if(k > -60.){ sc = false; w *= exp2(k); } }
        if(needDer==1){ float m3 = mx2(u); if(m3 > 1e18){ float e = floor(log2(m3)); u *= exp2(-e); kq += e; } }
        continue;
      }
    }
    if(needDer==1) u = 2.*cm(z,u) + vec2(exp2(sExp-kq), 0.);
    if(sc){
      w = 2.*cm(Z,w) + cm(w,w)*exp2(k) + d*exp2(sExp-k);
      float m2 = mx2(w); if(m2 > 1048576. || (m2 < 1e-6 && m2 > 0.)){ float e = floor(log2(m2)); w *= exp2(-e); k += e; }
      if(k > -60.){ sc = false; w *= exp2(k); }
    } else {
      w = 2.*cm(Z,w) + cm(w,w) + dc;
    }
    n++; i++;
    if(method==4){ stPrev = st; st += .5+.5*sin(stripeD*atan(z.y,z.x)); stN++; }
    else if(method==5) trp = min(trp, trapD(z));
    if(needDer==1){ float m3 = mx2(u); if(m3 > 1e18){ float e = floor(log2(m3)); u *= exp2(-e); kq += e; } }
  }
  if(!esc){ if(method==5) return palc(-log(trp+1e-9)*3.)*.35; return inCol; }
  float lz = .5*log(r2), nu = float(i) + 1. - log2(lz/log(2.)) ;
  float frac = fract(nu);
  vec3 c;
  if(method==1){ c = palc(floor(float(i))); }
  else if(method==2){ c = palc(nu); if(z.y < 0.) c *= .25; }
  else if(method==3){ float a = atan(z.y,z.x); c = palc(nu)*(.55+.45*cos(a*16.)); }
  else if(method==4){ float sa = stN > 1 ? st/float(stN) : .5, sb = stN > 2 ? stPrev/float(stN-1) : sa; float v = mix(sa, sb, 1.-frac); c = texture(pal, vec2(v*dens*1.5+offs, .5)).rgb*(.35+.65*v); }
  else if(method==5){ c = palc(-log(trp+1e-9)*3.); }
  else c = palc(nu);
  if(needDer==1){
    float lde = log2(sqrt(r2)*lz) + log2(halfH/hs) - log2(mx2(u)) - kq;
    if(method==6){ float de = exp2(clamp(lde, -20., 20.)); return mix(vec3(0.02), vec3(.97,.96,.93), clamp(de*.9, 0., 1.)); }
    if(shading==1){ float de = exp2(clamp(lde, -20., 20.)); c *= clamp(pow(de*1.5, .45), 0., 1.); }
    else if(shading==2){ vec2 q = cdiv(z, u); q /= length(q); float tt = (dot(q, light) + 1.5)/2.5; c *= clamp(tt, 0., 1.)*1.25; }
  }
  return c;
}
void main(){
  vec3 acc = vec3(0.);
  vec2 dp = vec2(dFdx(uv.x), dFdy(uv.y))*2.*asp*hs;
  for(int a=0; a<aa; a++) for(int b=0; b<aa; b++){
    vec2 j = (vec2(a,b)+.5)/float(aa)-.5;
    acc += shade1((uv*2.-1.)*asp*hs + j*dp + off);
  }
  o = vec4(acc/float(aa*aa), 1.);
}`);
    /* samenstellen: klaar gerenderde banen + voorvertoning, of het vorige beeld vervormd naar het nieuwe kader */
    const COMP = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D F, Pv, Old; uniform float done; uniform int mode; uniform vec2 wsc, wof;
out vec4 o;
void main(){
  if(mode==2 && gl_FragCoord.y < done){ o = texture(F, uv); return; }
  if(mode>=1){ o = texture(Pv, uv); return; }
  vec2 q = ((uv*2.-1.)*wsc + wof)*.5+.5;
  o = (q.x<0.||q.y<0.||q.x>1.||q.y>1.) ? vec4(.04,.045,.06,1.) : texture(Old, q);
}`);
    const COPY = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D T; out vec4 o; void main(){ o = texture(T, uv); }`);
    const JUL = FX.gl.program(gl, FX.ESC_GLSL);

    let prec = 64, cx, cy, h = s.h, palTex = null, palKey = '', W, H;
    /* referentie */
    let ref = null, refTex = null, refInfo = null, job = null, refPrec = 0, refN = 0, refCx = 0n, refCy = 0n;
    let blaTexA = null, blaTexR = null, blaInfo = null, blaH = 0;
    /* progressief renderen */
    const pace = new FX.Pace(gl); let full = null, prev = null, oldA = null, oldB = null, rowsDone = 0, prevReady = false, oldValid = false;
    let oldView = null, curView = null;
    /* animaties */
    let perHint = 0, autoZ = false, grow = null, finder = null, hoverC = null, hoverPx = null, statusExtra = '';

    const needPrec = hh => 64 * Math.ceil((-Math.log2(hh) + 72) / 64);
    const setPrec = () => { const np = Math.max(64, needPrec(h)); if (np > prec) { cx = B.reprec(cx, prec, np); cy = B.reprec(cy, prec, np); prec = np; } };
    const setCenterDec = (re, im) => { prec = Math.max(64, needPrec(h)); cx = B.fromDec(re, prec) ?? 0n; cy = B.fromDec(im, prec) ?? 0n; };
    setCenterDec(s.cx, s.cy);
    const save = () => { const dg = Math.min(Math.ceil(-Math.log10(h)) + 8, Math.ceil(prec * 0.302)); s.cx = B.toDec(cx, prec, dg); s.cy = B.toDec(cy, prec, dg); s.h = h; };
    const iters = () => {
      if (grow) return grow.n;
      const d = Math.max(0, Math.log10(1.5 / h));
      return s.autoIter ? Math.max(s.maxIter | 0, Math.min(1000000, Math.max(Math.round(500 * Math.pow(1 + d, 1.6)), perHint * 8))) : s.maxIter | 0;
    };
    const sExpOf = hh => Math.floor(Math.log2(hh));

    function texUpload(old, w, rowsN, internal, format, data) {
      if (old) gl.deleteTexture(old);
      return FX.gl.tex(gl, w, rowsN, { internal, format, data });
    }
    /* referentie (her)gebruiken of opnieuw beginnen */
    function ensureRef() {
      const N = iters(), np = Math.max(64, needPrec(h));
      if (job) return false;
      if (ref) {
        const se = sExpOf(h), S = Math.pow(2, se);
        const ox = B.toNum(B.reprec(cx, prec, refPrec) - refCx, refPrec + se), oy = B.toNum(B.reprec(cy, prec, refPrec) - refCy, refPrec + se);
        const inView = Math.abs(ox) < 1.2 * (h / S) * ctx.cw() / ctx.ch() && Math.abs(oy) < 1.2 * (h / S);
        const longEnough = refN >= N || ref.len - 1 < refN;
        if (refPrec >= np && inView && longEnough) return true;
      }
      refPrec = np; refN = N; refCx = B.reprec(cx, prec, np); refCy = B.reprec(cy, prec, np);
      const a = [refCx, refCy, refPrec, N, h > 1e-13 && np <= 128];
      if (mw) { job = { prog: 0 }; call('ref', a, gotRef, p => { if (job) job.prog = p; }); } else job = { gen: MB.reference(...a) };
      return false;
    }
    /* zwaar BigInt-werk op een aparte thread; zonder Workers in hapjes op de pagina */
    const mw = FX.thread(['Big', 'MB'], FX.mandelWorker), calls = new Map(); let callId = 0, blaBusy = false;
    if (mw) mw.onmessage = e => { const m = e.data, c = calls.get(m.id); ctx.wake(); if (!c) return; if ('prog' in m) { c.prog && c.prog(m.prog); return; } calls.delete(m.id); c.done(m.v); };
    const call = (op, a, done, prog) => { calls.set(++callId, { done, prog }); mw.postMessage({ id: callId, op, a }); };
    function* far(op, ...a) { if (!mw) return yield* MB[op](...a); const r = {}; call(op, a, v => { r.ok = 1; r.v = v; }); while (!r.ok) yield 'wacht'; return r.v; }
    function gotRef(v) {
      ref = v; job = null;
      if (ref.len - 1 >= refN && ref.period > 1 && ref.period * 8 > perHint) perHint = Math.min(125000, ref.period);
      refTex = texUpload(refTex, 4096, ref.rows, gl.RGBA32F, gl.RGBA, ref.data); ref.data = null;
      blaH = 0;
    }
    function runJob(budget) {
      if (!job || !job.gen) return false;
      const t = performance.now();
      while (performance.now() - t < budget) { const r = job.gen.next(); if (r.done) { gotRef(r.value); return true; } job.prog = r.value; }
      return false;
    }
    function ensureBla() {
      if (!s.bla || !ref) return true;
      if (blaH && h <= blaH && h > blaH / 8 && blaInfo) return true;
      if (blaBusy) return false;
      const se = sExpOf(h), S = Math.pow(2, se);
      const ox = B.toNum(B.reprec(cx, prec, refPrec) - refCx, refPrec + se), oy = B.toNum(B.reprec(cy, prec, refPrec) - refCy, refPrec + se);
      const ar = ctx.cw() / ctx.ch(), cmax = (2.6 * Math.hypot(ar, 1) * h / S + Math.hypot(ox, oy)) * S;
      const forRef = ref, H0 = h, use = v => { blaBusy = false; if (ref !== forRef) return; blaInfo = v; blaH = H0 * 2;
      blaTexA = texUpload(blaTexA, 4096, blaInfo.rows, gl.RGBA32F, gl.RGBA, blaInfo.AB);
      blaTexR = texUpload(blaTexR, 4096, blaInfo.rows, gl.R32F, gl.RED, blaInfo.LR); };
      if (mw) { blaBusy = true; call('bla', [cmax], use); return false; }
      use(MB.bla(ref, cmax)); return true;
    }

    function size() {
      const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; ov.width = r.cw * r.dpr; ov.height = r.ch * r.dpr;
      for (const f of [full, oldA, oldB]) FX.gl.freeFB(gl, f);
      const o = { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
      full = FX.gl.fbo(gl, [FX.gl.tex(gl, W, H, o)], W, H);
      oldA = FX.gl.fbo(gl, [FX.gl.tex(gl, W, H, o)], W, H); oldB = FX.gl.fbo(gl, [FX.gl.tex(gl, W, H, o)], W, H);
      prev = pace.preview(W, H);
      oldValid = false; restart(false);
    }
    const viewNow = () => ({ cx, cy, prec, h });
    function compose(target, mode, wsc = [1, 1], wof = [0, 0]) {
      COMP.use().set({ F: full.texs[0], Pv: prev.texs[0], Old: oldA.texs[0], done: rowsDone, mode, wsc, wof }).draw(target);
    }
    /* beeld bewaren voordat we opnieuw beginnen, zodat we het vervormd kunnen tonen */
    function restart(keep = true) {
      if (keep && curView && (prevReady || oldValid)) {
        const m = prevReady ? 2 : 0;
        if (m === 0) { const [a, b] = warp(oldView, curView); compose(oldB, 0, a, b); } else compose(oldB, 2);
        const t = oldA; oldA = oldB; oldB = t; oldValid = true; oldView = curView;
      }
      rowsDone = 0; prevReady = false; curView = null;
    }
    /* van kader 'to' naar kader 'from': schaal en verschuiving in uv */
    function warp(from, to) {
      if (!from || !to) return [[1, 1], [0, 0]];
      const p = Math.max(from.prec, to.prec), ar = ctx.cw() / ctx.ch();
      const dx = B.toNum(B.reprec(to.cx, to.prec, p) - B.reprec(from.cx, from.prec, p), p) / from.h, dy = B.toNum(B.reprec(to.cy, to.prec, p) - B.reprec(from.cy, from.prec, p), p) / from.h;
      const k = to.h / from.h; return [[k, k], [dx / ar, dy]];
    }
    function changed() { save(); restart(); }

    function zoomAt(f, x, y) {
      const Wc = ctx.cw(), Hc = ctx.ch(), u0 = 2 * h / Hc;
      h = Math.min(4, Math.max(1e-300, h / f)); const u1 = 2 * h / Hc;
      setPrec();
      cx += B.fromNum((x - Wc / 2) * (u0 - u1), prec); cy -= B.fromNum((y - Hc / 2) * (u0 - u1), prec);
      changed();
    }
    const worldOf = (x, y) => { const u = 2 * h / ctx.ch(); return [B.toNum(cx, prec) + (x - ctx.cw() / 2) * u, B.toNum(cy, prec) - (y - ctx.ch() / 2) * u]; };
    let lastClick = 0;
    FX.panzoom(ov, {
      pan(dx, dy) { const u = 2 * h / ctx.ch(); cx -= B.fromNum(dx * u, prec); cy += B.fromNum(dy * u, prec); autoZ = false; changed(); },
      zoom(f, x, y) { autoZ = false; zoomAt(f, x, y); },
      click(x, y) { const t = performance.now(); if (t - lastClick < 350) zoomAt(4, x, y); lastClick = t; },
      hover(x, y) { hoverPx = [x, y]; hoverC = worldOf(x, y); drawOverlay(); },
    });
    ov.addEventListener('pointerleave', () => { hoverPx = null; drawOverlay(); });

    /* ---- baan onder de muis ---- */
    const oslot = ctx.slot('orbit');
    oslot.innerHTML = `<canvas class="insp" width="440" height="300"></canvas><p class="note" id="mb-ro">Beweeg de muis over het beeld.</p>`;
    const oc = oslot.querySelector('canvas'), ox2 = oc.getContext('2d'), oro = oslot.querySelector('#mb-ro');
    /* kleine Mandelbrot als achtergrond van de baanplot (één keer, op de CPU) */
    const bg = document.createElement('canvas'); bg.width = 440; bg.height = 300;
    (() => {
      const g = bg.getContext('2d'), im = g.createImageData(440, 300), sc = 2.6 / 300;
      for (let j = 0; j < 300; j++) for (let i = 0; i < 440; i++) {
        const cr = (i - 220) * sc * 1.0 - 0.6, ci = (150 - j) * sc; let x = 0, y = 0, n = 0;
        for (; n < 60 && x * x + y * y < 4; n++) { const t = x * x - y * y + cr; y = 2 * x * y + ci; x = t; }
        const v = n >= 60 ? 38 : 12 + n * 1.2, k = (j * 440 + i) * 4; im.data[k] = v * .8; im.data[k + 1] = v * .85; im.data[k + 2] = v * 1.1; im.data[k + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    })();
    function orbitOf(c, N = 400) {
      let x = 0, y = 0; const pts = [[0, 0]]; let esc = -1;
      for (let n = 1; n <= N; n++) { const t = x * x - y * y + c[0]; y = 2 * x * y + c[1]; x = t; pts.push([x, y]); if (x * x + y * y > 4) { esc = n; break; } }
      return { pts, esc };
    }
    function periodOf(c) {
      let x = 0, y = 0;
      for (let n = 0; n < 4000; n++) { const t = x * x - y * y + c[0]; y = 2 * x * y + c[1]; x = t; if (x * x + y * y > 4) return 0; }
      const x0 = x, y0 = y;
      for (let p = 1; p <= 64; p++) { const t = x * x - y * y + c[0]; y = 2 * x * y + c[1]; x = t; if (Math.hypot(x - x0, y - y0) < 1e-7) return p; }
      return -1;
    }
    function drawOrbitPanel() {
      ox2.drawImage(bg, 0, 0);
      const sc = 300 / 2.6, X = x => 220 + (x + 0.6) / 1.0 * sc, Y = y => 150 - y * sc;
      ox2.strokeStyle = 'rgba(255,255,255,.25)'; ox2.lineWidth = 1; ox2.beginPath(); ox2.arc(X(0), Y(0), 2 * sc, 0, 7); ox2.stroke();
      if (!hoverC) return;
      const { pts, esc } = orbitOf(hoverC, 300);
      ox2.strokeStyle = 'rgba(255,255,255,.85)'; ox2.lineWidth = 1.2; ox2.beginPath();
      pts.forEach((p, i) => { const a = X(Math.max(-9, Math.min(9, p[0]))), b = Y(Math.max(-9, Math.min(9, p[1]))); i ? ox2.lineTo(a, b) : ox2.moveTo(a, b); }); ox2.stroke();
      ox2.fillStyle = '#ffcc4d'; pts.slice(0, 60).forEach(p => { ox2.beginPath(); ox2.arc(X(p[0]), Y(p[1]), 2, 0, 7); ox2.fill(); });
      ox2.fillStyle = '#ff5a5a'; ox2.beginPath(); ox2.arc(X(hoverC[0]), Y(hoverC[1]), 4, 0, 7); ox2.fill();
      const per = esc < 0 ? periodOf(hoverC) : 0;
      oro.textContent = `c = ${FX.fmt(hoverC[0])} ${hoverC[1] < 0 ? '−' : '+'} ${FX.fmt(Math.abs(hoverC[1]))}i · ` + (esc >= 0 ? `ontsnapt na ${esc} stappen (|z| > 2): niet in de verzameling.` : per > 0 ? `blijft begrensd: de baan valt in een cyclus van periode ${per}.` : 'blijft begrensd (in de verzameling).');
    }
    function drawOverlay() {
      const x = ov.getContext('2d'), d = ctx.dpr(), Wc = ctx.cw(), Hc = ctx.ch(); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, Wc, Hc);
      if (s.showOrbit) drawOrbitPanel();
      if (!hoverPx || !hoverC) return;
      if (s.showOrbit && h > 1e-7) {
        const { pts } = orbitOf(hoverC, 200), u = 2 * h / Hc, ccx = B.toNum(cx, prec), ccy = B.toNum(cy, prec);
        const S = p => [(p[0] - ccx) / u + Wc / 2, -(p[1] - ccy) / u + Hc / 2];
        x.lineWidth = 1.3; x.strokeStyle = 'rgba(255,255,255,.8)'; x.beginPath();
        pts.forEach((p, i) => { const q = S(p); const qq = [Math.max(-1e4, Math.min(1e4, q[0])), Math.max(-1e4, Math.min(1e4, q[1]))]; i ? x.lineTo(...qq) : x.moveTo(...qq); }); x.stroke();
        x.fillStyle = '#ffcc4d'; pts.slice(1, 80).forEach(p => { const q = S(p); x.beginPath(); x.arc(q[0], q[1], 2.2, 0, 7); x.fill(); });
        x.strokeStyle = 'rgba(255,255,255,.25)'; const o0 = S([0, 0]); x.beginPath(); x.arc(o0[0], o0[1], 2 / u, 0, 7); x.stroke();
      }
    }

    /* ---- mini-Mandelbrot zoeken ---- */
    function* findMini() {
      const p0 = Math.max(prec, needPrec(h) + 64), Cx = B.reprec(cx, prec, p0), Cy = B.reprec(cy, prec, p0);
      statusExtra = ' · periode bepalen…';
      const per = yield* far('period', Cx, Cy, p0, Math.min(200000, Math.max(iters(), 2000)));
      if (!per) return 'Geen periode gevonden.';
      statusExtra = ` · kern van periode ${per} zoeken…`;
      let pr = p0, res = null;
      for (let tries = 0; tries < 3 && !res; tries++) { res = yield* far('nucleus', Cx << BigInt(pr - p0), Cy << BigInt(pr - p0), pr, per); if (!res) pr += 128; }
      if (!res || !(res.size > 0)) return h > .3 ? 'Zoom eerst in op de rand. Daarna zoekt deze knop daar een mini-Mandelbrot.' : `Geen mini gevonden (periode ${per}). Schuif of zoom een stukje en probeer opnieuw.`;
      const dist = Math.hypot(B.toNum(res.cr - (Cx << BigInt(pr - p0)), pr), B.toNum(res.ci - (Cy << BigInt(pr - p0)), pr));
      if (dist > 8 * h) return `De kern van periode ${per} ligt te ver weg; zoom eerst wat dichter naar een mini-Mandelbrot toe.`;
      /* bewaar de kern als doel; zoom zo dat de mini net in beeld past */
      const np = Math.max(pr, needPrec(res.size * 2) + 64);
      cx = B.reprec(res.cr, pr, np); cy = B.reprec(res.ci, pr, np); prec = np;
      target = res.size * 1.8; perHint = Math.min(125000, per);
      if (!autoZ) h = Math.max(target, Math.min(h, 4)); setPrec(); changed();
      return `Mini-Mandelbrot van periode ${per} gevonden, grootte ${res.size.toExponential(2)}. Druk op "Automatisch inzoomen" om erheen te gaan.`;
    }
    let target = 0;

    const presets = {
      sea: ['-0.7453', '0.1127', 0.0065], ele: ['0.2857', '0.0115', 0.0125], mini: ['-1.7548776662466927', '0', 0.0004],
      mis: ['0', '1', 0.02], feig: ['-1.4011551890920506004', '0', 1e-10],
      deep: ['-0.743643887037158704752191506114774', '0.131825904205311970493132056385139', 2e-12],
      deeper: ['-0.743643887037158704752191506114774', '0.131825904205311970493132056385139', 2e-24],
      d33: ['-0.74364388703715870475219150611477234432995829545907', '0.13182590420531197049313205638513570204655336574807', 1.0e-32],
      d45: ['-0.74364388703715870475219150611476496471152831554997212549933855', '0.1318259042053119704931320563851307614513859383288213002964167', 9e-45],
      i100: ['0', '1', 1e-100], i250: ['0', '1', 1e-250], tip150: ['-2', '0', 1e-150],
    };
    size();
    return {
      resize() { size(); drawOverlay(); },
      param(k) {
        if (k === 'res') { size(); return; }
        if (k === 'preset') { const p = presets[s.preset]; s.preset = ''; if (p) { perHint = 0; h = p[2]; setCenterDec(p[0], p[1]); autoZ = false; changed(); } ctx.sync(); return; }
        if (['goRe', 'goIm', 'goZoom', 'zoomSpeed', 'growSpeed'].includes(k)) return;
        if (k === 'showOrbit' || k === 'juliaPrev') { drawOverlay(); return; }
        if (k === 'bla') blaH = 0;
        restart(false);
      },
      action(a) {
        if (a === 'view') { perHint = 0; h = 1.25; setCenterDec('-0.5', '0'); autoZ = false; grow = null; changed(); }
        if (a === 'out') zoomAt(0.25, ctx.cw() / 2, ctx.ch() / 2);
        if (a === 'in') zoomAt(4, ctx.cw() / 2, ctx.ch() / 2);
        if (a === 'auto') {
          autoZ = !autoZ;
          if (autoZ && !(target > 0 && target < h)) target = 1e-300;
          ctx.toast(autoZ ? (target > 1e-300 ? `Zoomt naar de mini-Mandelbrot (doel ${target.toExponential(1)}).` : 'Zoomt naar het midden van het beeld. Klik nogmaals om te stoppen.') : 'Automatisch zoomen gestopt.');
        }
        if (a === 'mini') { finder = findMini(); autoZ = false; }
        if (a === 'grow') { grow = grow ? null : { n: 1, t: 0 }; restart(false); }
        if (a === 'go') {
          const z = parseFloat(s.goZoom); if (isFinite(z) && z > 0) h = Math.min(4, Math.max(1e-300, z));
          const p0 = Math.max(64, needPrec(h));
          const re = B.fromDec(s.goRe || '0', p0), im = B.fromDec(s.goIm || '0', p0);
          if (re === null || im === null) { ctx.toast('Dat is geen geldig getal.'); return; }
          prec = p0; cx = re; cy = im; autoZ = false; perHint = 0; changed();
        }
        if (a === 'copy') { save(); s.goRe = s.cx; s.goIm = s.cy; s.goZoom = h.toExponential(6); ctx.sync(); ctx.copy(`${s.cx} ${s.cy} ${s.goZoom}`); }
      },
      frame(dt) {
        if (finder) { const st = performance.now(); let r; while (performance.now() - st < 10) { r = finder.next(); if (r.done || r.value === 'wacht') break; } if (r && r.done) { finder = null; statusExtra = ''; ctx.toast(r.value); } }
        if (grow) { grow.t += dt * s.growSpeed; const n = Math.min(60, 1 + Math.floor(grow.t)); if (n !== grow.n) { grow.n = n; restart(false); } }
        if (autoZ && rowsDone >= H) {
          const f = Math.max(1.0001, s.zoomSpeed);
          if (h / f <= target) { h = target; autoZ = false; ctx.toast('Doel bereikt.'); } else h /= f;
          setPrec(); changed();
        }
        if (s.pal !== palKey) { palTex = FX.palTex(gl, 'cyc', s.pal, palTex); palKey = s.pal; }
        let ready = ensureRef();
        if (!ready && job) ready = runJob(oldValid ? 10 : 25) && ensureRef();
        ready = ready && ensureBla();
        const Wc = ctx.cw(), Hc = ctx.ch(), ar = Wc / Hc;
        if (!ready) {
          if (oldValid) { const [a, b] = warp(oldView, viewNow()); COMP.use().set({ Old: oldA.texs[0], mode: 0, wsc: a, wof: b, F: full.texs[0], Pv: prev.texs[0], done: 0 }).draw(null); }
          ctx.status(`referentiebaan berekenen in ${refPrec}-bit… ${Math.round((job?.prog || 0) * 100)}%${statusExtra}`);
          return;
        }
        const N = iters(), se = sExpOf(h), S = Math.pow(2, se);
        const offx = B.toNum(B.reprec(cx, prec, refPrec) - refCx, refPrec + se), offy = B.toNum(B.reprec(cy, prec, refPrec) - refCy, refPrec + se);
        const la = s.lightAng * Math.PI / 180, useB = s.bla && blaInfo;
        const needDer = s.shading !== 'none' || s.method === 'line';
        const uni = fb => ({
          ...FX.colorU(s, palTex), ref: refTex, refLen: ref.len, maxIter: N, sExp: se, hs: h / S, off: [offx, offy], asp: [ar, 1], halfH: fb.h / 2,
          shading: { none: 0, de: 1, relief: 2 }[s.shading], light: [Math.cos(la), Math.sin(la)], aa: fb === prev ? 1 : +s.aa,
          method: ['smooth', 'bands', 'binary', 'field', 'stripe', 'trap', 'line'].indexOf(s.method), stripeD: s.stripeD, trapT: ['point', 'cross', 'circle'].indexOf(s.trap), trapP: [s.trapX, s.trapY],
          needDer: needDer ? 1 : 0, bail: grow ? 4 : 1e6,
          useBla: useB ? 1 : 0, blaA: useB ? blaTexA : refTex, blaR: useB ? blaTexR : refTex, blaL: useB ? blaInfo.levels : 0,
          blaOff: useB ? pad32(blaInfo.off) : Z32, blaCnt: useB ? pad32(blaInfo.cnt) : Z32,
        });
        if (!curView) curView = viewNow();
        const go = pace.free();
        if (!prevReady) { if (go || !oldValid) { prev = pace.preview(W, H); P.use().set(uni(prev)).draw(prev); prevReady = true; pace.sent('voorbeeld'); } }
        else if (go && rowsDone < H && performance.now() >= FX.moving) {
          gl.enable(gl.SCISSOR_TEST); gl.scissor(0, rowsDone, W, pace.rows); P.use().set(uni(full)).draw(full); gl.disable(gl.SCISSOR_TEST); rowsDone += pace.rows; pace.sent('strook');
        }
        if (prevReady) compose(null, 2); else { const [a, b] = warp(oldView, viewNow()); compose(null, 0, a, b); } /* kaart nog bezig: het vorige beeld volgt alvast de hand */
        if (s.juliaPrev && hoverC) {
          const sz = Math.round(Math.min(240, Wc * 0.33) * W / Wc), X = W - sz - Math.round(12 * W / Wc), Y = Math.round(12 * W / Wc);
          gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, sz, sz);
          JUL.use().set({ ...FX.colorU(s, palTex), type: 0, maxIter: 300, aa: 1, power: 2, bail: 1e4, relax: 1, C: hoverC, newtonPoly: 0, smoothNewton: 0, view: [0, 0, 1.6, 1.6] });
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(X, Y, sz, sz); gl.bindVertexArray(gl.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.disable(gl.SCISSOR_TEST);
        }
        const pr = rowsDone >= H ? 1 : rowsDone / H;
        ctx.status(`${grow ? `stap ${grow.n}: zwart = punten die na ${grow.n} stappen nog binnen |z| ≤ 2 liggen · ` : ''}zoom ${(1.25 / h).toExponential(2)}× · ${N.toLocaleString('nl-NL')} iteraties · referentie ${refPrec}-bit${useB ? ` · BLA ${blaInfo.levels} niveaus` : ''}${pr < 1 ? ' · rendert ' + Math.round(pr * 100) + '%' : ''}${autoZ ? ' · automatisch zoomen' : ''}${statusExtra}`);
      },
      idle: () => rowsDone >= H && pace.free() && !job && !blaBusy && !finder && !grow && !autoZ,
      destroy() { save(); if (mw) mw.terminate(); FX.gl.lose(gl); }
    };
  }
});
const Z32 = new Int32Array(32);
function pad32(a) { const o = new Int32Array(32); a.forEach((v, i) => { if (i < 32) o[i] = v; }); return o; }
/* Mandelbrot vooraan in de groep zetten */
(() => { const L = FX.modules, i = L.findIndex(m => m.id === 'mandelbrot'), m = L.splice(i, 1)[0], j = L.findIndex(m => m.id === 'julia'); L.splice(j < 0 ? L.length : j, 0, m); })();
