import { $, $$, fmt, fmtDate, fmtTime, tzName, viewerTz, money, esc, formData, busy, say, store, header, applyTheme, BLOOM_SVG } from './common.js?v=202612031332';
import { api, track, amazonHref, demoBar, DEMO } from './api.js?v=202612031332';
import { startAmbient, startEmbers } from './ambient.js?v=202612031332';
import { runGate, recommend, firePhrase, WAITING, BLOCKERS } from './gate.js?v=202612031332';
import { initMotion, playHero } from './motion.js?v=202612031332';

demoBar();
header();
$$('[data-bloom]').forEach((el) => (el.outerHTML = BLOOM_SVG));
$('#yr').textContent = new Date().getFullYear();
track('page_view');

const tz = viewerTz();
let cfg = null;

function bind(key, value) { if (value) $$(`[data-bind="${key}"]`).forEach((el) => (el.textContent = value)); }

async function load() {
  try { cfg = await api('config'); } catch (e) { $('#act-dates').innerHTML = `<p class="msg err">Couldn't load dates. Please refresh.</p>`; return; }
  const { site, book, activation, cohort, visit } = cfg;
  if (site.theme) applyTheme(site.theme);
  bind('brand', site.brand); bind('author', site.author); bind('updates_list_name', site.updates_list_name);
  bind('threshold', visit.threshold);
  if (book) {
    const real = (v) => v && !String(v).includes('{{');
    if (real(book.title)) { bind('title', book.title); document.title = `${book.title} · ${site.author}`; }
    if (real(book.promise)) bind('promise', book.promise);
    bind('subtitle_or_promise', real(book.promise) ? book.promise : null);
    bind('author_line', `${site.author} · Volume One`);
    if (real(book.cover_url)) $$('.cover').forEach((c) => (c.innerHTML = `<img src="${esc(book.cover_url)}" alt="${esc(book.title)} book cover">`));
    const fm = book.formats || [];
    $$('#buy-buttons [data-amazon]').forEach((a) => { if (fm.length && !fm.includes(a.dataset.amazon)) a.remove(); });
  }
  renderAuthor(site); renderExcerpt(site.excerpt);
  const ts = (site.testimonials || []).filter((t) => t.quote);
  if (ts.length) {
    $('#testimonials').innerHTML = ts.map((t) => `<figure class="card quote-card reveal in"><blockquote class="quote">“${esc(t.quote)}”</blockquote><figcaption class="small muted">${esc(t.name || '')}</figcaption></figure>`).join('');
    $('#testimonials-wrap').classList.remove('hidden');
  }
  renderActivation(activation);
  renderCohorts(cohort);
}

// paragraphs from plain text (blank line = new paragraph), escaped
const paras = (txt) => String(txt || '').trim().split(/\n\s*\n/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const realUrl = (u) => /^https:\/\//.test(u || '');

function renderAuthor(site) {
  if (realUrl(site.author_photo_url)) $('#author-photo').innerHTML = `<img src="${esc(site.author_photo_url)}" alt="${esc(site.author)}, author" loading="lazy">`;
  if (site.author_bio && !site.author_bio.includes('{{')) $('#author-bio').innerHTML = paras(site.author_bio);
}
function renderExcerpt(x) {
  if (!x) return;
  if (x.title) bind('excerpt_title', x.title);
  if (x.text?.trim()) $('#excerpt-body').innerHTML = paras(x.text);
  if (realUrl(x.pdf_url)) { const a = $('#excerpt-pdf'); a.href = x.pdf_url; a.classList.remove('hidden'); }
}

// ---------------- activation ----------------
function renderActivation(a) {
  $('#act-tz').textContent = `· times in ${tzName(tz)}`;
  const box = $('#act-dates');
  if (!a.enabled || !a.sessions.length) { box.innerHTML = '<p class="muted">New dates are coming soon. Check back shortly.</p>'; return; }
  box.innerHTML = a.sessions.map((s, i) => `
    <label class="chip"><input type="radio" name="session_id" value="${esc(s.id)}" ${s.full ? 'disabled' : ''} ${i === 0 && !s.full ? 'checked' : ''} required>
      <span><b>${esc(fmtDate(s.starts_at, tz).replace(/, \d{4}$/, ''))}</b><small>${esc(fmtTime(s.starts_at, tz))} · ${s.duration_min} min${s.full ? ' · full' : s.seats_left != null && s.seats_left <= 10 ? ` · ${s.seats_left} left` : ''}</small></span></label>`).join('');
}

$('#act-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, btn = f.querySelector('button[type=submit]'), msg = $('#act-msg');
  const d = formData(f);
  if (!d.session_id) return say(msg, 'Please choose a session date.');
  if (!d.first_name?.trim() || !f.email.checkValidity()) return say(msg, 'Please enter your first name and a valid email.');
  busy(btn, true, 'Reserving…'); say(msg, '');
  try {
    const s = cfg.activation.sessions.find((x) => x.id === d.session_id);
    if (!d.website) await notifyImani(d, s); // honeypot filled = bot, skip the email
    const r = await api('activation/register', { method: 'POST', body: { ...d, tz } });
    f.innerHTML = `<div class="center stack" role="status"><div style="font-size:2.4rem">🌸</div><h3>${r.already_registered ? "You're already registered!" : "You're in!"}</h3>
      <p>Your seat is saved. Imani will email your Zoom link to <b>${esc(d.email)}</b> before the session.</p>
      <p class="muted">${esc(fmt(s.starts_at, tz, { weekday: 'long', month: 'long', timeZoneName: 'short' }))}</p>
      <p class="small muted">Don't see it? Check Promotions/Spam, then add us to your contacts.</p>
      <p><a href="#book">While you wait: get Volume One →</a></p></div>`;
  } catch (err) { say(msg, err.message); busy(btn, false); }
});

