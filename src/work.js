/* ======================= Rekenen op de achtergrond =======================
   Zwaar rekenwerk draait in Web Workers, zodat de pagina zelf nooit hoeft te wachten.
   Zonder Workers draait dezelfde code in kleine hapjes op de pagina. */

/* waarde of functie terug naar broncode, om mee te geven aan een Worker */
FX.ser = v => {
  if (typeof v === 'function') return v.toString();
  if (Array.isArray(v)) return '[' + v.map(FX.ser).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.entries(v).map(([k, w]) => {
    const t = FX.ser(w), short = typeof w === 'function' && !/^(function|class|async)\b/.test(t) && /^\*?\s*[\w$]+\s*\(/.test(t);
    return short ? t : JSON.stringify(k) + ':' + t;
  }).join(',') + '}';
  return v === undefined ? 'undefined' : JSON.stringify(v);
};
FX.thread = (keys, body) => {
  try {
    const url = URL.createObjectURL(new Blob([`const FX={};${keys.map(k => `FX.${k}=${FX.ser(FX[k])};`).join('\n')}\n(${body})(FX);`], { type: 'text/javascript' }));
    const w = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 5000); return w;
  } catch (e) { return null; }
};

/* ---------- puntenwolken: elke soort geeft een functie die een portie punten telt ---------- */
FX.CLOUD = {
  /* 2D-attractor */
  att2(FX, c, A) {
    const T = FX.SYS2[c.type], f = T.f, { W, H, u, x0, y0, p } = c, [a, b, d, e] = p, col = c.mode === 'kleur', n = A[0], R = A[1], G = A[2], B = A[3];
    let [X, Y] = T.start || [.1, .1], skip = 100; if (c.helper) X += Math.random() * 1e-3;
    return () => {
      for (let i = 0; i < 20000; i++) {
        const r = f(X, Y, a, b, d, e), nx = r[0], ny = r[1];
        if (!(Math.abs(nx) < 1e8)) { X = .1; Y = .1; continue; }
        const ix = Math.floor((nx - x0) / u), iy = Math.floor((y0 - ny) / u);
        if (skip > 0) skip--;
        else if (ix >= 0 && iy >= 0 && ix < W && iy < H) {
          const k = iy * W + ix; n[k]++;
          if (col) { const h = (Math.atan2(ny - Y, nx - X) / 6.283185307179586 + 1) % 1, q = FX.hsv(h, .75, 1); R[k] += q[0]; G[k] += q[1]; B[k] += q[2]; }
        }
        X = nx; Y = ny;
      }
      return 20000;
    };
  },
  /* chaosspel en IFS */
  ifs(FX, c, A) {
    const { W, H, u, x0, y0, maps, cum, cols, n: N, rule } = c, col = c.mode === 'kleur', n = A[0], R = A[1], G = A[2], B = A[3], last = cum.length - 1, game = c.game && rule !== 'none';
    let px = c.start[0], py = c.start[1], pv = -1, cr = 1, cg = 1, cb = 1, skip = 30, z = (Math.random() * 4294967296) | 1;
    return () => {
      for (let i = 0; i < 20000; i++) {
        let k = 0;
        for (let t = 0; t < 50; t++) {
          z ^= z << 13; z ^= z >>> 17; z ^= z << 5; const q = (z >>> 0) * 2.3283064365386963e-10;
          k = 0; while (k < last && q > cum[k]) k++;
          if (!game || pv < 0 || k >= N || pv >= N) break;
          if (rule === 'norep' ? k !== pv : rule === 'noneigh' ? k !== (pv + 1) % N : k !== (pv + 2) % N) break;
          k = 0;
        }
        const m = maps[k], nx = m[0] * px + m[1] * py + m[4]; py = m[2] * px + m[3] * py + m[5]; px = nx; pv = k;
        if (col) { const q = cols[k]; cr = (cr + q[0]) * .5; cg = (cg + q[1]) * .5; cb = (cb + q[2]) * .5; }
        if (skip > 0) { skip--; continue; }
        const ix = Math.floor((px - x0) / u), iy = Math.floor((y0 - py) / u);
        if (ix >= 0 && iy >= 0 && ix < W && iy < H) { const j = iy * W + ix; n[j]++; if (col) { R[j] += cr; G[j] += cg; B[j] += cb; } }
      }
      if (!(Math.abs(px) < 1e9 && Math.abs(py) < 1e9)) px = py = 0;
      return 20000;
    };
  },
  /* Buddhabrot; x0, y0 horen bij de linkerbovenhoek van het beeld */
  buddha(FX, c, A) {
    const { W, H, u, x0, y0, rot, kind2: mode } = c, neb = mode === 'nebula', anti = mode === 'anti', { mR, mG, mB, maxN, minI } = c, [R, G, B] = A, orb = new Float64Array(maxN * 2 + 2), iu = 1 / u;
    const main = (r, i) => { const q = (r - .25) * (r - .25) + i * i; return q * (q + (r - .25)) <= .25 * i * i || (r + 1) * (r + 1) + i * i <= .0625; };
    return () => {
      let done = 0, work = 0;
      while (work < 40000) {
        const cr = Math.random() * 4 - 2.25, ci = Math.random() * 4 - 2; work += 4;
        if (!anti && main(cr, ci)) continue;
        let zr = 0, zi = 0, n = 0;
        for (; n < maxN; n++) { const t = zr * zr - zi * zi + cr; zi = 2 * zr * zi + ci; zr = t; orb[2 * n] = zr; orb[2 * n + 1] = zi; if (zr * zr + zi * zi > 4) break; }
        done++; work += n; const esc = n < maxN;
        if (anti ? esc : (!esc || n < minI)) continue;
        const inR = !neb || n < mR, inG = neb && n < mG, inB = neb && n < mB; work += 2 * n;
        for (let i = 0; i < n; i++) for (let m = 0; m < 2; m++) { /* symmetrie: ook gespiegeld */
          const wx = orb[2 * i], wy = m ? -orb[2 * i + 1] : orb[2 * i + 1];
          const ix = Math.floor(((rot ? wy : wx) - x0) * iu), iy = Math.floor((rot ? wx - y0 : y0 - wy) * iu);
          if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
          const j = iy * W + ix; if (inR) R[j]++; if (inG) G[j]++; if (inB) B[j]++;
        }
      }
      return done;
    };
  },
};

