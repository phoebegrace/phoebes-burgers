// Phoebe's Burgers. The burger is a stack of ingredient pictures, all rendered from the same camera,
// so any combination can be piled up by moving each picture up by the height of what is under it.
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const G = typeof gsap !== 'undefined' ? gsap : null, ST = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger : null;
if (G && ST) G.registerPlugin(ST);
const move = G && !calm;                                   // animate only when GSAP loaded and motion is welcome
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- the menu ---------- */
const BUN = { price: 45, cal: 230 };
const ING = {
  beef:    { name: 'Smashed beef patty', price: 95, cal: 260 },
  chicken: { name: 'Crispy chicken',     price: 85, cal: 240 },
  cheese:  { name: 'Cheddar',            price: 25, cal: 80 },
  bacon:   { name: 'Bacon',              price: 45, cal: 90 },
  egg:     { name: 'Fried egg',          price: 25, cal: 90 },
  lettuce: { name: 'Lettuce',            price: 10, cal: 5 },
  tomato:  { name: 'Tomato',             price: 15, cal: 10 },
  onion:   { name: 'Red onion',          price: 10, cal: 10 },
  pickles: { name: 'Pickles',            price: 15, cal: 5 },
  ketchup: { name: 'Ketchup',            price: 0,  cal: 20 },
  mustard: { name: 'Mustard',            price: 0,  cal: 10 },
  special: { name: 'Phoebe’s sauce',     price: 10, cal: 90 },
};
const GROUPS = [['Patties', ['beef', 'chicken']], ['Cheese and extras', ['cheese', 'bacon', 'egg']], ['Fresh', ['lettuce', 'tomato', 'onion', 'pickles']], ['Sauces', ['ketchup', 'mustard', 'special']]];
// layers are listed from the bottom bun up
const SIGS = [
  { id: 'classic', name: 'The Classic',    text: 'One smashed patty, cheddar and everything fresh.', layers: ['lettuce', 'tomato', 'beef', 'cheese', 'onion', 'pickles', 'ketchup', 'mustard'] },
  { id: 'double',  name: 'Double Trouble', text: 'Two patties, two slices of cheddar and our sauce.', layers: ['special', 'beef', 'cheese', 'beef', 'cheese', 'pickles', 'onion'] },
  { id: 'sunrise', name: 'Sunrise',        text: 'Beef, bacon and a fried egg. Breakfast, all day.',  layers: ['special', 'beef', 'cheese', 'bacon', 'egg'] },
  { id: 'chick',   name: 'Crispy Chick',   text: 'Crispy chicken with pickles and plenty of sauce.',  layers: ['special', 'lettuce', 'tomato', 'chicken', 'pickles'] },
  { id: 'kruhay',  name: 'Kruhay Stack',   text: 'The big one, named after Antique’s cheer.',         layers: ['special', 'lettuce', 'tomato', 'beef', 'cheese', 'bacon', 'egg', 'onion'] },
];
const SIDES = [{ id: 'fries', name: 'Fries', price: 65, cal: 320 }, { id: 'kamote', name: 'Kamote fries', price: 75, cal: 300 }];
const DRINKS = [{ id: 'soda', name: 'Calamansi soda', price: 55, cal: 120 }, { id: 'tea', name: 'Iced tea', price: 45, cal: 90 }, { id: 'cola', name: 'Cola', price: 45, cal: 140 }];
const SAVING = 30, DELIVERY = 49, TALLEST = 12;
const priceOf = layers => BUN.price + layers.reduce((s, id) => s + ING[id].price, 0);
const calOf = layers => BUN.cal + layers.reduce((s, id) => s + ING[id].cal, 0);
const listOf = layers => layers.slice().reverse().map(id => id === 'special' ? ING[id].name : ING[id].name.toLowerCase()).join(', ');

/* ---------- stacking the pictures ---------- */
// every picture is the same frame; a layer is lifted by the heights of the layers under it (as a share of the frame's width)
function sequence(layers, board = true) {
  let z = 0; return (board ? ['board'] : []).concat('bun_bottom', layers, 'bun_top').map(id => { const o = { id, off: z }; z += STACK.rise[id]; return o; });
}
function measure(seq, W, spread = 1) {                       // the part of the pile you can actually see
  const fh = W * .75, blankB = (1 - STACK.box[seq[0].id][3]) * fh, blankT = STACK.box[seq[seq.length - 1].id][1] * fh;
  return { blankB, h: fh + seq[seq.length - 1].off * W * spread - blankB - blankT };
}
function still(el, layers, W, board = false) {                // a small, fixed picture of a burger
  const seq = sequence(layers, board), m = measure(seq, W);
  el.classList.add('mini'); el.style.width = Math.round(W * (board ? .9 : .66)) + 'px'; el.style.height = Math.round(m.h) + 'px';
  el.innerHTML = `<div class="stack" style="width:${W}px;height:${m.h}px;transform:translateX(-50%)">` + seq.map((o, i) => `<img src="img/l/${o.id}.webp" alt="" loading="lazy" style="bottom:${-m.blankB}px;z-index:${i};transform:translateY(${-o.off * W}px)">`).join('') + '</div>';
}

