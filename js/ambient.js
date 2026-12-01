// Living background: soft light drifting slowly behind the page, leaning gently
// toward the pointer, with a few golden motes rising like morning dust.
// Colours are read from the theme tokens, so seasonal presets recolour it too.
// Pauses when the tab is hidden; a single still frame for reduced motion.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function cssColor(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
function rgba(hex, a) {
  const m = hex.replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (!m) return `rgba(212,166,74,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}

export function startAmbient({ canvas, density = 1 } = {}) {
  const c = canvas || Object.assign(document.createElement('canvas'), { id: 'ambient' });
  if (!canvas) { c.setAttribute('aria-hidden', 'true'); document.body.prepend(c); }
  const ctx = c.getContext('2d');
  let W = 0, H = 0, dpr = 1, palette = [];
  const pointer = { x: .5, y: .35, tx: .5, ty: .35 };

  const blobs = [
    { x: .18, y: .22, r: .55, sp: .00011, ph: 0, key: 'gold', a: .32 },
    { x: .82, y: .18, r: .5, sp: .00009, ph: 2.1, key: 'soft', a: .55 },
    { x: .7, y: .78, r: .6, sp: .00007, ph: 4.2, key: 'bloom', a: .1 },
    { x: .2, y: .85, r: .45, sp: .0001, ph: 1.3, key: 'soft', a: .45 },
    { x: .5, y: .5, r: .38, sp: .00013, ph: 3.3, key: 'gold', a: .16 },
  ];
  const motes = Array.from({ length: Math.round(28 * density) }, () => newMote(true));
  function newMote(anywhere) {
    return { x: Math.random(), y: anywhere ? Math.random() : 1.05, r: .6 + Math.random() * 1.8, v: .00006 + Math.random() * .00012,
             sway: Math.random() * Math.PI * 2, a: .25 + Math.random() * .45 };
  }

  function readPalette() {
    palette = {
      gold: cssColor('--gold', '#d4a64a'),
      soft: cssColor('--bloom-soft', '#f7e3e1'),
      bloom: cssColor('--bloom', '#a3132b'),
    };
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight;
    c.width = Math.round(W * dpr * .6); c.height = Math.round(H * dpr * .6); // render small, CSS scales up: softer + cheaper
    ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
  }

  function frame(t) {
    pointer.x += (pointer.tx - pointer.x) * .02;
    pointer.y += (pointer.ty - pointer.y) * .02;
    const scroll = (window.scrollY || 0) / Math.max(1, document.body.scrollHeight - innerHeight);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    for (const b of blobs) {
      const k = t * b.sp + b.ph;
      const x = (b.x + Math.sin(k) * .08 + (pointer.x - .5) * .06) * W;
      const y = (b.y + Math.cos(k * 1.3) * .07 + (pointer.y - .5) * .05 - scroll * .15) * H;
      const r = b.r * Math.max(W, H) * (1 + Math.sin(k * .7) * .06);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const col = palette[b.key];
      g.addColorStop(0, rgba(col, b.a));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const gold = palette.gold;
    for (const m of motes) {
      m.y -= m.v * 16; m.sway += .01;
      if (m.y < -.05) Object.assign(m, newMote(false));
      const x = (m.x + Math.sin(m.sway) * .01) * W, y = m.y * H;
      ctx.beginPath(); ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(gold, m.a * (0.6 + 0.4 * Math.sin(m.sway * 2)));
      ctx.fill();
    }
  }

  let raf = 0;
  function loop(t) { frame(t); raf = requestAnimationFrame(loop); }
  function start() { if (!raf && !reduce) raf = requestAnimationFrame(loop); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  readPalette(); resize();
  addEventListener('resize', () => { resize(); if (reduce) frame(0); }, { passive: true });
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth; pointer.ty = e.clientY / innerHeight; }, { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  // theme changes (season picker / admin theme) → recolour
  new MutationObserver(readPalette).observe(document.head, { childList: true, subtree: true, characterData: true });
  if (reduce) frame(0); else start();
  return { stop, start, refresh: readPalette };
}

// Night sky for the gate: slow stars that brighten as dawn approaches.
export function startStars(canvas, getProgress) {
  const ctx = canvas.getContext('2d');
  let W, H;
  const stars = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random() * .85, r: Math.random() * 1.3 + .2, tw: Math.random() * 6.28, s: .0006 + Math.random() * .0016 }));
  function resize() { const d = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  resize(); addEventListener('resize', resize, { passive: true });
  let raf = 0, px = 0, py = 0, tx = 0, ty = 0;
  addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth - .5); ty = (e.clientY / innerHeight - .5); }, { passive: true });
  function loop(t) {
    px += (tx - px) * .03; py += (ty - py) * .03;
    const p = getProgress();
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const a = (.35 + .65 * Math.abs(Math.sin(t * s.s + s.tw))) * (1 - p * .75);
      ctx.beginPath(); ctx.arc((s.x + px * .015 * s.r) * W, (s.y + py * .012 * s.r) * H, s.r, 0, 6.283);
      ctx.fillStyle = `rgba(255, 240, 220, ${a})`; ctx.fill();
    }
    raf = requestAnimationFrame(loop);
  }
  if (reduce) loop(0), cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

// Embers for the dark hero: warm sparks drifting up through the cover sky,
// leaning away from the pointer, plus one slow sunrise glow that breathes.
export function startEmbers(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, raf = 0, visible = true;
  const pointer = { x: .5, y: .5, tx: .5, ty: .5 };
  const make = (any) => ({ x: Math.random(), y: any ? Math.random() : 1.05, r: .6 + Math.random() * 2.2, v: .0004 + Math.random() * .0011,
    sway: Math.random() * 6.28, hue: Math.random() < .7 ? [255, 196, 80] : [255, 140, 70], a: .35 + Math.random() * .5 });
  const sparks = Array.from({ length: 70 }, () => make(true));
  function resize() { const d = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function frame(t) {
    pointer.x += (pointer.tx - pointer.x) * .03; pointer.y += (pointer.ty - pointer.y) * .03;
    ctx.clearRect(0, 0, W, H);
    const gx = W * (.7 + (pointer.x - .5) * .06), gy = H * 1.02, gr = Math.max(W, H) * (.55 + Math.sin(t / 3000) * .04);
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, 'rgba(255, 196, 70, .28)'); g.addColorStop(1, 'rgba(255, 196, 70, 0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of sparks) {
      s.y -= s.v; s.sway += .012;
      if (s.y < -.05) Object.assign(s, make(false));
      const push = (s.x - pointer.x) * .02;
      const x = (s.x + Math.sin(s.sway) * .012 + push) * W, y = s.y * H;
      const a = s.a * Math.min(1, s.y * 1.6) * (.65 + .35 * Math.sin(s.sway * 3));
      const rg = ctx.createRadialGradient(x, y, 0, x, y, s.r * 4);
      rg.addColorStop(0, `rgba(${s.hue[0]},${s.hue[1]},${s.hue[2]},${a})`); rg.addColorStop(1, `rgba(${s.hue[0]},${s.hue[1]},${s.hue[2]},0)`);
      ctx.fillStyle = rg; ctx.fillRect(x - s.r * 4, y - s.r * 4, s.r * 8, s.r * 8);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function loop(t) { if (visible) frame(t); raf = requestAnimationFrame(loop); }
  resize(); addEventListener('resize', resize, { passive: true });
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth; pointer.ty = e.clientY / innerHeight; }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);
  if (reduce) frame(0); else raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!reduce && !raf) raf = requestAnimationFrame(loop); });
  return () => cancelAnimationFrame(raf);
}
