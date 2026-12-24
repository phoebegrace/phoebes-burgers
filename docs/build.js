// Phoebe's Burgers, the builder page. The burger is a stack of ingredient pictures, all rendered from the same camera,
// so any combination can be piled up by moving each picture up by the height of what is under it.
// Fillings go on from the tray (drag a card, or its plus) and come off again (its minus, the Take off button on a layer,
// the list beside the burger, or by dragging a layer off).
{
const { peso, esc, BUN, ING, GROUPS, SIGS, SIDES, DRINKS, SAVING, TALLEST, priceOf, calOf, surprise, sequence, measure, state, save, add, addItem, calm, G, move } = PB;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const short = id => ING[id].short || ING[id].name;

/* ---------- the burger ---------- */
const build = { layers: [], next: 1 };                         // layers: [{k, id}], bottom to top
const stage = $('#stage'), stackEl = $('#stack'), peels = $('#peels'), rail = $('#rail'), nodes = new Map(), pills = new Map();
const ids = () => build.layers.map(l => l.id);
const countOf = id => build.layers.reduce((n, l) => n + (l.id === id), 0);
const tally = { price: BUN.price };
const dnd = { on: null, hold: null, gap: null, from: null };  // what is being dragged, the layer lifted out of the pile, where the gap is, and where a let-go layer falls from
let geo = null;                                               // the pile's last measurements, for finding what is under the pointer
const overlaid = () => getComputedStyle($('.costs')).position === 'absolute';      // the price lies over a corner of the stage: the board keeps clear of it
function place(im, y, glide) { if (!G) { im.style.transform = `translateY(${y}px)`; return; } glide && move ? G.to(im, { x: 0, y, scale: 1, rotation: 0, duration: .5, ease: 'back.out(2.2)', overwrite: 'auto' }) : G.set(im, { x: 0, y, scale: 1, rotation: 0 }); }
function drawBuild(dropKey) {
  const lay = build.layers.filter(l => l.k !== dnd.hold), from = dnd.from; dnd.from = null;   // a layer being dragged leaves its place in the pile
  const W = Math.min(640, stage.clientWidth / .9, overlaid() ? Math.max(260, (stage.clientWidth - 380) / .86) : 1e4), seq = sequence(lay.map(l => l.id)), m = measure(sequence(ids()), W), fit = Math.min(1, (stage.clientHeight - 26) / m.h);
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
  nodes.forEach((im, key) => { if (seen.has(key)) return; nodes.delete(key); if (lit === key) lit = null;
    if (move) G.to(im, { y: '-=110', x: 90, rotation: 16, opacity: 0, duration: .32, ease: 'power2.in', onComplete: () => im.remove() }); else im.remove(); });
  drawPeels();
}
// every layer on the burger has its own Take off button, shown when you point at the layer, tap it or reach it with the keyboard
function drawPeels() {
  const top = build.layers.slice().reverse(), had = document.activeElement?.closest?.('.peel')?.dataset.k, r = stage.getBoundingClientRect(), seq = sequence(ids()), n = top.length;
  pills.forEach((b, k) => { if (!build.layers.some(l => l.k === k)) { b.remove(); pills.delete(k); } });
  top.forEach(l => { if (pills.has(l.k)) return; const b = document.createElement('button'); b.className = 'peel'; b.type = 'button'; b.dataset.k = l.k; b.innerHTML = '<i aria-hidden="true">×</i><span>Take off</span>'; pills.set(l.k, b); peels.append(b); });
  if ([...peels.children].some((b, i) => +b.dataset.k !== top[i].k)) { top.forEach(l => peels.append(pills.get(l.k))); if (had) pills.get(+had)?.focus(); }   // kept in the order you see them, top first
  top.forEach((l, t) => { const i = n - 1 - t, b = pills.get(l.k), w = b.offsetWidth || 110, h = b.offsetHeight || 36;
    b.setAttribute('aria-label', `Take off ${ING[l.id].name}, layer ${t + 1} of ${n} from the top`);
    b.style.left = Math.max(0, Math.min(r.width - w - 6, r.width / 2 + geo.fit * geo.W * .27)) + 'px';
    b.style.top = Math.max(2, Math.min(r.height - h - 2, screenY(l.id, seq[i + 2].off) + geo.fit * geo.fh * .04 - r.top - h / 2)) + 'px';
    b.classList.toggle('on', lit === 'k' + l.k); });
}
function drawList() {
  const n = build.layers.length;
  $('#layerList').innerHTML = '<li class="fixed">Sesame bun, top</li>' + build.layers.slice().reverse().map((l, r) => { const i = n - 1 - r, g = ING[l.id];
    return `<li><span>${short(l.id)}</span><em>${g.price ? '+' + peso(g.price) : 'free'}</em><button data-act="up" data-k="${l.k}" aria-label="Move ${g.name} up" ${i === n - 1 ? 'disabled' : ''}>↑</button><button data-act="down" data-k="${l.k}" aria-label="Move ${g.name} down" ${i === 0 ? 'disabled' : ''}>↓</button><button class="off" data-act="off" data-k="${l.k}" aria-label="Take off ${g.name}">×</button></li>`; }).join('') + (n ? '' : '<li class="none">Nothing between the buns yet. Add something from the tray.</li>') + '<li class="fixed">Bun, bottom</li>';
  $('#stackCount').textContent = `${n} of ${TALLEST} layers`;
  drawCards(); drawTotal(); save();
}
const extra = () => ({ s: SIDES.find(x => x.id === state.extras.side), d: DRINKS.find(x => x.id === state.extras.drink) });
const total = () => { const { s, d } = extra(); return { price: priceOf(ids()) + (s?.price || 0) + (d?.price || 0) - (s && d ? SAVING : 0), cal: calOf(ids()) + (s?.cal || 0) + (d?.cal || 0) }; };
function drawTotal() {
  const { s, d } = extra(), t = total(), p = t.price;
  if (move) G.to(tally, { price: p, duration: .45, ease: 'power2.out', onUpdate: () => $('#price').textContent = peso(tally.price) }); else { tally.price = p; $('#price').textContent = peso(p); }
  $('#cals').textContent = `${t.cal} kcal`;
  const w = $('#withLine'); w.hidden = !s && !d;
  w.innerHTML = s && d ? `With ${esc(s.name.toLowerCase())} and ${esc(d.name.toLowerCase())}. <b>Combo,&nbsp;${peso(SAVING)}&nbsp;off.</b>` : s ? `With ${esc(s.name.toLowerCase())}. Add a drink for ${peso(SAVING)} off.` : d ? `With ${esc(d.name.toLowerCase())}. Add a side for ${peso(SAVING)} off.` : '';
  const both = !!(s && d), cb = $('#toCombo'); cb.textContent = both ? 'Just the burger' : 'Make it a combo'; cb.setAttribute('aria-pressed', both);
  $('#addBurger').textContent = both ? 'Add the combo' : 'Add to order';
  $$('[data-x]').forEach(b => { const [kind, id] = b.dataset.x.split(':'), on = state.extras[kind] === id; b.setAttribute('aria-pressed', on); b.textContent = on ? 'Added' : 'Add'; b.closest('.card').classList.toggle('has', on); });
}
let flashT; const hint = t => {   // the message by the list; on a phone it also shows for a moment on the burger card, where the eye is
  $('#buildHint').textContent = t; $('.side').classList.toggle('msg', !!t);
  const f = $('#flash'); clearTimeout(flashT); f.textContent = t; f.classList.toggle('on', !!t); if (t) flashT = setTimeout(() => f.classList.remove('on'), 2600 + t.length * 30);
};
let sayT; const say = t => { const el = $('#say'); el.textContent = ''; clearTimeout(sayT); sayT = setTimeout(() => { el.textContent = t; }, 60); };   // read out politely by a screen reader
const sums = () => { const n = build.layers.length, t = total(); return `${n} ${n === 1 ? 'layer' : 'layers'}, ${peso(t.price)}, ${t.cal} kcal.`; };
function addLayer(id, quiet, at) {                             // at: how many layers go under it; left out, it goes on top
  if (build.layers.length >= TALLEST) { hint('That is as tall as we can wrap it. Take a layer off first.'); say('The burger is full. Take a layer off first.'); return false; }
  const k = build.next++; build.layers.splice(at == null ? build.layers.length : Math.min(at, build.layers.length), 0, { k, id }); drawBuild('k' + k); drawList();
  if (!quiet) { hint(''); say(`${ING[id].name} added. ${sums()}`); } return true;
}
function takeOff(i) {                                          // every way of removing a layer ends here
  const [l] = build.layers.splice(i, 1); if (!l) return; if (lit === 'k' + l.k) glow(null);
  drawBuild(); drawList(); hint(`${ING[l.id].name} is off the burger.`); say(`${ING[l.id].name} taken off. ${sums()}`);
}
let run = 0;                                                  // which setBuild is the latest: an earlier one stops dropping layers
function setBuild(layers, name) {                             // replace the whole burger, one drop at a time
  const me = ++run; build.layers = []; glow(null); drawBuild(); $('#burgerName').value = name || ''; drawList();
  layers.forEach((id, i) => setTimeout(() => { if (me === run) addLayer(id, true); }, move ? 130 * i + 150 : 0));
}

/* ---------- the tray: a rail of ingredient cards, in groups ---------- */
const card = id => { const g = ING[id]; return `<article class="card" data-id="${id}"><div class="pic"><img src="img/t/${id}.webp" alt="" draggable="false"></div><h4>${short(id)}</h4><p class="meta">${g.price ? '+' + peso(g.price) : 'Free'} <i>·</i> ${g.cal} kcal</p>
  <div class="step" role="group" aria-label="${g.name}"><button type="button" data-minus="${id}" aria-label="Take one ${g.name} off the burger" disabled>−</button><output data-n="${id}">0</output><button type="button" data-add="${id}" aria-label="Add ${g.name} to the burger">+</button></div></article>`; };
const xcard = (kind, x) => `<article class="card extra" data-kind="${kind}"><div class="pic"><img src="img/s/${x.id}.webp" alt="" draggable="false"></div><h4>${x.name}</h4><p class="meta">${peso(x.price)} <i>·</i> ${x.cal} kcal</p>
  <div class="step"><button type="button" class="tog" data-x="${kind}:${x.id}" aria-pressed="false" aria-label="${x.name} with your burger">Add</button></div></article>`;
const TABS = [...GROUPS.map(g => g[0]), 'Sides', 'Drinks'];
rail.innerHTML = GROUPS.map(([g, list], i) => `<section class="grp" data-g="${i}" aria-label="${g}"><h3>${g}</h3><div class="cards">${list.map(card).join('')}</div></section>`).join('') +
  `<section class="grp combo-grp" data-g="${GROUPS.length}" aria-label="Sides"><h3>Sides <small>with a drink, ${peso(SAVING)} off</small></h3><div class="cards">${SIDES.map(x => xcard('side', x)).join('')}</div></section>` +
  `<section class="grp combo-grp" data-g="${GROUPS.length + 1}" aria-label="Drinks"><h3>Drinks</h3><div class="cards">${DRINKS.map(x => xcard('drink', x)).join('')}</div></section>`;
$('#tabs').innerHTML = TABS.map((t, i) => `<button type="button" data-tab="${i}">${t}</button>`).join('');
function drawCards() {                                         // how many of each are in the burger
  for (const id in ING) { const n = countOf(id), c = rail.querySelector(`.card[data-id="${id}"]`), out = c.querySelector('output'), minus = c.querySelector('[data-minus]');
    if (minus === document.activeElement && !n) c.querySelector('[data-add]').focus();
    out.textContent = n; out.setAttribute('aria-label', `${n} on the burger`); minus.disabled = !n; c.classList.toggle('has', n > 0); }
}
const pad = () => parseFloat(getComputedStyle(rail).paddingLeft) || 0;
const slide = left => rail.scrollTo({ left, behavior: calm ? 'auto' : 'smooth' });
function railState() {                                         // which groups are in view, and whether there is more either way
  const a = rail.scrollLeft, b = a + rail.clientWidth, max = rail.scrollWidth - rail.clientWidth;
  $$('.grp').forEach((g, i) => { const l = g.offsetLeft, r = l + g.offsetWidth, seen = Math.max(0, Math.min(b, r) - Math.max(a, l)); $(`[data-tab="${i}"]`).classList.toggle('on', seen > Math.min(g.offsetWidth, rail.clientWidth) * .55); });
  $('#railPrev').disabled = a < 4; $('#railNext').disabled = a > max - 4; $('#tray').classList.toggle('more-l', a >= 4); $('#tray').classList.toggle('more-r', a <= max - 4);
}
rail.addEventListener('scroll', railState, { passive: true });
$('#tabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) slide($(`.grp[data-g="${t.dataset.tab}"]`).offsetLeft - pad()); });
$('#railPrev').onclick = () => slide(rail.scrollLeft - rail.clientWidth * .8);
$('#railNext').onclick = () => slide(rail.scrollLeft + rail.clientWidth * .8);
rail.addEventListener('wheel', e => {                          // a mouse wheel moves the rail sideways, when the page itself has nowhere to scroll
  if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || document.documentElement.scrollHeight > innerHeight + 2) return;
  const max = rail.scrollWidth - rail.clientWidth; if ((e.deltaY < 0 && rail.scrollLeft <= 0) || (e.deltaY > 0 && rail.scrollLeft >= max)) return;
  e.preventDefault(); rail.scrollLeft += e.deltaY; }, { passive: false });
rail.addEventListener('keydown', e => {                        // arrow keys walk along the cards
  const k = e.key; if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) return; const here = e.target.closest('.card'); if (!here) return;
  const all = $$('.card'), i = all.indexOf(here), to = all[k === 'Home' ? 0 : k === 'End' ? all.length - 1 : Math.max(0, Math.min(all.length - 1, i + (k === 'ArrowRight' ? 1 : -1)))]; if (!to || to === here) return;
  e.preventDefault(); const same = e.target.matches('[data-minus]') ? to.querySelector('[data-minus]:not([disabled])') : null;
  (same || to.querySelector('[data-add], [data-x]')).focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); });
