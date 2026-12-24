// Phoebe's Burgers, the home page. The burger builder lives on its own page (build.html); this page shows the
// burger in progress, the signatures, combos and the menu. The menu and the saved state are in state.js, the order in order.js.
{
const { peso, esc, BUN, ING, SIGS, SIDES, DRINKS, SAVING, priceOf, calOf, listOf, surprise, sequence, measure, still, state, save, add, addItem, calm, G, move } = PB;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const ST = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger : null; if (G && ST) G.registerPlugin(ST);
const combo = state.combo;
const mine = () => state.layers && state.layers.length ? state.layers : null;      // the burger the visitor has built, if any
const mineName = () => state.name.trim() || 'Your burger';

/* ---------- the builder's teaser ---------- */
const FLOAT = ['tomato', 'cheese', 'pickles', 'bacon', 'onion', 'lettuce'];
$('#teaseBits').innerHTML = FLOAT.map((id, i) => `<img class="bit b${i}" src="img/t/${id}.webp" alt="" loading="lazy">`).join('');
function tease(drop) {
  const L = mine(), shown = L || SIGS[4].layers, pic = $('#teaseBurger'), W = Math.min(520, Math.max(250, ($('.tease-pic').clientWidth || 400) * .86));
  still(pic, shown, W, true);
  const m = measure(sequence(shown), W), room = $('.tease-pic').clientHeight - 30; pic.style.transform = m.h > room ? `scale(${room / m.h})` : '';   // a tall burger is shrunk to fit its frame
  if (drop && move) G.from(pic.querySelectorAll('img'), { y: '-=260', opacity: 0, rotation: () => (Math.random() - .5) * 12, duration: .6, ease: 'bounce.out', stagger: .07 });
  $('#teaseNow').innerHTML = L ? `<span>Your burger so far</span><b>${esc(state.name.trim() || 'Not named yet')}</b><em>${peso(priceOf(L))}, ${L.length} ${L.length === 1 ? 'filling' : 'fillings'}</em>` : `<span>Shown here</span><b>${SIGS[4].name}</b><em>yours starts at ${peso(BUN.price)} for the bun</em>`;
  $('#teaseGo').textContent = L ? 'Keep building' : 'Open the builder';
}
$('#teaseDice').onclick = () => { const s = surprise(); state.layers = s.layers; state.name = s.name; state.applied = ''; save(); tease(true); comboChoices(); };

/* ---------- signatures ---------- */
$('#sigRow').innerHTML = SIGS.map(s => `<article class="sig-card"><div data-mini="${s.id}"></div><h3>${s.name}</h3><p>${s.text}</p><p class="price">${peso(priceOf(s.layers))}</p><div class="row"><button class="btn red" data-order="${s.id}" aria-label="Add ${s.name} to your order">Order it</button><a class="btn ghost" href="build.html#${s.id}" data-tweak="${s.id}" aria-label="Change ${s.name} in the builder">Tweak it</a></div></article>`).join('');
const paintMinis = () => $$('[data-mini]').forEach(el => still(el, SIGS.find(s => s.id === el.dataset.mini).layers, 250));
const order1 = id => { const s = SIGS.find(x => x.id === id); add({ type: 'burger', name: s.name, layers: s.layers, price: priceOf(s.layers), cal: calOf(s.layers) }); };
$('#sigRow').addEventListener('click', e => {
  const o = e.target.closest('[data-order]'), t = e.target.closest('[data-tweak]');
  if (o) order1(o.dataset.order);
  if (t) { state.applied = ''; save(); }                        // the link carries the burger's name; the builder loads it once
});

/* ---------- combos ---------- */
const comboBurger = () => combo.burger === 'build' && mine() ? { name: mineName(), layers: mine() } : SIGS.find(s => s.id === combo.burger) || SIGS[0];
function comboChoices() {
  const L = mine(); if (!L && combo.burger === 'build') combo.burger = 'classic';
  const own = L ? `<button class="choice" data-c="burger" data-v="build" aria-pressed="${combo.burger === 'build'}"><span>${esc(mineName())} (your build)</span><em>${peso(priceOf(L))}</em></button>` : '';
  $('#comboBurger').innerHTML = own + SIGS.map(s => `<button class="choice" data-c="burger" data-v="${s.id}" aria-pressed="${combo.burger === s.id}"><span>${s.name}</span><em>${peso(priceOf(s.layers))}</em></button>`).join('') +
    `<a class="choice go" href="build.html"><span>${L ? 'Change your build' : 'Build your own'}</span><em>in the builder</em></a>`;
  const pics = (list, kind) => list.map(x => `<button class="choice" data-c="${kind}" data-v="${x.id}" aria-pressed="${combo[kind] === x.id}"><img src="img/s/${x.id}.webp" alt="" loading="lazy"><span>${x.name}</span><em>${peso(x.price)}</em></button>`).join('');
  $('#comboSide').innerHTML = pics(SIDES, 'side'); $('#comboDrink').innerHTML = pics(DRINKS, 'drink');
  const b = comboBurger(), s = SIDES.find(x => x.id === combo.side), d = DRINKS.find(x => x.id === combo.drink), full = priceOf(b.layers) + s.price + d.price;
  $('#comboLine').textContent = `${b.name}, ${s.name.toLowerCase()} and ${d.name.toLowerCase()}.`;
  $('#comboPrice').innerHTML = `${peso(full - SAVING)}<s>${peso(full)}</s>`;
  $('#comboPic').innerHTML = `<div id="comboMini"></div><img src="img/s/${s.id}.webp" alt=""><img src="img/s/${d.id}.webp" alt="">`; still($('#comboMini'), b.layers, 190);
}
$('#combo').addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (!c) return; combo[c.dataset.c] = c.dataset.v; comboChoices(); save(); $(`[data-c="${c.dataset.c}"][data-v="${c.dataset.v}"]`)?.focus(); });
$('#addCombo').onclick = () => { const b = comboBurger(), s = SIDES.find(x => x.id === combo.side), d = DRINKS.find(x => x.id === combo.drink);
  add({ type: 'combo', name: `${b.name} combo`, layers: b.layers.slice(), side: s.id, drink: d.id, note: `${s.name} and ${d.name.toLowerCase()}`, price: priceOf(b.layers) + s.price + d.price - SAVING, cal: calOf(b.layers) + s.cal + d.cal }); };
