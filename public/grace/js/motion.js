// Motion layer: hero entrance, 3D cover that follows the pointer, gentle parallax,
// staggered reveals, reading progress in the header and the active nav link.
// Everything uses transform/opacity only and pauses for reduced motion.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function playHero() {
  const hero = document.querySelector('.hero');
  if (!hero) return;
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('play')));
}

export function initMotion() {
  // stagger: children of [data-stagger] reveal one after another
  const staggered = [];
  $$('[data-stagger]').forEach((g) => [...g.children].forEach((c, i) => { c.classList.add('reveal'); c.style.setProperty('--i', i); staggered.push(c); }));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    staggered.forEach((c) => io.observe(c));
  } else staggered.forEach((c) => c.classList.add('in'));

  // 3D cover follows the pointer (and a slow idle sway on touch screens)
  const covers = $$('.book3d .cover');
  let tx = 0, ty = 0, cx = 0, cy = 0;
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });

  // parallax targets
  const par = $$('[data-parallax]').map((el) => ({ el, f: parseFloat(el.dataset.parallax) || .1 }));
  const top = document.querySelector('.top');
  const links = $$('.top nav a[href^="#"]').map((a) => ({ a, sec: document.querySelector(a.getAttribute('href')) })).filter((x) => x.sec);

  function tick(t) {
    cx += (tx - cx) * .06; cy += (ty - cy) * .06;
    const idle = matchMedia('(hover: none)').matches ? Math.sin(t / 2400) * .25 : 0;
    for (const c of covers) {
      const base = c.classList.contains('small-cover') ? -10 : -14;
      c.style.setProperty('--ry', `${base + (cx + idle) * 18}deg`);
      c.style.setProperty('--rx', `${4 - cy * 10}deg`);
      c.style.setProperty('--shine', `${50 + (cx + idle) * 60}%`);
    }
    const vh = innerHeight;
    for (const { el, f } of par) {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) continue;
      el.style.setProperty('--py', `${((r.top + r.height / 2) - vh / 2) * -f}px`);
    }
    if (top) {
      const max = document.documentElement.scrollHeight - vh;
      top.style.setProperty('--read', max > 0 ? (scrollY / max).toFixed(4) : 0);
    }
    raf = requestAnimationFrame(tick);
  }
  let raf = 0;
  if (!reduce) raf = requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!reduce && !raf) raf = requestAnimationFrame(tick); });

  // active nav link
  if ('IntersectionObserver' in window && links.length) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) links.forEach((l) => l.a.classList.toggle('on', l.sec === e.target));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((l) => io.observe(l.sec));
  }

  // excerpt: fade-out hint disappears at the end
  const ex = document.querySelector('.excerpt');
  if (ex) ex.addEventListener('scroll', () => ex.parentElement.classList.toggle('end', ex.scrollTop + ex.clientHeight >= ex.scrollHeight - 8), { passive: true });
}
