/* ======================= 3D vreemde attractoren ======================= */
FX.SYS = {
  lorenz: { name: 'Lorenz', p: [['σ', 10, 0, 30], ['ρ', 28, 0, 100], ['β', 8 / 3, 0, 10]], c: [0, 0, 25], size: 28, dt: 0.004, start: [1, 1, 1], f: (v, p) => [p[0] * (v[1] - v[0]), v[0] * (p[1] - v[2]) - v[1], v[0] * v[1] - p[2] * v[2]], eq: 'ẋ = σ(y − x), ẏ = x(ρ − z) − y, ż = xy − βz' },
  rossler: { name: 'Rössler', p: [['a', 0.2, -0.5, 0.5], ['b', 0.2, 0, 2], ['c', 5.7, 1, 20]], c: [0, 0, 4], size: 16, dt: 0.01, start: [1, 1, 0], f: (v, p) => [-v[1] - v[2], v[0] + p[0] * v[1], p[1] + v[2] * (v[0] - p[2])], eq: 'ẋ = −y − z, ẏ = x + ay, ż = b + z(x − c)' },
  aizawa: { name: 'Aizawa', p: [['a', 0.95, 0, 2], ['b', 0.7, 0, 2], ['c', 0.6, 0, 2], ['d', 3.5, 0, 6], ['e', 0.25, 0, 1], ['f', 0.1, 0, 1]], c: [0, 0, 0.6], size: 1.6, dt: 0.01, start: [0.1, 0, 0], f: (v, p) => { const [x, y, z] = v; return [(z - p[1]) * x - p[3] * y, p[3] * x + (z - p[1]) * y, p[2] + p[0] * z - z * z * z / 3 - (x * x + y * y) * (1 + p[4] * z) + p[5] * z * x * x * x]; }, eq: 'ẋ = (z − b)x − dy, ẏ = dx + (z − b)y, ż = c + az − z³/3 − (x² + y²)(1 + ez) + fzx³' },
  thomas: { name: 'Thomas (cyclisch symmetrisch)', p: [['b', 0.208186, 0.01, 0.35]], c: [0, 0, 0], size: 4.5, dt: 0.04, start: [0.1, 0, 0], f: (v, p) => [Math.sin(v[1]) - p[0] * v[0], Math.sin(v[2]) - p[0] * v[1], Math.sin(v[0]) - p[0] * v[2]], eq: 'ẋ = sin y − bx, ẏ = sin z − by, ż = sin x − bz' },
  halvorsen: { name: 'Halvorsen', p: [['a', 1.89, 1, 3]], c: [-2, -2, -2], size: 9, dt: 0.005, start: [-1.48, -1.51, 2.04], f: (v, p) => { const [x, y, z] = v, a = p[0]; return [-a * x - 4 * y - 4 * z - y * y, -a * y - 4 * z - 4 * x - z * z, -a * z - 4 * x - 4 * y - x * x]; }, eq: 'ẋ = −ax − 4y − 4z − y², (cyclisch voor y en z)' },
  chen: { name: 'Chen', p: [['a', 35, 20, 50], ['b', 3, 0.5, 8], ['c', 28, 15, 35]], c: [0, 0, 22], size: 30, dt: 0.0015, start: [-10, 0, 37], f: (v, p) => [p[0] * (v[1] - v[0]), (p[2] - p[0]) * v[0] - v[0] * v[2] + p[2] * v[1], v[0] * v[1] - p[1] * v[2]], eq: 'ẋ = a(y − x), ẏ = (c − a)x − xz + cy, ż = xy − bz' },
  dadras: { name: 'Dadras', p: [['a', 3, 0, 6], ['b', 2.7, 0, 5], ['c', 1.7, 0, 4], ['d', 2, 0, 4], ['e', 9, 4, 14]], c: [0, 0, 0], size: 10, dt: 0.005, start: [1.1, 2.1, -2], f: (v, p) => { const [x, y, z] = v; return [y - p[0] * x + p[1] * y * z, p[2] * y - x * z + z, p[3] * x * y - p[4] * z]; }, eq: 'ẋ = y − ax + byz, ẏ = cy − xz + z, ż = dxy − ez' },
};
FX.SYS_GLSL = `
uniform int sys; uniform float p[6];
vec3 F(vec3 v){ float x=v.x,y=v.y,z=v.z;
  if(sys==0) return vec3(p[0]*(y-x), x*(p[1]-z)-y, x*y-p[2]*z);
  if(sys==1) return vec3(-y-z, x+p[0]*y, p[1]+z*(x-p[2]));
  if(sys==2) return vec3((z-p[1])*x-p[3]*y, p[3]*x+(z-p[1])*y, p[2]+p[0]*z-z*z*z/3.-(x*x+y*y)*(1.+p[4]*z)+p[5]*z*x*x*x);
  if(sys==3) return vec3(sin(y)-p[0]*x, sin(z)-p[0]*y, sin(x)-p[0]*z);
  if(sys==4) return vec3(-p[0]*x-4.*y-4.*z-y*y, -p[0]*y-4.*z-4.*x-z*z, -p[0]*z-4.*x-4.*y-x*x);
  if(sys==5) return vec3(p[0]*(y-x), (p[2]-p[0])*x-x*z+p[2]*y, x*y-p[1]*z);
  return vec3(y-p[0]*x+p[1]*y*z, p[2]*y-x*z+z, p[3]*x*y-p[4]*z);
}`;
FX.mat = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
  look(e, c, up) {
    const sub = (a, b) => a.map((v, i) => v - b[i]), nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = nrm(sub(e, c)), x = nrm(cr(up, z)), y = cr(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  },
  mul(a, b) { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; },
};
FX.orbitCam = function (el, cam, onChange) {
  FX.panzoom(el, {
    pan(dx, dy) { cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.55, Math.min(1.55, cam.pitch + dy * 0.008)); onChange(); },
    zoom(f) { cam.dist = Math.max(cam.min ?? 0.05, Math.min(cam.max ?? 50, cam.dist / f)); onChange(); },
  });
};

