// Owner page + public site in headless Chrome, as https://imanigreen.com, against the real Code.gs + Owner.gs
// (in-memory sheet, fake GitHub + Google). Nothing leaves this computer.  node tests/owner-e2e.mjs <1|2|3> [folder for screenshots]
// Three independent parts, each with its own server + Chrome:  for i in 1 2 3; do node tests/owner-e2e.mjs $i & done; wait
// 1 = login, dashboard, orders, requests · 2 = editor + what visitors see · 3 = layouts, failures, two editors, history
import https from 'node:https'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname), ROOT = path.join(here, '../public'), WT = here.includes('-owner/') ? '-owner' : '';
const H = await import(path.join(here, `../../HBDYWI-MAIL${WT}/test/harness.mjs`));
const { book, sent, ctl, repo, post, fns } = H, PART = Number(process.argv[2] || 1), OUT = process.argv[3] || '', PORT = 8440 + PART, DBG = 9370 + PART, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'own-'));
const I = 'imanigreen.info@gmail.com', soon = new Date(Date.now() + 5 * 864e5); soon.setUTCHours(2, 0, 0, 0);
ctl.google['a.b.ok'] = { aud: 'client-1', iss: 'https://accounts.google.com', email: I, email_verified: 'true', exp: String(Date.now() / 1000 + 9000) };
post({ type: 'leader', action: 'admin', key: 'IG-ADMIN', op: 'create', first: 'Terria', last: 'Bates', email: 'terria@example.com', circle: 'Morning Movers', product: 'bundle' });
const ref = book.Circles[1][4]; for (const [n, p] of [['Ashley Grant', 'ebook'], ['Brit Cole', 'bundle'], ['Chan Ruiz', 'audio']]) fns.onOrder({ name: n, email: n.split(' ')[0].toLowerCase() + '@example.com', product: p, ref, flow: 'stripe' });
if (!book.Activations) book.Activations = [['Signed up', 'Name', 'Email', 'Session', 'Time zone', 'Confirmed', 'Reminder 24h', 'Reminder 1h']];
book.Activations.push([new Date(), 'Dana Price', 'dana@example.com', soon, '', '', '', '']);
sent.length = 0; const calls = []; let contentDown = false;

const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', json: 'application/json' };
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test', '-keyout', tmp + '/k', '-out', tmp + '/c'], { stdio: 'ignore' });
const srv = https.createServer({ key: fs.readFileSync(tmp + '/k'), cert: fs.readFileSync(tmp + '/c') }, (q, s) => {
  const host = q.headers.host, u = new URL(q.url, 'https://' + host), send = (c, b, t) => { s.writeHead(c, { 'content-type': t || 'text/plain', 'access-control-allow-origin': '*' }); s.end(b); };
  if (host === 'script.google.com') { let b = ''; q.on('data', (x) => (b += x)); q.on('end', () => { const d = JSON.parse(b || '{}'); calls.push(d); send(200, JSON.stringify(post(d)), T.json); }); return; }
  if (host === 'trueyxl.github.io') { const f = repo.files[u.pathname.replace('/imani-site-content/', '')]; return contentDown ? send(500, 'x') : f ? send(200, Buffer.from(f.content, 'base64'), u.pathname.endsWith('jpg') ? T.jpg : T.json) : send(404, ''); }
  if (host === 'accounts.google.com') return send(200, "window.google={accounts:{id:{initialize(o){this.o=o},renderButton(el){const b=document.createElement('button');b.id='g';b.type='button';b.textContent='Sign in with Google';b.onclick=()=>this.o.callback({credential:'a.b.ok'});el.append(b)}}}}", T.js);
  if (host !== 'imanigreen.com') return send(404, '');
  let f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname); if (!path.extname(f)) f += '.html';
  if (!fs.existsSync(f)) return send(404, 'no'); let b = fs.readFileSync(f);
  if (f.endsWith('owner-api.js')) b = String(b).replace("GOOGLE_CLIENT_ID = ''", "GOOGLE_CLIENT_ID = 'client-1'");
  send(200, b, T[path.extname(f).slice(1)]);
}); await new Promise((r) => srv.listen(PORT, r));

