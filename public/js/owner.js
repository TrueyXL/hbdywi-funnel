// imanigreen.com/owner: login, dashboard, in-person orders, requests. The website editor is owner-edit.js.
/* global qrcode, google */
import { PRODUCTS } from './shop.js?v=202612291100';
import { call, session, GOOGLE_CLIENT_ID, esc, $, $$, toast, working, shrink } from './owner-api.js?v=202612291100';
import { editView, leaveEditor } from './owner-edit.js?v=202612291100';

const app = $('#app'), TABS = { home: 'Home', order: 'Send order', edit: 'Edit website', ask: 'Ask Truey' };
const SHARE = 'https://imanigreen.com/?skip=1#activation';
let dash = null, poll = 0, askDraft = {};
const usd = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: c % 100 ? 2 : 0 });
const day = (t) => (t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const full = (t) => new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' }) + ' PT';
const qr = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
const pname = (k, alt) => PRODUCTS[k]?.name || alt || k;
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

// ---------------------------------------------------------------- login
function loginView(email = '') {
  stop(); $('#tabs').hidden = $('#logout').hidden = true;
  app.innerHTML = `<form class="login" novalidate><h1>Welcome, Imani</h1>
    ${GOOGLE_CLIENT_ID ? '<div id="gbtn"></div><p class="or">or use your password</p>' : ''}
    <label>Email<input name="email" type="email" autocomplete="username" value="${esc(email)}"></label>
    <label>Password or one-time code<input name="secret" type="password" autocomplete="current-password"></label>
    <button class="btn wide">Log in</button>
    <button class="quiet" type="button" id="code">First time or forgot your password? Email me a code</button></form>`;
  const f = $('form', app);
  f.onsubmit = (e) => { e.preventDefault(); if (!okEmail(f.email.value)) return toast('Enter your email.', true);
    working($('.btn', f), 'Logging in…', async () => { const r = await call('login', { email: f.email.value, secret: f.secret.value }); r.mustSet ? passwordView(r.session) : enter(r.session); }); };
  $('#code').onclick = (e) => { if (!okEmail(f.email.value)) return toast('Type your email first, then tap this again.', true);
    working(e.target, 'Sending…', async () => { await call('reset', { email: f.email.value }); toast('If this is an owner email, a code is on its way. Type it in the password box.'); }); };
  if (GOOGLE_CLIENT_ID) googleButton();
}
function googleButton() {
  const draw = () => { const el = $('#gbtn'); if (!el) return;
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: async ({ credential }) => { try { enter((await call('google', { token: credential })).session); } catch (e) { toast(e.message, true); } } });
    google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', width: 300, text: 'signin_with' }); };
  if (window.google?.accounts) return draw();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = draw; document.head.append(s);
}
function passwordView(temp) {
  app.innerHTML = `<form class="login" novalidate><h1>Choose your password</h1><label>New password (8 or more characters)<input name="a" type="password" autocomplete="new-password"></label>
    <label>Type it again<input name="b" type="password" autocomplete="new-password"></label><button class="btn wide">Save and continue</button></form>`;
  const f = $('form', app);
  f.onsubmit = (e) => { e.preventDefault(); if (f.a.value.length < 8) return toast('Use at least 8 characters.', true); if (f.a.value !== f.b.value) return toast('The two passwords don’t match.', true);
    working($('.btn', f), 'Saving…', async () => enter((await call('setpw', { session: temp, pw: f.a.value })).session)); };
}
function enter(s) { $('#toast').className = ''; session.set(s); start(); }

