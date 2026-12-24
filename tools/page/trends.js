// Page test, 0.116.0 (item 425): which way the figures have gone over the last ten years, after
// the outside QA report of 5 Dec 2026. Run after `cargo run --release --bin strata -- game`:
//   node tools/page/trends.js
// Checks: arriving in year 160, the top bar and the contradictions box already show ten years;
// the lines hold still while paused (rule 388); a year later they still show at most ten; a
// game loaded from its save code shows the same lines.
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
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(600);
  const lines = () => p.$$eval('svg.spark', xs => xs.map(x => x.getAttribute('aria-label') + '|' + x.querySelector('polyline').getAttribute('points')));
  const top = await p.$$eval('#ticker svg.spark', xs => xs.map(x => x.getAttribute('aria-label')));
  check('arriving in year 160, the top bar shows ten years (' + top.length + ' lines)', top.length >= 4 && top.every(t => /10 years/.test(t)), top);
  const box = await p.$$eval('.feeding svg.spark', xs => xs.length);
  check('and so does the contradictions box (' + box + ')', box >= 5, box);
  const a = await lines(); await p.waitForTimeout(1200); const a2 = await lines();
  check('paused, the lines hold still', JSON.stringify(a) === JSON.stringify(a2), [a.length, a2.length]);
  // a year on
  const y0 = await p.evaluate(() => __strata.frame().y);
  const card = async () => { for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(150); } };
  await p.click('#speed [data-s="4"]'); await p.click('#play');
  for (let i = 0; i < 400 && (await p.evaluate(() => __strata.frame().y)) < y0 + 1; i++) {
    await p.waitForTimeout(150);
    if (!(await p.$eval('#card', c => c.hidden))) { await card(); if (await p.$eval('#play', x => x.getAttribute('aria-pressed') !== 'true')) await p.click('#play').catch(() => {}); }
  }
  if (await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true')) await p.click('#play');
  await card(); await p.waitForTimeout(400);
  const y1 = await p.evaluate(() => __strata.frame().y);
  check('the clock ran a year (' + y0 + ' to ' + y1 + ')', y1 > y0, [y0, y1]);
  const later = await p.$$eval('#ticker svg.spark', xs => xs.map(x => x.getAttribute('aria-label')));
  check('a year on, still ten years at most', later.length >= 4 && later.every(t => /over the last (\d+) years/.test(t) && +t.match(/last (\d+)/)[1] <= 10), later);
  const before = await lines();
  await p.click('#savebtn'); await p.waitForTimeout(200);
  const code = await p.$eval('#savecode', t => t.value);
  await p.fill('#savecode', code); await p.click('#saveload'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const g = document.querySelector('#goon'); if (g) g.click(); }); await p.waitForTimeout(400);
  const after = await lines();
  check('loaded from its save code, the same lines', JSON.stringify(before) === JSON.stringify(after), [before.length, after.length]);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