let mute = 0;                                                  // until when a click on the tray is the tail of a drag, not a tap
rail.addEventListener('click', e => {
  const c = e.target.closest('.card'); if (!c) return; if (performance.now() < mute) { mute = 0; return; } mute = 0;
  const minus = e.target.closest('[data-minus]');
  if (c.dataset.kind) { const b = c.querySelector('[data-x]'), [kind, id] = b.dataset.x.split(':'), on = state.extras[kind] === id; state.extras[kind] = on ? '' : id; drawTotal(); save();
    const x = SIDES.concat(DRINKS).find(y => y.id === id), t = total(); hint(''); say(`${x.name} ${on ? 'taken off' : 'added'}. ${peso(t.price)}, ${t.cal} kcal.`); return; }
  if (minus) { const id = minus.dataset.minus, i = build.layers.map(l => l.id).lastIndexOf(id); if (i >= 0) takeOff(i); return; }   // the top-most one goes
  if (e.target.closest('.step') && !e.target.closest('[data-add]')) return;
  addLayer(c.dataset.id);                                       // the plus, or anywhere else on the card
});

/* ---------- dragging: cards onto the burger, and layers up, down or off it ---------- */
// A mouse drags at once. A finger must rest for a moment first, so that an ordinary swipe still scrolls the rail or the page.
const HOLD = 240, SLOP = 7; let cand = null, lit = null;
const midFrac = id => (STACK.box[id][1] + STACK.box[id][3]) / 2;                    // where an ingredient sits in its picture, top to bottom
const screenY = (id, off) => stage.getBoundingClientRect().bottom - 14 - geo.fit * (off * geo.W - geo.blankB + geo.fh * (1 - midFrac(id)));
function slotAt(y) {                                                                 // how many layers lie below this height
  const lay = build.layers.filter(l => l.k !== dnd.hold), seq = sequence(lay.map(l => l.id)); return lay.filter((l, i) => screenY(l.id, seq[i + 2].off) > y).length; }