FX.register({
  autoRes: true, id: 'attractor-3d', group: 'Vreemde attractoren', name: 'Lorenz en andere 3D-attractoren',
  blurb: 'Honderdduizenden deeltjes volgen dezelfde differentiaalvergelijking. Begin ze als één klein wolkje en zie hoe het vlindereffect ze over de hele attractor uitsmeert.',
  info: `<p>Een <b>vreemde attractor</b> is een vorm waar een chaotisch systeem naartoe getrokken wordt, maar waarop het nooit tot rust komt en zich nooit precies herhaalt. Zijn dimensie is niet geheel: de Lorenz-attractor heeft dimensie ≈ 2.06. Het is dus een fractal.</p>
  <p>Edward Lorenz vond hem in 1963 in een sterk vereenvoudigd weermodel. Twee bijna gelijke beginpunten lopen al snel ver uit elkaar: het <b>vlindereffect</b>. Bij "klein wolkje" beginnen alle deeltjes binnen een piepklein bolletje. Hun kleur hoort bij hun startplek, dus kun je volgen hoe het wolkje wordt uitgerekt, gevouwen en over de hele attractor verspreid.</p>
  <p>Bij "één lange baan" tekenen we één baan van honderdduizenden stappen als dunne lichtlijn, de klassieke weergave.</p>
  <p>Sleep om te draaien, scroll om te zoomen. Verander ρ bij Lorenz: onder ρ ≈ 24.74 zijn er stabiele evenwichten, erboven chaos.</p>`,
  defaults: { sys: 'lorenz', running: true, p0: null, mode: 'cloud', ghost: true, count: 262144, cluster: 0.001, steps: 3, speed: 2, ptSize: 1.5, bright: 1, fade: 0.85, color: 'index', pal: 'regenboog', spin: true, lineN: 300000 },
  params: () => {
    const base = [
      { type: 'buttons', items: [['restart', 'Opnieuw loslaten'], ['toggle', 'Pauze / verder']] },
      { key: 'sys', type: 'select', label: 'Systeem', options: Object.entries(FX.SYS).map(([k, v]) => [k, v.name]) },
      { type: 'slot', key: 'eq' },
      { type: 'head', label: 'Parameters' },
    ];
    const pp = [0, 1, 2, 3, 4, 5].map(i => ({ key: 'p' + i, type: 'range', label: 'p' + i, min: 0, max: 1, step: 0.0001, show: s => i < FX.SYS[s.sys].p.length, dyn: i }));
    return [...base, ...pp,
      { type: 'buttons', items: [['defp', 'Standaardwaarden']] },
      { type: 'head', label: 'Weergave' },
      { key: 'mode', type: 'select', label: 'Weergave', options: [['cloud', 'Deeltjes uit één klein wolkje (vlindereffect)'], ['spread', 'Deeltjes verspreid door de ruimte'], ['line', 'Eén lange baan']] },
      { key: 'ghost', type: 'check', label: 'Vorm van de attractor zacht op de achtergrond', show: s => s.mode !== 'line' },
      { key: 'count', type: 'select', label: 'Aantal deeltjes', options: [[16384, '16 duizend'], [65536, '65 duizend'], [262144, '262 duizend'], [1048576, '1 miljoen']], show: s => s.mode !== 'line' },
      { key: 'cluster', type: 'range', label: 'Grootte van het wolkje', min: 1e-7, max: 1, log: true, show: s => s.mode === 'cloud' },
      { key: 'lineN', type: 'range', label: 'Lengte van de baan (stappen)', min: 10000, max: 2000000, step: 1, int: true, log: true, show: s => s.mode === 'line' },
      { key: 'color', type: 'select', label: 'Kleur', options: [['index', 'Naar startplek'], ['speed', 'Naar snelheid']] },
      { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('cyc') },
      { key: 'ptSize', type: 'range', label: 'Puntgrootte', min: 0.5, max: 6, step: 0.1, show: s => s.mode !== 'line' },
      { key: 'bright', type: 'range', label: 'Helderheid', min: 0.05, max: 10, step: 0.01, log: true },
      { key: 'fade', type: 'range', label: 'Sporen', min: 0, max: 0.99, step: 0.01, show: s => s.mode !== 'line' },
      { key: 'speed', type: 'range', label: 'Snelheid', min: 0.05, max: 5, step: 0.01, log: true, show: s => s.mode !== 'line' },
      { key: 'spin', type: 'check', label: 'Langzaam ronddraaien' },
    ];
  },
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    let S = FX.SYS[s.sys];
    const setP = (def) => { S = FX.SYS[s.sys]; S.p.forEach((q, i) => { if (def || s['p' + i] === undefined || s._sys !== s.sys) s['p' + i] = q[1]; }); s._sys = s.sys; };
    setP(false);
    const relabel = () => { ctx.relabel(Object.fromEntries(S.p.map((q, i) => ['p' + i, { label: q[0], min: q[2], max: q[3] }]))); ctx.slot('eq').innerHTML = `<p class="note">${S.eq}</p>`; };
    relabel();
    const upd = FX.gl.program(gl, FX.GLSL_HEAD + FX.SYS_GLSL + `
uniform sampler2D A; uniform int steps; uniform float dt; uniform vec3 start;
out vec4 o;
void main(){ vec4 q=texelFetch(A,ivec2(gl_FragCoord.xy),0); vec3 v=q.xyz;
  for(int i=0;i<steps;i++){ vec3 k1=F(v),k2=F(v+.5*dt*k1),k3=F(v+.5*dt*k2),k4=F(v+dt*k3); v+=dt/6.*(k1+2.*k2+2.*k3+k4); }
  if(any(isnan(v)) || length(v)>1e4) v=start+fract(sin(q.w*vec3(12.9898,78.233,37.719))*43758.5453)*1e-3;
  o=vec4(v,q.w); }`);
    const VS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D A, pal; uniform mat4 M; uniform int side, colorMode; uniform float ptSize, n;
out vec3 col;
${FX.SYS_GLSL}
void main(){ ivec2 ip=ivec2(gl_VertexID%side, gl_VertexID/side); vec4 q=texelFetch(A,ip,0);
  gl_Position=M*vec4(q.xyz,1.); gl_PointSize=ptSize;
  float t = colorMode==0 ? q.w*.85 : clamp(length(F(q.xyz))/n, 0., 1.)*.85;
  col=texture(pal,vec2(t,.5)).rgb; }`;
    const pts = FX.gl.program(gl, `#version 300 es
precision highp float; in vec3 col; uniform float bright; out vec4 o;
void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,.2,length(d)); o=vec4(col*bright*a*.08,1.); }`, VS);
    const LVS = `#version 300 es