/* telling → pixels, op logaritmische schaal. Tellingen zijn gehele getallen, dus een tabel scheelt bijna al het rekenwerk */
FX.cloudPaint = (FX, A, W, H, st) => {
  const N = W * H, img = new ImageData(W, H), px = new Uint32Array(img.data.buffer), e = st.exposure, g = 1 / st.gamma;
  const curve = a => { let mx = 0; for (let i = 0; i < N; i++) if (a[i] > mx) mx = a[i]; const L = Math.log(1 + mx * e) || 1, f = v => Math.min(1, Math.pow(Math.log(1 + v * e) / L, g)), t = new Float32Array(Math.min(mx, 65535) + 1); for (let i = 0; i < t.length; i++) t[i] = f(i); return v => v < t.length ? t[v] : f(v); };
  if (st.mode === 'nebula') { const [R, G, B] = A, r = curve(R), q = curve(G), b = curve(B); for (let i = 0; i < N; i++) px[i] = 0xff000000 | (b(B[i]) * 255 << 16) | (q(G[i]) * 255 << 8) | r(R[i]) * 255; return img; }
  const n = A[0], t = curve(n);
  if (st.mode === 'kleur') { const [, R, G, B] = A; for (let i = 0; i < N; i++) { const v = n[i]; if (!v) { px[i] = 0xff000000; continue; } const k = 293.25 * t(v) / v; px[i] = 0xff000000 | (Math.min(255, B[i] * k) << 16) | (Math.min(255, G[i] * k) << 8) | Math.min(255, R[i] * k); } return img; }
  const pal = new Uint32Array(FX.palData('seq', st.pal, 1024).buffer);
  for (let i = 0; i < N; i++) px[i] = n[i] ? pal[t(n[i]) * 1023 | 0] : 0xff000000;
  return img;
};