function layerAt(x, y) {                                                             // the layer under the pointer, if it is one you may move
  if (!geo || !build.layers.length) return null; const r = stage.getBoundingClientRect(), seq = sequence(ids());
  if (Math.abs(x - (r.left + r.width / 2)) > geo.fit * geo.W * .36) return null;
  let best = -1, near = 1e9; seq.forEach((o, i) => { const d = Math.abs(screenY(o.id, o.off) + geo.fit * geo.fh * .04 - y); if (d < near) { near = d; best = i; } });
  return best >= 2 && best < seq.length - 1 && near < 46 * Math.max(.6, geo.fit) ? build.layers[best - 2] : null; }
function glow(key) {                                                                 // the layer you point at, tap or tab to lifts a little and shows its Take off button
  if (key === lit) return; nodes.get(lit)?.classList.remove('hot'); pills.get(+String(lit).slice(1))?.classList.remove('on'); lit = key;
  nodes.get(key)?.classList.add('hot'); if (key) pills.get(+key.slice(1))?.classList.add('on'); stage.style.cursor = key ? 'grab' : ''; }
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
    if (i < 0) { nodes.delete('k' + c.k); c.im?.remove(); drawBuild(); drawList(); }  // the burger was changed under the drag
    else if (dropped && c.moved && !c.inside) { nodes.delete('k' + c.k); c.im?.remove(); poof = move; takeOff(i); }   // dragged off the burger: it goes
    else { if (dropped && c.moved && at != null) { const [l] = build.layers.splice(i, 1); build.layers.splice(Math.min(at, build.layers.length), 0, l); dnd.from = { key: 'k' + c.k, x: c.px, y: c.py, sc: c.sc }; hint(''); say(`${ING[l.id].name} moved.`); }
      drawBuild(); drawList(); if (dropped && !c.moved) glow('k' + c.k); }            // held and let go in place: that layer is picked, and shows its Take off button
  }
  if (poof) { c.ghost.classList.add('gone'); setTimeout(() => c.ghost.remove(), 220); } else c.ghost.remove(); }
