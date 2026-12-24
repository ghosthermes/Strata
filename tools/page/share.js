// Page test: something to share (item 223). Thesis: a world travels in a link (its number, era,
// map maker and seat, after the #) and a reign is copied as plain text. Counter: a link that
// quietly opens another world, or a seat that is not the one shared, is worse than no link.
// Synthesis: open the page on a link, check the start card is on that world, era and seat, and
// that the page's own link and its reign text name them back.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/share.js
const path = require('path');
const { chromium } = require('playwright');
const BASE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  let p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  // a first visit: pick a seat, read the link the page writes
  await p.goto(BASE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="80"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#nextpol'); await p.waitForTimeout(800);
  const A = await p.evaluate(() => STRATA_BENCH.share());
  ok(/#world=\d+&era=80&gen=\d+&seat=\d+$/.test(A.link), `the page writes its world into the link (${A.link.replace(/^.*#/, '#')})`);
  ok((await p.evaluate(() => location.hash)) === A.link.replace(/^[^#]*/, ''), 'the address bar carries the same link');
  const name = await p.$eval('#card .who b', x => x.textContent);
  // a friend opens it
  const p2 = await ctx.newPage(); p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(A.link);
  await p2.waitForSelector('#begin', { timeout: 60000 });
  const B = await p2.evaluate(() => STRATA_BENCH.share());
  ok(B.seed === A.seed && B.era === 80 && B.gen === A.gen, `the link opens the same world (world ${B.seed}, year ${B.era})`);
  ok(B.sel === A.sel && (await p2.$eval('#card .who b', x => x.textContent)) === name, `with the same realm picked (${name})`);
  ok(await p2.$eval('[data-era="80"]', x => x.getAttribute('aria-pressed') === 'true'), 'and the same era pressed');
  // a reign, copied
  await p2.click('#begin'); await p2.waitForTimeout(400);
  await p2.keyboard.press('5'); await p2.click('#play'); await p2.waitForTimeout(9000);
  const R = (await p2.evaluate(() => STRATA_BENCH.share())).reign;
  ok(R.startsWith('STRATA ') && R.includes(name) && R.includes('world ' + A.seed), 'the reign as text names the game, the realm and the world');
  ok((/\nPeople: /.test(R) && /\nYears: /.test(R) || /only just begun/.test(R)) && !/<[a-z]/i.test(R), 'it carries the reign\'s figures, with no markup');
  ok(R.trim().endsWith(B.link.replace(/^.*#/, '#')) || R.includes('Play this world: '), 'and ends on the link to the world');
  // a link with nonsense opens a world all the same
  const p3 = await ctx.newPage(); p3.on('pageerror', e => errs.push(e.message));
  await p3.goto(BASE + '#world=abc&era=7&seat=99999');
  await p3.waitForSelector('#begin', { timeout: 60000 });
  ok((await p3.evaluate(() => STRATA_BENCH.share())).seed > 0, 'a broken link falls back to a new world');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(failed ? failed + ' failed' : 'all pass');
  process.exit(failed ? 1 : 0);
})();
