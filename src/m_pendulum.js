/* Dubbele slinger: fysica (CPU, double precision) en GPU-fractal */
FX.DP = {
  /* puntmassa's: s=[θ1,θ2,ω1,ω2]; staven (Heyl): s=[θ1,θ2,p1,p2] */
  derivPoint(s, P, out) {
    const [t1, t2, w1, w2] = s, { m1, m2, l1, l2, g, damp } = P;
    const d = t1 - t2, sd = Math.sin(d), cd = Math.cos(d), den = 2 * m1 + m2 - m2 * Math.cos(2 * d);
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
  rk4(s, P, dt, rod) {
    const f = rod ? this.derivRod : this.derivPoint, k1 = [0, 0, 0, 0], k2 = [0, 0, 0, 0], k3 = [0, 0, 0, 0], k4 = [0, 0, 0, 0], t = [0, 0, 0, 0];
    f(s, P, k1); for (let i = 0; i < 4; i++) t[i] = s[i] + 0.5 * dt * k1[i];
    f(t, P, k2); for (let i = 0; i < 4; i++) t[i] = s[i] + 0.5 * dt * k2[i];
    f(t, P, k3); for (let i = 0; i < 4; i++) t[i] = s[i] + dt * k3[i];
    f(t, P, k4); for (let i = 0; i < 4; i++) s[i] += dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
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
uniform vec4 P; uniform float g, damp; uniform int rod;
vec4 derivP(vec4 s){
  float t1=s.x,t2=s.y,w1=s.z,w2=s.w,m1=P.x,m2=P.y,l1=P.z,l2=P.w;
  float d=t1-t2, sd=sin(d), cd=cos(d), den=2.*m1+m2-m2*cos(2.*d);
  float a1=(-g*(2.*m1+m2)*sin(t1)-m2*g*sin(t1-2.*t2)-2.*sd*m2*(w2*w2*l2+w1*w1*l1*cd))/(l1*den);
  float a2=(2.*sd*(w1*w1*l1*(m1+m2)+g*(m1+m2)*cos(t1)+w2*w2*l2*m2*cd))/(l2*den);
  return vec4(w1,w2,a1-damp*w1,a2-damp*w2);
}
vec4 derivR(vec4 s){
  float m=P.x,l=P.z,d=s.x-s.y,c=cos(d),k=6./(m*l*l),den=16.-9.*c*c;
  float w1=k*(2.*s.z-3.*c*s.w)/den, w2=k*(8.*s.w-3.*c*s.z)/den;
  float q=w1*w2*sin(d), h=.5*m*l*l;
  return vec4(w1,w2,-h*(q+3.*g/l*sin(s.x))-damp*s.z,-h*(-q+g/l*sin(s.y))-damp*s.w);
}
vec4 deriv(vec4 s){ return rod==1 ? derivR(s) : derivP(s); }
vec4 rk4(vec4 s, float dt){ vec4 k1=deriv(s),k2=deriv(s+.5*dt*k1),k3=deriv(s+.5*dt*k2),k4=deriv(s+dt*k3); return s+dt/6.*(k1+2.*k2+2.*k3+k4); }
float energy(vec4 s){
  if(rod==1){ float m=P.x,l=P.z,c=cos(s.x-s.y),k=6./(m*l*l),den=16.-9.*c*c;
    float w1=k*(2.*s.z-3.*c*s.w)/den, w2=k*(8.*s.w-3.*c*s.z)/den;
    return m*l*l/6.*(w2*w2+4.*w1*w1+3.*w1*w2*c)-.5*m*g*l*(3.*cos(s.x)+cos(s.y)); }
  float m1=P.x,m2=P.y,l1=P.z,l2=P.w;
  return .5*m1*l1*l1*s.z*s.z+.5*m2*(l1*l1*s.z*s.z+l2*l2*s.w*s.w+2.*l1*l2*s.z*s.w*cos(s.x-s.y))-(m1+m2)*g*l1*cos(s.x)-m2*g*l2*cos(s.y);
}`;

/* ======================= Dubbele-slingerfractal ======================= */
FX.register({
  id: 'dubbele-slinger', group: 'Chaos in de natuurkunde', name: 'Dubbele-slingerfractal',
  blurb: 'Elke pixel is een eigen dubbele slinger. Het startpunt hangt af van de plek in het beeld. Alle slingers lopen tegelijk op de GPU.',
  info: `<p>Horizontaal staat de beginhoek <b>θ₁</b> van de bovenste arm, verticaal de beginhoek <b>θ₂</b> van de onderste arm (−π tot π, 0 = recht naar beneden). Op een scherm van 2000 × 2000 pixels zijn dat vier miljoen slingers, net als in de video van Drew's Campfire.</p>
  <p><b>Kleur op hoeken</b> toont waar elke slinger nu hangt. Het midden blijft rustig en glad: daar zijn de bewegingen klein en voorspelbaar. Verder naar buiten scheuren de kleuren uiteen in ruis, want buurslingers lopen daar uit de pas.</p>
  <p><b>Chaos (Lyapunov)</b> berekent bij elke slinger een "schaduwslinger" die een piepklein beetje anders begint. De afstand wordt elke stap teruggeschaald (de methode van Benettin). Het gemiddelde van log(groei) is de <i>Lyapunov-exponent</i> λ. Zwart (λ ≈ 0) betekent regelmatig, licht betekent chaotisch. Je ziet dan de <i>eilanden van stabiliteit</i> uit de 2swap-video: ook bij hoge energie zijn er slingers die zich keurig blijven herhalen.</p>
  <p><b>Tijd tot omslaan</b> is de klassieke kaart van Heyl: hoe lang duurt het tot een arm over de top gaat? Binnen de witte lijn heeft de slinger daar te weinig energie voor; daar slaat hij nooit om. Bij het staafmodel is dat de grens 3cos θ₁ + cos θ₂ = 2.</p>
  <p><b>Afbeelding op de hoeken</b> is de truc uit de video van Drew's Campfire. Elke slinger krijgt de kleur van een plaatje (dambord, vier vlakken, ringen of je eigen foto) op de plek van zijn <i>huidige</i> hoeken. Waar het plaatje heel blijft, is de beweging ordelijk. Waar het tot ruis vergruist, is ze chaotisch.</p>
  <p>Bij <b>Beroemde banen</b> vind je de periodieke banen uit de 2swap-video: de Pretzel, de Shoelace en het Heart. Ze gebruiken het staafmodel, net als 2swap. Daar zijn de vaste snelheden de impulsen p₁ en p₂. Met <b>Laat horen</b> wordt de beweging geluid: hoek 1 links, hoek 2 rechts, honderden keren versneld. Een stabiele baan klinkt als een toon, een chaotische als ruis.</p>
  <p>Klik op een pixel om die slinger (en zijn schaduw) live te zien. Scroll of knijp om in te zoomen; slepen verschuift. Elke verandering start de simulatie opnieuw.</p>
  <p class="note">De GPU rekent in 32-bit (zo'n 7 cijfers). Onder een beeldbreedte van ongeveer 10⁻⁴ rad wordt het beeld korrelig. Integratie: Runge-Kutta 4.</p>`,
  defaults: {
    ...FX.DP.physDefaults, plane: 'tt', t1: 0, t2: 0, w1: 0, w2: 0,
    mode: 'angles', pal: 'regenboog', spal: 'ijs', img: 'kaart', flipBg: '#000000', showPath: true, grid: false, gridN: 16, pitch: 300, orbit: '', dt: 0.01, steps: 4, res: 1, tmax: 0, eps: 1e-4, lscale: 1, flipScale: 1, contour: 'line', running: true,
  },
  params: [
    { type: 'buttons', items: [['toggle', 'Pauze / verder'], ['restart', 'Opnieuw starten'], ['view', 'Beeld resetten']] },
    { type: 'head', label: 'Weergave' },
    { key: 'orbit', type: 'select', label: 'Beroemde banen (2swap)', options: [['', 'Kies een baan…'], ['pretzel', 'The Pretzel  θ₁ = 2.49, θ₂ = 0.25'], ['shoelace', 'The Shoelace  θ₁ = 2.658, θ₂ = −2.19'], ['heart', 'The Heart  θ₁ = 2.453, θ₂ = −2.7727'], ['slice', 'Plak met impuls  p₁ = 0.4, p₂ = 0.6'], ['drew', 'Terug naar de opzet van Drew (puntmassa\'s)']] },
    { key: 'mode', type: 'select', label: 'Kleur op', options: [['img', 'Afbeelding op de huidige hoeken (Drew)'], ['angles', 'Hoeken θ₁ en θ₂ (2D-kleurkaart)'], ['a2', 'Hoek onderste arm θ₂'], ['a1', 'Hoek bovenste arm θ₁'], ['lyap', 'Chaos: Lyapunov-exponent'], ['flip', 'Tijd tot eerste keer omslaan'], ['heyl', 'Omslaan, kleuren van Heyl'], ['flips', 'Aantal keer omgeslagen'], ['energy', 'Energiefout (controle)']] },
    { key: 'img', type: 'select', label: 'Afbeelding', options: [['kaart', '2D-kleurkaart'], ['vlakken', 'Vier vlakken'], ['dambord', 'Dambord'], ['ringen', 'Ringen'], ['rand', 'Wit met rode rand'], ['eigen', 'Eigen afbeelding…']], show: s => s.mode === 'img' },
    { type: 'slot', key: 'upload', show: s => s.mode === 'img' && s.img === 'eigen' },
    { key: 'pal', type: 'select', label: 'Palet', options: FX.palNames('cyc'), show: s => ['angles', 'a1', 'a2'].includes(s.mode) || (s.mode === 'img' && s.img === 'kaart') },
    { key: 'spal', type: 'select', label: 'Palet', options: FX.palNames('seq'), show: s => ['lyap', 'flip', 'flips', 'energy'].includes(s.mode) },
    { key: 'lscale', type: 'range', label: 'Chaos-contrast', min: 0.05, max: 10, step: 0.01, log: true, show: s => s.mode === 'lyap' },
    { key: 'eps', type: 'range', label: 'Afstand schaduwslinger', min: 1e-6, max: 1e-2, log: true, show: s => s.mode === 'lyap' },
    { key: 'flipBg', type: 'color', label: 'Kleur voor "nooit omgeslagen"', show: s => ['flip', 'flips'].includes(s.mode) },
    { key: 'contour', type: 'select', label: 'Gebied waar omslaan onmogelijk is', options: [['none', 'Niet tonen'], ['line', 'Grenslijn'], ['fill', 'Rood kleuren (zoals 2swap)']] },
    { key: 'showPath', type: 'check', label: 'Baan van de gekozen slinger over de kaart tekenen' },
    { key: 'grid', type: 'check', label: 'Raster van kleine slingers tonen (zoals Drew)' },
    { key: 'gridN', type: 'range', label: 'Slingers per rij', min: 4, max: 40, step: 1, int: true, show: s => s.grid },
    { key: 'res', type: 'range', label: 'Resolutie (× schermpixels)', min: 0.125, max: 2, step: 0.125 },
    { type: 'head', label: 'Beginvoorwaarden' },
    { key: 'plane', type: 'select', label: 'Assen van het beeld', options: [['tt', 'θ₁ × θ₂ (hoeken)'], ['t1w1', 'θ₁ × ω₁'], ['t2w2', 'θ₂ × ω₂'], ['t1w2', 'θ₁ × ω₂'], ['ww', 'ω₁ × ω₂ (snelheden)']] },
    { key: 't1', type: 'range', label: 'Vaste θ₁', min: -3.1416, max: 3.1416, step: 0.001, show: s => !['tt', 't1w1', 't1w2'].includes(s.plane) },
    { key: 't2', type: 'range', label: 'Vaste θ₂', min: -3.1416, max: 3.1416, step: 0.001, show: s => !['tt', 't2w2'].includes(s.plane) },
    { type: 'note', label: 'Bij het staafmodel zijn ω₁ en ω₂ hieronder de impulsen p₁ en p₂, zoals in de 2swap-video.', show: s => s.rod },
    { key: 'w1', type: 'range', label: 'Vaste ω₁ / p₁', min: -10, max: 10, step: 0.01, show: s => !['t1w1', 'ww'].includes(s.plane) },
    { key: 'w2', type: 'range', label: 'Vaste ω₂ / p₂', min: -10, max: 10, step: 0.01, show: s => !['t2w2', 'ww', 't1w2'].includes(s.plane) },
    ...FX.DP.physParams,
    { type: 'head', label: 'Simulatie' },
    { key: 'dt', type: 'range', label: 'Tijdstap dt', min: 0.0005, max: 0.05, step: 0.0001, log: true },
    { key: 'steps', type: 'range', label: 'Stappen per frame', min: 1, max: 200, step: 1, int: true, log: true },
    { key: 'tmax', type: 'range', label: 'Stop bij tijd (0 = nooit)', min: 0, max: 500, step: 1 },
    { type: 'head', label: 'Geselecteerde slinger' },
    { type: 'slot', key: 'insp' },
    { type: 'buttons', items: [['listen', 'Laat horen'], ['stopaudio', 'Stil']] },
    { key: 'pitch', type: 'range', label: 'Versnelling van het geluid', min: 30, max: 2000, step: 1, int: true, log: true },
  ],
  create(ctx) {
    const s = ctx.s, el = ctx.el;
    const cv = document.createElement('canvas'), ov = document.createElement('canvas');
    ov.className = 'overlay'; el.append(cv, ov);
    const gl = FX.gl.create(cv); FX.gl.needFloat(gl);
    const view = new FX.View2D(0, 0, Math.PI);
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
    vec4 s=ic(q); oA=s; oB=s+vec4(eps,-eps,eps,-eps)*.5; oX=vec4(-1.,energy(s),0.,0.); return;
  }
  vec4 s=texelFetch(A,ip,0), sh=texelFetch(B,ip,0), x=texelFetch(X,ip,0);
  float t=t0;
  for(int i=0;i<steps;i++){
    s=rk4(s,dt); t+=dt;
    if(lyap==1) sh=rk4(sh,dt);
    /* omslaan: hoek door ±π; hoek terugzetten in [-π,π] (behoudt precisie) */
    for(int k=0;k<2;k++){
      float a = k==0 ? s.x : s.y;
      if(abs(a)>PI){ float w=TAU*sign(a); if(k==0){s.x-=w;sh.x-=w;}else{s.y-=w;sh.y-=w;} x.w+=1.; if(x.x<0.) x.x=t; }
    }
    if(lyap==1){
      vec4 d=sh-s; d.xy=wrapd(d.xy); float L=length(d);
      if(L>0.){ x.z+=log(L/eps); sh=s+d*(eps/L); }
    }
  }
  oA=s; oB=sh; oX=x;
}`);
    const disp = FX.gl.program(gl, FX.GLSL_HEAD + `
uniform sampler2D A,X,pal,img; uniform int mode, contour, plane; uniform float t, lscale, Emin, flipScale; uniform vec4 view; uniform vec3 flipBg;
out vec4 o;
vec3 pc(float x){ return texture(pal,vec2(x,.5)).rgb; }
void main(){
  vec4 s=texture(A,uv), x=texture(X,uv); vec3 c;
  if(mode==8){ c=texture(img, vec2(s.x, -s.y)/TAU+.5).rgb; }
  else if(mode==0){ c=pc(s.y/TAU+.5); float v=cos(s.x); c = v>0. ? mix(c,vec3(1.),v*.55) : mix(c,vec3(0.),-v*.75); }
  else if(mode==1) c=pc(s.y/TAU+.5);
  else if(mode==2) c=pc(s.x/TAU+.5);
  else if(mode==3){ float l=max(x.z/max(t,1e-6),0.); c=pc(clamp(1.-exp(-l*lscale*.5),0.,1.)); }
  else if(mode==4){ c = x.x<0. ? flipBg : pc(clamp(1.-log(1.+x.x)/log(1.+max(t,1.)*1.0001),0.,1.)*.92+.08); }
  else if(mode==5){ float f=x.x*flipScale; c = x.x<0. || f>=10000. ? vec3(0.) : f<10. ? vec3(.1,.75,.25) : f<100. ? vec3(.85,.15,.15) : f<1000. ? vec3(.6,.2,.75) : vec3(.15,.35,.9); }
  else if(mode==6){ c = x.w<.5 ? flipBg : pc(clamp(log(1.+x.w)/log(1.+max(t,1.)),0.,1.)*.9+.1); }
  else { float e=abs(energy_err(x.y,s)); c=pc(clamp((log(e+1e-12)/log(10.)+8.)/8.,0.,1.)); }
  vec2 q=view.xy+(uv*2.-1.)*view.zw; bool ax=plane==0||plane==1||plane==4, ay=plane==0||plane==2;
  if((ax&&abs(q.x)>PI)||(ay&&abs(q.y)>PI)) c*=.4;
  if(contour==2 && x.y<Emin) c=mix(c,vec3(.8,.05,.08),.6);
  if(contour==1){ float f=x.y-Emin, w=fwidth(f); c=mix(c,vec3(1.),(1.-smoothstep(0.,1.5*w,abs(f)))*.85); }
  o=vec4(c,1.);
}`.replace('float e=abs(energy_err(x.y,s));', 'float e=abs(energy(s)-x.y)/max(abs(x.y),1.);').replace('out vec4 o;', FX.DP.glsl + '\nout vec4 o;'));

    let pp = null, W = 0, H = 0, simT = 0, simView = [0, 0, 1, 1], palTex = null, palKey = '', dirty = true, sel = s._sel || null, cpu = null;
    const modeIdx = { img: 8, angles: 0, a2: 1, a1: 2, lyap: 3, flip: 4, heyl: 5, flips: 6, energy: 7 };
    const planeIdx = { tt: 0, t1w1: 1, t2w2: 2, ww: 3, t1w2: 4 };

    /* inspecteur: kleine canvas met de geselecteerde slinger */
    const slot = ctx.slot('insp');
    slot.innerHTML = `<canvas class="insp" width="560" height="400"></canvas><p class="note" id="dp-ro">Klik in het beeld om een slinger te kiezen.</p>`;
    const ic = slot.querySelector('canvas'), ix = ic.getContext('2d'), ro = slot.querySelector('#dp-ro');

    /* afbeeldingen voor de modus "afbeelding op de huidige hoeken" */
    let imgTex = null, ownImg = null;
    function makeImg() {
      const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
      if (s.img === 'eigen' && ownImg) { g.drawImage(ownImg, 0, 0, N, N); }
      else if (s.img === 'vlakken' || (s.img === 'eigen')) { [['#e8322b', 0, 0], ['#f5c518', 1, 0], ['#2e5bd8', 0, 1], ['#2fae4f', 1, 1]].forEach(([col, i, j]) => { g.fillStyle = col; g.fillRect(i * N / 2, j * N / 2, N / 2, N / 2); }); }
      else if (s.img === 'dambord') { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f2f2f2'; g.fillRect(i * N / 8, j * N / 8, N / 8, N / 8); } }
      else if (s.img === 'ringen') { for (let r = 12; r > 0; r--) { g.fillStyle = FX.hsv(r / 12, .75, r % 2 ? 1 : .55); g.beginPath(); g.arc(N / 2, N / 2, r / 12 * N * .71, 0, 7); g.fill(); } }
      else if (s.img === 'rand') { g.fillStyle = '#c8102e'; g.fillRect(0, 0, N, N); g.fillStyle = '#f4f1ea'; g.fillRect(N * .08, N * .08, N * .84, N * .84); g.fillStyle = '#1b1b1b'; g.font = `bold ${N * .18}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('θ₁ θ₂', N / 2, N / 2); }
      else { const pal = FX.palData('cyc', s.pal, 256), d = g.createImageData(N, N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, a = (i + .5) / N * 2 * Math.PI - Math.PI, b = Math.PI - (j + .5) / N * 2 * Math.PI, q = Math.floor((b / (2 * Math.PI) + .5) * 255.99) * 4, v = Math.cos(a), t = v > 0 ? v * .55 : -v * .75, to = v > 0 ? 255 : 0;
          for (let m = 0; m < 3; m++) d.data[k + m] = pal[q + m] + (to - pal[q + m]) * t; d.data[k + 3] = 255; }
        g.putImageData(d, 0, 0); }
      if (imgTex) gl.deleteTexture(imgTex);
      imgTex = FX.gl.tex(gl, N, N, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR, wrap: gl.REPEAT });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    const up = ctx.slot('upload');
    if (up) { up.innerHTML = `<label class="note">Kies een afbeelding: <input type="file" accept="image/*"></label>`;
      up.querySelector('input').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { ownImg = im; makeImg(); restart(); }; im.src = URL.createObjectURL(f); }); }
    makeImg();

    /* raster van kleine slingers (CPU, 64-bit) */
    let grid = [];
    function initGrid() {
      grid = []; if (!s.grid) return;
      const n = s.gridN | 0, v = view.vec(ctx.cw(), ctx.ch()), a = ctx.cw() / ctx.ch();
      const nx = Math.max(2, Math.round(n * Math.max(1, a))), ny = Math.max(2, Math.round(n / Math.min(1, a)));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const fx = (i + .5) / nx, fy = (j + .5) / ny;
        grid.push({ fx, fy, st: FX.DP.ic(s, v[0] + (fx * 2 - 1) * v[2], v[1] + (1 - fy * 2) * v[3]) });
      }
    }
    function stepGrid(n) { const P = FX.DP.params(s); for (const g of grid) for (let i = 0; i < n; i++) FX.DP.rk4(g.st, P, s.dt, s.rod); }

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

    function size() {
      const r = ctx.size(s.res); W = r.w; H = r.h;
      cv.width = W; cv.height = H; ov.width = r.cw * r.dpr; ov.height = r.ch * r.dpr;
      FX.gl.freePP(gl, pp); pp = FX.gl.pingpong(gl, W, H, 3); dirty = true;
    }
    function restart() { dirty = true; }
    function physU() { const p = FX.DP.params(s); return { P: [p.m1, p.m2, p.l1, p.l2], g: p.g, damp: p.damp, rod: s.rod ? 1 : 0 }; }
    function initSim() {
      upd.use().set({ ...physU(), init: 1, view: view.vec(ctx.cw(), ctx.ch()), base: [s.t1, s.t2, s.w1, s.w2], plane: planeIdx[s.plane], eps: s.eps }).draw(pp.b);
      simView = view.vec(ctx.cw(), ctx.ch());
      pp.swap(); simT = 0; dirty = false; s._view = [view.cx, view.cy, view.h];
      if (sel) startCPU();
      initGrid();
    }
    const wrap = a => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
    function planeXY(st) { const v = [wrap(st[0]), wrap(st[1]), st[2], st[3]]; return { tt: [v[0], v[1]], t1w1: [v[0], v[2]], t2w2: [v[1], v[3]], ww: [v[2], v[3]], t1w2: [v[0], v[3]] }[s.plane]; }
    function startCPU() {
      const P = FX.DP.params(s), a = FX.DP.ic(s, sel[0], sel[1]);
      const b = a.slice(); b[0] += s.eps * .5; b[1] -= s.eps * .5; b[2] += s.eps * .5; b[3] -= s.eps * .5;
      cpu = { a, b, P, t: 0, trail: [], path: [planeXY(a)], E0: FX.DP.energy(a, P, s.rod), flipT: -1, lsum: 0 };
    }
    function stepCPU(n) {
      if (!cpu) return;
      for (let i = 0; i < n; i++) {
        FX.DP.rk4(cpu.a, cpu.P, s.dt, s.rod); FX.DP.rk4(cpu.b, cpu.P, s.dt, s.rod); cpu.t += s.dt;
        if (cpu.flipT < 0 && (Math.abs(cpu.a[0]) > Math.PI || Math.abs(cpu.a[1]) > Math.PI)) cpu.flipT = cpu.t;
        const d = [0, 1, 2, 3].map(k => cpu.b[k] - cpu.a[k]), L = Math.hypot(...d);
        if (L > 0) { cpu.lsum += Math.log(L / s.eps); for (let k = 0; k < 4; k++) cpu.b[k] = cpu.a[k] + d[k] * s.eps / L; }
      }
      cpu.path.push(planeXY(cpu.a)); if (cpu.path.length > 4000) cpu.path.shift();
    }
    function drawInsp() {
      const w = ic.width, h = ic.height; ix.fillStyle = '#0b0c10'; ix.fillRect(0, 0, w, h);
      if (!cpu) return;
      const P = cpu.P, sc = Math.min(w, h) * 0.45 / (P.l1 + P.l2), ox = w / 2, oy = h / 2;
      const pos = st => { const x1 = ox + Math.sin(st[0]) * P.l1 * sc, y1 = oy + Math.cos(st[0]) * P.l1 * sc; return [x1, y1, x1 + Math.sin(st[1]) * P.l2 * sc, y1 + Math.cos(st[1]) * P.l2 * sc]; };
      const pa = pos(cpu.a);
      cpu.trail.push([pa[2], pa[3]]); if (cpu.trail.length > 600) cpu.trail.shift();
      ix.lineWidth = 1.5;
      for (let i = 1; i < cpu.trail.length; i++) { ix.strokeStyle = `rgba(143,168,255,${i / cpu.trail.length * .8})`; ix.beginPath(); ix.moveTo(...cpu.trail[i - 1]); ix.lineTo(...cpu.trail[i]); ix.stroke(); }
      const drawP = (p, col, wd) => { ix.strokeStyle = col; ix.lineWidth = wd; ix.beginPath(); ix.moveTo(ox, oy); ix.lineTo(p[0], p[1]); ix.lineTo(p[2], p[3]); ix.stroke(); ix.fillStyle = col; for (const [x, y] of [[p[0], p[1]], [p[2], p[3]]]) { ix.beginPath(); ix.arc(x, y, wd * 2.2, 0, 7); ix.fill(); } };
      drawP(pa, '#f2f2f2', 4);
      /* kleine plot van de baan in de hoekenruimte (θ₁, θ₂) */
      const bs = 120, bx = w - bs - 10, by = 10; ix.fillStyle = 'rgba(255,255,255,.06)'; ix.fillRect(bx, by, bs, bs); ix.strokeStyle = 'rgba(255,255,255,.25)'; ix.lineWidth = 1; ix.strokeRect(bx, by, bs, bs);
      ix.fillStyle = '#9aa0ad'; ix.font = '11px sans-serif'; ix.fillText('θ₁ × θ₂', bx + 4, by + bs + 13);
      ix.strokeStyle = '#ff5a5a'; ix.lineWidth = 1; ix.beginPath(); let prev = null;
      for (const q of cpu.trail2 || []) { const X = bx + (q[0] / Math.PI * .5 + .5) * bs, Y = by + (.5 - q[1] / Math.PI * .5) * bs; if (prev && Math.abs(q[0] - prev[0]) < 3 && Math.abs(q[1] - prev[1]) < 3) ix.lineTo(X, Y); else ix.moveTo(X, Y); prev = q; }
      ix.stroke();
      (cpu.trail2 = cpu.trail2 || []).push([wrap(cpu.a[0]), wrap(cpu.a[1])]); if (cpu.trail2.length > 3000) cpu.trail2.shift();
      ix.fillStyle = '#888'; ix.beginPath(); ix.arc(ox, oy, 4, 0, 7); ix.fill();
      const E = FX.DP.energy(cpu.a, P, s.rod), lam = cpu.t > 0 ? cpu.lsum / cpu.t : 0;
      ro.textContent = `θ₁₀ = ${FX.fmt(sel[0])}, θ₂₀ = ${FX.fmt(sel[1])} (assen: ${s.plane}) · t = ${cpu.t.toFixed(2)} s · λ ≈ ${lam.toFixed(3)} /s · ${cpu.flipT < 0 ? 'nog niet omgeslagen' : 'eerste keer omgeslagen op t = ' + cpu.flipT.toFixed(2)} · energiefout ${((E - cpu.E0) / Math.max(1, Math.abs(cpu.E0))).toExponential(1)}`;
    }
    function drawOverlay() {
      const x = ov.getContext('2d'), d = ctx.dpr(); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, ov.width, ov.height);
      if (grid.length) {
        const n = Math.sqrt(grid.length), r = Math.min(ctx.cw(), ctx.ch()) / n * .22, P = FX.DP.params(s), k = r / (P.l1 + P.l2) * 2;
        x.beginPath(); x.lineCap = 'round'; x.lineJoin = 'round';
        for (const g of grid) { const cx = g.fx * ctx.cw(), cy = g.fy * ctx.ch(), x1 = cx + Math.sin(g.st[0]) * P.l1 * k, y1 = cy + Math.cos(g.st[0]) * P.l1 * k; x.moveTo(cx, cy); x.lineTo(x1, y1); x.lineTo(x1 + Math.sin(g.st[1]) * P.l2 * k, y1 + Math.cos(g.st[1]) * P.l2 * k); }
        const lw = Math.max(1.2, r * .14); x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = lw + 2; x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = lw; x.stroke();
      }
      if (!sel) return;
      if (s.showPath && cpu && cpu.path.length > 1) {
        x.strokeStyle = '#ff3b3b'; x.lineWidth = 1.6; x.beginPath(); let pv = null;
        for (const q of cpu.path) { const [X, Y] = view.toScreen(q[0], q[1], ctx.cw(), ctx.ch()); if (pv && Math.abs(q[0] - pv[0]) < 3 && Math.abs(q[1] - pv[1]) < 3) x.lineTo(X, Y); else x.moveTo(X, Y); pv = q; }
        x.stroke();
      }
      const [sx, sy] = view.toScreen(sel[0], sel[1], ctx.cw(), ctx.ch());
      x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, 9, 0, 7); x.moveTo(sx - 16, sy); x.lineTo(sx - 5, sy); x.moveTo(sx + 5, sy); x.lineTo(sx + 16, sy); x.moveTo(sx, sy - 16); x.lineTo(sx, sy - 5); x.moveTo(sx, sy + 5); x.lineTo(sx, sy + 16); x.stroke();
    }

    FX.panzoom(ov, {
      pan(dx, dy) { view.pan(dx, dy, ctx.ch()); restart(); drawOverlay(); },
      zoom(f, x, y) { view.zoom(f, x, y, ctx.cw(), ctx.ch()); restart(); drawOverlay(); },
      click(x, y) { sel = view.toWorld(x, y, ctx.cw(), ctx.ch()); s._sel = sel; startCPU(); drawOverlay(); },
    });

    size();
    const label = { tt: ['θ₁', 'θ₂'], t1w1: ['θ₁', 'ω₁'], t2w2: ['θ₂', 'ω₂'], ww: ['ω₁', 'ω₂'], t1w2: ['θ₁', 'ω₂'] };
    return {
      resize() { size(); drawOverlay(); },
      param(k) {
        if (k === 'mode' && s.mode === 'lyap') { restart(); return; }
        if (k === 'orbit') {
          const O = { pretzel: [2.49, .25, 0, 0], shoelace: [2.658, -2.19, 0, 0], heart: [2.453, -2.7727, 0, 0], slice: [2.14, .8, .4, .6] }[s.orbit];
          if (s.orbit === 'drew') Object.assign(s, FX.DP.physDefaults, { plane: 'tt', w1: 0, w2: 0, mode: 'img', img: 'kaart' });
          else if (O) { Object.assign(s, FX.DP.physDefaults, { rod: true, plane: 'tt', w1: O[2], w2: O[3], mode: 'lyap', showPath: true, dt: 0.005 }); view.reset(); sel = [O[0], O[1]]; s._sel = sel; ctx.toast('Gekozen slinger staat op het kruisje; zijn baan wordt rood getekend.'); }
          s.orbit = ''; ctx.sync(); restart(); return;
        }
        if (k === 'img' || (k === 'pal' && s.mode === 'img')) { makeImg(); return; }
        if (['mode', 'pal', 'spal', 'lscale', 'contour', 'flipBg', 'showPath', 'pitch'].includes(k)) return;
        if (k === 'grid' || k === 'gridN') { initGrid(); drawOverlay(); return; }
        if (k === 'res') { size(); return; }
        if (['dt', 'steps', 'tmax'].includes(k)) { if (sel && k === 'dt') startCPU(); return; }
        if (k === 'plane') { view.reset(); if (s.plane !== 'tt') view.set(0, 0, Math.PI * 1.6); sel = null; cpu = null; }
        restart();
      },
      action(a) {
        if (a === 'toggle') s.running = !s.running;
        if (a === 'restart') { s.running = true; restart(); }
        if (a === 'view') { view.reset(); restart(); drawOverlay(); }
        if (a === 'listen') listen();
        if (a === 'stopaudio' && src) { try { src.stop(); } catch (e) {} }
      },
      frame() {
        if (dirty) initSim();
        const lyap = s.mode === 'lyap';
        const run = s.running && !(s.tmax > 0 && simT >= s.tmax);
        if (run) {
          upd.use().set({ ...physU(), init: 0, A: pp.a.texs[0], B: pp.a.texs[1], X: pp.a.texs[2], lyap: lyap ? 1 : 0, dt: s.dt, eps: s.eps, steps: s.steps | 0, t0: simT }).draw(pp.b);
          pp.swap(); simT += s.dt * (s.steps | 0);
          stepCPU(s.steps | 0); stepGrid(s.steps | 0);
        }
        if (grid.length || (sel && s.showPath)) drawOverlay();
        const kind = ['lyap', 'flip', 'flips', 'energy'].includes(s.mode) ? 'seq' : 'cyc', pk = kind + (kind === 'seq' ? s.spal : s.pal);
        if (pk !== palKey) { palTex = FX.palTex(gl, kind, kind === 'seq' ? s.spal : s.pal, palTex); palKey = pk; }
        const p = FX.DP.params(s);
        disp.use().set({ ...physU(), view: simView, plane: planeIdx[s.plane], A: pp.a.texs[0], X: pp.a.texs[2], pal: palTex, mode: modeIdx[s.mode], t: simT, lscale: s.lscale, Emin: FX.DP.flipEnergy(p, s.rod), contour: { none: 0, line: 1, fill: 2, true: 1, false: 0 }[s.contour] ?? 0, img: imgTex, flipBg: [1, 3, 5].map(i => parseInt(s.flipBg.substr(i, 2), 16) / 255), flipScale: Math.sqrt(p.g / p.l1) }).draw(null);
        drawInsp();
        const v = view.vec(ctx.cw(), ctx.ch()), L = label[s.plane];
        ctx.status(`t = ${simT.toFixed(2)} s${run ? '' : ' (gepauzeerd)'} · ${(W * H / 1e6).toFixed(2)} miljoen slingers · ${L[0]} ∈ [${FX.fmt(v[0] - v[2])}, ${FX.fmt(v[0] + v[2])}] · ${L[1]} ∈ [${FX.fmt(v[1] - v[3])}, ${FX.fmt(v[1] + v[3])}]${v[2] < 2e-4 ? ' · let op: precisiegrens 32-bit' : ''}`);
      },
      destroy() { if (src) try { src.stop(); } catch (e) {} if (audio) audio.close(); FX.gl.lose(gl); }
    };
  }
});