const letGo = () => { clearTimeout(cand?.timer); cand = null; if (mute === Infinity) mute = performance.now() + 450; };
addEventListener('pointermove', e => {
  if (dnd.on) { if (e.pointerId !== dnd.on.pid) return; if (!dnd.on.touch && !e.buttons) { finish(false); letGo(); return; }    // the button was let go where we could not see it
    track(e.clientX, e.clientY); return; }
  if (!cand || e.pointerId !== cand.pid || Math.hypot(e.clientX - cand.x, e.clientY - cand.y) <= SLOP) return;
  if (cand.touch) { clearTimeout(cand.timer); cand = null; } else begin(e.clientX, e.clientY); });      // a finger that moves before the hold is scrolling
addEventListener('pointerup', e => { if (dnd.on) { if (e.pointerId !== dnd.on.pid) return; finish(true); }
  else if (cand && cand.kind === 'move' && e.pointerId === cand.pid) glow('k' + cand.k);                // a tap on a layer picks it
  letGo(); });
addEventListener('pointercancel', e => { if (dnd.on) { if (e.pointerId !== dnd.on.pid) return; finish(false); } letGo(); });
addEventListener('blur', () => { finish(false); letGo(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && dnd.on) finish(false); else if (e.key === 'Escape' && lit && !document.activeElement?.closest?.('.peel')) glow(null); });
addEventListener('pointerdown', e => { if (!e.target.closest?.('#stage')) glow(null); });               // a tap anywhere else lets the picked layer go
rail.addEventListener('pointerdown', e => { const c = e.target.closest('.card[data-id]'); if (c && !e.target.closest('button')) press(e, { kind: 'new', id: c.dataset.id }); });
stage.addEventListener('pointerdown', e => { if (e.target.closest('.peel')) return; const l = layerAt(e.clientX, e.clientY); if (l) press(e, { kind: 'move', k: l.k, id: l.id }); else glow(null); });
stage.addEventListener('pointermove', e => { if (dnd.on || e.pointerType !== 'mouse' || e.target.closest('.peel')) return; const l = layerAt(e.clientX, e.clientY); glow(l ? 'k' + l.k : null); });
stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !document.activeElement?.closest?.('.peel')) glow(null); });
for (const el of [rail, stage]) {
  el.addEventListener('touchmove', e => { if (dnd.on) e.preventDefault(); }, { passive: false });      // while dragging, nothing must scroll
  el.addEventListener('dragstart', e => e.preventDefault()); el.addEventListener('contextmenu', e => { if (dnd.on || cand) e.preventDefault(); }); }
