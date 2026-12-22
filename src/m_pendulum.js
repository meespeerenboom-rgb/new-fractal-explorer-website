/* Dubbele slinger: fysica (CPU, double precision) en GPU-fractal */
FX.DP = {
  /* puntmassa's: s=[θ1,θ2,ω1,ω2]; staven (Heyl): s=[θ1,θ2,p1,p2] */
  derivPoint(s, P, out) {
    const [t1, t2, w1, w2] = s, { m1, m2, l1, l2, g, damp } = P;
    const d = t1 - t2, sd = Math.sin(d), cd = Math.cos(d), den = 2 * m1 + 2 * m2 * sd * sd; /* cos 2d = 1 - 2 sin² d */
    const a1 = (-g * (2 * m1 + m2) * Math.sin(t1) - m2 * g * Math.sin(t1 - 2 * t2) - 2 * sd * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cd)) / (l1 * den);
    const a2 = (2 * sd * (w1 * w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * l2 * m2 * cd)) / (l2 * den);
    out[0] = w1; out[1] = w2; out[2] = a1 - damp * w1; out[3] = a2 - damp * w2;
  },
  derivRod(s, P, out) {
    const [t1, t2, p1, p2] = s, m = P.m1, l = P.l1, g = P.g;
    const d = t1 - t2, c = Math.cos(d), k = 6 / (m * l * l), den = 16 - 9 * c * c;
    const w1 = k * (2 * p1 - 3 * c * p2) / den, w2 = k * (8 * p2 - 3 * c * p1) / den;
    const q = w1 * w2 * Math.sin(d), h = 0.5 * m * l * l;
    out[0] = w1; out[1] = w2;
    out[2] = -h * (q + 3 * g / l * Math.sin(t1)) - P.damp * p1;
    out[3] = -h * (-q + g / l * Math.sin(t2)) - P.damp * p2;
  },
  rodOmegaToP(t1, t2, w1, w2, P) { const h = P.m1 * P.l1 * P.l1 / 6, c = Math.cos(t1 - t2); return [h * (8 * w1 + 3 * w2 * c), h * (2 * w2 + 3 * w1 * c)]; },
  rodPToOmega(s, P) { const c = Math.cos(s[0] - s[1]), k = 6 / (P.m1 * P.l1 * P.l1), den = 16 - 9 * c * c; return [k * (2 * s[2] - 3 * c * s[3]) / den, k * (8 * s[3] - 3 * c * s[2]) / den]; },
  /* vaste werkruimte: deze functie draait miljoenen keren en mag geen geheugen aanvragen */
  _k: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
  rk4(s, P, dt, rod) {
    const f = rod ? this.derivRod : this.derivPoint, [k1, k2, k3, k4, t] = this._k, h = .5 * dt, e = dt / 6;
    f(s, P, k1); t[0] = s[0] + h * k1[0]; t[1] = s[1] + h * k1[1]; t[2] = s[2] + h * k1[2]; t[3] = s[3] + h * k1[3];
    f(t, P, k2); t[0] = s[0] + h * k2[0]; t[1] = s[1] + h * k2[1]; t[2] = s[2] + h * k2[2]; t[3] = s[3] + h * k2[3];
    f(t, P, k3); t[0] = s[0] + dt * k3[0]; t[1] = s[1] + dt * k3[1]; t[2] = s[2] + dt * k3[2]; t[3] = s[3] + dt * k3[3];
    f(t, P, k4); for (let i = 0; i < 4; i++) s[i] += e * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  },
  energy(s, P, rod) {
    if (rod) { const [w1, w2] = this.rodPToOmega(s, P), m = P.m1, l = P.l1; return m * l * l / 6 * (w2 * w2 + 4 * w1 * w1 + 3 * w1 * w2 * Math.cos(s[0] - s[1])) - 0.5 * m * P.g * l * (3 * Math.cos(s[0]) + Math.cos(s[1])); }
    const [t1, t2, w1, w2] = s, { m1, m2, l1, l2, g } = P;
    return 0.5 * m1 * l1 * l1 * w1 * w1 + 0.5 * m2 * (l1 * l1 * w1 * w1 + l2 * l2 * w2 * w2 + 2 * l1 * l2 * w1 * w2 * Math.cos(t1 - t2)) - (m1 + m2) * g * l1 * Math.cos(t1) - m2 * g * l2 * Math.cos(t2);
  },
  /* minimale energie om één van beide armen over de top te laten gaan (vanuit rust) */
  flipEnergy(P, rod) {
    if (rod) return -P.m1 * P.g * P.l1;
    const { m1, m2, l1, l2, g } = P;
    return Math.min((m1 + m2) * g * l1 - m2 * g * l2, -(m1 + m2) * g * l1 + m2 * g * l2);
  },
  params(s) { return { m1: s.m1, m2: s.rod ? s.m1 : s.m2, l1: s.l1, l2: s.rod ? s.l1 : s.l2, g: s.g, damp: s.damp }; },
  /* begintoestand voor (x,y) in het gekozen vlak */
  ic(s, x, y) {
    let v = [s.t1, s.t2, s.w1, s.w2];
    const pl = s.plane;
    if (pl === 'tt') { v[0] = x; v[1] = y; } else if (pl === 't1w1') { v[0] = x; v[2] = y; } else if (pl === 't2w2') { v[1] = x; v[3] = y; } else if (pl === 'ww') { v[2] = x; v[3] = y; } else if (pl === 't1w2') { v[0] = x; v[3] = y; }
    return v; /* bij staven zijn v[2], v[3] de impulsen p₁, p₂ */
  },
  physParams: [
    { type: 'head', label: 'Fysica' },
    { key: 'rod', type: 'select', label: 'Model', options: [[false, 'Twee puntmassa\'s aan massaloze staafjes'], [true, 'Twee massieve staven (zoals in Heyl, 2008)']] },
    { key: 'm1', type: 'range', label: 'Massa 1', min: 0.1, max: 10, step: 0.01, log: true },
    { key: 'm2', type: 'range', label: 'Massa 2', min: 0.1, max: 10, step: 0.01, log: true, show: s => !s.rod },
    { key: 'l1', type: 'range', label: 'Lengte 1', min: 0.1, max: 5, step: 0.01, log: true },
    { key: 'l2', type: 'range', label: 'Lengte 2', min: 0.1, max: 5, step: 0.01, log: true, show: s => !s.rod },
    { key: 'g', type: 'range', label: 'Zwaartekracht g', min: 0.1, max: 30, step: 0.01, log: true },
    { key: 'damp', type: 'range', label: 'Wrijving', min: 0, max: 1, step: 0.001 },
  ],
  physDefaults: { rod: false, m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81, damp: 0 },
};

/* GLSL-versie van dezelfde fysica */
FX.DP.glsl = `
/* eigen sinus: de ingebouwde mag op videokaarten zo onnauwkeurig zijn dat dunne stabiele eilanden verdwijnen */
float sn(float x){ x-=6.28318530718*floor(x*.15915494309+.5); if(abs(x)>1.57079632679) x=sign(x)*3.14159265359-x; float y=x*x;
  return x+x*y*(-1.6666666667e-1+y*(8.3333333333e-3+y*(-1.9841269841e-4+y*(2.7557319224e-6-y*2.5052108385e-8)))); }
float cs(float x){ return sn(x+1.57079632679); }
uniform vec4 P; uniform float g, damp; uniform int rod;
vec4 derivP(vec4 s){
  float t1=s.x,t2=s.y,w1=s.z,w2=s.w,m1=P.x,m2=P.y,l1=P.z,l2=P.w;
  float d=t1-t2, sd=sn(d), cd=cs(d), den=2.*m1+m2-m2*cs(2.*d);
  float a1=(-g*(2.*m1+m2)*sn(t1)-m2*g*sn(t1-2.*t2)-2.*sd*m2*(w2*w2*l2+w1*w1*l1*cd))/(l1*den);
  float a2=(2.*sd*(w1*w1*l1*(m1+m2)+g*(m1+m2)*cs(t1)+w2*w2*l2*m2*cd))/(l2*den);
  return vec4(w1,w2,a1-damp*w1,a2-damp*w2);
}
vec4 derivR(vec4 s){
  float m=P.x,l=P.z,d=s.x-s.y,c=cs(d),k=6./(m*l*l),den=16.-9.*c*c;
  float w1=k*(2.*s.z-3.*c*s.w)/den, w2=k*(8.*s.w-3.*c*s.z)/den;
  float q=w1*w2*sn(d), h=.5*m*l*l;
  return vec4(w1,w2,-h*(q+3.*g/l*sn(s.x))-damp*s.z,-h*(-q+g/l*sn(s.y))-damp*s.w);
}
vec4 deriv(vec4 s){ return rod==1 ? derivR(s) : derivP(s); }
vec4 rk4(vec4 s, float dt){ vec4 k1=deriv(s),k2=deriv(s+.5*dt*k1),k3=deriv(s+.5*dt*k2),k4=deriv(s+dt*k3); return s+dt/6.*(k1+2.*k2+2.*k3+k4); }
/* exacte afgeleide van deriv in richting v: zo groeit een oneindig kleine verstoring, zonder afrondruis */
vec4 derivT(vec4 s, vec4 v){
  float d=s.x-s.y, dd=v.x-v.y, sd=sn(d), cd=cs(d), w1=s.z, w2=s.w;
  if(rod==1){ float m=P.x,l=P.z,k=6./(m*l*l),h=.5*m*l*l,dc=-sd*dd,den=16.-9.*cd*cd,r=-18.*cd*dc/den;
    float a=k*(2.*w1-3.*cd*w2)/den, b=k*(8.*w2-3.*cd*w1)/den, da=k*(2.*v.z-3.*(dc*w2+cd*v.w))/den-a*r, db=k*(8.*v.w-3.*(dc*w1+cd*v.z))/den-b*r;
    float dq=(da*b+a*db)*sd+a*b*cd*dd; return vec4(da,db,-h*(dq+3.*g/l*cs(s.x)*v.x)-damp*v.z,-h*(-dq+g/l*cs(s.y)*v.y)-damp*v.w); }
  float m1=P.x,m2=P.y,l1=P.z,l2=P.w,M=m1+m2,den=2.*m1+m2-m2*cs(2.*d),r=2.*m2*sn(2.*d)*dd/den;
  float A=w2*w2*l2+w1*w1*l1*cd, B=w1*w1*l1*M+g*M*cs(s.x)+w2*w2*l2*m2*cd;
  float n1=-g*(2.*m1+m2)*sn(s.x)-m2*g*sn(s.x-2.*s.y)-2.*sd*m2*A;
  float dn1=-g*(2.*m1+m2)*cs(s.x)*v.x-m2*g*cs(s.x-2.*s.y)*(v.x-2.*v.y)-2.*m2*(cd*dd*A+sd*(2.*w2*v.w*l2+2.*w1*v.z*l1*cd-w1*w1*l1*sd*dd));
  float dn2=2.*cd*dd*B+2.*sd*(2.*w1*v.z*l1*M-g*M*sn(s.x)*v.x+2.*w2*v.w*l2*m2*cd-w2*w2*l2*m2*sd*dd);
  return vec4(v.z,v.w,(dn1-n1*r)/(l1*den)-damp*v.z,(dn2-2.*sd*B*r)/(l2*den)-damp*v.w); }
void rk4T(inout vec4 s, inout vec4 v, float dt){ vec4 k1=deriv(s),j1=derivT(s,v),a=s+.5*dt*k1,k2=deriv(a),j2=derivT(a,v+.5*dt*j1); a=s+.5*dt*k2; vec4 k3=deriv(a),j3=derivT(a,v+.5*dt*j2); a=s+dt*k3; vec4 k4=deriv(a),j4=derivT(a,v+dt*j3);
  s+=dt/6.*(k1+2.*k2+2.*k3+k4); v+=dt/6.*(j1+2.*j2+2.*j3+j4); }
float energy(vec4 s){
  if(rod==1){ float m=P.x,l=P.z,c=cs(s.x-s.y),k=6./(m*l*l),den=16.-9.*c*c;
    float w1=k*(2.*s.z-3.*c*s.w)/den, w2=k*(8.*s.w-3.*c*s.z)/den;
    return m*l*l/6.*(w2*w2+4.*w1*w1+3.*w1*w2*c)-.5*m*g*l*(3.*cs(s.x)+cs(s.y)); }
  float m1=P.x,m2=P.y,l1=P.z,l2=P.w;
  return .5*m1*l1*l1*s.z*s.z+.5*m2*(l1*l1*s.z*s.z+l2*l2*s.w*s.w+2.*l1*l2*s.z*s.w*cs(s.x-s.y))-(m1+m2)*g*l1*cs(s.x)-m2*g*l2*cs(s.y);
}`;

