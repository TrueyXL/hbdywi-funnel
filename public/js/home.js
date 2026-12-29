import { $, $$, fmt, fmtDate, fmtTime, tzName, viewerTz, money, esc, formData, busy, say, store, header, applyTheme, BLOOM_SVG } from './common.js?v=202612291104';
import { api, track, amazonHref, applyLinks, demoBar, DEMO } from './api.js?v=202612291104';
import { loadContent, cached, applyLook, applyPage, EDITING } from './content.js?v=202612291104';
import { checkout, setIntent, ZOOM, mail, MAIL_API, INBOX } from './shop.js?v=202612291104';
import { runGate, recommend, firePhrase, WAITING, BLOCKERS } from './gate.js?v=202612291104';
import { initMotion, playHero } from './motion.js?v=202612291104';

demoBar();
header();
$$('[data-bloom]').forEach((el) => (el.outerHTML = BLOOM_SVG));
$('#yr').textContent = new Date().getFullYear();
track('page_view');

const tz = viewerTz();
let cfg = null;

function bind(key, value) { if (value) $$(`[data-bind="${key}"]`).forEach((el) => (el.textContent = value)); }

// Imani's published changes (owner page). The copy from the last visit goes on first, so nothing flickers.
const DEFAULTS = {};
function showContent(c) {
  applyLook(c); applyLinks(c); applyPage(c);
  $$('[data-amazon]').forEach((a) => (a.href = amazonHref(a.dataset.amazon, a.dataset.src)));
}
function showLists(c) {
  DEFAULTS.sessions ||= cfg.activation.sessions;
  cfg.activation.sessions = Array.isArray(c.dates)
    ? c.dates.filter((t) => new Date(t).getTime() + 45 * 6e4 > Date.now()).map((t) => ({ id: 'act-' + t, starts_at: t, duration_min: 45, full: false, seats_left: null }))
    : DEFAULTS.sessions;
  if ($('#act-dates')) renderActivation(cfg.activation);
  renderTestimonials((c.testimonials || []).filter((t) => t.quote && !t.hidden));
}
function renderTestimonials(ts) {
  $('#testimonials').innerHTML = ts.map((t) => `<figure class="card quote-card reveal in"><blockquote class="quote">“${esc(t.quote)}”</blockquote><figcaption class="small muted">${esc(t.name || '')}</figcaption></figure>`).join('');
  $('#testimonials-wrap').classList.toggle('hidden', !ts.length);
}
if (!DEMO || EDITING) try { showContent(cached()); } catch {}

async function load() {
  try { cfg = await api('config'); } catch (e) { $('#act-dates').innerHTML = `<p class="msg err">Couldn't load dates. Please refresh.</p>`; return; }
  const { site, book, activation, cohort, visit } = cfg;
  if (DEMO && site.theme) applyTheme(site.theme);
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
  renderTestimonials((site.testimonials || []).filter((t) => t.quote));
  renderCohorts(cohort);
  if (DEMO && !EDITING) return renderActivation(activation);
  const c = await loadContent();
  showLists(c); showContent(c);
  if (EDITING) { // the owner page sends each draft here
    addEventListener('hb:draft', (e) => { showLists(e.detail); showContent(e.detail); });
    document.documentElement.dataset.ready = '1'; parent.dispatchEvent(new parent.CustomEvent('hb:ready'));
  }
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
      <p class="muted">${esc(fmt(s.starts_at, tz, { weekday: 'long', month: 'long', timeZoneName: 'short' }))}</p>
      <div class="zoom-box"><b>Your Zoom link</b><a class="btn gold" href="${esc(ZOOM.activation)}" target="_blank" rel="noopener">Join the Activation on Zoom</a>
        <span class="small muted">We are emailing you this link too. Check Promotions or Spam if you don't see it.</span></div>
      <p><a href="#book">While you wait: get Volume One →</a></p></div>`;
  } catch (err) { say(msg, err.message); busy(btn, false); }
});

// Every activation signup is emailed to Imani (FormSubmit, same service as the feedback form).
const SIGNUP_INBOX = INBOX;
async function notifyImani(d, s) {
  const when = (zone) => fmt(s.starts_at, zone, { weekday: 'long', month: 'long', timeZoneName: 'short' });
  const name = [d.first_name, d.last_name].filter(Boolean).map((x) => x.trim()).join(' ');
  if (MAIL_API) { await mail('lead', { name, email: d.email.trim(), consent: !!d.opt_in, source: 'Free Activation signup',
    session: s.starts_at, tz, // the mail script emails the Zoom link and reminders
    fields: { Session: when('America/Los_Angeles'), 'Their local time': `${when(tz)} (${tz})` } }); return; }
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
  const addons = [...f.querySelectorAll('input[name=addon]:checked')].map((x) => x.value);
  busy(btn, true, 'Opening secure checkout…'); say(msg, '');
  const c = (cfg.cohort.cohorts || []).find((x) => x.id === d.cohort_id);
  const name = [d.first_name, d.last_name].filter(Boolean).join(' ').trim();
  if (!d.website) await sendToImani(`Cohort checkout started: ${name}`, {
    Name: name, Email: d.email.trim(), Cohort: c ? c.name : d.cohort_id, 'Add-ons chosen': addons.length ? addons.join(', ') : 'None',
    'Wants updates': d.opt_in ? 'Yes' : 'No', Note: 'Sent to Stripe. Confirm the payment in your Stripe dashboard.',
  }).catch(() => {});
  track('cohort_checkout', { addons: addons.join(',') });
  // Stripe: cohort first; the return page then offers each add-on in turn.
  checkout('cohort', { email: d.email.trim(), flow: 'cohort', cohort_id: d.cohort_id, addons });
});

$('#wl-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, btn = f.querySelector('button'), msg = $('#wl-msg');
  const d = formData(f);
  if (!d.first_name?.trim() || !f.email.checkValidity()) return say(msg, 'Please enter your first name and a valid email.');
  busy(btn, true, 'Adding you…');
  try { if (!d.website) await sendToImani(`Cohort waitlist: ${d.first_name.trim()}`, { Name: d.first_name.trim(), Email: d.email.trim(), 'Wants updates': d.opt_in ? 'Yes' : 'No' }); f.innerHTML = `<div class="center stack" role="status"><h3>You're on the list 🌱</h3><p class="muted">We'll email <b>${esc(d.email)}</b> as soon as the next cohort opens.</p></div>`; }
  catch (err) { busy(btn, false); say(msg, err.message); }
});

// ---------------- digital products (Stripe) ----------------
$$('[data-buy]').forEach((b) => b.addEventListener('click', () => { track('buy_click', { product: b.dataset.buy }); checkout(b.dataset.buy, { flow: 'buy' }); }));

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
initMotion();

function personalize(g) {
  if (!g?.name) return;
  const hello = $('#hello');
  hello.querySelector('span').textContent = `Welcome, ${g.name}`;
  hello.classList.remove('hidden');
  for (const id of ['#a-first', '#c-first', '#w-first', '#z-first']) { const i = $(id); if (i && !i.value) i.value = g.name; }
  if (g.email) $$('input[type=email]').forEach((i) => { if (!i.value) i.value = g.email; });
  $('#close-line').textContent = `${g.name}, get started today and make your next season count.`;
  if (!g.it) return; // skipped the questions: greet by name, no results card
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