peels.addEventListener('click', e => { const b = e.target.closest('.peel'); if (!b) return;
  const i = build.layers.findIndex(l => l.k === +b.dataset.k), fromTop = build.layers.length - 1 - i, keys = e.detail === 0; if (i < 0) return;
  takeOff(i); if (keys) { const rest = [...peels.children]; (rest[Math.min(fromTop, rest.length - 1)] || $('#surprise')).focus(); } });   // the keyboard stays on the burger
peels.addEventListener('focusin', e => { const b = e.target.closest('.peel'); if (b) glow('k' + b.dataset.k); });
peels.addEventListener('focusout', e => { if (!e.relatedTarget?.closest?.('.peel')) glow(null); });
$('#layerList').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return;
  const i = build.layers.findIndex(l => l.k === +b.dataset.k), act = b.dataset.act; if (i < 0) return;
  if (act === 'off') takeOff(i);
  else { const j = act === 'up' ? i + 1 : i - 1; if (j < 0 || j >= build.layers.length) return; [build.layers[i], build.layers[j]] = [build.layers[j], build.layers[i]]; drawBuild(); drawList(); hint(''); say(`${ING[build.layers[j].id].name} moved ${act}.`); }
  const again = $(`#layerList [data-act="${act}"][data-k="${b.dataset.k}"]`), rows = $$('#layerList [data-act="off"]');
  (again && !again.disabled ? again : act === 'off' && rows.length ? rows[Math.min(build.layers.length - i, rows.length - 1)] || rows[0] : $('#layerList button:not([disabled])') || $('#surprise')).focus();
});

