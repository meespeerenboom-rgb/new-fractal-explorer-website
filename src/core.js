/* Kern: namespace, WebGL-hulpjes, paletten, pan/zoom, panelbouwer, dichtheidsrenderer */
const FX = window.FX = { modules: [], register(m) { this.modules.push(m); } };
/* werk dat hooguit één keer per beeld gebeurt, hoe vaak de muis ook beweegt; de hoofdlus voert het uit */
FX.jobs = new Map(); FX.moving = 0;
FX.later = (key, fn) => { FX.jobs.set(key, fn); };
/* tekst alleen aanpassen als hij echt verandert */
FX.txt = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } };

/* ---------------- WebGL ---------------- */
FX.VS = `#version 300 es
out vec2 uv;
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); uv = p; gl_Position = vec4(p*2.-1., 0., 1.); }`;

FX.GLSL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 uv;
#define PI 3.14159265358979
#define TAU 6.28318530717959
`;

FX.gl = {
  create(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', ...opts });
    if (!gl) throw new Error('Je browser ondersteunt geen WebGL2. Probeer een recente Chrome, Edge, Firefox of Safari.');
    gl.floatOK = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    gl.floatBlend = !!gl.getExtension('EXT_float_blend');
    gl.vao = gl.createVertexArray();
    gl.par = gl.getExtension('KHR_parallel_shader_compile');
    /* zelf bijhouden wat waar gebonden is: navragen bij de driver kost tijd */
    const at = gl.activeTexture.bind(gl), bt = gl.bindTexture.bind(gl); let unit = 0; gl.bound = [];
    gl.activeTexture = u => { unit = u - gl.TEXTURE0; at(u); };
    gl.bindTexture = (k, t) => { gl.bound[unit] = t; bt(k, t); };
    return gl;
  },
  needFloat(gl) {
    if (!gl.floatOK) throw new Error('Deze simulatie heeft drijvende-komma-rendertargets nodig (EXT_color_buffer_float). Je apparaat ondersteunt dat niet.');
  },
  shader(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    return s;
  },
  /* zijn alle shaders klaar met compileren? Zo hoeft de pagina er niet op te wachten */
  wait: [],
  ready() { this.wait = this.wait.filter(([gl, p]) => !gl.isContextLost() && !gl.getProgramParameter(p, gl.par.COMPLETION_STATUS_KHR)); return !this.wait.length; },
  program(gl, fs, vs = FX.VS) {
    const p = gl.createProgram();
    const parts = [this.shader(gl, gl.VERTEX_SHADER, vs), this.shader(gl, gl.FRAGMENT_SHADER, fs)];
    parts.forEach(q => gl.attachShader(p, q)); gl.linkProgram(p); if (gl.par) this.wait.push([gl, p]);
    const u = {}, units = {}; let on = false;
    /* pas bij het eerste gebruik navragen of het gelukt is; dat navragen blokkeert namelijk */
    const init = () => {
    on = true;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = parts.map(q => gl.getShaderInfoLog(q) || '').join('') || gl.getProgramInfoLog(p); console.error(log); throw new Error('Shaderfout: ' + log); }
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = { loc: gl.getUniformLocation(p, info.name), type: info.type, size: info.size };
    }
    let unit = 0;
    gl.useProgram(p);
    for (const k in u) if (u[k].type === gl.SAMPLER_2D) { units[k] = unit; gl.uniform1i(u[k].loc, unit++); }
    };
    const prog = {
      p, u,
      use() { if (!on) init(); gl.useProgram(p); return prog; },
      set(o) {
        for (const k in o) {
          const d = u[k]; if (!d) continue; const v = o[k], L = d.loc;
          switch (d.type) {
            case gl.FLOAT: d.size > 1 ? gl.uniform1fv(L, v) : gl.uniform1f(L, v); break;
            case gl.FLOAT_VEC2: gl.uniform2fv(L, v); break;
            case gl.FLOAT_VEC3: gl.uniform3fv(L, v); break;
            case gl.FLOAT_VEC4: gl.uniform4fv(L, v); break;
            case gl.INT: case gl.BOOL: d.size > 1 ? gl.uniform1iv(L, v) : gl.uniform1i(L, +v); break;
            case gl.FLOAT_MAT4: gl.uniformMatrix4fv(L, false, v); break;
            case gl.FLOAT_MAT3: gl.uniformMatrix3fv(L, false, v); break;
            case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + units[k]); gl.bindTexture(gl.TEXTURE_2D, v); break;
          }
        }
        return prog;
      },
      draw(fb = null, w, h) {
        /* nooit lezen uit een textuur waar we naartoe schrijven */
        if (fb) for (const k in units) if (fb.texs.includes(gl.bound[units[k]])) { gl.activeTexture(gl.TEXTURE0 + units[k]); gl.bindTexture(gl.TEXTURE_2D, null); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.fb : null);
        gl.viewport(0, 0, w ?? (fb ? fb.w : gl.drawingBufferWidth), h ?? (fb ? fb.h : gl.drawingBufferHeight));
        gl.bindVertexArray(gl.vao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return prog;
      }
    };
    return prog;
  },
  tex(gl, w, h, o = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const f = o.filter ?? gl.NEAREST, wr = o.wrap ?? gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    gl.texImage2D(gl.TEXTURE_2D, 0, o.internal ?? gl.RGBA32F, w, h, 0, o.format ?? gl.RGBA, o.type ?? gl.FLOAT, o.data ?? null);
    return t;
  },
  fbo(gl, texs, w, h) {
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const att = texs.map((t, i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return gl.COLOR_ATTACHMENT0 + i; });
    gl.drawBuffers(att);
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer onvolledig (' + st + ')');
    return { fb, w, h, texs };
  },
  /* n texturen per toestand, dubbel gebufferd */
  pingpong(gl, w, h, n, o) {
    const mk = () => { const t = []; for (let i = 0; i < n; i++) t.push(this.tex(gl, w, h, o)); return this.fbo(gl, t, w, h); };
    const pp = { a: mk(), b: mk(), w, h, swap() { const x = pp.a; pp.a = pp.b; pp.b = x; } };
    return pp;
  },
  freePP(gl, pp) { if (!pp) return; for (const f of [pp.a, pp.b]) { f.texs.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(f.fb); } },
  freeFB(gl, f) { if (!f) return; f.texs.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(f.fb); },
  lose(gl) { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { } }
};

/* kleur uit tint, verzadiging, helderheid (0..1) als [r, g, b] in 0..255 */
FX.hsvArr = (h, s, v) => { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; };
/* ---------------- Paletten ---------------- */
const hx = FX.hx = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
FX.palettes = {
  cyc: {
    klassiek: ['#000764', '#206bcb', '#edffff', '#ffaa00', '#000200'],
    vuur: ['#100000', '#6b0f00', '#d8410b', '#ffb52e', '#fff4c9', '#7a1a00'],
    ijs: ['#02040a', '#0c2a5b', '#2f7fc1', '#b9e6ff', '#ffffff', '#3f78b5'],
    zonsondergang: ['#1a0533', '#6b1a6b', '#d1385a', '#ff8a3d', '#ffd56b', '#a1385a'],
    regenboog: ['#ff0040', '#ff9900', '#e5ff00', '#00ff6a', '#00c8ff', '#4a3cff', '#e100ff'],
    bos: ['#04140c', '#1d5c3a', '#9bd17a', '#f4f1d0', '#5a8a4a'],
    koper: ['#0a0503', '#5c2a12', '#c27a3e', '#ffe0b0', '#8a4a22'],
    grijs: ['#000000', '#ffffff'],
    neon: ['#050014', '#2b00ff', '#00e5ff', '#ffffff', '#ff00aa', '#300040'],
  },
  seq: {
    magma: ['#000004', '#1c1044', '#4f127b', '#812581', '#b5367a', '#e55964', '#fb8761', '#fec287', '#fcfdbf'],
    ijs: ['#000000', '#061a40', '#0b3d91', '#2f7fd8', '#8cc8ff', '#f2fbff'],
    vuur: ['#000000', '#3a0500', '#8a1a00', '#e04a00', '#ff9a1a', '#ffe08a', '#ffffff'],
    wit: ['#000000', '#ffffff'],
    viridis: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'],
    goud: ['#000000', '#2a1800', '#7a4c00', '#d49a20', '#ffe6a0', '#ffffff'],
    nevel: ['#000000', '#1a0b3a', '#3a2a8a', '#2a8ab0', '#9ae6d0', '#ffffff'],
    regenboog: ['#e8000b', '#ff8c00', '#ffe600', '#3cd23c', '#00d2e6', '#1f3cff', '#c800ff'],
  }
};
FX.palNames = k => Object.keys(FX.palettes[k]).map(n => [n, n[0].toUpperCase() + n.slice(1)]);
/* RGBA8 array, cyclisch (laatste kleur loopt terug naar de eerste) of sequentieel */
FX.palData = (kind, name, n = 256) => {
  const stops = (FX.palettes[kind][name] || Object.values(FX.palettes[kind])[0]).map(FX.hx);
  const cyc = kind === 'cyc', out = new Uint8Array(n * 4), m = stops.length;
  for (let i = 0; i < n; i++) {
    const t = cyc ? i / n * m : i / (n - 1) * (m - 1);
    const k = Math.min(Math.floor(t), cyc ? m - 1 : m - 2), f = t - k;
    const a = stops[k % m], b = stops[(k + 1) % m];
    const s = f * f * (3 - 2 * f); /* zachte overgang */
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(a[c] + (b[c] - a[c]) * s);
    out[i * 4 + 3] = 255;
  }
  return out;
};
FX.palTex = (gl, kind, name, old) => {
  if (old) gl.deleteTexture(old);
  return FX.gl.tex(gl, 256, 1, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: FX.palData(kind, name), filter: gl.LINEAR, wrap: kind === 'cyc' ? gl.REPEAT : gl.CLAMP_TO_EDGE });
};

/* ---------------- Pan / zoom / klik ---------------- */
FX.panzoom = function (el, h) {
  FX.pz = FX.pz || { h, el }; /* de zoomknoppen bedienen het hoofdbeeld */
  const pts = new Map(); let start = null, moved = 0, grab = false, last = null;
  const pos = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.style.touchAction = 'none';
  /* bewegingen opsparen tot het volgende beeld */
  const q = { dx: 0, dy: 0, f: 1, e: null, z: null, g: null, h: null };
  const run = () => {
    if (q.g || q.dx || q.dy || q.f !== 1) FX.moving = performance.now() + 90;
    if (q.g) { const g = q.g; q.g = null; h.grabMove(...g); }
    if (q.dx || q.dy) { const { dx, dy, e } = q; q.dx = q.dy = 0; h.pan && h.pan(dx, dy, e); }
    if (q.f !== 1) { const f = q.f; q.f = 1; h.zoom && h.zoom(f, ...q.z); }
    if (q.h) { const p = q.h; q.h = null; h.hover && h.hover(...p); }
  };
  const later = () => FX.later(h, run), now = () => { run(); FX.jobs.delete(h); };
  const down = e => {
    if (e.button === 2) return;
    el.setPointerCapture(e.pointerId);
    const p = pos(e); pts.set(e.pointerId, p);
    if (pts.size === 1) { start = { p, t: performance.now(), e }; moved = 0; grab = !!(h.grab && h.grab(p[0], p[1], e)); }
    last = null;
  };
  const move = e => {
    const p = pos(e);
    if (!pts.has(e.pointerId)) { if (h.hover) { q.h = p; later(); } return; }
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) {
      const dx = p[0] - prev[0], dy = p[1] - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
      if (grab) { q.g = [p[0], p[1], e]; later(); }
      else if (moved > 3) { q.dx += dx; q.dy += dy; q.e = e; later(); }
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (last) { q.dx += c[0] - last.c[0]; q.dy += c[1] - last.c[1]; q.e = e; q.f *= d / last.d; q.z = c; later(); }
      last = { d, c }; moved += 10;
    }
  };
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    now(); pts.delete(e.pointerId); last = null;
    if (pts.size === 0) {
      if (grab) h.grabEnd && h.grabEnd();
      else if (start && moved < 6 && performance.now() - start.t < 500 && h.click) { const p = pos(e); h.click(p[0], p[1], e); }
      grab = false; start = null;
      h.end && h.end();
    }
  };
  const wheel = e => {
    e.preventDefault();
    const p = pos(e), k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    q.f *= Math.exp(-e.deltaY * k * (e.ctrlKey && Math.abs(e.deltaY) < 40 ? .01 : .0015)); q.z = p; later(); /* ctrl: knijpen op een trackpad */
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', wheel, { passive: false });
  el.addEventListener('contextmenu', e => e.preventDefault());
  if (h.leave) el.addEventListener('pointerleave', h.leave);
};

/* 2D-weergave: middelpunt + halve hoogte in wereldeenheden; y omhoog */
FX.View2D = class {
  constructor(cx, cy, h) { this.def = [cx, cy, h]; this.set(cx, cy, h); }
  set(cx, cy, h) { this.cx = cx; this.cy = cy; this.h = h; }
  reset() { this.set(...this.def); }
  upp(H) { return 2 * this.h / H; } /* wereldeenheden per css-pixel */
  toWorld(x, y, W, H) { const u = this.upp(H); return [this.cx + (x - W / 2) * u, this.cy - (y - H / 2) * u]; }
  toScreen(wx, wy, W, H) { const u = this.upp(H); return [(wx - this.cx) / u + W / 2, -(wy - this.cy) / u + H / 2]; }
  pan(dx, dy, H) { const u = this.upp(H); this.cx -= dx * u; this.cy += dy * u; }
  zoom(f, x, y, W, H) { const [wx, wy] = this.toWorld(x, y, W, H); this.h /= f; const u = this.upp(H); this.cx = wx - (x - W / 2) * u; this.cy = wy + (y - H / 2) * u; }
  /* uniform: middelpunt en halve breedte/hoogte */
  vec(W, H) { return [this.cx, this.cy, this.h * W / H, this.h]; }
};

/* ---------------- Panel ---------------- */
FX.fmt = (v, step) => {
  if (typeof v !== 'number') return v;
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(3);
  const d = step ? Math.max(0, Math.min(6, Math.ceil(-Math.log10(step) - 1e-9))) : 3;
  return v.toFixed(d);
};
FX.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Bouwt de instellingen. Elke 'head' wordt een tabblad. o: {tabs, defaults, arms, info, tab, onTab, pulled} */
FX.buildPanel = function (root, params, s, onChange, onAction, o = {}) {
  root.innerHTML = ''; o.tabs.innerHTML = '';
  const rows = [], tabs = [];
  let cur = null;
  const tabFor = label => { const box = document.createElement('div'); box.setAttribute('role', 'tabpanel'); root.append(box); return cur = { label, box, n: 0 }; };
  const same = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) : a === b;
  const mark = () => rows.forEach(([p, el]) => { if (p.type === 'range' && o.defaults && p.key in o.defaults) el.classList.toggle('changed', !same(s[p.key], o.defaults[p.key])); });
  const showAll = () => { rows.forEach(([p, el]) => { el.hidden = p.show ? !p.show(s) : false; }); mark(); };
  const add = (p, row) => { if (!cur) { tabFor('Beeld'); tabs.push(cur); } rows.push([p, row]); cur.box.appendChild(row); cur.n++; };
  for (let p of params) {
    if (p.type === 'head') { tabFor(p.label); tabs.push(cur); continue; }
    if (p.type === 'buttons') { const items = p.items.filter(([a]) => !(o.pulled || []).includes(a)); if (!items.length) continue; p = { ...p, items }; }
    const row = document.createElement('div');
    const arm = o.arms && /^[a-z]+([12])$/.exec(p.key || '');
    row.className = 'row ' + p.type + (arm ? ' arm' + arm[1] : '');
    const id = 'p-' + (p.key || p.act || Math.random().toString(36).slice(2));
    if (p.type === 'note') { row.innerHTML = `<p class="note">${p.label}</p>`; }
    else if (p.type === 'range') {
      const lg = !!p.log, toT = v => lg ? Math.log(v / p.min) / Math.log(p.max / p.min) * 1000 : v, frT = t => lg ? p.min * Math.pow(p.max / p.min, t / 1000) : t;
      row.innerHTML = `<label for="${id}">${p.label}</label><button class="def" type="button" title="Terug naar standaard" aria-label="${p.label} terug naar standaard"><svg viewBox="0 0 20 20"><path d="M4.5 10a5.5 5.5 0 1 0 1.8-4.1M4.5 3.5v3.4h3.4"/></svg></button><input class="num" type="text" inputmode="decimal" aria-label="${p.label} waarde"><input id="${id}" type="range">`;
      const [num, rng] = [row.querySelector('.num'), row.querySelector('input[type=range]')];
      rng.min = lg ? 0 : p.min; rng.max = lg ? 1000 : p.max; rng.step = lg ? 1 : (p.step ?? 'any');
      const fill = () => rng.style.setProperty('--p', (rng.value - rng.min) / (rng.max - rng.min) * 100 + '%');
      const sync = () => { rng.value = toT(s[p.key]); fill(); if (document.activeElement !== num) num.value = FX.fmt(s[p.key], p.step); };
      sync();
      rng.addEventListener('input', () => { let v = frT(+rng.value); if (p.int) v = Math.round(v); s[p.key] = v; num.value = FX.fmt(v, p.step); fill(); mark(); FX.later('p-' + p.key, () => onChange(p.key)); });
      num.addEventListener('change', () => { let v = parseFloat(num.value.replace(',', '.')); if (isFinite(v)) { if (p.int) v = Math.round(v); s[p.key] = v; onChange(p.key); } num.blur(); sync(); mark(); });
      row.querySelector('.def').addEventListener('click', () => { s[p.key] = o.defaults[p.key]; sync(); mark(); onChange(p.key); });
      row.sync = sync;
    } else if (p.type === 'select') {
      const opts = typeof p.options === 'function' ? p.options(s) : p.options;
      row.innerHTML = `<label for="${id}">${p.label}</label><select id="${id}">${opts.map(([v, l]) => `<option value="${FX.esc(v)}">${l}</option>`).join('')}</select>`;
      const sel = row.querySelector('select'); sel.value = s[p.key] ?? '';
      sel.addEventListener('change', () => { const o = opts.find(o => String(o[0]) === sel.value); s[p.key] = o ? o[0] : sel.value; onChange(p.key); showAll(); });
      row.sync = () => sel.value = s[p.key] ?? '';
    } else if (p.type === 'check') {
      row.innerHTML = `<label class="ck"><input id="${id}" type="checkbox"><span>${p.label}</span></label>`;
      const c = row.querySelector('input'); c.checked = !!s[p.key];
      c.addEventListener('change', () => { s[p.key] = c.checked; onChange(p.key); showAll(); });
      row.sync = () => c.checked = !!s[p.key];
    } else if (p.type === 'text' || p.type === 'area') {
      row.innerHTML = `<label for="${id}">${p.label}</label>` + (p.type === 'text' ? `<input id="${id}" type="text" spellcheck="false">` : `<textarea id="${id}" rows="${p.rows || 4}" spellcheck="false"></textarea>`);
      const c = row.querySelector('input,textarea'); c.value = s[p.key];
      c.addEventListener(p.live ? 'input' : 'change', () => { s[p.key] = c.value; onChange(p.key); });
      row.sync = () => { if (document.activeElement !== c) c.value = s[p.key]; };
    } else if (p.type === 'color') {
      row.innerHTML = `<label for="${id}">${p.label}</label><input id="${id}" type="color">`;
      const c = row.querySelector('input'); c.value = s[p.key];
      c.addEventListener('input', () => { s[p.key] = c.value; onChange(p.key); });
      row.sync = () => c.value = s[p.key];
    } else if (p.type === 'buttons' || p.type === 'scenes') {
      row.innerHTML = p.items.map(([a, l, img]) => `<button type="button" data-a="${a}"${img && (FX.THUMBS || {})[img] ? ` style="background-image:url(${FX.THUMBS[img]})"` : ''}>${l}</button>`).join('');
      row.querySelectorAll('button').forEach(b => b.addEventListener('click', () => onAction(b.dataset.a)));
    } else if (p.type === 'slot') { row.id = 'slot-' + p.key; }
    add(p, row);
  }
  if (o.info) { tabFor('Uitleg'); cur.box.innerHTML = `<div id="info">${o.info}</div>`; cur.n = 1; tabs.push(cur); }
  const live = tabs.filter(t => { if (!t.n) t.box.remove(); return t.n; });
  const pick = t => { live.forEach(u => { u.box.hidden = u !== t; u.btn.setAttribute('aria-selected', u === t); }); root.scrollTop = 0; o.onTab && o.onTab(t.label); };
  live.forEach(t => { t.btn = document.createElement('button'); t.btn.type = 'button'; t.btn.setAttribute('role', 'tab'); t.btn.textContent = t.label; t.btn.addEventListener('click', () => pick(t)); o.tabs.append(t.btn); });
  if (live.length) pick(live.find(t => t.label === o.tab) || live[0]);
  showAll();
  return { sync() { rows.forEach(([, r]) => r.sync && r.sync()); showAll(); }, showAll };
};

/* ---------------- Dichtheidsrenderer (punten → histogram → beeld) ---------------- */
FX.Density = class {
  constructor(W, H) { this.W = W; this.H = H; this.n = new Float32Array(W * H); this.c = new Float32Array(W * H * 3); this.img = new ImageData(W, H); this.total = 0; }
  clear() { this.n.fill(0); this.c.fill(0); this.total = 0; }
  render(ctx, o) {
    const { n, c, img, W, H } = this; const d = img.data;
    let mx = 0; for (let i = 0; i < n.length; i++) if (n[i] > mx) mx = n[i];
    const lut = new Float32Array(Math.min(mx, 65535) + 1);
    const pal = FX.palData('seq', o.palette, 1024);
    const L = Math.log(1 + mx * (o.exposure ?? 1)) || 1, g = 1 / (o.gamma ?? 1), bg = o.bg ?? [0, 0, 0];
    const useCol = o.mode === 'kleur'; for (let i = 0; i < lut.length; i++) lut[i] = Math.pow(Math.log(1 + i * (o.exposure ?? 1)) / L, g);
    for (let i = 0, j = 0; i < n.length; i++, j += 4) {
      const v = n[i];
      if (v <= 0) { d[j] = bg[0]; d[j + 1] = bg[1]; d[j + 2] = bg[2]; d[j + 3] = 255; continue; }
      let t = v < lut.length ? lut[v] : Math.pow(Math.log(1 + v * (o.exposure ?? 1)) / L, g); if (t > 1) t = 1;
      if (useCol) {
        const k = 255 * t * 1.15 / v, i3 = i * 3;
        d[j] = Math.min(255, c[i3] * k); d[j + 1] = Math.min(255, c[i3 + 1] * k); d[j + 2] = Math.min(255, c[i3 + 2] * k);
      } else {
        const p = Math.min(1023, t * 1023 | 0) * 4; d[j] = pal[p]; d[j + 1] = pal[p + 1]; d[j + 2] = pal[p + 2];
      }
      d[j + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
};
FX.hsv = (h, s = 1, v = 1) => { /* h in [0,1) → rgb 0..1 */
  const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5), f(3), f(1)];
};

/* klein deterministisch random */
FX.rng = (seed = 1) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
