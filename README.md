# Fractalverkenner

Een interactieve website om fractals en chaotische systemen te verkennen: de dubbele-slingerfractal, de slingerzwerm, de magnetische slinger, het bifurcatiediagram, de Lyapunov-fractal, vreemde attractoren, Mandelbrot met diepe zoom, Julia, Burning Ship, Newton, Nova, de Buddhabrot, IFS, L-systemen en 3D-fractals (Mandelbulb, Mandelbox, Menger-spons).

Alles draait in de browser met WebGL2. Er is geen server of installatie nodig.

## Bouwen

```bash
python3 build.py
```

Dit voegt `src/` samen tot één zelfstandig bestand, `dist/index.html`. Open dat bestand in een browser met WebGL2.

## Opbouw

- `src/index.html` en `src/style.css`: de pagina en de opmaak
- `src/core.js`: WebGL-hulpmiddelen, paletten, het instellingenpaneel (elke `head` is een tabblad) en pan/zoom
- `src/work.js`: rekenen in Web Workers (puntenwolken en de referentiebaan van de Mandelbrot), met een terugval op de pagina zelf
- `src/app.js`: startpagina, keuzemenu, tijdbalk, opslaan van instellingen en de animatielus. Adressen als `#dubbele-slinger--sporen` openen een kant-en-klare scène
- `src/m_*.js`: één bestand per groep fractals (`m_mandel.js` is de Mandelbrot met diepe zoom: perturbatie, BLA en BigInt-referentiebaan)
- `src/thumbs.json`: voorbeeldplaatjes voor de startpagina; maak ze opnieuw met `node tools/thumbs.js` (na `python3 build.py`, vereist Playwright met Chromium)

## Snelheid

- Een weergave kan `idle()` teruggeven. Is die waar, dan stopt de tekenlus tot er weer iets gebeurt.
- `FX.Pace` meet met een GPU-fence hoe lang tekenwerk duurt en past de grootte van het voorbeeld en de stroken aan.
- `FX.Cloud` laat Workers punten tellen en toont alleen het kant-en-klare beeld.
- `autoRes: true` verlaagt de resolutie als een weergave onder ongeveer 33 beelden per seconde blijft.
