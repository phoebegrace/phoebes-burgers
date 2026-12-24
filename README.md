# Phoebe's Burgers

A concept site for a fast-casual burger place in San Jose de Buenavista, Antique.
Build your own burger from ingredient pictures that stack, make it a combo, and place a pickup or delivery order (a demo: nothing is sent or paid).

- `docs/` is the website. Serve it with any web server, for example `python3 -m http.server -d docs`.
- Every ingredient is modelled and rendered from code in `render/burger.py` (Blender's Cycles engine, `pip install bpy`), each one alone on a transparent background from the same camera, so the page can pile them in any order.
  - `python render/burger.py raw layers 900 675 28`, then `hero 1280 720 40`, `combo 1280 720 40` and `sides 560 560 28`
  - `python3 render/assets.py raw docs` turns the renders into the site's pictures and `docs/data.js`
- Motion uses GSAP and ScrollTrigger, kept in `docs/vendor/` so the page loads nothing from other sites except its fonts.
- The site has two pages. `docs/index.html` is the home page (hero, the pulled-apart burger, a teaser for the builder, signatures, combos, the menu). `docs/build.html` is the burger builder, on a page of its own with the same top bar and order drawer.
- The builder: a rail of ingredient cards in groups (patties, cheese, greens, sauces, extras, then sides and drinks) with a count and a minus and plus on each. Drag a card onto the burger and it lands at the height you let go; drag a layer up or down to move it. A filling comes off with the minus on its card, the Take off button that shows on a layer when you point at it, tap it or tab to it, the remove button in the list, or by dragging it off the burger. It is written with Pointer Events so a mouse and a finger both work; a finger has to rest on a card for a moment before it drags, so swiping still scrolls.
- `docs/state.js` holds the menu and the one shared state (the burger in progress, the order and its details). It is saved to `localStorage` (one key, inside try/catch) so it survives moving between the two pages and a reload, and handed to the host through `window.claude.hot` on claude.ai. With neither, each page still works on its own, and a signature opened with "Tweak it" still travels in the link (`build.html#sunrise`). `docs/order.js` is the order drawer, used by both pages; `docs/home.js` and `docs/build.js` are the pages themselves.

The menu, prices, calories, hours, address and time slots are samples.

## Live preview

Once GitHub Pages is turned on for this repository (Settings, Pages, deploy from the `main` branch and the `/docs` folder), the site is served at https://phoebegrace.github.io/phoebes-burgers/
