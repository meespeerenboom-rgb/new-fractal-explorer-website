/* ======================= Magnetische slinger ======================= */
FX.register({
  autoRes: true, id: 'magnetische-slinger', group: 'Chaos in de natuurkunde', name: 'Magnetische slinger',
  blurb: 'Een ijzeren kogel slingert boven een paar magneten en komt uiteindelijk bij één ervan tot rust. Bij welke? Dat geeft een fractal met verweven kleurbanden.',
  info: `<p>Dit is het beroemde experiment uit de video over chaos, fractals en natuurkunde. Er hangt een slinger boven de tafel met daaronder (standaard) drie magneten. Je laat de kogel los op een bepaalde plek. Door de wrijving stopt hij altijd boven een van de magneten. Elke pixel krijgt de kleur van de magneet waar de kogel <b>vanaf die beginplek</b> eindigt.</p>
  <p>Dicht bij een magneet is het antwoord simpel: grote egale vlakken. Maar ertussenin wisselen de kleuren elkaar oneindig vaak af, en op elk zoomniveau zie je hetzelfde soort patroon terug. De grens tussen de aantrekkingsgebieden is een fractal. Een minieme verandering van de startplek kan de uitkomst volledig omgooien: chaos.</p>
  <p>Het model: de kogel beweegt in het vlak (x, y) op hoogte <i>h</i> boven de magneten. Op de kogel werken een terugdrijvende veer (de zwaartekracht bij kleine uitslagen) −k·r, wrijving −b·v, en per magneet een aantrekking s·(mᵢ − r)/(|mᵢ − r|² + h²)^{3/2}.</p>
  <p>Bij "kleur nu" zie je het beeld <b>ontstaan</b>: elke pixel toont de magneet waar zijn kogel op dit moment het dichtst bij is. Daarna bevriest het beeld. De helderheid toont hoe lang een kogel nodig had om tot rust te komen.</p>
  <p><b>De Wada-eigenschap.</b> Waar twee kleuren elkaar raken, ligt er altijd een smal strookje van de derde kleur tussen. In dat strookje zit weer een strookje, en zo verder, tot in het oneindig kleine. De video vraagt: "Kan er echt zo'n oneindig gerafelde scheidslijn bestaan?" Het antwoord is ja. Kies bij <b>Laat bekken zien van</b> één magneet om alleen diens aantrekkingsgebied te zien: een vlechtwerk van steeds dunnere vezels.</p>
  <p>Probeer ook een kleinere veerconstante <i>k</i> (de zwaartekracht van de maan in plaats van de aarde). De structuren ontwarren zich dan, net als in de video. Zet de resolutie op 0,125 om de grove "gekleurde vierkantjes" uit de video te zien, en schuif dan omhoog.</p>
  <p>Versleep de magneten (witte rondjes) om het patroon te veranderen. Klik ergens om het pad van die ene kogel te zien; de kogel rolt dan over de baan.</p>`,
  defaults: { n: 3, R: 1, h: 0.2, k: 0.5, b: 0.1, str: 1, dt: 0.02, steps: 10, tmax: 80, colorBy: 'now', shade: 0.45, res: 1, vx: 0, vy: 0, irregular: false, pal: 'trio', only: -1, ball: true, running: true, mags: null },
  params: [
    { type: 'buttons', items: [['toggle', 'Pauze / verder'], ['restart', 'Opnieuw starten'], ['view', 'Beeld resetten']] },
    { type: 'head', label: 'Magneten' },
    { key: 'n', type: 'range', label: 'Aantal magneten', min: 2, max: 8, step: 1, int: true },
    { key: 'R', type: 'range', label: 'Straal van de opstelling', min: 0.2, max: 3, step: 0.01 },
    { key: 'str', type: 'range', label: 'Sterkte', min: 0.05, max: 5, step: 0.01, log: true },
    { key: 'irregular', type: 'check', label: 'Magneten om en om sterker (½× en 1½×)' },
    { type: 'buttons', items: [['regular', 'Magneten weer in een regelmatige veelhoek']] },
    { type: 'head', label: 'Slinger' },
    { key: 'h', type: 'range', label: 'Hoogte boven de magneten', min: 0.02, max: 1.5, step: 0.001, log: true },
    { key: 'k', type: 'range', label: 'Veerconstante (zwaartekracht)', min: 0, max: 3, step: 0.01 },
    { key: 'b', type: 'range', label: 'Wrijving', min: 0.01, max: 2, step: 0.001, log: true },
    { key: 'vx', type: 'range', label: 'Beginsnelheid x', min: -3, max: 3, step: 0.01 },
    { key: 'vy', type: 'range', label: 'Beginsnelheid y', min: -3, max: 3, step: 0.01 },
    { type: 'head', label: 'Weergave' },
    { key: 'colorBy', type: 'select', label: 'Kleur', options: [['final', 'Magneet waar de kogel eindigt'], ['now', 'Dichtstbijzijnde magneet nu (zie het ontstaan)']] },
    { key: 'pal', type: 'select', label: 'Kleurenset', options: [['trio', 'Rood, geel, blauw (zoals in de video)'], ['pastel', 'Pastel'], ['regenboog', 'Regenboog'], ['aarde', 'Aarde']] },
    { key: 'only', type: 'select', label: 'Laat bekken zien van', options: s => [[-1, 'Alle magneten'], ...Array.from({ length: s.n }, (_, i) => [i, 'Alleen magneet ' + (i + 1)])] },
    { key: 'ball', type: 'check', label: 'Kogel laten rollen over de aangeklikte baan' },
    { key: 'shade', type: 'range', label: 'Schaduw naar insteltijd', min: 0, max: 1, step: 0.01 },
    { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.125, max: 2, step: 0.125 },
    { type: 'head', label: 'Simulatie' },
    { key: 'dt', type: 'range', label: 'Tijdstap dt', min: 0.002, max: 0.1, step: 0.001, log: true },
    { key: 'steps', type: 'range', label: 'Stappen per frame', min: 1, max: 200, step: 1, int: true, log: true },
    { key: 'tmax', type: 'range', label: 'Maximale tijd', min: 5, max: 400, step: 1 },
  ],
  create(ctx) {
    const s = ctx.s, el = ctx.el;
    const cv = document.createElement('canvas'), ov = document.createElement('canvas'); ov.className = 'overlay'; el.append(cv, ov);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    const view = new FX.View2D(0, 0, 2); if (s._view) view.set(...s._view);
    const MAXM = 8;
    const sets = {
      trio: ['#f5c518', '#2e5bd8', '#e8322b', '#2fa84f', '#a43cc8', '#f08a24', '#22b5c4', '#e04f9a'],
      pastel: ['#f4a6a6', '#f6e0a0', '#a6c8f4', '#b6e6b0', '#d6b0ee', '#f7c79c', '#a6e6e6', '#f2b6d6'],
      regenboog: ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#00c7be', '#0a84ff', '#5e5ce6', '#bf5af2'],
      aarde: ['#8c3b1f', '#d9a441', '#3f6b4f', '#2c4a6b', '#b5654a', '#6b7a3a', '#c9b48a', '#53412f'],
    };
    function regular() { const m = []; for (let i = 0; i < s.n; i++) { const a = Math.PI / 2 + i * 2 * Math.PI / s.n; m.push([s.R * Math.cos(a), s.R * Math.sin(a)]); } s.mags = m; }
    if (!s.mags || s.mags.length !== s.n) regular();

    const COMMON = `uniform vec2 M[${MAXM}]; uniform float S[${MAXM}]; uniform int n; uniform float h2, kk, bb;
vec4 deriv(vec4 q){ vec2 a=-kk*q.xy-bb*q.zw;
  for(int i=0;i<${MAXM};i++){ if(i>=n) break; vec2 d=M[i]-q.xy; float r2=dot(d,d)+h2; a+=S[i]*d/(r2*sqrt(r2)); }
  return vec4(q.zw,a); }
int nearest(vec2 p){ int b=0; float bd=1e30; for(int i=0;i<${MAXM};i++){ if(i>=n) break; float d=distance(p,M[i]); if(d<bd){bd=d;b=i;} } return b; }`;
    const upd = FX.gl.program(gl, FX.GLSL_HEAD + COMMON + `
uniform sampler2D A, X; uniform int init, steps; uniform vec4 view; uniform vec2 v0; uniform float dt, t0, tmax;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oX;
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy);
  if(init==1){ vec2 p=view.xy+(uv*2.-1.)*view.zw; oA=vec4(p,v0); oX=vec4(-1.,0.,0.,0.); return; }
  vec4 q=texelFetch(A,ip,0), x=texelFetch(X,ip,0);
  if(x.x>=0.){ oA=q; oX=x; return; }
  float t=t0;
  for(int i=0;i<steps;i++){
    vec4 k1=deriv(q),k2=deriv(q+.5*dt*k1),k3=deriv(q+.5*dt*k2),k4=deriv(q+dt*k3);
    q+=dt/6.*(k1+2.*k2+2.*k3+k4); t+=dt;
    int m=nearest(q.xy);
    /* tot rust gekomen: langzaam en dicht bij een magneet */
    if(length(q.zw)<0.02 && distance(q.xy,M[m])<0.5*sqrt(h2)+0.05){ x=vec4(float(m),t,0.,0.); break; }
    if(t>tmax){ x=vec4(float(m),t,1.,0.); break; }
  }
  oA=q; oX=x;
}`);
    const disp = FX.gl.program(gl, FX.GLSL_HEAD + COMMON + `
uniform sampler2D A, X; uniform vec3 C[${MAXM}]; uniform int now, only; uniform float shade, tmax;
out vec4 o;
void main(){
  vec4 q=texture(A,uv), x=texture(X,uv);
  int m = (now==1 || x.x<0.) ? nearest(q.xy) : int(x.x+.5);
  vec3 c=C[0]; for(int i=0;i<${MAXM};i++){ if(i==m) c=C[i]; }
  float t = x.x<0. ? tmax : x.y;
  float f = 1.-shade*clamp(log(1.+t)/log(1.+tmax),0.,1.);
  if(now==0 && x.x<0.) f*=.35;
  if(only>=0 && m!=only) c=vec3(.07);
  o=vec4(c*f,1.);
}`);
    let pp, W, H, simT = 0, goal = 0, fence = null, chunk = 12, wait = 0, dirty = true, traj = null, dragging = -1;
    function size() { const r = ctx.size(s.res); W = r.w; H = r.h; cv.width = W; cv.height = H; ov.width = r.cw * r.dpr; ov.height = r.ch * r.dpr; FX.gl.freePP(gl, pp); pp = FX.gl.pingpong(gl, W, H, 2); dirty = true; }
    function uni() {
      const M = new Float32Array(MAXM * 2), S = new Float32Array(MAXM);
      s.mags.forEach((m, i) => { M[i * 2] = m[0]; M[i * 2 + 1] = m[1]; S[i] = s.str * (s.irregular ? (i % 2 ? 1.5 : 0.5) : 1); });
      return { M, S, n: s.mags.length, h2: s.h * s.h, kk: s.k, bb: s.b };
    }
    function hexf(c) { return [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16) / 255); }
    /* CPU-pad van één kogel */
    function trace(p) {
      const u = uni(); let q = [p[0], p[1], s.vx, s.vy]; const pts = [[q[0], q[1]]];
      const der = q => { let ax = -u.kk * q[0] - u.bb * q[2], ay = -u.kk * q[1] - u.bb * q[3]; for (let i = 0; i < u.n; i++) { const dx = u.M[2 * i] - q[0], dy = u.M[2 * i + 1] - q[1], r2 = dx * dx + dy * dy + u.h2, f = u.S[i] / (r2 * Math.sqrt(r2)); ax += f * dx; ay += f * dy; } return [q[2], q[3], ax, ay]; };
      for (let t = 0; t < s.tmax; t += s.dt) {
        const k1 = der(q), k2 = der(q.map((v, i) => v + .5 * s.dt * k1[i])), k3 = der(q.map((v, i) => v + .5 * s.dt * k2[i])), k4 = der(q.map((v, i) => v + s.dt * k3[i]));
        q = q.map((v, i) => v + s.dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); pts.push([q[0], q[1]]);
        if (Math.hypot(q[2], q[3]) < 0.005 && pts.length > 50) break;
      }
      traj = pts; ballI = 0;
    }
    let ballI = 0;
    function overlay() {
      const x = ov.getContext('2d'), d = ctx.dpr(), Wc = ctx.cw(), Hc = ctx.ch(); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, Wc, Hc);
      if (traj) {
        x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1.4; x.beginPath();
        traj.forEach((p, i) => { const q = view.toScreen(p[0], p[1], Wc, Hc); i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke();
        const a = view.toScreen(traj[0][0], traj[0][1], Wc, Hc); x.fillStyle = '#fff'; x.beginPath(); x.arc(a[0], a[1], 5, 0, 7); x.fill();
        if (s.ball) { const b = view.toScreen(...traj[Math.min(traj.length - 1, Math.floor(ballI))], Wc, Hc), g = x.createRadialGradient(b[0] - 3, b[1] - 3, 1, b[0], b[1], 10); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8a8f99'); x.fillStyle = g; x.beginPath(); x.arc(b[0], b[1], 9, 0, 7); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 1; x.stroke(); }
      }
      const cs = sets[s.pal];
      s.mags.forEach((m, i) => { const q = view.toScreen(m[0], m[1], Wc, Hc); x.fillStyle = cs[i]; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.arc(q[0], q[1], 9, 0, 7); x.fill(); x.stroke(); });
    }
    const hit = (px, py) => s.mags.findIndex(m => { const q = view.toScreen(m[0], m[1], ctx.cw(), ctx.ch()); return Math.hypot(q[0] - px, q[1] - py) < 16; });
    FX.panzoom(ov, {
      grab(x, y) { dragging = hit(x, y); return dragging >= 0; },
      grabMove(x, y) { s.mags[dragging] = view.toWorld(x, y, ctx.cw(), ctx.ch()); dirty = true; traj = null; overlay(); },
      pan(dx, dy) { view.pan(dx, dy, ctx.ch()); dirty = true; overlay(); },
      zoom(f, x, y) { view.zoom(f, x, y, ctx.cw(), ctx.ch()); dirty = true; overlay(); },
      click(x, y) { trace(view.toWorld(x, y, ctx.cw(), ctx.ch())); overlay(); },
    });
    size();
    return {
      /* zoomen of schuiven begint opnieuw te rekenen, maar loopt snel door tot hetzelfde tijdstip */
      timeline: { t: () => Math.max(simT, goal), max: () => s.tmax, busy: () => goal > simT + s.dt * s.steps ? simT / goal : null, seek(t) { if (t < simT) { dirty = true; simT = 0; } goal = t; }, speed(p) { s.steps = Math.round(60 ** p); }, speedPos: () => Math.log(Math.max(1, s.steps)) / Math.log(60) },
      resize() { size(); overlay(); },
      param(k) {
        if (['colorBy', 'shade', 'pal', 'only', 'ball'].includes(k)) { overlay(); return; }
        if (k === 'res') { size(); return; }
        if (k === 'steps') return;
        if (k === 'n' || k === 'R') { regular(); if (s.only >= s.n) s.only = -1; ctx.rebuild(); }
        dirty = true; traj = null; overlay();
      },
      action(a) {
        if (a === 'toggle') s.running = !s.running;
        if (a === 'restart') { s.running = true; dirty = true; simT = goal = 0; }
        if (a === 'view') { view.reset(); dirty = true; }
        if (a === 'regular') { regular(); dirty = true; }
        overlay();
      },
      frame() {
        const u = uni();
        if (dirty) { upd.use().set({ ...u, init: 1, view: view.vec(ctx.cw(), ctx.ch()), v0: [s.vx, s.vy] }).draw(pp.b); pp.swap(); goal = Math.max(goal, simT); simT = 0; dirty = false; s._view = [view.cx, view.cy, view.h]; overlay(); }
        /* pas nieuw werk sturen als de videokaart het vorige af heeft; bij inhalen groeit het pakket zolang dat vlot gaat */
        let free = true;
        if (fence) { const st = gl.clientWaitSync(fence, 0, 0); free = st === gl.ALREADY_SIGNALED || st === gl.CONDITION_SATISFIED; if (free) { gl.deleteSync(fence); fence = null; chunk = Math.min(400, wait ? Math.max(4, chunk * .6) : chunk * 1.4); wait = 0; } else wait++; }
        const late = simT < goal - 1e-9;
        if (free && (late || (s.running && simT < s.tmax))) {
          let n = late ? Math.max(1, Math.min(Math.round(chunk), Math.round((goal - simT) / s.dt))) : s.steps | 0;
          while (n > 0) { const st = Math.min(n, 40); n -= st;
            upd.use().set({ ...u, init: 0, A: pp.a.texs[0], X: pp.a.texs[1], steps: st, dt: s.dt, t0: simT, tmax: s.tmax }).draw(pp.b); pp.swap(); simT += s.dt * st; }
          fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
        }
        const C = new Float32Array(MAXM * 3); sets[s.pal].forEach((c, i) => C.set(hexf(c), i * 3));
        disp.use().set({ ...u, A: pp.a.texs[0], X: pp.a.texs[1], C, now: s.colorBy === 'now' ? 1 : 0, only: +s.only, shade: s.shade, tmax: s.tmax }).draw(null);
        if (traj && s.ball && ballI < traj.length - 1) { ballI += 1 / s.dt * 0.016 * 1.5; overlay(); }
        ctx.status(`t = ${Math.min(simT, s.tmax).toFixed(1)} s van ${s.tmax} · ${(W * H / 1e6).toFixed(2)} miljoen kogels${simT >= s.tmax ? ' · klaar' : s.running ? '' : ' · gepauzeerd'}`);
      },
      idle: () => !dirty && !fence && simT >= goal - 1e-9 && !(s.running && simT < s.tmax) && !(traj && s.ball && ballI < traj.length - 1),
      destroy() { FX.gl.lose(gl); }
    };
  }
});
