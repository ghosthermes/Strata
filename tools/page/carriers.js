// Page test: who carries the trade (item 719). Thesis: the board says who keeps the gap on each
// lane. Counter: a figure on a row can part from the engine's, and a button can offer a port where
// none may stand. Synthesis: every row is read against the engine's own lanes, and a port ordered
// from a row is found under way in the region it named.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/carriers.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.env.SHOT ? 2 : 1 })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('strata-tutor', JSON.stringify({ off: true })); } catch (e) {} });
  // (which seat has a busy lane moves with the balance: the first that has a work to offer)
  let cy = null;
  for (const at of [7, 3, 5, 11].flatMap(w => [160, 80].flatMap(e => [0, 1, 2, 3].map(s => `#world=${w}&era=${e}&seat=${s}`)))) {
    await p.goto('about:blank'); await p.goto(PAGE + at);
    await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1200);
    await p.click('#begin'); await p.waitForTimeout(600);
    await p.evaluate(() => strataPanel.open('realm', 'market')); await p.waitForTimeout(400);
    cy = await p.evaluate(() => STRATA_BENCH.worldMarket().j.cy.filter(l => l[4] + l[5] >= 0.05).sort((a, b) => b[4] + b[5] - a[4] - a[5]));
    if (cy.length && await p.$$eval('.wmcy button:not([disabled])', x => x.length)) break;
  }
  const rows = await p.$$eval('.wmcy', x => x.map(r => r.textContent));
  ok(rows.length === cy.length && rows.length > 0, `a row for each lane that paid (${rows.length})`);
  const fig = x => x.toFixed(x < 10 ? 1 : 0);
  ok(cy.every((l, i) => rows[i].includes(`${l[6]} : ${l[7]}`) && rows[i].includes('you ' + fig(l[4]) + ' of ' + fig(l[4] + l[5]))), 'with the berths at each end and what each side made');
  ok(cy.every(l => { const n = l[6] + l[7], all = l[4] + l[5]; return l[4] >= 0 && l[5] >= 0 && all > 0 && n >= 0; }), 'nothing negative in it');
  const can = cy.filter(l => l[8] && l[5] > 0);
  ok(await p.$$eval('.wmcy button', x => x.length) === can.length, `and a work to order where one more may stand and there is a gain to take (${can.length})`);
  if (process.env.SHOT) { await p.evaluate(() => document.querySelector('.wmcy').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.env.SHOT }); }
  const at = await p.$eval('.wmcy button:not([disabled])', x => [+x.dataset.build, +x.dataset.at]);
  await p.click('.wmcy button:not([disabled])'); await p.waitForTimeout(400);
  const after = await p.evaluate(() => STRATA_BENCH.worldMarket().j.cy);
  ok(after.filter(l => l[1] === at[1] && (l[3] ? 2 : 1) === at[0]).every(l => l[8] === 0), 'ordered from the row, it is under way where the row said');
  // (councils and a Directorate book it with the treasury: the books have a line for it)
  ok(!errs.length, 'no page error' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(failed ? failed + ' failed' : 'all pass');
  process.exit(failed ? 1 : 0);
})();