$('#saving').textContent = peso(SAVING);

/* ---------- the whole menu ---------- */
$('#menuCols').innerHTML = `<div><h3>Signature burgers</h3><ul>${SIGS.map(s => `<li><span>${s.name}<small>${listOf(s.layers)}</small></span><span class="r"><b>${peso(priceOf(s.layers))}</b><button class="add" data-order="${s.id}" aria-label="Add ${s.name} to your order">+</button></span></li>`).join('')}</ul></div>
<div><h3>Build your own</h3><ul><li><span>Sesame bun<small>every burger starts here</small></span><b>${peso(BUN.price)}</b></li>${Object.values(ING).map(g => `<li><span>${g.name}</span><b>${g.price ? '+' + peso(g.price) : 'free'}</b></li>`).join('')}</ul><a class="btn ghost dark small menu-go" href="build.html">Open the builder</a></div>
<div><h3>Sides and drinks</h3><ul>${SIDES.concat(DRINKS).map(x => `<li><span>${x.name}</span><span class="r"><b>${peso(x.price)}</b><button class="add" data-item="${x.id}" aria-label="Add ${x.name} to your order">+</button></span></li>`).join('')}<li><span>Any burger, side and drink<small>the combo saving</small></span><b>−${peso(SAVING)}</b></li></ul></div>`;
$('#menuCols').addEventListener('click', e => {
  const o = e.target.closest('[data-order]'), it = e.target.closest('[data-item]');
  if (o) order1(o.dataset.order);
  if (it) addItem(it.dataset.item);
});

