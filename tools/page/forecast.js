// Page test, item 862: a forecast run a few days at a time must answer as the forecast run whole.
// Thesis: a forecast is one call into the engine, a copy of the game run five or ten years on,
// so its answer cannot depend on how the page was busy. Counter: that call held the page 100 to
// 240 ms, over a hundred times for one page of levers, and the stalls showed on Raven's frame
// meter at speed 5. Synthesis: the engine keeps the copy between calls and the page runs it in
// short turns. This test holds the synthesis to the thesis: the same lever settings and the
// same works, run whole and run in steps of several sizes, are set side by side as the engine
// wrote them; then, with a page of levers open at the top speed, no turn may hold the page long,
// and with the clock stopped the strips still fill.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/forecast.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const answer = () => { const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } };
// the longest one turn may hold the page here (a year's last day cannot be cut, and this machine is slow)
const TURN_MS = 80;

(async () => {
  const b = await chromium.launch();
  let failed = 0;
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  for (const [seed, era] of [[1015, 80], [1007, 240]]) {
    const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    await p.goto(PAGE + '?bench&nohelp#world=' + seed + '&era=' + era); await p.waitForSelector('#begin', { timeout: 120000 });
    await p.click('#begin'); await p.waitForTimeout(500);
    for (let m = 0; m < 5; m++) { await p.evaluate(() => window.__strata.month()); await p.evaluate(answer); }
    // whole against steps: three levers at both ends of their range, two rolls, three step sizes
    const bad = await p.evaluate(() => {
      const F = window.__strata.frame(), out = [], L = F.seat.levers;
      let n = 0;
      for (const k of [0, Math.floor(L.length / 2), L.length - 1]) for (const v of [L[k][1], L[k][2]]) for (const [roll, days] of [[0, 1], [1, 7], [2, 45]]) {
        const r = window.__strata.foreBoth('lever', [k, v, 5, roll], days); n++;
        if (r.whole !== r.steps || r.whole === 'null') out.push(['lever ' + L[k][0] + ' at ' + v + ', roll ' + roll + ', ' + days + ' days a step', r.whole, r.steps]);
      }
      // a works: one more level of each of two buildings in the seat's region, and a method for every building
      for (const [g, m, days] of [[0, -1, 1], [3, -1, 11], [99, 1, 30]]) {
        const r = window.__strata.foreBoth('works', [g, F.seat.region, m, 10, 1], days); n++;
        if (r.whole !== r.steps) out.push(['works ' + g + ' method ' + m + ', ' + days + ' days a step', r.whole.slice(0, 200), r.steps.slice(0, 200)]);
      }
      return { out, n };
    });
    check(bad.out.length === 0, `world ${seed}, year ${era}: ${bad.n} forecasts run in steps answer as the same forecasts run whole`);
    if (bad.out.length) console.log(JSON.stringify(bad.out.slice(0, 3), null, 1));
    if (seed === 1015) {
      // a page of levers open, the top speed: the forecasts go on in short turns
      await p.evaluate(() => { window.strataPanel.open('realm', 'budget'); window.__strata.foreStat(true); });
      await p.keyboard.press('5'); await p.click('#play');
      for (let k = 0; k < 24; k++) { await p.waitForTimeout(250); await p.evaluate(answer); if (await p.evaluate(() => document.querySelector('#clock').dataset.run !== '1')) await p.click('#play'); }
      const run = await p.evaluate(() => window.__strata.foreStat(true));
      check(run.turns > 20 && run.rolls > 0, `at the top speed the forecasts went on (${run.turns} turns, ${run.rolls} rolls done)`);
      check(run.longest < TURN_MS, `no turn held the page long (longest ${run.longest.toFixed(1)} ms, under ${TURN_MS})`);
      if (await p.evaluate(() => document.querySelector('#clock').dataset.run === '1')) await p.click('#play');
      await p.waitForTimeout(300); await p.evaluate(answer);
      // stopped: the strips fill (every setting of every lever on the page gets its figures)
      await p.evaluate(() => window.strataPanel.open('realm', 'budget'));
      let filled = 0, strips = 0;
      for (let k = 0; k < 240 && !(strips && filled === strips); k++) {
        await p.waitForTimeout(500);
        [filled, strips] = await p.evaluate(() => { const f = [...document.querySelectorAll('#pane-realm .lever .fore')]; return [f.filter(e => ![...e.querySelectorAll('span')].some(s => s.textContent.trim() === '…')).length, f.length]; });
      }
      const still = await p.evaluate(() => window.__strata.foreStat());
      check(strips > 0 && filled === strips, `with the clock stopped every strip on the page fills (${filled} of ${strips})`);
      check(still.longest < TURN_MS, `stopped, no turn held the page long either (longest ${still.longest.toFixed(1)} ms)`);
    }
    check(errs.length === 0, `world ${seed}: no script error` + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 3)) : ''));
    await p.close();
  }
  await b.close();
  console.log(failed ? `forecast: ${failed} FAILED` : 'forecast: all pass');
  process.exit(failed ? 1 : 0);
})();
