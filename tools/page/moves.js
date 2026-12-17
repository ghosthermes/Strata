// Page test: the map shows what the engine moved (items 531 and 532; Raven, 17 Dec 2026: the fronts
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
  check('no script errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