/* ---------- the builder ---------- */
const hot = window.claude?.hot;                                // the host's way to carry state across its reloads (absent on a plain web server)
const keep = () => { try { hot?.snapshot?.(saved); } catch (e) {} };
const build = { layers: [], next: 1 };                         // layers: [{k, id}], bottom to top
const stage = $('#stage'), stackEl = $('#stack'), nodes = new Map();
const ids = () => build.layers.map(l => l.id);
const tally = { price: BUN.price };
const dnd = { on: null, hold: null, gap: null, from: null };  // what is being dragged, the layer lifted out of the pile, where the gap is, and where a let-go layer falls from
let geo = null;                                               // the pile's last measurements, for finding what is under the pointer
function place(im, y, glide) { if (!G) { im.style.transform = `translateY(${y}px)`; return; } glide && move ? G.to(im, { x: 0, y, scale: 1, rotation: 0, duration: .5, ease: 'back.out(2.2)', overwrite: 'auto' }) : G.set(im, { x: 0, y, scale: 1, rotation: 0 }); }
function drawBuild(dropKey) {
  const lay = build.layers.filter(l => l.k !== dnd.hold), from = dnd.from; dnd.from = null;   // a layer being dragged leaves its place in the pile
  const W = Math.min(640, stage.clientWidth / .9), seq = sequence(lay.map(l => l.id)), m = measure(sequence(ids()), W), fit = Math.min(1, (stage.clientHeight - 26) / m.h);
  stackEl.style.width = W + 'px'; stackEl.style.height = m.h + 'px'; stackEl.style.transform = `translateX(-50%) scale(${fit})`;
  const keys = ['board', 'heel', ...lay.map(l => 'k' + l.k), 'crown'], seen = new Set(keys); if (dnd.hold != null) seen.add('k' + dnd.hold);
  geo = { W, fit, blankB: m.blankB, fh: W * .75 };
  seq.forEach((o, i) => {
    const key = keys[i], y = -o.off * W - (dnd.gap != null && i >= dnd.gap + 2 ? W * .06 : 0); let im = nodes.get(key); const fresh = !im;   // everything above the gap lifts a little
    if (fresh) { im = new Image(); im.alt = ''; im.src = `img/l/${o.id}.webp`; nodes.set(key, im); stackEl.append(im); }
    if (from && from.key === key && move) {                       // let go of by hand: it falls from where it was held, and bounces
      const r = stage.getBoundingClientRect();
      G.set(im, { x: (from.x - r.left - r.width / 2) / fit, y: y + Math.min(-56, (from.y - screenY(o.id, o.off)) / fit), rotation: -5, scale: from.sc, opacity: 1 });
      G.to(im, { y, rotation: 0, duration: .6, ease: 'bounce.out', overwrite: true }); G.to(im, { x: 0, scale: 1, duration: .3, ease: 'power2.out' });
    } else if (fresh && key === dropKey && move) G.fromTo(im, { y: y - 300, opacity: 0, rotation: (Math.random() - .5) * 14 }, { y, opacity: 1, rotation: 0, duration: .7, ease: 'bounce.out' });   // tapped: it drops in from above and bounces
    else place(im, y, !fresh);
    im.style.zIndex = i; im.style.bottom = -m.blankB + 'px';
  });
  nodes.forEach((im, key) => { if (seen.has(key)) return; nodes.delete(key);
    if (move) G.to(im, { y: '-=110', x: 90, rotation: 16, opacity: 0, duration: .32, ease: 'power2.in', onComplete: () => im.remove() }); else im.remove(); });
}
function drawList() {
  const n = build.layers.length;
  $('#layerList').innerHTML = '<li class="fixed">Sesame bun, top</li>' + build.layers.slice().reverse().map((l, r) => { const i = n - 1 - r, g = ING[l.id];
    return `<li><span>${g.name}</span><em>${g.price ? '+' + peso(g.price) : 'free'}</em><button data-act="up" data-k="${l.k}" aria-label="Move ${g.name} up" ${i === n - 1 ? 'disabled' : ''}>↑</button><button data-act="down" data-k="${l.k}" aria-label="Move ${g.name} down" ${i === 0 ? 'disabled' : ''}>↓</button><button data-act="off" data-k="${l.k}" aria-label="Take off ${g.name}">×</button></li>`; }).join('') + '<li class="fixed">Bun, bottom</li>';
  const p = priceOf(ids());
  if (move) G.to(tally, { price: p, duration: .45, ease: 'power2.out', onUpdate: () => $('#price').textContent = peso(tally.price) }); else { tally.price = p; $('#price').textContent = peso(p); }
  $('#cals').textContent = `${calOf(ids())} kcal, roughly`; comboChoices(); keep();
}
const hint = t => { $('#buildHint').textContent = t; };
function addLayer(id, quiet, at) {                             // at: how many layers go under it; left out, it goes on top
  if (build.layers.length >= TALLEST) { hint('That is as tall as we can wrap it. Take a layer off first.'); return false; }
  const k = build.next++; build.layers.splice(at == null ? build.layers.length : Math.min(at, build.layers.length), 0, { k, id }); drawBuild('k' + k); drawList(); if (!quiet) hint(''); return true;
}
let run = 0;                                                  // which setBuild is the latest: an earlier one stops dropping layers
function setBuild(layers, name) {                             // replace the whole burger, one drop at a time
  const me = ++run, mine = combo.burger === 'build' && layers.length > 0;   // a combo set to your build stays on it
  build.layers = []; drawBuild(); drawList(); if (mine) combo.burger = 'build'; $('#burgerName').value = name || '';
  layers.forEach((id, i) => setTimeout(() => { if (me === run) addLayer(id, true); }, move ? 130 * i + 150 : 0));
}
$('#groups').innerHTML = GROUPS.map(([g, list]) => `<div class="group"><h3>${g}</h3><div class="ings">` + list.map(id => `<button class="ing" data-add="${id}"><img src="img/t/${id}.webp" alt="" loading="lazy" width="54" height="44" draggable="false"><span>${ING[id].name}<small>${ING[id].price ? '+' + peso(ING[id].price) : 'free'}, ${ING[id].cal} kcal</small></span></button>`).join('') + '</div></div>').join('');
$('#groups').addEventListener('click', e => { if (performance.now() < mute) { mute = 0; return; } const b = e.target.closest('[data-add]'); if (b) addLayer(b.dataset.add); });

/* ---------- dragging: ingredients onto the burger, and layers up, down or off it ---------- */
// A mouse drags at once. A finger must rest for a moment first, so that an ordinary swipe still scrolls the page.
const HOLD = 240, SLOP = 7; let cand = null, mute = 0, lit = null;                  // mute: until when a click on the list is the tail of a drag, not a tap
const midFrac = id => (STACK.box[id][1] + STACK.box[id][3]) / 2;                    // where an ingredient sits in its picture, top to bottom
const screenY = (id, off) => stage.getBoundingClientRect().bottom - 14 - geo.fit * (off * geo.W - geo.blankB + geo.fh * (1 - midFrac(id)));
function slotAt(y) {                                                                 // how many layers lie below this height
  const lay = build.layers.filter(l => l.k !== dnd.hold), seq = sequence(lay.map(l => l.id)); return lay.filter((l, i) => screenY(l.id, seq[i + 2].off) > y).length; }