/* ---------- the buttons ---------- */
$('#surprise').onclick = () => { const s = surprise(); setBuild(s.layers, s.name); hint(''); say(`A surprise: ${s.name}.`); };
$('#reset').onclick = () => { state.extras.side = state.extras.drink = ''; setBuild([], ''); hint(''); say('Started over. Just the bun.'); };
const burgerName = () => $('#burgerName').value.trim() || 'Your burger';
$('#addBurger').onclick = () => { if (!build.layers.length) { hint('Add at least one layer first.'); say('Add at least one layer first.'); return; }
  const { s, d } = extra(), L = ids();
  if (s && d) add({ type: 'combo', name: `${burgerName()} combo`, layers: L, side: s.id, drink: d.id, note: `${s.name} and ${d.name.toLowerCase()}`, price: priceOf(L) + s.price + d.price - SAVING, cal: calOf(L) + s.cal + d.cal });
  else { add({ type: 'burger', name: burgerName(), layers: L, price: priceOf(L), cal: calOf(L) }); if (s || d) addItem((s || d).id); }
  const t = s && d ? `${burgerName()} combo is in your order.` : s || d ? `${burgerName()} and ${(s || d).name.toLowerCase()} are in your order.` : `${burgerName()} is in your order.`; hint(t); say(t); };
$('#toCombo').onclick = () => { const x = state.extras, both = x.side && x.drink;
  if (both) { x.side = x.drink = ''; hint(''); say('Just the burger.'); }
  else { x.side = x.side || state.combo.side; x.drink = x.drink || state.combo.drink; slide($('.combo-grp').offsetLeft - pad());
    const { s, d } = extra(), t = `${s.name} and ${d.name.toLowerCase()} added. Swap them in the tray.`; hint(t); say(`${t} Combo, ${peso(SAVING)} off.`); }
  drawTotal(); save(); };
$('#burgerName').addEventListener('input', () => save());

/* ---------- start ---------- */
let rz; const redraw = () => { clearTimeout(rz); rz = setTimeout(() => { drawBuild(); railState(); }, 120); };
addEventListener('resize', redraw); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(redraw).observe(stage);
function fromState() { build.layers = (state.layers || []).map(id => ({ k: build.next++, id })); $('#burgerName').value = state.name; glow(null); drawBuild(); drawList(); PB.badge(false, true); }
PB.badge(false, true); drawBuild(); drawCards(); railState();
PB.boot(back => {
  const sig = SIGS.find(s => s.id === location.hash.slice(1)), fresh = state.layers == null;
  PB.pulls.push(() => { state.layers = ids(); state.name = $('#burgerName').value.slice(0, 28); });      // from here on, the burger on this page is the one that is saved
  if (sig && state.applied !== sig.id) { state.applied = sig.id; PB.badge(false, true); setBuild(sig.layers, sig.name); hint(`${sig.name} is loaded. Change anything you like.`); }   // a signature opened from the home page, loaded once
  else if (fresh) setBuild(SIGS[0].layers, '');
  else fromState();
  save(); railState();
});
PB.again.push(fromState);
window.__burger = { build, state, cart: PB.cart, order: PB.order, add, addLayer, setBuild, takeOff, openDrawer: PB.openDrawer, slots: PB.slots, dnd,
  yOf: i => screenY(build.layers[i].id, sequence(ids())[i + 2].off), grabY: i => screenY(build.layers[i].id, sequence(ids())[i + 2].off) + geo.fit * geo.fh * .04 };
}
