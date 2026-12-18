// Page test, 0.115.0 (items 421, 422, 423, 427): the start card says what it offers, after an
// outside first-impression report (5 Dec 2026). Run after `cargo run --release --bin strata -- game`:
//   node tools/page/startcard.js
// Checks: the terms the report found unexplained open entries; each era button carries badges;
// the seat shows its order's levers and contradictions; the card stands in three bands; and
// "capital" as a region's chief place is not mistaken for the order.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  const eras = await p.$$eval('#eras button', bs => bs.map(x => x.querySelectorAll('.badge, .chip').length));
  check('each era button carries badges (' + eras.join(', ') + ')', eras.length === 4 && eras.every(n => n >= 2), eras);
  // (item 539: a first visit opens on the era marked a good first game)
  const first = await p.evaluate(() => { const b = document.querySelector('#eras [aria-pressed="true"]'); return [b && b.dataset.era, __strata.frame().y]; });
  check('a first visit opens on year 80', first[0] === '80' && first[1] === 80, first);
  const order = await p.evaluate(() => { const o = document.querySelector('#card .order'); return o ? [o.querySelectorAll('.badge, .lv').length, __strata.frame().seat.levers.length] : null; });   // (levers stand as .lv with their setting since item 503)
  check('the seat shows its levers and contradictions (' + (order && order[0]) + ' badges)', order && order[0] > order[1], order);
  const bands = await p.$$eval('#card .band', xs => xs.length);
  check('the card stands in bands (when, who, the story, settings)', bands === 4, bands);
  const terms = await p.$$eval('#card .tt', xs => [...new Set(xs.map(x => x.dataset.t))]);
  check('the seat and the ruling order open their entries', terms.includes('seat') && terms.some(t => ['capital', 'the lords', 'the councils', 'the directorate'].includes(t)), terms);
  await p.click('#begin'); await p.waitForTimeout(500);
  const play = await p.$$eval('.tt', xs => [...new Set(xs.map(x => x.dataset.t))]);
  const want = ['the exploited', 'rupture risk', 'strain', 'clarity', 'organisation'];
  check('the first frame opens ' + want.join(', '), want.every(k => play.includes(k)), want.filter(k => !play.includes(k)));
  const cap = await p.evaluate(() => [...document.querySelectorAll('[data-t="capital"]')].map(x => x.textContent));
  check('"capital" opens the order only where the order is meant', cap.every(t => t === 'capital'), cap);
  // and a player who has begun a game comes back to the era they began in
  await p.reload(); await p.waitForSelector('#begin'); await (await p.$('#eras [data-era="160"]')).click(); await p.waitForTimeout(500); await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(300); await p.reload(); await p.waitForSelector('#begin', { timeout: 60000 });
  const back = await p.evaluate(() => __strata.frame().y);
  check('a returning player opens on the era they last began in', back === 160, back);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
