// Colour maths for Imani's own colours. She picks four; everything else is worked out from them.
// colorProblem has the same rules as Owner.gs, which has the final say when she publishes.
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lum = (h) => { const c = rgb(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

export function colorProblem(c) {
  if (contrast(c.main, '#ffffff') < 4.5) return 'The main color is too light for white text. Pick a darker one.';
  if (contrast(c.main, c.background) < 4.5) return 'The main color is too close to the background.';
  if (contrast(c.accent, c.background) < 4.5) return 'The accent color is too close to the background. Pick a darker accent.';
  if (contrast(c.button, c.main) < 3) return 'The button color is too close to the main color. Pick a brighter button.';
  return '';
}

/** Four picked colours → the full set of theme colours used by applyTheme. */
export function derive({ main, accent, button, background }) {
  const dark = mix(main, '#000000', .55);
  return { paper: background, paper2: mix(background, main, .07), card: mix(background, '#ffffff', .65), ink: dark, ink2: mix(main, '#000000', .25), line: mix(background, main, .16),
    deep: main, accent, soft: mix(background, accent, .12), gold: button, cta: button, ctaInk: contrast(button, dark) >= 4.5 ? dark : contrast(button, '#ffffff') > contrast(button, '#000000') ? '#ffffff' : '#000000',
    heroA: mix(main, '#000000', .45), heroB: main, accentDark: button };
}