/* ======================= Dubbele-slingerfractal ======================= */
FX.register({
  id: 'dubbele-slinger', group: 'Chaos in de natuurkunde', name: 'Dubbele-slingerfractal', arms: true,
  blurb: 'Elke pixel is een eigen dubbele slinger.',
  info: `<p><b>Elke pixel is één dubbele slinger.</b> Links-rechts bepaalt de beginhoek van de bovenste arm (θ₁, roze), onder-boven die van de onderste arm (θ₂, blauw). Alle slingers worden tegelijk losgelaten.</p>
  <p><b>De kleur</b> laat zien hoe die slinger er nu bij hangt. Klik op een plek: op het kaartje zie je de slinger en, rechtsonder, welke kleur bij zijn hoeken hoort.</p>
  <p><b>Gladde vlakken</b> zijn orde: buren bewegen gelijk op. <b>Ruis</b> is chaos: buren zijn elkaar kwijt.</p>
  <p><b>Zoomen</b> zet de tijd niet terug. Het nieuwe stukje wordt opnieuw doorgerekend tot hetzelfde moment. Met de tijdbalk spring je naar elk ander moment.</p>
  <p><b>Chaos meten.</b> Bij "Orde of chaos" loopt naast elke slinger een schaduwslinger die bijna gelijk begint. Hoe sneller die twee uiteenlopen, hoe lichter de pixel (de Lyapunov-exponent λ).</p>
  <p><b>Stabiel</b> laat elke plek zien waar een minieme verschuiving niet uitgroeit tot chaos. De rest wordt gedimd. Een stip staat op een baan die zichzelf steeds herhaalt; klik erop om hem te volgen. Er zijn er oneindig veel: zoom in om meer te vinden.</p>
  <p><b>De witte lijn</b> is de energiegrens. Daarbinnen kan geen arm over de top.</p>
  <p class="note">De videokaart rekent met ongeveer 7 cijfers. Onder een beeldbreedte van 10⁻⁴ rad wordt het beeld korrelig. In de chaotische delen kan de slinger op het kaartje (16 cijfers) daardoor later iets anders lopen dan zijn pixel.</p>`,
  defaults: {
    ...FX.DP.physDefaults, plane: 'tt', t1: 0, t2: 0, w1: 0, w2: 0,
    mode: 'angles', pal: 'regenboog', spal: 'ijs', img: 'kaart', dimOut: true, posN: 120000, posSize: 1.5, legend: true, flipBg: '#000000',
    showPath: true, card: true, lens: true, axes: true, buren: false, nbD: 4, stab: false, stabPts: true, stabT: 100, grid: 'uit', gridN: 14, pix: false, gridDim: .75, traceT: 20,
    pitch: 300, orbit: '', dt: 0.01, steps: 2, res: 1, eps: 1e-4, lscale: 1, contour: 'line', running: true,
  },
  params: [
    { type: 'buttons', items: [['toggle', ''], ['restart', ''], ['view', '']] },
    { type: 'scenes', items: [['scene:ontstaan', 'Zo ontstaat het beeld', 'dubbele-slinger--ontstaan'], ['scene:sporen', 'Sporengalerij', 'dubbele-slinger--sporen'], ['scene:punten', 'Slingers als stofwolk', 'dubbele-slinger--punten'], ['scene:chaos', 'Orde of chaos', 'dubbele-slinger--chaos']] },
    { key: 'mode', type: 'select', label: 'Kleur op', options: [['angles', 'Huidige hoeken'], ['img', 'Plaatje op de hoeken (Drew)'], ['six', 'Zes plaatjes tegelijk (Drew)'], ['pos', 'Stofwolk: waar zijn ze nu?'], ['a1', 'Alleen bovenste arm'], ['a2', 'Alleen onderste arm'], ['lyap', 'Orde of chaos'], ['flip', 'Tijd tot omslaan'], ['heyl', 'Tijd tot omslaan, kleuren van Heyl'], ['flips', 'Aantal keer omgeslagen'], ['energy', 'Rekenfout in de energie']] },
    { key: 'img', type: 'select', label: 'Plaatje', options: [['kaart', 'Kleurkaart'], ['vlakken', 'Vier vlakken'], ['dambord', 'Dambord'], ['ringen', 'Ringen'], ['wiel', 'Kleurwiel (2swap)'], ['rand', 'Wit met rode rand'], ['eigen', 'Eigen plaatje…']], show: s => s.mode === 'img' || s.mode === 'pos' },
    { type: 'slot', key: 'upload', show: s => (s.mode === 'img' || s.mode === 'pos') && s.img === 'eigen' },
    { key: 'posN', type: 'range', label: 'Aantal punten', min: 5000, max: 2000000, step: 1, int: true, log: true, show: s => s.mode === 'pos' },
    { key: 'posSize', type: 'range', label: 'Puntgrootte', min: 1, max: 6, step: 0.5, show: s => s.mode === 'pos' },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('cyc'), show: s => ['angles', 'a1', 'a2'].includes(s.mode) || ((s.mode === 'img' || s.mode === 'pos') && s.img === 'kaart') },
    { key: 'spal', type: 'select', label: 'Palet', options: FX.palNames('seq'), show: s => ['lyap', 'flip', 'flips', 'energy'].includes(s.mode) },
    { key: 'lscale', type: 'range', label: 'Contrast', min: 0.05, max: 10, step: 0.01, log: true, show: s => s.mode === 'lyap' },
    { key: 'flipBg', type: 'color', label: 'Kleur voor "nooit omgeslagen"', show: s => ['flip', 'flips'].includes(s.mode) },
    { key: 'contour', type: 'select', label: 'Energiegrens', options: [['none', 'Verbergen'], ['line', 'Witte lijn'], ['fill', 'Rood vlak (2swap)']] },
    { key: 'legend', type: 'check', label: 'Legenda', show: s => ['lyap', 'flip', 'flips', 'heyl'].includes(s.mode) },
    { key: 'axes', type: 'check', label: 'Assen met armpjes' },
    { key: 'dimOut', type: 'check', label: 'Herhalingen buiten ±π dimmen' },
    { type: 'head', label: 'Slinger' },
    { key: 'card', type: 'check', label: 'Slingerkaartje in beeld' },
    { key: 'lens', type: 'check', label: 'Slinger bij de muis tonen' },
    { key: 'showPath', type: 'check', label: 'Baan over de fractal tekenen' },
    { key: 'buren', type: 'check', label: 'Acht buurslingers meelaten lopen' },
    { key: 'nbD', type: 'range', label: 'Afstand tot de buren (pixels)', min: 0.01, max: 50, step: 0.01, log: true, show: s => s.buren },
    { key: 'orbit', type: 'select', label: 'Beroemde banen (2swap)', options: [['', 'Kies een baan'], ['pretzel', 'Pretzel'], ['shoelace', 'Shoelace'], ['heart', 'Heart'], ['slice', 'Met beginvaart'], ['drew', 'Terug naar puntmassa\'s']] },
    { type: 'slot', key: 'insp' },
    { type: 'buttons', items: [['listen', 'Laat horen'], ['stopaudio', 'Stil']] },
    { key: 'pitch', type: 'range', label: 'Toonhoogte', min: 30, max: 2000, step: 1, int: true, log: true },
    { type: 'head', label: 'Stabiel' },
    { key: 'stab', type: 'check', label: 'Stabiele gebieden tonen' },
    { key: 'stabPts', type: 'check', label: 'Stippen op herhalende banen', show: s => s.stab },
    { type: 'buttons', items: [['stabNext', 'Volgende stip']], show: s => s.stab },
    { type: 'slot', key: 'stab', show: s => s.stab },
    { key: 'stabT', type: 'range', label: 'Controletijd (s)', min: 50, max: 400, step: 10, show: s => s.stab },
    { type: 'head', label: 'Raster' },
    { key: 'grid', type: 'select', label: 'Raster over de fractal', options: [['uit', 'Geen'], ['slingers', 'Bewegende slingers'], ['sporen', 'Sporen (galerij)'], ['beide', 'Sporen en slingers']] },
    { key: 'pix', type: 'check', label: 'Eén kleurvak per slinger' },
    { key: 'gridN', type: 'range', label: 'Slingers per rij', min: 4, max: 48, step: 1, int: true },
    { key: 'traceT', type: 'range', label: 'Lengte van het spoor (s)', min: 2, max: 120, step: 1, log: true, show: s => s.grid === 'sporen' || s.grid === 'beide' },
    { key: 'gridDim', type: 'range', label: 'Fractal dimmen', min: 0, max: 1, step: 0.01, show: s => s.grid === 'sporen' || s.grid === 'beide' },
    { type: 'head', label: 'Start' },
    { key: 'plane', type: 'select', label: 'Assen van het beeld', options: [['tt', 'Hoek θ₁ en hoek θ₂'], ['t1w1', 'Hoek θ₁ en snelheid ω₁'], ['t2w2', 'Hoek θ₂ en snelheid ω₂'], ['t1w2', 'Hoek θ₁ en snelheid ω₂'], ['ww', 'Snelheid ω₁ en snelheid ω₂']] },
    { key: 't1', type: 'range', label: 'Beginhoek θ₁', min: -3.1416, max: 3.1416, step: 0.001, show: s => !['tt', 't1w1', 't1w2'].includes(s.plane) },
    { key: 't2', type: 'range', label: 'Beginhoek θ₂', min: -3.1416, max: 3.1416, step: 0.001, show: s => !['tt', 't2w2'].includes(s.plane) },
    { type: 'note', label: 'Bij massieve staven zijn dit de impulsen p₁ en p₂.', show: s => s.rod },
    { key: 'w1', type: 'range', label: 'Beginsnelheid ω₁', min: -10, max: 10, step: 0.01, show: s => !['t1w1', 'ww'].includes(s.plane) },
    { key: 'w2', type: 'range', label: 'Beginsnelheid ω₂', min: -10, max: 10, step: 0.01, show: s => !['t2w2', 'ww', 't1w2'].includes(s.plane) },
    ...FX.DP.physParams,
    { type: 'head', label: 'Rekenen' },
    { key: 'res', type: 'range', label: 'Resolutie', min: 0.125, max: 2, step: 0.125 },
    { key: 'dt', type: 'range', label: 'Tijdstap', min: 0.0005, max: 0.05, step: 0.0001, log: true },
    { key: 'steps', type: 'range', label: 'Stappen per beeld', min: 1, max: 60, step: 1, int: true, log: true },
    { key: 'eps', type: 'range', label: 'Afstand schaduwslinger', min: 1e-6, max: 1e-2, log: true },
  ],
  create(ctx) {
    const s = ctx.s, el = ctx.el, TAU = 2 * Math.PI, C1 = '#ff4fb0', C2 = '#45b0ff';
    const cv = document.createElement('canvas'), ov = document.createElement('canvas');
    ov.className = 'overlay'; el.append(cv, ov);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    const view = new FX.View2D(0, 0, Math.PI * 1.04);
    if (s._view) view.set(...s._view);
    const upd = FX.gl.program(gl, FX.GLSL_HEAD + FX.DP.glsl + `
uniform sampler2D A,B,X; uniform int init, lyap; uniform vec4 view, base; uniform int plane;
uniform float dt, eps, t0; uniform int steps;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oX;
vec4 ic(vec2 q){ vec4 v=base;
  if(plane==0){v.x=q.x;v.y=q.y;} else if(plane==1){v.x=q.x;v.z=q.y;} else if(plane==2){v.y=q.x;v.w=q.y;} else if(plane==3){v.z=q.x;v.w=q.y;} else {v.x=q.x;v.w=q.y;}
  return v; }
vec2 wrapd(vec2 d){ return d-TAU*floor((d+PI)/TAU); }
void main(){
  ivec2 ip=ivec2(gl_FragCoord.xy);
  if(init==1){
    vec2 q=view.xy+(uv*2.-1.)*view.zw;
    vec4 s=ic(q); oA=s; oB=lyap==2 ? vec4(.5,-.5,.5,-.5) : s+vec4(eps,-eps,eps,-eps)*.5; oX=vec4(-1.,energy(s),0.,0.); return;
  }
  vec4 s=texelFetch(A,ip,0), sh=texelFetch(B,ip,0), x=texelFetch(X,ip,0);
  float t=t0;
  for(int i=0;i<steps;i++){
    if(lyap==2){ rk4T(s,sh,dt); float L=length(sh); x.z+=log(L); sh/=L; } else s=rk4(s,dt);
    t+=dt;
    if(lyap==1) sh=rk4(sh,dt);
    /* omslaan: hoek door ±π; hoek terugzetten in [-π,π] (behoudt precisie) */
    for(int k=0;k<2;k++){
      float a = k==0 ? s.x : s.y;
      if(abs(a)>PI){ float w=TAU*sign(a); float w2=lyap==2?0.:w; if(k==0){s.x-=w;sh.x-=w2;}else{s.y-=w;sh.y-=w2;} x.w+=1.; if(x.x<0.) x.x=t; }
    }
    if(lyap==1){
      vec4 d=sh-s; d.xy=wrapd(d.xy); float L=length(d);
      if(L>0.){ x.z+=log(L/eps); sh=s+d*(eps/L); }
    }
  }
  oA=s; oB=sh; oX=x;
}`);

    const disp = FX.gl.program(gl, FX.GLSL_HEAD + FX.DP.glsl + `
uniform sampler2D A,X,pal,img,atlas,stabX; uniform vec4 stabV; uniform float stabThr; uniform int stabOn; uniform int mode, contour, plane, dimOut; uniform float t, lscale, Emin, flipScale, cellLine; uniform vec4 view, simV; uniform vec3 flipBg; uniform vec2 cells;
out vec4 o;
vec3 pc(float x){ return texture(pal,vec2(x,.5)).rgb; }
/* van plek op het scherm naar plek in de berekende toestand (die mag van een eerdere weergave zijn) */
vec2 su(vec2 u){ return (view.xy+(u*2.-1.)*view.zw-simV.xy)/simV.zw*.5+.5; }
/* stabiel = de groei van een kleine verstoring blijft onder de drempel; losse ruispixels tellen niet mee */
bool vast(vec2 p){ vec2 u=(p-stabV.xy)/stabV.zw*.5+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return false;
  ivec2 n=textureSize(stabX,0), c=ivec2(u*vec2(n)); if(!(texelFetch(stabX,min(c,n-1),0).z<stabThr)) return false; int k=0;
  for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) if(texelFetch(stabX,clamp(c+ivec2(i,j),ivec2(0),n-1),0).z<stabThr) k++; return k>3; }
bool uit(vec2 u){ return any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))); }
void main(){
  if(mode==9){ vec2 tl=floor(uv*vec2(3.,2.)), lu=fract(uv*vec2(3.,2.)), q=su(lu); if(uit(q)){o=vec4(.06,.06,.07,1.);return;} vec4 s2=texture(A,q); vec2 iu=fract(vec2(s2.x,-s2.y)/TAU+.5);
    vec2 e=min(lu,1.-lu); float edge=smoothstep(0.,.006,min(e.x*3.,e.y*2.));
    o=vec4(texture(atlas,vec2((tl.x+iu.x)/3.,(1.-tl.y+iu.y)/2.)).rgb*edge,1.); return; }
  vec2 uc = cells.x>0. ? (floor(uv*cells)+.5)/cells : uv, sv=su(uc);
  if(uit(sv)){ o=vec4(.06,.06,.07,1.); return; }
  vec4 s=texture(A,sv), x=texture(X,sv); vec3 c;
  if(mode==8) c=texture(img, vec2(s.x, -s.y)/TAU+.5).rgb;
  else if(mode==0){ c=pc(s.y/TAU+.5); float v=cos(s.x); c = v>0. ? mix(c,vec3(1.),v*.55) : mix(c,vec3(0.),-v*.75); }
  else if(mode==1) c=pc(s.y/TAU+.5);
  else if(mode==2) c=pc(s.x/TAU+.5);
  else if(mode==3){ float l=max(x.z/max(t,1e-6),0.); c=pc(clamp(1.-exp(-l*lscale*.5),0.,1.)); }
  else if(mode==4){ c = x.x<0. ? flipBg : pc(clamp(1.-log(1.+x.x)/log(1.+max(t,1.)*1.0001),0.,1.)*.92+.08); }
  else if(mode==5){ float f=x.x*flipScale; c = x.x<0. || f>=10000. ? vec3(0.) : f<10. ? vec3(.1,.75,.25) : f<100. ? vec3(.85,.15,.15) : f<1000. ? vec3(.6,.2,.75) : vec3(.15,.35,.9); }
  else if(mode==6){ c = x.w<.5 ? flipBg : pc(clamp(log(1.+x.w)/log(1.+max(t,1.)),0.,1.)*.9+.1); }
  else { float e=abs(energy(s)-x.y)/max(abs(x.y),1.); c=pc(clamp((log(e+1e-12)/log(10.)+8.)/8.,0.,1.)); }
  vec2 q=view.xy+(uc*2.-1.)*view.zw; bool ax=plane==0||plane==1||plane==4, ay=plane==0||plane==2;
  if(dimOut==1 && ((ax&&abs(q.x)>PI)||(plane==0&&abs(q.y)>PI)||(plane==2&&abs(q.x)>PI))) c*=.4;
  if(cells.x>0.){ vec2 f=fract(uv*cells), e=min(f,1.-f)/fwidth(uv*cells); c*=mix(1.,smoothstep(.0,1.6,min(e.x,e.y)),cellLine); }
  else {
    if(contour==2 && x.y<Emin) c=mix(c,vec3(.8,.05,.08),.6);
    if(contour==1){ vec2 n=vec2(textureSize(X,0)), a=clamp(sv*n-.5,vec2(0.),n-1.001), b=fract(a); ivec2 i=ivec2(a); /* vloeiend tussen de punten, ook bij lage resolutie */
      float f=mix(mix(texelFetch(X,i,0).y,texelFetch(X,i+ivec2(1,0),0).y,b.x),mix(texelFetch(X,i+ivec2(0,1),0).y,texelFetch(X,i+1,0).y,b.x),b.y)-Emin, w=max(fwidth(f),1e-6); c=mix(c,vec3(1.),(1.-smoothstep(0.,1.5*w,abs(f)))*.85); }
  }
  if(stabOn==1){ vec2 w=view.xy+(uv*2.-1.)*view.zw, d=vec2(dFdx(uv.x),dFdy(uv.y))*2.*view.zw*1.5; bool m=vast(w);
    bool rand=vast(w+vec2(d.x,0.))!=m||vast(w-vec2(d.x,0.))!=m||vast(w+vec2(0.,d.y))!=m||vast(w-vec2(0.,d.y))!=m;
    if(!m) c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.3)*.32;
    if(rand) c=vec3(.35,1.,.72); }
  o=vec4(c,1.);
}`);
    const PTS = FX.gl.program(gl, `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec3 col; out vec4 o; uniform float alpha; void main(){ vec2 d=gl_PointCoord-.5; if(dot(d,d)>.25) discard; o=vec4(col,alpha); }`, `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define TAU 6.28318530717959
uniform sampler2D A, img; uniform int stride, gw, plane; uniform vec2 res; uniform vec4 view, simV; uniform float psz;
out vec3 col;
void main(){
  int id=gl_VertexID; ivec2 ip=ivec2((id%gw)*stride, (id/gw)*stride); vec4 s=texelFetch(A,ip,0);
  vec2 cur = plane==0 ? s.xy : plane==1 ? s.xz : plane==2 ? s.yw : plane==3 ? s.zw : s.xw;
  gl_Position=vec4((cur-view.xy)/view.zw,0.,1.); gl_PointSize=psz;
  vec2 q0=simV.xy+((vec2(ip)+.5)/res*2.-1.)*simV.zw;
  col=texture(img, vec2(q0.x,-q0.y)/TAU+.5).rgb;
}`);

    /* leest de toestand van enkele punten terug: het raster en de slinger bij de muis lopen zo exact gelijk met hun pixel */
    const SAMP = FX.gl.program(gl, FX.GLSL_HEAD + `
uniform sampler2D A; uniform vec4 view, simV; uniform vec2 n; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/n, q=(view.xy+(u*2.-1.)*view.zw-simV.xy)/simV.zw*.5+.5;
  o = any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))) ? vec4(1e9) : texture(A,q); }`);
    class Reader {
      constructor() { this.w = this.h = 0; this.f = null; this.data = null; this.sync = null; this.pbo = gl.createBuffer(); }
      size(w, h) { if (w === this.w && h === this.h) return; if (this.sync) { gl.deleteSync(this.sync); this.sync = null; } FX.gl.freeFB(gl, this.f); this.w = w; this.h = h; this.f = FX.gl.fbo(gl, [FX.gl.tex(gl, w, h)], w, h); this.data = null;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 16, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
      run(v) {
        if (this.sync) {
          const st = gl.clientWaitSync(this.sync, 0, 0); if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) return;
          gl.deleteSync(this.sync); this.sync = null; const d = new Float32Array(this.w * this.h * 4);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.data = d;
        }
        SAMP.use().set({ A: cur.f.texs[0], view: v, simV: cur.view, n: [this.w, this.h] }).draw(this.f);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.f.fb); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      }
    }
    const gridR = new Reader(), hovR = new Reader();
    let W = 0, H = 0, palTex = null, palKey = '', sel = s._sel || (s.plane === 'tt' ? [2.0, 1.3] : null), hov = null, build = null;
    const modeIdx = { six: 9, pos: 10, img: 8, angles: 0, a2: 1, a1: 2, lyap: 3, flip: 4, heyl: 5, flips: 6, energy: 7 };
    const planeIdx = { tt: 0, t1w1: 1, t2w2: 2, ww: 3, t1w2: 4 };
    const label = { tt: ['θ₁', 'θ₂'], t1w1: ['θ₁', 'ω₁'], t2w2: ['θ₂', 'ω₂'], ww: ['ω₁', 'ω₂'], t1w2: ['θ₁', 'ω₂'] };
    const wrap = a => a - TAU * Math.floor((a + Math.PI) / TAU);
    const vec = () => view.vec(ctx.cw(), ctx.ch());

    /* afbeeldingen voor de modus "afbeelding op de huidige hoeken" */
    let imgTex = null, ownImg = null;
    function paintImg(g, N, kind) {
      g.save();
      if (kind === 'eigen' && ownImg) { g.drawImage(ownImg, 0, 0, N, N); }
      else if (kind === 'wiel') { const d = g.createImageData(N, N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (i + .5) / N * 2 - 1, b = 1 - (j + .5) / N * 2, r = Math.min(1, Math.hypot(a, b) * 1.1), hu = Math.atan2(b, a) / (2 * Math.PI) + .5, k = (j * N + i) * 4;
          const [R, G, B] = FX.hsvArr(hu, r, 1 - .35 * Math.max(0, r - .7) / .3); d.data[k] = R; d.data[k + 1] = G; d.data[k + 2] = B; d.data[k + 3] = 255; }
        g.putImageData(d, 0, 0); }
      else if (kind === 'vlakken' || (kind === 'eigen')) { [['#e8322b', 0, 0], ['#f5c518', 1, 0], ['#2e5bd8', 0, 1], ['#2fae4f', 1, 1]].forEach(([col, i, j]) => { g.fillStyle = col; g.fillRect(i * N / 2, j * N / 2, N / 2, N / 2); }); }
      else if (kind === 'dambord') { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f2f2f2'; g.fillRect(i * N / 8, j * N / 8, N / 8, N / 8); } }
      else if (kind === 'ringen') { for (let r = 12; r > 0; r--) { g.fillStyle = 'rgb(' + FX.hsvArr(r / 12, .75, r % 2 ? 1 : .55).map(Math.round).join(',') + ')'; g.beginPath(); g.arc(N / 2, N / 2, r / 12 * N * .71, 0, 7); g.fill(); } }
      else if (kind === 'rand') { g.fillStyle = '#c8102e'; g.fillRect(0, 0, N, N); g.fillStyle = '#f4f1ea'; g.fillRect(N * .08, N * .08, N * .84, N * .84); g.fillStyle = '#1b1b1b'; g.font = `bold ${N * .18}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('θ₁ θ₂', N / 2, N / 2); }
      else { const pal = FX.palData('cyc', s.pal, 256), d = g.createImageData(N, N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, a = (i + .5) / N * 2 * Math.PI - Math.PI, b = Math.PI - (j + .5) / N * 2 * Math.PI, q = Math.floor((b / (2 * Math.PI) + .5) * 255.99) * 4, v = Math.cos(a), t = v > 0 ? v * .55 : -v * .75, to = v > 0 ? 255 : 0;
          for (let m = 0; m < 3; m++) d.data[k + m] = pal[q + m] + (to - pal[q + m]) * t; d.data[k + 3] = 255; }
        g.putImageData(d, 0, 0); }
      g.restore();
    }
    const SIX = ['kaart', 'vlakken', 'dambord', 'ringen', 'wiel', 'eigen'], SIXN = ['2D-kleurkaart', 'Vier vlakken', 'Dambord', 'Ringen', 'Kleurwiel', 'Eigen afbeelding'];
    let atlasTex = null;
    function upload(old, c, wrapMode) {
      if (old) gl.deleteTexture(old);
      const t = FX.gl.tex(gl, c.width, c.height, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR, wrap: wrapMode });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); return t;
    }
    function makeImg() {
      const N = 512, c = document.createElement('canvas'); c.width = c.height = N; paintImg(c.getContext('2d'), N, s.img);
      imgTex = upload(imgTex, c, gl.REPEAT);
      const M = 256, a = document.createElement('canvas'); a.width = 3 * M; a.height = 2 * M; const ag = a.getContext('2d');
      SIX.forEach((k, i) => { const t = document.createElement('canvas'); t.width = t.height = M; paintImg(t.getContext('2d'), M, k === 'eigen' && !ownImg ? 'rand' : k); ag.drawImage(t, (i % 3) * M, Math.floor(i / 3) * M); });
      atlasTex = upload(atlasTex, a, gl.CLAMP_TO_EDGE);
    }
    const up = ctx.slot('upload');
    if (up) { up.innerHTML = `<label class="note"><input type="file" accept="image/*"></label>`;
      up.querySelector('input').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { ownImg = im; makeImg(); }; im.src = URL.createObjectURL(f); }); }
    makeImg();


    /* ---------- rekenmotor: `cur` is de getoonde toestand, `job` rekent een nieuwe weergave door tot stap K ---------- */
    let cur = null, job = null, K = 0, pool = [], fence = null, fenceAt = 0, late = 0, spent = 0, lastDt = s.dt, rate = 2e7, needL = false;
    const LO = 4, sizes = lo => lo ? [Math.max(1, Math.ceil(W / LO)), Math.max(1, Math.ceil(H / LO))] : [W, H];
    let stabWH = [0, 0];
    const fits = f => [sizes(false), sizes(true), stabWH].some(([w, h]) => f.w === w && f.h === h);
    function alloc(w, h) { const i = pool.findIndex(f => f.w === w && f.h === h); if (i >= 0) return pool.splice(i, 1)[0]; return FX.gl.fbo(gl, [0, 1, 2].map(() => FX.gl.tex(gl, w, h)), w, h); }
    function release(f) { if (f) fits(f) ? pool.push(f) : FX.gl.freeFB(gl, f); }
    function physU() { const p = FX.DP.params(s); return { P: [p.m1, p.m2, p.l1, p.l2], g: p.g, damp: p.damp, rod: s.rod ? 1 : 0 }; }
    const cfg = () => { const p = FX.DP.params(s); return [p.m1, p.m2, p.l1, p.l2, p.g, p.damp, +s.rod, s.plane, s.t1, s.t2, s.w1, s.w2, s.dt, needL ? s.eps : 0].join(); };
    function start(lo, key, v) {
      const [w, h] = sizes(lo), f = alloc(w, h);
      upd.use().set({ ...physU(), init: 1, view: v, base: [s.t1, s.t2, s.w1, s.w2], plane: planeIdx[s.plane], eps: s.eps }).draw(f);
      return { f, k: 0, view: v, key, lo };
    }
    /* aparte, lange simulatie die per pixel meet of een kleine verstoring uitgroeit (Lyapunov) */
    const SDT = .01; let stab = null, stabOk = null, stabKey = '', stabAt = 0, stabRB = null, isl = [], islCfg = '', gen = null, islI = -1;
    const stabCfg = () => cfg().split(',').slice(0, 12).join();
    const thr = T => 8.5 + Math.log(Math.max(.05, T * Math.sqrt(s.g / s.l1 / 9.81) / 100)); /* geijkt in 64-bit: regelmatig blijft hieronder */
    function stepStab(v) {
      if (!s.stab || build || job) return;
      const c = stabCfg(), key = [c, v.join(), s.stabT, W, H].join('|');
      if (islCfg !== c) { islCfg = c; isl = []; islI = -1; gen = null; stabRB = null; if (stabOk) { release(stabOk.f); stabOk = null; } }
      if (key !== stabKey) { stabKey = key; stabAt = performance.now(); if (stab) { release(stab.f); stab = null; } gen = null; stabRB = null; }
      const N = Math.round(s.stabT / SDT);
      if (!stab && !(stabOk && stabOk.key === key)) {
        if (performance.now() - stabAt < 250) return;
        const px = Math.max(2.4e4, Math.min(6e5, W * H, rate * 80 / N)), a = Math.sqrt(px * W / H); stabWH = [Math.round(a), Math.round(px / a)];
        const f = alloc(...stabWH); upd.use().set({ ...physU(), init: 1, view: v, base: [s.t1, s.t2, s.w1, s.w2], plane: planeIdx[s.plane], eps: 1, lyap: 2 }).draw(f); stab = { f, k: 0, view: v, key };
      }
      if (stab) {
        advance(stab, Math.min(N - stab.k, Math.max(1, Math.floor(rate * (s.running ? .3 : .5) / (stab.f.w * stab.f.h)))), { dt: SDT, eps: 1, lyap: 2 });
        if (stab.k >= N) { if (stabOk) release(stabOk.f); stabOk = stab; stab = null;
          const { w, h, fb } = stabOk.f, pbo = gl.createBuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 16, gl.STREAM_READ); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, 0); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          stabRB = { pbo, w, h, view: v, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) }; gl.flush(); }
      }
    }
    function readStab() {
      if (stabRB) { const r = stabRB, st = gl.clientWaitSync(r.sync, 0, 0); if (st === gl.ALREADY_SIGNALED || st === gl.CONDITION_SATISFIED) { const d = new Float32Array(r.w * r.h * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(r.pbo); gl.deleteSync(r.sync); stabRB = null; gen = islands(d, r.w, r.h, r.view, thr(s.stabT)); } }
      if (gen) { const t0 = performance.now(); while (performance.now() - t0 < 8) if (gen.next().done) { gen = null; break; } }
    }
    /* eilanden zoeken in het masker, elk nameten in 64-bit en daarna de baan opzoeken die zichzelf herhaalt */
    function* islands(D, w, h, v, lim) {
      const ok = new Uint8Array(w * h), lab = new Int32Array(w * h), dist = new Float32Array(w * h), P = FX.DP.params(s), tt = s.plane === 'tt', W2 = Math.sqrt(P.g / P.l1);
      const wx = i => v[0] + ((i + .5) / w * 2 - 1) * v[2], wy = j => v[1] + ((j + .5) / h * 2 - 1) * v[3];
      const angX = s.plane !== 'ww', angY = tt;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; ok[q] = D[q * 4 + 2] < lim && !(angX && Math.abs(wx(i)) > Math.PI) && !(angY && Math.abs(wy(j)) > Math.PI) ? 1 : 0; }
      yield;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; dist[q] = !ok[q] ? 0 : Math.min(i ? dist[q - 1] : 0, j ? dist[q - w] : 0) + 1; }
      for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const q = j * w + i; if (ok[q]) dist[q] = Math.min(dist[q], (i < w - 1 ? dist[q + 1] : 0) + 1, (j < h - 1 ? dist[q + w] : 0) + 1); }
      yield;
      const comps = []; let n = 0;
      for (let q0 = 0; q0 < w * h; q0++) if (ok[q0] && !lab[q0]) { n++; const st = [q0], all = []; lab[q0] = n; let best = q0; while (st.length) { const q = st.pop(), i = q % w; all.push(q); if (dist[q] > dist[best]) best = q; for (const [r, c] of [[q - 1, i > 0], [q + 1, i < w - 1], [q - w, q >= w], [q + w, q < w * (h - 1)]]) if (c && ok[r] && !lab[r]) { lab[r] = n; st.push(r); } } if (all.length > 3) comps.push({ n, best, all }); }
      yield;
      const labAt = p => { const i = Math.floor(((p[0] - v[0]) / v[2] * .5 + .5) * w), j = Math.floor(((p[1] - v[1]) / v[3] * .5 + .5) * h); return i < 0 || j < 0 || i >= w || j >= h ? 0 : lab[j * w + i]; };
      comps.sort((a, b) => b.all.length - a.all.length);
      const todo = [];
      for (const c of comps.slice(0, 250)) {
        const have = isl.filter(m => labAt(m.p) === c.n), want = Math.min(26, Math.ceil(c.all.length / (w * h) * 90)); /* grote gebieden bevatten veel herhalende banen */
        if (have.length) { if (!s.damp && have.length < want) todo.push([null, c, want - have.length]); continue; }
        const p = [wx(c.best % w), wy(Math.floor(c.best / w))], a = FX.DP.ic(s, ...p), b = a.slice(); b[0] += 5e-5; b[1] -= 5e-5; b[2] += 5e-5; b[3] -= 5e-5; let sum = 0; const TT = 2 * s.stabT, K2 = Math.round(TT / SDT);
        for (let k = 1; k <= K2; k++) { FX.DP.rk4(a, P, SDT, s.rod); FX.DP.rk4(b, P, SDT, s.rod); if (k % 5 === 0) { let L = 0; for (let q = 0; q < 4; q++) L += (b[q] - a[q]) ** 2; L = Math.sqrt(L) || 1e-300; sum += Math.log(L / 1e-4); for (let q = 0; q < 4; q++) b[q] = a[q] + (b[q] - a[q]) * 1e-4 / L; } if (k % 1500 === 0) yield; }
        if (sum > thr(TT) + 1) continue;
        const rust = tt && !s.w1 && !s.w2 && labAt([0, 0]) === c.n, m = { p: rust ? [0, 0] : p, T: rust ? 0 : -1, size: c.all.length }; isl.push(m); if (!s.damp) todo.push([rust ? null : m, c, want]);
      }
      /* hoe dicht keert de slinger terug bij zijn begintoestand? */
      const back = p => { const s0 = FX.DP.ic(s, ...p), a = s0.slice(), u = [1, 1, s.rod ? 1 : 1 / W2, s.rod ? 1 : 1 / W2], df = () => a.map((q, i) => (i < 2 ? wrap(q - s0[i]) : q - s0[i]) * u[i]); let pr = [0, 0, 0, 0], best = [9, 0], far = 0;
        for (let k = 1; k <= 2000; k++) { FX.DP.rk4(a, P, SDT, s.rod); const c = df(), r = Math.hypot(...c); far = Math.max(far, r);
          if (far > .3 && r < far * .5) { let e = 0, f = 0; for (let i = 0; i < 4; i++) { const g = c[i] - pr[i]; e += g * g; f -= pr[i] * g; } const z = Math.max(0, Math.min(1, f / e)), d = Math.hypot(...c.map((q, i) => pr[i] + (q - pr[i]) * z)); if (d < best[0] - 1e-4) best = [d, (k - 1 + z) * SDT]; }
          pr = c; } return best; };
      /* een stabiele baan is na tien rondes nog steeds terug; een instabiele is dan weggelopen */
      const blijft = (p, T) => { const s0 = FX.DP.ic(s, ...p), a = s0.slice(), n = Math.ceil(10 * T / SDT), u = s.rod ? 1 : 1 / W2; for (let k = 0; k < n; k++) FX.DP.rk4(a, P, 10 * T / n, s.rod); return Math.hypot(wrap(a[0] - s0[0]), wrap(a[1] - s0[1]), (a[2] - s0[2]) * u, (a[3] - s0[3]) * u) < .15; };
      for (const [m0, c, want] of todo) {
        let m = m0, left = want; const M = Math.min(260, 24 + want * 9), top = [], gap = want > 1 ? v[3] * .1 : 0, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= gap;
        for (let k = 0; k < M; k++) { const q = c.all[Math.floor(((k * .6180339887 + .5) % 1) * c.all.length)], p = [wx(q % w), wy(Math.floor(q / w))]; top.push([...back(p), p]); if (k % 4 === 3) yield; }
        top.sort((a, b) => a[0] + a[1] * 2e-3 - b[0] - b[1] * 2e-3);
        const tried = [];
        for (const start of top) {
          if (left <= 0 || tried.length >= 4 + want * 2) break;
          let [d, T, p] = start; if (d > .5 || !tried.every(q => far(p, q)) || !isl.every(o => o === m || far(p, o.p))) continue; tried.push(p);
          let step = Math.max(v[2] / w * 2, Math.min(v[3] * .04, Math.sqrt(c.all.length) * v[2] / w * .3));
          for (let it = 0; it < 26 && d > 1e-3; it++) { let got = false; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, -.7], [.7, -.7], [-.7, .7]]) { const q = [p[0] + e * step, p[1] + f * step]; if (labAt(q) !== c.n) continue; const [d2, T2] = back(q); if (d2 < d) { d = d2; T = T2; p = q; got = true; break; } } if (!got) step /= 2; yield; }
          if (d < .003 && isl.every(o => o === m || far(p, o.p)) && blijft(p, T)) { if (m) { if (sel && sel[0] === m.p[0] && sel[1] === m.p[1]) { sel = p.slice(); s._sel = sel; } m.p = p; m.T = T; m = null; } else isl.push({ p, T, size: c.all.length }); left--; }
          yield;
        }
      }
    }
    function advance(S, n, o = { dt: s.dt, eps: s.eps, lyap: needL ? 1 : 0 }) {
      while (n > 0) { /* korte pakketjes: zo blijft het scherm vloeiend */
        const m = Math.min(n, 64), out = alloc(S.f.w, S.f.h);
        upd.use().set({ ...physU(), init: 0, A: S.f.texs[0], B: S.f.texs[1], X: S.f.texs[2], ...o, steps: m, t0: S.k * o.dt }).draw(out);
        release(S.f); S.f = out; S.k += m; n -= m; spent += S.f.w * S.f.h * m * (S === stab ? 2 : 1);
      }
    }
    const dropJob = () => { if (job) { release(job.f); job = null; } };
    function compute() {
      if (s.mode === 'lyap') needL = true;
      const v = vec(), c = cfg(), key = c + '|' + v.join();
      s._view = [view.cx, view.cy, view.h];
      if (fence) {
        const st = gl.clientWaitSync(fence, 0, 0);
        if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) { if (++late === 2) rate = Math.max(5e5, rate * .6); return; }
        gl.deleteSync(fence); fence = null; const took = performance.now() - fenceAt; if (took > 45) { if (late < 2) rate = Math.max(5e5, rate * .7); } else if (late === 0 && spent >= rate * .5) rate = Math.min(6e9, rate * 1.3); late = 0;
      }
      spent = 0;
      if (!cur) { cur = start(false, key, v); }
      if (job && (job.k > K || (job.key !== key && !job.lo) || job.cfg !== c)) dropJob();
      const stale = cur.key !== key || cur.k > K;
      if (!job && (stale || cur.lo)) { const lo = stale && W * H * K > rate * 2; job = start(lo, key, v); job.cfg = c; }
      const S = job || cur, px = S.f.w * S.f.h;
      if (S.k < K) advance(S, Math.min(K - S.k, Math.max(1, Math.floor(rate / px))));
      if (job && job.k >= K) { release(cur.f); cur = job; job = null; }
      if (!job && !cur.lo && cur.key === key && cur.k === K && s.running && !drag) { K += s.steps | 0; advance(cur, Math.min(K - cur.k, Math.max(1, Math.floor(rate / px)))); }
      stepStab(v);
      if (spent) { fenceAt = performance.now(); fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    }
    function restart() { K = 0; needL = s.mode === 'lyap'; dropJob(); if (cur) release(cur.f); cur = null; cpu = null; }
    function size() {
      const r = ctx.size(s.res), k = Math.min(1, Math.sqrt(3.2e6 * Math.max(1, s.res * s.res) / (r.w * r.h)));
      W = Math.max(1, Math.round(r.w * k)); H = Math.max(1, Math.round(r.h * k));
      cv.width = Math.min(Math.round(r.cw * r.dpr), W * 4); cv.height = Math.min(Math.round(r.ch * r.dpr), H * 4); ov.width = r.cw * r.dpr; ov.height = r.ch * r.dpr;
      dropJob(); pool.forEach(f => FX.gl.freeFB(gl, f)); pool = []; if (cur && !fits(cur.f)) cur.key = '';
    }

    /* ---------- de gekozen slinger, 64-bit op de CPU ---------- */
    let cpu = null, drag = null;
    const planeXY = v => ({ tt: [wrap(v[0]), wrap(v[1])], t1w1: [wrap(v[0]), v[2]], t2w2: [wrap(v[1]), v[3]], ww: [v[2], v[3]], t1w2: [wrap(v[0]), v[3]] }[s.plane]);
    const startState = () => FX.DP.ic(s, sel[0], sel[1]);
    function syncCPU() {
      if (!sel) { cpu = null; return; }
      const d = s.nbD * view.upp(ctx.ch()), key = [cfg(), sel, s.eps, s.buren && d].join('|');
      if (!cpu || cpu.key !== key || cpu.k > K) {
        const P = FX.DP.params(s), a = startState(), b = a.slice(); b[0] += s.eps * .5; b[1] -= s.eps * .5; b[2] += s.eps * .5; b[3] -= s.eps * .5;
        cpu = { key, a, b, P, k: 0, path: [[wrap(a[0]), wrap(a[1]), ...planeXY(a)]], flipT: -1, lsum: 0, nb: s.buren ? Array.from({ length: 8 }, (_, i) => FX.DP.ic(s, sel[0] + Math.cos(i * TAU / 8) * d, sel[1] + Math.sin(i * TAU / 8) * d)) : [] };
      }
      const t0 = performance.now();
      while (cpu.k < K && performance.now() - t0 < 10) for (let q = 0; q < 20 && cpu.k < K; q++) {
        const n = Math.min(4, K - cpu.k);
        for (let i = 0; i < n; i++) {
          FX.DP.rk4(cpu.a, cpu.P, s.dt, s.rod); FX.DP.rk4(cpu.b, cpu.P, s.dt, s.rod); for (const v of cpu.nb) FX.DP.rk4(v, cpu.P, s.dt, s.rod);
          if (cpu.flipT < 0 && (Math.abs(cpu.a[0]) > Math.PI || Math.abs(cpu.a[1]) > Math.PI)) cpu.flipT = (cpu.k + i + 1) * s.dt;
          const df = [0, 1, 2, 3].map(k => cpu.b[k] - cpu.a[k]), L = Math.hypot(...df);
          if (L > 0) { cpu.lsum += Math.log(L / s.eps); for (let k = 0; k < 4; k++) cpu.b[k] = cpu.a[k] + df[k] * s.eps / L; }
        }
        cpu.k += n; cpu.path.push([wrap(cpu.a[0]), wrap(cpu.a[1]), ...planeXY(cpu.a)]); if (cpu.path.length > 6000) cpu.path.splice(0, 500);
      }
    }

    /* welke kleur hoort bij welke hoeken? */
    const KM = 128, kc = document.createElement('canvas'); kc.width = kc.height = KM; const kx = kc.getContext('2d', { willReadFrequently: true }); let kd = null, kKey = '';
    function keyMap() {
      const kind = { img: s.img, pos: s.img, six: 'kaart', angles: 'kaart', a1: 'a1', a2: 'a2' }[s.mode] || '', key = kind + s.pal + (ownImg ? ownImg.src : '');
      if (key === kKey) return; kKey = key; kd = null; if (!kind) return;
      if (kind[0] === 'a') { const p = FX.palData('cyc', s.pal, KM); for (let i = 0; i < KM; i++) { kx.fillStyle = `rgb(${p[i * 4]},${p[i * 4 + 1]},${p[i * 4 + 2]})`; kind === 'a1' ? kx.fillRect(i, 0, 1, KM) : kx.fillRect(0, KM - 1 - i, KM, 1); } }
      else paintImg(kx, KM, kind);
      kd = kx.getImageData(0, 0, KM, KM).data;
    }
    const colAt = (a, b) => { if (!kd) return '#ffffff'; const i = Math.min(KM - 1, Math.floor((wrap(a) / TAU + .5) * KM)), j = Math.min(KM - 1, Math.floor((.5 - wrap(b) / TAU) * KM)), k = (Math.max(0, j) * KM + Math.max(0, i)) * 4; return `rgb(${kd[k]},${kd[k + 1]},${kd[k + 2]})`; };

    /* slinger tekenen in vaste kleuren: arm 1 roze, arm 2 blauw */
    function pend(x, ox, oy, sc, a, b, P, w, o = {}) {
      const x1 = ox + Math.sin(a) * P.l1 * sc, y1 = oy + Math.cos(a) * P.l1 * sc, x2 = x1 + Math.sin(b) * P.l2 * sc, y2 = y1 + Math.cos(b) * P.l2 * sc;
      x.lineCap = 'round'; x.lineWidth = w; x.strokeStyle = o.c || C1; x.beginPath(); x.moveTo(ox, oy); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = o.c || C2; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
      if (o.bob) { x.fillStyle = '#fff'; x.beginPath(); x.arc(x1, y1, w * 1.5, 0, 7); x.fill(); x.fillStyle = o.bob; x.beginPath(); x.arc(x2, y2, w * 2.1, 0, 7); x.fill(); x.lineWidth = Math.max(1, w * .4); x.strokeStyle = '#fff'; x.stroke(); }
      return [x1, y1, x2, y2];
    }

    /* ---------- slingerkaartje: versleepbare slinger met de kleurkaart erbij ---------- */
    const card = document.createElement('div'); card.className = 'pcard';
    card.innerHTML = `<canvas aria-label="Gekozen slinger. Sleep een arm om een ander begin te kiezen."></canvas><button class="x" type="button" aria-label="Kaartje verbergen"><svg viewBox="0 0 20 20"><path d="m6 6 8 8M14 6l-8 8"/></svg></button><dl class="ro"><dt>begin</dt><dd><span class="t1"></span>&ensp;<span class="t2"></span></dd><dt>gedrag</dt><dd class="g"></dd></dl>`;
    el.append(card);
    const pc = card.querySelector('canvas'), px2 = pc.getContext('2d'), r1 = card.querySelector('.t1'), r2 = card.querySelector('.t2'), rg = card.querySelector('.g');
    card.querySelector('.x').addEventListener('click', () => { s.card = false; ctx.sync(); });
    let geo = null, cardC = '#fff';
    function drawCard() {
      card.hidden = !s.card || !sel || !!(build && build.n); if (card.hidden) return;
      const d = ctx.dpr(), cw = pc.clientWidth || 200, chh = Math.round(cw * .92); if (pc.width !== Math.round(cw * d)) { pc.width = Math.round(cw * d); pc.height = Math.round(chh * d); }
      const x = px2; x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#0a0a0d'; x.fillRect(0, 0, cw, chh);
      const st0 = startState(), P = FX.DP.params(s), a = drag ? st0 : cpu ? cpu.a : st0, ks = Math.round(cw * .33), sc = Math.min(cw * .46, chh * .46) / (P.l1 + P.l2), ox = cw * .46, oy = chh * .47;
      cardC = colAt(a[0], a[1]);
      if (cpu && !drag) { const N = cpu.path.length, m = Math.max(1, N - 700); x.lineWidth = 1.4; for (let i = m; i < N; i += 7) { const e = Math.min(N - 1, i + 6), c = cpu.path[e]; x.strokeStyle = colAt(c[0], c[1]); x.globalAlpha = (i - m) / (N - m) * .85; x.beginPath(); for (let j = i - 1; j <= e; j++) { const q = cpu.path[j], X = ox + (Math.sin(q[0]) * P.l1 + Math.sin(q[1]) * P.l2) * sc, Y = oy + (Math.cos(q[0]) * P.l1 + Math.cos(q[1]) * P.l2) * sc; j < i ? x.moveTo(X, Y) : x.lineTo(X, Y); } x.stroke(); } x.globalAlpha = 1; }
      if (!drag) pend(x, ox, oy, sc, st0[0], st0[1], P, 1.2, { c: 'rgba(255,255,255,.4)' });
      if (cpu && !drag) cpu.nb.forEach((v, i) => { const [r, g, b] = FX.hsvArr(i / 8, .5, 1); pend(x, ox, oy, sc, v[0], v[1], P, 1.3, { c: `rgba(${r | 0},${g | 0},${b | 0},.8)` }); });
      const p = pend(x, ox, oy, sc, a[0], a[1], P, Math.max(3, cw / 50), { bob: cardC });
      geo = { ox, oy, p, sc, P };
      if (kd) { /* kleurkaart met draadkruis: θ₁ en θ₂ wijzen samen de kleur aan */
        const bx = cw - ks - 8, by = chh - ks - 8, X = bx + (wrap(a[0]) / TAU + .5) * ks, Y = by + (.5 - wrap(a[1]) / TAU) * ks;
        x.drawImage(kc, bx, by, ks, ks); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 4; x.beginPath(); x.moveTo(X, by); x.lineTo(X, by + ks); x.moveTo(bx, Y); x.lineTo(bx + ks, Y); x.stroke();
        x.lineWidth = 2; x.strokeStyle = C1; x.beginPath(); x.moveTo(X, by); x.lineTo(X, by + ks); x.stroke(); x.strokeStyle = C2; x.beginPath(); x.moveTo(bx, Y); x.lineTo(bx + ks, Y); x.stroke();
        x.fillStyle = cardC; x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.beginPath(); x.arc(X, Y, 4.5, 0, 7); x.fill(); x.stroke();
      }
      FX.txt(r1, 'θ₁ ' + FX.fmt(st0[0], .01)); FX.txt(r2, 'θ₂ ' + FX.fmt(st0[1], .01));
      const T = cpu ? cpu.k * s.dt : 0, lam = T > 0 ? cpu.lsum / T : 0;
      const eil = s.stab && sel && isl.find(m => m.p[0] === sel[0] && m.p[1] === sel[1]);
      FX.txt(rg, eil ? (eil.T > 0 ? `stabiel, elke ${eil.T.toFixed(2).replace('.', ',')} s` : 'stabiel') : T < 4 ? 'net begonnen' : (lam > .9 ? 'chaotisch' : lam > .45 ? 'twijfelgeval' : 'regelmatig') + (cpu.flipT < 0 ? '' : ', slaat om'));
      const ti = `λ ≈ ${lam.toFixed(2)} per seconde` + (cpu && cpu.flipT >= 0 ? `, eerste keer om na ${cpu.flipT.toFixed(1)} s` : ''); if (rg.title !== ti) rg.title = ti;
    }
    const cpos = e => { const r = pc.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function dragTo(e) {
      const [mx, my] = cpos(e), st = startState(), { ox, oy, sc, P } = geo; let i = drag.arm, ang;
      if (i === 0) ang = Math.atan2(mx - ox, my - oy); else ang = Math.atan2(mx - ox - Math.sin(st[0]) * P.l1 * sc, my - oy - Math.cos(st[0]) * P.l1 * sc);
      const slotOf = { tt: [0, 1], t1w1: [0, -1], t2w2: [-1, 0], ww: [-1, -1], t1w2: [0, -1] }[s.plane][i];
      if (slotOf >= 0) { sel = sel.slice(); sel[slotOf] = ang; s._sel = sel; } else { s[i ? 't2' : 't1'] = ang; }
      ctx.sync();
    }
    pc.addEventListener('pointerdown', e => { if (!geo) return; const [mx, my] = cpos(e), p = geo.p, d1 = Math.hypot(mx - p[0], my - p[1]), d2 = Math.hypot(mx - p[2], my - p[3]); drag = { arm: d1 < d2 ? 0 : 1 }; stopBuild(); pc.setPointerCapture(e.pointerId); if (Math.min(d1, d2) < 60) dragTo(e); });
    pc.addEventListener('pointermove', e => { if (drag) dragTo(e); });
    for (const n of ['pointerup', 'pointercancel']) pc.addEventListener(n, () => { drag = null; });

    /* hoeken tegen de tijd, in het tabblad */
    const slot = ctx.slot('insp'); slot.innerHTML = `<div class="lb">Hoeken in de tijd</div><canvas class="insp" width="624" height="200"></canvas>`;
    const gcv = slot.querySelector('canvas'), gx2 = gcv.getContext('2d');
    function drawAngles() {
      if (!gcv.offsetParent) return; const w = gcv.width, h = gcv.height; gx2.fillStyle = '#0a0a0d'; gx2.fillRect(0, 0, w, h); gx2.strokeStyle = 'rgba(255,255,255,.2)'; gx2.lineWidth = 1; gx2.beginPath(); gx2.moveTo(0, h / 2); gx2.lineTo(w, h / 2); gx2.stroke();
      if (!cpu) return; const Q = cpu.path.slice(-w);
      for (const [k, col] of [[0, C1], [1, C2]]) { gx2.strokeStyle = col; gx2.lineWidth = 2.4; gx2.beginPath(); let pv = null; Q.forEach((q, i) => { const X = w - Q.length + i, Y = h / 2 - q[k] / Math.PI * (h / 2 - 8); pv !== null && Math.abs(q[k] - pv) < 3 ? gx2.lineTo(X, Y) : gx2.moveTo(X, Y); pv = q[k]; }); gx2.stroke(); }
    }

    /* ---------- raster en sporengalerij ---------- */
    const G = () => { const n = build ? build.n : s.gridN | 0, nx = Math.max(2, n), ny = Math.max(2, Math.round(ctx.ch() / (ctx.cw() / nx))), pix = build ? !!build.n : s.pix; return { nx, ny, pix, pend: build ? build.n && build.n <= 48 : s.grid === 'slingers' || s.grid === 'beide', trace: !build && (s.grid === 'sporen' || s.grid === 'beide') }; };
    let tr = null, trKey = '', trAt = 0;
    const heat = t => { const c = [[72, 224, 190], [255, 214, 64], [255, 84, 58]], k = Math.min(1, Math.floor(t * 2)), f = t * 2 - k; return c[k].map((v, i) => Math.round(v + (c[k + 1][i] - v) * f)); };
    function traces(g) {
      const v = vec(), key = [cfg().split(',').slice(0, 12), v, g.nx, g.ny, s.traceT, ov.width, ov.height].join('|');
      if (key !== trKey) { trKey = key; trAt = performance.now(); }
      if ((!tr || tr.key !== key) && performance.now() - trAt > (tr ? 140 : 0)) { const c = document.createElement('canvas'); c.width = ov.width; c.height = ov.height; const o = Array.from({ length: g.nx * g.ny }, (_, i) => i), q = i => Math.hypot(i % g.nx - g.nx / 2 + .5, Math.floor(i / g.nx) - g.ny / 2 + .5); o.sort((a, b) => q(a) - q(b)); tr = { key, v, nx: g.nx, ny: g.ny, c, x: c.getContext('2d'), o, i: 0 }; }
      const t0 = performance.now(), P = FX.DP.params(s), h = .01, n = Math.round(s.traceT / h);
      while (tr && tr.i < tr.o.length && performance.now() - t0 < 10) {
        const id = tr.o[tr.i++], fx = (id % tr.nx + .5) / tr.nx, fy = (Math.floor(id / tr.nx) + .5) / tr.ny, w = tr.c.width / tr.nx, sc = Math.min(w, tr.c.height / tr.ny) * .46 / (P.l1 + P.l2), cx = fx * tr.c.width, cy = fy * tr.c.height;
        const a = FX.DP.ic(s, tr.v[0] + (fx * 2 - 1) * tr.v[2], tr.v[1] + (1 - fy * 2) * tr.v[3]), b = a.slice(); b[0] += 1e-7; let ls = 0; const p = new Path2D();
        for (let k = 0; k <= n; k++) {
          if (k % 3 === 0) { const X = cx + (Math.sin(a[0]) * P.l1 + Math.sin(a[1]) * P.l2) * sc, Y = cy + (Math.cos(a[0]) * P.l1 + Math.cos(a[1]) * P.l2) * sc; k ? p.lineTo(X, Y) : p.moveTo(X, Y); }
          FX.DP.rk4(a, P, h, s.rod); FX.DP.rk4(b, P, h, s.rod);
          if (k % 20 === 19) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2], b[3] - a[3]) || 1e-16; ls += Math.log(L / 1e-7); for (let q = 0; q < 4; q++) b[q] = a[q] + (b[q] - a[q]) * 1e-7 / L; }
        }
        const lam = ls / s.traceT, [R, Gc, B] = heat(Math.max(0, Math.min(1, (lam - .35) / 1.2))); tr.x.strokeStyle = `rgba(${R},${Gc},${B},${Math.max(.35, Math.min(.95, 14 / s.traceT + .25))})`; tr.x.lineWidth = Math.max(.8, w / 130); tr.x.lineJoin = 'round'; tr.x.stroke(p);
      }
    }

    /* geluid: θ₁ links, θ₂ rechts */
    let audio = null, src = null;
    function listen() {
      if (!sel) { ctx.toast('Klik eerst in het beeld om een slinger te kiezen.'); return; }
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (src) { try { src.stop(); } catch (e) {} }
      const sr = audio.sampleRate, N = Math.floor(sr * 6), buf = audio.createBuffer(2, N, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
      const P = FX.DP.params(s), st = FX.DP.ic(s, sel[0], sel[1]), dts = s.pitch / sr, sub = Math.max(1, Math.ceil(dts / 0.005)), h = dts / sub;
      for (let i = 0; i < N; i++) { for (let k = 0; k < sub; k++) FX.DP.rk4(st, P, h, s.rod); L[i] = Math.sin(st[0]); R[i] = Math.sin(st[1]); }
      for (const ch of [L, R]) { let m = 0; for (let i = 0; i < N; i++) m += ch[i]; m /= N; let mx = 1e-9; for (let i = 0; i < N; i++) { ch[i] -= m; mx = Math.max(mx, Math.abs(ch[i])); } const fade = Math.floor(sr * .05); for (let i = 0; i < N; i++) ch[i] *= .6 / mx * Math.min(1, i / fade, (N - 1 - i) / fade); }
      src = audio.createBufferSource(); src.buffer = buf; src.connect(audio.destination); src.start();
      ctx.toast(`Je hoort ${(6 * s.pitch).toFixed(0)} s slingertijd in 6 s: θ₁ links, θ₂ rechts.`);
    }


    let legPal = null, legKey = '';
    function drawLegend(x) {
      x.textAlign = 'left';
      const Wc = ctx.cw(), bw = 14, bh = Math.min(260, ctx.ch() * 0.45), X = Wc - bw - 190, Y = 110;
      x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(X - 10, Y - 28, bw + 96, bh + 54);
      x.fillStyle = '#e8e9ee'; x.font = '600 13px Archivo, sans-serif'; x.textBaseline = 'middle';
      if (s.mode === 'heyl') {
        const rows = [['#1abf40', '< 10'], ['#d92626', '< 100'], ['#9933bf', '< 1000'], ['#2659e6', '< 10000'], ['#000000', 'nooit']];
        x.fillText('omslaan na', X - 2, Y - 14);
        rows.forEach(([c, t], i) => { x.fillStyle = c; x.fillRect(X, Y + i * 24, bw, 18); x.strokeStyle = '#555'; x.strokeRect(X, Y + i * 24, bw, 18); x.fillStyle = '#e8e9ee'; x.fillText(t + (i < 4 ? ' √(l/g)' : ''), X + bw + 8, Y + i * 24 + 9); });
        return;
      }
      const k = s.spal; if (k !== legKey) { legPal = FX.palData('seq', k, 256); legKey = k; }
      for (let i = 0; i < bh; i++) { const f = 1 - i / bh, j = Math.floor(f * 255) * 4; x.fillStyle = `rgb(${legPal[j]},${legPal[j + 1]},${legPal[j + 2]})`; x.fillRect(X, Y + i, bw, 1.5); }
      x.strokeStyle = '#555'; x.strokeRect(X, Y, bw, bh);
      x.fillStyle = '#e8e9ee';
      const lab = { lyap: ['chaotisch', 'Lyapunov λ', 'regelmatig'], flip: ['snel om', 'tijd tot omslaan', `laat (${(K * s.dt).toFixed(0)} s)`], flips: ['vaak', 'keer omgeslagen', '1 keer'] }[s.mode];
      x.fillText(lab[1], X - 2, Y - 14); x.fillText(lab[0], X + bw + 6, Y + 6); x.fillText(lab[2], X + bw + 6, Y + bh - 6);
      if (s.mode === 'flip' || s.mode === 'flips') { x.fillStyle = s.flipBg; x.fillRect(X, Y + bh + 8, bw, 10); x.strokeRect(X, Y + bh + 8, bw, 10); x.fillStyle = '#e8e9ee'; x.fillText('nooit', X + bw + 6, Y + bh + 13); }
    }

    function drawAxes(x) {
      const cw = ctx.cw(), ch = ctx.ch(), L = label[s.plane], v = vec(), yb = ch - 96, xr = cw - 34, left = s.card && sel && !card.hidden ? card.offsetLeft + card.offsetWidth + 16 : 24, small = cw < 600;
      const nice = (span, ang) => { if (ang) { for (const d of [1, 2, 4, 8, 16]) if (span / (Math.PI / d) >= (small ? 2 : 4)) return Math.PI / d; } const r = span / 5, e = 10 ** Math.floor(Math.log10(r)); return [1, 2, 5, 10].find(m => m * e >= r) * e; };
      const name = (q, st) => { if (Math.abs(st * 4 / Math.PI % 1) < 1e-9 && st > .7) { const k = Math.round(q / Math.PI * 4); if (!k) return '0'; const g = k % 4 === 0 ? [k / 4, 1] : k % 2 === 0 ? [k / 2, 2] : [k, 4]; return (g[0] < 0 ? '−' : '') + (Math.abs(g[0]) === 1 ? '' : Math.abs(g[0])) + 'π' + (g[1] === 1 ? '' : '/' + g[1]); } return FX.fmt(q, st).replace('-', '−'); };
      const txt = (t, X, Y, c, al) => { x.textAlign = al; x.lineWidth = 3.5; x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineJoin = 'round'; x.strokeText(t, X, Y); x.fillStyle = c; x.fillText(t, X, Y); };
      const glyph = (X, Y, q, c, lab, dir) => { x.fillStyle = 'rgba(0,0,0,.66)'; x.beginPath(); x.arc(X, Y, 13, 0, 7); x.fill(); x.strokeStyle = c; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.sin(q) * 9.5, Y + Math.cos(q) * 9.5); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(X, Y, 1.8, 0, 7); x.fill(); };
      x.textBaseline = 'middle';
      for (const h of [0, 1]) {
        const ang = L[h][0] === 'θ', c = L[h].endsWith('₁') ? C1 : C2, lo = h ? v[1] - v[3] : v[0] - v[2], hi = h ? v[1] + v[3] : v[0] + v[2], st = nice(hi - lo, ang);
        x.font = '600 13px Archivo, sans-serif';
        for (let k = Math.ceil(lo / st); k * st <= hi; k++) {
          const q = k * st, [X, Y] = view.toScreen(h ? v[0] : q, h ? q : v[1], cw, ch);
          if (h ? Y < 86 || Y > ch - 190 : X < left + 14 || X > cw - 116) continue;
          if (h) { if (ang) glyph(xr, Y, q, c); txt(name(q, st), xr - (ang ? 20 : 0), Y, '#fff', 'right'); }
          else { if (ang) glyph(X, yb, q, c); txt(name(q, st), X, yb - (ang ? 24 : 0), '#fff', 'center'); }
        }
        x.font = '700 16px Archivo, sans-serif'; h ? txt(L[1], xr, 70, c, 'center') : txt(L[0], cw - 84, yb, c, 'center');
      }
    }
    function drawOverlay() {
      const x = ov.getContext('2d'), d = ctx.dpr(), cw = ctx.cw(), ch = ctx.ch(), g = G(), P = FX.DP.params(s); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, cw + 1, ch + 1); x.textAlign = 'left';
      if (g.trace) {
        x.fillStyle = `rgba(0,0,0,${s.gridDim})`; x.fillRect(0, 0, cw, ch); traces(g);
        if (tr) { const [X0, Y0] = view.toScreen(tr.v[0] - tr.v[2], tr.v[1] + tr.v[3], cw, ch), [X1, Y1] = view.toScreen(tr.v[0] + tr.v[2], tr.v[1] - tr.v[3], cw, ch); x.drawImage(tr.c, X0, Y0, X1 - X0, Y1 - Y0); }
      }
      if (g.pend && gridR.data && gridR.w === g.nx && gridR.h === g.ny) {
        const w = cw / g.nx, k = w * .44 / (P.l1 + P.l2), lw = Math.max(1.2, w * .045), D = gridR.data, A1 = new Path2D(), A2 = new Path2D();
        for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const q = (j * g.nx + i) * 4; if (D[q] > 1e8) continue; const X = (i + .5) * w, Y = (1 - (j + .5) / g.ny) * ch, X1 = X + Math.sin(D[q]) * P.l1 * k, Y1 = Y + Math.cos(D[q]) * P.l1 * k; A1.moveTo(X, Y); A1.lineTo(X1, Y1); A2.moveTo(X1, Y1); A2.lineTo(X1 + Math.sin(D[q + 1]) * P.l2 * k, Y1 + Math.cos(D[q + 1]) * P.l2 * k); }
        x.lineCap = 'round'; x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = lw + 2.5; x.stroke(A1); x.stroke(A2); x.strokeStyle = '#fff'; x.lineWidth = lw; x.stroke(A1); x.stroke(A2);
      }
      if (s.mode === 'six') {
        x.font = '600 14px Archivo, sans-serif'; x.textBaseline = 'middle';
        SIXN.forEach((n, i) => { const X = (i % 3) * cw / 3 + 10, Y = (Math.floor(i / 3) + 1) * ch / 2 - (i > 2 ? 90 : 20), w = x.measureText(n).width; x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(X - 6, Y - 12, w + 12, 24); x.fillStyle = '#fff'; x.fillText(n, X, Y); });
        return;
      }
      if (s.axes && !g.trace && s.mode !== 'six' && !(build && build.n)) drawAxes(x);
      if (s.legend && ['lyap', 'flip', 'flips', 'heyl'].includes(s.mode)) drawLegend(x);
      if (build && build.n) { const n = g.nx * g.ny, t = n.toLocaleString('nl') + ' slingers'; x.font = '750 34px Archivo, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.lineWidth = 8; x.lineJoin = 'round'; x.strokeStyle = '#000'; x.strokeText(t, cw / 2, 104); x.fillStyle = '#fff'; x.fillText(t, cw / 2, 104); x.textAlign = 'left'; }
      if (sel && !(build && build.n)) {
        if (s.showPath && !g.trace && cpu && cpu.path.length > 1 && !drag) {
          { const L = new Path2D(); let pv = null; x.lineJoin = 'round';
            for (let i = Math.max(0, cpu.path.length - 4000); i < cpu.path.length; i++) { const q = cpu.path[i], [X, Y] = view.toScreen(q[2], q[3], cw, ch); if (pv && Math.abs(q[2] - pv[2]) < 3 && Math.abs(q[3] - pv[3]) < 3) L.lineTo(X, Y); else L.moveTo(X, Y); pv = q; }
            for (const [c, w] of [['rgba(0,0,0,.7)', 4], ['#fff', 1.6]]) { x.strokeStyle = c; x.lineWidth = w; x.stroke(L); } }
        }
        const [sx, sy] = view.toScreen(sel[0], sel[1], cw, ch);
        if (!card.hidden && sx > 0 && sy > 0 && sx < cw && sy < ch) { /* lijn van pixel naar kaartje, in de kleur van dit moment */
          const L = card.offsetLeft, Tp = card.offsetTop, tx = Math.max(L, Math.min(L + card.offsetWidth, sx)), ty = Math.max(Tp, Math.min(Tp + card.offsetHeight, sy));
          if (tx !== sx || ty !== sy) for (const [c, w] of [['rgba(0,0,0,.8)', 6], [cardC, 3]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(sx, sy); x.lineTo(tx, ty); x.stroke(); }
        }
        if (s.buren) { const r = Math.max(9, s.nbD); x.strokeStyle = '#fff'; x.setLineDash([3, 3]); x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, r + 6, 0, 7); x.stroke(); x.setLineDash([]); }
        x.fillStyle = cardC; x.beginPath(); x.arc(sx, sy, 8, 0, 7); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 5; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.stroke();
      }
      if (s.stab && s.stabPts && !build) {
        for (const m of isl) { const [X, Y] = view.toScreen(...m.p, cw, ch); if (X < -9 || Y < -9 || X > cw + 9 || Y > ch + 9) continue; x.beginPath(); x.arc(X, Y, m.T >= 0 ? 5.5 : 4, 0, 7); x.fillStyle = m.T >= 0 ? '#5affb8' : '#0c3a29'; x.fill(); x.strokeStyle = '#000'; x.lineWidth = 4; x.stroke(); x.strokeStyle = m.T >= 0 ? '#fff' : '#5affb8'; x.lineWidth = 1.8; x.stroke(); }
        const m = hov && nearIsl(...hov); if (m) { const [X, Y] = view.toScreen(...m.p, cw, ch), t = m.T > 0 ? `herhaalt elke ${m.T.toFixed(2).replace('.', ',')} s` : m.T === 0 ? 'hangt stil' : 'stabiel'; x.font = '650 14px Archivo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width + 20, bx = Math.max(w / 2 + 6, Math.min(cw - w / 2 - 6, X)), by = Y > 120 ? Y - 26 : Y + 26; x.fillStyle = '#000'; x.fillRect(bx - w / 2, by - 14, w, 28); x.fillStyle = '#5affb8'; x.fillText(t, bx, by + 1); x.textAlign = 'left'; return; }
      }
      if (hov && s.lens && !g.trace && hovR.data && hovR.data[0] < 1e8 && !(build && build.n)) {
        const D = hovR.data, r = 46, X = hov[0] + (hov[0] > cw - 130 ? -66 : 66), Y = Math.max(r + 8, hov[1] - 58), c = colAt(D[0], D[1]);
        x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); x.moveTo(hov[0], hov[1]); x.lineTo(X, Y); x.stroke();
        x.fillStyle = 'rgba(8,8,11,.9)'; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 8; x.stroke(); x.strokeStyle = c; x.lineWidth = 5; x.stroke(); pend(x, X, Y, r * .8 / (P.l1 + P.l2), D[0], D[1], P, 3, { bob: c });
      }
    }

    const stopBuild = () => { build = null; };
    const nearIsl = (x, y, r = 14) => { let b = null; if (s.stab && s.stabPts) for (const m of isl) { const [X, Y] = view.toScreen(...m.p, ctx.cw(), ctx.ch()), d = Math.hypot(X - x, Y - y); if (d < r) { r = d; b = m; } } return b; };
    const pickIsl = m => { sel = m.p.slice(); s._sel = sel; s.card = true; ctx.sync(); };
    const setStab = on => { s.stab = on; if (on) { stopBuild(); if (s.mode === 'pos' || s.mode === 'six') s.mode = 'angles'; } ctx.sync(); };
    FX.panzoom(ov, {
      pan(dx, dy) { view.pan(dx, dy, ctx.ch()); stopBuild(); },
      zoom(f, x, y) { view.zoom(f, x, y, ctx.cw(), ctx.ch()); if (view.h > 40) view.h = 40; stopBuild(); },
      click(x, y) { const m = nearIsl(x, y); if (m) { stopBuild(); pickIsl(m); return; } sel = view.toWorld(x, y, ctx.cw(), ctx.ch()); s._sel = sel; if (!s.card) { s.card = true; ctx.sync(); } stopBuild(); },
      hover(x, y) { hov = [x, y]; ov.style.cursor = nearIsl(x, y) ? 'pointer' : ''; }, leave() { hov = null; },
    });
    const SCENE = {
      ontstaan() { Object.assign(s, { mode: 'angles', grid: 'uit', pix: false, plane: 'tt', running: true }); view.reset(); restart(); build = { n: 6, i: 0, t: 0 }; },
      sporen() { Object.assign(s, { grid: 'sporen', gridN: ctx.cw() < 600 ? 7 : 14, gridDim: .8, plane: 'tt', mode: 'angles', pix: false }); view.reset(); },
      punten() { Object.assign(s, { mode: 'pos', img: 'kaart', grid: 'uit', pix: false, plane: 'tt', running: true }); view.reset(); restart(); },
      chaos() { Object.assign(s, { mode: 'lyap', grid: 'uit', pix: false, plane: 'tt', running: true }); view.reset(); if (K * s.dt > 25) restart(); },
    };
    const stabP = document.createElement('p'); stabP.className = 'note'; ctx.slot('stab').append(stabP);
    size();
    return {
      timeline: { t: () => K * s.dt, max: () => Math.max(30, Math.ceil(K * s.dt / 30 + 1e-9) * 30), seek(t) { stopBuild(); K = Math.round(t / s.dt); }, speed(p) { s.steps = Math.round(60 ** p); }, speedPos: () => Math.log(s.steps) / Math.log(60),
        busy: () => job ? (job.lo ? .1 : .2) + .8 * (K ? job.k / K : 1) * (job.lo ? .1 : 1) : cur && K - cur.k > s.steps ? cur.k / K : null },
      stable: { on: () => s.stab, toggle: () => setStab(!s.stab), text: () => !s.stab ? 'Stabiel' : stab ? `Stabiel ${Math.floor(stab.k * SDT / s.stabT * 100)}%` : stabOk && stabOk.key === stabKey && !stabRB ? `Stabiel: ${isl.length}${gen ? '…' : ''}` : 'Stabiel…' },
      resize: size,
      param(k) {
        stopBuild();
        if (k === 'orbit') {
          const O = { pretzel: [2.49, .25, 0, 0], shoelace: [2.658, -2.19, 0, 0], heart: [2.453, -2.7727, 0, 0], slice: [2.14, .8, .4, .6] }[s.orbit];
          if (s.orbit === 'drew') Object.assign(s, FX.DP.physDefaults, { plane: 'tt', w1: 0, w2: 0, mode: 'angles' });
          else if (O) { Object.assign(s, FX.DP.physDefaults, { rod: true, plane: 'tt', w1: O[2], w2: O[3], mode: 'lyap', showPath: true, card: true, dt: 0.005 }); view.reset(); sel = [O[0], O[1]]; s._sel = sel; }
          s.orbit = ''; restart(); ctx.sync(); return;
        }
        if (k === 'stab') { setStab(s.stab); return; }
        if (k === 'mode' && s.stab && (s.mode === 'pos' || s.mode === 'six')) { s.stab = false; ctx.sync(); }
        if (k === 'img' || k === 'pal') { makeImg(); return; }
        if (k === 'res') { size(); return; }
        if (k === 'dt') { dropJob(); if (cur) K = Math.round(K * lastDt / s.dt); lastDt = s.dt; }
        if (k === 'plane') { view.reset(); if (s.plane !== 'tt') view.set(0, 0, Math.PI * 1.6); sel = s.plane === 'tt' ? [2, 1.3] : [1.5, 1]; s._sel = sel; }
      },
      action(a) {
        if (a.startsWith('scene:')) { const f = SCENE[a.slice(6)]; if (f) { stopBuild(); f(); ctx.sync(); } return; }
        if (a === 'stabNext') { const v = vec(), L = isl.filter(m => Math.abs(m.p[0] - v[0]) < v[2] && Math.abs(m.p[1] - v[1]) < v[3]); if (L.length) pickIsl(L[islI = (islI + 1) % L.length]); else ctx.toast('Nog geen stippen gevonden in dit beeld.'); return; }
        if (a === 'toggle') s.running = !s.running;
        if (a === 'restart') { stopBuild(); s.running = true; restart(); }
        if (a === 'view') view.reset();
        if (a === 'listen') listen();
        if (a === 'stopaudio' && src) { try { src.stop(); } catch (e) {} }
      },
      frame(dt) {
        if (build) { build.t += dt; const L = [4.5, 3, 2.6, 2.4, 2, 2]; if (build.t > L[build.i]) { build.t = 0; build.i++; build.n *= 2; if (build.i >= L.length) build = null; } }
        const keep = s.steps; if (build) s.steps = 1; compute(); s.steps = keep;
        if (s.stab) readStab(); syncCPU(); keyMap();
        const g = G(); if (g.pend) { gridR.size(g.nx, g.ny); gridR.run(vec()); }
        if (hov && s.lens) { const [wx, wy] = view.toWorld(hov[0], hov[1], ctx.cw(), ctx.ch()); hovR.size(1, 1); hovR.run([wx, wy, 1, 1]); }
        const kind = ['lyap', 'flip', 'flips', 'energy'].includes(s.mode) ? 'seq' : 'cyc', pk = kind + (kind === 'seq' ? s.spal : s.pal);
        if (pk !== palKey) { palTex = FX.palTex(gl, kind, kind === 'seq' ? s.spal : s.pal, palTex); palKey = pk; }
        const p = FX.DP.params(s), simT = cur.k * s.dt;
        if (s.mode === 'pos') {
          const w = cur.f.w, h = cur.f.h, stride = Math.max(1, Math.round(Math.sqrt(w * h / s.posN))), gw = Math.floor((w - 1) / stride) + 1, gh = Math.floor((h - 1) / stride) + 1;
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          PTS.use().set({ A: cur.f.texs[0], img: imgTex, stride, gw, plane: planeIdx[s.plane], res: [w, h], view: vec(), simV: cur.view, psz: s.posSize * cv.width / ctx.cw(), alpha: Math.min(1, 0.35 + 60000 / (gw * gh)) });
          gl.bindVertexArray(gl.vao); gl.drawArrays(gl.POINTS, 0, gw * gh); gl.disable(gl.BLEND);
        } else
          disp.use().set({ ...((show => show ? { stabOn: 1, stabX: show.f.texs[2], stabV: show.view, stabThr: thr(show.k * SDT) } : { stabOn: 0, stabX: cur.f.texs[2] })(s.stab && !build ? (stabOk || (stab && stab.k * SDT >= 30 ? stab : null)) : null)), ...physU(), atlas: atlasTex, dimOut: s.dimOut ? 1 : 0, view: vec(), simV: cur.view, plane: planeIdx[s.plane], A: cur.f.texs[0], X: cur.f.texs[2], pal: palTex, mode: modeIdx[s.mode], t: simT, lscale: s.lscale, cells: g.pix ? [g.nx, g.ny] : [0, 0], cellLine: g.nx <= 60 ? .8 : 0, Emin: FX.DP.flipEnergy(p, s.rod), contour: { none: 0, line: 1, fill: 2 }[s.contour] ?? 0, img: imgTex, flipBg: [1, 3, 5].map(i => parseInt(s.flipBg.substr(i, 2), 16) / 255), flipScale: Math.sqrt(p.g / p.l1) }).draw(null);
        if (s.stab) FX.txt(stabP, `${stab ? 'Alle pixels worden getest…' : `Alles binnen de groene lijn is stabiel. Lichte stippen (${isl.filter(m => m.T >= 0).length}) zijn banen die zichzelf herhalen${isl.some(m => m.T < 0) ? `, donkere (${isl.filter(m => m.T < 0).length}) losse stabiele eilandjes` : ''}.${gen ? ' Zoekt nog…' : ' Zoom in voor meer.'}`}`);
        drawCard(); drawOverlay(); drawAngles();
        const v = vec(), n = g.pix ? g.nx * g.ny : W * H, z = Math.PI * 1.04 / view.h;
        ctx.status(`${n > 1e5 ? (n / 1e6).toFixed(2).replace('.', ',') + ' miljoen' : n.toLocaleString('nl')} slingers · ${v[2] < 2e-4 ? 'grens van de precisie bereikt' : z > 1.05 ? 'zoom ' + (z < 100 ? z.toFixed(1).replace('.', ',') : Math.round(z).toLocaleString('nl')) + '×' : 'hele kaart'} · ${label[s.plane][0]} van ${FX.fmt(v[0] - v[2])} tot ${FX.fmt(v[0] + v[2])} · ${label[s.plane][1]} van ${FX.fmt(v[1] - v[3])} tot ${FX.fmt(v[1] + v[3])}`);
      },
      idle: () => !s.running && !job && !build && !fence && !!cur && !cur.lo && cur.k === K && !cur.old && (!cpu || cpu.k >= K) && !(G().trace && (!tr || tr.key !== trKey || tr.i < tr.o.length)) && (!s.stab || (!stab && !gen && !stabRB && stabOk && stabOk.key === stabKey)),
      destroy() { if (src) try { src.stop(); } catch (e) {} if (audio) audio.close(); FX.gl.lose(gl); }
    };
  }
});

/* ======================= Slingerzwerm ======================= */
FX.register({
  id: 'slingerzwerm', group: 'Chaos in de natuurkunde', name: 'Slingerzwerm (vlindereffect)', arms: true,
  blurb: 'Honderden tot duizenden dubbele slingers die bijna gelijk beginnen. Eerst bewegen ze samen als één kleurrijk lint, daarna vallen ze uit elkaar.',
  info: `<p>Iedere slinger begint met een beginhoek die een heel klein beetje verschilt van de vorige: bijvoorbeeld 10⁻⁶ radialen. De kleur hoort bij die volgorde, van rood tot violet, net als op de thumbnail van "4,000,000 Double Pendulums".</p>
  <p>In het begin gedraagt de zwerm zich als één slinger. Maar kleine verschillen groeien in een chaotisch systeem exponentieel: ze verdubbelen steeds weer. Na een paar seconden splitst het lint zich in een waaier en uiteindelijk ligt elke kleur ergens anders. Dat is het <b>vlindereffect</b>.</p>
  <p>Begin je dichter bij de onderkant (kleine hoeken), dan blijft de zwerm bijeen: daar is de beweging regelmatig. De grafiek onderin toont de spreiding van θ₂ in de tijd. Een rechte stijging op een logaritmische schaal betekent exponentiële groei, en de helling is de Lyapunov-exponent.</p>
  <p><b>Hoeken per slinger</b> zet elke slinger naast de vorige en tekent zijn twee hoeken als stip. In het begin liggen alle stippen op een gladde lijn. Zodra de chaos toeslaat, gaat die lijn golven, vouwen en ten slotte in ruis over. Met <b>Drie weergaven tegelijk</b> zie je vooraanzicht, 3D-lint en hoeken naast elkaar.</p>
  <p class="note">Rekent op de CPU in 64-bit met RK4. Je kunt dus heel kleine verschillen (tot 10⁻¹²) gebruiken.</p>`,
  defaults: { ...FX.DP.physDefaults, n: 1000, t1: 2.2, t2: 2.6, w1: 0, w2: 0, spread: 1e-4, which: 't2', dt: 0.004, speed: 1, trail: 0.25, look: 'lint', pal: 'regenboog', running: true },
  params: [
    { type: 'buttons', items: [['toggle', 'Pauze / verder'], ['restart', 'Opnieuw loslaten']] },
    { type: 'head', label: 'Zwerm' },
    { key: 'n', type: 'range', label: 'Aantal slingers', min: 2, max: 5000, step: 1, int: true, log: true },
    { key: 'which', type: 'select', label: 'Wat verschilt er', options: [['t1', 'Beginhoek θ₁'], ['t2', 'Beginhoek θ₂'], ['w1', 'Beginsnelheid ω₁'], ['m2', 'Massa 2'], ['l2', 'Lengte 2']] },
    { key: 'spread', type: 'range', label: 'Totaal verschil', min: 1e-12, max: 1, log: true },
    { key: 't1', type: 'range', label: 'Beginhoek θ₁', min: -3.1416, max: 3.1416, step: 0.001 },
    { key: 't2', type: 'range', label: 'Beginhoek θ₂', min: -3.1416, max: 3.1416, step: 0.001 },
    { key: 'w1', type: 'range', label: 'Beginsnelheid ω₁', min: -10, max: 10, step: 0.01 },
    { key: 'w2', type: 'range', label: 'Beginsnelheid ω₂', min: -10, max: 10, step: 0.01 },
    { type: 'head', label: 'Weergave' },
    { key: 'look', type: 'select', label: 'Tekenen als', options: [['arms', 'Armen'], ['bobs', 'Alleen onderste gewicht'], ['both', 'Armen en sporen'], ['lint', 'Lint in 3D (zwerm naast elkaar)'], ['hoek', 'Hoeken per slinger (het lint scheurt)'], ['drie', 'Drie weergaven tegelijk']] },
    { key: 'pal', type: 'select', label: 'Kleuren', options: FX.palNames('cyc') },
    { key: 'trail', type: 'range', label: 'Nagloei', min: 0, max: 0.98, step: 0.01 },
    ...FX.DP.physParams,
    { type: 'head', label: 'Simulatie' },
    { key: 'dt', type: 'range', label: 'Tijdstap dt', min: 0.0005, max: 0.02, step: 0.0001, log: true },
    { key: 'speed', type: 'range', label: 'Snelheid (× realtime)', min: 0.05, max: 5, step: 0.01, log: true },
    { type: 'slot', key: 'graph' },
  ],
  create(ctx) {
    const s = ctx.s, cv = document.createElement('canvas'); ctx.el.append(cv);
    const x = cv.getContext('2d');
    const gs = ctx.slot('graph'); gs.innerHTML = `<h3>Spreiding van θ₂ (log-schaal)</h3><canvas class="insp" width="560" height="220"></canvas><p class="note" id="sw-ro"></p>`;
    const gc = gs.querySelector('canvas'), gx = gc.getContext('2d'), gro = gs.querySelector('#sw-ro');
    let st = [], Ps = [], t = 0, hist = [], acc = 0, cols = [];
    function reset() {
      const n = s.n | 0; st = []; Ps = []; t = 0; hist = []; acc = 0;
      const pal = FX.palData('cyc', s.pal, 256);
      cols = [];
      for (let i = 0; i < n; i++) {
        const f = n > 1 ? i / (n - 1) : 0, dv = (f - 0.5) * s.spread;
        const o = { ...s }; if (o[s.which] !== undefined) o[s.which] += dv;
        const P = FX.DP.params(o);
        let v = [o.t1, o.t2, o.w1, o.w2];
        if (s.rod) { const p = FX.DP.rodOmegaToP(v[0], v[1], v[2], v[3], P); v = [v[0], v[1], p[0], p[1]]; }
        st.push(v); Ps.push(P);
        const k = Math.floor(f * 0.85 * 255) * 4; cols.push(`rgb(${pal[k]},${pal[k + 1]},${pal[k + 2]})`);
      }
      x.fillStyle = '#07080b'; x.fillRect(0, 0, cv.width, cv.height);
    }
    function size() { const r = ctx.size(1); cv.width = r.w; cv.height = r.h; reset(); }
    size();
    const buckets = 48;
    return {
      resize: size,
      param(k) { if (['look', 'trail', 'speed'].includes(k)) return; if (k === 'pal') { reset(); return; } reset(); },
      action(a) { if (a === 'toggle') s.running = !s.running; if (a === 'restart') { s.running = true; reset(); } },
      frame(dtReal) {
        if (s.running) {
          acc += Math.min(dtReal, 0.05) * s.speed;
          let n = Math.min(Math.floor(acc / s.dt), 4000); acc -= n * s.dt;
          const budget = 2e6 / Math.max(1, st.length); n = Math.min(n, Math.max(1, budget | 0));
          for (let j = 0; j < n; j++) { for (let i = 0; i < st.length; i++) FX.DP.rk4(st[i], Ps[i], s.dt, s.rod); t += s.dt; }
          if (n) {
            /* circulaire spreiding van θ2 */
            let c = 0, sn = 0; for (const v of st) { c += Math.cos(v[1]); sn += Math.sin(v[1]); }
            const R = Math.hypot(c, sn) / st.length, sd = Math.sqrt(Math.max(0, -2 * Math.log(Math.max(R, 1e-300))));
            hist.push([t, Math.max(sd, 1e-16)]); if (hist.length > 4000) hist.splice(0, 2);
          }
        }
        const W = cv.width, H = cv.height, P0 = Ps[0] || FX.DP.params(s), sc = Math.min(W, H) * 0.44 / (P0.l1 + P0.l2 + 1e-9), ox = W / 2, oy = H / 2;
        x.globalCompositeOperation = 'source-over';
        const tr = s.look === 'both' ? Math.max(s.trail, 0.92) : s.trail;
        x.fillStyle = `rgba(7,8,11,${1 - tr})`; x.fillRect(0, 0, W, H);
        const d = ctx.dpr(), lw = Math.max(1, d * (st.length > 500 ? 1 : 2));
        const per = Math.ceil(st.length / buckets), lint = s.look === 'lint', N1 = Math.max(1, st.length - 1);
        x.lineCap = 'round'; x.lineJoin = 'round';
        const drawArms = (ox, oy, sc, look) => {
          for (let b = 0; b < st.length; b += per) {
            x.strokeStyle = cols[b]; x.fillStyle = cols[b]; x.lineWidth = lw; x.beginPath();
            for (let i = b; i < Math.min(b + per, st.length); i++) {
              const v = st[i], P = Ps[i];
              const x1 = ox + Math.sin(v[0]) * P.l1 * sc, y1 = oy + Math.cos(v[0]) * P.l1 * sc, x2 = x1 + Math.sin(v[1]) * P.l2 * sc, y2 = y1 + Math.cos(v[1]) * P.l2 * sc;
              if (look === 'bobs') { x.moveTo(x2 + 2 * d, y2); x.arc(x2, y2, 2 * d, 0, 7); }
              else { x.moveTo(ox, oy); x.lineTo(x1, y1); x.lineTo(x2, y2); }
            }
            look === 'bobs' ? x.fill() : x.stroke();
          }
          x.fillStyle = '#ddd'; x.beginPath(); x.arc(ox, oy, 4 * d, 0, 7); x.fill();
        };
        const drawLint = (ox, oy, sc2, w, h) => { /* schuine projectie: elke slinger iets naar achteren, achterste eerst */
          x.strokeStyle = 'rgba(220,220,220,.5)'; x.lineWidth = d; x.beginPath(); x.moveTo(ox + .5 * w * .32, oy - .5 * h * .3); x.lineTo(ox - .5 * w * .32, oy + .5 * h * .3); x.stroke();
          for (let b = Math.floor((st.length - 1) / per) * per; b >= 0; b -= per) {
            x.strokeStyle = cols[b]; x.lineWidth = lw; x.beginPath();
            for (let i = Math.min(b + per, st.length) - 1; i >= b; i--) {
              const v = st[i], P = Ps[i], z = i / N1 - .5, px = ox + z * w * .32, py = oy - z * h * .3;
              const x1 = px + Math.sin(v[0]) * P.l1 * sc2, y1 = py + Math.cos(v[0]) * P.l1 * sc2;
              x.moveTo(px, py); x.lineTo(x1, y1); x.lineTo(x1 + Math.sin(v[1]) * P.l2 * sc2, y1 + Math.cos(v[1]) * P.l2 * sc2);
            }
            x.stroke();
          }
        };
        const drawAng = (x0, y0, w, h) => { /* hoeken per slinger: links→rechts de zwerm, verticaal θ (−π…π) */
          const m = 14 * d; x.fillStyle = 'rgba(7,8,11,.85)'; x.fillRect(x0, y0, w, h);
          x.strokeStyle = '#2a2e38'; x.lineWidth = 1; x.beginPath();
          [-1, 0, 1].forEach(q => { const y = y0 + h / 2 - q * (h / 2 - m); x.moveTo(x0 + m, y); x.lineTo(x0 + w - m, y); }); x.stroke();
          x.fillStyle = '#7d8494'; x.font = `${11 * d}px Archivo, sans-serif`; x.textAlign = 'right'; x.fillText('π', x0 + w - 2, y0 + m + 4 * d); x.fillText('0', x0 + w - 2, y0 + h / 2 + 4 * d); x.fillText('−π', x0 + w - 2, y0 + h - m + 4 * d); x.textAlign = 'left';
          const r = Math.max(1, d * (st.length > 1500 ? 1 : 1.6)), wr = a => Math.atan2(Math.sin(a), Math.cos(a));
          for (let b = 0; b < st.length; b += per) {
            x.fillStyle = cols[b]; x.beginPath();
            for (let i = b; i < Math.min(b + per, st.length); i++) {
              const px = x0 + m + i / N1 * (w - 2 * m);
              const y1 = y0 + h / 2 - wr(st[i][0]) / Math.PI * (h / 2 - m), y2 = y0 + h / 2 - wr(st[i][1]) / Math.PI * (h / 2 - m);
              x.rect(px - r / 2, y1 - r / 2, r, r); x.moveTo(px + r, y2); x.arc(px, y2, r, 0, 7);
            }
            x.fill();
          }
          x.fillStyle = '#aab'; x.textAlign = 'right'; x.fillText('▪ θ₁   ● θ₂   (slinger 1 → ' + st.length + ')', x0 + w - 16 * d, y0 + 22 * d); x.textAlign = 'left';
        };
        const label = (t, X, Y) => { x.font = `600 ${12 * d}px Archivo, sans-serif`; x.fillStyle = 'rgba(0,0,0,.55)'; const tw = x.measureText(t).width; x.fillRect(X, Y, tw + 12 * d, 20 * d); x.fillStyle = '#eef'; x.fillText(t, X + 6 * d, Y + 14 * d); };
        if (s.look === 'drie') {
          /* boven: vooraanzicht en 3D-lint naast elkaar; onder: hoeken per slinger over de volle breedte */
          const cols3 = W > 2.2 * H, R = cols3 ? [[0, 0, W / 3, H], [W / 3, 0, W / 3, H], [2 * W / 3, 0, W / 3, H]] : [[0, 0, W / 2, H * .6], [W / 2, 0, W / 2, H * .6], [0, H * .6, W, H * .4]];
          const fit = (w, h) => Math.min(w, h) * 0.44 / (P0.l1 + P0.l2 + 1e-9);
          let [a0, b0, w0, h0] = R[0]; drawArms(a0 + w0 / 2, b0 + h0 / 2, fit(w0, h0), 'arms'); label('Vooraanzicht', a0 + 8 * d, b0 + h0 - 28 * d);
          [a0, b0, w0, h0] = R[1]; drawLint(a0 + w0 / 2, b0 + h0 / 2, fit(w0, h0) * .75, w0, h0); label('Lint in 3D', a0 + 8 * d, b0 + h0 - 28 * d);
          [a0, b0, w0, h0] = R[2]; drawAng(a0, b0, w0, h0); label('Hoeken per slinger', a0 + 8 * d, b0 + 8 * d);
          x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = d; x.beginPath();
          R.slice(1).forEach(([p, q]) => { if (p > 0) { x.moveTo(p, q); x.lineTo(p, q + R[1][3]); } if (q > 0) { x.moveTo(0, q); x.lineTo(W, q); } }); x.stroke();
        } else if (s.look === 'hoek') drawAng(0, 0, W, H);
        else if (lint) drawLint(ox, oy, sc * .8, W, H);
        else drawArms(ox, oy, sc, s.look);
        /* grafiek */
        if (gc.offsetParent) {
        const gw = gc.width, gh = gc.height; gx.fillStyle = '#0b0c10'; gx.fillRect(0, 0, gw, gh);
        if (hist.length > 1) {
          const T = hist[hist.length - 1][0], lo = -16, hi = 1;
          gx.strokeStyle = '#2a2e38'; gx.lineWidth = 1; gx.fillStyle = '#7d8494'; gx.font = '20px Archivo, sans-serif';
          for (let e = lo; e <= hi; e += 4) { const y = gh - (e - lo) / (hi - lo) * gh; gx.beginPath(); gx.moveTo(0, y); gx.lineTo(gw, y); gx.stroke(); gx.fillText('10^' + e, 6, y - 4); }
          gx.strokeStyle = '#8fa8ff'; gx.lineWidth = 3; gx.beginPath();
          hist.forEach(([tt, v], i) => { const X = tt / T * gw, Y = gh - (Math.log10(v) - lo) / (hi - lo) * gh; i ? gx.lineTo(X, Y) : gx.moveTo(X, Y); }); gx.stroke();
          FX.txt(gro, `t = ${t.toFixed(2)} s · spreiding θ₂ = ${hist[hist.length - 1][1].toExponential(2)} rad`);
        } }
        ctx.status(`${st.length} slingers · t = ${t.toFixed(2)} s · verschil tussen buren ${(s.spread / Math.max(1, st.length - 1)).toExponential(1)}${s.running ? '' : ' · gepauzeerd'}`);
      },
      idle: () => !s.running,
      destroy() { }
    };
  }
});
