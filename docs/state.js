// Phoebe's Burgers: the menu and the one shared state, used by the home page and by the builder page.
// The state (the burger being built, the order and its details) is kept in the browser's storage when that works,
// and handed to the host through window.claude.hot when that exists. With neither, each page still works on its own.
{
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- the menu ---------- */
const BUN = { price: 45, cal: 230 };
const ING = {
  beef:    { name: 'Smashed beef patty', short: 'Smashed beef', price: 95, cal: 260 },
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
const GROUPS = [['Patties', ['beef', 'chicken']], ['Cheese', ['cheese']], ['Greens', ['lettuce', 'tomato', 'onion', 'pickles']], ['Sauces', ['ketchup', 'mustard', 'special']], ['Extras', ['bacon', 'egg']]];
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
const NAMES = ['The Midnight Kruhay', 'Plaza Special', 'The Tall Order', 'Sunday Driver', 'The Sibalom', 'Big Madja-as', 'The Late Bus', 'Double Dare'];
function surprise() {                                          // a random burger that still makes sense
  const pick = a => a[Math.floor(Math.random() * a.length)], maybe = (p, id) => Math.random() < p ? [id] : [];
  const patty = pick(['beef', 'beef', 'chicken']), fresh = ['lettuce', 'tomato', 'onion', 'pickles'].filter(() => Math.random() < .6);
  return { name: pick(NAMES), layers: [pick(['special', 'ketchup', 'mustard']), ...fresh.slice(0, 2), patty, ...maybe(.8, 'cheese'), ...(Math.random() < .3 ? [patty, 'cheese'] : []), ...maybe(.45, 'bacon'), ...maybe(.35, 'egg'), ...fresh.slice(2), ...maybe(.4, pick(['ketchup', 'mustard']))] };
}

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

/* ---------- the shared state ---------- */
// layers: null until a burger has been started; the builder then keeps it up to date
const state = { layers: null, name: '', applied: '', combo: { burger: 'classic', side: 'fries', drink: 'soda' }, extras: { side: '', drink: '' },
  order: { mode: 'pickup', slot: '', name: '', phone: '', address: '', done: null }, cart: [], t: 0 };
const KEY = 'phoebes-burgers', hot = window.claude?.hot;       // hot: the host's way to carry state across its reloads (absent on a plain web server)
const pulls = [];                                              // each page adds what only it knows (the builder: its layers and the name field)
function saved() {                                             // everything worth keeping, as plain data
  pulls.forEach(f => { try { f(); } catch (e) {} });
  const o = state.order;
  return { v: 2, t: state.t, layers: state.layers ? state.layers.slice() : null, name: state.name, applied: state.applied, combo: { ...state.combo }, extras: { ...state.extras },
    mode: o.mode, slot: o.slot, who: o.name, phone: o.phone, address: o.address,
    cart: state.cart.map(it => ({ type: it.type, name: it.name, layers: it.layers || null, side: it.side || null, drink: it.drink || null, pic: it.pic || null, qty: it.qty })) };
}
let stored = true;                                             // false once the browser has refused to store anything
function save() {                                              // call after every change
  state.t = Date.now();
  try { hot?.snapshot?.(saved); } catch (e) {}
  try { localStorage.setItem(KEY, JSON.stringify(saved())); stored = true; } catch (e) { stored = false; }
}
function readStore() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
const good = a => Array.isArray(a) && a.every(id => typeof id === 'string' && Object.hasOwn(ING, id)) ? a.slice(0, TALLEST) : null;
const text = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
function parse(d) {                                            // null when there is nothing usable; prices are worked out again from the menu, never trusted
  if (!d || typeof d !== 'object' || (d.v !== 1 && d.v !== 2)) return null;
  const layers = d.layers == null && d.v === 2 ? null : good(d.layers), items = []; if (d.layers != null && !layers) return null; if (d.v === 1 && !layers) return null;
  for (const it of Array.isArray(d.cart) ? d.cart.slice(0, 40) : []) {
    const qty = Math.min(99, Math.max(1, Math.round(+it?.qty) || 1)), name = text(it?.name, 40), L = good(it?.layers);
    if (it?.type === 'burger' && L?.length) items.push({ type: 'burger', name: name || 'Your burger', layers: L, price: priceOf(L), cal: calOf(L), qty });
    else if (it?.type === 'combo' && L?.length) { const s = SIDES.find(x => x.id === it.side), dr = DRINKS.find(x => x.id === it.drink); if (!s || !dr) continue;
      items.push({ type: 'combo', name: name || 'Combo', layers: L, side: s.id, drink: dr.id, note: `${s.name} and ${dr.name.toLowerCase()}`, price: priceOf(L) + s.price + dr.price - SAVING, cal: calOf(L) + s.cal + dr.cal, qty }); }
    else if (it?.type === 'item') { const x = SIDES.concat(DRINKS).find(y => y.id === it.pic); if (x) items.push({ type: 'item', name: x.name, pic: x.id, price: x.price, cal: x.cal, qty }); }
  }
  const pick = (list, v, or) => list.some(x => x.id === v) ? v : or, cb = d.combo || {}, ex = d.extras || {};
  return { t: Number.isFinite(d.t) ? d.t : 0, layers, name: text(d.name, 28), applied: text(d.applied, 20),
    combo: { burger: cb.burger === 'build' && layers?.length ? 'build' : pick(SIGS, cb.burger, 'classic'), side: pick(SIDES, cb.side, 'fries'), drink: pick(DRINKS, cb.drink, 'soda') },
    extras: { side: pick(SIDES, ex.side, ''), drink: pick(DRINKS, ex.drink, '') },
    order: { mode: d.mode === 'delivery' ? 'delivery' : 'pickup', slot: text(d.slot, 40), name: text(d.who, 60), phone: text(d.phone, 24), address: text(d.address, 120), done: null }, cart: items };
}
function take(p) {                                             // put parsed data into the live state, keeping the same objects
  state.layers = p.layers; state.name = p.name; state.applied = p.applied; state.t = p.t;
  Object.assign(state.combo, p.combo); Object.assign(state.extras, p.extras); Object.assign(state.order, p.order); state.cart.length = 0; state.cart.push(...p.cart);
}
function restore(fromHost) {                                    // the newer of what the host hands back and what the browser stored; false for a clean start
  let a = null, b = null; try { a = parse(fromHost); } catch (e) {} try { b = parse(readStore()); } catch (e) {}
  const p = a && b ? (b.t > a.t ? b : a) : a || b; if (!p) return false; take(p); return true;
}
function boot(start) {                                         // start(true or false) runs once, when any saved state is in place
  let done = false; const go = d => { if (done) return; done = true; let back = false; try { back = restore(d); } catch (e) {} start(back); };
  try { hot?.snapshot?.(saved); } catch (e) {}
  if (hot?.ready) { try { hot.ready(go); } catch (e) {} setTimeout(() => go(null), 1500); } else go(hot?.data ?? null);
}
// coming back to a page the browser kept in memory: show what the other page saved since
const again = []; addEventListener('pageshow', e => { if (!e.persisted) return; let p = null; try { p = parse(readStore()); } catch (err) {} if (p && p.t > state.t) { take(p); again.forEach(f => f()); } });

window.PB = { peso, esc, BUN, ING, GROUPS, SIGS, SIDES, DRINKS, SAVING, DELIVERY, TALLEST, priceOf, calOf, listOf, surprise, sequence, measure, still,
  state, save, boot, pulls, again, saved, get stored() { return stored; } };
}
