// Page test, item 854: the ground's sheet is left standing while what it is laid from stands, and
// a sheet left standing must be the sheet that would have been laid. Thesis: lay the ground at
// every drawing. Counter: under a globe the sheet is nine million pixels, laid and sent whole at
// every beat for a ground that had not changed. Synthesis: `groundKey`. This test holds it to
// the thesis: month after month, on the flat map and the globe, far out and close in, the sheet
// as kept is read, then laid afresh (`STRATA_BENCH.groundSameOff`), and the two must be the same
// picture, pixel for pixel. And most beats must keep the sheet, or the item did nothing.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/sameground.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const answer = () => { const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } };
// the sheet's picture as one number (the canvas the ground is laid on is the first under the map)
const read = () => { const c = document.querySelector('#shade'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i += 1) { h ^= d[i]; h = Math.imul(h, 16777619); } return (h >>> 0) + ':' + c.width + 'x' + c.height; };
(async () => {
  const b = await chromium.launch(); let failed = 0;
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  for (const [proj, zoom] of [['', 0], ['', 9], ['globe', 0], ['globe', 9]]) {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(500);
    if (proj) { await p.evaluate(k => window.STRATA_BENCH.projSet(k), proj); await p.waitForTimeout(1500); }
    if (zoom) { await p.evaluate(z => window.STRATA_BENCH.look(window.STRATA_BENCH.seatTile(), z), zoom); await p.waitForTimeout(1500); }
    const s0 = await p.evaluate(() => window.STRATA_BENCH.groundSame()); let bad = 0, n = 0;
    for (let m = 0; m < 14; m++) {
      await p.evaluate(() => window.__strata.month()); await p.evaluate(answer); await p.waitForTimeout(120);
      await p.evaluate(() => { window.STRATA_BENCH.redraw(); });
      const kept = await p.evaluate(read);
      const fresh = await p.evaluate(`(() => { window.STRATA_BENCH.groundSameOff(true); window.STRATA_BENCH.redraw(); const h = (${read})(); window.STRATA_BENCH.groundSameOff(false); window.STRATA_BENCH.redraw(); return h; })()`);
      n++; if (kept !== fresh) { bad++; if (bad < 3) console.log('  month', m, 'kept', kept, 'fresh', fresh); }
    }
    const s1 = await p.evaluate(() => window.STRATA_BENCH.groundSame());
    const name = (proj || 'flat map') + (zoom ? ', close in' : ', far out');
    check(bad === 0, `${name}: the sheet kept is the sheet laid afresh, ${n} months`);
    check(s1.kept - s0.kept > 0, `${name}: the sheet was kept (${s1.kept - s0.kept} times, laid ${s1.laid - s0.laid})`);
    check(errs.length === 0, `${name}: no script error` + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 2)) : ''));
    await p.close();
  }
  await b.close(); console.log(failed ? `sameground: ${failed} FAILED` : 'sameground: all pass'); process.exit(failed ? 1 : 0);
})();
