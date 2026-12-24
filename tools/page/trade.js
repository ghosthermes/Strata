// Page test: goods on the map (item 91). Thesis: a caravan carries the good the market actually
// moved, the way it moved, and the Trade chart shows one good's prices, shortages and lanes.
// Counter: the engine trades by the week as sums between regions, so a map can draw carts that
// stand for nothing, or carts that move when nothing does. Synthesis: read the engine's lanes
// against the caravans the page sends (each carries a good its lane carried, in the direction it
// went, in a number that follows the lane's worth), then check they are drawn only near, move
// only while the clock runs, and that the chart's key picks the good it shows.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/trade.js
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
  await p.click('[data-era="80"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.mouse.move(5, 5);
  const seat = await p.evaluate(() => STRATA_BENCH.seatTile());
  // near enough for the roads, so the ways are found and the caravans set out
  await p.evaluate(i => STRATA_BENCH.look(i, 8), seat); await p.waitForTimeout(1500);
  let T = await p.evaluate(() => STRATA_BENCH.trade());
  const R = await p.evaluate(() => STRATA_BENCH.living().per.length);
  ok(T.lanes > R && T.l.every(([a, b, s, q]) => a >= 0 && b > a && b < R && (s === 0 || s === 1) && q.length === 8), `the engine hands over its open lanes, each between two regions (${T.lanes} lanes, ${T.sea} by sea)`);
  const w = T.worth.slice().sort((x, y) => x - y);
  ok(w[w.length >> 1] > 0, `the lanes carried goods at the last market (middle lane ${w[w.length >> 1].toFixed(1)} a month, busiest ${w[w.length - 1].toFixed(1)})`);
  ok(T.cars > 0 && T.land > 0 && T.seaWays > 0, `caravans set out by land and sea (${T.kinds[0]} carts, ${T.kinds[1]} trains, ${T.kinds[2]} ships; ${T.land} ways by land, ${T.seaWays} by sea)`);
  // each caravan carries a good its lane carried, the way that good went
  ok(T.each.every(([li, g, fwd]) => { const q = T.l[li][3][g]; return q !== 0 && (q > 0) === (fwd === 1); }), 'every caravan carries a good its lane carried, the way it went');
  // as many as the lane's worth: one for every load, three at most, none for a lane that carried next to nothing
  const [LOAD, SHIP, MIN, MAX] = T.load, per = new Map();
  for (const [li] of T.each) per.set(li, (per.get(li) || 0) + 1);
  ok([...per.entries()].every(([li, n]) => T.worth[li] >= MIN && n === Math.min(MAX, Math.ceil(T.worth[li] / (T.l[li][2] ? SHIP : LOAD)))), `a lane sends a cart for every ${LOAD} a month and a ship for every ${SHIP}, ${MAX} at most (${per.size} lanes send any)`);
  // drawn only near: the whole map shows none
  await p.evaluate(() => STRATA_BENCH.look(0, 1)); await p.waitForTimeout(400);
  T = await p.evaluate(() => STRATA_BENCH.trade());
  ok(!T.on && T.drawn === 0, 'the whole map draws no caravans');
  await p.evaluate(i => STRATA_BENCH.look(i, 8), seat); await p.waitForTimeout(400);
  T = await p.evaluate(() => STRATA_BENCH.trade());
  ok(T.on, 'near, the caravans are on the map');
  // paused, they hold still: their clock stands and each is drawn where it was (the canvas they
  // share with a war's sparks may still flicker)
  const snap = () => p.evaluate(() => { const t = STRATA_BENCH.trade(); return t.t + '|' + t.at; });
  const s0 = await snap(); await p.waitForTimeout(1200); const s1 = await snap();
  ok(s0 === s1 && s0.split('|')[1].length > 0, 'paused, the caravans hold still');
  await p.click('#play'); await p.waitForTimeout(1500); await p.click('#play');
  T = await p.evaluate(() => STRATA_BENCH.trade());
  ok(T.t > 0.5, `while the clock runs they move (their clock at ${T.t.toFixed(2)} s)`);
  // the Trade chart: its key picks the good it shows
  await p.selectOption('#overlay', 'trade'); await p.waitForTimeout(400);
  const keyGoods = await p.$$eval('#key [data-tradeg]', xs => xs.length);
  ok(keyGoods === 8, `the Trade chart's key offers each good (${keyGoods})`);
  T = await p.evaluate(() => STRATA_BENCH.trade());
  ok(!T.on && T.drawn === 0, 'the Trade chart is drawn without the caravans over it');
  await p.click('#key [data-tradeg="4"]'); await p.waitForTimeout(300);
  T = await p.evaluate(() => STRATA_BENCH.trade());
  const pressed = await p.$eval('#key [aria-pressed="true"]', x => x.getAttribute('aria-label'));
  ok(T.g === 4 && pressed === 'tools', `a good picked in the key is the good shown (${pressed})`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