function layerAt(x, y) {                                                             // the layer under the pointer, if it is one you may move
  if (!geo || !build.layers.length) return null; const r = stage.getBoundingClientRect(), seq = sequence(ids());
  if (Math.abs(x - (r.left + r.width / 2)) > geo.fit * geo.W * .36) return null;
  let best = -1, near = 1e9; seq.forEach((o, i) => { const d = Math.abs(screenY(o.id, o.off) + geo.fit * geo.fh * .04 - y); if (d < near) { near = d; best = i; } });
  return best >= 2 && best < seq.length - 1 && near < 46 * Math.max(.6, geo.fit) ? build.layers[best - 2] : null; }
function glow(key) {                                                                 // under a mouse, the layer you could pick up lifts a little
  if (key === lit) return; nodes.get(lit)?.classList.remove('hot'); lit = key; nodes.get(key)?.classList.add('hot'); stage.style.cursor = key ? 'grab' : ''; }
function press(e, what) {
  if (e.button > 0 || dnd.on) return; mute = 0; clearTimeout(cand?.timer);
  cand = { ...what, x: e.clientX, y: e.clientY, pid: e.pointerId, touch: e.pointerType !== 'mouse', el: e.currentTarget };
  if (cand.touch) cand.timer = setTimeout(() => cand && begin(cand.x, cand.y), HOLD); }
function begin(x, y) {
  const c = cand; cand = null; clearTimeout(c.timer); mute = Infinity; dnd.on = c; glow(null);
  c.lift = c.touch ? 44 : 0;                                                         // under a finger the ingredient floats a little higher, where it can be seen
  try { c.el.setPointerCapture(c.pid); } catch (err) {}                              // so that letting go outside the page still ends the drag
  // a copy that follows the pointer, as big as it is on the burger (within reason). Its frame is the small picture's: the ingredient and a 14px margin of the 900 x 675 render
  const b = STACK.box[c.id], x0 = Math.max(0, b[0] - 14 / 900), y0 = Math.max(0, b[1] - 14 / 675), w = Math.min(1, b[2] + 14 / 900) - x0, h = Math.min(1, b[3] + 14 / 675) - y0;
  const F0 = geo.W * geo.fit, F = F0 * Math.max(84, Math.min(340, w * F0)) / (w * F0), pic = new Image(); c.sc = F / F0;
  c.ghost = document.createElement('div'); c.ghost.className = 'drag-ghost'; c.ghost.style.cssText = `width:${w * F}px;height:${h * F * .75}px;background:url(img/t/${c.id}.webp) 0 0/100% 100% no-repeat`;
  const sharp = () => { c.ghost.style.background = `url(img/l/${c.id}.webp) ${-x0 * F}px ${-y0 * F * .75}px/${F}px auto no-repeat`; };     // the full picture is sharper, once it is here
  pic.src = `img/l/${c.id}.webp`; if (pic.complete) sharp(); else pic.onload = sharp; document.body.append(c.ghost);
  document.body.classList.add('dragging'); stage.classList.add('drop');
  if (c.kind === 'move') { c.im = nodes.get('k' + c.k); if (c.im) c.im.style.visibility = 'hidden'; dnd.hold = c.k; document.body.classList.add('lifting'); }
  track(x, y); }
function track(x, y) {
  const c = dnd.on, r = stage.getBoundingClientRect(); c.px = x; c.py = y - c.lift; if (Math.hypot(x - c.x, y - c.y) > SLOP) c.moved = true;
  const pill = c.kind === 'move' ? $('.bin').getBoundingClientRect() : null, onPill = !!pill && c.px > pill.left && c.px < pill.right && c.py > pill.top && c.py < pill.bottom;   // the take-it-off pill may lie over the burger
  const inside = !onPill && c.px > r.left - 8 && c.px < r.right + 8 && c.py > r.top - 40 && c.py < r.bottom + 24, off = c.kind === 'move' && !inside, full = c.kind === 'new' && build.layers.length >= TALLEST;
  c.inside = inside; c.ghost.style.transform = `translate(${c.px}px,${c.py}px) translate(-50%,-50%) rotate(-5deg)`;
  stage.classList.toggle('over', inside && !full); stage.classList.toggle('away', off); document.body.classList.toggle('away', off);
  $('#cue').textContent = full ? 'No room. Take a layer off first' : c.kind === 'new' ? (inside ? 'Let go to drop it in' : 'Drop it on the burger') : inside ? 'Up or down to move it' : 'Let go to take it off';
  const gap = inside && !full ? slotAt(c.py) : null; if (gap !== dnd.gap) { dnd.gap = gap; drawBuild(); } }
function finish(dropped) {
  const c = dnd.on, at = dnd.gap; if (!c) return; dnd.on = null; dnd.gap = null; dnd.hold = null; let poof = false;
  document.body.classList.remove('dragging', 'lifting', 'away'); stage.classList.remove('drop', 'over', 'away');
  try { c.el.releasePointerCapture(c.pid); } catch (err) {}
  if (c.kind === 'new') {
    if (dropped && !c.moved) addLayer(c.id);                                         // held and let go without moving: that was a tap
    else if (dropped && c.inside) { dnd.from = { key: 'k' + build.next, x: c.px, y: c.py, sc: c.sc }; if (!addLayer(c.id, false, at)) { dnd.from = null; drawBuild(); } }
    else drawBuild();
  } else {
    const i = build.layers.findIndex(l => l.k === c.k); if (c.im) c.im.style.visibility = '';
    if (i < 0) { nodes.delete('k' + c.k); c.im?.remove(); }                           // the burger was changed under the drag
    else if (dropped && c.moved && !c.inside) { build.layers.splice(i, 1); nodes.delete('k' + c.k); c.im?.remove(); poof = move; hint(`${ING[c.id].name} is off the burger.`); }   // dragged off the burger: it goes
    else if (dropped && c.moved && at != null) { const [l] = build.layers.splice(i, 1); build.layers.splice(Math.min(at, build.layers.length), 0, l); dnd.from = { key: 'k' + c.k, x: c.px, y: c.py, sc: c.sc }; hint(''); }
    drawBuild(); drawList();
  }
  if (poof) { c.ghost.classList.add('gone'); setTimeout(() => c.ghost.remove(), 220); } else c.ghost.remove(); }