/* ---------- opening hours ---------- */
const { manila, clock, closes, OPENS, DAYS } = PB;
function openNow() { const n = manila(), on = n.mins >= OPENS * 60 && n.mins < closes(n.dow) * 60, el = $('#openNow');
  el.classList.toggle('on', on); el.textContent = on ? `Open now until ${clock(closes(n.dow) * 60)}` : `Closed now. Opens at ${clock(OPENS * 60)}`;
  $('#hours').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${d === n.dow ? 'today' : ''}"><dt>${DAYS[d]}${d === n.dow ? ', today' : ''}</dt><dd>${clock(OPENS * 60)} to ${clock(closes(d) * 60)}</dd></div>`).join(''); }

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
const place = (im, y) => { if (G) G.set(im, { x: 0, y, scale: 1, rotation: 0 }); else im.style.transform = `translateY(${y}px)`; };
const KRUHAY = SIGS.find(s => s.id === 'kruhay').layers, SPREAD = 2.7; let apart = null;
$('#xList').innerHTML = ['bun_top', ...KRUHAY.slice().reverse(), 'bun_bottom'].map(id => `<li data-x="${id}"><b>${id === 'bun_top' ? 'Sesame bun' : id === 'bun_bottom' ? 'Toasted bun' : ING[id].name}</b><em>${{ bun_top: 'baked every morning', bun_bottom: 'toasted on the grill', onion: 'sliced thin', egg: 'fried sunny side up', bacon: 'crisp', cheese: 'melted over the patty', beef: 'smashed on a hot plate', tomato: 'cut to order', lettuce: 'cold and crisp', special: 'made in house' }[id] || ''}</em></li>`).join('');
function anatomy() {
  const el = $('#xStage'), seq = sequence(KRUHAY), unit = measure(seq, 1, move ? SPREAD : 1).h, W = Math.min(el.clientWidth / .9, 660, el.clientHeight / unit), m = measure(seq, W);
  if (apart) { apart.scrollTrigger?.kill(); apart.kill(); apart = null; }
  el.innerHTML = `<div class="stack" style="width:${W}px;height:${m.h}px;transform:translateX(-50%)">` + seq.map((o, i) => `<img src="img/l/${o.id}.webp" alt="" data-x="${o.id}" style="bottom:${-m.blankB}px;z-index:${i}">`).join('') + '</div>';
  const ims = [...el.querySelectorAll('img')], rows = $$('#xList li');
  ims.forEach((im, i) => place(im, -seq[i].off * W));
  if (!move || !ST) { rows.forEach(r => r.classList.add('on')); return; }
  apart = G.timeline({ scrollTrigger: { trigger: '#anatomy', start: 'top top', end: '+=140%', scrub: .6, pin: true, anticipatePin: 1,
    onUpdate: self => { const lit = Math.round(self.progress * 1.25 * rows.length); rows.forEach((r, i) => r.classList.toggle('on', rows.length - 1 - i < lit)); } } });
  ims.forEach((im, i) => apart.to(im, { y: -seq[i].off * W * SPREAD, rotation: i % 2 ? 2.5 : -2.5, ease: 'power2.inOut', duration: 1 }, 0));
}

// the moving band: words, with an ingredient between each
{ const words = ['Smashed to order', 'Toasted buns', 'Real cheddar', 'Hot in fifteen minutes', 'Kruhay'], pics = ['tomato', 'cheese', 'pickles', 'onion', 'bacon'];
  $('#bandIn').innerHTML = Array(3).fill(0).map(() => words.map((t, i) => `<span class="${i % 2 ? 'line' : ''}">${t}</span><img src="img/t/${pics[i]}.webp" alt="">`).join('')).join(''); }

/* ---------- motion for the rest of the page ---------- */
function motion() {
  if (!move) return;
  G.from('.hero h1 span', { yPercent: 110, opacity: 0, duration: .9, stagger: .12, ease: 'power4.out', delay: .15 });
  G.from('.hero .open, .hero .sub, .hero .row', { y: 26, opacity: 0, duration: .7, stagger: .1, ease: 'power3.out', delay: .5 });
  $$('.tease-pic .bit').forEach((b, i) => G.to(b, { y: i % 2 ? 12 : -12, rotation: i % 2 ? '+=5' : '-=5', duration: 2.6 + i * .35, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  if (!ST) return;
  G.to('.hero>img', { yPercent: 7, scale: 1.07, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  G.fromTo('#bandIn', { xPercent: -4 }, { xPercent: -34, ease: 'none', scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'bottom top', scrub: .5 } });
  G.fromTo('.combo-shot img', { scale: 1.22 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.combo-shot', start: 'top bottom', end: 'bottom 30%', scrub: .5 } });
  const pop = '.tease-copy>*, .tease-pic, .sig h2, .sig .lede, .sig-card, .combo h2, .combo .lede, .combo-shot, .combo-grid>*, .menu h2, .menu-cols>div, .find h2, .find .lede, .hours, .find h3, #faq';
  G.set(pop, { opacity: 0, y: 34 });
  ST.batch(pop, { start: 'top 88%', once: true, onEnter: els => G.to(els, { opacity: 1, y: 0, duration: .7, stagger: .08, ease: 'power3.out', overwrite: true }) });
}

/* ---------- start ---------- */
addEventListener('scroll', () => $('#bar').classList.toggle('solid', scrollY > 40), { passive: true });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { tease(); anatomy(); ST?.refresh(); }, 200); });
const paint = () => { PB.badge(false, true); tease(); comboChoices(); };
openNow(); setInterval(openNow, 60000); paintMinis(); paint(); anatomy(); motion();
PB.again.push(paint);
PB.boot(back => { if (back) paint(); });
window.__burger = { state, cart: PB.cart, order: PB.order, add, openDrawer: PB.openDrawer, slots: PB.slots };
}
