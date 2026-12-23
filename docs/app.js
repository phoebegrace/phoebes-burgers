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
const listOf = layers => layers.slice().reverse().map(id => ING[id].name.toLowerCase()).join(', ');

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
const build = { layers: [], next: 1 };                         // layers: [{k, id}], bottom to top
const stage = $('#stage'), stackEl = $('#stack'), nodes = new Map();
const ids = () => build.layers.map(l => l.id);
const tally = { price: BUN.price };
function place(im, y, glide) { if (!G) { im.style.transform = `translateY(${y}px)`; return; } glide && move ? G.to(im, { y, duration: .5, ease: 'back.out(2.2)', overwrite: 'auto' }) : G.set(im, { y }); }
function drawBuild(dropKey) {
  const W = Math.min(640, stage.clientWidth / .9), seq = sequence(ids()), m = measure(seq, W), fit = Math.min(1, (stage.clientHeight - 26) / m.h);
  stackEl.style.width = W + 'px'; stackEl.style.height = m.h + 'px'; stackEl.style.transform = `translateX(-50%) scale(${fit})`;
  const keys = ['board', 'heel', ...build.layers.map(l => 'k' + l.k), 'crown'], seen = new Set(keys);
  seq.forEach((o, i) => {
    const key = keys[i], y = -o.off * W; let im = nodes.get(key);
    if (!im) {
      im = new Image(); im.alt = ''; im.src = `img/l/${o.id}.webp`; nodes.set(key, im); stackEl.append(im);
      if (key === dropKey && move) G.fromTo(im, { y: y - 300, opacity: 0, rotation: (Math.random() - .5) * 14 }, { y, opacity: 1, rotation: 0, duration: .7, ease: 'bounce.out' });   // drops in and bounces
      else place(im, y, false);
    } else place(im, y, true);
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
  $('#cals').textContent = `${calOf(ids())} kcal, roughly`; comboChoices();
}
const hint = t => { $('#buildHint').textContent = t; };
function addLayer(id, quiet) {
  if (build.layers.length >= TALLEST) { hint('That is as tall as we can wrap it. Take a layer off first.'); return false; }
  const k = build.next++; build.layers.push({ k, id }); drawBuild('k' + k); drawList(); if (!quiet) hint(''); return true;
}
function setBuild(layers, name) {                             // replace the whole burger, one drop at a time
  build.layers = []; drawBuild(); drawList(); $('#burgerName').value = name || '';
  layers.forEach((id, i) => setTimeout(() => addLayer(id, true), move ? 130 * i + 150 : 0));
}
$('#groups').innerHTML = GROUPS.map(([g, list]) => `<div class="group"><h3>${g}</h3><div class="ings">` + list.map(id => `<button class="ing" data-add="${id}"><img src="img/t/${id}.webp" alt="" loading="lazy" width="54" height="44"><span>${ING[id].name}<small>${ING[id].price ? '+' + peso(ING[id].price) : 'free'}, ${ING[id].cal} kcal</small></span></button>`).join('') + '</div></div>').join('');
$('#groups').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) addLayer(b.dataset.add); });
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
$('#burgerName').addEventListener('input', () => comboChoices());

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
$('#combo').addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (!c) return; combo[c.dataset.c] = c.dataset.v; comboChoices(); $(`[data-c="${c.dataset.c}"][data-v="${c.dataset.v}"]`)?.focus(); });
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
}
function drawOrder(focusSel) {
  const body = $('#drawerBody');
  if (order.done) {
    body.innerHTML = `<div class="ticket"><p>Thank you, ${esc(order.done.name)}.</p><p class="big">Order ${order.done.no}</p><pre id="ticketText">${esc(order.done.text)}</pre><div class="row"><button class="btn red small" id="copyOrder">Copy order</button><button class="btn ghost dark small" id="newOrder">Start a new order</button></div><p>Pay at the counter or when it arrives. This is a demo, so nothing was sent or charged.</p></div>`;
    $('#copyOrder').onclick = async () => { const b = $('#copyOrder'); try { await navigator.clipboard.writeText(order.done.text); b.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#ticketText')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy it'; } };
    $('#newOrder').onclick = () => { order.done = null; order.slot = ''; drawOrder(); };
    return;
  }
  if (!cart.length) { body.innerHTML = '<div class="empty"><p>Nothing here yet. Build a burger or pick a signature.</p><button class="btn red" id="goBuild">Build a burger</button></div>'; $('#goBuild').onclick = () => { closeDrawer(); $('#build').scrollIntoView(); }; return; }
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
$('#drawerBody').addEventListener('input', e => { const m = { oName: 'name', oPhone: 'phone', oAddress: 'address' }[e.target.id]; if (m) order[m] = e.target.value; });
$('#drawerBody').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), md = e.target.closest('[data-mode]'), sl = e.target.closest('[data-slot]');
  if (q) { const i = +q.dataset.i, it = cart[i]; it.qty += +q.dataset.q; if (it.qty < 1) cart.splice(i, 1); badge(); drawOrder(it.qty > 0 ? `[data-q="${q.dataset.q}"][data-i="${i}"]` : '.qty button, #goBuild'); }
  if (md) { order.mode = md.dataset.mode; drawOrder(`[data-mode="${order.mode}"]`); }
  if (sl) { order.slot = sl.dataset.slot; drawOrder(`[data-slot="${order.slot}"]`); }
  if (e.target.id === 'placeOrder') placeOrder();
});
function placeOrder() {
  const fail = (msg, sel) => { $('#oErr').textContent = msg; const el = sel && $(sel); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } };
  $$('#drawerBody [aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  if (order.mode === 'delivery' && order.address.trim().length < 6) return fail('Tell us where to deliver it.', '#oAddress');
  if (!order.slot) return fail('Choose a time.', '.slots button:not([disabled])');
  if (order.name.trim().length < 2) return fail('Tell us your name, so we can call it out.', '#oName');
  if (!/^(\+63|0)9\d{9}$/.test(order.phone.replace(/[\s-]/g, ''))) return fail('Enter a mobile number like 0917 123 4567.', '#oPhone');
  const fee = order.mode === 'delivery' ? DELIVERY : 0, no = 'PB-' + String(hash(order.name + order.slot + count()) % 9000 + 1000);
  const lines = cart.map(it => `${it.qty} x ${it.name}${it.type === 'item' ? '' : ' (' + listOf(it.layers) + ')'}${it.note ? ' with ' + it.note.toLowerCase() : ''}, ${peso(it.price * it.qty)}`);
  const text = [`Phoebe's Burgers, order ${no}`, ...lines, fee ? `Delivery, ${peso(fee)}` : null, `Total: ${peso(subtotal() + fee)}`, order.mode === 'pickup' ? `Pickup: ${order.slot.toLowerCase()}` : `Delivery: ${order.slot.toLowerCase()} to ${order.address.trim()}`, `Name: ${order.name.trim()}, ${order.phone.trim()}`].filter(Boolean).join('\n');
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
addEventListener('scroll', () => $('#bar').classList.toggle('solid', scrollY > innerHeight * .7), { passive: true });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { drawBuild(); anatomy(); ST?.refresh(); }, 200); });
openNow(); setInterval(openNow, 60000); badge(); paintMinis(); comboChoices(); drawList(); drawBuild(); anatomy(); motion();
setBuild(SIGS[0].layers, '');                                  // start with something on the board
window.__burger = { build, cart, order, add, addLayer, setBuild, openDrawer, slots };
}
