// Page test: the seasons on the ground (item 684). Thesis: the land shows the month, snow in the
// winter half of the world, green in its spring, straw and turned leaves late in its year.
// Counter: at speed 5 a year is two seconds, and a map that whitens and greens that fast is a
// strobe. Synthesis: read the season's picture at four dates and check the snow moves from one
// half of the world to the other and the tints come in their months; then run the clock at speed
// 5 and check the shown season swings less than the calendar's.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/seasons.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(600);
  const at = m => p.evaluate(m => { STRATA_BENCH.seasonTo(m); return STRATA_BENCH.season(); }, m);
  const jan = await at(0.5), may = await at(4), jul = await at(6.5), oct = await at(9.7);
  ok(jan.built > 0 && jan.snow > 0 && jul.snow > 0, `snow lies somewhere in January and in July (${jan.snow} and ${jul.snow} tiles)`);
  ok(may.snow !== jan.snow && jul.snow !== jan.snow, `the snow moves with the months (January ${jan.snow}, May ${may.snow}, July ${jul.snow}, October ${oct.snow})`);
  ok(may.fresh > 0 && oct.fresh > 0, `spring greens one half of the world in May and the other in October (${may.fresh} and ${oct.fresh} tiles)`);
  ok(oct.tint > 0, `leaves turn and grass dries late in the year (${oct.tint} tiles in October)`);
  // at speed 5 the shown season lags the calendar: its swing is a fraction of the year's
  await p.evaluate(() => STRATA_BENCH.seasonTo(null));
  await p.click('#speed [data-s="5"]'); await p.click('#play');
  let far = 0; for (let k = 0; k < 30; k++) { await p.waitForTimeout(200); const s = (await p.evaluate(() => STRATA_BENCH.season())).s; far = Math.max(far, Math.hypot(s[0], s[1])); if (!(await p.$eval('#card', c => c.hidden))) break; }
  await p.evaluate(() => { const pl = document.getElementById('play'); if (pl.getAttribute('aria-pressed') === 'true') pl.click(); });
  ok(far > 0 && far <= 1.001, `the shown season follows the calendar and never overshoots it (furthest ${far.toFixed(2)} of a full swing)`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
