// Imani's Stripe Payment Links and the little bit of memory the site needs around them.
// There is no backend: before leaving for Stripe we remember why (cohort, starting a circle,
// joining one, or just buying) and Stripe's "after payment" redirect brings the buyer back to
//   cohort  -> https://imanigreen.com/cohort-success
//   others  -> https://imanigreen.com/thanks?p=<key>   (ebook | audio | companion | bundle)
// Those pages mark the purchase on this device and carry on with what the buyer was doing.
import { store } from './common.js?v=202612091710';

export const PRODUCTS = {
  cohort:    { name: 'HBDYWI Cohort', price: '$72', url: 'https://buy.stripe.com/fZu14ne1F0Fl64mbvGgMw00' },
  ebook:     { name: 'Digital Book · Vol 1', price: '$14.99', url: 'https://buy.stripe.com/6oUfZhe1FgEjeASfLWgMw02' },
  audio:     { name: 'Audiobook · Vol 1', price: '$24.99', url: 'https://buy.stripe.com/cNicN5cXB4VBakC8jugMw03' },
  companion: { name: 'Digital Companion · Vol 1', price: '$14.99', url: 'https://buy.stripe.com/fZubJ1bTx4VB2SabvGgMw04' },
  bundle:    { name: 'The Complete Digital Bundle · Vol 1', price: '$39.98', url: 'https://buy.stripe.com/28E14nf5JafVcsK7fqgMw05',
               note: 'Digital Book + Audiobook + Digital Companion' },
};
// Products that qualify someone to start or join an Accountability Circle.
export const DIGITAL = ['ebook', 'audio', 'companion', 'bundle'];

export const ZOOM = {
  activation: 'https://us06web.zoom.us/j/7994738508?pwd=0QmFPT2dEtwwHV3boed8MOmxzwFaa3.1&omn=86508364980',
  'winter-1': 'https://us06web.zoom.us/j/88134707804?pwd=rcWN8yX7YyxpFPva9X3Y2gdhhRSR8x.1',
  'winter-2': 'https://us06web.zoom.us/j/86477860981?pwd=W4vgHsUGFwJF00jQfz85gN5B6KBscv.1',
};