// ---------------------------------------------------------------- shell
function stop() { clearInterval(poll); poll = 0; leaveEditor(); document.body.classList.remove('editing'); }
export function go(tab) { if (location.hash.slice(1) === tab) show(); else location.hash = tab; }
async function show() {
  if (!dash) return;
  const tab = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
  stop(); $$('#tabs a').forEach((a) => (a.getAttribute('href') === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  scrollTo(0, 0);
  if (tab === 'home') homeView(); else if (tab === 'order') orderView(); else if (tab === 'ask') askView();
  else { document.body.classList.add('editing'); editView(app, { ask: (d) => { askDraft = d; go('ask'); } }); }
}
async function start() {
  app.innerHTML = '<p class="loading">Loading your page…</p>';
  try { dash = await call('dash'); } catch (e) { if (!session.get()) return loginView();
    app.innerHTML = `<div class="login"><h1>Couldn’t load</h1><p>${esc(e.message)}</p><button class="btn">Try again</button></div>`; $('.btn', app).onclick = start; return; }
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<a href="#${k}">${v}</a>`).join(''); $('#tabs').hidden = $('#logout').hidden = false;
  show();
}
const refresh = async () => { dash = await call('dash'); };

// ---------------------------------------------------------------- home
function homeView() {
  const d = dash, t = d.todo, todo = [
    ...t.meetings.map((m) => `<li><b>${esc(m.leader)}</b>’s circle reached 5 and asked for a meeting. <a href="mailto:${esc(m.email)}">Email ${esc(m.email)}</a></li>`),
    t.unsent ? `<li>${t.unsent} order email${t.unsent > 1 ? 's' : ''} not sent yet. See Orders below.</li>` : '',
    ...t.requests.filter((r) => r.status === 'Needs your answer').map((r) => `<li>Truey has a question: “${esc(r.reply)}” <a href="#ask">Open</a></li>`),
    t.audio ? `<li>${t.audio} ${t.audio > 1 ? 'people are' : 'person is'} waiting for the audiobook.</li>` : ''].filter(Boolean).join('');
  app.innerHTML = `<section class="hello"><h1>${new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}, Imani</h1>
      <button class="quiet" id="rf" type="button">Refresh</button></section>
    <section class="money"><div><span>Sales this month</span><b>${usd(d.sum.month)}</b><small>${d.sum.monthOrders} order${d.sum.monthOrders === 1 ? '' : 's'}</small></div>
      <div><span>All time</span><b>${usd(d.sum.all)}</b><small>${d.sum.allOrders} order${d.sum.allOrders === 1 ? '' : 's'}</small></div></section>
    <p class="note">Gifts count as $0. Refunds made in Stripe aren’t taken off.</p>
    ${todo ? `<section class="todo"><h2>Needs you</h2><ul>${todo}</ul></section>` : ''}
    <section><h2>Free Activation</h2>
      ${d.activations.length ? d.activations.map((s) => `<details class="line"><summary><span>${full(s.at)}</span><b>${s.people.length} signed up</b></summary><p>${s.people.map((p) => `${esc(p.name)} · ${esc(p.email)}`).join('<br>')}</p></details>`).join('') : '<p class="muted">Nobody has signed up for an upcoming date yet.</p>'}
      <div class="row"><button class="btn" id="share" type="button">Share the sign-up link</button><button class="btn line-btn" id="shareqr" type="button">Show QR code</button>${/^https:\/\//.test(d.zoom) ? `<a class="btn line-btn" href="${esc(d.zoom)}" target="_blank" rel="noopener">Open Zoom</a>` : ''}</div></section>
    <section><h2>Orders</h2><div id="orders"></div></section>
    <section><h2>Accountability Circles</h2>${d.circles.length ? d.circles.map((c) => `<div class="line circle"><span><b>${esc(c.circle)}</b><small>${esc(c.leader)} · code ${esc(c.ref)}</small></span>
      <span class="prog"><meter min="0" max="${c.need}" value="${Math.min(c.count, c.need)}">${c.count} of ${c.need}</meter><small>${c.count >= c.need ? esc(c.meeting || 'Meeting unlocked') : `${c.count} of ${c.need}`}</small></span></div>`).join('') : '<p class="muted">No circles yet.</p>'}</section>
    <section><h2>New people</h2>${d.leads.length ? d.leads.slice(0, 12).map((l) => `<div class="line"><span><b>${esc(l.name || l.email)}</b><small>${esc(l.email)}${l.it ? ` · wants: ${esc(l.it)}` : ''}</small></span><small>${day(l.at)}</small></div>`).join('') : '<p class="muted">Nobody yet.</p>'}</section>
    <section><h2>What sells</h2>${Object.entries(d.by).sort((a, b) => b[1].cents - a[1].cents).map(([k, v]) => `<div class="line"><span>${esc(pname(k, 'Other'))}</span><span><b>${usd(v.cents)}</b> <small>${v.count} sold</small></span></div>`).join('') || '<p class="muted">Nothing yet.</p>'}</section>`;
  $('#rf').onclick = (e) => working(e.target, 'Refreshing…', async () => { await refresh(); homeView(); });
  $('#share').onclick = async () => { const s = { title: 'Free 45-Minute Activation with Imani Green', url: SHARE };
    if (navigator.share) { try { await navigator.share(s); } catch {} return; }
    try { await navigator.clipboard.writeText(SHARE); toast('Link copied.'); } catch { prompt2(SHARE); } };
  $('#shareqr').onclick = () => dialog(`<h2>Free Activation sign-up</h2><div class="qr">${qr(SHARE)}</div><p class="muted">People scan this with their phone camera.</p>`);
  orders(8);
}
const prompt2 = (t) => dialog(`<h2>Copy this link</h2><input readonly value="${esc(t)}">`);
function orders(n) {
  const list = dash.orders, el = $('#orders');
  el.innerHTML = (list.slice(0, n).map((o, i) => `<details class="line"><summary><span><b>${esc(o.name || o.email)}</b><small>${esc(pname(o.product, o.productName))}</small></span><span><b>${esc(o.price)}</b><small class="${o.status === 'Sent' || !o.status ? '' : 'bad'}">${o.status === 'Sent' || !o.status ? day(o.at) : esc(o.status)}</small></span></summary>
    <p>${esc(o.email)}<br>${day(o.at)} · ${esc(o.flow || '')}</p><div class="row"><button class="btn line-btn" data-re="${i}" type="button">Resend email</button><button class="btn line-btn" data-fix="${i}" type="button">Fix the email address</button></div></details>`).join('') || '<p class="muted">No orders yet.</p>')
    + (list.length > n ? `<button class="quiet" id="more" type="button">Show more</button>` : '');
  if ($('#more')) $('#more').onclick = () => orders(n + 20);
  const done = async (r) => { toast(sentText(r.status), r.status !== 'Sent'); try { await refresh(); homeView(); } catch {} };
  $$('[data-re]', el).forEach((b) => (b.onclick = () => { const o = list[b.dataset.re]; working(b, 'Sending…', async () => done(await call('resend', { row: o.row, email: o.email }))); }));
  $$('[data-fix]', el).forEach((b) => (b.onclick = () => { const o = list[b.dataset.fix], dlg = dialog(`<h2>Fix the email address</h2><p>Now: ${esc(o.email)}</p><label>Correct email<input name="to" type="email" autocomplete="off"></label><p class="muted">The order is sent to the new address. The first email can’t be called back.</p><button class="btn wide" type="button">Save and send</button>`);
    $('.btn', dlg).onclick = (e) => { const to = $('input', dlg).value; if (!okEmail(to)) return toast('That email doesn’t look right.', true); working(e.target, 'Sending…', async () => { const r = await call('fixemail', { row: o.row, email: o.email, to }); dlg.close(); done(r); }); }; }));
}
const sentText = (s) => ({ Sent: 'Sent.', Waiting: 'Saved. Gmail’s daily limit is reached, so it goes out tomorrow morning.', 'Not sent': 'Saved, but the email didn’t go out. Try Resend from Home.' }[s] || 'Saved.');
export function dialog(html) {
  const d = document.createElement('dialog'); d.innerHTML = `<button class="x" aria-label="Close" type="button">×</button>${html}`; document.body.append(d);
  $('.x', d).onclick = () => d.close(); d.onclick = (e) => e.target === d && d.close(); d.onclose = () => d.remove(); d.showModal(); return d;
}

// ---------------------------------------------------------------- send an order
function orderView(keep = {}) {
  clearInterval(poll);
  const P = Object.entries(PRODUCTS), v = { product: 'bundle', how: 'paid', method: 'cash', ...keep };
  const price = (k) => PRODUCTS[k].price.replace('$', '');
  const radio = (n, k, t, s = '') => `<label class="pick"><input type="radio" name="${n}" value="${k}" ${v[n] === k ? 'checked' : ''}><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`;
  app.innerHTML = `<form class="order" novalidate><h1>Send an order</h1>
    ${dash.quota < 15 ? `<p class="warn">Gmail can send ${dash.quota} more email${dash.quota === 1 ? '' : 's'} today. After that, orders are saved and go out tomorrow morning.</p>` : ''}
    <label>Their name<input name="name" autocomplete="off" value="${esc(v.name || '')}"></label>
    <label>Their email<input name="email" type="email" inputmode="email" autocomplete="off" autocapitalize="off" value="${esc(v.email || '')}"></label>
    <fieldset><legend>Product</legend>${P.map(([k, p]) => radio('product', k, p.name, p.price + (['audio', 'bundle'].includes(k) ? ' · audiobook follows when it’s ready' : ''))).join('')}</fieldset>
    <fieldset class="how"><legend>Payment</legend>${radio('how', 'paid', 'Already paid')}${radio('how', 'qr', 'Pay now', 'They scan a code')}${radio('how', 'gift', 'Gift', 'Free')}</fieldset>
    <div id="paidbox"><fieldset class="how"><legend>How did they pay?</legend>${radio('method', 'cash', 'Cash')}${radio('method', 'zelle', 'Zelle')}${radio('method', 'other', 'Other')}</fieldset>
      <label>Amount they paid ($)<input name="amount" inputmode="decimal" value="${esc(v.amount || price(v.product))}"></label></div>
    <details ${v.ref ? 'open' : ''}><summary>They belong to an Accountability Circle</summary><label>Circle<select name="ref"><option value="">None</option>${dash.circles.map((c) => `<option value="${esc(c.ref)}" ${v.ref === c.ref ? 'selected' : ''}>${esc(c.circle)} (${esc(c.leader)})</option>`).join('')}</select></label></details>
    <button class="btn wide">Continue</button></form>`;
  const f = $('form', app); let touched = !!v.amount;
  f.amount.oninput = () => (touched = true);
  const sync = (e) => { if (e?.target.name === 'product' && !touched) f.amount.value = price(f.product.value); $('#paidbox').hidden = f.how.value !== 'paid'; }; f.onchange = sync; sync();
  f.onsubmit = (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(f)); d.amount = String(d.amount).replace(/[$,\s]/g, '');
    if (!d.name.trim()) return toast('Add their name.', true); if (!okEmail(d.email)) return toast('That email doesn’t look right.', true);
    if (d.how === 'paid' && !(Number(d.amount) > 0)) return toast('Enter the amount they paid.', true);
    d.how === 'qr' ? qrView(d) : confirmView(d); };
}
function confirmView(d) {
  const id = crypto.randomUUID();
  app.innerHTML = `<div class="order"><h1>Check the email</h1><p class="big">${esc(d.email.trim())}</p><p>${esc(d.name)} gets the <b>${esc(PRODUCTS[d.product].name)}</b>, ${d.how === 'gift' ? 'as a gift' : `paid $${esc(d.amount)} by ${d.method === 'zelle' ? 'Zelle' : esc(d.method)}`}.</p>
    <button class="btn wide" id="send">Send the order</button><button class="quiet" id="back" type="button">Go back and change it</button></div>`;
  $('#back').onclick = () => orderView(d);
  $('#send').onclick = (e) => working(e.target, 'Sending…', async () => { const r = await call('order', { ...d, id }); doneView(d, r.status); });
}
function doneView(d, status) {
  app.innerHTML = `<div class="order center"><h1>${status === 'Sent' ? 'Order sent' : 'Order saved'}</h1><p>${status === 'Sent' ? `${esc(d.name)} has an email at <b>${esc(d.email.trim())}</b> with everything in it.` : esc(sentText(status))}</p><button class="btn wide">Send another</button><a class="quiet" href="#home">Back to Home</a></div>`;
  $('.btn', app).onclick = () => orderView(); refresh().catch(() => {});
}
function qrView(d) {
  const u = new URL(PRODUCTS[d.product].url), since = Date.now(); u.searchParams.set('prefilled_email', d.email.trim()); if (d.ref) u.searchParams.set('client_reference_id', 'circle-' + d.ref);
  app.innerHTML = `<div class="order center"><h1>Scan to pay ${esc(PRODUCTS[d.product].price)}</h1><p>${esc(PRODUCTS[d.product].name)} for ${esc(d.name)}</p><div class="qr">${qr(u.href)}</div>
    <p id="wait" class="muted" role="status">Waiting for the payment. Their email sends itself.</p><button class="quiet" id="back" type="button">Go back</button></div>`;
  $('#back').onclick = () => orderView(d);
  let n = 0; poll = setInterval(async () => { if (document.hidden) return; if (++n > 75) { clearInterval(poll); if ($('#wait')) $('#wait').textContent = 'Stopped checking. If they pay later, the order still sends itself and shows on Home.'; return; }
    try { const r = await call('paid', { email: d.email, product: d.product, since }); if (r.paid && $('#wait') && poll) { clearInterval(poll); doneView(d, 'Sent'); toast('Payment received.'); } } catch {} }, 8000);
}

// ---------------------------------------------------------------- ask Truey
function askView() {
  const open = dash.todo.requests;
  app.innerHTML = `<form class="order" novalidate><h1>Ask Truey</h1><p>For prices, new products, payment links and anything the editor can’t change.</p>
    <label>What would you like changed?<textarea name="what" rows="5">${esc(askDraft.what || '')}</textarea></label>
    <label>Where on the website? (optional)<input name="where" value="${esc(askDraft.where || '')}"></label>
    <label>Photo or screenshot (optional)<input name="photo" type="file" accept="image/*"></label>
    <label class="check"><input name="urgent" type="checkbox"> This is urgent</label><button class="btn wide">Send to Truey</button></form>
    <section class="reqs"><h2>Your requests</h2><div id="reqs"></div></section>`;
  const f = $('form', app); f.oninput = () => { askDraft = { what: f.what.value, where: f.where.value }; };
  list(open);
  call('requests').then((r) => $('#reqs') && list(r.requests)).catch(() => {});
  f.onsubmit = (e) => { e.preventDefault(); if (f.what.value.trim().length < 5) return toast('Tell Truey what you’d like changed.', true);
    working($('.btn', f), 'Sending…', async () => { const photo = f.photo.files[0] ? await shrink(f.photo.files[0]) : ''; const r = await call('ask', { what: f.what.value, where: f.where.value, urgent: f.urgent.checked, photo });
      askDraft = {}; toast(r.emailed ? 'Sent to Truey.' : 'Saved. The email didn’t go out, but Truey can see it in the list.'); await refresh().catch(() => {}); askView(); }); };
  function list(rs) {
    $('#reqs').innerHTML = rs.length ? rs.map((r) => `<div class="line req"><span><b>${esc(r.what)}</b><small>${day(r.at)}${r.where ? ' · ' + esc(r.where) : ''}</small>${r.reply ? `<small>Truey: ${esc(r.reply)}</small>` : ''}
      ${dash.team ? `<span class="row"><select data-id="${esc(r.id)}">${['New', 'Working on it', 'Needs your answer', 'Done'].map((s) => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select><input placeholder="Message to Imani" value="${esc(r.reply)}"><button class="btn line-btn" data-save type="button">Save</button></span>` : ''}</span><small class="st">${esc(r.status)}</small></div>`).join('') : '<p class="muted">No requests yet.</p>';
    $$('[data-save]').forEach((b) => (b.onclick = () => working(b, 'Saving…', async () => { const w = b.parentElement, r = await call('request', { id: $('select', w).dataset.id, status: $('select', w).value, reply: $('input', w).value }); toast('Saved.'); list(r.requests); })));
  }
}

$('#logout').onclick = () => { session.set(''); dash = null; loginView(); };
addEventListener('owner:out', () => { dash = null; loginView(); });
addEventListener('hashchange', show);
session.get() ? start() : loginView();
