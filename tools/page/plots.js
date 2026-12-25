// Page test, item 1098: after the lords fall, the Realm page shows what is left of the new wage
// workers' own plots, and the row goes with the last strip.
//   node tools/page/plots.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=4469&era=80';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.click('#begin'); await p.waitForTimeout(400);
  const kept = await p.evaluate(() => window.__strata.frame().seat.plots);
  check('the engine tells the page of the plots', Array.isArray(kept) && kept.length === 2 && kept[0] === 0, kept);
  const row = async plots => {
    await p.evaluate(x => { window.__strata.frame().seat.plots = x; }, plots);
    // (the page is written afresh on the way back to it)
    for (const k of ['build', 'overview']) { await p.click('#rail [data-rail="realm:' + k + '"]'); await p.waitForTimeout(250); }
    return p.evaluate(() => { const e = document.querySelector('#pane-realm .plots'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
  };
  let t = await row([0.7, 7]);
  check('the row says how much is left and for how long', /70% left/.test(t) && /7 years to go/.test(t), t);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  t = await row([0.1, 1]);
  check('one year is one year', /1 year to go/.test(t), t);
  t = await row([0, 0]);
  check('no row once the plots are gone', t === '', t);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
