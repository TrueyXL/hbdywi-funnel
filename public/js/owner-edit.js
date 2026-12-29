// The website editor on /owner. The real home page opens in a frame; she taps words or photos and sees every
// change there before publishing. Nothing goes live until Publish. Drafts are kept on this device.
import { THEMES } from './common.js?v=202612291154';
import { ACTIVATION_DATES, AMAZON_URL } from './api.js?v=202612291154';
import { ZOOM } from './shop.js?v=202612291154';
import { colorProblem } from './colors.js?v=202612291154';
import { call, esc, $, $$, toast, working, shrink } from './owner-api.js?v=202612291154';

const DRAFT = 'hb_owner_draft', TOOLS = { words: 'Words & photos', colors: 'Colors', layout: 'Layout', dates: 'Dates & links', quotes: 'Testimonials', bar: 'Announcement', history: 'History' };
const NAMES = { 'you-or-statement': 'Quote from the book', paths: 'Choose your next step', activation: 'Free Activation', book: 'The book and checkout', cohort: 'Guided Cohort', groups: 'Accountability Circles', band: 'Photo banner', excerpt: 'Read the first pages', author: 'About you', 'testimonials-wrap': 'Testimonials' };
const LOOKS = { top: ['Top of the page', { '': 'Book on the right', flip: 'Book on the left', center: 'Centered' }], book: ['The book', { '': 'Cover on the left', flip: 'Cover on the right', center: 'Centered' }],
  author: ['About you', { '': 'Photo on the left', flip: 'Photo on the right', center: 'Centered' }], 'testimonials-wrap': ['Testimonials', { '': 'Swipe sideways', grid: 'Side by side', stack: 'One per row' }] };
const START = { main: '#66061e', accent: '#b2050a', button: '#f4b618', background: '#fcf4e8' };
let S = null, off = null;
const clone = (x) => JSON.parse(JSON.stringify(x || {})), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const doc = () => S?.frame.contentDocument;

export function leaveEditor() { off?.(); off = null; S = null; }

export async function editView(app, { ask }) {
  app.innerHTML = '<p class="loading">Opening your website…</p>';
  const my = (S = { ask, tool: 'words' });
  let r; try { r = await call('content'); } catch (e) { if (S === my) { app.innerHTML = `<div class="login"><h1>The editor isn’t available</h1><p>${esc(e.message)}</p></div>`; } return; }
  if (S !== my) return;
  S.base = r.base; S.live = clone(r.content); S.draft = clone(r.content);
  try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d) { S.draft = d.base === S.base ? d.draft : rebase(d.live, d.draft, S.live); if (!same(S.draft, S.live)) toast('Your unpublished changes are still here.'); } } catch {}
  app.innerHTML = `<div class="ed"><div class="ed-bar"><div class="ed-tools" role="tablist">${Object.entries(TOOLS).map(([k, v]) => `<button type="button" role="tab" data-tool="${k}">${v}</button>`).join('')}</div>
      <div class="ed-go"><button class="quiet" id="drop" type="button">Discard</button><button class="btn" id="pub" type="button">Publish</button></div></div>
    <iframe title="Your website" src="./?edit=1&skip=1"></iframe><div class="ed-panel" id="panel"></div></div>`;
  S.frame = $('iframe', app);
  const ready = () => { hook(); push(); }; addEventListener('hb:ready', ready); off = () => removeEventListener('hb:ready', ready);
  $$('[data-tool]', app).forEach((b) => (b.onclick = () => tool(b.dataset.tool)));
  $('#pub').onclick = (e) => publish(e.target);
  $('#drop').onclick = (e) => { const b = e.target; if (b.dataset.sure) { S.draft = clone(S.live); changed(); tool(S.tool); toast('Changes discarded.'); return; } b.dataset.sure = 1; b.textContent = 'Tap again to discard'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Discard'; }, 3000); };
  tool('words'); buttons();
}