/* motor die in de Worker draait (of, als noodoplossing, op de pagina) */
FX.cloudEngine = (FX, send) => {
  let c = null, A = [], batch = null, total = 0, st = null, run = true, dirty = false, last = 0, born = 0, cost = 0, wait = false, port = null, spare = [];
  const now = () => performance.now(), fresh = () => c.ch.map((_, i) => { const b = spare.pop(); return b && b.length === c.W * c.H ? b.fill(0) : new Float32Array(c.W * c.H); });
  const active = () => c && (run || total < 2e5) && total < c.cap;
  const E = {
    msg(m, ports) {
      if (m.port) { port = ports[0]; port.onmessage = e => E.mate(e.data); return; }
      if (m.ack) wait = false;
      if (m.cfg) { const o = c; c = m.cfg; if (o && A.length === c.ch.length && o.W * o.H === c.W * c.H) A.forEach(a => a.fill(0)); else { spare = []; A = fresh(); } batch = FX.CLOUD[c.kind](FX, c, A); total = 0; born = last = now(); }
      if (m.st) { st = m.st; dirty = true; }
      if ('run' in m) run = m.run;
    },
    /* een tweede thread rekent mee en geeft zijn tellingen door */
    mate(m) {
      if (c && c.helper) { spare.push(...m.back); return; }
      if (c && m.id === c.id) { m.A.forEach((b, i) => { const a = A[i]; for (let j = 0; j < a.length; j++) a[j] += b[j]; }); total += m.total; }
      port.postMessage({ back: m.A }, m.A.map(a => a.buffer));
    },
    step(ms) {
      const t0 = now(); if (active()) while (now() - t0 < ms) total += batch();
      if (!c) return false;
      if (c.helper) { if (total && now() - last > 450) { port.postMessage({ id: c.id, A, total }, A.map(a => a.buffer)); A = fresh(); batch = FX.CLOUD[c.kind](FX, c, A); total = 0; last = now(); } return run; }
      const due = now() - last > Math.max(last === born ? 35 : 90, 8 * cost, Math.min(700, (now() - born) / 12));
      if (!wait && st && total && (dirty || (due && (active() || !E.end)) )) { const t = now(), img = FX.cloudPaint(FX, A, c.W, c.H, st); cost = now() - t; last = now(); dirty = false; wait = true; E.end = !active(); send(img, { id: c.id, total, done: total >= c.cap }); }
      if (active()) E.end = false;
      return active() || dirty || !E.end;
    },
  };
  return E;
};
FX.cloudWorker = FX => {
  const ch = new MessageChannel(); let on = false;
  const E = FX.cloudEngine(FX, (img, o) => self.createImageBitmap ? createImageBitmap(img).then(b => postMessage({ ...o, img: b }, [b])) : postMessage({ ...o, img }, [img.data.buffer]));
  const kick = () => { if (!on) { on = true; ch.port2.postMessage(0); } };
  ch.port1.onmessage = () => { on = false; if (E.step(12)) kick(); };
  onmessage = e => { E.msg(e.data, e.ports); kick(); };
};

