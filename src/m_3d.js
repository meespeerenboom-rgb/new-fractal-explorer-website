/* ======================= Buddhabrot ======================= */
FX.register({
  id: 'buddhabrot', group: 'Complexe fractals', name: 'Buddhabrot en Nebulabrot',
  blurb: 'Dezelfde formule als Mandelbrot, maar nu teken je de hele baan van elk ontsnappend punt. Het resultaat lijkt op een zittende Boeddha of een nevel.',
  info: `<p>Kies willekeurige punten c. Reken z ← z² + c. Ontsnapt de baan, dan tellen we <i>elk punt van die baan</i> op in een histogram. Je ziet dus niet waar c ligt, maar waar de banen langs gaan. Melinda Green bedacht dit in 1993.</p>
  <p>Bij <b>Nebulabrot</b> gebruiken rood, groen en blauw elk een ander maximum aantal iteraties (zoals bij foto's van de Hubble-telescoop). Lange banen tekenen de fijne draadjes, korte banen de zachte gloed.</p>
  <p>Punten in de grote hartvorm en de linker cirkel ontsnappen nooit. Die slaan we meteen over, dat scheelt veel rekenwerk. Het beeld wordt steeds scherper naarmate er meer monsters binnenkomen.</p>`,
  defaults: { mode: 'nebula', maxR: 5000, maxG: 500, maxB: 50, maxI: 2000, minI: 20, rotate: true, gamma: 0.5, exposure: 1, pal: 'goud' },
  params: [
    { type: 'buttons', items: [['clear', 'Opnieuw beginnen'], ['view', 'Beeld resetten']] },
    { key: 'mode', type: 'select', label: 'Soort', options: [['nebula', 'Nebulabrot (drie kleurkanalen)'], ['buddha', 'Buddhabrot (één kanaal, palet)'], ['anti', 'Anti-Buddhabrot (banen die níet ontsnappen)']] },
    { key: 'maxR', type: 'range', label: 'Max. iteraties rood', min: 10, max: 50000, step: 1, int: true, log: true, show: s => s.mode === 'nebula' },
    { key: 'maxG', type: 'range', label: 'Max. iteraties groen', min: 10, max: 50000, step: 1, int: true, log: true, show: s => s.mode === 'nebula' },
    { key: 'maxB', type: 'range', label: 'Max. iteraties blauw', min: 10, max: 50000, step: 1, int: true, log: true, show: s => s.mode === 'nebula' },
    { key: 'maxI', type: 'range', label: 'Max. iteraties', min: 10, max: 50000, step: 1, int: true, log: true, show: s => s.mode !== 'nebula' },
    { key: 'minI', type: 'range', label: 'Min. baanlengte', min: 0, max: 1000, step: 1, int: true, show: s => s.mode === 'buddha' },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('seq'), show: s => s.mode !== 'nebula' },
    { key: 'rotate', type: 'check', label: 'Rechtop (gedraaid, zoals de Boeddha)' },
    { key: 'gamma', type: 'range', label: 'Gamma', min: 0.2, max: 2, step: 0.01 },
    { key: 'exposure', type: 'range', label: 'Belichting', min: 0.05, max: 50, step: 0.01, log: true },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const x = cv.getContext('2d'); let W, H, R, G, Bc, img, view = new FX.View2D(-0.4, 0, 1.45), samples = 0, fr = 0, orbit = new Float64Array(100000);
    function size() { const r = ctx.size(1); W = r.w; H = r.h; cv.width = W; cv.height = H; R = new Float32Array(W * H); G = new Float32Array(W * H); Bc = new Float32Array(W * H); img = new ImageData(W, H); samples = 0; }
    function clear() { R.fill(0); G.fill(0); Bc.fill(0); samples = 0; }
    function inMain(cr, ci) { const q = (cr - 0.25) ** 2 + ci * ci; if (q * (q + (cr - 0.25)) <= 0.25 * ci * ci) return true; return (cr + 1) ** 2 + ci * ci <= 1 / 16; }
    function work() {
      const neb = s.mode === 'nebula', anti = s.mode === 'anti';
      const maxN = neb ? Math.max(s.maxR, s.maxG, s.maxB) : s.maxI | 0, mR = s.maxR, mG = s.maxG, mB = s.maxB, minI = s.minI | 0;
      if (orbit.length < maxN * 2 + 2) orbit = new Float64Array(maxN * 2 + 2);
      const u = view.upp(H), x0 = view.cx - (s.rotate ? H : W) / 2 * u, y0 = view.cy + (s.rotate ? W : H) / 2 * u, rot = s.rotate;
      const t0 = performance.now();
      while (performance.now() - t0 < 14) {
        for (let k = 0; k < 2000; k++) {
          const cr = Math.random() * 4 - 2.25, ci = Math.random() * 4 - 2;
          if (!anti && inMain(cr, ci)) continue;
          let zr = 0, zi = 0, n = 0;
          for (; n < maxN; n++) { const t = zr * zr - zi * zi + cr; zi = 2 * zr * zi + ci; zr = t; orbit[2 * n] = zr; orbit[2 * n + 1] = zi; if (zr * zr + zi * zi > 4) break; }
          samples++;
          const escaped = n < maxN;
          if (anti ? escaped : (!escaped || n < minI)) continue;
          const inR = !neb || n < mR, inG = neb && n < mG, inB = neb && n < mB;
          for (let i = 0; i < n; i++) {
            let wx = orbit[2 * i], wy = orbit[2 * i + 1];
            for (let m = 0; m < 2; m++) { /* symmetrie: ook gespiegeld */
              const yy = m ? -wy : wy;
              let ix, iy;
              if (rot) { ix = ((yy - (view.cy - W / 2 * u)) / u) | 0; iy = ((wx - x0) / u) | 0; }
              else { ix = ((wx - x0) / u) | 0; iy = ((y0 - yy) / u) | 0; }
              if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
              const j = iy * W + ix;
              if (inR) R[j]++; if (inG) G[j]++; if (inB) Bc[j]++;
            }
          }
        }
      }
    }
    function draw() {
      const d = img.data, neb = s.mode === 'nebula';
      const mx = a => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m || 1; };
      const g = 1 / s.gamma, e = s.exposure, f = (v, m) => Math.min(255, 255 * Math.pow(Math.log(1 + v * e) / Math.log(1 + m * e), g));
      if (neb) { const a = mx(R), b = mx(G), c = mx(Bc); for (let i = 0, j = 0; i < R.length; i++, j += 4) { d[j] = f(R[i], a); d[j + 1] = f(G[i], b); d[j + 2] = f(Bc[i], c); d[j + 3] = 255; } }
      else { const a = mx(R), pal = FX.palData('seq', s.pal, 1024); for (let i = 0, j = 0; i < R.length; i++, j += 4) { const k = Math.min(1023, f(R[i], a) * 4.01 | 0) * 4; d[j] = pal[k]; d[j + 1] = pal[k + 1]; d[j + 2] = pal[k + 2]; d[j + 3] = 255; } }
      x.putImageData(img, 0, 0);
    }
    FX.panzoom(cv, {
      pan(dx, dy) { if (s.rotate) view.pan(dy, -dx, ctx.ch()); else view.pan(dx, dy, ctx.ch()); clear(); },
      zoom(f, mx, my) { const W2 = ctx.cw(), H2 = ctx.ch(); if (s.rotate) { const u0 = view.upp(H2), wx = view.cx + (my - H2 / 2) * u0, wy = view.cy + (mx - W2 / 2) * u0; view.h /= f; const u1 = view.upp(H2); view.cx = wx - (my - H2 / 2) * u1; view.cy = wy - (mx - W2 / 2) * u1; } else view.zoom(f, mx, my, W2, H2); clear(); },
    });
    size();
    return {
      resize: size,
      param(k) { if (['gamma', 'exposure', 'pal'].includes(k)) return; clear(); },
      action(a) { if (a === 'clear') clear(); if (a === 'view') { view.reset(); clear(); } },
      frame() { work(); if (++fr % 5 === 0) draw(); ctx.status(`${(samples / 1e6).toFixed(2)} miljoen monsters`); },
      destroy() { }
    };
  }
});