const letGo = () => { clearTimeout(cand?.timer); cand = null; if (mute === Infinity) mute = performance.now() + 450; };
addEventListener('pointermove', e => {
  if (dnd.on) { if (e.pointerId !== dnd.on.pid) return; if (!dnd.on.touch && !e.buttons) { finish(false); letGo(); return; }    // the button was let go where we could not see it
    track(e.clientX, e.clientY); return; }
  if (!cand || e.pointerId !== cand.pid || Math.hypot(e.clientX - cand.x, e.clientY - cand.y) <= SLOP) return;
  if (cand.touch) { clearTimeout(cand.timer); cand = null; } else begin(e.clientX, e.clientY); });      // a finger that moves before the hold is scrolling
addEventListener('pointerup', e => { if (dnd.on) { if (e.pointerId !== dnd.on.pid) return; finish(true); } letGo(); });
addEventListener('pointercancel', e => { if (dnd.on) { if (e.pointerId !== dnd.on.pid) return; finish(false); } letGo(); });
addEventListener('blur', () => { finish(false); letGo(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && dnd.on) finish(false); });
$('#groups').addEventListener('pointerdown', e => { const b = e.target.closest('[data-add]'); if (b) press(e, { kind: 'new', id: b.dataset.add }); });
stage.addEventListener('pointerdown', e => { const l = layerAt(e.clientX, e.clientY); if (l) press(e, { kind: 'move', k: l.k, id: l.id }); });
stage.addEventListener('pointermove', e => { if (!dnd.on && e.pointerType === 'mouse') { const l = layerAt(e.clientX, e.clientY); glow(l ? 'k' + l.k : null); } });
stage.addEventListener('pointerleave', () => glow(null));
for (const el of [$('#groups'), stage]) {
  el.addEventListener('touchmove', e => { if (dnd.on) e.preventDefault(); }, { passive: false });      // while dragging, the page must not scroll
  el.addEventListener('dragstart', e => e.preventDefault()); el.addEventListener('contextmenu', e => { if (dnd.on || cand) e.preventDefault(); }); }
$('#layerList').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return;
  const i = build.layers.findIndex(l => l.k === +b.dataset.k), act = b.dataset.act; if (i < 0) return;
  if (act === 'off') build.layers.splice(i, 1);
  else { const j = act === 'up' ? i + 1 : i - 1; if (j < 0 || j >= build.layers.length) return; [build.layers[i], build.layers[j]] = [build.layers[j], build.layers[i]]; }
  drawBuild(); drawList(); hint('');
  const again = $(`#layerList [data-act="${act}"][data-k="${b.dataset.k}"]`); (again && !again.disabled ? again : $('#layerList button:not([disabled])') || $('#surprise')).focus();
});
const NAMES = ['The Midnight Kruhay', 'Plaza Special', 'The Tall Order', 'Sunday Driver', 'The Sibalom', 'Big Madja-as', 'The Late Bus', 'Double Dare'];
$('#surprise').onclick = () => {
  const pick = a => a[Math.floor(Math.random() * a.length)], maybe = (p, id) => Math.random() < p ? [id] : [];
  const patty = pick(['beef', 'beef', 'chicken']), fresh = ['lettuce', 'tomato', 'onion', 'pickles'].filter(() => Math.random() < .6);
  const layers = [pick(['special', 'ketchup', 'mustard']), ...fresh.slice(0, 2), patty, ...maybe(.8, 'cheese'), ...(Math.random() < .3 ? [patty, 'cheese'] : []), ...maybe(.45, 'bacon'), ...maybe(.35, 'egg'), ...fresh.slice(2), ...maybe(.4, pick(['ketchup', 'mustard']))];
  setBuild(layers, pick(NAMES)); hint('');
};
$('#reset').onclick = () => { setBuild([], ''); hint(''); };
const burgerName = () => $('#burgerName').value.trim() || 'Your burger';
$('#addBurger').onclick = () => { if (!build.layers.length) return hint('Add at least one layer first.');
  add({ type: 'burger', name: burgerName(), layers: ids(), price: priceOf(ids()), cal: calOf(ids()) }); hint(`${burgerName()} is in your order.`); };
$('#toCombo').onclick = () => { if (!build.layers.length) return hint('Add at least one layer first.'); combo.burger = 'build'; comboChoices(); $('#combo').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
$('#burgerName').addEventListener('input', () => { comboChoices(); keep(); });

/* ---------- signatures ---------- */
$('#sigRow').innerHTML = SIGS.map(s => `<article class="sig-card"><div data-mini="${s.id}"></div><h3>${s.name}</h3><p>${s.text}</p><p class="price">${peso(priceOf(s.layers))}</p><div class="row"><button class="btn red" data-order="${s.id}" aria-label="Add ${s.name} to your order">Order it</button><button class="btn ghost" data-tweak="${s.id}" aria-label="Load ${s.name} into the builder">Tweak it</button></div></article>`).join('');
const paintMinis = () => $$('[data-mini]').forEach(el => still(el, SIGS.find(s => s.id === el.dataset.mini).layers, 250));
$('#sigRow').addEventListener('click', e => {
  const o = e.target.closest('[data-order]'), t = e.target.closest('[data-tweak]');
  if (o) { const s = SIGS.find(x => x.id === o.dataset.order); add({ type: 'burger', name: s.name, layers: s.layers, price: priceOf(s.layers), cal: calOf(s.layers) }); }
  if (t) { const s = SIGS.find(x => x.id === t.dataset.tweak); $('#build').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); setTimeout(() => { setBuild(s.layers, s.name); hint(`${s.name} is loaded. Change anything you like.`); }, calm ? 0 : 500); }
});