/* kant van de pagina: instellingen erin, beelden eruit */
FX.Cloud = class {
  constructor(ctx, x, onImage) {
    this.ctx = ctx; this.x = x; this.on = onImage; this.id = 0; this.total = 0; this.run = true; this.old = null;
    const mk = () => FX.thread(['hx', 'hsv', 'palettes', 'palData', 'SYS2', 'CLOUD', 'cloudPaint', 'cloudEngine'], FX.cloudWorker);
    this.w = mk(); this.h = [];
    if (this.w) {
      this.w.onmessage = e => this.got(e.data);
      if ((navigator.hardwareConcurrency || 2) >= 4) { const h = mk(), c = new MessageChannel(); if (h) { this.h.push(h); this.w.postMessage({ port: 1 }, [c.port1]); h.postMessage({ port: 1 }, [c.port2]); } }
    } else this.E = FX.cloudEngine(FX, (img, o) => { this.got({ ...o, img }); this.E.msg({ ack: 1 }); });
  }
  got(m) {
    if (this.w) this.w.postMessage({ ack: 1 });
    if (m.id !== this.id || this.next) { m.img.close && m.img.close(); return; }
    if (this.old && this.old.close) this.old.close();
    this.old = m.img; this.at = this.cfg; this.total = m.total; this.done = m.done; this.draw();
    if (m.done) this.h.forEach(h => h.postMessage({ run: false }));
    this.on && this.on(); this.ctx.wake();
  }
  /* het laatste beeld, verschoven en geschaald naar het huidige kader: zo volgt het meteen je hand */
  draw() {
    const { x, old, at, cfg } = this; if (!old || !cfg) return;
    const same = at.u === cfg.u && at.x0 === cfg.x0 && at.y0 === cfg.y0 && at.W === cfg.W && at.H === cfg.H, sy = cfg.rot ? 1 : -1, k = at.u / cfg.u;
    if (old instanceof ImageData) { x.putImageData(old, same ? 0 : (at.x0 - cfg.x0) / cfg.u, same ? 0 : (at.y0 - cfg.y0) / (sy * cfg.u)); return; }
    if (!same) { x.fillStyle = '#000'; x.fillRect(0, 0, cfg.W, cfg.H); }
    x.drawImage(old, (at.x0 - cfg.x0) / cfg.u, (at.y0 - cfg.y0) / (sy * cfg.u), at.W * k, at.H * k);
  }
  /* nieuwe instellingen; per beeld gaat er hooguit één bericht uit */
  set(cfg) { this.next = cfg; this.ctx.wake(); }
  style(st) { this.st = st; this.ctx.wake(); }
  flush(run = true) {
    const send = (m, all) => { this.w ? this.w.postMessage(m) : this.E.msg(m); if (all) this.h.forEach(h => h.postMessage(m.cfg ? { ...m, cfg: { ...m.cfg, helper: true } } : m)); };
    const k = JSON.stringify(this.st); if (k !== this.stK) { this.stK = k; send({ st: this.st }); }
    if (this.next) { this.cfg = { ...this.next, id: ++this.id }; this.next = null; this.done = false; this.total = 0; this.draw(); send({ cfg: this.cfg, run }, true); this.run = run; }
    else if (run !== this.run) { this.run = run; send({ run }, true); }
    if (this.E) this.E.step(5);
  }
  clear() { this.id++; this.next = this.cfg = this.old = null; this.total = 0; this.run = false; const m = { run: false }; this.w ? [this.w, ...this.h].forEach(w => w.postMessage(m)) : this.E.msg(m); }
  idle() { return !!this.w && !this.next; }
  destroy() { if (this.w) this.w.terminate(); this.h.forEach(h => h.terminate()); if (this.old && this.old.close) this.old.close(); this.x = null; }
};

/* ---------- opdrachten die één antwoord geven (diepe Mandelbrot) ---------- */
FX.mandelWorker = FX => {
  let last = null;
  const drain = (g, id) => { let r, t = performance.now(); while (!(r = g.next()).done) if (performance.now() - t > 80) { t = performance.now(); postMessage({ id, prog: r.value }); } return r.value; };
  onmessage = e => {
    const { id, op, a } = e.data;
    try {
      if (op === 'ref') { last = drain(FX.MB.reference(...a), id); const { data, len, rows, period } = last; last.data = null; postMessage({ id, v: { data, len, rows, period } }, [data.buffer]); }
      else if (op === 'bla') { const v = FX.MB.bla(last, ...a); postMessage({ id, v }, [v.AB.buffer, v.LR.buffer]); }
      else postMessage({ id, v: drain(FX.MB[op](...a), id) });
    } catch (err) { postMessage({ id, err: String(err) }); }
  };
};
