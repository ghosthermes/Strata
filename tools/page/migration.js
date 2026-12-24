// Page test: people on the road (item 418, release 3). Thesis: last year's moves, read from the
// engine, put walkers on the roads between the seats, and the region's tooltip and card count
// who came and who went. Counter: walkers are motion, and motion that does not follow the
// engine's figures, or that runs while the page is paused, breaks the motion rule and rule 388.
// Synthesis: check the walkers follow the flows in number, are drawn only near, hold still when
// paused, move while the clock runs, and go when the Relations stratum is peeled.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/migration.js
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
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.mouse.move(5, 5);
  let M = await p.evaluate(() => STRATA_BENCH.moves());
  const R = await p.evaluate(() => STRATA_BENCH.living().per.length);
  ok(M.flows > 0 && M.j.every(([a, c, n, why, k]) => a >= 0 && a < R && c >= 0 && c < R && a !== c && n > 0 && why >= 0 && why <= 4 && k >= 0 && k <= 9), `the engine hands over last year's flows (${M.flows} flows, ${Math.round(M.people)} people)`);
  ok(/came \(/.test(M.line) && /came</.test(M.row), 'the tooltip and the card count who came where the year\'s largest flow went');
  // drawn only near
  await p.evaluate(() => STRATA_BENCH.look(0, 1)); await p.waitForTimeout(400);
  M = await p.evaluate(() => STRATA_BENCH.moves());
  ok(!M.on && M.drawn === 0, 'the whole map draws no walkers');
  await p.evaluate(i => STRATA_BENCH.look(i, 8), M.at); await p.waitForTimeout(1500);
  M = await p.evaluate(() => STRATA_BENCH.moves());
  ok(M.on && M.drawn > 0, `near the largest flow, walkers are on the map (${M.drawn} drawn)`);
  // as many walkers as the flows' people: one for every load, a few at most, none for a trickle
  const [LOAD, MIN, MAX] = M.load, want = M.j.filter(f => f[2] >= MIN).reduce((s, f) => s + Math.min(MAX, Math.ceil(f[2] / LOAD)), 0);
  ok(M.walkers === want && M.walkers > 0, `a walker for every ${LOAD} people, ${MAX} a flow at most (${M.walkers} walkers, ${M.war} fleeing a war)`);
  // paused, they hold still
  const t0 = M.t; await p.waitForTimeout(1200);
  M = await p.evaluate(() => STRATA_BENCH.moves());
  ok(M.t === t0, 'paused, the walkers hold still');
  await p.click('#play'); await p.waitForTimeout(1500); await p.click('#play');
  M = await p.evaluate(() => STRATA_BENCH.moves());
  ok(M.t > t0 + 0.5, `while the clock runs they walk (their clock at ${M.t.toFixed(2)} s)`);
  // peeled with the Relations stratum
  await p.click('#strata [data-stratum="2"]'); await p.waitForTimeout(400);
  M = await p.evaluate(() => STRATA_BENCH.moves());
  ok(!M.on && M.drawn === 0, 'with Relations peeled, the walkers go');
  await p.click('#strata [data-stratum="2"]'); await p.waitForTimeout(400);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
