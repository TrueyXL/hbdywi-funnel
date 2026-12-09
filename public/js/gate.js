// "How bad do you really want it?" — the welcome gate.
// Name + four quick questions (two reflective), about a minute. The night sky
// brightens toward dawn with every answer; finishing floods the screen with
// sunrise and opens the site. Answers stay on this device (localStorage), so a
// returning visitor goes straight in. Only the multiple-choice answers are
// counted anonymously for Imani's analytics.
import { esc, store } from './common.js?v=202612091710';
import { emailImani, intent, setIntent, leaderRef, mail, MAIL_API } from './shop.js?v=202612091710';

// Name + email are asked for even when someone skips the questions, so Imani can follow up.
const LEAD_SENT = 'hb_lead_sent';
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

const KEY = 'hb_gate';
const COOKIE = 'hb_gate_done';
const remember = () => { try { document.cookie = `${COOKIE}=1; max-age=31536000; path=/; SameSite=Lax; Secure`; } catch {} };
export const getGate = () => { const g = store.get(KEY); if (g) remember(); return g || (document.cookie.includes(COOKIE + '=1') ? { done: true } : null); };
export const clearGate = () => { try { localStorage.removeItem(KEY); } catch {} };

export const WAITING = [
  ['weeks', 'A few weeks'], ['months', 'A few months'], ['year', 'A year or more'], ['long', 'Longer than I’d like to admit'],
];
export const BLOCKERS = [
  ['procrastination', 'I keep putting it off'], ['fear', 'Fear or self-doubt'], ['distraction', 'Distractions and a full life'],
  ['start', 'Not knowing where to start'], ['alone', 'Trying to do it alone'],
];
const WAIT_PHRASE = { weeks: 'for a few weeks', months: 'for months', year: 'for a year or more', long: 'longer than you’d like to admit' };
const CAPTIONS = ['', 'A quiet wish, for now.', 'A quiet wish, for now.', 'Something is stirring.', 'Something is stirring.', 'You want it. Let’s find out how much.',
  'You want it. Let’s find out how much.', 'It’s burning. Time to move.', 'It’s burning. Time to move.', 'More than anything.', 'More than anything. Let’s go.'];

/** Recommended pathway from the answers. */
export function recommend(g) {
  const map = {
    procrastination: { key: 'cohort', title: 'The Guided Cohort', why: 'Weekly meetings and a productivity workspace turn “someday” into a standing appointment.', href: '#cohort', cta: 'See the cohort' },
    distraction: { key: 'cohort', title: 'The Guided Cohort', why: 'A set time every Monday, a workspace and people expecting you: focus, built in.', href: '#cohort', cta: 'See the cohort' },
    fear: { key: 'activation', title: 'The free 45-Minute Activation', why: 'Begin gently. One live session to find clarity, with no pressure and no cost.', href: '#activation', cta: 'Reserve a free seat' },
    start: { key: 'activation', title: 'The free 45-Minute Activation', why: 'You don’t need every step, just the first one. This session helps you find it.', href: '#activation', cta: 'Reserve a free seat' },
    alone: { key: 'circle', title: 'An Accountability Circle', why: 'You were never meant to walk it alone. Gather five people and grow together.', href: '#groups', cta: 'Start a circle' },
  };
  return map[g?.blocker] || map.start;
}
export const firePhrase = (n) => (n >= 9 ? 'You’re ready. Let’s make moves.' : n >= 7 ? 'The fire is there. Now let’s build the habits.' : n >= 5 ? 'You want it. The next 24 days will tell you how much.' : 'Honest answer. Let’s rekindle the fire.');