/* ======================= Slingerzwerm ======================= */
FX.register({
  id: 'slingerzwerm', group: 'Chaos in de natuurkunde', name: 'Slingerzwerm (vlindereffect)',
  blurb: 'Honderden tot duizenden dubbele slingers die bijna gelijk beginnen. Eerst bewegen ze samen als één kleurrijk lint, daarna vallen ze uit elkaar.',
  info: `<p>Iedere slinger begint met een beginhoek die een heel klein beetje verschilt van de vorige: bijvoorbeeld 10⁻⁶ radialen. De kleur hoort bij die volgorde, van rood tot violet, net als op de thumbnail van "4,000,000 Double Pendulums".</p>
  <p>In het begin gedraagt de zwerm zich als één slinger. Maar kleine verschillen groeien in een chaotisch systeem exponentieel: ze verdubbelen steeds weer. Na een paar seconden splitst het lint zich in een waaier en uiteindelijk ligt elke kleur ergens anders. Dat is het <b>vlindereffect</b>.</p>
  <p>Begin je dichter bij de onderkant (kleine hoeken), dan blijft de zwerm bijeen: daar is de beweging regelmatig. De grafiek onderin toont de spreiding van θ₂ in de tijd. Een rechte stijging op een logaritmische schaal betekent exponentiële groei, en de helling is de Lyapunov-exponent.</p>
  <p class="note">Rekent op de CPU in 64-bit met RK4. Je kunt dus heel kleine verschillen (tot 10⁻¹²) gebruiken.</p>`,
  defaults: { ...FX.DP.physDefaults, n: 1000, t1: 2.2, t2: 2.6, w1: 0, w2: 0, spread: 1e-6, which: 't2', dt: 0.004, speed: 1, trail: 0.25, look: 'arms', pal: 'regenboog', running: true },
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
    { key: 'look', type: 'select', label: 'Tekenen als', options: [['arms', 'Armen'], ['bobs', 'Alleen onderste gewicht'], ['both', 'Armen en sporen'], ['lint', 'Lint in 3D (zwerm naast elkaar)']] },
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
        if (lint) { /* schuine projectie: elke slinger iets naar achteren, achterste eerst */
          const sc2 = sc * .8;
          x.strokeStyle = 'rgba(220,220,220,.5)'; x.lineWidth = d; x.beginPath(); x.moveTo(ox + .5 * W * .32, oy - .5 * H * .3); x.lineTo(ox - .5 * W * .32, oy + .5 * H * .3); x.stroke();
          for (let b = Math.floor((st.length - 1) / per) * per; b >= 0; b -= per) {
            x.strokeStyle = cols[b]; x.lineWidth = lw; x.beginPath();
            for (let i = Math.min(b + per, st.length) - 1; i >= b; i--) {
              const v = st[i], P = Ps[i], z = i / N1 - .5, px = ox + z * W * .32, py = oy - z * H * .3;
              const x1 = px + Math.sin(v[0]) * P.l1 * sc2, y1 = py + Math.cos(v[0]) * P.l1 * sc2;
              x.moveTo(px, py); x.lineTo(x1, y1); x.lineTo(x1 + Math.sin(v[1]) * P.l2 * sc2, y1 + Math.cos(v[1]) * P.l2 * sc2);
            }
            x.stroke();
          }
        }
        for (let b = 0; b < (lint ? 0 : st.length); b += per) {
          x.strokeStyle = cols[b]; x.fillStyle = cols[b]; x.lineWidth = lw; x.beginPath();
          for (let i = b; i < Math.min(b + per, st.length); i++) {
            const v = st[i], P = Ps[i];
            const x1 = ox + Math.sin(v[0]) * P.l1 * sc, y1 = oy + Math.cos(v[0]) * P.l1 * sc, x2 = x1 + Math.sin(v[1]) * P.l2 * sc, y2 = y1 + Math.cos(v[1]) * P.l2 * sc;
            if (s.look === 'bobs') { x.moveTo(x2 + 2 * d, y2); x.arc(x2, y2, 2 * d, 0, 7); }
            else { x.moveTo(ox, oy); x.lineTo(x1, y1); x.lineTo(x2, y2); }
          }
          s.look === 'bobs' ? x.fill() : x.stroke();
        }
        if (!lint) { x.fillStyle = '#ddd'; x.beginPath(); x.arc(ox, oy, 4 * d, 0, 7); x.fill(); }
        /* grafiek */
        const gw = gc.width, gh = gc.height; gx.fillStyle = '#0b0c10'; gx.fillRect(0, 0, gw, gh);
        if (hist.length > 1) {
          const T = hist[hist.length - 1][0], lo = -16, hi = 1;
          gx.strokeStyle = '#2a2e38'; gx.lineWidth = 1; gx.fillStyle = '#7d8494'; gx.font = '20px system-ui';
          for (let e = lo; e <= hi; e += 4) { const y = gh - (e - lo) / (hi - lo) * gh; gx.beginPath(); gx.moveTo(0, y); gx.lineTo(gw, y); gx.stroke(); gx.fillText('10^' + e, 6, y - 4); }
          gx.strokeStyle = '#8fa8ff'; gx.lineWidth = 3; gx.beginPath();
          hist.forEach(([tt, v], i) => { const X = tt / T * gw, Y = gh - (Math.log10(v) - lo) / (hi - lo) * gh; i ? gx.lineTo(X, Y) : gx.moveTo(X, Y); }); gx.stroke();
          gro.textContent = `t = ${t.toFixed(2)} s · spreiding θ₂ = ${hist[hist.length - 1][1].toExponential(2)} rad`;
        }
        ctx.status(`${st.length} slingers · t = ${t.toFixed(2)} s · verschil tussen buren ${(s.spread / Math.max(1, st.length - 1)).toExponential(1)}${s.running ? '' : ' · gepauzeerd'}`);
      },
      destroy() { }
    };
  }
});