const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + DBG, '--user-data-dir=' + tmp + '/p', '--ignore-certificate-errors', `--host-resolver-rules=MAP * 127.0.0.1:${PORT}, EXCLUDE localhost, EXCLUDE fonts.googleapis.com, EXCLUDE fonts.gstatic.com`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let tab; for (let i = 0; i < 60 && !tab; i++) { await sleep(250); try { tab = (await (await fetch(`http://localhost:${DBG}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const pend = {}, logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
  if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === 'Log.entryAdded' && /Content Security|Refused/.test(d.params.entry.text)) logs.push(d.params.entry.text); };
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (x) => { const r = (await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(x.slice(0, 120) + ' → ' + r.exceptionDetails.exception?.description); return r.result.value; };
const until = async (x, ms = 7000) => { for (let i = 0; i < ms / 100; i++) { try { if (await ev(x)) return true; } catch {} await sleep(100); } return false; };
const go = (u) => cdp('Page.navigate', { url: 'https://imanigreen.com' + u }), size = (w, h, m) => (W = w, cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: m ? 2 : 1, mobile: m }));
const shot = async (n) => { if (!OUT) return; await sleep(500); fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
const J = JSON.stringify, q = (s) => `document.querySelector(${J(s)})`, click = (s) => ev(`${q(s)}.click()`), type = (s, v) => ev(`(()=>{const e=${q(s)};e.value=${J(v)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
const text = () => ev('document.body.innerText'), D = "document.querySelector('iframe').contentDocument", F = (s) => `${D}.querySelector(${J(s)})`;
let bad = 0, n = 0, W = 0; const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + t, c ? '' : x); };
// phones widen their own viewport to fit content that is too wide, so compare with the real screen width
const noside = async (t) => ok(t + ': fits the screen', await ev(`Math.max(document.documentElement.scrollWidth, innerWidth) <= ${W} + 1`), await ev('document.documentElement.scrollWidth+" / "+innerWidth'));
await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Log.enable');
try {
  const signIn = async () => { await go('/owner'); await until(q('#g')); await click('#g'); return until(q('.money')); };
  const C = () => JSON.parse(Buffer.from(repo.files['content.json'].content, 'base64'));
  await size(390, 844, true);
  if (PART === 1) {
  await go('/owner'); ok('login page', await until(q('.login #g'))); await shot('1-login'); await noside('login');
  await type('[name=email]', I); await type('[name=secret]', 'wrong-one'); await click('.login .btn'); ok('wrong password: clear message', await until(`/don.t match/.test(${q('#toast')}.textContent)`));
  await click('#g'); ok('Google sign-in → dashboard', await until(q('.money')));
  let t = await text(); ok('sales, circles, Activation sign-ups shown', /\$79\.96/.test(t) && /Morning Movers/.test(t) && /3 of 5/.test(t) && /1 signed up/.test(t), t.slice(0, 500)); await shot('2-home'); await noside('home');
  await click('#shareqr'); ok('Activation QR', await until(q('dialog .qr svg'))); await click('dialog .x');

  await go('/owner#order'); await until(q('.order')); await type('[name=name]', 'Joy Fields'); await type('[name=email]', 'joy@example.com'); await click('[name=product][value=ebook]');
  ok('amount follows the product', (await ev(q('[name=amount]') + '.value')) === '14.99'); await shot('3-order'); await noside('order');
  await click('.order .btn.wide'); ok('asks to check the email', await until(q('#send') + `&&/joy@example.com/.test(document.body.innerText)`)); await shot('4-check');
  await ev(`${q('#send')}.click();${q('#send')}.click()`); ok('order sent once', await until(`/Order sent/.test(document.body.innerText)`) && sent.filter((m) => m.to === 'joy@example.com').length === 1);
  await click('.order .btn'); await type('[name=name]', 'Kim'); await type('[name=email]', 'kim@example.com'); await click('[name=product][value=audio]'); await click('[name=how][value=qr]'); await click('.order .btn.wide'); ok('pay-now QR', await until(q('.qr svg'))); await shot('5-qr');
  fns.onOrder({ name: 'Kim', email: 'kim@example.com', product: 'audio', flow: 'stripe' }); ok('page sees the payment by itself', await until(`/Order sent/.test(document.body.innerText)`, 10000));

  await size(390, 844, true); await go('/owner?y=1#ask'); await until(q('textarea')); await type('[name=what]', 'New price for the ebook'); await click('.order .btn.wide'); ok('request reaches Truey', await until(`/New price for the ebook/.test(${q('#reqs')}.innerText)`) && sent.some((m) => m.to === 'weunfolded@gmail.com')); await shot('15-ask'); await noside('ask');
  await click('#logout'); ok('log out', await until(q('.login')) && !(await ev(`localStorage.getItem('hb_owner')`)));
  }
  if (PART === 2) {
  await signIn(); await go('/owner#edit'); ok('editor opens the real site', await until(`${D}.documentElement.dataset.ready==='1'`, 12000)); await sleep(400);
  ok('nothing to publish yet', await ev(q('#pub') + '.disabled')); await ev(`${F('[data-edit=act_title]')}.scrollIntoView();${F('[data-edit=act_title] em')}.click()`);
  ok('tap words → box with *stars*', await until(q('#panel textarea')) && (await ev(q('#panel textarea') + '.value')) === 'The 45-Minute *Activation*'); await shot('6-words'); await noside('editor'); const seen = () => ev(`['.o-top','#pub','.ed-tools','#panel','#tabs'].every(s=>{const b=document.querySelector(s).getBoundingClientRect();return b.left>=0&&b.right<=${W}&&b.top>=0&&b.bottom<=845&&b.height>20})`); ok('editor: toolbar, Publish, panel and tabs all on screen', await seen());
  await type('#panel textarea', 'The Free *New Year* Session <img src=x onerror=alert(1)>'); ok('page updates as she types, as plain text', await ev(`${F('[data-edit=act_title] em')}.textContent==='New Year'&&!${F('[data-edit=act_title] img')}`));
  await ev(`${F('[data-edit=hero_button]')}.click()`); await until(q('#panel textarea') + `.value.startsWith('Join')`); await type('#panel textarea', 'Save my seat'); ok('button keeps its arrow', await ev(`!!${F('[data-edit=hero_button] .arr')}`));
  await ev(`${F('.bh-price')}.click()`); ok('price → Ask Truey', await until(`/Ask Truey to change it/.test(${q('#panel')}.innerText)`)); await shot('7-price');
  await ev(`${F('#co-pay')}.click()`); await sleep(200); ok('checkout does nothing in the editor', !calls.some((c) => /Cohort/.test(c.subject || '')) && !(await ev(`!!${F('.pw.open')}`)));
  await click('[data-tool=colors]'); await click('[data-p=winter]'); ok('ready-made look applied', await ev(`${D}.documentElement.dataset.season==='winter'`));
  await type('.pickers [name=main]', '#f0f0f0'); ok('unreadable color: warned', await ev(`!${q('#cp')}.hidden`)); await click('#pub'); ok('…and can\'t publish', await until(q('#toast.bad')) && !repo.files['content.json']);
  await type('.pickers [name=main]', '#123a6b'); await type('.pickers [name=accent]', '#8a1c4a'); await type('.pickers [name=background]', '#f7f9fc'); await ev(`${F('#top')}.scrollIntoView()`); await shot('8-colors');
  await click('[data-tool=layout]'); await click('.secs [data-id=groups] [data-eye]'); await click('.secs [data-id=author] [data-mv="-1"]'); await type('[data-look=top]', 'center'); ok('still all on screen after changing the layout', await seen()); await noside('layout tool'); await shot('9-layout');
  ok('hidden section has no buttons left', await ev(`getComputedStyle(${F('#groups')}).display==='none'&&[...${D}.querySelectorAll('a[href="#groups"]')].every(a=>getComputedStyle(a).display==='none')`));
  ok('book can\'t be hidden', !(await ev(`!!${q('.secs [data-id=book] [data-eye]')}`)));
  await click('[data-tool=dates]'); const before = await ev(`document.querySelectorAll('[data-i]').length`); await click('#add'); ok('added date is 6 PM Pacific', /T18:00$/.test(await ev(`[...document.querySelectorAll('[data-i]')].at(-1).value`)) && (await ev(`document.querySelectorAll('[data-i]').length`)) === before + 1);
  await click('[data-tool=quotes]'); await click('#add'); await type('#panel textarea', 'This book moved me.'); await type('#panel [name=name]', 'Test Reader');
  await click('[data-tool=bar]'); await type('#panel [name=text]', 'Free Activation this week'); await type('#panel [name=go]', '#activation'); ok('announcement shows on the page', await ev(`${F('.ann')}.textContent==='Free Activation this week'`));
  await go('/owner?x=1#edit'); await until(`${D}.documentElement.dataset.ready==='1'`, 12000); await sleep(500); ok('closing the page keeps the draft', await ev(`${F('[data-edit=hero_button]')}.textContent.startsWith('Save my seat')`));
  await click('#pub'); ok('published', await until(`/^Published/.test(${q('#toast')}.textContent)`)); 
  ok('saved cleanly', C().text.act_title === 'The Free *New Year* Session' && C().theme.colors.main === '#123a6b' && C().layout.hidden[0] === 'groups', J(C()));

  // --- what a visitor sees ---
  await go('/?skip=1'); ok('visitor sees the new words, colors, date, bar', await until(`${q('[data-edit=hero_button]')}.textContent.startsWith('Save my seat')&&${q('.ann')}&&getComputedStyle(document.documentElement).getPropertyValue('--forest').trim()==='#123a6b'&&document.querySelectorAll('#act-dates input').length===${before + 1}&&!${q('#testimonials-wrap')}.classList.contains('hidden')`));
  await noside('new site on a phone'); await shot('10-site-phone'); ok('welcome questions still work', (await go('/?gate=1'), await until(q('#gate'))));
  await go('/privacy'); ok('colors on the other pages too', await until(`getComputedStyle(document.documentElement).getPropertyValue('--forest').trim()==='#123a6b'`));
  }
  if (PART === 3) {
  await signIn(); { const S3 = post({ type: 'owner', action: 'google', token: 'a.b.ok' }).session; post({ type: 'owner', action: 'publish', session: S3, base: '', summary: 'seed', content: { text: { hero_button: 'Save my seat' }, dates: [soon.toISOString()], testimonials: [{ quote: 'This book moved me.', name: 'Test Reader' }], theme: { preset: 'custom', colors: { main: '#123a6b', accent: '#8a1c4a', button: '#f4b618', background: '#f7f9fc' } } } }); }
  for (const [w, h, m] of [[390, 844, true], [1280, 860, false]]) { await size(w, h, m);
    for (const look of ['flip', 'center']) for (const quotes of ['grid', 'stack']) { const c = { ...C(), layout: { look: { top: look, book: look, author: look, 'testimonials-wrap': quotes } } }; const keep = repo.files['content.json']; repo.files['content.json'] = { ...keep, content: Buffer.from(J(c)).toString('base64') };
      await go('/?skip=1&n=' + Math.random()); await until(`document.documentElement&&${q('#top')}&&${q('#top')}.dataset.look==='${look}'&&${q('#testimonials-wrap')}.dataset.look==='${quotes}'`); await noside(`${look}/${quotes} at ${w}px`);
      if (quotes === 'grid') { if (OUT) await sleep(2200); await shot(`11-${look}-${w}`); await ev(`${q('#author')}.scrollIntoView({behavior:'instant'})`); await shot(`12-author-${look}-${w}`); } repo.files['content.json'] = keep; } }
  await ev('localStorage.clear()'); contentDown = true; await go('/?skip=1'); ok('storage down: built-in site still works', await until(`document.querySelectorAll('#act-dates input').length>0&&${q('[data-edit=hero_button]')}.textContent.startsWith('Join the free')`)); contentDown = false;
  repo.files['content.json'] = { ...repo.files['content.json'], keep: 1 }; const real = repo.files['content.json'].content; repo.files['content.json'].content = Buffer.from('{oops').toString('base64'); await go('/?skip=1&b=1'); ok('broken file: built-in site still works', await until(`document.querySelectorAll('#act-dates input').length>0`)); repo.files['content.json'].content = real;

  // --- two editors, history, requests, desktop ---
  await signIn(); await shot('13-home-desktop'); await go('/owner#edit'); await until(`${D}.documentElement.dataset.ready==='1'`, 12000); await sleep(400);
  await ev(`${F('[data-edit=hero_tagline]')}.click()`); await type('#panel textarea', 'My own tagline'); const c0 = C(); c0.text.band_title = 'Changed elsewhere'; const S2 = post({ type: 'owner', action: 'google', token: 'a.b.ok' }).session; post({ type: 'owner', action: 'publish', session: S2, base: repo.files['content.json'].blob, content: c0, summary: 'other' });
  await click('#pub'); await until(q('#toast.bad')); ok('changed elsewhere: warned, both changes kept', await until(`${F('[data-edit=hero_tagline]')}.textContent==='My own tagline'&&${F('[data-edit=band_title]')}.textContent==='Changed elsewhere'`)); await shot('14-editor-desktop');
  await click('#pub'); await until(`/^Published/.test(${q('#toast')}.textContent)`); ok('second try publishes both', C().text.hero_tagline === 'My own tagline' && C().text.band_title === 'Changed elsewhere');
  await click('[data-tool=history]'); await until(q('#panel [data-id=original]')); await click('#panel [data-id=original]'); await click('#panel [data-id=original]'); ok('back to the original website', await until(`/back to that version/.test(${q('#toast')}.textContent)`) && !Object.keys(C()).length);
  }
  ok('no script errors or blocked content', !logs.length, [...new Set(logs)].slice(0, 6).join('\n'));
} catch (e) { bad++; console.log('✗ stopped:', e.message, '\n', [...new Set(logs)].slice(0, 5).join('\n')); await shot('error'); }
console.log(`part ${PART}: ${n - bad}/${n} passed`); ch.kill(); srv.close(); process.exit(bad ? 1 : 0);
