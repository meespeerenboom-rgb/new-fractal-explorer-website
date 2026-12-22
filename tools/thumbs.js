/* Maakt de voorbeeldplaatjes voor de startpagina en het menu (eerst python3 build.py):
     node tools/thumbs.js            alle plaatjes
     node tools/thumbs.js julia nova alleen deze
   Opent elke weergave in Chromium, wacht tot het beeld er staat en bewaart een kleine JPEG in src/thumbs.json. */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..'), file = path.join(root, 'src', 'thumbs.json');
const WAIT = { slingerzwerm: 12000, 'magnetische-slinger': 12000, mandelbrot: 9000, buddhabrot: 14000, lyapunov: 16000, 'fractals-3d': 10000, 'dubbele-slinger--ontstaan': 2500, 'chaosspel--stap': 14000, 'dubbele-slinger--sporen': 11000 };
const kaal = { card: false, axes: false, showPath: false, lens: false, contour: 'none', legend: false };
const STATE = { 'dubbele-slinger': kaal, chaosspel: { kind: 'ifs', handles: false } };
const SEEK = { 'dubbele-slinger': 4.6, 'dubbele-slinger--punten': 2.6, 'dubbele-slinger--chaos': 24 };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const url = 'file://' + path.join(root, 'dist', 'index.html'), out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  let ids = process.argv.slice(2);
  if (!ids.length) { const p = await b.newPage(); await p.goto(url + '#start'); ids = [...await p.evaluate(() => FX.modules.map(m => m.id)), 'dubbele-slinger--ontstaan', 'dubbele-slinger--sporen', 'dubbele-slinger--punten', 'dubbele-slinger--chaos', 'chaosspel--stap']; await p.close(); }
  await Promise.all([0, 1, 2].map(async () => {
    while (ids.length) {
      const id = ids.shift(), mod = id.split('--')[0], c = await b.newContext({ viewport: { width: 1000, height: 625 }, deviceScaleFactor: 0.48 }), p = await c.newPage();
      await p.addInitScript(([m, st]) => { if (st) localStorage.setItem('fx2:' + m, JSON.stringify(st)); }, [mod, STATE[mod]]);
      await p.goto(url + '#' + id);
      await p.addStyleTag({ content: '#top,#bar,#zoom,#panel,.pcard,#toast{display:none!important}#app{grid-template-columns:minmax(0,1fr)!important}' });
      if (SEEK[id]) await p.$eval('#b-seek', (e, v) => { e.max = 60; e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); document.querySelector('#b-play').click(); }, SEEK[id]);
      await p.waitForTimeout(WAIT[id] || (SEEK[id] ? 14000 : 7000));
      const buf = await p.screenshot({ type: 'jpeg', quality: 60 });
      out[id] = 'data:image/jpeg;base64,' + buf.toString('base64'); console.log(id, buf.length);
      await c.close();
    }
  }));
  fs.writeFileSync(file, JSON.stringify(out));
  await b.close();
})();
