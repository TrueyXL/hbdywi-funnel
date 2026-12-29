// Talks to the mail script (Owner.gs). Every action except logging in needs the session.
import { MAIL_API } from './shop.js?v=202612291154';
/** From Google Cloud > Clients. Not a secret. Empty = the Google button is hidden. */
export const GOOGLE_CLIENT_ID = '529470910318-t7d0k6iovfqb3j28gqogtmj36b5d3mae.apps.googleusercontent.com';
const KEY = 'hb_owner';
export const session = { get() { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }, set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} } };
export async function call(action, data = {}) {
  let r;
  try {
    const res = await fetch(MAIL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'owner', action, session: session.get(), ...data }) });
    r = await res.json();
  } catch { throw new Error('Couldn’t reach the server. Check your internet and try again. Nothing you typed was lost.'); }
  if (r.ok) return r;
  if (r.error === 'session') { session.set(''); dispatchEvent(new Event('owner:out')); throw new Error('Please log in again.'); }
  throw Object.assign(new Error(String(r.error || 'Something went wrong. Please try again.').replace(/^(Error: )+/, '')), { conflict: r.conflict });
}
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function toast(text, bad) { const t = $('#toast'); t.textContent = text; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = ''), bad ? 7000 : 3500); }
/** Runs fn with the button disabled, so nothing is sent twice. Shows the error if it fails. */
export async function working(btn, label, fn) {
  const was = btn.textContent; btn.disabled = true; btn.textContent = label;
  try { return await fn(); } catch (e) { toast(e.message, true); return null; } finally { btn.disabled = false; if (btn.textContent === label) btn.textContent = was; }
}
/** Any photo → a JPEG small enough to publish (base64, no prefix). */
export async function shrink(file, max = 1600) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('That photo couldn’t be read. Try a JPG or PNG.'); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [.86, .75, .6, .45]) { const d = c.toDataURL('image/jpeg', q).split(',')[1]; if (d.length < 1900000) return d; }
  throw new Error('That photo is too big.');
}