/* ---------- combos ---------- */
const combo = { burger: 'classic', side: 'fries', drink: 'soda' };
const comboBurger = () => combo.burger === 'build' ? { name: burgerName(), layers: ids() } : SIGS.find(s => s.id === combo.burger);
function comboChoices() {
  const mine = build.layers.length ? `<button class="choice" data-c="burger" data-v="build" aria-pressed="${combo.burger === 'build'}"><span>${esc(burgerName())} (your build)</span><em>${peso(priceOf(ids()))}</em></button>` : '';
  if (!build.layers.length && combo.burger === 'build') combo.burger = 'classic';
  $('#comboBurger').innerHTML = mine + SIGS.map(s => `<button class="choice" data-c="burger" data-v="${s.id}" aria-pressed="${combo.burger === s.id}"><span>${s.name}</span><em>${peso(priceOf(s.layers))}</em></button>`).join('');
  const pics = (list, kind) => list.map(x => `<button class="choice" data-c="${kind}" data-v="${x.id}" aria-pressed="${combo[kind] === x.id}"><img src="img/s/${x.id}.webp" alt="" loading="lazy"><span>${x.name}</span><em>${peso(x.price)}</em></button>`).join('');
  $('#comboSide').innerHTML = pics(SIDES, 'side'); $('#comboDrink').innerHTML = pics(DRINKS, 'drink');
  const b = comboBurger(), s = SIDES.find(x => x.id === combo.side), d = DRINKS.find(x => x.id === combo.drink), full = priceOf(b.layers) + s.price + d.price;
  $('#comboLine').textContent = `${b.name}, ${s.name.toLowerCase()} and ${d.name.toLowerCase()}.`;
  $('#comboPrice').innerHTML = `${peso(full - SAVING)}<s>${peso(full)}</s>`;
  $('#comboPic').innerHTML = `<div id="comboMini"></div><img src="img/s/${s.id}.webp" alt=""><img src="img/s/${d.id}.webp" alt="">`; still($('#comboMini'), b.layers, 190);
}
$('#combo').addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (!c) return; combo[c.dataset.c] = c.dataset.v; comboChoices(); keep(); $(`[data-c="${c.dataset.c}"][data-v="${c.dataset.v}"]`)?.focus(); });
$('#addCombo').onclick = () => { const b = comboBurger(), s = SIDES.find(x => x.id === combo.side), d = DRINKS.find(x => x.id === combo.drink);
  add({ type: 'combo', name: `${b.name} combo`, layers: b.layers.slice(), side: s.id, drink: d.id, note: `${s.name} and ${d.name.toLowerCase()}`, price: priceOf(b.layers) + s.price + d.price - SAVING, cal: calOf(b.layers) + s.cal + d.cal }); };
$('#saving').textContent = peso(SAVING);

/* ---------- the whole menu ---------- */
$('#menuCols').innerHTML = `<div><h3>Signature burgers</h3><ul>${SIGS.map(s => `<li><span>${s.name}<small>${listOf(s.layers)}</small></span><span class="r"><b>${peso(priceOf(s.layers))}</b><button class="add" data-order="${s.id}" aria-label="Add ${s.name} to your order">+</button></span></li>`).join('')}</ul></div>
<div><h3>Build your own</h3><ul><li><span>Sesame bun<small>every burger starts here</small></span><b>${peso(BUN.price)}</b></li>${Object.values(ING).map(g => `<li><span>${g.name}</span><b>${g.price ? '+' + peso(g.price) : 'free'}</b></li>`).join('')}</ul></div>
<div><h3>Sides and drinks</h3><ul>${SIDES.concat(DRINKS).map(x => `<li><span>${x.name}</span><span class="r"><b>${peso(x.price)}</b><button class="add" data-item="${x.id}" aria-label="Add ${x.name} to your order">+</button></span></li>`).join('')}<li><span>Any burger, side and drink<small>the combo saving</small></span><b>−${peso(SAVING)}</b></li></ul></div>`;
$('#menuCols').addEventListener('click', e => {
  const o = e.target.closest('[data-order]'), it = e.target.closest('[data-item]');
  if (o) { const s = SIGS.find(x => x.id === o.dataset.order); add({ type: 'burger', name: s.name, layers: s.layers, price: priceOf(s.layers), cal: calOf(s.layers) }); }
  if (it) { const x = SIDES.concat(DRINKS).find(y => y.id === it.dataset.item); add({ type: 'item', name: x.name, pic: x.id, price: x.price, cal: x.cal }); }
});

/* ---------- hours, in Manila time ---------- */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], OPENS = 10, closes = d => d === 5 || d === 6 ? 23 : 22;
const clock = t => { const h = Math.floor(t / 60), m = t % 60; return `${(h + 11) % 12 + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
function manila() {
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour12: false, weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).forEach(x => p[x.type] = x.value);
  return { dow: DAYS.indexOf(p.weekday), mins: (+p.hour % 24) * 60 + +p.minute, date: `${p.year}-${p.month}-${p.day}` };
}
function openNow() { const n = manila(), on = n.mins >= OPENS * 60 && n.mins < closes(n.dow) * 60, el = $('#openNow');
  el.classList.toggle('on', on); el.textContent = on ? `Open now until ${clock(closes(n.dow) * 60)}` : `Closed now. Opens at ${clock(OPENS * 60)}`;
  $('#hours').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${d === n.dow ? 'today' : ''}"><dt>${DAYS[d]}${d === n.dow ? ', today' : ''}</dt><dd>${clock(OPENS * 60)} to ${clock(closes(d) * 60)}</dd></div>`).join(''); }
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function slots() {                                             // the next pickup times; some are already full (sample)
  const n = manila(); let t = Math.ceil((n.mins + 20) / 15) * 15, dow = n.dow, day = 'Today';
  if (t < OPENS * 60 + 15) t = OPENS * 60 + 15;
  if (t > closes(dow) * 60 - 15) { dow = (dow + 1) % 7; day = 'Tomorrow'; t = OPENS * 60 + 15; }
  const out = []; for (; t <= closes(dow) * 60 - 15 && out.length < 12; t += 15) out.push({ id: day + ' ' + clock(t), label: clock(t), full: hash(n.date + day + t) % 4 === 0 });
  if (out.length && out.every(s => s.full)) out[out.length - 1].full = false;   // never a day with every time taken
  return { day, out };
}

