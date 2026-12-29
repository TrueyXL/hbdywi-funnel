// Shared browser helpers.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const viewerTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
export const params = new URLSearchParams(location.search);

export function fmt(iso, tz = viewerTz(), opts = {}) {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...opts }).format(new Date(iso));
}
export const fmtDate = (iso, tz) => fmt(iso, tz, { hour: undefined, minute: undefined, weekday: 'long', month: 'long' });
export const fmtTime = (iso, tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
export const tzName = (tz, iso = new Date()) => new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'long' }).formatToParts(new Date(iso)).find((p) => p.type === 'timeZoneName')?.value || tz;
export const money = (cents, cur = 'usd') => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur.toUpperCase(), maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function formData(form) {
  const d = Object.fromEntries(new FormData(form));
  for (const el of form.querySelectorAll('input[type=checkbox]')) d[el.name] = el.checked;
  return d;
}

export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.textContent; btn.setAttribute('aria-busy', 'true'); if (label) btn.textContent = label; }
  else { btn.removeAttribute('aria-busy'); if (btn.dataset.label) btn.textContent = btn.dataset.label; }
}

export function say(el, text, kind = 'err') {
  if (!el) return;
  el.className = 'msg ' + kind;
  el.textContent = text || '';
  el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
}

// anonymous first-party visitor id (no third-party cookies)
export function vid() {
  try {
    let v = localStorage.getItem('hb_vid');
    if (!v) { v = crypto.randomUUID(); localStorage.setItem('hb_vid', v); }
    return v;
  } catch { return ''; }
}
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

export function header() {
  const top = $('.top');
  if (top) addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 8), { passive: true });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))), { threshold: .12 }) : null;
  $$('.reveal').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));
}

export const BLOOM_SVG = '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 29V15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M16 21c-4 0-6.5-2.4-7-6 3.6.2 6.4 2.4 7 6Zm0-3c4 0 6.5-2.4 7-6-3.6.2-6.4 2.4-7 6Z" fill="currentColor" opacity=".55"/><path d="M16 14c-2.6-1.8-3.4-5-2-8.5 1.2.6 2 1.4 2 1.4s.8-.8 2-1.4c1.4 3.5.6 6.7-2 8.5Z" fill="currentColor"/></svg>';

// ---------------------------------------------------------------- seasonal themes
// The look is driven by a few colour tokens. Admin → Site → Theme picks a preset
// (or "brand" with custom colours), and every page applies it on load. The last
// theme is cached so returning visitors don't see a flash of the default colours.
// Every preset stays in the Volume One cover family (burgundy, cover red, gold, cream);
// the seasons only shift temperature so the book cover always looks at home.
export const THEMES = {
  brand:  { label: 'Book (default)', paper: '#fcf4e8', paper2: '#f6e8d4', card: '#fffcf6', ink: '#2b0b10', ink2: '#5e3a3a', line: '#ecdcc4', deep: '#66061e', accent: '#b2050a', soft: '#f8e1d6', gold: '#f4b618', cta: '#f4b618', ctaInk: '#3d0612', heroA: '#3a0208', heroB: '#8f0410', accentDark: '#ffc94a' },
  winter: { label: 'Winter · wine & champagne', paper: '#f7f3f1', paper2: '#ede5e3', card: '#fffdfc', ink: '#22101a', ink2: '#574250', line: '#e2d6d6', deep: '#4a0a23', accent: '#9e0b2f', soft: '#f3dfe3', gold: '#d8b45a', cta: '#d8b45a', ctaInk: '#2c0716', heroA: '#1e030c', heroB: '#5f0b26', accentDark: '#f0cf7e' },
  spring: { label: 'Spring · rose & honey', paper: '#fdf6f1', paper2: '#f9e8e1', card: '#fffdfb', ink: '#2c0f14', ink2: '#613f44', line: '#f0dcd4', deep: '#7a0f2b', accent: '#c11f3a', soft: '#fbe0e2', gold: '#f2c14e', cta: '#f2c14e', ctaInk: '#3d0a18', heroA: '#4a0617', heroB: '#b0193a', accentDark: '#ffd36b' },
  summer: { label: 'Summer · sunrise', paper: '#fff6e8', paper2: '#fde9cc', card: '#fffcf5', ink: '#2d1208', ink2: '#67412c', line: '#f3dcbc', deep: '#7c0a12', accent: '#b8360a', soft: '#fde4d2', gold: '#ffb707', cta: '#ffb707', ctaInk: '#3b0a0a', heroA: '#5a0505', heroB: '#d0400c', accentDark: '#ffc94a' },
  autumn: { label: 'Autumn · oxblood & amber', paper: '#f8efe4', paper2: '#efe0cd', card: '#fffaf3', ink: '#2a120c', ink2: '#5f3f30', line: '#e6d3bc', deep: '#5a0e12', accent: '#a3320b', soft: '#f3dccd', gold: '#d99a1e', cta: '#d99a1e', ctaInk: '#2e0a06', heroA: '#2e0706', heroB: '#7a1d0b', accentDark: '#f0b44a' },
};
const TOKEN = { paper: '--paper', paper2: '--paper-2', card: '--card', ink: '--ink', ink2: '--ink-2', line: '--line', deep: '--forest', accent: '--bloom', soft: '--bloom-soft', gold: '--gold' };
const ALWAYS = { cta: '--cta', ctaInk: '--cta-ink', heroA: '--hero-a', heroB: '--hero-b' }; // same in light + dark

/** theme: {preset: 'winter', custom: {accent:'#...', ...}} → injects a <style> overriding the light tokens + dark accent. */
export function applyTheme(theme, { cache = true } = {}) {
  if (!theme) return;
  const base = THEMES[theme.preset] || THEMES.brand;
  const t = { ...base, ...(theme.preset === 'custom' || theme.preset === 'brand' ? theme.custom || {} : {}) };
  const ok = (v) => /^#[0-9a-f]{3,8}$/i.test(v || '');
  const light = Object.entries(TOKEN).filter(([k]) => ok(t[k])).map(([k, v]) => `${v}:${t[k]}`).join(';');
  const always = Object.entries(ALWAYS).filter(([k]) => ok(t[k])).map(([k, v]) => `${v}:${t[k]}`).join(';');
  const dark = [always, ok(t.accentDark) ? `--bloom:${t.accentDark};--focus:${t.accentDark}` : ''].filter(Boolean).join(';');
  let el = document.getElementById('theme-tokens');
  if (!el) { el = document.createElement('style'); el.id = 'theme-tokens'; document.head.appendChild(el); }
  el.textContent = `:root{${light};${always};--focus:${t.accent}}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${dark}}}
:root[data-theme="dark"]{${dark}}`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.deep);
  document.documentElement.dataset.season = theme.preset || 'brand';
  // Imani's own colours are chosen for a light page, so phones in dark mode show them as picked
  if (theme.preset === 'custom') document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
  if (cache) store.set('hb_theme', theme);
}
applyTheme(store.get('hb_theme'), { cache: false });