export function runGate({ force = false, onPersonalize, track } = {}) {
  const done = getGate();
  if (done && !force) { document.documentElement.classList.remove('gated'); return Promise.resolve(done); }
  document.documentElement.classList.add('gated');

  const ans = { name: '', email: '', it: '', waiting: '', blocker: '', fire: 7 };
  const el = document.createElement('div');
  el.id = 'gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Welcome: how bad do you really want it?');
  const opt = (name, list, cls = '') => `<div class="g-opts ${cls}" role="group">${list.map(([v, l]) => `<button type="button" class="g-opt" data-k="${name}" data-v="${v}" aria-pressed="false">${l}</button>`).join('')}</div>`;
  el.innerHTML = `
    <canvas aria-hidden="true"></canvas><div class="horizon" aria-hidden="true"></div>
    <div class="g-dots" aria-hidden="true">${'<i></i>'.repeat(5)}</div>
    <div class="g-brand" aria-hidden="true">Imani Green</div>
    <div class="g-panel">
      <section class="g-step on" data-s="0">
        <span class="g-kicker">Volume One · The Work Starts Here</span>
        <h2>How bad do you <em>really</em> want it?</h2>
        <p>Before you step in, take one honest minute with yourself. Five quick answers, and the door opens.</p>
        <div class="g-nav"><button class="g-btn" type="button" data-next>Begin</button></div>
        <p class="g-hint">About a minute · your answers stay private on this device</p>
        <button class="g-skip" type="button" data-skip>Skip the questions</button>
      </section>
      <section class="g-step" data-s="1">
        <span class="g-kicker">First, hello</span>
        <h2>What should we call you?</h2>
        <input class="g-input" id="g-name" type="text" autocomplete="given-name" placeholder="Your first name" maxlength="40" aria-label="Your first name">
        <input class="g-input" id="g-email" type="email" inputmode="email" autocomplete="email" placeholder="Your email" maxlength="120" aria-label="Your email" style="margin-top:14px">
        <p class="g-hint" style="margin-top:12px">We'll email you your results and free resources from Imani. Unsubscribe anytime.</p>
        <div class="g-nav" style="margin-top:22px"><button class="g-back" type="button" data-back>Back</button><button class="g-btn" type="button" data-next disabled>Continue</button></div>
      </section>
      <section class="g-step" data-s="2">
        <span class="g-kicker">Reflect · 1 of 4</span>
        <h2><span data-name></span>, what’s your <em>“it”</em>?</h2>
        <p>The dream, goal or assignment you keep coming back to. A few words is enough.</p>
        <input class="g-input" id="g-it" type="text" placeholder="write my book · launch my business" maxlength="80" aria-label="Your it">
        <div class="g-nav" style="margin-top:28px"><button class="g-back" type="button" data-back>Back</button><button class="g-skip in" type="button" data-skip>Skip the rest</button><button class="g-btn" type="button" data-next disabled>Continue</button></div>
      </section>
      <section class="g-step" data-s="3">
        <span class="g-kicker">2 of 4</span>
        <h2>How long has it been <em>waiting</em> on you?</h2>
        ${opt('waiting', WAITING, 'two')}
        <div class="g-nav"><button class="g-back" type="button" data-back>Back</button><button class="g-skip in" type="button" data-skip>Skip the rest</button></div>
      </section>
      <section class="g-step" data-s="4">
        <span class="g-kicker">Reflect · 3 of 4</span>
        <h2>What usually gets <em>in the way</em>?</h2>
        <p>Be honest. Naming it is the first step past it.</p>
        ${opt('blocker', BLOCKERS)}
        <div class="g-nav"><button class="g-back" type="button" data-back>Back</button><button class="g-skip in" type="button" data-skip>Skip the rest</button></div>
      </section>
      <section class="g-step" data-s="5">
        <span class="g-kicker">4 of 4</span>
        <h2>So… how bad do you <em>want it</em>?</h2>
        <div class="g-score" aria-hidden="true">7</div>
        <div class="g-caption" aria-live="polite">It’s burning. Time to move.</div>
        <input class="g-range" id="g-fire" type="range" min="1" max="10" step="1" value="7" aria-label="How bad do you want it, from 1 to 10">
        <div class="g-ends"><span>Someday, maybe</span><span>More than anything</span></div>
        <div class="g-nav" style="margin-top:26px"><button class="g-back" type="button" data-back>Back</button><button class="g-skip in" type="button" data-skip>Skip</button><button class="g-btn" type="button" data-next>This is my answer</button></div>
      </section>
      <section class="g-step g-reveal" data-s="6">
        <span class="g-kicker">A new season begins</span>
        <h2><span data-name></span>, it’s time.</h2>
        <p class="g-it" data-it></p>
        <p data-reveal></p>
        <div class="g-nav"><button class="g-btn" type="button" data-enter>Step into the light</button></div>
      </section>
      <section class="g-step" data-s="7">
        <span class="g-kicker">Before you step in</span>
        <h2>Where should Imani send your <em>free resources</em>?</h2>
        <p>Leave your name and email and we'll send you the first pages, event invites and tools for the journey.</p>
        <input class="g-input" id="g-name2" type="text" autocomplete="given-name" placeholder="Your first name" maxlength="40" aria-label="Your first name">
        <input class="g-input" id="g-email2" type="email" inputmode="email" autocomplete="email" placeholder="Your email" maxlength="120" aria-label="Your email" style="margin-top:14px">
        <p class="g-hint" style="margin-top:12px">Unsubscribe anytime. We never share your email.</p>
        <div class="g-nav" style="margin-top:22px"><button class="g-btn" type="button" data-capture disabled>Enter the site</button></div>
        <button class="g-skip" type="button" data-nothanks>No thanks, just let me in</button>
      </section>
    </div>`;
  document.body.appendChild(el);

  let step = 0;
  const steps = [...el.querySelectorAll('.g-step')];
  const dots = [...el.querySelectorAll('.g-dots i')];
  const stopStars = () => {}; // no moving stars: kept simple for phones
  const nameIn = el.querySelector('#g-name'), itIn = el.querySelector('#g-it'), fire = el.querySelector('#g-fire');

  function progress() {
    const answered = [ans.name, ans.it, ans.waiting, ans.blocker, step >= 6 ? 'y' : ''].filter(Boolean).length;
    el.style.setProperty('--p', (step >= 6 ? 1 : answered / 5).toFixed(2));
    dots.forEach((d, i) => d.classList.toggle('on', i < answered));
  }
  function show(n) {
    const cur = steps[step];
    cur.classList.remove('on'); cur.classList.add('out');
    setTimeout(() => cur.classList.remove('out'), 450);
    step = n;
    setTimeout(() => {
      el.querySelectorAll('[data-name]').forEach((s) => (s.textContent = ans.name || 'Friend'));
      steps[step].classList.add('on');
      progress();
      const f = steps[step].querySelector('input, .g-opt[aria-pressed="true"], .g-opt, .g-btn');
      setTimeout(() => f?.focus({ preventScroll: true }), 350);
    }, 380);
  }
  const next = () => show(Math.min(step + 1, 6));
  const back = () => show(Math.max(step - 1, 0));

  const emailIn = el.querySelector('#g-email'), name2 = el.querySelector('#g-name2'), email2 = el.querySelector('#g-email2');
  const step1ok = () => { steps[1].querySelector('[data-next]').disabled = !ans.name || (ans.email !== '' && !okEmail(ans.email)); };
  nameIn.addEventListener('input', () => { ans.name = nameIn.value.trim().replace(/\s+/g, ' '); step1ok(); progress(); });
  emailIn.addEventListener('input', () => { ans.email = emailIn.value.trim(); step1ok(); });
  const capOk = () => { el.querySelector('[data-capture]').disabled = !(name2.value.trim() && okEmail(email2.value.trim())); };
  name2.addEventListener('input', capOk); email2.addEventListener('input', capOk);
  itIn.addEventListener('input', () => { ans.it = itIn.value.trim().replace(/\s+/g, ' '); steps[2].querySelector('[data-next]').disabled = ans.it.length < 2; progress(); });
  const paint = () => { const v = +fire.value; ans.fire = v; el.querySelector('.g-score').textContent = v; el.querySelector('.g-caption').textContent = CAPTIONS[v]; fire.style.setProperty('--fill', ((v - 1) / 9 * 100) + '%'); };
  fire.addEventListener('input', paint); paint();

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-skip')) {
      track?.('gate_skip', { at_step: step });
      if (ans.email) finish('skipped'); else { name2.value = ans.name; capOk(); show(7); }
    } else if (b.hasAttribute('data-capture')) {
      ans.name = name2.value.trim().replace(/\s+/g, ' '); ans.email = email2.value.trim(); finish('skipped');
    } else if (b.hasAttribute('data-nothanks')) {
      track?.('gate_no_email'); finish('skipped');
    } else if (b.hasAttribute('data-next')) {
      if (step === 5) prepareReveal();
      next();
    } else if (b.hasAttribute('data-back')) back();
    else if (b.dataset.k) {
      ans[b.dataset.k] = b.dataset.v;
      b.parentElement.querySelectorAll('.g-opt').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      progress(); setTimeout(next, 420);
    }
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.target.tagName === 'BUTTON') return;
    const btn = steps[step].querySelector('[data-next]:not([disabled]), [data-enter], [data-capture]:not([disabled])');
    if (btn) { e.preventDefault(); btn.click(); }
  });

  function prepareReveal() {
    const r = recommend(ans);
    el.querySelector('[data-it]').textContent = `“${ans.it}”`;
    el.querySelector('[data-reveal]').innerHTML = `It has been waiting ${esc(WAIT_PHRASE[ans.waiting] || 'long enough')}. Your dream isn’t dead; it’s waiting on you to become capable of carrying it. ${esc(firePhrase(ans.fire))}`
      + `<br><br><span style="color:#f3d892">Your first step:</span> ${esc(r.title)}.`;
  }

  let finish;
  return new Promise((resolve) => {
    finish = (how) => {
      const data = { ...ans, how, at: new Date().toISOString(), v: 2 };
      store.set(KEY, data); remember();
      if (how === 'complete') track?.('gate_complete', { waiting: ans.waiting, blocker: ans.blocker, fire: ans.fire });
      sendLead(data);
      onPersonalize?.(data);
      el.classList.add('rise');
      setTimeout(() => {
        document.documentElement.classList.remove('gated');
        document.documentElement.classList.add('dawn');
        scrollTo(0, 0);
        el.classList.add('gone');
        resolve(data);
      }, 1700);
      setTimeout(() => { stopStars(); el.remove(); document.documentElement.classList.remove("dawn"); }, 3800);
    };
    el.querySelector('[data-enter]').addEventListener('click', () => finish('complete'));
    setTimeout(() => steps[0].querySelector('.g-btn').focus({ preventScroll: true }), 300);
  });
}

