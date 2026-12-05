// Page test: towns and armies on the map (M8 slice 4, items 398, 399). Thesis: towns stand where
// people live and banners where a realm keeps its arms, and both come in as the map is zoomed.
// Counter: the engine keeps a region's people and a realm's arms as numbers, not places, so a
// map can draw towns and columns that tell the player something the engine does not hold, and a
// map that shows them at every zoom buries the borders. Synthesis: read what the page holds
// against the frame (a town for every 3,000 of a region's people, a banner at a realm's seat in
// peace and at its fronts in war), then draw the map whole and near and count what is drawn.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/living.js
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
  // a world eighty years on, where wars are more often under way
  await p.click('[data-era="80"]'); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.mouse.move(5, 5);
  const L = await p.evaluate(() => STRATA_BENCH.living());
  const R = L.per.length;
  ok(L.seats === R && L.per.every(n => n >= 1), `every region has its seat's town (${L.seats} of ${R})`);
  const want = L.pop.map((x, r) => Math.max(1, Math.min(L.sites[r], Math.round(x / 3000))));
  ok(L.per.every((n, r) => n === want[r]), `a town for every 3,000 of a region's people (${L.towns} towns, ${L.houses} houses; most ${Math.max(...L.per)}, fewest ${Math.min(...L.per)})`);
  ok(L.sites.every(n => n >= 2), `each region keeps places for towns to grow on (${Math.min(...L.sites)} to ${Math.max(...L.sites)})`);
  // banners: one at the seat of every realm in arms at peace, at its fronts in war
  const info = await p.evaluate(() => {
    const F = STRATA_BENCH.living(), reg = i => STRATA_BENCH.regionOf(i);
    return { armies: F.armies.map(([i, m, q]) => [reg(i), m, q]), fronts: STRATA_BENCH.fronts() };
  });
  const armed = L.mil.map((m, q) => m > 0 && L.pseat[q] >= 0 ? q : -1).filter(q => q >= 0);
  const atWar = new Set(Object.keys(info.fronts).map(Number));
  ok(armed.every(q => info.armies.some(a => a[2] === q)), `every realm in arms has a banner (${armed.length} realms, ${info.armies.length} banners)`);
  ok(info.armies.every(([r, , q]) => atWar.has(q) ? info.fronts[q].includes(r) : r === L.pseat[q]), `at peace a realm's banner stands at its seat, at war on its fronts (${atWar.size} realms at war)`);
  const sum = q => info.armies.filter(a => a[2] === q).reduce((s, a) => s + a[1], 0);
  ok(armed.every(q => Math.abs(sum(q) - L.mil[q]) <= 0.02 * L.mil[q] + 0.05), 'the banners of a realm hold its whole strength, split among its fronts');
  // drawn whole, the map shows neither; near, both, the seat's own town among them
  const whole = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(whole[0] === 0 && whole[1] === 0, `the whole map draws no towns or banners (${whole})`);
  const seat = await p.evaluate(() => STRATA_BENCH.seatTile());
  await p.evaluate(i => STRATA_BENCH.look(i, 4), seat); await p.waitForTimeout(300);
  const mid = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(mid[0] > 0 && mid[1] > 0 && mid[2] === 0, `zoomed in, towns and banners show, the seat still under its mark (${mid})`);
  await p.evaluate(i => STRATA_BENCH.look(i, 16), seat); await p.waitForTimeout(300);
  const near = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(near[2] > 0 && near[1] > 0, `near, the seat's own town is drawn beside its banner (${near})`);
  // near, the night falls on each tile evenly (a dither of whole tiles reads as a chequerboard)
  const n = await p.evaluate(() => STRATA_BENCH.night());
  ok(n.dith === false, 'near, the night is shaded tile by tile, not dithered');
  // paused, nothing moves: the towns and banners change only when the engine's frame does
  const a = await p.evaluate(() => JSON.stringify(STRATA_BENCH.living().armies)); await p.waitForTimeout(1200);
  const c = await p.evaluate(() => JSON.stringify(STRATA_BENCH.living().armies));
  ok(a === c, 'paused, the banners hold still');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
