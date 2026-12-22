/* ======================= Progressief renderen ======================= */
/* eerst een snelle voorvertoning op lage resolutie, daarna op volle resolutie in banen, zonder de browser te laten haperen */
/* doseert het werk voor de videokaart. Een fence meet hoe lang een opdracht echt duurde; pas daarna volgt de volgende.
   Hapert het, dan wordt het voorbeeld grover en de strook kleiner; loopt het vlot, dan andersom */
FX.Pace = class {
  constructor(gl) { this.gl = gl; this.ps = 3; this.min = 2; this.rows = 24; this.fence = null; this.fb = null; }
  sent(kind) { const gl = this.gl; this.kind = kind; this.at = performance.now(); this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
  free() {
    const gl = this.gl; if (!this.fence) return true;
    const st = gl.clientWaitSync(this.fence, 0, 0); if (st === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(this.fence); this.fence = null; const ms = performance.now() - this.at;
    if (this.kind === 'voorbeeld') { if (ms > 30) { this.min = Math.min(6, this.ps * 1.1); this.ps = Math.min(12, this.ps * Math.min(2, Math.sqrt(ms / 20))); } else if (ms < 20) this.ps = Math.max(this.min, this.ps * .9); }
    else if (ms > 45) this.rows = Math.max(6, Math.floor(this.rows * Math.max(.3, 32 / ms))); else if (ms < 30) this.rows = Math.ceil(this.rows * (ms < 20 ? 1.6 : 1.15) + 1);
    return true;
  }
  preview(W, H) {
    const w = Math.ceil(W / this.ps), h = Math.ceil(H / this.ps), gl = this.gl;
    if (!this.fb || this.fb.w !== w || this.fb.h !== h) { FX.gl.freeFB(gl, this.fb); this.fb = FX.gl.fbo(gl, [FX.gl.tex(gl, w, h, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR })], w, h); }
    return this.fb;
  }
};
FX.Prog = class {
  constructor(gl) {
    this.gl = gl; this.pace = new FX.Pace(gl);
    this.comp = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D F,Pv; uniform float done; out vec4 o;
      void main(){ o = gl_FragCoord.y < done ? texture(F,uv) : texture(Pv,uv); }`);
  }
  resize(W, H) {
    const gl = this.gl; FX.gl.freeFB(gl, this.full);
    this.W = W; this.H = H;
    const o = { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
    this.full = FX.gl.fbo(gl, [FX.gl.tex(gl, W, H, o)], W, H);
    this.prev = this.pace.preview(W, H);
    this.restart();
  }
  restart() { this.y = 0; this.needPrev = true; }
  get done() { return !this.needPrev && this.y >= this.H && this.pace.free(); }
  step(render) {
    const gl = this.gl, pace = this.pace; if (!pace.free()) return;
    if (this.needPrev) { this.prev = pace.preview(this.W, this.H); render(this.prev); this.needPrev = false; pace.sent('voorbeeld'); return; }
    if (this.y >= this.H || performance.now() < FX.moving) return; /* tijdens slepen alleen voorbeelden */
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, this.y, this.W, pace.rows); render(this.full); gl.disable(gl.SCISSOR_TEST);
    this.y += pace.rows; pace.sent('strook');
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
    const e = Math.floor(Math.log2(Math.abs(v))), k = 52 - e;
    const m = BigInt(Math.round(v * Math.pow(2, Math.floor(k / 2)) * Math.pow(2, k - Math.floor(k / 2)))), sh = p - k;
    return sh >= 0 ? m << BigInt(sh) : m >> BigInt(-sh);
  },
  toNum(b, p) {
    /* neem de bovenste ~60 bits; werkt ook voor heel kleine getallen */
    if (b === 0n) return 0;
    const neg = b < 0n; if (neg) b = -b;
    const L = b.toString(16).length * 4, sh = Math.max(0, L - 64);
    const e = sh - p, v = Number(b >> BigInt(sh)) * Math.pow(2, Math.max(-1000, e)) * Math.pow(2, e - Math.max(-1000, e));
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

/* ======================= Algemene ontsnappingsfractals ======================= */
FX.ESC_GLSL = FX.GLSL_HEAD + FX.COLOR_GLSL + `
uniform int type, maxIter, aa, smoothNewton; uniform float power, bail, relax; uniform vec2 C; uniform vec4 view; uniform int newtonPoly, nRT; uniform vec2 RT[8];
out vec4 o;
vec2 nf(vec2 z, out vec2 dz){
  if(newtonPoly==0){ vec2 zn1=cpow(z,power-1.); dz=power*zn1; return cm(zn1,z)-vec2(1.,0.); }
  if(newtonPoly==3){ vec2 S=vec2(0.); for(int k=0;k<8;k++){ if(k>=nRT) break; vec2 q=z-RT[k]; float qq=dot(q,q); if(qq<1e-22){ dz=vec2(1e18,0.); return vec2(1.,0.); } S+=vec2(q.x,-q.y)/qq; } dz=S; return vec2(1.,0.); }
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
    if(newtonPoly==3){ int bi=0; float bd=1e30; for(int k=0;k<8;k++){ if(k>=nRT) break; float dd=length(z-RT[k]); if(dd<bd){bd=dd;bi=k;} } hue=(float(bi)+.5)/float(nRT); }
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
    defaults: { ...FX.colorDefaults, maxIter: 500, aa: 1, res: 1, power: 2, cr: -0.8, ci: 0.156, animate: false, animR: 0.7885, animSpeed: 0.3, relax: 1, newtonPoly: 0, smoothNewton: true, showOrbit: true, nRoots: 3, roots: null, ...cfg.defaults },
    params: [
      { type: 'buttons', items: [['view', 'Beeld resetten']] },
      ...(cfg.presets ? [{ key: 'preset', type: 'select', label: 'Voorbeelden', options: [['', 'Kies…'], ...cfg.presets.map((p, i) => [String(i), p[0]])] }] : []),
      ...(cfg.extra || []),
      { key: 'maxIter', type: 'range', label: 'Maximum aantal iteraties', min: 10, max: 20000, step: 1, int: true, log: true },
      { key: 'showOrbit', type: 'check', label: 'Baan onder de muis tonen' },
      ...FX.colorParams,
      { key: 'aa', type: 'select', label: 'Anti-aliasing', options: [[1, 'Uit'], [2, '2×2 monsters'], [3, '3×3 monsters']] },
      { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.25, max: 2, step: 0.25 },
    ],
    create(ctx) {
      const s = ctx.s, cv = document.createElement('canvas'), ov = document.createElement('canvas'); ov.className = 'overlay'; ctx.el.append(cv, ov);
      const gl = FX.gl.create(cv), prog = new FX.Prog(gl), P = FX.gl.program(gl, FX.ESC_GLSL);
      if (!s.roots) s.roots = [[1, 0], [-0.5, 0.866], [-0.5, -0.866], [0.3, 0.3]];
      let hover = null, dragRoot = -1;
      const view = new FX.View2D(...cfg.view); if (s._view) view.set(...s._view);
      let palTex, palKey = '', W, H, t = 0, dragInset = false;
      const isJ = cfg.type === 0;
      function size() { const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; prog.resize(W, H); }
      const changed = () => { s._view = [view.cx, view.cy, view.h]; prog.restart(); };
      /* inzet met Mandelbrot om c te kiezen (alleen Julia) */
      const inset = () => { const d = ctx.dpr(), sz = Math.min(220, ctx.cw() * 0.36) | 0; return { x: 12, y: ctx.ch() - sz - 12, s: sz, d }; };
      const inInset = (x, y) => { if (!isJ || !s.showInset) return false; const r = inset(); return x > r.x && x < r.x + r.s && y > r.y && y < r.y + r.s; };
      const setC = (x, y) => { const r = inset(); s.cr = -0.75 + ((x - r.x) / r.s - 0.5) * 3; s.ci = -((y - r.y) / r.s - 0.5) * 3; ctx.sync(); prog.restart(); };
      const rootsOn = () => cfg.type >= 4 && +s.newtonPoly === 3;
      const hitRoot = (x, y) => rootsOn() ? s.roots.findIndex(r => { const q = view.toScreen(r[0], r[1], ctx.cw(), ctx.ch()); return Math.hypot(q[0] - x, q[1] - y) < 14; }) : -1;
      FX.panzoom(ov, {
        grab(x, y) { dragRoot = hitRoot(x, y); if (dragRoot >= 0) return true; dragInset = inInset(x, y); if (dragInset) setC(x, y); return dragInset; },
        grabMove(x, y) { if (dragRoot >= 0) { s.roots[dragRoot] = view.toWorld(x, y, ctx.cw(), ctx.ch()); prog.restart(); overlay(); } else setC(x, y); },
        grabEnd() { if (dragRoot >= 0) ctx.sync(); dragRoot = -1; },
        pan(dx, dy) { view.pan(dx, dy, ctx.ch()); changed(); overlay(); },
        zoom(f, x, y) { view.zoom(f, x, y, ctx.cw(), ctx.ch()); changed(); overlay(); },
        hover(x, y) { hover = inInset(x, y) ? null : view.toWorld(x, y, ctx.cw(), ctx.ch()); overlay(); },
      });
      ov.addEventListener('pointerleave', () => { hover = null; overlay(); });
      /* baan van het punt onder de muis (zelfde formule als de shader, in 64-bit) */
      function orbit(p) {
        const t = cfg.type, d = s.power, pts = []; let zr, zi, cr, ci;
        if (t >= 4) { zr = t === 4 ? p[0] : 1; zi = t === 4 ? p[1] : 0; cr = t === 5 ? p[0] : 0; ci = t === 5 ? p[1] : 0; }
        else if (t === 0) { zr = p[0]; zi = p[1]; cr = s.cr; ci = s.ci; } else { zr = 0; zi = 0; cr = p[0]; ci = t === 1 ? -p[1] : p[1]; }
        pts.push([zr, zi]);
        for (let n = 0; n < 150; n++) {
          if (t >= 4) {
            let fr, fi, dr, di; const pl = +s.newtonPoly;
            if (pl === 3) { let Sr = 0, Si = 0; for (const r of s.roots.slice(0, s.nRoots)) { const qr = zr - r[0], qi = zi - r[1], q2 = qr * qr + qi * qi || 1e-30; Sr += qr / q2; Si -= qi / q2; } fr = 1; fi = 0; dr = Sr; di = Si; }
            else if (pl === 1) { const z2r = zr * zr - zi * zi, z2i = 2 * zr * zi; fr = z2r * zr - z2i * zi - 2 * zr + 2; fi = z2r * zi + z2i * zr - 2 * zi; dr = 3 * z2r - 2; di = 3 * z2i; }
            else { const r = Math.hypot(zr, zi), a = Math.atan2(zi, zr), rn = Math.pow(r, d - 1); const z1r = rn * Math.cos(a * (d - 1)), z1i = rn * Math.sin(a * (d - 1)); dr = d * z1r; di = d * z1i; fr = z1r * zr - z1i * zi - 1; fi = z1r * zi + z1i * zr; }
            const q = dr * dr + di * di || 1e-30, sr = (fr * dr + fi * di) / q, si = (fi * dr - fr * di) / q;
            zr = zr - s.relax * sr + cr; zi = zi - s.relax * si + ci;
          } else {
            if (t === 1) { zr = Math.abs(zr); zi = Math.abs(zi); }
            if (t === 2) zi = -zi;
            const r = Math.hypot(zr, zi), a = Math.atan2(zi, zr), rn = Math.pow(r, d);
            const nr = (d === 2 ? zr * zr - zi * zi : rn * Math.cos(a * d)) + cr; zi = (d === 2 ? 2 * zr * zi : rn * Math.sin(a * d)) + ci; zr = nr;
          }
          pts.push([zr, t === 1 ? -zi : zi]);
          if (zr * zr + zi * zi > 1e4 || !isFinite(zr)) break;
        }
        return pts;
      }
      function overlay() {
        const x = ov.getContext('2d'), dp = ctx.dpr(), Wc = ctx.cw(), Hc = ctx.ch(); x.setTransform(dp, 0, 0, dp, 0, 0); x.clearRect(0, 0, Wc, Hc);
        if (s.showOrbit && hover) {
          const pts = orbit(hover), S = p => view.toScreen(p[0], p[1], Wc, Hc).map(v => Math.max(-1e4, Math.min(1e4, v)));
          x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1.3; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...S(p)) : x.moveTo(...S(p))); x.stroke();
          x.fillStyle = '#ffcc4d'; pts.slice(0, 60).forEach(p => { const q = S(p); x.beginPath(); x.arc(q[0], q[1], 2.3, 0, 7); x.fill(); });
          const q0 = S(cfg.type >= 4 && cfg.type === 5 ? [1, 0] : pts[0]); x.fillStyle = '#ff5a5a'; x.beginPath(); x.arc(q0[0], q0[1], 4, 0, 7); x.fill();
        }
        if (rootsOn()) s.roots.slice(0, s.nRoots).forEach((r, i) => {
          const q = view.toScreen(r[0], r[1], Wc, Hc), pd = FX.palData('cyc', s.pal, 256), k = Math.floor((i + .5) / s.nRoots * 255) * 4;
          x.fillStyle = `rgb(${pd[k]},${pd[k + 1]},${pd[k + 2]})`; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.arc(q[0], q[1], 8, 0, 7); x.fill(); x.stroke();
        });
      }
      size(); overlay();
      const uni = fb => ({ ...FX.colorU(s, palTex), type: cfg.type, maxIter: s.maxIter | 0, aa: fb === prog.prev ? 1 : +s.aa, power: s.power, bail: cfg.type >= 4 ? 0 : Math.max(1e4, 4), relax: s.relax, C: [s.cr, s.ci], newtonPoly: +s.newtonPoly, smoothNewton: s.smoothNewton ? 1 : 0, nRT: s.nRoots | 0, RT: new Float32Array(s.roots.slice(0, 8).flat().concat(new Array(16).fill(0)).slice(0, 16)) });
      return {
        resize() { size(); overlay(); },
        param(k) {
          if (k === 'nRoots') while (s.roots.length < s.nRoots) s.roots.push([Math.cos(s.roots.length * 2.4) * 0.9, Math.sin(s.roots.length * 2.4) * 0.9]);
          if (k === 'showOrbit') { overlay(); return; }
          if (k === 'newtonPoly' || k === 'nRoots' || k === 'pal') overlay();
          if (k === 'res') { size(); overlay(); return; }
          if (k === 'preset') { const p = cfg.presets[+s.preset]; s.preset = ''; if (p) { Object.assign(s, JSON.parse(JSON.stringify(p[1]))); if (p[2]) view.set(...p[2]); else view.reset(); changed(); overlay(); } ctx.sync(); return; }
          prog.restart();
        },
        action(a) { if (a === 'view') { view.reset(); changed(); } },
        frame(dt) {
          if (s.pal !== palKey) { palTex = FX.palTex(gl, 'cyc', s.pal, palTex); palKey = s.pal; }
          if (isJ && s.animate) { t += dt * s.animSpeed; s.cr = s.animR * Math.cos(t); s.ci = s.animR * Math.sin(t); prog.restart(); }
          const v = view.vec(ctx.cw(), ctx.ch());
          prog.step(fb => P.use().set({ ...uni(fb), view: v }).draw(fb));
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
        idle: () => prog.done && !(isJ && s.animate),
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
  defaults: { power: 3, pal: 'regenboog', dens: 1, maxIter: 100, newtonPoly: 3 },
  extra: [
    { key: 'newtonPoly', type: 'select', label: 'Veelterm f(z)', options: [[3, 'Eigen nulpunten (versleepbaar)'], [0, 'z^d − 1'], [1, 'z³ − 2z + 2 (met cyclus)'], [2, 'z⁸ + 15z⁴ − 16']] },
    { key: 'nRoots', type: 'range', label: 'Aantal nulpunten', min: 2, max: 8, step: 1, int: true, show: s => +s.newtonPoly === 3 },
    { type: 'note', label: 'Sleep de gekleurde rondjes om de nulpunten te verplaatsen. De kleur van een gebied is het nulpunt waar Newton naartoe loopt.', show: s => +s.newtonPoly === 3 },
    { key: 'power', type: 'range', label: 'Macht d', min: 2, max: 12, step: 0.01, show: s => +s.newtonPoly === 0 },
    { key: 'relax', type: 'range', label: 'Ontspanningsfactor a', min: 0.1, max: 2.5, step: 0.001 },
    { key: 'smoothNewton', type: 'check', label: 'Gladde schaduw' },
  ],
  presets: [['Eigen nulpunten', { newtonPoly: 3, nRoots: 3, relax: 1, roots: [[1, 0], [-0.5, 0.866], [-0.5, -0.866], [0.3, 0.3], [-0.8, 0.2], [0.5, -0.7], [0, 1.2], [-1.2, -0.6]] }], ['Klassiek z³ − 1', { newtonPoly: 0, power: 3, relax: 1 }], ['Vijf armen', { newtonPoly: 0, power: 5, relax: 1 }], ['Met zwarte cyclus', { newtonPoly: 1, relax: 1 }], ['Ontspannen a = 1.6', { newtonPoly: 0, power: 3, relax: 1.6 }], ['Achthoek', { newtonPoly: 2, relax: 1 }]],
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