/* ---------- the order ---------- */
const cart = [], order = { mode: 'pickup', slot: '', name: '', phone: '', address: '', done: null };
const keyOf = it => [it.type, it.name, (it.layers || []).join('.'), it.side, it.drink, it.pic].join('|');
const count = () => cart.reduce((s, it) => s + it.qty, 0), subtotal = () => cart.reduce((s, it) => s + it.qty * it.price, 0);
function add(it) {
  const same = cart.find(x => keyOf(x) === keyOf(it)); same ? same.qty++ : cart.push({ ...it, qty: 1 }); order.done = null; badge(true);
  if (!$('#drawer').hidden) drawOrder();
}
function badge(pop) {
  const n = count(); $('#cartCount').textContent = n; $('#stickyText').textContent = n ? `${n} ${n === 1 ? 'item' : 'items'}, ${peso(subtotal())}` : 'Your order is empty';
  if (pop && move) G.fromTo('#cartCount', { scale: 1.6 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.4)' });
  keep();
}
function drawOrder(focusSel) {
  const body = $('#drawerBody');
  if (order.done) {
    body.innerHTML = `<div class="ticket"><p>Thank you, ${esc(order.done.name)}.</p><p class="big">Order ${order.done.no}</p><pre id="ticketText">${esc(order.done.text)}</pre><div class="row"><button class="btn red small" id="copyOrder">Copy order</button><button class="btn ghost dark small" id="newOrder">Start a new order</button></div><p>Pay at the counter or when it arrives. This is a demo, so nothing was sent or charged.</p></div>`;
    $('#copyOrder').onclick = async () => { const b = $('#copyOrder'); try { await navigator.clipboard.writeText(order.done.text); b.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#ticketText')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy it'; } };
    $('#newOrder').onclick = () => { order.done = null; order.slot = ''; drawOrder('#goBuild'); };
    body.scrollTop = 0; if (focusSel) body.querySelector(focusSel)?.focus({ preventScroll: true });   // start at the thank-you line, even when the button is below the fold
    return;
  }
  if (!cart.length) { body.innerHTML = '<div class="empty"><p>Nothing here yet. Build a burger or pick a signature.</p><button class="btn red" id="goBuild">Build a burger</button></div>'; $('#goBuild').onclick = () => { closeDrawer(); $('#build').scrollIntoView(); }; if (focusSel) body.querySelector(focusSel)?.focus(); return; }
  const sl = slots(), fee = order.mode === 'delivery' ? DELIVERY : 0;
  if (!sl.out.some(s => s.id === order.slot && !s.full)) order.slot = '';
  body.innerHTML = cart.map((it, i) => `<div class="item"><div class="pic" data-pic="${i}"></div><div><h4>${esc(it.name)}</h4><p>${it.type === 'item' ? '' : esc(listOf(it.layers))}${it.note ? '. With ' + esc(it.note.toLowerCase()) : ''}</p><p><b>${peso(it.price * it.qty)}</b></p></div>
    <div class="qty"><button data-q="-1" data-i="${i}" aria-label="One fewer ${esc(it.name)}">−</button><b>${it.qty}</b><button data-q="1" data-i="${i}" aria-label="One more ${esc(it.name)}">+</button></div></div>`).join('') +
    `<h3>Pickup or delivery</h3><div class="seg"><button data-mode="pickup" aria-pressed="${order.mode === 'pickup'}">Pickup</button><button data-mode="delivery" aria-pressed="${order.mode === 'delivery'}">Delivery</button></div>
    ${order.mode === 'delivery' ? `<label class="field">Delivery address in San Jose de Buenavista<input id="oAddress" autocomplete="street-address" value="${esc(order.address)}"></label>` : ''}
    <h3>${order.mode === 'pickup' ? 'Pick it up' : 'Deliver it'} ${sl.day.toLowerCase()} at</h3><div class="slots">${sl.out.map(s => `<button data-slot="${s.id}" aria-pressed="${order.slot === s.id}" ${s.full ? 'disabled aria-label="' + s.label + ', full"' : ''}>${s.label}</button>`).join('') || '<p>No more times today.</p>'}</div>
    <label class="field">Your name<input id="oName" autocomplete="name" value="${esc(order.name)}"></label>
    <label class="field">Mobile number<input id="oPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0917 123 4567" value="${esc(order.phone)}"></label>
    <div class="sum"><div><span>Food and drinks</span><span>${peso(subtotal())}</span></div>${fee ? `<div><span>Delivery</span><span>${peso(fee)}</span></div>` : ''}<div class="total"><span>Total</span><span>${peso(subtotal() + fee)}</span></div></div>
    <p class="err" id="oErr" role="alert"></p><button class="btn red" id="placeOrder">Place order, ${peso(subtotal() + fee)}</button>`;
  cart.forEach((it, i) => { const el = body.querySelector(`[data-pic="${i}"]`); if (it.type === 'item') el.innerHTML = `<img src="img/s/${it.pic}.webp" alt="">`; else still(el, it.layers, 92); });
  if (focusSel) body.querySelector(focusSel)?.focus();
}
$('#drawerBody').addEventListener('input', e => { const m = { oName: 'name', oPhone: 'phone', oAddress: 'address' }[e.target.id]; if (m) { order[m] = e.target.value; keep(); } });
$('#drawerBody').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), md = e.target.closest('[data-mode]'), sl = e.target.closest('[data-slot]');
  if (q) { const i = +q.dataset.i, it = cart[i]; it.qty += +q.dataset.q; if (it.qty < 1) cart.splice(i, 1); badge(); drawOrder(it.qty > 0 ? `[data-q="${q.dataset.q}"][data-i="${i}"]` : '.qty button, #goBuild'); }
  if (md) { order.mode = md.dataset.mode; drawOrder(`[data-mode="${order.mode}"]`); keep(); }
  if (sl) { order.slot = sl.dataset.slot; drawOrder(`[data-slot="${order.slot}"]`); keep(); }
  if (e.target.id === 'placeOrder') placeOrder();
});
let heldEnter = false;                                                                        // Enter in a field places the order, like the button
$('#drawerBody').addEventListener('keydown', e => { if (e.key !== 'Enter') return;
  if (e.repeat) { if (heldEnter) e.preventDefault(); return; }                                // a held key must not press whatever the order moved focus to
  if (!e.isComposing && e.target.matches('input')) { e.preventDefault(); heldEnter = true; placeOrder(); } });
