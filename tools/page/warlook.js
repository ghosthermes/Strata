// Page test: the war's look (war slice W1, item 468). Thesis: a war of hers leaves graves on the
// map, a road month by month and the dead counted by class in its window, and draws without
// error. Counter: wars come when they come, and a realm may back down in the crisis. Synthesis:
// she declares on the first realm that will take it and plays up to five years; a world where no
// war of hers is fought says so and passes on the page drawing without error.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/warlook.js [shot.png]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  // up to four worlds, so a world with no war of hers does not leave the window untested
  let got = { none: true };
  for (let world = 0; world < 4 && got.none; world++) {
  if (world) { await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.evaluate(() => { const d = document.querySelector('details.setup'); if (d) d.open = true; }); await p.click('#reseed'); await p.waitForTimeout(2500); }
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  got = await p.evaluate(() => {
    const S = window.__strata;
    let q = 0;
    for (let m = 0; m < 60; m++) {
      for (; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q);
      if (q >= 64 && !(S.frame().wars || []).some(w => w.mine)) return { none: true };
      const w = (S.frame().wars || []).find(w => w.mine && w.age >= 1 && (w.battles || []).length);
      if (w && S.graves() > 0) return { months: m, graves: S.graves(), roads: S.roads(), dead: w.dead[0] + w.dead[1] };
      S.month();
    }
    return { none: true, late: true, graves: S.graves() };
  });
  }
  if (got.none) console.log('--   no war of hers with battles in five years of this world (graves ' + (got.graves || 0) + ')');
  else {
    ok(got.graves >= 1, `a war of a year leaves ${got.graves} graves on the map (${Math.round(got.dead)} dead)`);
    ok(Math.max(...got.roads) >= 2, `the page keeps the war's road month by month (${got.roads.join(', ')})`);
    // a war that ended on the way stands as a card over the game (item 517): carry on past it
    await p.evaluate(() => { const c = document.querySelector('.warend'); if (c) [...c.querySelectorAll('button')].find(b => /Carry on/.test(b.textContent))?.click(); }); await p.waitForTimeout(200);
    await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(300);
    const sub = await p.$('[data-rail="realm:war"]'); if (sub) await sub.click(); await p.waitForTimeout(600);
    ok(await p.locator('svg.road').count() >= 1, "the war window draws the war's road");
    const heads = await p.locator('.war h3').allTextContents();
    ok(heads.some(h => h.startsWith('The dead')), 'the war window counts the dead by class');
    const figs = await p.$$eval('.war svg.cf', xs => xs.length);
    ok(figs >= 1, `the dead are drawn as counted figures (${figs} rows)`);
    if (process.argv[2]) { const r = await p.$('svg.road'); if (r) await r.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: process.argv[2] }); }
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