/** Someone published in the meantime: put only her own changes on top of the new version. */
function rebase(was, mine, now) {
  const out = clone(now);
  for (const k of new Set([...Object.keys(was || {}), ...Object.keys(mine || {})])) {
    if (same(was[k], mine[k])) continue;
    if (['text', 'photos', 'links'].includes(k)) { out[k] = { ...out[k] }; for (const j of new Set([...Object.keys(was[k] || {}), ...Object.keys(mine[k] || {})])) if (!same(was[k]?.[j], mine[k]?.[j])) { if (mine[k]?.[j] == null) delete out[k][j]; else out[k][j] = mine[k][j]; } }
    else if (mine[k] == null) delete out[k]; else out[k] = clone(mine[k]);
  }
  return out;
}
function push() { const w = S?.frame.contentWindow; if (!w || !doc()?.documentElement.dataset.ready) return;
  const d = clone(S.draft); for (const k in d.photos || {}) d.photos[k] = S.shown?.[d.photos[k]] || d.photos[k]; // a new photo takes a minute to reach the website
  w.dispatchEvent(new w.CustomEvent('hb:draft', { detail: d })); }
function prune() { for (const k of ['text', 'photos', 'links', 'layout']) if (S.draft[k] && !Object.keys(S.draft[k]).length) delete S.draft[k]; }
function changed() { prune(); try { same(S.draft, S.live) ? localStorage.removeItem(DRAFT) : localStorage.setItem(DRAFT, JSON.stringify({ base: S.base, live: S.live, draft: S.draft })); } catch {} push(); buttons(); }
function what() { const L = { text: 'words', photos: 'photos', theme: 'colors', layout: 'layout', dates: 'Activation dates', links: 'links', testimonials: 'testimonials', bar: 'announcement' }; return Object.keys(L).filter((k) => !same(S.draft[k], S.live[k])).map((k) => L[k]); }
function buttons() { const w = what(); $('#pub').disabled = !w.length; $('#drop').hidden = !w.length; }
const set = (group, key, val) => { S.draft[group] ||= {}; if (val) S.draft[group][key] = val; else delete S.draft[group][key]; changed(); };

async function publish(btn) {
  const p = S.draft.theme?.preset === 'custom' && colorProblem(S.draft.theme.colors); if (p) { tool('colors'); return toast(p, true); }
  await working(btn, 'Publishing…', async () => {
    const my = S, w = what().join(', ');
    // photos are uploaded only now, so trying a few out costs nothing
    for (const [k, v] of Object.entries(S.draft.photos || {})) if (v.startsWith('data:')) { const up = await call('photo', { data: v.split(',')[1] }); (S.shown ||= {})[up.path] = v; S.draft.photos[k] = up.path; }
    try { const r = await call('publish', { base: S.base, content: S.draft, summary: 'Changed ' + w }); if (S !== my) return; S.base = r.base; S.live = clone(r.content); S.draft = clone(r.content); }
    catch (e) { if (!e.conflict) { if (S === my) changed(); throw e; }
      const r = await call('content'); S.draft = rebase(S.live, S.draft, r.content); S.live = clone(r.content); S.base = r.base; changed(); throw new Error('The website was changed somewhere else. Your changes are now on top of the new version. Check them, then publish again.'); }
    changed(); tool(S.tool); toast('Published. It’s on your website in a few minutes.');
  });
  if (S) buttons();
}

