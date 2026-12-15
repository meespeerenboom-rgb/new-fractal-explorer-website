/* ======================= Progressief renderen ======================= */
/* eerst een snelle voorvertoning op lage resolutie, daarna op volle resolutie in banen, zonder de browser te laten haperen */
FX.Prog = class {
  constructor(gl) {
    this.gl = gl; this.ps = 3; this.rows = 24;
    this.comp = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D F,Pv; uniform float done; out vec4 o;
      void main(){ o = gl_FragCoord.y < done ? texture(F,uv) : texture(Pv,uv); }`);
  }
  resize(W, H) {
    const gl = this.gl; FX.gl.freeFB(gl, this.full); FX.gl.freeFB(gl, this.prev);
    this.W = W; this.H = H;
    const o = { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
    this.full = FX.gl.fbo(gl, [FX.gl.tex(gl, W, H, o)], W, H);
    const pw = Math.ceil(W / this.ps), ph = Math.ceil(H / this.ps);
    this.prev = FX.gl.fbo(gl, [FX.gl.tex(gl, pw, ph, o)], pw, ph);
    this.restart();
  }
  restart() { this.y = 0; this.needPrev = true; }
  get done() { return !this.needPrev && this.y >= this.H; }
  step(render, dtMs) {
    const gl = this.gl;
    if (this.needPrev) { render(this.prev); this.needPrev = false; return; }
    if (this.y >= this.H) return;
    if (dtMs > 40) this.rows = Math.max(2, Math.floor(this.rows * 0.6)); else if (dtMs < 24) this.rows = Math.min(this.H, Math.ceil(this.rows * 1.35 + 1));
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, this.y, this.W, this.rows); render(this.full); gl.disable(gl.SCISSOR_TEST);
    this.y += this.rows;
  }
  show() { this.comp.use().set({ F: this.full.texs[0], Pv: this.prev.texs[0], done: this.y }).draw(null); }
  progress() { return this.needPrev ? 0 : Math.min(1, this.y / this.H); }
  free() { FX.gl.freeFB(this.gl, this.full); FX.gl.freeFB(this.gl, this.prev); }
};

/* gedeelde kleurfunctie */
FX.COLOR_GLSL = `
uniform sampler2D pal; uniform float dens, offs; uniform int mapping; uniform vec3 inCol;
vec3 palc(float nu){
  float t = mapping==0 ? nu : mapping==1 ? sqrt(max(nu,0.))*4. : log(1.+max(nu,0.))*12.;
  return texture(pal, vec2(t*dens/32.+offs, .5)).rgb; }
vec2 cm(vec2 a, vec2 b){ return vec2(a.x*b.x-a.y*b.y, a.x*b.y+a.y*b.x); }
vec2 cdiv(vec2 a, vec2 b){ return vec2(a.x*b.x+a.y*b.y, a.y*b.x-a.x*b.y)/dot(b,b); }
vec2 cpow(vec2 z, float d){ float r=length(z); if(r==0.) return vec2(0.); float a=atan(z.y,z.x)*d; return pow(r,d)*vec2(cos(a),sin(a)); }
`;
FX.colorParams = [
  { type: 'head', label: 'Kleuren' },
  { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('cyc') },
  { key: 'dens', type: 'range', label: 'Kleurdichtheid', min: 0.01, max: 20, step: 0.01, log: true },
  { key: 'offs', type: 'range', label: 'Kleur verschuiven', min: 0, max: 1, step: 0.001 },
  { key: 'mapping', type: 'select', label: 'Schaal', options: [[0, 'Lineair'], [1, 'Wortel'], [2, 'Logaritmisch']] },
  { key: 'inCol', type: 'color', label: 'Kleur binnen de verzameling' },
];
FX.colorDefaults = { pal: 'klassiek', dens: 1, offs: 0, mapping: 1, inCol: '#000000' };
FX.colorU = (s, palTex) => ({ pal: palTex, dens: s.dens, offs: s.offs, mapping: +s.mapping, inCol: [1, 3, 5].map(i => parseInt(s.inCol.substr(i, 2), 16) / 255) });

/* ======================= BigInt vaste-kommagetallen ======================= */
FX.Big = {
  fromNum(v, p) {
    if (!v || !isFinite(v)) return 0n;
    const e = Math.floor(Math.log2(Math.abs(v))), m = BigInt(Math.round(v * Math.pow(2, 52 - e))), sh = p - 52 + e;
    return sh >= 0 ? m << BigInt(sh) : m >> BigInt(-sh);
  },
  toNum(b, p) {
    /* nauwkeurig: neem de bovenste bits */
    const neg = b < 0n; if (neg) b = -b;
    const len = b.toString(2).length, sh = Math.max(0, len - 60);
    const v = Number(b >> BigInt(sh)) * Math.pow(2, sh - p);
    return neg ? -v : v;
  },
  reprec(b, from, to) { return to >= from ? b << BigInt(to - from) : b >> BigInt(from - to); },
  toDec(b, p, digits) {
    const neg = b < 0n; if (neg) b = -b;
    const ip = b >> BigInt(p), fr = b & ((1n << BigInt(p)) - 1n);
    let f = ((fr * 10n ** BigInt(digits)) >> BigInt(p)).toString().padStart(digits, '0').replace(/0+$/, '');
    return (neg ? '-' : '') + ip.toString() + (f ? '.' + f : '');
  },
  fromDec(str, p) {
    str = String(str).trim().replace(',', '.'); if (!/^[-+]?\d*\.?\d*(e[-+]?\d+)?$/i.test(str) || str === '') return null;
    if (/e/i.test(str)) return this.fromNum(parseFloat(str), p);
    const neg = str[0] === '-'; str = str.replace(/^[-+]/, '');
    const [a, b = ''] = str.split('.');
    const v = ((BigInt(a || '0') * 10n ** BigInt(b.length) + BigInt(b || '0')) << BigInt(p)) / 10n ** BigInt(b.length);
    return neg ? -v : v;
  }
};

/* ======================= Mandelbrot met diepe zoom ======================= */
FX.register({
  id: 'mandelbrot', group: 'Complexe fractals', name: 'Mandelbrot (diepe zoom)',
  blurb: 'De bekendste fractal. Je kunt tot ongeveer 10³⁰ keer inzoomen dankzij perturbatietheorie en een referentiebaan met willekeurige precisie.',
  info: `<p>Neem een complex getal <i>c</i> en reken steeds z ← z² + c, beginnend bij z = 0. Blijft z begrensd, dan hoort c bij de Mandelbrotverzameling (zwart). Ontsnapt z naar oneindig, dan bepaalt de snelheid van ontsnappen de kleur. We gebruiken het <i>gladde</i> iteratiegetal ν = n + 1 − log₂(ln|z|), zodat er geen banden ontstaan.</p>
  <p><b>Hoe de diepe zoom werkt:</b> een grafische kaart rekent met maar ~7 cijfers. Daarom rekenen we één <i>referentiebaan</i> Zₙ in het midden van het beeld met BigInt-getallen (honderden bits). Voor elke pixel volgt de GPU alleen het kleine verschil δ: δ ← 2Zₙδ + δ² + δ₀. Wordt |Z + δ| kleiner dan |δ|, dan "rebasen" we naar het begin van de baan (de methode van Zhuoran). Zo ontstaan er geen glitches.</p>
  <p><b>Afstandsschatting</b> gebruikt de afgeleide dz/dc om de afstand tot de rand te schatten. <i>Reliëf</i> gebruikt dezelfde afgeleide als normaalvector: het beeld lijkt dan van boven belicht.</p>
  <p>Zoom met het scrollwiel of door te knijpen, sleep om te verschuiven, dubbelklik om ×4 in te zoomen. Met hogere zoom heb je meer iteraties nodig.</p>`,
  defaults: { ...FX.colorDefaults, maxIter: 1000, autoIter: true, shading: 'none', lightAng: 45, aa: 1, res: 1, cx: '-0.5', cy: '0', h: 1.25, goRe: '', goIm: '', goZoom: '' },
  params: [
    { type: 'buttons', items: [['view', 'Beeld resetten'], ['out', 'Uitzoomen ×4']] },
    { type: 'head', label: 'Beroemde plekken' },
    { key: 'preset', type: 'select', label: 'Ga naar', options: [['', 'Kies een plek…'], ['sea', 'Zeepaardjesvallei'], ['ele', 'Olifantenvallei'], ['mini', 'Mini-Mandelbrot op de reële as'], ['mis', 'Misiurewicz-punt c = i'], ['deep', 'Diepe spiraal (10⁻¹²)'], ['deeper', 'Nog dieper (10⁻²⁴)']] },
    { type: 'head', label: 'Iteraties' },
    { key: 'maxIter', type: 'range', label: 'Maximum aantal iteraties', min: 50, max: 100000, step: 1, int: true, log: true },
    { key: 'autoIter', type: 'check', label: 'Automatisch verhogen bij inzoomen' },
    ...FX.colorParams,
    { key: 'shading', type: 'select', label: 'Belichting', options: [['none', 'Geen'], ['de', 'Afstandsschatting (scherpe randen)'], ['relief', 'Reliëf (3D-licht)']] },
    { key: 'lightAng', type: 'range', label: 'Lichtrichting (°)', min: 0, max: 360, step: 1, show: s => s.shading === 'relief' },
    { type: 'head', label: 'Kwaliteit' },
    { key: 'aa', type: 'select', label: 'Anti-aliasing', options: [[1, 'Uit'], [2, '2×2 monsters'], [3, '3×3 monsters']] },
    { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.25, max: 2, step: 0.25 },
    { type: 'head', label: 'Coördinaten' },
    { key: 'goRe', type: 'text', label: 'Reëel deel' },
    { key: 'goIm', type: 'text', label: 'Imaginair deel' },
    { key: 'goZoom', type: 'text', label: 'Halve hoogte van het beeld (bv. 1e-10)' },
    { type: 'buttons', items: [['go', 'Ga naar deze coördinaat'], ['copy', 'Kopieer huidige coördinaat']] },
  ],
  create(ctx) {
    const s = ctx.s, el = ctx.el, B = FX.Big;
    const cv = document.createElement('canvas'); el.append(cv);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    const prog = new FX.Prog(gl);
    const P = FX.gl.program(gl, FX.GLSL_HEAD + FX.COLOR_GLSL + `
uniform sampler2D ref; uniform int refLen, maxIter, shading, aa; uniform vec2 hw, light; uniform float pix;
out vec4 o;
vec2 Z(int n){ return texelFetch(ref, ivec2(n & 4095, n >> 12), 0).xy; }
vec3 shade1(vec2 d0){
  vec2 d=vec2(0.), q=vec2(0.), z=vec2(0.); int n=0; float r2=0.; int i=0; bool esc=false;
  for(i=0;i<maxIter;i++){
    z=Z(n)+d; r2=dot(z,z);
    if(r2>1e6){ esc=true; break; }
    if(r2<dot(d,d) || n>=refLen-1){ d=z; n=0; }
    q=2.*cm(z,q)+vec2(pix,0.);
    d=2.*cm(Z(n),d)+cm(d,d)+d0; n++;
  }
  if(!esc) return inCol;
  float lz=.5*log(r2), nu=float(i)+1.-log2(lz);
  vec3 c=palc(nu);
  if(shading==1){ float de=sqrt(r2)*lz/length(q); c*=clamp(pow(de*2.,.45),0.,1.); }
  else if(shading==2){ vec2 u=cdiv(z,q); u/=length(u); float t=dot(u,light)+1.5; t/=2.5; c*=clamp(t,0.,1.)*1.25; }
  return c;
}
void main(){
  vec3 acc=vec3(0.);
  vec2 dpx = dFdx(uv)*2.*hw.x, dpy=dFdy(uv)*2.*hw.y;
  for(int a=0;a<aa;a++) for(int b=0;b<aa;b++){
    vec2 j=(vec2(a,b)+.5)/float(aa)-.5;
    acc+=shade1((uv*2.-1.)*hw + vec2(j.x*dpx.x, j.y*dpy.y));
  }
  o=vec4(acc/float(aa*aa),1.);
}`);
    let prec = 64, cx, cy, h = s.h, refTex = null, refLen = 0, refKey = '', palTex = null, palKey = '', W, H, lastDt = 16;
    const setPrec = () => { const np = Math.max(64, Math.ceil(-Math.log2(h)) + 64); if (np !== prec) { cx = B.reprec(cx, prec, np); cy = B.reprec(cy, prec, np); prec = np; } };
    const setCenterDec = (re, im) => { prec = Math.max(64, Math.ceil(-Math.log2(h)) + 64); cx = B.fromDec(re, prec) ?? 0n; cy = B.fromDec(im, prec) ?? 0n; };
    setCenterDec(s.cx, s.cy);
    const save = () => { const dg = Math.ceil(prec * 0.302) + 2; s.cx = B.toDec(cx, prec, dg); s.cy = B.toDec(cy, prec, dg); s.h = h; };
    const iters = () => s.autoIter ? Math.max(s.maxIter, Math.min(100000, Math.round(300 + 50 * Math.pow(Math.max(0, Math.log10(1.5 / h)), 2)))) : s.maxIter;

    function buildRef(N) {
      const key = cx + ',' + cy + ',' + N + ',' + prec; if (key === refKey) return; refKey = key;
      const data = new Float32Array(4096 * Math.ceil((N + 1) / 4096) * 2);
      let n = 0;
      if (h > 1e-13) { /* double precision volstaat */
        const cr = B.toNum(cx, prec), ci = B.toNum(cy, prec); let zr = 0, zi = 0;
        for (; n <= N; n++) { data[2 * n] = zr; data[2 * n + 1] = zi; if (zr * zr + zi * zi > 1e6) { n++; break; } const t = zr * zr - zi * zi + cr; zi = 2 * zr * zi + ci; zr = t; }
      } else {
        const p = BigInt(prec), lim = 4n << p; let zr = 0n, zi = 0n;
        for (; n <= N; n++) {
          data[2 * n] = B.toNum(zr, prec); data[2 * n + 1] = B.toNum(zi, prec);
          const zr2 = (zr * zr) >> p, zi2 = (zi * zi) >> p;
          if (zr2 + zi2 > lim) { n++; break; }
          const t = zr2 - zi2 + cx; zi = ((zr * zi) >> (p - 1n)) + cy; zr = t;
        }
      }
      refLen = Math.min(n, N + 1);
      if (refTex) gl.deleteTexture(refTex);
      refTex = FX.gl.tex(gl, 4096, data.length / 8192, { internal: gl.RG32F, format: gl.RG, data });
    }
    function size() { const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; prog.resize(W, H); }
    function changed() { save(); prog.restart(); }
    function zoomAt(f, x, y) {
      const Wc = ctx.cw(), Hc = ctx.ch(), u0 = 2 * h / Hc;
      h = Math.min(4, Math.max(1e-31, h / f)); const u1 = 2 * h / Hc;
      setPrec();
      cx += B.fromNum((x - Wc / 2) * (u0 - u1), prec); cy -= B.fromNum((y - Hc / 2) * (u0 - u1), prec);
      changed();
    }
    let lastClick = 0;
    FX.panzoom(cv, {
      pan(dx, dy) { const u = 2 * h / ctx.ch(); cx -= B.fromNum(dx * u, prec); cy += B.fromNum(dy * u, prec); changed(); },
      zoom: zoomAt,
      click(x, y) { const t = performance.now(); if (t - lastClick < 350) zoomAt(4, x, y); lastClick = t; },
    });
    const presets = {
      sea: ['-0.7453', '0.1127', 0.0065], ele: ['0.2857', '0.0115', 0.0125], mini: ['-1.7548776662466927', '0', 0.0004],
      mis: ['0', '1', 0.02], deep: ['-0.743643887037158704752191506114774', '0.131825904205311970493132056385139', 2e-12],
      deeper: ['-0.743643887037158704752191506114774', '0.131825904205311970493132056385139', 2e-24],
    };
    size();
    return {
      resize() { size(); },
      param(k) {
        if (k === 'res') { size(); return; }
        if (k === 'preset') { const p = presets[s.preset]; s.preset = ''; if (p) { h = p[2]; setCenterDec(p[0], p[1]); changed(); } ctx.sync(); return; }
        if (['goRe', 'goIm', 'goZoom'].includes(k)) return;
        prog.restart();
      },
      action(a) {
        if (a === 'view') { h = 1.25; setCenterDec('-0.5', '0'); changed(); }
        if (a === 'out') zoomAt(0.25, ctx.cw() / 2, ctx.ch() / 2);
        if (a === 'go') {
          const z = parseFloat(s.goZoom); if (isFinite(z) && z > 0) h = Math.min(4, Math.max(1e-31, z));
          const p0 = Math.max(64, Math.ceil(-Math.log2(h)) + 64);
          const re = B.fromDec(s.goRe || '0', p0), im = B.fromDec(s.goIm || '0', p0);
          if (re === null || im === null) { ctx.toast('Dat is geen geldig getal.'); return; }
          prec = p0; cx = re; cy = im; changed();
        }
        if (a === 'copy') { save(); s.goRe = s.cx; s.goIm = s.cy; s.goZoom = h.toExponential(6); ctx.sync(); ctx.copy(`${s.cx} ${s.cy} ${s.goZoom}`); }
      },
      frame(dt) {
        const N = iters(); buildRef(N);
        if (s.pal !== palKey) { palTex = FX.palTex(gl, 'cyc', s.pal, palTex); palKey = s.pal; }
        const Wc = ctx.cw(), Hc = ctx.ch(), hw = [h * Wc / Hc, h], la = s.lightAng * Math.PI / 180;
        prog.step(fb => P.use().set({ ...FX.colorU(s, palTex), ref: refTex, refLen, maxIter: N, hw, pix: 2 * h / fb.h, shading: { none: 0, de: 1, relief: 2 }[s.shading], light: [Math.cos(la), Math.sin(la)], aa: fb === prog.prev ? 1 : +s.aa }).draw(fb), dt * 1000);
        prog.show();
        const pr = prog.progress();
        ctx.status(`zoom ${(1.25 / h).toExponential(2)}× · ${N} iteraties · ${h > 1e-13 ? 'referentiebaan in 64-bit' : 'referentiebaan in ' + prec + '-bit'}${pr < 1 ? ' · rendert ' + Math.round(pr * 100) + '%' : ''}`);
      },
      destroy() { save(); FX.gl.lose(gl); }
    };
  }
});

/* ======================= Algemene ontsnappingsfractals ======================= */
FX.ESC_GLSL = FX.GLSL_HEAD + FX.COLOR_GLSL + `
uniform int type, maxIter, aa, smoothNewton; uniform float power, bail, relax; uniform vec2 C; uniform vec4 view; uniform int newtonPoly;
out vec4 o;
vec2 nf(vec2 z, out vec2 dz){
  if(newtonPoly==0){ vec2 zn1=cpow(z,power-1.); dz=power*zn1; return cm(zn1,z)-vec2(1.,0.); }
  if(newtonPoly==1){ vec2 z2=cm(z,z); dz=3.*z2-vec2(2.,0.); return cm(z2,z)-2.*z+vec2(2.,0.); }
  vec2 z2=cm(z,z), z4=cm(z2,z2); /* z^8 + 15 z^4 - 16 */
  dz=8.*cm(cm(z4,z2),z)+60.*cm(z2,z); return cm(z4,z4)+15.*z4-vec2(16.,0.);
}
vec3 px(vec2 p){
  if(type>=4){ /* Newton / Nova */
    vec2 z = type==4 ? p : vec2(1.,0.), c = type==5 ? p : vec2(0.), dz; int i; float d=1.;
    for(i=0;i<maxIter;i++){ vec2 f=nf(z,dz); vec2 zo=z; z=z-relax*cdiv(f,dz)+c; d=length(z-zo); if(d<1e-6 && i>0) break; }
    if(i>=maxIter) return inCol;
    float nu=float(i) - (smoothNewton==1 ? log2(max(log(d)/log(1e-6),1e-6)) : 0.);
    if(type==5) return palc(nu*2.);
    float hue=atan(z.y,z.x)/TAU+.5;
    vec3 base=texture(pal,vec2(hue+offs,.5)).rgb;
    return base*clamp(exp(-max(nu,0.)*dens*.09),0.06,1.);
  }
  vec2 z = type==0 ? p : vec2(0.), c = type==0 ? C : p; int i; float r2=0.;
  for(i=0;i<maxIter;i++){
    if(type==1) z=abs(z);
    if(type==2) z.y=-z.y;
    z = power==2. ? cm(z,z)+c : cpow(z,power)+c;
    r2=dot(z,z); if(r2>bail) break;
  }
  if(i>=maxIter) return inCol;
  float nu=float(i)+1.-log(.5*log(r2))/log(abs(power));
  return palc(nu);
}
void main(){
  vec3 acc=vec3(0.); vec2 dp=vec2(dFdx(uv.x),dFdy(uv.y))*2.*view.zw;
  for(int a=0;a<aa;a++) for(int b=0;b<aa;b++){ vec2 j=(vec2(a,b)+.5)/float(aa)-.5; vec2 p=view.xy+(uv*2.-1.)*view.zw+j*dp; if(type==1) p.y=-p.y; acc+=px(p); }
  o=vec4(acc/float(aa*aa),1.);
}`;

FX.escapeModule = function (cfg) {
  FX.register({
    id: cfg.id, group: 'Complexe fractals', name: cfg.name, blurb: cfg.blurb, info: cfg.info,
    defaults: { ...FX.colorDefaults, maxIter: 500, aa: 1, res: 1, power: 2, cr: -0.8, ci: 0.156, animate: false, animR: 0.7885, animSpeed: 0.3, relax: 1, newtonPoly: 0, smoothNewton: true, ...cfg.defaults },
    params: [
      { type: 'buttons', items: [['view', 'Beeld resetten']] },
      ...(cfg.presets ? [{ key: 'preset', type: 'select', label: 'Voorbeelden', options: [['', 'Kies…'], ...cfg.presets.map((p, i) => [String(i), p[0]])] }] : []),
      ...(cfg.extra || []),
      { key: 'maxIter', type: 'range', label: 'Maximum aantal iteraties', min: 10, max: 20000, step: 1, int: true, log: true },
      ...FX.colorParams,
      { key: 'aa', type: 'select', label: 'Anti-aliasing', options: [[1, 'Uit'], [2, '2×2 monsters'], [3, '3×3 monsters']] },
      { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.25, max: 2, step: 0.25 },
    ],
    create(ctx) {
      const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
      const gl = FX.gl.create(cv), prog = new FX.Prog(gl), P = FX.gl.program(gl, FX.ESC_GLSL);
      const view = new FX.View2D(...cfg.view); if (s._view) view.set(...s._view);
      let palTex, palKey = '', W, H, t = 0, dragInset = false;
      const isJ = cfg.type === 0;
      function size() { const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; prog.resize(W, H); }
      const changed = () => { s._view = [view.cx, view.cy, view.h]; prog.restart(); };
      /* inzet met Mandelbrot om c te kiezen (alleen Julia) */
      const inset = () => { const d = ctx.dpr(), sz = Math.min(220, ctx.cw() * 0.36) | 0; return { x: 12, y: ctx.ch() - sz - 12, s: sz, d }; };
      const inInset = (x, y) => { if (!isJ || !s.showInset) return false; const r = inset(); return x > r.x && x < r.x + r.s && y > r.y && y < r.y + r.s; };
      const setC = (x, y) => { const r = inset(); s.cr = -0.75 + ((x - r.x) / r.s - 0.5) * 3; s.ci = -((y - r.y) / r.s - 0.5) * 3; ctx.sync(); prog.restart(); };
      FX.panzoom(cv, {
        grab(x, y) { dragInset = inInset(x, y); if (dragInset) setC(x, y); return dragInset; },
        grabMove(x, y) { setC(x, y); },
        pan(dx, dy) { view.pan(dx, dy, ctx.ch()); changed(); },
        zoom(f, x, y) { view.zoom(f, x, y, ctx.cw(), ctx.ch()); changed(); },
      });
      size();
      const uni = fb => ({ ...FX.colorU(s, palTex), type: cfg.type, maxIter: s.maxIter | 0, aa: fb === prog.prev ? 1 : +s.aa, power: s.power, bail: cfg.type >= 4 ? 0 : Math.max(1e4, 4), relax: s.relax, C: [s.cr, s.ci], newtonPoly: +s.newtonPoly, smoothNewton: s.smoothNewton ? 1 : 0 });
      return {
        resize: size,
        param(k) {
          if (k === 'res') { size(); return; }
          if (k === 'preset') { const p = cfg.presets[+s.preset]; s.preset = ''; if (p) { Object.assign(s, p[1]); if (p[2]) view.set(...p[2]); else view.reset(); changed(); } ctx.sync(); return; }
          prog.restart();
        },
        action(a) { if (a === 'view') { view.reset(); changed(); } },
        frame(dt) {
          if (s.pal !== palKey) { palTex = FX.palTex(gl, 'cyc', s.pal, palTex); palKey = s.pal; }
          if (isJ && s.animate) { t += dt * s.animSpeed; s.cr = s.animR * Math.cos(t); s.ci = s.animR * Math.sin(t); prog.restart(); }
          const v = view.vec(ctx.cw(), ctx.ch());
          prog.step(fb => P.use().set({ ...uni(fb), view: v }).draw(fb), dt * 1000);
          prog.show();
          if (isJ && s.showInset) { /* kleine Mandelbrot om c te kiezen */
            const r = inset(), d = W / ctx.cw(), X = Math.round(r.x * d), Y = Math.round((ctx.ch() - r.y - r.s) * d), S = Math.round(r.s * d);
            gl.enable(gl.SCISSOR_TEST); gl.scissor(X, Y, S, S);
            P.use().set({ ...uni(null), type: 3, power: s.power, maxIter: 200, aa: 1, view: [-0.75, 0, 1.5, 1.5] });
            gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(X, Y, S, S); gl.bindVertexArray(gl.vao);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            /* kruisje bij c */
            const cxp = X + ((s.cr + 0.75) / 3 + 0.5) * S, cyp = Y + (s.ci / 3 + 0.5) * S;
            gl.scissor(Math.round(cxp) - 6, Math.round(cyp), 13, 2); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.scissor(Math.round(cxp), Math.round(cyp) - 6, 2, 13); gl.clear(gl.COLOR_BUFFER_BIT);
            gl.disable(gl.SCISSOR_TEST);
          }
          const pr = prog.progress();
          ctx.status(`midden ${FX.fmt(view.cx)} ${view.cy < 0 ? '−' : '+'} ${FX.fmt(Math.abs(view.cy))}i · zoom ${(cfg.view[2] / view.h).toExponential(2)}×${isJ ? ` · c = ${s.cr.toFixed(4)} ${s.ci < 0 ? '−' : '+'} ${Math.abs(s.ci).toFixed(4)}i` : ''}${view.h < 3e-5 ? ' · precisiegrens 32-bit bereikt' : ''}${pr < 1 ? ' · rendert ' + Math.round(pr * 100) + '%' : ''}`);
        },
        destroy() { FX.gl.lose(gl); }
      };
    }
  });
};

FX.escapeModule({
  id: 'julia', type: 0, name: 'Julia-verzamelingen', view: [0, 0, 1.4],
  blurb: 'Elk punt c van de Mandelbrotverzameling hoort bij een eigen Julia-verzameling. Sleep in de kleine Mandelbrot linksonder om c te kiezen.',
  info: `<p>Bij een Julia-verzameling ligt <i>c</i> vast en begint z bij de pixel: z₀ = pixel, z ← zᵈ + c. Ligt c binnen de Mandelbrotverzameling, dan is de Juliaverzameling samenhangend (één stuk). Ligt c erbuiten, dan valt ze uiteen in "Fatoustof".</p>
  <p>De kleine Mandelbrot linksonder is een kaart van alle mogelijke c's. Versleep het kruisje en kijk hoe de vorm verandert. Bij de rand van de Mandelbrot krijg je de mooiste spiralen. Met "c laten draaien" loopt c in een cirkel rond.</p>`,
  defaults: { showInset: true, pal: 'ijs', mapping: 1 },
  extra: [
    { type: 'head', label: 'Parameter c' },
    { key: 'cr', type: 'range', label: 'Re(c)', min: -2, max: 1, step: 0.0001 },
    { key: 'ci', type: 'range', label: 'Im(c)', min: -1.5, max: 1.5, step: 0.0001 },
    { key: 'power', type: 'range', label: 'Macht d (z^d + c)', min: 2, max: 8, step: 0.01 },
    { key: 'showInset', type: 'check', label: 'Mandelbrot-kiezer tonen' },
    { key: 'animate', type: 'check', label: 'c laten draaien' },
    { key: 'animR', type: 'range', label: 'Straal van de cirkel', min: 0.1, max: 1.2, step: 0.0001, show: s => s.animate },
    { key: 'animSpeed', type: 'range', label: 'Snelheid', min: 0.01, max: 2, step: 0.01, show: s => s.animate },
  ],
  presets: [
    ['Dendriet (c = i)', { cr: 0, ci: 1, power: 2 }], ['Douady-konijn', { cr: -0.123, ci: 0.745, power: 2 }], ['San Marco', { cr: -0.75, ci: 0, power: 2 }],
    ['Siegel-schijf', { cr: -0.390540870218, ci: -0.586787907346, power: 2 }], ['Spiraalstelsel', { cr: -0.8, ci: 0.156, power: 2 }], ['Zeepaardjes', { cr: -0.7269, ci: 0.1889, power: 2 }],
    ['Vliegtuig', { cr: -1.7548776662, ci: 0, power: 2 }], ['Fatoustof', { cr: 0.285, ci: 0.53, power: 2 }], ['Bliksem', { cr: -0.4, ci: 0.6, power: 2 }], ['Drievoudig (d = 3)', { cr: 0.4, ci: 0.0, power: 3 }],
  ],
});
FX.escapeModule({
  id: 'burning-ship', type: 1, name: 'Burning Ship', view: [-0.4, 0.55, 1.25],
  blurb: 'Als Mandelbrot, maar je neemt elke stap eerst de absolute waarde van beide delen. Zo ontstaat een brandend schip met een vloot kleinere schepen.',
  info: `<p>z ← (|Re z| + i|Im z|)² + c. Door de absolute waarden is de formule niet meer "analytisch". Daarom ziet het er hoekiger en ruiger uit dan Mandelbrot. De imaginaire as is omgedraaid, zodat het schip rechtop staat. Bij Re(c) ≈ −1.76 vind je een rij kleinere scheepjes.</p>`,
  defaults: { pal: 'vuur', mapping: 1, dens: 1.2 },
  presets: [['Hele schip', {}, null], ['De kleine vloot', {}, [-1.762, 0.028, 0.045]], ['Antenne', {}, [-1.861, 0.002, 0.012]]],
});
FX.escapeModule({
  id: 'tricorn', type: 2, name: 'Tricorn (Mandelbar)', view: [-0.3, 0, 1.5],
  blurb: 'z ← z̄² + c: elke stap spiegel je z eerst. Het resultaat heeft drie hoeken en vreemde, gekrulde randen.',
  info: `<p>Door de complexe toevoeging (spiegelen in de reële as) heeft de vorm een drievoudige symmetrie. Kopieën van de Tricorn liggen langs de randen, maar met "tentakels" in plaats van de gladde knoppen van Mandelbrot.</p>`,
  defaults: { pal: 'zonsondergang' },
});
FX.escapeModule({
  id: 'multibrot', type: 3, name: 'Multibrot (z^d + c)', view: [0, 0, 1.5],
  blurb: 'De Mandelbrot met een andere macht. Bij macht d heeft de figuur d − 1 armen. Schuif d langzaam om de vorm te zien veranderen.',
  info: `<p>z ← zᵈ + c. Bij d = 2 is dit Mandelbrot, bij d = 3 een vorm met twee armen, enzovoort. Bij niet-gehele d zie je een "naad" waar de complexe macht van tak wisselt.</p>`,
  defaults: { power: 3, pal: 'koper' },
  extra: [{ key: 'power', type: 'range', label: 'Macht d', min: 1.05, max: 10, step: 0.01 }],
});
FX.escapeModule({
  id: 'newton', type: 4, name: 'Newton-fractal', view: [0, 0, 1.6],
  blurb: 'Newtons methode om nulpunten van een veelterm te vinden. De kleur is het nulpunt waar je uitkomt, de helderheid hoeveel stappen dat kost.',
  info: `<p>Newtons methode: z ← z − a·f(z)/f′(z). Begin je dicht bij een nulpunt, dan vind je dat nulpunt. Maar op de grenzen tussen de gebieden ontmoeten <b>alle</b> kleuren elkaar tegelijk: tussen rood en blauw ligt altijd ook groen. Dat dwingt een oneindig fijne structuur af.</p>
  <p>Met de ontspanningsfactor a ≠ 1 veranderen de vormen sterk. Bij z³ − 2z + 2 zijn er zwarte gebieden: beginwaarden die eindeloos heen en weer springen tussen 0 en 1. In <b>Nova</b>-modus is z₀ = 1 en wordt de pixel bij elke stap opgeteld. Dan krijg je Mandelbrot-achtige vormen.</p>`,
  defaults: { power: 3, pal: 'regenboog', dens: 1, maxIter: 100 },
  extra: [
    { key: 'newtonPoly', type: 'select', label: 'Veelterm f(z)', options: [[0, 'z^d − 1'], [1, 'z³ − 2z + 2 (met cyclus)'], [2, 'z⁸ + 15z⁴ − 16']] },
    { key: 'power', type: 'range', label: 'Macht d', min: 2, max: 12, step: 0.01, show: s => +s.newtonPoly === 0 },
    { key: 'relax', type: 'range', label: 'Ontspanningsfactor a', min: 0.1, max: 2.5, step: 0.001 },
    { key: 'smoothNewton', type: 'check', label: 'Gladde schaduw' },
  ],
  presets: [['Klassiek z³ − 1', { newtonPoly: 0, power: 3, relax: 1 }], ['Vijf armen', { newtonPoly: 0, power: 5, relax: 1 }], ['Met zwarte cyclus', { newtonPoly: 1, relax: 1 }], ['Ontspannen a = 1.6', { newtonPoly: 0, power: 3, relax: 1.6 }], ['Achthoek', { newtonPoly: 2, relax: 1 }]],
});
FX.escapeModule({
  id: 'nova', type: 5, name: 'Nova-fractal', view: [-0.35, 0, 1.2],
  blurb: 'Newtons methode plus de pixel als extra term. Een kruising tussen de Newton-fractal en Mandelbrot.',
  info: `<p>z₀ = 1, z ← z − a·f(z)/f′(z) + c met c = de pixel. Vooral bij f = z³ − 1 zie je kleine "Mandelbrot-achtige" eilanden opduiken in de Newton-structuur.</p>`,
  defaults: { power: 3, pal: 'klassiek', dens: 1, maxIter: 200, relax: 1, mapping: 1 },
  extra: [
    { key: 'newtonPoly', type: 'select', label: 'Veelterm f(z)', options: [[0, 'z^d − 1'], [1, 'z³ − 2z + 2']] },
    { key: 'power', type: 'range', label: 'Macht d', min: 2, max: 8, step: 0.01, show: s => +s.newtonPoly === 0 },
    { key: 'relax', type: 'range', label: 'Ontspanningsfactor a', min: 0.1, max: 2.5, step: 0.001 },
  ],
});
