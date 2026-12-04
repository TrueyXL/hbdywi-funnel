// Kept deliberately simple (Imani, 2026-12-03): no floating particles, no 3D tilt, no parallax,
// no scroll-triggered reveals. Everything is visible immediately on every device.
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function playHero() {
  document.querySelector('.hero')?.classList.add('play');
}

export function initMotion() {
  $$('.reveal').forEach((el) => el.classList.add('in'));

  // active nav link
  const links = $$('.top nav a[href^="#"]').map((a) => ({ a, sec: document.querySelector(a.getAttribute('href')) })).filter((x) => x.sec);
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
