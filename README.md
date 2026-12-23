# Phoebe's Burgers

A concept site for a fast-casual burger place in San Jose de Buenavista, Antique.
Build your own burger from ingredient pictures that stack, make it a combo, and place a pickup or delivery order (a demo: nothing is sent or paid).

- `docs/` is the website. Serve it with any web server, for example `python3 -m http.server -d docs`.
- Every ingredient is modelled and rendered from code in `render/burger.py` (Blender's Cycles engine, `pip install bpy`), each one alone on a transparent background from the same camera, so the page can pile them in any order.
  - `python render/burger.py raw layers 900 675 28`, then `hero 1280 720 40`, `combo 1280 720 40` and `sides 560 560 28`
  - `python3 render/assets.py raw docs` turns the renders into the site's pictures and `docs/data.js`
- Motion uses GSAP and ScrollTrigger, kept in `docs/vendor/` so the page loads nothing from other sites except its fonts.

The menu, prices, calories, hours, address and time slots are samples.
