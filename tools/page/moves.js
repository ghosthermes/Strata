// Page test: the map shows what the engine moved (items 531, 532, 640, 641 and 731; Raven, 17 Dec 2026: the fronts
// and views "don't really move or visually indicate gameplay or trends of systems. its just fuzzy
// smoke"). A front at rest raises no smoke; a line the engine has pushed stands inside the pushed
// side's land, over crossed ground; a view of a figure says which way each land went over the year.
//   node tools/page/moves.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '#world=7&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 90000 }); await p.click('#begin'); await p.waitForTimeout(1200);
  // a war of hers, played by the month until a line has been pushed
  const war = await p.evaluate(() => {
    const S = window.__strata; let q = 0;
    for (let m = 0; m < 60; m++) {
      for (; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q);
      document.querySelectorAll('#card').forEach(c => c.hidden = true);
      const f = S.fronts().filter(f => f.deep > 0);
      if (f.length && m >= 14) return { months: m, deep: f[0].deep, crossed: f[0].crossed.length, fronts: S.fronts().length };
      S.month();
    }
    return { none: true, fronts: S.fronts().length };
  });
  check('a war is fought and a line is pushed', !war.none, war);
  check('the pushed line stands over crossed ground (' + war.crossed + ' cells, ' + war.deep + ' deep)', war.crossed > 0 && war.deep >= 1 && war.deep <= 6, war);
  // the clock is stopped: whatever a battle raised dies away, and a front at rest raises nothing more
  await p.waitForTimeout(4000);
  const sparks = await p.evaluate(() => window.__strata.sparks());
  check('a front at rest raises no smoke (' + sparks + ' marks in the air)', sparks === 0, sparks);
  // the views of a figure say which way each land went
  await p.selectOption('#overlay', 'hunger'); await p.waitForTimeout(400);
  const lands = await p.evaluate(() => window.__strata.lands().map(l => [l.name, l.trend && l.trend.said]));
  const moved = lands.filter(l => l[1]);
  check('lands letter their change over the year (' + moved.length + ' of ' + lands.length + ')', moved.length >= 1 && moved.every(l => /^[▲▼]\d/.test(l[1])), lands.slice(0, 6));
  const n = await p.evaluate(() => window.__strata.frame().r.filter((_, r) => window.__strata.trend(r, 'hunger') !== null).length);
  check('every region has a year behind it to compare (' + n + ')', n >= 20, n);
  await p.selectOption('#overlay', 'realm'); await p.waitForTimeout(200);
  check('your realm keeps no trend marks', (await p.evaluate(() => window.__strata.lands())) === null);
  // a line that moved in the last three months carries heads the way it went (640)
  const pace = await p.evaluate(() => window.__strata.pace());
  check('every line has its pace read (' + pace.length + ')', pace.length >= 1 && pace.every(l => l.pace === null || Math.abs(l.pace) <= 2), pace.slice(0, 4));
  check('a line has a month behind it to compare', pace.some(l => l.pace !== null), pace.slice(0, 4));
  // the trade chart's marks travel while the clock runs and stand still when it is stopped (641)
  await p.evaluate(() => document.querySelectorAll('#card').forEach(c => c.hidden = true));
  await p.selectOption('#overlay', 'trade'); await p.waitForTimeout(600);
  const flow0 = await p.evaluate(() => [window.__strata.flow(), window.__strata.tradeT()]);
  await p.waitForTimeout(700);
  const flow1 = await p.evaluate(() => [window.__strata.flow(), window.__strata.tradeT()]);
  check('the trade chart draws marks along its rays (' + flow0[0] + ')', flow0[0] > 0, flow0);
  check('with the clock stopped they stand still', flow1[1] === flow0[1], [flow0, flow1]);
  await p.keyboard.press('Space'); await p.waitForTimeout(900);
  const flow2 = await p.evaluate(() => [window.__strata.flow(), window.__strata.tradeT()]);
  await p.keyboard.press('Space');
  check('with the clock running they travel', flow2[1] > flow1[1] && flow2[0] > 0, [flow1, flow2]);
  // the movers' clock reads time, not frames: dragging the map does not speed them up (731)
  await p.evaluate(() => document.querySelectorAll('#card').forEach(c => c.hidden = true));
  await p.selectOption('#overlay', 'realm');
  const running = () => p.evaluate(() => document.querySelector('#clock').dataset.run === '1');
  const start = async () => { await p.evaluate(() => document.querySelectorAll('#card').forEach(c => c.hidden = true)); if (!(await running())) { await p.keyboard.press('Space'); await p.waitForTimeout(300); } };
  // (a card may stop the clock while a rate is being read: such a reading is thrown away and taken again)
  const clockRate = async drag => {
    for (let tries = 0; tries < 6; tries++) {
      await start();
      const t0 = await p.evaluate(() => [window.__strata.tradeT(), performance.now()]);
      if (drag) { await p.mouse.move(1100, 500); await p.mouse.down(); for (let k = 0; k < 90; k++) { await p.mouse.move(1100 + 80 * Math.sin(k / 6), 500 + 50 * Math.cos(k / 7)); await p.waitForTimeout(12); } await p.mouse.up(); }
      else await p.waitForTimeout(1500);
      const t1 = await p.evaluate(() => [window.__strata.tradeT(), performance.now()]);
      if (await running()) return (t1[0] - t0[0]) / ((t1[1] - t0[1]) / 1000);
    }
    return -1;
  };
  const atRest = await clockRate(false), dragged = await clockRate(true);
  if (await running()) await p.keyboard.press('Space');
  check('dragging the map does not speed the movers up (' + atRest.toFixed(2) + ' at rest, ' + dragged.toFixed(2) + ' dragged)', atRest > 0 && Math.abs(dragged / atRest - 1) < 0.2, [atRest, dragged]);
  check('no script errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