addEventListener('keyup', e => { if (e.key === 'Enter') heldEnter = false; });
addEventListener('blur', () => { heldEnter = false; });
function placeOrder() {
  const fail = (msg, sel) => { const er = $('#oErr'), el = sel && $(sel); el?.closest('.field, .slots')?.after(er); er.textContent = msg;   // the message goes under the field it is about, so both are in view together
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } er.scrollIntoView({ block: 'nearest' }); };
  $$('#drawerBody [aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  if (order.mode === 'delivery' && order.address.trim().length < 6) return fail('Tell us where to deliver it.', '#oAddress');
  if (!order.slot) return fail('Choose a time.', '.slots button:not([disabled])');
  if (order.name.trim().length < 2) return fail('Tell us your name, so we can call it out.', '#oName');
  if (!/^(\+63|0)9\d{9}$/.test(order.phone.replace(/[\s-]/g, ''))) return fail('Enter a mobile number like 0917 123 4567.', '#oPhone');
  const fee = order.mode === 'delivery' ? DELIVERY : 0, no = 'PB-' + String(hash(order.name + order.slot + count()) % 9000 + 1000);
  const lines = cart.map(it => `${it.qty} x ${it.name}${it.type === 'item' ? '' : ' (' + listOf(it.layers) + ')'}${it.note ? ' with ' + it.note.toLowerCase() : ''}, ${peso(it.price * it.qty)}`);
  const text = [`Phoebe's Burgers, order ${no}`, ...lines, fee ? `Delivery, ${peso(fee)}` : null, `Total: ${peso(subtotal() + fee)}`, order.mode === 'pickup' ? `Pickup: ${order.slot.toLowerCase()}` : `Delivery: ${order.slot.toLowerCase()}\nAddress: ${order.address.trim()}`, `Name: ${order.name.trim()}, ${order.phone.trim()}`].filter(Boolean).join('\n');
  order.done = { no, name: order.name.trim().split(' ')[0], text }; cart.length = 0; badge(); drawOrder('#copyOrder');
}
let opener = null;
function openDrawer() { opener = document.activeElement; $('#scrim').hidden = false; $('#drawer').hidden = false; drawOrder(); document.body.style.overflow = 'hidden';
  if (move) G.fromTo('#drawer', { xPercent: 100 }, { xPercent: 0, duration: .4, ease: 'power3.out' }); $('#closeDrawer').focus(); }
function closeDrawer() { $('#scrim').hidden = true; $('#drawer').hidden = true; document.body.style.overflow = ''; opener?.focus?.(); }
$('#cartBtn').onclick = $('#stickyBtn').onclick = openDrawer; $('#closeDrawer').onclick = $('#scrim').onclick = closeDrawer;
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#drawer').hidden) closeDrawer(); });
$('#drawer').addEventListener('keydown', e => { if (e.key !== 'Tab') return;                     // keep the keyboard inside the open order
  const f = $$('#drawer button:not([disabled]), #drawer input, #drawer a[href]'); if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } });

/* ---------- questions ---------- */
$('#faq').innerHTML = [
  ['How long does an order take?', 'About fifteen minutes from the time you choose. We start cooking so it is hot when you arrive.'],
  ['Where do you deliver?', 'Anywhere in the town proper of San Jose de Buenavista, for a flat fee. Farther out, choose pickup.'],
  ['How do I pay?', 'At the counter when you pick up, or to the rider on delivery. This page takes no payment.'],
  ['What about allergies?', 'Our kitchen handles wheat, egg, milk, soy and sesame. Build your burger without what you avoid, and tell us at the counter.'],
  ['Are the calories exact?', 'No. They are rough figures to help you compare, and a burger varies a little every time.'],
  ['Can I order for a crowd?', 'Yes. For more than ten burgers, order an hour ahead so everything leaves the grill together.'],
].map(q => `<details><summary>${q[0]}</summary><p>${q[1]}</p></details>`).join('');

/* ---------- the burger that pulls apart as you scroll ---------- */
const KRUHAY = SIGS.find(s => s.id === 'kruhay').layers, SPREAD = 2.7; let apart = null;
$('#xList').innerHTML = ['bun_top', ...KRUHAY.slice().reverse(), 'bun_bottom'].map(id => `<li data-x="${id}"><b>${id === 'bun_top' ? 'Sesame bun' : id === 'bun_bottom' ? 'Toasted bun' : ING[id].name}</b><em>${{ bun_top: 'baked every morning', bun_bottom: 'toasted on the grill', onion: 'sliced thin', egg: 'fried sunny side up', bacon: 'crisp', cheese: 'melted over the patty', beef: 'smashed on a hot plate', tomato: 'cut to order', lettuce: 'cold and crisp', special: 'made in house' }[id] || ''}</em></li>`).join('');
function anatomy() {
  const el = $('#xStage'), seq = sequence(KRUHAY), unit = measure(seq, 1, move ? SPREAD : 1).h, W = Math.min(el.clientWidth / .9, 660, el.clientHeight / unit), m = measure(seq, W);
  if (apart) { apart.scrollTrigger?.kill(); apart.kill(); apart = null; }
  el.innerHTML = `<div class="stack" style="width:${W}px;height:${m.h}px;transform:translateX(-50%)">` + seq.map((o, i) => `<img src="img/l/${o.id}.webp" alt="" data-x="${o.id}" style="bottom:${-m.blankB}px;z-index:${i}">`).join('') + '</div>';
  const ims = [...el.querySelectorAll('img')], rows = $$('#xList li');
  ims.forEach((im, i) => place(im, -seq[i].off * W, false));
  if (!move || !ST) { rows.forEach(r => r.classList.add('on')); return; }
  apart = G.timeline({ scrollTrigger: { trigger: '#anatomy', start: 'top top', end: '+=140%', scrub: .6, pin: true, anticipatePin: 1,
    onUpdate: self => { const lit = Math.round(self.progress * 1.25 * rows.length); rows.forEach((r, i) => r.classList.toggle('on', rows.length - 1 - i < lit)); } } });
  ims.forEach((im, i) => apart.to(im, { y: -seq[i].off * W * SPREAD, rotation: i % 2 ? 2.5 : -2.5, ease: 'power2.inOut', duration: 1 }, 0));
}

