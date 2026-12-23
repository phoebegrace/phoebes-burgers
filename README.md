# Phoebe's Burgers

A concept site for a fast-casual burger place in San Jose de Buenavista, Antique.
Build your own burger from ingredient pictures that stack, make it a combo, and place a pickup or delivery order (a demo: nothing is sent or paid).

- `docs/` is the website. Serve it with any web server, for example `python3 -m http.server -d docs`.
- Every ingredient is modelled and rendered from code in `render/burger.py` (Blender's Cycles engine, `pip install bpy`), each one alone on a transparent background from the same camera, so the page can pile them in any order.
  - `python render/burger.py raw layers 900 675 28`, then `hero 1280 720 40`, `combo 1280 720 40` and `sides 560 560 28`
  - `python3 render/assets.py raw docs` turns the renders into the site's pictures and `docs/data.js`
- Motion uses GSAP and ScrollTrigger, kept in `docs/vendor/` so the page loads nothing from other sites except its fonts.
- The builder is drag and drop, written with Pointer Events so a mouse and a finger both work: drag an ingredient onto the burger and it lands at the height you let go; drag a layer up or down to move it, or off the burger to take it out. A finger has to rest on an ingredient for a moment before it drags, so swiping still scrolls the page. Tapping, and the up, down and remove buttons in the list, do the same things for the keyboard.
- On claude.ai the page keeps what you built across the host's reloads through `window.claude.hot` (the burger, its name, the combo, the order and its details). Anywhere else that object is absent and the page simply starts fresh. Nothing is written to the browser's storage.

The menu, prices, calories, hours, address and time slots are samples.

## Live preview

Once GitHub Pages is turned on for this repository (Settings, Pages, deploy from the `main` branch and the `/docs` folder), the site is served at https://phoebegrace.github.io/phoebes-burgers/
