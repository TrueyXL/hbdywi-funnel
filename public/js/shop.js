// Imani's Stripe Payment Links and the little bit of memory the site needs around them.
// There is no backend: before leaving for Stripe we remember why (cohort, starting a circle,
// joining one, or just buying) and Stripe's "after payment" redirect brings the buyer back to
//   cohort  -> https://imanigreen.com/cohort-success
//   others  -> https://imanigreen.com/thanks?p=<key>   (ebook | audio | companion | bundle)
// Those pages mark the purchase on this device and carry on with what the buyer was doing.
import { store } from './common.js?v=202612081602';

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

const PAID = 'hb_paid', INTENT = 'hb_intent';
export const paid = () => store.get(PAID) || [];
export const hasDigital = () => paid().some((k) => DIGITAL.includes(k));
export function markPaid(key) { if (!PRODUCTS[key]) return; const p = paid(); if (!p.includes(key)) store.set(PAID, [...p, key]); }
export const intent = () => store.get(INTENT) || {};
export const setIntent = (v) => store.set(INTENT, v);

/** Send the buyer to Stripe for one product, remembering what they were doing. */
export function checkout(key, { email, ...why } = {}) {
  const p = PRODUCTS[key]; if (!p) return;
  const mail = email || intent().email;
  setIntent({ ...intent(), ...why, last: key, at: Date.now(), email: mail });
  const u = new URL(p.url);
  if (mail) u.searchParams.set('prefilled_email', mail);
  location.href = u.toString();
}

/** Cards for choosing a digital product; each button calls onPick(key). */
export function productCards(keys = DIGITAL, cta = 'Buy') {
  return `<div class="prod-grid">${keys.map((k) => { const p = PRODUCTS[k]; return `
    <div class="prod${k === 'bundle' ? ' best' : ''}">${k === 'bundle' ? '<span class="prod-tag">Best value</span>' : ''}
      <b>${p.name}</b><span class="prod-price">${p.price}</span>${p.note ? `<span class="small muted">${p.note}</span>` : ''}
      <button type="button" class="btn ${k === 'bundle' ? 'gold' : 'ghost'} sm" data-buy="${k}">${cta}</button></div>`; }).join('')}</div>`;
}

// Every circle registration / join is emailed to Imani (FormSubmit). Throws on failure.
export const INBOX = 'sheryl.imani@gmail.com';
export async function emailImani(subject, fields) {
  const res = await fetch('https://formsubmit.co/ajax/' + INBOX, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...fields,
      'Digital purchases on this device': paid().filter((k) => DIGITAL.includes(k)).map((k) => PRODUCTS[k].name).join(', ') || 'None recorded',
      When: new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles', timeZoneName: 'short' }) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || String(j.success) === 'false') throw new Error('Sorry, that did not go through. Please try again in a minute.');
}