$('#bandIn').innerHTML = Array(3).fill(['Smashed to order', 'Toasted buns', 'Real cheddar', 'Hot in fifteen minutes', 'Kruhay']).flat().map(t => `<span>${t}</span>`).join('');

/* ---------- motion for the rest of the page ---------- */
function motion() {
  if (!move) return;
  G.from('.hero h1 span', { yPercent: 110, opacity: 0, duration: .9, stagger: .12, ease: 'power4.out', delay: .15 });
  G.from('.hero .open, .hero .sub, .hero .row', { y: 26, opacity: 0, duration: .7, stagger: .1, ease: 'power3.out', delay: .5 });
  if (!ST) return;
  G.to('.hero>img', { yPercent: 7, scale: 1.07, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  G.fromTo('#bandIn', { xPercent: -4 }, { xPercent: -34, ease: 'none', scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'bottom top', scrub: .5 } });
  G.fromTo('.combo-shot img', { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.combo-shot', start: 'top bottom', end: 'bottom 30%', scrub: .5 } });
  const pop = '.build h2, .build .lede, .group, .sig h2, .sig .lede, .sig-card, .combo h2, .combo .lede, .combo-shot, .combo-grid>*, .menu h2, .menu-cols>div, .find h2, .find .lede, .hours, .find h3, #faq';
  G.set(pop, { opacity: 0, y: 34 });
  ST.batch(pop, { start: 'top 88%', once: true, onEnter: els => G.to(els, { opacity: 1, y: 0, duration: .7, stagger: .08, ease: 'power3.out', overwrite: true }) });
}

/* ---------- start ---------- */
addEventListener('scroll', () => $('#bar').classList.toggle('solid', scrollY > 40), { passive: true });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { drawBuild(); anatomy(); ST?.refresh(); }, 200); });
openNow(); setInterval(openNow, 60000); badge(); paintMinis(); comboChoices(); drawList(); drawBuild(); anatomy(); motion();

/* ---------- keeping what you built when the host reloads the page ---------- */
function saved() {                                             // everything worth keeping, as plain data
  return { v: 1, layers: ids(), name: $('#burgerName').value, combo: { ...combo }, mode: order.mode, slot: order.slot, who: order.name, phone: order.phone, address: order.address,
    cart: cart.map(it => ({ type: it.type, name: it.name, layers: it.layers || null, side: it.side || null, drink: it.drink || null, pic: it.pic || null, qty: it.qty })) };
}
function restore(d) {                                          // false when there is nothing usable; prices are worked out again from the menu, never trusted
  if (!d || d.v !== 1 || !Array.isArray(d.layers)) return false;
  const good = a => Array.isArray(a) && a.every(id => typeof id === 'string' && Object.hasOwn(ING, id)) ? a.slice(0, TALLEST) : null, text = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
  const layers = good(d.layers), items = []; if (!layers) return false;
  for (const it of Array.isArray(d.cart) ? d.cart.slice(0, 40) : []) {
    const qty = Math.min(99, Math.max(1, Math.round(+it?.qty) || 1)), name = text(it?.name, 40), L = good(it?.layers);
    if (it?.type === 'burger' && L?.length) items.push({ type: 'burger', name: name || 'Your burger', layers: L, price: priceOf(L), cal: calOf(L), qty });
    else if (it?.type === 'combo' && L?.length) { const s = SIDES.find(x => x.id === it.side), dr = DRINKS.find(x => x.id === it.drink); if (!s || !dr) continue;
      items.push({ type: 'combo', name: name || 'Combo', layers: L, side: s.id, drink: dr.id, note: `${s.name} and ${dr.name.toLowerCase()}`, price: priceOf(L) + s.price + dr.price - SAVING, cal: calOf(L) + s.cal + dr.cal, qty }); }
    else if (it?.type === 'item') { const x = SIDES.concat(DRINKS).find(y => y.id === it.pic); if (x) items.push({ type: 'item', name: x.name, pic: x.id, price: x.price, cal: x.cal, qty }); }
  }
  build.layers = layers.map(id => ({ k: build.next++, id })); $('#burgerName').value = text(d.name, 28); cart.length = 0; cart.push(...items);
  const pick = (list, v, or) => list.some(x => x.id === v) ? v : or, cb = d.combo || {};
  Object.assign(combo, { burger: cb.burger === 'build' && layers.length ? 'build' : pick(SIGS, cb.burger, 'classic'), side: pick(SIDES, cb.side, 'fries'), drink: pick(DRINKS, cb.drink, 'soda') });
  Object.assign(order, { mode: d.mode === 'delivery' ? 'delivery' : 'pickup', slot: text(d.slot, 40), name: text(d.who, 60), phone: text(d.phone, 24), address: text(d.address, 120), done: null });
  return true;
}
function start(data) {                                          // a broken or old saved state falls back to a clean start
  let back = false; try { back = restore(data); } catch (e) { back = false; }
  if (back) { drawBuild(); drawList(); badge(); } else setBuild(SIGS[0].layers, '');
}
keep(); hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
window.__burger = { build, cart, order, add, addLayer, setBuild, openDrawer, slots, dnd, yOf: i => screenY(build.layers[i].id, sequence(ids())[i + 2].off), grabY: i => screenY(build.layers[i].id, sequence(ids())[i + 2].off) + geo.fit * geo.fh * .04 };
}
