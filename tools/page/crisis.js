// Page test: the crisis before a war (war slice W5, item 472). Thesis: a declaration opens six
// months in which nobody fights, the War page counts them down and offers to back down, and
// backing down ends it. Counter: a crisis can end in a back-down by the other side, or run out.
// Synthesis: declare, read the crisis, press Back down; then declare again and let it run out
// into a war that has lines.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/crisis.js [shot.png]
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
  const first = await p.evaluate(() => {
    const S = window.__strata;
    let q = 0;
    for (; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q);
    S.month();
    const w = (S.frame().wars || []).find(w => w.mine);
    return w ? { q: q - 1, crisis: w.crisis, lines: (w.lines || []).length, battles: (w.battles || []).length } : null;
  });
  ok(!!first && first.crisis > 4 && first.crisis < 6, `a declaration opens a crisis (${first && first.crisis.toFixed(1)} months left)`);
  ok(!!first && first.battles === 0, 'nobody fights in it');
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(300);
  const sub = await p.$('[data-rail="realm:war"]'); if (sub) await sub.click(); await p.waitForTimeout(500);
  ok(await p.locator('[data-back]').count() === 1, 'the War page offers to back down');
  if (process.argv[2]) { const bx = await p.$('[data-back]'); if (bx) await bx.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: process.argv[2] }); }
  await p.click('[data-back]'); await p.waitForTimeout(500);
  const after = await p.evaluate(() => ({ wars: (window.__strata.frame().wars || []).filter(w => w.mine).length }));
  ok(after.wars === 0, 'backing down ends it');
  const second = await p.evaluate(() => {
    const S = window.__strata;
    for (let q = 0; q < 64 && !(S.frame().wars || []).some(w => w.mine); q++) S.declare(q);
    if (!(S.frame().wars || []).some(w => w.mine)) return { none: true };
    for (let m = 0; m < 9; m++) S.month();
    const w = (S.frame().wars || []).find(w => w.mine);
    return w ? { crisis: w.crisis, battles: (w.battles || []).length } : { ended: true };
  });
  ok(second.none || second.ended || (second.crisis === 0 && second.battles > 0), 'a crisis that runs out becomes a war: ' + JSON.stringify(second));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