precision highp float; precision highp sampler2D; in vec4 pos; uniform mat4 M; uniform sampler2D pal; uniform int colorMode; uniform float n; out vec3 col;
void main(){ gl_Position=M*vec4(pos.xyz,1.); col=texture(pal,vec2((colorMode==0?pos.w:clamp(pos.w,0.,1.))*.85,.5)).rgb; }`;
    const lines = FX.gl.program(gl, `#version 300 es
precision highp float; in vec3 col; uniform float bright; out vec4 o; void main(){ o=vec4(col*bright*.05,1.); }`, LVS);
    const fadeP = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D T; uniform float k; out vec4 o; void main(){ o=texture(T,uv)*k; }`);
    const tone = FX.gl.program(gl, FX.GLSL_HEAD + `uniform sampler2D T; out vec4 o; void main(){ vec3 c=texture(T,uv).rgb; o=vec4(pow(1.-exp(-c),vec3(1./1.6)),1.); }`);
    let pp, side, acc, W, H, palTex, palKey = '', lineBuf = null, lineCount = 0, calm = 0;
    const cam = { yaw: 0.6, pitch: 0.25, dist: 2.6, min: 0.2, max: 20 };
    let camMoved = true;
    FX.orbitCam(cv, cam, () => camMoved = true);
    function onAttractor() { let v = S.start.slice(); const p = S.p.map((_, i) => s['p' + i]); for (let i = 0; i < 3000; i++) v = rk(v, p, S.dt); return v; }
    function rk(v, p, dt) {
      const f = S.f, k1 = f(v, p), k2 = f(v.map((x, i) => x + .5 * dt * k1[i]), p), k3 = f(v.map((x, i) => x + .5 * dt * k2[i]), p), k4 = f(v.map((x, i) => x + dt * k3[i]), p);
      return v.map((x, i) => x + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    }
    function initParticles() {
      buildLine();
      if (s.mode === 'line') return;
      side = Math.round(Math.sqrt(+s.count)); FX.gl.freePP(gl, pp);
      const N = side * side, d = new Float32Array(N * 4), r = FX.rng(3), c0 = onAttractor();
      for (let i = 0; i < N; i++) {
        let v;
        if (s.mode === 'cloud') { let a, b, c; do { a = r() * 2 - 1; b = r() * 2 - 1; c = r() * 2 - 1; } while (a * a + b * b + c * c > 1); v = [c0[0] + a * s.cluster * S.size, c0[1] + b * s.cluster * S.size, c0[2] + c * s.cluster * S.size]; d[i * 4 + 3] = (a + 1) / 2 * 0.6 + (b + 1) / 2 * 0.25 + (c + 1) / 2 * 0.15; }
        else { v = [S.c[0] + (r() - .5) * S.size * 2, S.c[1] + (r() - .5) * S.size * 2, S.c[2] + (r() - .5) * S.size * 2]; d[i * 4 + 3] = i / N; }
        d.set(v, i * 4);
      }
      pp = FX.gl.pingpong(gl, side, side, 1);
      gl.bindTexture(gl.TEXTURE_2D, pp.a.texs[0]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RGBA, gl.FLOAT, d);
      clearAcc();
    }
    /* de baan groeit in hapjes, zodat een schuifje nooit blijft haken */
    let line = null, lineN = 0;
    function buildLine() {
      const N = s.mode === 'line' ? s.lineN | 0 : 150000, p = S.p.map((_, i) => s['p' + i]);
      if (!lineBuf) lineBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); if (N !== lineN) { gl.bufferData(gl.ARRAY_BUFFER, N * 16, gl.DYNAMIC_DRAW); lineN = N; }
      let v = onAttractor(), w = v, mx = 1e-9; for (let i = 0; i < 1500; i++) { w = rk(w, p, S.dt); const q = Math.hypot(...S.f(w, p)); if (q > mx) mx = q; }
      line = { N, p, v, mx: mx * 1.05, i: 0 }; lineCount = 0; growLine(10);
    }
    function growLine(ms) {
      const t0 = performance.now(), L = line, f = S.f, h = S.dt, a = [0, 0, 0], v = L.v.slice(), p = L.p, C = 4000, d = new Float32Array(C * 4);
      while (L.i < L.N && performance.now() - t0 < ms) {
        const n = Math.min(C, L.N - L.i);
        for (let i = 0; i < n; i++) {
          const k1 = f(v, p); a[0] = v[0] + .5 * h * k1[0]; a[1] = v[1] + .5 * h * k1[1]; a[2] = v[2] + .5 * h * k1[2];
          const k2 = f(a, p); a[0] = v[0] + .5 * h * k2[0]; a[1] = v[1] + .5 * h * k2[1]; a[2] = v[2] + .5 * h * k2[2];
          const k3 = f(a, p); a[0] = v[0] + h * k3[0]; a[1] = v[1] + h * k3[1]; a[2] = v[2] + h * k3[2];
          const k4 = f(a, p); for (let q = 0; q < 3; q++) v[q] += h / 6 * (k1[q] + 2 * k2[q] + 2 * k3[q] + k4[q]);
          if (!isFinite(v[0])) { v[0] = S.start[0]; v[1] = S.start[1]; v[2] = S.start[2]; }
          const o = i * 4; d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = s.color === 'index' ? (L.i + i) / L.N : Math.min(1, Math.sqrt(k1[0] * k1[0] + k1[1] * k1[1] + k1[2] * k1[2]) / L.mx);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferSubData(gl.ARRAY_BUFFER, L.i * 16, d, 0, n * 4); L.i += n;
      }
      L.v = v; lineCount = L.i; calm = 0;
    }
    function drawLine(M, br) {
      lines.use().set({ M, pal: palTex, colorMode: s.color === 'index' ? 0 : 1, bright: br });
      gl.bindVertexArray(vao2); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
      const loc = gl.getAttribLocation(lines.p, 'pos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINE_STRIP, 0, lineCount); gl.bindVertexArray(gl.vao);
    }
    function clearAcc() { if (!acc) return; gl.bindFramebuffer(gl.FRAMEBUFFER, acc.a.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    function size() { const r = ctx.size(1); W = r.w; H = r.h; cv.width = W; cv.height = H; FX.gl.freePP(gl, acc); acc = FX.gl.pingpong(gl, W, H, 1, { internal: gl.RGBA16F, type: gl.HALF_FLOAT, filter: gl.LINEAR }); clearAcc(); calm = 0; }
    function matrix() {
      const e = [S.c[0] + cam.dist * S.size * Math.cos(cam.pitch) * Math.cos(cam.yaw), S.c[1] + cam.dist * S.size * Math.cos(cam.pitch) * Math.sin(cam.yaw), S.c[2] + cam.dist * S.size * Math.sin(cam.pitch)];
      return FX.mat.mul(FX.mat.persp(0.8, W / H, S.size * 0.02, S.size * 40), FX.mat.look(e, S.c, [0, 0, 1]));
    }
    const vao2 = gl.createVertexArray();
    size(); initParticles();
    return {
      resize() { size(); },
      param(k) {
        if (k === 'sys') { setP(true); relabel(); ctx.sync(); initParticles(); return; }
        if (['pal', 'bright', 'ptSize', 'fade', 'speed', 'spin', 'ghost'].includes(k)) return;
        if (/^p\d$/.test(k) || k === 'lineN' || k === 'color') { buildLine(); return; } /* de deeltjes stromen door in het nieuwe veld */
        initParticles();
      },
      action(a) {
        if (a === 'restart') { s.running = true; initParticles(); }
        if (a === 'toggle') s.running = !s.running;
        if (a === 'defp') { setP(true); ctx.sync(); initParticles(); }
      },
      frame(dt) {
        if (s.pal !== palKey) { palTex = FX.palTex(gl, 'cyc', s.pal, palTex); palKey = s.pal; }
        if (line.i < line.N) growLine(5);
        if (s.spin) { cam.yaw += dt * 0.15; camMoved = true; }
        calm = s.spin || camMoved || (s.running && s.mode !== 'line') ? 0 : calm + 1; camMoved = false;
        const p = new Float32Array(6); S.p.forEach((_, i) => p[i] = s['p' + i]);
        const sysI = Object.keys(FX.SYS).indexOf(s.sys), M = new Float32Array(matrix());
        gl.disable(gl.BLEND);
        if (s.mode === 'line') {
          gl.bindFramebuffer(gl.FRAMEBUFFER, acc.a.fb); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
          drawLine(M, s.bright * Math.min(4, 400000 / lineCount + 0.3)); gl.disable(gl.BLEND);
        } else {
          if (s.running) {
            const n = Math.max(1, Math.round(3 * s.speed));
            upd.use().set({ A: pp.a.texs[0], steps: n, dt: S.dt, sys: sysI, p, start: onAttractorCache() }).draw(pp.b); pp.swap();
          }
          fadeP.use().set({ T: acc.a.texs[0], k: s.fade }).draw(acc.b); acc.swap();
          gl.bindFramebuffer(gl.FRAMEBUFFER, acc.a.fb); gl.viewport(0, 0, W, H);
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
          if (s.ghost) drawLine(M, 0.16 * (1 - s.fade));
          pts.use().set({ A: pp.a.texs[0], pal: palTex, M, side, colorMode: s.color === 'index' ? 0 : 1, ptSize: s.ptSize * ctx.dpr(), n: S.size * 3, bright: s.bright / ctx.q * Math.min(8, 262144 / (side * side) * 0.6 + 0.4) * (1 - s.fade * 0.85), sys: sysI, p });
          gl.bindVertexArray(gl.vao); gl.drawArrays(gl.POINTS, 0, side * side * ctx.q | 0); gl.disable(gl.BLEND);
        }
        tone.use().set({ T: acc.a.texs[0] }).draw(null);
        ctx.status(`${S.name} · ${s.mode === 'line' ? lineCount.toLocaleString('nl') + ' stappen in één baan' : (side * side).toLocaleString('nl') + ' deeltjes'} · RK4, dt = ${S.dt}`);
      },
      idle: () => calm > 60 && line.i >= line.N, /* nagloeien laten uitdoven, dan stoppen met tekenen */
      destroy() { FX.gl.lose(gl); }
    };
    function onAttractorCache() { const k = s.sys + S.p.map((_, i) => s['p' + i]).join(); if (k !== onAttractorCache.k) { onAttractorCache.k = k; onAttractorCache.v = onAttractor(); } return onAttractorCache.v; }
  }
});

/* ======================= 2D vreemde attractoren ======================= */
FX.SYS2 = {
  clifford: { name: 'Clifford', f: (x, y, a, b, c, d) => [Math.sin(a * y) + c * Math.cos(a * x), Math.sin(b * x) + d * Math.cos(b * y)], eq: 'x ← sin(ay) + c·cos(ax),  y ← sin(bx) + d·cos(by)', pre: [[-1.4, 1.6, 1.0, 0.7], [1.7, 1.7, 0.06, 1.2], [1.5, -1.8, 1.6, 0.9], [-1.7, 1.3, -0.1, -1.2], [-1.8, -2.0, -0.5, -0.9]] },
  dejong: { name: 'Peter de Jong', f: (x, y, a, b, c, d) => [Math.sin(a * y) - Math.cos(b * x), Math.sin(c * x) - Math.cos(d * y)], eq: 'x ← sin(ay) − cos(bx),  y ← sin(cx) − cos(dy)', pre: [[1.4, -2.3, 2.4, -2.1], [2.01, -2.53, 1.61, -0.33], [-2.7, -0.09, -0.86, -2.2], [-2.24, 0.43, -0.65, -2.43], [-2, -2, -1.2, 2]] },
  svensson: { name: 'Johnny Svensson', f: (x, y, a, b, c, d) => [d * Math.sin(a * x) - Math.sin(b * y), c * Math.cos(a * x) + Math.cos(b * y)], eq: 'x ← d·sin(ax) − sin(by),  y ← c·cos(ax) + cos(by)', pre: [[1.5, -1.8, 1.6, 0.9], [-0.91, -1.29, -1.97, -1.56], [1.4, 1.56, 1.4, -6.56]] },
  tinkerbell: { name: 'Tinkerbell', f: (x, y, a, b, c, d) => [x * x - y * y + a * x + b * y, 2 * x * y + c * x + d * y], eq: 'x ← x² − y² + ax + by,  y ← 2xy + cx + dy', pre: [[0.9, -0.6013, 2.0, 0.5], [0.3, 0.6, 2.0, 0.27]], start: [-0.72, -0.64] },
  hopalong: { name: 'Hopalong (Martin)', f: (x, y, a, b, c) => [y - Math.sign(x) * Math.sqrt(Math.abs(b * x - c)), a - x], eq: 'x ← y − sign(x)·√|bx − c|,  y ← a − x', pre: [[-11, 0.05, 0.5, 0], [0.4, 1, 0, 0], [7.17, 8.44, 2.56, 0]], start: [0.1, 0.1] },
  bedhead: { name: 'Bedhead', f: (x, y, a, b) => [Math.sin(x * y / b) * y + Math.cos(a * x - y), x + Math.sin(y) / b], eq: 'x ← sin(xy/b)·y + cos(ax − y),  y ← x + sin(y)/b', pre: [[-0.81, -0.92, 0, 0], [-0.64, 0.76, 0, 0], [0.65343, 0.7345345, 0, 0]], start: [1, 1] },
};
FX.register({
  id: 'attractor-2d', group: 'Vreemde attractoren', name: '2D-attractoren (Clifford, De Jong…)',
  blurb: 'Vier getallen en twee regels. Miljoenen punten springen rond en vormen samen een fijn geweven, stoffig patroon.',
  info: `<p>Bij deze attractoren is de tijd niet continu: je springt steeds van punt naar punt met een vaste regel. Na een paar sprongen komt het punt op de attractor terecht en blijft het daar voor altijd rondzwerven, zonder zich ooit te herhalen.</p>
  <p>We tellen hoe vaak elk pixel geraakt wordt en tonen dat op een logaritmische schaal. Zo zie je zowel de drukke als de zeldzame delen. In de kleurmodus "richting" krijgt elk punt de kleur van de richting waarin het sprong.</p>
  <p>Druk op "Willekeurig" om nieuwe vormen te ontdekken. Niet elke combinatie is chaotisch: soms krijg je maar een paar punten of een simpele kromme.</p>`,
  defaults: { type: 'clifford', a: -1.4, b: 1.6, c: 1.0, d: 0.7, pal: 'magma', gamma: 0.6, exposure: 1, mode: 'dicht' },
  params: [
    { type: 'buttons', items: [['random', 'Willekeurig'], ['view', 'Beeld passend maken']] },
    { key: 'type', type: 'select', label: 'Systeem', options: Object.entries(FX.SYS2).map(([k, v]) => [k, v.name]) },
    { type: 'slot', key: 'eq' },
    { key: 'preset', type: 'select', label: 'Voorbeelden', options: s => [['', 'Kies…'], ...FX.SYS2[s.type].pre.map((p, i) => [String(i), p.map(v => v.toFixed(2)).join(', ')])] },
    { key: 'a', type: 'range', label: 'a', min: -12, max: 12, step: 0.0001 },
    { key: 'b', type: 'range', label: 'b', min: -12, max: 12, step: 0.0001 },
    { key: 'c', type: 'range', label: 'c', min: -12, max: 12, step: 0.0001 },
    { key: 'd', type: 'range', label: 'd', min: -12, max: 12, step: 0.0001, show: s => !['hopalong', 'bedhead'].includes(s.type) },
    { type: 'head', label: 'Weergave' },
    { key: 'mode', type: 'select', label: 'Kleur', options: [['dicht', 'Dichtheid (palet)'], ['kleur', 'Richting van de sprong']] },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('seq'), show: s => s.mode === 'dicht' },
    { key: 'gamma', type: 'range', label: 'Gamma', min: 0.2, max: 2, step: 0.01 },
    { key: 'exposure', type: 'range', label: 'Belichting', min: 0.05, max: 50, step: 0.01, log: true },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const x = cv.getContext('2d'); let W, H, view = new FX.View2D(0, 0, 2.5);
    const cloud = new FX.Cloud(ctx, x);
    const eq = () => ctx.slot('eq').innerHTML = `<p class="note">${FX.SYS2[s.type].eq}</p>`;
    function fit() {
      const T = FX.SYS2[s.type]; let [X, Y] = T.start || [0.1, 0.1], mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
      for (let i = 0; i < 60000; i++) { [X, Y] = T.f(X, Y, s.a, s.b, s.c, s.d); if (!isFinite(X) || Math.abs(X) > 1e6) break; if (i > 100) { mnx = Math.min(mnx, X); mxx = Math.max(mxx, X); mny = Math.min(mny, Y); mxy = Math.max(mxy, Y); } }
      if (!(mxx > mnx)) { mnx = -2; mxx = 2; mny = -2; mxy = 2; }
      const hh = Math.max((mxy - mny) / 2, (mxx - mnx) / 2 * H / W) * 1.08;
      view.set((mnx + mxx) / 2, (mny + mxy) / 2, hh || 2); restart();
    }
    function restart() { const u = view.upp(H), col = s.mode === 'kleur'; cloud.set({ kind: 'att2', type: s.type, p: [s.a, s.b, s.c, s.d], mode: s.mode, W, H, u, x0: view.cx - W / 2 * u, y0: view.cy + H / 2 * u, ch: col ? [0, 1, 2, 3] : [0], cap: 400 * W * H }); }
    function size() { const r = ctx.size(1); W = r.w; H = r.h; cv.width = W; cv.height = H; }
    FX.panzoom(cv, {
      pan(dx, dy) { view.pan(dx, dy, ctx.ch()); restart(); },
      zoom(f, mx, my) { view.zoom(f, mx, my, ctx.cw(), ctx.ch()); restart(); },
    });
    size(); fit(); eq();
    return {
      resize() { size(); fit(); },
      param(k) {
        if (['pal', 'gamma', 'exposure'].includes(k)) return;
        if (k === 'preset') { const p = FX.SYS2[s.type].pre[+s.preset]; s.preset = ''; if (p) [s.a, s.b, s.c, s.d] = p; ctx.sync(); fit(); return; }
        if (k === 'type') { [s.a, s.b, s.c, s.d] = FX.SYS2[s.type].pre[0]; ctx.rebuild(); eq(); fit(); return; }
        if (k === 'mode') { restart(); return; }
        fit();
      },
      action(a) {
        if (a === 'view') fit();
        if (a === 'random') {
          const T = FX.SYS2[s.type], r = Math.random, sc = ['hopalong'].includes(s.type) ? 10 : ['tinkerbell', 'bedhead'].includes(s.type) ? 1 : 3;
          for (let tries = 0; tries < 200; tries++) {
            const q = [(r() * 2 - 1) * sc, (r() * 2 - 1) * sc, (r() * 2 - 1) * sc, (r() * 2 - 1) * sc];
            /* chaotisch? schat de Lyapunov-exponent */
            let [X, Y] = T.start || [0.1, 0.1], X2 = X + 1e-7, Y2 = Y, l = 0, ok = true; const seen = new Set();
            for (let i = 0; i < 3000; i++) { [X, Y] = T.f(X, Y, ...q); [X2, Y2] = T.f(X2, Y2, ...q); if (!isFinite(X) || Math.abs(X) > 1e5) { ok = false; break; } const dd = Math.hypot(X2 - X, Y2 - Y) || 1e-30; if (i > 200) l += Math.log(dd / 1e-7); X2 = X + (X2 - X) * 1e-7 / dd; Y2 = Y + (Y2 - Y) * 1e-7 / dd; if (i > 2000) seen.add(Math.round(X * 300) + ',' + Math.round(Y * 300)); }
            if (ok && l / 2800 > 0.05 && seen.size > 600) { [s.a, s.b, s.c, s.d] = q; break; }
          }
          ctx.sync(); fit();
        }
      },
      frame() {
        cloud.style({ pal: s.pal, gamma: s.gamma, exposure: s.exposure, mode: s.mode }); cloud.flush();
        ctx.status(`${(cloud.total / 1e6).toFixed(1)} miljoen punten · a=${FX.fmt(s.a)} b=${FX.fmt(s.b)} c=${FX.fmt(s.c)} d=${FX.fmt(s.d)}`);
      },
      idle: () => cloud.idle(),
      destroy() { cloud.destroy(); }
    };
  }
});
