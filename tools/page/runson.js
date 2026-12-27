// Page test, item 1120: a game runs on past year 400. Until 0.205.0 the clock stopped itself on
// every beat from there, several times a month, with no card and no word.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/runson.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + '?noahead#world=7&era=240'); await p.waitForSelector('#begin', { timeout: 90000 });
  await p.waitForFunction(() => document.getElementById('loading').hidden);
  // a reign nobody steered, brought to the last weeks of year 399
  const code = 'STRATA.' + Buffer.from(JSON.stringify({ f: 2, v: '0.203.0', g: 6, seed: 7, seat: 3, era: 240, log: [360 * 159 + 330], st: {} })).toString('base64url');
  await p.evaluate(c => window.__strata.load(c), code);
  const at = () => p.evaluate(() => { const f = __strata.frame(); return f.y * 12 + f.mo; }), from = await at();
  check('the game opens just short of year 400', from >= 399 * 12 && from < 400 * 12, from);
  // (cards may still stop the clock, as at any age: each is put away. A stop with no card is the fault)
  let mute = 0;
  await p.keyboard.press('5');
  for (const end = Date.now() + 45000; Date.now() < end && await at() < 402 * 12;) {
    mute += await p.evaluate(() => { const c = document.getElementById('card'), up = !c.hidden, stopped = document.getElementById('play').getAttribute('aria-pressed') !== 'true'; c.hidden = true; if (stopped) document.getElementById('play').click(); return stopped && !up ? 1 : 0; });
    await p.waitForTimeout(100);
  }
  check('it reaches year 402 in under 45 seconds at speed 5', await at() >= 402 * 12, [from, await at()]);
  check('the clock did not stop without a card (' + mute + ')', mute <= 1, mute);
  check('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(failed ? 1 : 0);
})();