/* ======================= 3D-fractals (raymarching) ======================= */
FX.register({
  id: 'fractals-3d', group: '3D-fractals', name: 'Mandelbulb, Mandelbox en Menger-spons',
  blurb: 'Driedimensionale fractals, getekend met raymarching: voor elke pixel loopt een lichtstraal veilig in stappen naar het oppervlak dankzij een afstandsschatting.',
  info: `<p>Voor deze vormen bestaat geen formule voor het oppervlak. Wel kun je voor elk punt <b>schatten hoe ver het dichtstbijzijnde stuk fractal is</b> (de afstandsschatting, DE). Een lichtstraal neemt steeds een stap zo groot als die afstand, en kan zo nooit door het oppervlak schieten. Is de afstand kleiner dan een pixel, dan heb je het oppervlak geraakt. Daarna berekenen we de normaal, zachte schaduwen en ambient occlusion.</p>
  <p><b>Mandelbulb</b> (White en Nylander, 2009): Mandelbrot in 3D met bolcoördinaten; z ← zⁿ + c, waarbij zⁿ de hoeken vermenigvuldigt met n en de straal tot de macht n neemt. <b>Mandelbox</b> (Lowe, 2010): steeds "vouwen" in een doos en een bol, schalen en optellen. <b>Menger-spons</b>: haal uit elke kubus het midden en de middelste kruisen weg; de dimensie is log 20 / log 3 ≈ 2.73.</p>
  <p>Sleep om te draaien, scroll om in te zoomen. Als je stilstaat, wordt het beeld automatisch scherper (anti-aliasing door middeling).</p>`,
  defaults: { type: 'bulb', power: 8, iter: 10, boxScale: -1.8, minR: 0.5, steps: 220, detail: 1, shadows: true, ao: true, glow: 0.4, colA: '#e7b26b', colB: '#3a6ea5', fog: 0.15, animPower: false, res: 1, lightA: 40 },
  params: [
    { type: 'buttons', items: [['view', 'Camera resetten']] },
    { key: 'type', type: 'select', label: 'Fractal', options: [['bulb', 'Mandelbulb'], ['box', 'Mandelbox'], ['menger', 'Menger-spons'], ['julia', 'Quaternion-Julia']] },
    { key: 'power', type: 'range', label: 'Macht n', min: 2, max: 16, step: 0.01, show: s => s.type === 'bulb' },
    { key: 'animPower', type: 'check', label: 'Macht laten veranderen (animatie)', show: s => s.type === 'bulb' },
    { key: 'boxScale', type: 'range', label: 'Schaal', min: -3, max: 3, step: 0.001, show: s => s.type === 'box' },
    { key: 'minR', type: 'range', label: 'Minimale straal', min: 0.05, max: 1, step: 0.001, show: s => s.type === 'box' },
    { key: 'iter', type: 'range', label: 'Iteraties', min: 1, max: 30, step: 1, int: true },
    { type: 'head', label: 'Licht en kleur' },
    { key: 'colA', type: 'color', label: 'Kleur 1' },
    { key: 'colB', type: 'color', label: 'Kleur 2' },
    { key: 'lightA', type: 'range', label: 'Lichtrichting (°)', min: 0, max: 360, step: 1 },
    { key: 'shadows', type: 'check', label: 'Zachte schaduwen' },
    { key: 'ao', type: 'check', label: 'Ambient occlusion' },
    { key: 'glow', type: 'range', label: 'Gloed', min: 0, max: 2, step: 0.01 },
    { key: 'fog', type: 'range', label: 'Nevel', min: 0, max: 1, step: 0.01 },
    { type: 'head', label: 'Kwaliteit' },
    { key: 'steps', type: 'range', label: 'Max. stappen per straal', min: 40, max: 600, step: 1, int: true },
    { key: 'detail', type: 'range', label: 'Detail', min: 0.2, max: 4, step: 0.01, log: true },
    { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.25, max: 2, step: 0.25 },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    const P = FX.gl.program(gl, FX.GLSL_HEAD + `
uniform vec3 ro, fw, rt, up, colA, colB, L; uniform float fov, power, boxScale, minR, detail, glowK, fogK, frame; uniform int type, iter, steps, shadows, ao; uniform vec2 res, jit;
uniform sampler2D prev; uniform float blend;
out vec4 o;
vec4 trap;
float DE(vec3 p){
  trap=vec4(1e9);
  if(type==0){ vec3 z=p; float dr=1., r=0.;
    for(int i=0;i<iter;i++){ r=length(z); if(r>2.) break;
      float th=acos(clamp(z.z/r,-1.,1.))*power, ph=atan(z.y,z.x)*power; dr=pow(r,power-1.)*power*dr+1.;
      z=pow(r,power)*vec3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th))+p; trap=min(trap,vec4(abs(z),dot(z,z))); }
    return .5*log(r)*r/dr; }
  if(type==1){ vec4 z=vec4(p,1.); float m2=minR*minR;
    for(int i=0;i<iter;i++){ z.xyz=clamp(z.xyz,-1.,1.)*2.-z.xyz; float r2=dot(z.xyz,z.xyz);
      if(r2<m2) z*=1./m2; else if(r2<1.) z*=1./r2;
      z=z*boxScale+vec4(p,1.); trap=min(trap,vec4(abs(z.xyz),r2)); }
    return (length(z.xyz)-abs(boxScale-1.))/abs(z.w)-pow(abs(boxScale),float(1-iter)); }
  if(type==2){ vec3 q=abs(p)-1.; float d=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); float sc=1.;
    for(int i=0;i<iter;i++){ vec3 a=mod(p*sc,2.)-1.; sc*=3.; vec3 r=abs(1.-3.*abs(a));
      float da=max(r.x,r.y), db=max(r.y,r.z), dc=max(r.z,r.x); float c=(min(da,min(db,dc))-1.)/sc;
      if(c>d){ d=c; trap=vec4(abs(a),float(i)); } }
    return d; }
  /* quaternion-Julia q ← q² + c */
  vec4 z=vec4(p,0.), c=vec4(-0.291,-0.399,0.339,0.437);
  float md2=1.; float mz2=dot(z,z);
  for(int i=0;i<iter;i++){ md2*=4.*mz2; z=vec4(z.x*z.x-dot(z.yzw,z.yzw), 2.*z.x*z.yzw)+c; mz2=dot(z,z); trap=min(trap,vec4(abs(z.xyz),mz2)); if(mz2>4.) break; }
  return .25*sqrt(mz2/md2)*log(mz2);
}
vec3 nrm(vec3 p, float e){ vec2 k=vec2(1.,-1.); return normalize(k.xyy*DE(p+k.xyy*e)+k.yyx*DE(p+k.yyx*e)+k.yxy*DE(p+k.yxy*e)+k.xxx*DE(p+k.xxx*e)); }
float shadow(vec3 p, vec3 l, float e){ float r=1., t=e*20.; for(int i=0;i<64;i++){ float h=DE(p+l*t); if(h<e*.5) return 0.; r=min(r,10.*h/t); t+=clamp(h,e,.2); if(t>4.) break; } return clamp(r,0.,1.); }
float occl(vec3 p, vec3 n){ float a=0., w=1.; for(int i=1;i<=5;i++){ float h=.012*float(i)*float(i); a+=w*(h-DE(p+n*h)); w*=.6; } return clamp(1.-a*6.,0.,1.); }
void main(){
  vec2 q=(gl_FragCoord.xy+jit-.5*res)/res.y;
  vec3 rd=normalize(fw+fov*(q.x*rt+q.y*up));
  float t=0., pix=fov/res.y*detail, d=0.; int i; float glow=0.;
  /* begrenzende bol */
  float b=dot(ro,rd), cc=dot(ro,ro)-(type==2?3.2:type==1?40.:4.5), disc=b*b-cc;
  vec3 bg=mix(vec3(.025,.028,.035),vec3(.07,.075,.09),q.y*.5+.5);
  vec3 col=bg; bool hit=false;
  if(disc>0.){
    t=max(0.,-b-sqrt(disc)); float tmax=-b+sqrt(disc);
    for(i=0;i<steps;i++){ vec3 p=ro+rd*t; d=DE(p); float e=pix*t; if(d<e){ hit=true; break; } t+=d*.9; glow+=1./float(steps); if(t>tmax) break; }
    if(hit){
      vec3 p=ro+rd*t; float e=max(pix*t,1e-5); vec3 n=nrm(p,e*.5);
      vec3 base=mix(colA,colB,clamp(type==2? trap.w/float(iter) : sqrt(trap.w)*.35 + trap.x*.3,0.,1.));
      float dif=max(dot(n,L),0.), sh = shadows==1 ? shadow(p+n*e*2.,L,e) : 1., oc = ao==1 ? occl(p,n) : 1.;
      vec3 h=normalize(L-rd); float spec=pow(max(dot(n,h),0.),40.)*.5;
      col=base*(.18*oc+1.05*dif*sh)+vec3(spec*sh)+base*.25*oc*max(n.z*.5+.5,0.)*vec3(.6,.7,1.);
      col=mix(col,bg,1.-exp(-fogK*t*t*.05));
    }
  }
  col+=glowK*glow*glow*vec3(.6,.75,1.)*1.5;
  col=pow(clamp(col,0.,1.),vec3(1./1.6));
  vec3 pr=texelFetch(prev,ivec2(gl_FragCoord.xy),0).rgb;
  o=vec4(mix(pr,col,blend),1.);
}`);
    const show = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D T; out vec4 o; void main(){ o=texture(T,uv); }`);
    const cam = { yaw: 0.8, pitch: 0.35, dist: 2.6, min: 0.02, max: 12 };
    let acc, W, H, n = 0, moving = 0, palT = 0, lastKey = '';
    FX.orbitCam(cv, cam, () => { n = 0; moving = 6; });
    function size() { const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; FX.gl.freePP(gl, acc); acc = FX.gl.pingpong(gl, W, H, 1, { internal: gl.RGBA16F, type: gl.HALF_FLOAT }); n = 0; }
    size();
    const hex = c => [1, 3, 5].map(i => Math.pow(parseInt(c.substr(i, 2), 16) / 255, 1.6));
    const H2 = [[0.5, 0.333], [0.25, 0.667], [0.75, 0.111], [0.125, 0.444], [0.625, 0.778], [0.375, 0.222], [0.875, 0.556], [0.0625, 0.889], [0.5625, 0.037], [0.3125, 0.37], [0.8125, 0.704], [0.1875, 0.148], [0.6875, 0.481], [0.4375, 0.815], [0.9375, 0.259], [0.03125, 0.593]];
    return {
      resize: size,
      param(k) {
        if (k === 'res') { size(); return; }
        if (k === 'type') { cam.dist = s.type === 'box' ? 9 : s.type === 'menger' ? 3.4 : 2.6; }
        n = 0;
      },
      action(a) { if (a === 'view') { Object.assign(cam, { yaw: 0.8, pitch: 0.35, dist: s.type === 'box' ? 9 : s.type === 'menger' ? 3.4 : 2.6 }); n = 0; } },
      frame(dt) {
        if (s.animPower && s.type === 'bulb') { palT += dt; s.power = 6 + 4 * Math.sin(palT * 0.3); n = 0; if ((palT * 10 | 0) % 3 === 0) ctx.sync(); }
        if (n >= 16) { show.use().set({ T: acc.a.texs[0] }).draw(null); ctx.status(`klaar · 16 monsters per pixel`); return; }
        const ce = Math.cos(cam.pitch), ro = [cam.dist * ce * Math.cos(cam.yaw), cam.dist * ce * Math.sin(cam.yaw), cam.dist * Math.sin(cam.pitch)];
        const nz = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const fw = nz(ro.map(v => -v)), rt = nz(cr(fw, [0, 0, 1])), up = cr(rt, fw);
        const la = s.lightA * Math.PI / 180, L = nz([Math.cos(la + cam.yaw), Math.sin(la + cam.yaw), 0.9]);
        const jit = n === 0 ? [0, 0] : [H2[n % 16][0] - 0.5, H2[n % 16][1] - 0.5];
        P.use().set({ ro, fw, rt, up, L, fov: 0.9, res: [W, H], jit, power: s.power, boxScale: s.boxScale, minR: s.minR, detail: s.detail * (moving > 0 ? 2 : 1), glowK: s.glow, fogK: s.fog, type: ['bulb', 'box', 'menger', 'julia'].indexOf(s.type), iter: s.iter | 0, steps: moving > 0 ? Math.min(s.steps | 0, 160) : s.steps | 0, shadows: s.shadows ? 1 : 0, ao: s.ao ? 1 : 0, colA: hex(s.colA), colB: hex(s.colB), prev: acc.a.texs[0], blend: 1 / (n + 1) }).draw(acc.b);
        acc.swap(); n++; if (moving > 0) { moving--; n = 0; }
        show.use().set({ T: acc.a.texs[0] }).draw(null);
        ctx.status(`${{ bulb: 'Mandelbulb, n = ' + s.power.toFixed(2), box: 'Mandelbox, schaal ' + s.boxScale, menger: 'Menger-spons', julia: 'Quaternion-Julia' }[s.type]} · afstand ${cam.dist.toFixed(3)} · monster ${n}/16`);
      },
      destroy() { FX.gl.lose(gl); }
    };
  }
});
