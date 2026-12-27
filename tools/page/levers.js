// Page test: the three levers of a war (war slice W4, item 471). Thesis: the call-up and who pays
// stand on the War page in five buttons each, and a plan for each of her wars; pressing them
// moves the engine and the page says so. Counter: a war must exist to be planned. Synthesis:
// she declares on the first realm that will take it, then each lever is pressed and read back.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/levers.js [shot.png]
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
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  const war = await p.evaluate(() => {
    const S = window.__strata;
    for (let q = 0; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q);
    for (let m = 0; m < 2; m++) S.month();
    const F = S.frame(), w = (F.wars || []).find(w => w.mine);
    return w ? { plans: w.plans, mobil: F.mobil } : null;
  });
  // (a world where no neighbour will take a war from her says so, as fronts.js does)
  if (!war) console.log('--   no realm would take a war from her in this world'); else ok(true, 'she is at war');
  if (war) {
    ok(war.mobil.length >= 7 && war.mobil[6] === 1 && war.mobil[4] === 0 && war.mobil[5] === 0, `the levers are in force and stand at Partial and Borrow (${war.mobil.slice(4).join(', ')})`);
    ok(war.plans.length >= 3 && war.plans.slice(0, 3).join() === '0,1,2', `her plans: ${war.plans.join(', ')}`);
    await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(300);
    const sub = await p.$('[data-rail="realm:war"]'); if (sub) await sub.click(); await p.waitForTimeout(500);
    ok(await p.locator('[data-callup]').count() === 5 && await p.locator('[data-pays]').count() === 5, 'five call-up and five who-pays buttons');
    await p.click('[data-callup="1"]'); await p.waitForTimeout(300);
    await p.click('[data-pays="-2"]'); await p.waitForTimeout(300);
    await p.locator('[data-plan$=",1"]').first().click(); await p.waitForTimeout(300);
    const after = await p.evaluate(() => { const F = window.__strata.frame(), w = F.wars.find(w => w.mine); return { call: F.mobil[4], pays: F.mobil[5], plan: w.mine > 0 ? w.plan[0] : w.plan[1] }; });
    ok(after.call === 1 && after.pays === -2, `pressed: General and Requisition (${after.call}, ${after.pays})`);
    ok(after.plan[0] === 1 && after.plan[1] > 0, `plan Offensive, turning round for ${after.plan[1]} months`);
    ok(await p.locator('[data-callup="1"][aria-pressed="true"]').count() === 1, 'the page shows General pressed');
    const before = await p.evaluate(() => window.__strata.frame().mobil[2]);
    // (the world is a new one each run, and a war that ends inside the seven months sends the hands home
    // again: the most called up is what is read)
    const called = await p.evaluate(() => { let top = 0; for (let m = 0; m < 7; m++) { window.__strata.month(); top = Math.max(top, window.__strata.frame().mobil[2]); } return top; });
    ok(called > 1.3, `the call-up rises toward General (${before} to ${called})`);
    const sec = await p.$('[data-callup]'); if (sec) await sec.scrollIntoViewIfNeeded();
  }
  await p.waitForTimeout(300);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
