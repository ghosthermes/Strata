// Page test: a neighbour in arms has choices of its own (item 274). Thesis: the window on a
// neighbour only pointed to other pages. Counter: new verbs would be new engine. Synthesis: the
// two the engine already has stand in the window itself: declare (which opens the goal card) and
// the border, shut or following policy; pressing the border moves the engine and the window
// reads it back.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/neighbour.js [shot.png]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  const q = await p.evaluate(() => { const S = window.__strata; for (let m = 0; m < 2; m++) S.month(); const F = S.frame(), bd = (F.seat.borders || []).find(x => !x[4]); return bd ? bd[0] : -1; });
  if (q < 0) { console.log('--   this seat has no neighbour at peace'); await b.close(); process.exit(0); }
  await p.evaluate(q => window.__strata.event('war:' + q), q); await p.waitForTimeout(300);
  ok(await p.locator('#card .evwin').count() === 1, 'the window on a neighbour opens');
  ok(await p.locator('#card .evwin [data-declare], #card .evwin [data-sub-go="war"]').count() >= 1, 'it offers the war, or says why not');
  const two = await p.locator('#card .evwin [data-border]').count();
  ok(two === 2, 'the border stands in the window: follow policy, embargo');
  const mine = () => p.evaluate(q => window.__strata.frame().seat.borders.find(x => x[0] === q)[1], q);
  await p.click(`#card .evwin [data-border="${q},2"]`); await p.waitForTimeout(300);
  ok(await mine() === 2, 'embargo shuts the border in the engine');
  ok(await p.locator(`#card .evwin [data-border="${q},2"][aria-pressed="true"]`).count() === 1, 'and the window reads it back');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await p.click(`#card .evwin [data-border="${q},3"]`); await p.waitForTimeout(300);
  ok(await mine() !== 2, 'follow policy opens it again');
  const dec = p.locator('#card .evwin [data-declare]:not([aria-disabled="true"])');
  if (await dec.count()) { await dec.first().click(); await p.waitForTimeout(300); ok(await p.locator('#card [data-war-for]').count() === 1, 'Declare war opens the goal card'); }
  else console.log('--   a truce or a tie of subjection holds: no declaration to open');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
