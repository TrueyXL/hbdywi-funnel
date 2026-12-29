// What Imani published from her owner page (imanigreen.com/owner): words, photos, colours, layout, dates.
// It lives in its own small repo as one JSON file. If it can't be read, the page keeps its built-in text.
// Words are only ever added as plain text, never as HTML.
import { $, $$, store, applyTheme } from './common.js?v=202612291154';
import { derive } from './colors.js?v=202612291154';

export const CONTENT_URL = 'https://trueyxl.github.io/imani-site-content/';
const q = new URLSearchParams(location.search);
/** Inside the owner page's editor: show her draft, not the published version, and remember nothing. */
export const EDITING = q.has('edit') && window.parent !== window;
export const cached = () => (EDITING ? {} : store.get('hb_content') || {});

let once;
export function loadContent() {
  return (once ||= (async () => {
    if (EDITING) return {};
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 2500);
    try {
      const r = await fetch(CONTENT_URL + 'content.json', { cache: 'no-cache', signal: stop.signal });
      if (r.status === 404) { store.set('hb_content', {}); return {}; }
      const c = await r.json();
      if (!r.ok || !c || typeof c !== 'object' || Array.isArray(c)) throw 0;
      store.set('hb_content', c); return c;
    } catch { return cached(); } finally { clearTimeout(t); }
  })());
}

export function applyLook(c) {
  const th = c.theme;
  applyTheme(th?.preset === 'custom' ? { preset: 'custom', custom: derive(th.colors) } : { preset: th?.preset || 'brand' }, { cache: !EDITING });
  if (EDITING) document.documentElement.dataset.theme = 'light'; // she edits the light version even if her phone is in dark mode
}

// ---------- words: *stars* mark the emphasised part ----------
const originals = new Map(), marks = 'em,b,i,strong';
export function readText(el) {
  return [...el.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.nodeType !== 1 || n.matches('.arr') ? '' : n.matches(marks) ? `*${n.textContent}*` : n.textContent)).join('').replace(/\s+/g, ' ').trim();
}
function writeText(el, text) {
  if (!originals.has(el)) originals.set(el, [...el.childNodes]);
  const first = originals.get(el), arr = first.find((n) => n.matches?.('.arr')), tag = first.find((n) => n.matches?.(marks))?.tagName || (/^H\d$/.test(el.tagName) ? 'em' : 'b');
  el.replaceChildren(...text.split(/(\*[^*\n]+\*)/).filter(Boolean).map((p) => {
    if (!/^\*[^*]+\*$/.test(p)) return document.createTextNode(p);
    const m = document.createElement(tag); m.textContent = p.slice(1, -1); return m;
  }), ...(arr ? [' ', arr] : []));
}

const url = (p) => (/^data:image\/jpeg/.test(p) ? p : /^img\/[\w-]+\.jpg$/.test(p) ? CONTENT_URL + p : '');
let order0;
/** Home page: words, photos, announcement, layout. Safe to run again with a different draft. */
export function applyPage(c) {
  for (const [el, kids] of originals) el.replaceChildren(...kids);
  for (const [k, v] of Object.entries(c.text || {})) { const el = /^\w+$/.test(k) && $(`[data-edit="${k}"]`); if (el && v) writeText(el, String(v)); }

  const img = $('#author-photo img'); if (img) { img.dataset.src0 ||= img.getAttribute('src'); img.src = url(c.photos?.author || '') || img.dataset.src0; }
  const band = $('#band'); if (band) { band.dataset.bg0 ||= band.style.getPropertyValue('--band-img'); const u = url(c.photos?.band || ''); band.style.setProperty('--band-img', u ? `url("${u}")` : band.dataset.bg0); }

  $('.ann')?.remove();
  if (c.bar?.on && c.bar.text) {
    const a = document.createElement(c.bar.href ? 'a' : 'div'); a.className = 'ann'; a.textContent = c.bar.text;
    if (/^(#[a-z-]+|https:\/\/.+)$/.test(c.bar.href || '')) { a.href = c.bar.href; if (c.bar.href[0] !== '#') { a.target = '_blank'; a.rel = 'noopener'; } }
    $('.top')?.before(a);
  }

  const main = $('#main'), L = c.layout || {}, closing = $('.closing'); if (!main || !closing) return;
  const movable = (order0 ||= $$('#main > section[id]').map((s) => s.id).filter((id) => id !== 'top' && id !== 'you'));
  const order = L.order?.length === movable.length && movable.every((id) => L.order.includes(id)) ? L.order : movable;
  order.forEach((id) => closing.before(document.getElementById(id)));
  const hidden = (L.hidden || []).filter((id) => movable.includes(id) && id !== 'book');
  movable.forEach((id) => document.getElementById(id).classList.toggle('off', hidden.includes(id)));
  // no buttons or menu links to a hidden section
  let css = document.getElementById('hidden-links'); if (!css) { css = document.createElement('style'); css.id = 'hidden-links'; document.head.append(css); }
  css.textContent = hidden.map((id) => `a[href="#${id}"]{display:none!important}`).join('');
  // keep the light / tinted backgrounds alternating when sections move
  $$('#main > section.block').forEach((s) => (s.dataset.alt0 ||= s.classList.contains('alt') ? '1' : '0'));
  if (order === movable && !hidden.length) $$('#main > section.block').forEach((s) => s.classList.toggle('alt', s.dataset.alt0 === '1'));
  else $$('#main > section.block:not(.off):not(.hidden)').forEach((s, i) => s.classList.toggle('alt', i % 2 === 1));
  document.documentElement.classList.toggle('custom-order', order !== movable || hidden.length > 0);
  for (const id of ['top', 'book', 'author', 'testimonials-wrap']) { const s = document.getElementById(id), v = L.look?.[id]; if (v) s.dataset.look = v; else delete s.dataset.look; }
}
