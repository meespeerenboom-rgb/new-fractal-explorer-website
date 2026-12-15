#!/usr/bin/env python3
"""Voegt de bronbestanden samen tot één zelfstandige dist/index.html."""
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
order = ['core.js', 'm_pendulum.js', 'm_magnet.js', 'm_chaosmaps.js', 'm_attractors.js', 'm_complex.js', 'm_3d.js', 'm_geometry.js', 'app.js']
js = '\n'.join((src / f).read_text() for f in order)
html = (src / 'index.html').read_text()
html = html.replace('/*CSS*/', (src / 'style.css').read_text()).replace('/*JS*/', js)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist' / 'index.html').write_text(html)
print('dist/index.html', len(html), 'bytes')