// Every activation signup is emailed to Imani (FormSubmit, same service as the feedback form).
const SIGNUP_INBOX = 'sheryl.imani@gmail.com';
async function notifyImani(d, s) {
  const when = (zone) => fmt(s.starts_at, zone, { weekday: 'long', month: 'long', timeZoneName: 'short' });
  const name = [d.first_name, d.last_name].filter(Boolean).map((x) => x.trim()).join(' ');
  await sendToImani(`New Activation signup: ${name}`, {
    Name: name, Email: d.email.trim(), Session: when('America/Los_Angeles'), 'Their local time': `${when(tz)} (${tz})`,
    'Wants updates': d.opt_in ? 'Yes' : 'No',
  });
}
async function sendToImani(subject, fields) {
  const res = await fetch('https://formsubmit.co/ajax/' + SIGNUP_INBOX, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...fields,
      'Signed up': new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'short' }) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || String(j.success) === 'false') throw new Error('Sorry, we could not save your seat just now. Please try again in a minute.');
}
// Cohort payments: Impact Conservatory event page. Set its post-checkout link to https://imanigreen.com/cohort-success
const COHORT_CHECKOUT = 'https://www.impactconservatory.com/event-details/how-bad-do-you-want-it';

// ---------------- cohort ----------------
function renderCohorts(c) {
  const list = $('#co-list');
  const open = (c.cohorts || []).filter((x) => x.open);
  if (c.cohorts?.[0]) bind('price', money(c.cohorts[0].price_cents, c.cohorts[0].currency)), bind('price_tag', money(c.cohorts[0].price_cents, c.cohorts[0].currency));
  if (c.cohorts?.[0]?.capacity) bind('cohort_cap', c.cohorts[0].capacity);
  if (!c.enabled || !open.length) {
    $('#co-form').classList.add('hidden'); $('#wl-form').classList.remove('hidden');
    $('#wl-text').textContent = c.waitlist_message; return;
  }
  list.innerHTML = c.cohorts.map((x, i) => `
    <label class="cohort" ${x.open ? '' : 'aria-disabled="true" style="opacity:.6;cursor:not-allowed"'}>
      <input type="radio" name="cohort_id" value="${esc(x.id)}" ${x.open ? '' : 'disabled'} ${x.id === open[0].id ? 'checked' : ''}>
      <span class="meta"><b>${esc(x.name)}</b><span class="small muted">Starts ${esc(fmtDate(x.starts_at, tz))}${x.schedule_text ? ' · ' + esc(x.schedule_text) : ''}</span></span>
      <span class="pill ${x.open ? (x.seats_left != null && x.seats_left <= 5 ? 'warn' : 'ok') : ''}">${x.open ? (x.seats_left != null ? `${x.seats_left} seats left` : `Enrolling now · ${x.capacity} seats`) : 'Full'}</span>
    </label>`).join('') + `<p class="small muted" style="margin:0">Cohort full? <a href="#" id="to-waitlist">Join the waitlist</a> instead.</p>`;
  $('#to-waitlist').onclick = (e) => { e.preventDefault(); $('#co-form').classList.add('hidden'); $('#wl-form').classList.remove('hidden'); $('#wl-text').textContent = 'We will email you the moment the next cohort opens.'; };
  $('#co-pay').textContent = `Continue to secure checkout · ${money(open[0].price_cents, open[0].currency)}`;
}