const PAID = 'hb_paid', INTENT = 'hb_intent', REF = 'hb_ref';
// Circle-leader referral: anyone arriving on a leader's link (?ref=CODE) is tagged for 60 days,
// and every Stripe checkout / email to Imani carries that code so the leader gets credit.
{ const r = (new URLSearchParams(location.search).get('ref') || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  if (r) store.set(REF, { code: r, at: Date.now() }); }
export const leaderRef = () => { const r = store.get(REF); return r && Date.now() - r.at < 60 * 864e5 ? r.code : ''; };
export const paid = () => store.get(PAID) || [];
export const hasDigital = () => paid().some((k) => DIGITAL.includes(k));
export function markPaid(key) { if (!PRODUCTS[key]) return; const p = paid(); if (!p.includes(key)) store.set(PAID, [...p, key]); }
export const intent = () => store.get(INTENT) || {};
export const setIntent = (v) => store.set(INTENT, v);

// What each purchase unlocks right away (shown in the checkout window and on /thanks).
export const ACCESS = {
  ebook: { label: 'Download your Digital Book', url: 'https://trueyxl.github.io/hbdywi-ebook/', hint: 'EPUB for Apple Books, Google Play Books and most reading apps.',
           guide: { label: 'How to add it to Apple Books or Google Play Books', png: 'files/add-ebook-to-your-phone.png', pdf: 'files/add-ebook-to-your-phone.pdf' } },
  companion: { label: 'Open your Digital Companion', url: 'https://companion.imanigreen.com/?code=HBD-WB9E-945A', hint: 'Your 24-day workbook. Add it to your home screen to use it like an app.' },
  audio: { label: null, hint: 'Still being recorded: it’s included in your order and will be emailed to you as soon as it’s ready. Thank you for your patience!' },
};
const UNLOCKS = { ebook: ['ebook'], audio: ['audio'], companion: ['companion'], bundle: ['ebook', 'audio', 'companion'], cohort: ['companion'] };
const INCLUDES = {
  ebook: ['The full Volume One, 24 days', 'Read on phone, tablet or e-reader', 'Instant download after payment'],
  audio: ['Volume One, read aloud', 'Listen anywhere', 'Still being recorded: emailed to you as soon as it’s ready'],
  companion: ['24-day guided workbook app', 'MOVE log, prayer team, victory journal', 'Opens right after payment'],
  bundle: ['Digital Book (instant download)', 'Audiobook (still being recorded, emailed when ready)', 'Digital Companion app (opens right away)'],
  cohort: ['Live weekly sessions with Imani on Zoom', 'A community of readers on the same journey', 'Digital Companion included free'],
};

/** Buttons/links for everything a product unlocks. */
export function accessHtml(key) {
  return (UNLOCKS[key] || []).map((k) => { const a = ACCESS[k]; return `<div class="pw-access">
    ${a.label ? `<a class="btn gold" href="${a.url}" target="_blank" rel="noopener">${a.label}</a>` : `<b>Audiobook</b>`}
    <span class="small muted">${a.hint}</span>
    ${a.guide ? `<a class="pw-guide" href="${a.guide.png}" target="_blank" rel="noopener"><img src="${a.guide.png}" alt="" loading="lazy"><span><b>📱 ${a.guide.label}</b><span class="small muted">Step-by-step pictures · <u>open guide</u></span></span></a>
      <a class="small" href="${a.guide.pdf}" target="_blank" rel="noopener">Save the guide as a PDF</a>` : ''}</div>`; }).join('');
}

// ---------- in-site checkout window ----------
// Stripe won't run inside an iframe, so the item opens in a panel on the site and payment
// happens in a small secure Stripe window on top of it. Stripe's "after payment" redirect
// (/thanks?p=<key> or /cohort-success) tells this tab it's paid, closes that window, and the
// buyer carries on right here.
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('hb_pay') : null;
let pw, win, cur;
const RETURN = (k) => (k === 'cohort' ? 'cohort-success' : 'thanks?p=' + k);
const esc2 = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function panel() {
  if (pw) return pw;
  pw = document.createElement('div');
  pw.className = 'pw'; pw.setAttribute('role', 'dialog'); pw.setAttribute('aria-modal', 'true'); pw.setAttribute('aria-labelledby', 'pw-h');
  pw.innerHTML = '<div class="pw-back" data-pw-close></div><div class="pw-card card"><button class="x" type="button" aria-label="Close" data-pw-close>×</button><div class="pw-body"></div></div>';
  document.body.appendChild(pw);
  pw.addEventListener('click', (e) => { if (e.target.closest('[data-pw-close]')) closePanel(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pw.classList.contains('open')) closePanel(); });
  return pw;
}
function closePanel() { pw?.classList.remove('open'); document.documentElement.classList.remove('pw-lock'); cur = null; }
function show(html) { panel().querySelector('.pw-body').innerHTML = html; pw.classList.add('open'); document.documentElement.classList.add('pw-lock'); pw.querySelector('.pw-card').scrollTop = 0; }

function itemView(key) {
  const p = PRODUCTS[key], it = intent();
  show(`<div class="pw-item">
      <img class="pw-cover" src="img/cover-v1.jpg" alt="How Bad Do You Want It? Volume One cover">
      <div><span class="eyebrow">${key === 'cohort' ? 'Guided cohort' : 'Volume One'}</span>
      <h3 id="pw-h">${esc2(p.name)}</h3><div class="pw-price">${p.price}</div>
      ${p.note ? `<p class="small muted" style="margin:0">${esc2(p.note)}</p>` : ''}</div></div>
    <ul class="pw-list">${(INCLUDES[key] || []).map((x) => `<li>${esc2(x)}</li>`).join('')}</ul>
    <button type="button" class="btn gold pw-pay">Pay ${p.price} securely</button>
    <p class="small muted center" style="margin:10px 0 0">🔒 A secure Stripe window opens on top of this page.${it.email ? ` Receipt goes to <b>${esc2(it.email)}</b>.` : ''} When you finish, it closes and you're right back here.</p>`);
  pw.querySelector('.pw-pay').onclick = () => openStripe(key);
}

function waitView(key) {
  const p = PRODUCTS[key];
  show(`<div class="center stack"><div class="pw-spin" aria-hidden="true"></div>
    <h3 id="pw-h">Finish paying in the Stripe window</h3>
    <p class="muted">${esc2(p.name)} · ${p.price}. Keep this page open: it updates by itself as soon as your payment goes through.</p>
    <div class="pw-row"><button type="button" class="btn ghost sm" data-re>Reopen the payment window</button><button type="button" class="btn ghost sm" data-pw-close>Cancel</button></div></div>`);
  pw.querySelector('[data-re]').onclick = () => openStripe(key);
}

function doneView(key) {
  const p = PRODUCTS[key];
  show(`<div class="center stack"><div style="font-size:2.4rem">🌸</div>
    <h3 id="pw-h">Thank you! You're all set.</h3>
    <p class="muted">Your <b>${esc2(p.name)}</b> is ready. Your receipt comes from Stripe.</p></div>
    <div class="stack">${accessHtml(key)}</div>
    ${orderMailBox(key)}
    <p class="small center" style="margin-top:16px">Ready to go further? <a href="#groups" data-pw-close>Start an Accountability Circle</a> or <a href="#cohort" data-pw-close>join the Guided Cohort</a>.</p>`);
  wireOrderMail(pw, key);
}

function stripeUrl(key) {
  const u = new URL(PRODUCTS[key].url), mail = intent().email, ref = leaderRef();
  if (mail) u.searchParams.set('prefilled_email', mail);
  if (ref) u.searchParams.set('client_reference_id', 'circle-' + ref); // shows on the payment in Stripe
  return u.toString();
}

function openStripe(key) {
  const w = 480, h = 760, l = Math.max(0, (screen.availWidth - w) / 2), t = Math.max(0, (screen.availHeight - h) / 2);
  setIntent({ ...intent(), popup: true, at: Date.now() });
  win = window.open(stripeUrl(key), 'hb_stripe', `popup=yes,width=${w},height=${h},left=${l},top=${t}`);
  if (!win) { setIntent({ ...intent(), popup: false }); location.href = stripeUrl(key); return; } // popup blocked: plain redirect
  waitView(key);
}

function onPaid(key) {
  if (!cur || !PRODUCTS[key]) return;
  markPaid(key);
  try { win && !win.closed && win.close(); } catch {}
  const it = intent();
  setIntent({ ...it, popup: false });
  // Circle / cohort flows keep going on their own pages, exactly as after a redirect.
  if (it.flow && it.flow !== 'buy') { if (it.flow !== 'start') emailOrder(key); location.href = RETURN(key); return; }
  doneView(key);
}
bc?.addEventListener('message', (e) => { if (e.data?.paid && cur) { bc.postMessage({ ack: e.data.paid }); onPaid(e.data.paid); } });
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.hb_paid && cur) onPaid(e.data.hb_paid); });

