/* Maakt de voorbeeldplaatjes voor de startpagina: node tools/thumbs.js  (eerst python3 build.py)
   Opent elke weergave in Chromium, wacht tot het beeld er staat en slaat een kleine JPEG op in src/thumbs.json. */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..');
const WAIT = { 'dubbele-slinger': 4500, slingerzwerm: 12000, 'magnetische-slinger': 9000, mandelbrot: 9000, buddhabrot: 10000, lyapunov: 14000, 'fractals-3d': 9000 };
/* instellingen die een mooier voorbeeld geven */
const STATE = { 'dubbele-slinger': { mode: 'img', img: 'wiel' }, slingerzwerm: { look: 'lint' } };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 625 }, deviceScaleFactor: 0.48 });
  await p.goto('file://' + path.join(root, 'dist', 'index.html') + '#start');
  await p.addStyleTag({ content: '#tools,#status,#side,#panel{display:none!important}#app{grid-template-columns:1fr!important}' });
  const ids = await p.evaluate(() => FX.modules.map(m => m.id));
  const out = {};
  for (const id of ids) {
    await p.evaluate(([id, st]) => { localStorage.removeItem('fx1:' + id); if (st) localStorage.setItem('fx1:' + id, JSON.stringify(st)); location.hash = id; }, [id, STATE[id]]);
    await p.waitForTimeout(WAIT[id] || 6000);
    const buf = await p.screenshot({ type: 'jpeg', quality: 60, clip: { x: 0, y: 0, width: 1000, height: 625 } });
    out[id] = 'data:image/jpeg;base64,' + buf.toString('base64');
    await p.evaluate(id => localStorage.removeItem('fx1:' + id), id);
    console.log(id, buf.length);
  }
  fs.writeFileSync(path.join(root, 'src', 'thumbs.json'), JSON.stringify(out));
  await b.close();
})();