$('#co-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, btn = $('#co-pay'), msg = $('#co-msg');
  const d = formData(f);
  if (!d.cohort_id) return say(msg, 'Please choose a cohort.');
  if (!d.first_name?.trim() || !f.email.checkValidity()) return say(msg, 'Please enter your first name and a valid email.');
  busy(btn, true, 'Opening secure checkout…'); say(msg, '');
  // Payment is taken on Imani's Impact Conservatory (Wix) event page; Imani gets a heads-up email first.
  const c = (cfg.cohort.cohorts || []).find((x) => x.id === d.cohort_id);
  if (!d.website) await sendToImani(`Cohort checkout started: ${[d.first_name, d.last_name].filter(Boolean).join(' ').trim()}`, {
    Name: [d.first_name, d.last_name].filter(Boolean).join(' ').trim(), Email: d.email.trim(), Cohort: c ? c.name : d.cohort_id,
    'Wants updates': d.opt_in ? 'Yes' : 'No', Note: 'Sent to the Impact Conservatory checkout. Check there to confirm payment.',
  }).catch(() => {});
  track('cohort_checkout');
  busy(btn, false);
  openCheckout(f, d, c);
});

// Checkout opens inside the site; the visitor confirms when done, then sees the success message.
function openCheckout(form, d, c) {
  const back = document.activeElement;
  const m = document.createElement('div');
  m.className = 'pay-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Secure checkout');
  m.innerHTML = `<div class="pay-box">
    <div class="pay-head"><span><b>Secure checkout</b> · Impact Conservatory</span>
      <span><a href="${COHORT_CHECKOUT}" target="_blank" rel="noopener" class="pay-tab">Open in a new tab</a><button type="button" class="pay-x" aria-label="Close checkout">×</button></span></div>
    <div class="pay-frame"><div class="pay-loading">Loading secure checkout…</div><iframe src="${COHORT_CHECKOUT}" title="Cohort checkout" allow="payment" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <div class="pay-foot"><span class="small pay-note">Click <b>Buy Tickets</b> above and complete your payment. This button unlocks once your payment is confirmed.</span>
      <button type="button" class="btn gold pay-done" disabled aria-disabled="true">I've completed my payment</button></div></div>`;
  document.body.append(m); document.documentElement.classList.add('pay-open');
  const close = () => { m._cleanup?.(); m.remove(); document.documentElement.classList.remove('pay-open'); back?.focus?.(); };
  m.querySelector('iframe').addEventListener('load', () => m.querySelector('.pay-loading')?.remove());
  m.querySelector('.pay-x').onclick = close;
  m.addEventListener('click', (e) => { if (e.target === m) close(); });
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  // Unlocks only when Impact Conservatory's post-payment link lands on /cohort-success (inside this frame,
  // or in another tab via "Open in a new tab"); that page signals back here.
  const doneBtn = m.querySelector('.pay-done');
  const unlock = () => { if (!doneBtn.disabled) return; doneBtn.disabled = false; doneBtn.removeAttribute('aria-disabled');
    m.querySelector('.pay-note').innerHTML = '<b>Payment confirmed.</b> Thank you!'; doneBtn.focus(); };
  const onMsg = (e) => { if (e.origin === location.origin && e.data?.type === 'hbdywi-cohort-paid') unlock(); };
  const onStore = (e) => { if (e.key === 'hb_cohort_paid') unlock(); };
  addEventListener('message', onMsg); addEventListener('storage', onStore);
  m._cleanup = () => { removeEventListener('message', onMsg); removeEventListener('storage', onStore); };
  doneBtn.onclick = () => {
    if (doneBtn.disabled) return;
    close();
    track('cohort_paid_confirmed');
    if (!d.website) sendToImani(`Cohort payment completed (per visitor): ${d.first_name.trim()}`, { Name: [d.first_name, d.last_name].filter(Boolean).join(' ').trim(), Email: d.email.trim(),
      Cohort: c ? c.name : d.cohort_id, Note: 'The visitor clicked "I have completed my payment". Confirm it in Impact Conservatory / Wix.' }).catch(() => {});
    form.innerHTML = `<div class="center stack" role="status"><div style="font-size:2.4rem">🌸</div><h3>Thank you, you're registered!</h3>
      <p>Welcome to the <b>${esc(c ? c.name : 'cohort')}</b>, starting <b>${esc(c ? fmt(c.starts_at, 'America/Los_Angeles', { weekday: 'long', month: 'long', timeZoneName: 'short' }) : 'soon')}</b>.</p>
      <p class="muted">Your payment receipt comes from Impact Conservatory. Imani will email your workbook and meeting link to <b>${esc(d.email)}</b> before we start.</p>
      <p><a href="#book">The book is a separate purchase: get Volume One →</a></p></div>`;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  m.querySelector('.pay-x').focus();
}