// ---------------------------------------------------------------- tapping the page
function hook() {
  const d = doc(), st = d.createElement('style');
  st.textContent = '[data-edit]{outline:1.5px dashed rgba(244,182,24,.75);outline-offset:4px;cursor:text!important}[data-edit]:hover,[data-on]{outline:2.5px solid #f4b618!important}[data-edit-photo]{cursor:pointer}';
  d.head.append(st);
  for (const ev of ['submit', 'keydown']) d.addEventListener(ev, (e) => { if (ev === 'submit' || (e.key === 'Enter' && e.target.matches?.('a,button,input'))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  for (const ev of ['pointerdown', 'mousedown', 'change']) d.addEventListener(ev, (e) => { if (e.target.closest?.('form')) e.stopImmediatePropagation(); }, true);
  d.addEventListener('click', (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const t = e.target, el = t.closest('[data-edit]'); mark(el);
    if (el) return words(el);
    if (t.closest('.ann')) return tool('bar');
    if (t.closest('#testimonials')) return tool('quotes');
    if (t.closest('#act-dates')) return tool('dates');
    const ph = t.closest('[data-edit-photo]'); if (ph) return photo(ph.dataset.editPhoto);
    const near = t.closest('p,h1,h2,h3,li,button,a,label,img,.price,.bh-top') || t, text = (near.innerText || near.alt || '').replace(/\s+/g, ' ').trim().slice(0, 120), sec = t.closest('section[id]');
    if (!text) return;
    tool('words'); const id = sec?.id;
    $('#panel').innerHTML = `<h2>Truey changes this part</h2><p>“${esc(text)}”</p><p class="muted">Prices, checkout, forms and legal wording are kept safe here.</p><button class="btn" type="button">Ask Truey to change it</button>`;
    $('#panel .btn').onclick = () => S.ask({ where: `${LOOKS[id]?.[0] || NAMES[id] || 'Home page'}: “${text}”`, what: '' });
  }, true);
}
function mark(el) { $$('[data-on]', doc()).forEach((x) => x.removeAttribute('data-on')); el?.setAttribute('data-on', ''); }
function textOf(el) { return [...el.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.nodeType !== 1 || n.matches('.arr') ? '' : n.matches('em,b,i,strong') ? `*${n.textContent}*` : n.textContent)).join('').replace(/\s+/g, ' ').trim(); }
function words(el) {
  tool('words'); const k = el.dataset.edit, now = textOf(el);
  $('#panel').innerHTML = `<h2>Change these words</h2><textarea rows="${now.length > 90 ? 5 : 2}" maxlength="1500" aria-label="Words">${esc(now)}</textarea>${/\*/.test(now) ? '<p class="muted">Words between *stars* stand out on the page.</p>' : ''}
    <button class="quiet" type="button" ${S.draft.text?.[k] ? '' : 'hidden'}>Back to the original words</button>`;
  const ta = $('#panel textarea'), back = $('#panel .quiet');
  ta.oninput = () => { set('text', k, ta.value.trim()); back.hidden = !S.draft.text?.[k]; };
  back.onclick = () => { set('text', k, ''); ta.value = textOf(doc().querySelector(`[data-edit="${k}"]`)); back.hidden = true; };
  if (matchMedia('(min-width: 900px)').matches) ta.focus();
}
function photo(k) {
  tool('words');
  $('#panel').innerHTML = `<h2>${k === 'author' ? 'Your photo' : 'Banner photo'}</h2><label class="btn">Choose a photo<input type="file" accept="image/*" class="sr"></label>
    <button class="quiet" type="button" ${S.draft.photos?.[k] ? '' : 'hidden'}>Back to the original photo</button>`;
  $('#panel input').onchange = async (e) => { try { set('photos', k, 'data:image/jpeg;base64,' + await shrink(e.target.files[0], k === 'band' ? 2000 : 1200)); photo(k); } catch (x) { toast(x.message, true); } };
  $('#panel .quiet').onclick = () => { set('photos', k, ''); photo(k); };
}

// ---------------------------------------------------------------- tools
function tool(t) {
  S.tool = t; $$('[data-tool]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tool === t));
  if (t !== 'words' && doc()) mark(null);
  ({ words: () => { $('#panel').innerHTML = '<h2>Tap any words or photo</h2><p class="muted">Tap something on the page to change it. Your visitors see nothing until you tap Publish.</p>'; }, colors, layout, dates, quotes, bar, history: past })[t]();
}
const jump = (id) => { const el = doc()?.getElementById(id), w = S?.frame.contentWindow; if (el) w.scrollTo({ top: el.getBoundingClientRect().top + w.scrollY - 60, behavior: 'instant' }); }; // scrollIntoView would move this page too

function colors() {
  const th = S.draft.theme || { preset: 'brand' }, c = th.colors || START;
  $('#panel').innerHTML = `<h2>Colors</h2><div class="looks">${Object.entries(THEMES).map(([k, t]) => `<button type="button" data-p="${k}" aria-pressed="${th.preset === k}"><i>${[t.deep, t.accent, t.gold, t.paper].map((x) => `<b style="background:${x}"></b>`).join('')}</i>${esc(t.label)}</button>`).join('')}</div>
    <h3>Or choose your own</h3><div class="pickers">${[['main', 'Main'], ['accent', 'Accent'], ['button', 'Buttons'], ['background', 'Background']].map(([k, l]) => `<label><input type="color" name="${k}" value="${c[k]}">${l}</label>`).join('')}</div><p class="warn" id="cp" hidden></p>`;
  const say = () => { const p = S.draft.theme?.preset === 'custom' ? colorProblem(S.draft.theme.colors) : ''; $('#cp').hidden = !p; $('#cp').textContent = p && p + ' It can’t be published like this.'; };
  $$('[data-p]').forEach((b) => (b.onclick = () => { if (b.dataset.p === 'brand') delete S.draft.theme; else S.draft.theme = { preset: b.dataset.p }; changed(); colors(); }));
  $$('.pickers input').forEach((i) => (i.oninput = () => { S.draft.theme = { preset: 'custom', colors: Object.fromEntries($$('.pickers input').map((x) => [x.name, x.value])) }; $$('[data-p]').forEach((b) => b.setAttribute('aria-pressed', false)); changed(); say(); }));
  say();
}

function layout() {
  const L = S.draft.layout || {}, order = L.order || Object.keys(NAMES), hidden = L.hidden || [];
  $('#panel').innerHTML = `<h2>Layout</h2><ol class="secs">${order.map((id, i) => `<li data-id="${id}" class="${hidden.includes(id) ? 'hid' : ''}"><span class="grip" aria-hidden="true">⠿</span><button class="nm" type="button">${NAMES[id]}</button>
      <button type="button" data-mv="-1" aria-label="Move ${NAMES[id]} up" ${i ? '' : 'disabled'}>↑</button><button type="button" data-mv="1" aria-label="Move ${NAMES[id]} down" ${i < order.length - 1 ? '' : 'disabled'}>↓</button>
      ${id === 'book' ? '<span class="eye muted">Always on</span>' : `<button class="eye" type="button" data-eye>${hidden.includes(id) ? 'Show' : 'Hide'}</button>`}</li>`).join('')}</ol>
    ${Object.entries(LOOKS).map(([id, [name, o]]) => `<label>${name}<select data-look="${id}">${Object.entries(o).map(([k, v]) => `<option value="${k}" ${(L.look?.[id] || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`).join('')}
    <button class="quiet" type="button" id="orig" ${S.draft.layout ? '' : 'hidden'}>Back to the original layout</button>`;
  const save = (p) => { const n = { ...S.draft.layout, ...p }; if (same(n.order, Object.keys(NAMES))) delete n.order; if (!n.hidden?.length) delete n.hidden; if (n.look && !Object.keys(n.look).length) delete n.look; S.draft.layout = n; const y = $('#panel').scrollTop; changed(); layout(); $('#panel').scrollTop = y; };
  $$('.secs li').forEach((li) => { const id = li.dataset.id, i = order.indexOf(id);
    $('.nm', li).onclick = () => jump(id);
    $$('[data-mv]', li).forEach((b) => (b.onclick = () => { const o = order.slice(), j = i + Number(b.dataset.mv); [o[i], o[j]] = [o[j], o[i]]; save({ order: o }); jump(id); $(`.secs [data-id="${id}"] [data-mv="${b.dataset.mv}"]`)?.focus(); }));
    if ($('[data-eye]', li)) $('[data-eye]', li).onclick = () => save({ hidden: hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id] });
    const g = $('.grip', li); g.onpointerdown = (e) => { e.preventDefault(); g.setPointerCapture(e.pointerId); li.classList.add('drag');
      g.onpointermove = (m) => { const over = $$('.secs li').find((x) => { const b = x.getBoundingClientRect(); return x !== li && m.clientY > b.top && m.clientY < b.bottom; }); if (over) { const b = over.getBoundingClientRect(); m.clientY < b.top + b.height / 2 ? over.before(li) : over.after(li); } };
      g.onpointerup = g.onpointercancel = () => { g.onpointermove = g.onpointerup = null; save({ order: $$('.secs li').map((x) => x.dataset.id) }); jump(id); }; }; });
  $$('[data-look]', $('#panel')).forEach((s) => (s.onchange = () => { const look = { ...S.draft.layout?.look }; if (s.value) look[s.dataset.look] = s.value; else delete look[s.dataset.look]; save({ look }); jump(s.dataset.look); }));
  $('#orig').onclick = () => { delete S.draft.layout; changed(); layout(); };
}

// Dates are typed and shown in Pacific time, whatever device she is on.
const PT = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
export function fromPT(v) { const guess = Date.parse(v + ':00Z'); if (!guess) return ''; let t = guess + 8 * 36e5; for (let i = 0; i < 2; i++) t += guess - Date.parse(PT(t) + ':00Z'); return new Date(t).toISOString(); }
function dates() {
  const list = (S.draft.dates || ACTIVATION_DATES).filter((t) => new Date(t).getTime() > Date.now() - 36e5), l = S.draft.links || {};
  $('#panel').innerHTML = `<h2>Activation dates</h2><p class="muted">Pacific time.</p>${list.map((t, i) => `<div class="dt"><input type="datetime-local" value="${PT(t)}" data-i="${i}" aria-label="Date ${i + 1}"><button type="button" class="quiet" data-rm="${i}">Remove</button></div>`).join('') || '<p>No dates. Visitors see “New dates are coming soon.”</p>'}
    <button class="btn line-btn" id="add" type="button">Add a date</button>
    <h3>Links</h3><label>Activation Zoom link<input name="zoom" type="url" value="${esc(l.zoom || ZOOM.activation)}"></label><p class="muted">People who already signed up get the new link in their reminders.</p><label>Amazon link<input name="amazon" type="url" value="${esc(l.amazon || AMAZON_URL)}"></label>`;
  const save = (d) => { S.draft.dates = d.filter(Boolean).map((t) => new Date(t).toISOString()).sort(); changed(); };
  $$('[data-i]').forEach((x) => (x.onchange = () => { const t = fromPT(x.value); if (!t) return; if (new Date(t) < Date.now()) return toast('That date has already passed.', true); save(list.map((o, i) => (i === Number(x.dataset.i) ? t : o))); }));
  $$('[data-rm]').forEach((b) => (b.onclick = () => { save(list.filter((_, i) => i !== Number(b.dataset.rm))); dates(); }));
  $('#add').onclick = () => { const after = Math.max(Date.now(), ...list.map((t) => new Date(t).getTime())); save([...list, fromPT(PT(after + 14 * 864e5).slice(0, 10) + 'T18:00')]); dates(); };
  $$('#panel input[type=url]').forEach((x) => (x.onchange = () => { const v = x.value.trim(); set('links', x.name, v === (x.name === 'zoom' ? ZOOM.activation : AMAZON_URL) ? '' : v); }));
  jump('activation');
}

function quotes() {
  const list = S.draft.testimonials || [];
  $('#panel').innerHTML = `<h2>Testimonials</h2><p class="muted">Only add words a real reader gave you permission to share.</p>${list.map((t, i) => `<fieldset data-q="${i}"><label>What they said<textarea rows="3" maxlength="600" name="quote">${esc(t.quote)}</textarea></label><label>Their name<input name="name" maxlength="80" value="${esc(t.name)}"></label>
    <div class="row"><label class="check"><input type="checkbox" name="hidden" ${t.hidden ? 'checked' : ''}> Hide</label><button class="quiet" type="button" data-rm>Remove</button></div></fieldset>`).join('')}<button class="btn line-btn" id="add" type="button">Add a testimonial</button>`;
  $$('[data-q]').forEach((f) => { const i = Number(f.dataset.q);
    f.oninput = () => { S.draft.testimonials = list.map((t, j) => (j === i ? { quote: $('[name=quote]', f).value, name: $('[name=name]', f).value, hidden: $('[name=hidden]', f).checked } : t)); list[i] = S.draft.testimonials[i]; changed(); };
    $('[data-rm]', f).onclick = () => { S.draft.testimonials = list.filter((_, j) => j !== i); if (!S.draft.testimonials.length && !S.live.testimonials) delete S.draft.testimonials; changed(); quotes(); }; });
  $('#add').onclick = () => { S.draft.testimonials = [...list, { quote: '', name: '', hidden: false }]; quotes(); $$('#panel textarea').at(-1).focus(); };
  if (list.length) jump('testimonials-wrap');
}

function bar() {
  const b = S.draft.bar || { on: true, text: '', href: '' };
  $('#panel').innerHTML = `<h2>Announcement</h2><p class="muted">One line across the top of your website.</p><label>Words<input name="text" maxlength="160" value="${esc(b.text)}"></label><label>When someone taps it<select name="go"><option value="">Nothing happens</option>
    ${[['#activation', 'Go to the free Activation'], ['#book', 'Go to the book'], ['#cohort', 'Go to the cohort'], ['link', 'Open a link']].map(([k, v]) => `<option value="${k}" ${b.href === k || (k === 'link' && /^https/.test(b.href)) ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label id="lk">Link<input name="href" type="url" placeholder="https://" value="${/^https/.test(b.href) ? esc(b.href) : ''}"></label><label class="check"><input type="checkbox" name="on" ${b.on ? 'checked' : ''}> Show it on the website</label>`;
  const p = $('#panel'), v = (n) => $(`[name=${n}]`, p), sync = () => ($('#lk').hidden = v('go').value !== 'link'); sync();
  p.oninput = () => { if (S?.tool !== 'bar') return (p.oninput = null); sync(); const href = v('go').value === 'link' ? v('href').value.trim() : v('go').value;
    if (v('text').value.trim()) S.draft.bar = { on: v('on').checked, text: v('text').value, href }; else delete S.draft.bar; changed(); };
}

async function past() {
  const p = $('#panel'); p.innerHTML = '<h2>History</h2><p class="muted">Loading…</p>';
  let h; try { h = (await call('history')).history; } catch (e) { p.innerHTML = `<h2>History</h2><p>${esc(e.message)}</p>`; return; }
  if (S?.tool !== 'history') return;
  p.innerHTML = `<h2>History</h2>${h.length ? h.map((x, i) => `<div class="line"><span><b>${esc(x.what)}</b><small>${new Date(x.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></span>${i ? `<button class="btn line-btn" type="button" data-id="${x.id}">Go back to this</button>` : '<small>Live now</small>'}</div>`).join('') + '<div class="line"><span><b>Original website</b></span><button class="btn line-btn" type="button" data-id="original">Go back to this</button></div>' : '<p class="muted">Nothing published yet.</p>'}`;
  $$('[data-id]', p).forEach((b) => (b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to confirm'; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sure; b.textContent = 'Go back to this'; } }, 3000); return; }
    working(b, 'Going back…', async () => { const r = await call('undo', { id: b.dataset.id, base: S.base }); S.base = r.base; S.live = clone(r.content); S.draft = clone(r.content); changed(); toast('Done. Your website is back to that version in a few minutes.'); past(); }); }));
}
