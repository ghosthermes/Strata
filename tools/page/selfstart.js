// Page test, item 1097: Begin starts the clock. On 24 Dec 2026, 24 of 52 browsers on itch.io
// pressed Begin and never ran a day, with the clock saying how to start it.
// Checks, as a player sees it (navigator.webdriver off): a new game runs from Begin at speed 3
// and the clock's tutorial box comes and says how to stop it; Space stops it and shuts the box;
// under itch.io the play logs card holds the clock until it is answered, either way; a loaded
// game opens stopped; and under a script the clock waits, as every other page test expects.
//   node tools/page/selfstart.js
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const FILE = path.resolve(__dirname, '../../out/game/strata.html'), HASH = '#world=4469&era=80';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), errs = [], html = fs.readFileSync(FILE, 'utf8');
  const open = async (url, asPlayer) => {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
    // (nothing leaves this machine: the page is served here, and sends stop in the page, since a
    // page going away sends past the route: tools/page/itchlog.js)
    if (url.startsWith('https:')) await ctx.route('**/*', r => r.request().url().startsWith('https://html-classic.itch.zone/') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort());
    await ctx.addInitScript(() => { const real = window.fetch; window.fetch = function (u) { return String(u).includes('strata-playlog') ? Promise.resolve(new Response('{}', { status: 200 })) : real.apply(this, arguments); }; });
    if (asPlayer) await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(url); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(300);
    return p;
  };
  const look = p => p.evaluate(() => ({ run: document.querySelector('#clock').dataset.run, speed: document.querySelector('#speed [aria-current]').dataset.s, day: document.querySelector('#year').innerText, card: !document.querySelector('#card').hidden, box: document.querySelector('#tutor').hidden ? '' : document.querySelector('#tutor').dataset.step, text: document.querySelector('#tutor').innerText }));
  const file = 'file://' + FILE + HASH;
  let p = await open(file, true), a = await look(p);
  check('the clock is still while a seat is chosen', a.run !== '1', a);
  await p.click('#begin'); await p.waitForTimeout(2500);
  let s = await look(p);
  check('a new game runs from Begin, at speed 3, and days pass', s.run === '1' && s.speed === '3' && s.day !== a.day, [a.day, s]);
  check('the clock\'s box comes and says how to stop it', s.box === 'clock' && /stop and run/.test(s.text), s);
  await p.keyboard.press('Space'); await p.waitForTimeout(400);
  s = await look(p);
  check('Space stops the clock and shuts its box', s.run !== '1' && s.box !== 'clock', s);
  // the same game opened from its save stands still
  const code = await p.evaluate(() => window.__strata.save());
  await p.click('#savebtn'); await p.waitForSelector('#savecode'); await p.fill('#savecode', code); await p.click('#saveload'); await p.waitForTimeout(6000);
  s = await look(p);
  check('a loaded game opens stopped', s.run !== '1', s);
  await p.context().close();
  for (const [id, what] of [['#plog-yes', 'on'], ['#plog-no', 'off']]) {
    p = await open('https://html-classic.itch.zone/html/1/index.html' + HASH, true);
    await p.click('#begin'); await p.waitForSelector(id); await p.waitForTimeout(800);
    s = await look(p);
    check('the play logs card holds the clock (' + what + ')', s.run !== '1' && s.card, s);
    await p.click(id); await p.waitForTimeout(800);
    s = await look(p);
    check('logs ' + what + ': the clock runs once the card is answered', s.run === '1' && !s.card, s);
    await p.context().close();
  }
  p = await open(file, false); await p.click('#begin'); await p.waitForTimeout(800);
  s = await look(p);
  check('under a script the clock waits to be started', s.run !== '1', s);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