/** Email the visitor's details to Imani once (FormSubmit), and prefill checkout with their email. */
function sendLead(d) {
  if (!d.email || !okEmail(d.email)) return;
  if (!intent().email) setIntent({ ...intent(), email: d.email });
  if (store.get(LEAD_SENT) === d.email) return;
  const lab = (list, v) => (list.find(([k]) => k === v) || [, ''])[1];
  if (MAIL_API) {
    mail('lead', { name: d.name || '', email: d.email, consent: true, source: d.how === 'complete' ? 'Welcome questions (answered all)' : 'Welcome screen (skipped questions)',
      answers: { it: d.it || '', waiting: lab(WAITING, d.waiting), blocker: lab(BLOCKERS, d.blocker), fire: d.how === 'complete' ? String(d.fire) : '', rec: d.blocker ? recommend(d).title : '' } })
      .then((ok) => ok && store.set(LEAD_SENT, d.email));
    return;
  }
  emailImani(`New website visitor: ${d.name || d.email}`, {
    Name: d.name || '', Email: d.email,
    'Welcome questions': d.how === 'complete' ? 'Answered all' : 'Skipped',
    'Their "it"': d.it || '', 'Waiting': lab(WAITING, d.waiting), 'What gets in the way': lab(BLOCKERS, d.blocker),
    'How bad (1-10)': d.how === 'complete' ? String(d.fire) : '', 'Suggested next step': d.blocker ? recommend(d).title : '',
    'Consent': 'Gave email on the welcome screen to receive results and resources (can unsubscribe).',
  }).then(() => store.set(LEAD_SENT, d.email)).catch(() => {});
}