/** Open a product in the in-site checkout window, remembering what the buyer was doing. */
export function checkout(key, { email, ...why } = {}) {
  const p = PRODUCTS[key]; if (!p) return;
  setIntent({ ...intent(), ...why, last: key, at: Date.now(), email: email || intent().email });
  cur = key; itemView(key);
}

/** On /thanks or /cohort-success: if this is the Stripe window, hand back to the site tab. */
export function returnToOpener(key) {
  const it = intent();
  if (!it.popup || Date.now() - (it.at || 0) > 3 * 3600e3) return Promise.resolve(false);
  return new Promise((res) => {
    let done = false;
    const finish = (ok) => { if (done) return; done = true; res(ok); };
    bc?.addEventListener('message', (e) => { if (e.data?.ack === key) finish(true); });
    bc?.postMessage({ paid: key });
    try { window.opener?.postMessage({ hb_paid: key }, location.origin); if (window.opener) setTimeout(() => finish(true), 300); } catch {}
    setTimeout(() => finish(false), 1200);
  }).then((ok) => { if (ok) { markPaid(key); setTimeout(() => window.close(), 900); } return ok; });
}

/** Cards for choosing a digital product; each button calls onPick(key). */
export function productCards(keys = DIGITAL, cta = 'Buy') {
  return `<div class="prod-grid">${keys.map((k) => { const p = PRODUCTS[k]; return `
    <div class="prod${k === 'bundle' ? ' best' : ''}">${k === 'bundle' ? '<span class="prod-tag">Best value</span>' : ''}
      <b>${p.name}</b><span class="prod-price">${p.price}</span>${p.note ? `<span class="small muted">${p.note}</span>` : ''}
      <button type="button" class="btn ${k === 'bundle' ? 'gold' : 'ghost'} sm" data-buy="${k}">${cta}</button></div>`; }).join('')}</div>`;
}

