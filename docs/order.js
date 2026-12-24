// Phoebe's Burgers: the order (the top bar's count, the drawer, pickup or delivery, time slots and the ticket). Used by both pages.
{
const { peso, esc, SIDES, DRINKS, DELIVERY, listOf, still, state, save } = PB;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, G = typeof gsap !== 'undefined' ? gsap : null, move = G && !calm;
const cart = state.cart, order = state.order;

// the parts every page needs, written once here
document.body.insertAdjacentHTML('beforeend', `<div class="sticky" id="sticky"><span id="stickyText">Your order is empty</span><button class="btn red small" id="stickyBtn">View order</button></div>
<div class="scrim" id="scrim" hidden></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle" hidden>
  <header><h2 id="drawerTitle">Your order</h2><button class="x" id="closeDrawer" aria-label="Close your order">Close</button></header>
  <div class="drawer-body" id="drawerBody"></div>
</aside>`);

/* ---------- hours, in Manila time ---------- */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], OPENS = 10, closes = d => d === 5 || d === 6 ? 23 : 22;
const clock = t => { const h = Math.floor(t / 60), m = t % 60; return `${(h + 11) % 12 + 1}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`; };
function manila() {
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour12: false, weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).forEach(x => p[x.type] = x.value);
  return { dow: DAYS.indexOf(p.weekday), mins: (+p.hour % 24) * 60 + +p.minute, date: `${p.year}-${p.month}-${p.day}` };
}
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
const keyOf = it => [it.type, it.name, (it.layers || []).join('.'), it.side, it.drink, it.pic].join('|');
const count = () => cart.reduce((s, it) => s + it.qty, 0), subtotal = () => cart.reduce((s, it) => s + it.qty * it.price, 0);
function add(it) {
  const same = cart.find(x => keyOf(x) === keyOf(it)); same ? same.qty++ : cart.push({ ...it, qty: 1 }); order.done = null; badge(true);
  if (!$('#drawer').hidden) drawOrder();
}
const addItem = id => { const x = SIDES.concat(DRINKS).find(y => y.id === id); if (x) add({ type: 'item', name: x.name, pic: x.id, price: x.price, cal: x.cal }); };
function badge(pop, quiet) {
  const n = count(); $('#cartCount').textContent = n; $('#cartBtn').setAttribute('aria-label', `Your order, ${n} ${n === 1 ? 'item' : 'items'}`);
  $('#stickyText').textContent = n ? `${n} ${n === 1 ? 'item' : 'items'}, ${peso(subtotal())}` : 'Your order is empty';
  if (pop && move) G.fromTo('#cartCount', { scale: 1.6 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.4)' });
  if (!quiet) save();
}
const onBuilder = !!$('#stage');                                // the builder page: "build a burger" just closes the drawer
function drawOrder(focusSel) {
  const body = $('#drawerBody');
  if (order.done) {
    body.innerHTML = `<div class="ticket"><p>Thank you, ${esc(order.done.name)}.</p><p class="big">Order ${order.done.no}</p><pre id="ticketText">${esc(order.done.text)}</pre><div class="row"><button class="btn red small" id="copyOrder">Copy order</button><button class="btn ghost dark small" id="newOrder">Start a new order</button></div><p>Pay at the counter or when it arrives. This is a demo, so nothing was sent or charged.</p></div>`;
    $('#copyOrder').onclick = async () => { const b = $('#copyOrder'); try { await navigator.clipboard.writeText(order.done.text); b.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#ticketText')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy it'; } };
    $('#newOrder').onclick = () => { order.done = null; order.slot = ''; drawOrder('#goBuild'); };
    body.scrollTop = 0; if (focusSel) body.querySelector(focusSel)?.focus({ preventScroll: true });   // start at the thank-you line, even when the button is below the fold
    return;
  }
  if (!cart.length) { body.innerHTML = `<div class="empty"><p>Nothing here yet. Build a burger or pick a signature.</p><a class="btn red" id="goBuild" href="build.html">Build a burger</a>${onBuilder ? '<a class="btn ghost dark" href="index.html#signatures">See the signatures</a>' : ''}</div>`;
    if (onBuilder) $('#goBuild').onclick = e => { e.preventDefault(); closeDrawer(); }; if (focusSel) body.querySelector(focusSel)?.focus(); return; }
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
$('#drawerBody').addEventListener('input', e => { const m = { oName: 'name', oPhone: 'phone', oAddress: 'address' }[e.target.id]; if (m) { order[m] = e.target.value; save(); } });
$('#drawerBody').addEventListener('click', e => {
  const q = e.target.closest('[data-q]'), md = e.target.closest('[data-mode]'), sl = e.target.closest('[data-slot]');
  if (q) { const i = +q.dataset.i, it = cart[i]; it.qty += +q.dataset.q; if (it.qty < 1) cart.splice(i, 1); badge(); drawOrder(it.qty > 0 ? `[data-q="${q.dataset.q}"][data-i="${i}"]` : '.qty button, #goBuild'); }
  if (md) { order.mode = md.dataset.mode; drawOrder(`[data-mode="${order.mode}"]`); save(); }
  if (sl) { order.slot = sl.dataset.slot; drawOrder(`[data-slot="${order.slot}"]`); save(); }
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
PB.again.push(() => { badge(false, true); if (!$('#drawer').hidden) drawOrder(); });

Object.assign(PB, { cart, order, add, addItem, badge, drawOrder, openDrawer, closeDrawer, slots, manila, clock, closes, OPENS, DAYS, calm, G, move });
}