$('#wl-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, btn = f.querySelector('button'), msg = $('#wl-msg');
  const d = formData(f);
  if (!d.first_name?.trim() || !f.email.checkValidity()) return say(msg, 'Please enter your first name and a valid email.');
  busy(btn, true, 'Adding you…');
  try { await api('cohort/waitlist', { method: 'POST', body: d }); f.innerHTML = `<div class="center stack" role="status"><h3>You're on the list 🌱</h3><p class="muted">We'll email <b>${esc(d.email)}</b> as soon as the next cohort opens.</p></div>`; }
  catch (err) { busy(btn, false); say(msg, err.message); }
});

// ---------------- Amazon: open in new tab, then invite (non-blocking) ----------------
const sheet = $('#amz-sheet');
$$('[data-amazon]').forEach((a) => {
  a.href = amazonHref(a.dataset.amazon, a.dataset.src);
  a.target = '_blank'; a.rel = 'noopener';
  a.addEventListener('click', () => {
    if (DEMO) track('amazon_click');
    store.set('hb_amazon', Date.now());
    setTimeout(() => { sheet.classList.add('open'); sheet.querySelector('.x').focus({ preventScroll: true }); }, 400);
  });
});
$$('[data-close]', sheet).forEach((b) => b.addEventListener('click', () => sheet.classList.remove('open')));
addEventListener('keydown', (e) => e.key === 'Escape' && sheet.classList.remove('open'));
$('#amz-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, msg = $('#amz-msg'), d = formData(f);
  if (!d.first_name?.trim() || !f.email.checkValidity()) return say(msg, 'Please enter your first name and a valid email.');
  try { await api('interest', { method: 'POST', body: d }); say(msg, 'Sent! Check your inbox.', 'ok'); f.querySelector('button').disabled = true; }
  catch (err) { say(msg, err.message); }
});

// returning visitor who already clicked Amazon → skip the book step
if (store.get('hb_amazon')) $('#welcome-back').classList.remove('hidden');

$$('[data-cta]').forEach((el) => el.addEventListener('click', () => track('cta_click', { cta: el.dataset.cta })));

load();

// ---------------- welcome gate, living background, personalisation ----------------
startAmbient();
startEmbers(document.querySelector('.hero .embers'));
initMotion();

function personalize(g) {
  if (!g?.name) return;
  const hello = $('#hello');
  hello.querySelector('span').textContent = `Welcome, ${g.name}`;
  hello.classList.remove('hidden');
  const r = recommend(g);
  $('#you-it').textContent = `“${g.it}”`;
  const label = (list, v) => (list.find(([k]) => k === v) || [, ''])[1];
  $('#you-stats').innerHTML = [label(WAITING, g.waiting) && `Waiting: ${label(WAITING, g.waiting).toLowerCase()}`, label(BLOCKERS, g.blocker)]
    .filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('');
  $('#you-fire').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < g.fire ? 'on' : ''}"></i>`).join('');
  $('#you-fire-text').textContent = `${g.fire}/10 · ${firePhrase(g.fire)}`;
  $('#you-rec-title').textContent = r.title;
  $('#you-rec-why').textContent = r.why;
  const cta = $('#you-rec-cta'); cta.textContent = r.cta; cta.href = r.href;
  $('#you').classList.remove('hidden');
  $$('.path').forEach((p) => p.classList.toggle('rec', p.dataset.path === r.key));
  for (const id of ['#a-first', '#c-first', '#w-first', '#z-first']) { const i = $(id); if (i && !i.value) i.value = g.name; }
  $('#close-line').textContent = `${g.name}, get started today and make your next season count.`;
}

const force = new URLSearchParams(location.search).has('gate');
const skip = new URLSearchParams(location.search).has('skip'); // ?skip=1: open straight to the site (for showing the design)
(skip ? Promise.resolve(null) : runGate({ force, onPersonalize: personalize, track })).then((g) => {
  personalize(g);
  if (force) history.replaceState(null, '', location.pathname + location.search.replace(/([?&])gate=1&?/, '$1').replace(/[?&]$/, '') + location.hash);
  playHero();
});