// ---------- email ----------
// MAIL_API = the "Imani Green Website Mail" Google Apps Script (runs as imanigreen.info@gmail.com).
// It logs everything to the Google Sheet, emails customers their order / leader pack, runs the
// follow-up emails, and tells imanigreen.info about each event. Empty = fall back to FormSubmit.
export const MAIL_API = 'https://script.google.com/macros/s/AKfycbyKTVrl9mZz0Q4aVdZZynKaok6oX31zFuGtHAiOkb7nzu_hgPlsljbuCs31DHTmAXLd/exec';
export const INBOX = 'imanigreen.info@gmail.com';
const visitorName = () => { const g = store.get('hb_gate') || {}; return g.name || ''; };
/** Send an event to the mail script. Never throws (the page carries on either way). */
export async function mail(type, data) {
  if (!MAIL_API) return false;
  try {
    await fetch(MAIL_API, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ type, ref: leaderRef(), page: location.pathname, ...data }) });
    return true;
  } catch { return false; }
}
/** Email the buyer their order (download links etc.) once per product + address. */
export function emailOrder(key, email = intent().email, name = visitorName()) {
  if (!email || !PRODUCTS[key]) return Promise.resolve(false);
  const k = 'hb_mailed_' + key + '_' + String(email).toLowerCase();
  if (store.get(k)) return Promise.resolve(true);
  return mail('order', { product: key, email, name, flow: intent().flow || 'buy' }).then((ok) => { if (ok) store.set(k, 1); return ok; });
}
/** "We emailed your links" line, or a small form to ask where to send them. */
export function orderMailBox(key) {
  if (!MAIL_API) return '';
  const e = intent().email;
  return `<div class="pw-mail" data-mail="${key}">${e
    ? `<p class="small center">📧 We also emailed these links to <b>${esc2(e)}</b>. <a href="#" data-mail-change>Wrong address?</a></p>`
    : ''}<form class="pw-mail-f${e ? ' hidden' : ''}" novalidate><label class="small" for="pw-me"><b>Email me these links</b> so I always have them</label>
      <div class="pw-mail-row"><input id="pw-me" type="email" placeholder="you@email.com" autocomplete="email" required><button class="btn sm" type="submit">Send</button></div></form></div>`;
}
export function wireOrderMail(root, key) {
  const b = root.querySelector(`[data-mail="${key}"]`); if (!b) return;
  if (intent().email) emailOrder(key);
  b.querySelector('[data-mail-change]')?.addEventListener('click', (e) => { e.preventDefault(); b.querySelector('form').classList.remove('hidden'); });
  b.querySelector('form').onsubmit = async (e) => { e.preventDefault(); const i = e.target.querySelector('input');
    if (!i.checkValidity()) { i.focus(); return; }
    setIntent({ ...intent(), email: i.value.trim() }); await emailOrder(key, i.value.trim());
    b.innerHTML = `<p class="small center">📧 Sent to <b>${esc2(i.value.trim())}</b>. Check your inbox (and Promotions).</p>`; };
}

// Every circle registration / join is emailed to the inbox (mail script, or FormSubmit). Throws on failure.
export async function emailImani(subject, fields) {
  const extra = {
    'Leader circle code (ref)': leaderRef() || 'None',
    'Digital purchases on this device': paid().filter((k) => DIGITAL.includes(k)).map((k) => PRODUCTS[k].name).join(', ') || 'None recorded',
    When: new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'short' }) };
  if (MAIL_API) { if (!(await mail('notify', { subject, fields: { ...fields, ...extra } }))) throw new Error('Sorry, that did not go through. Please try again in a minute.'); return; }
  const res = await fetch('https://formsubmit.co/ajax/' + INBOX, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...fields, ...extra }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || String(j.success) === 'false') throw new Error('Sorry, that did not go through. Please try again in a minute.');
}
