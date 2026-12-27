// Page test: the weather on the map (M8 slice 4, item 75). Thesis: the map draws the engine's
// weather, each system where the engine has it, moving as the clock runs. Counter: drawn weather
// that is not the engine's is decoration that tells the player something false, weather that
// moves while paused breaks rule 388, and storms that live a fraction of a second at the fast
// speeds are a flicker. Synthesis: read what the engine sends, play and see the layer drawn
// again, pause and see it hold, run fast and see only the droughts and floods, open a region
// that has lost grain and read the cost, and switch it off.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/weather.js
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
  const wx = () => p.evaluate(() => STRATA_BENCH.weather());
  const w0 = await wx();
  ok(w0.on && w0.at >= 0 && w0.systems > 0, `the engine sends the week's weather (week ${w0.at}, ${w0.systems} systems: ${w0.kinds.join(' ')})`);
  ok(w0.kinds.every(k => k >= 0 && k <= 4) && w0.day >= w0.first, 'each system is one of the five kinds, and the day is within the week');
  // played, the layer is drawn again as the days pass and the week moves on
  await p.click('#speed [data-s="3"]');
  await p.click('#play'); await p.waitForTimeout(4500); await p.click('#play'); await p.waitForTimeout(200);
  const w1 = await wx();
  ok(w1.built > w0.built + 8 && w1.at > w0.at, `played, the weather is drawn again as it moves (${w1.built - w0.built} times over ${w1.at - w0.at} weeks)`);
  // (item 903) at this speed the storms move on their own slower clock, not the engine's five days a second
  ok(w1.slow && w1.td - w0.td > -40 && w1.eps >= 1, `at the third speed the storms are played slowed (the map's storm clock stands at day ${w1.td.toFixed(1)}, the engine's at ${w1.day.toFixed(1)})`);
  await p.click('#play'); const s0 = await wx(); await p.waitForTimeout(2000); const s1 = await wx(); await p.click('#play'); await p.waitForTimeout(200);
  const moved = s1.eps === s0.eps ? s1.td - s0.td : null;
  ok(moved === null || (moved > 0.6 && moved < 2.6), `the storm clock runs at most about 0.9 days a second (${moved === null ? 'a new week began' : moved.toFixed(2) + ' days in 2 s'}; the engine ran ${(s1.day - s0.day).toFixed(1)})`);
  // paused, it holds (rule 388)
  const a = await wx(); await p.waitForTimeout(1200); const c = await wx();
  ok(a.built === c.built && a.day === c.day, 'paused, the weather holds still and is not drawn again');
  // fast, the storms are left out (they would live a fraction of a second); the season's stay
  await p.click('#speed [data-s="5"]'); await p.click('#play'); await p.waitForTimeout(700); await p.click('#play'); await p.waitForTimeout(400);
  await p.evaluate(() => STRATA_BENCH.look(STRATA_BENCH.seatTile(), 2)); await p.waitForTimeout(300);
  const f = await wx();
  ok(f.moving === 0, `at the fastest speed no storm is drawn (${f.moving} tiles of storm, ${f.painted} painted, ${f.spells.length} droughts or floods building)`);
  await p.click('#speed [data-s="3"]'); await p.waitForTimeout(200);
  // a region the weather has cost grain says so on its page
  const lost = f.lost.map(l => l.reduce((x, y) => x + y, 0));
  const r = lost.indexOf(Math.max(...lost));
  if (lost[r] >= 0.005) {
    await p.evaluate(r => STRATA_BENCH.selectRegion(r), r); await p.waitForTimeout(300);
    const line = await p.$eval('#pane-region', el => { const x = el.querySelector('.wxline'); return x ? x.textContent : ''; });
    ok(/This year the weather has cost \d+% of the harvest/.test(line), `a region that lost ${Math.round(lost[r] * 100)}% of its harvest says so: "${line.trim()}"`);
  } else ok(true, 'no region has lost grain yet this year (nothing to read)');
  // the setting hides it, and is kept
  await p.click('#menubtn'); await p.click('#m-view'); await p.waitForTimeout(200);
  const box = await p.$('#m-wx');
  ok(!!box, 'the View card offers the weather on the map');
  if (box) {
    await box.uncheck(); await p.waitForTimeout(200);
    ok(!(await wx()).on, 'unticked, the weather is gone from the map');
    const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('strata-game') || '{}').wx);
    ok(kept === false, 'and the setting is kept');
    await box.check();
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
