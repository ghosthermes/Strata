// Page test: the map's five strata (item 364). Thesis: each view of the map is a preset of the
// five strata (ground, base, relations, superstructure, events), and the column on the map peels
// any of them. Counter: two controls for one question can disagree, and a stratum peeled can
// leave its marks behind. Synthesis: read the column's presses against each view's preset, then
// peel each stratum near the seat and count what is still drawn.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/strata.js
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
  ok(await p.$eval('#strata', e => e.hidden), 'before a game the column is not shown');
  await p.click('[data-era="80"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.mouse.move(5, 5);
  // the column reads from the top: events, superstructure, relations, base, ground
  const presses = () => p.$$eval('#strata [data-stratum]', bs => bs.map(b => [+b.dataset.stratum, b.getAttribute('aria-pressed') === 'true' ? 1 : 0]).sort((x, y) => x[0] - y[0]).map(x => x[1]).join(''));
  const order = await p.$$eval('#strata [data-stratum]', bs => bs.map(b => b.textContent).join(' '));
  ok(!(await p.$eval('#strata', e => e.hidden)) && order === 'Events Superstructure Relations Base Ground', `in a game the column shows, read like a borehole (${order})`);
  const want = { realm: '11111', hunger: '11010', unrest: '11010', mode: '11010', trade: '11110', causes: '11111', height: '10010', terrain: '11111' };
  const got = {};
  for (const o of Object.keys(want)) { await p.selectOption('#overlay', o); await p.waitForTimeout(150); got[o] = await presses(); }
  ok(Object.keys(want).every(o => got[o] === want[o]), 'each view sets its preset of the five: ' + Object.entries(got).map(([o, s]) => o + ' ' + s).join(', '));
  // near the seat, in your realm's view, peel each and count what is left
  await p.selectOption('#overlay', 'realm'); await p.waitForTimeout(200);
  const seat = await p.evaluate(() => STRATA_BENCH.seatTile());
  await p.evaluate(i => STRATA_BENCH.look(i, 9), seat); await p.waitForTimeout(1200);
  const full = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  const peel = async k => { await p.click(`#strata [data-stratum="${k}"]`); await p.waitForTimeout(250); };
  await peel(1);
  const noBase = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(full[0] > 0 && noBase[0] === 0 && noBase[3] === 0, `peeling the base takes away the towns and buildings (${full[0]} towns, ${full[3]} buildings before)`);
  await peel(1); await peel(3);
  const noSuper = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(full[1] > 0 && noSuper[1] === 0 && noSuper[0] > 0, `peeling the superstructure takes away the banners and leaves the towns (${full[1]} banners before)`);
  await peel(3);
  const T0 = await p.evaluate(() => STRATA_BENCH.trade());
  await peel(2); await p.waitForTimeout(200);
  const T1 = await p.evaluate(() => STRATA_BENCH.trade());
  ok(T0.on && !T1.on && T1.drawn === 0, 'peeling relations takes away the caravans');
  await peel(2);
  ok(await presses() === '11111', 'laid back, the column is whole again');
  // a new view brings its own preset back
  await peel(0); await p.selectOption('#overlay', 'hunger'); await p.waitForTimeout(150);
  ok(await presses() === '11010', 'a view chosen again takes its own preset');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
