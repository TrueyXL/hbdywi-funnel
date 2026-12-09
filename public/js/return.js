// Shared by cohort-success.html and thanks.html: the buyer is back from Stripe.
import { $, esc, fmt } from './common.js?v=202612091640';
import { amazonHref, api, track } from './api.js?v=202612091640';
import { PRODUCTS, ZOOM, markPaid, paid, intent, setIntent, checkout, accessHtml, returnToOpener, orderMailBox, wireOrderMail, emailOrder } from './shop.js?v=202612091640';

export async function handleReturn(key) {
  // Paid in the small Stripe window: tell the site tab, then close this window.
  if (await returnToOpener(key)) {
    $('#cs').innerHTML = `<div style="font-size:2.4rem">🌸</div><h1 style="font-size:2rem">Payment complete</h1>
      <p class="muted">You can close this window: everything continues on the site.</p>`;
    return;
  }
  markPaid(key);
  track('stripe_return', { product: key });
  const it = intent(), box = $('#cs');

  // Was starting or joining a circle: go straight back to the next step.
  if (it.flow === 'start' && key !== 'cohort') { location.replace('start-group?ready=1'); return; }
  if (it.flow === 'join' && key !== 'cohort' && it.join_url) { emailOrder(key); location.replace(it.join_url); return; }

  // Cohort, possibly with add-ons still to pay for.
  if (it.flow === 'cohort' || key === 'cohort') {
    let c = null;
    try { c = ((await api('config')).cohort.cohorts || []).find((x) => x.id === it.cohort_id); } catch {}
    const done = paid(), todo = (it.addons || []).filter((a) => !done.includes(a));
    const zoom = done.includes('cohort') && ZOOM[it.cohort_id];
    box.innerHTML = `<div style="font-size:2.4rem">🌸</div>
      <h1 style="font-size:2rem">${done.includes('cohort') ? "Thank you, you're registered!" : 'Thank you!'}</h1>
      ${c ? `<p>Welcome to the <b>${esc(c.name)}</b>, starting <b>${esc(fmt(c.starts_at, 'America/Los_Angeles', { weekday: 'long', month: 'long', timeZoneName: 'short' }))}</b>.</p>` : ''}
      ${zoom ? `<div class="zoom-box"><b>Your cohort Zoom link</b><a class="btn gold" href="${esc(zoom)}" target="_blank" rel="noopener">Open the Zoom meeting</a>
        <span class="small muted">Save this link: you'll use it every week. Imani will also email it to you.</span></div>` : ''}
      ${orderMailBox(key)}
      <p class="muted">Your <b>Digital Companion</b> is included free with the cohort; Imani emails it before we start. Your payment receipt comes from Stripe.</p>
      ${todo.length ? `<div class="next-pay"><b>One more step: your add-on</b>
          <p class="small muted">Stripe takes each item as its own payment.</p>
          ${todo.map((a) => `<button type="button" class="btn bloom" data-next="${a}">Pay for the ${esc(PRODUCTS[a].name)} · ${PRODUCTS[a].price}</button>`).join('')}</div>`
        : `<p>Want the paperback too? <a target="_blank" rel="noopener" href="${amazonHref('paperback', 'cohort_success')}">Get Volume One on Amazon →</a></p>`}
      <p><a class="btn ${todo.length ? 'ghost' : 'gold'}" href="./">Back to the site</a></p>`;
    wireOrderMail(box, key);
    box.querySelectorAll('[data-next]').forEach((b) => (b.onclick = () => checkout(b.dataset.next, { flow: 'cohort' })));
    if (!todo.length && done.includes('cohort')) setIntent({ ...it, flow: null });
    return;
  }

  // A plain purchase from the book section.
  const p = PRODUCTS[key];
  box.innerHTML = `<div style="font-size:2.4rem">📖</div><h1 style="font-size:2rem">Thank you for your purchase!</h1>
    ${p ? `<p>You bought the <b>${esc(p.name)}</b>${p.note ? ` (${esc(p.note)})` : ''}.</p>` : ''}
    <div class="stack" style="text-align:left">${accessHtml(key)}</div>
    ${orderMailBox(key)}
    <p class="muted">Your receipt comes from Stripe.</p>
    <p>Ready to go further? <a href="./#groups">Start an Accountability Circle</a> or <a href="./#cohort">join the Guided Cohort</a>.</p>
    <p><a class="btn gold" href="./">Back to the site</a></p>`;
  wireOrderMail(box, key);
}
