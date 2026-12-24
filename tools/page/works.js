// Page test: the works yard and section (item 464) and the works forecast (item 477, trades T4).
// Thesis: the realm's Build page draws a tile for every building, opens the one picked in a
// section with its hands counted, and a build or method button forecasts the region ten years
// on. Counter: a forecast runs two copies of the game for ten years, and a slow or broken one
// would stall the page or move what the player is reading (rule 388). Synthesis: eight tiles,
// a section that follows the pick, a forecast that fills its own box within a few seconds while
// the rest of the page stays as it was, a workforce strip on the region page, and no errors.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/works.js [shot.png]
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
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(250);
  const sub = await p.$('[data-rail="realm:build"]');
  if (sub) { await sub.click(); await p.waitForTimeout(300); }
  const tiles = await p.$$('#pane-realm .ytile');
  ok(tiles.length === 8, `the yard has a tile for each of the eight buildings (${tiles.length})`);
  const imgs = await p.$$eval('#pane-realm .ytile img.pix', xs => xs.filter(x => x.naturalWidth > 0).length);
  ok(imgs >= 16, `each tile draws its works and its goods marks (${imgs} pictures)`);
  // a tile whose building can be ordered somewhere (in some worlds the ground holds no more mines)
  const OPEN = '#pane-realm .section [data-order]:not([disabled]):not([aria-disabled="true"])';
  let k = 2;
  for (const t of [2, 0, 1, 3, 4, 5, 6, 7]) { await (await p.$$('#pane-realm .ytile'))[t].click(); await p.waitForTimeout(200); if (await p.$(OPEN)) { k = t; break; } }
  const pick = await p.$eval('#pane-realm .ytile[aria-pressed="true"]', x => x.dataset.yard).catch(() => null);
  const sec = await p.$eval('#pane-realm .section .bname', x => x.textContent).catch(() => '');
  ok(pick === String(k) && sec.length > 0, `a tile opens its building in the section (${sec.trim()})`);
  const rows = await p.$$('#pane-realm .section .brow [data-order]');
  ok(rows.length >= 2, `the section keeps + and +5 on each region's row (${rows.length})`);
  const figs = await p.$$('#pane-realm .section .srow img.pix');
  ok(figs.length >= 2, `the section counts the hands as figures and marks the goods (${figs.length})`);
  // the forecast: hover the section's order button, wait for the list
  // (the levers' own forecasts, worked out once the page opens, redraw the pane when they are done: wait them out)
  await p.waitForFunction(() => ![...document.querySelectorAll('#pane-realm .fore i')].some(i => i.textContent === '…'), null, { timeout: 60000 }).catch(() => null);
  await p.waitForTimeout(300);
  await p.$eval(OPEN, x => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(100);
  await p.evaluate(() => { window.__redraws = 0; window.__mut = []; new MutationObserver(ms => { window.__redraws++; window.__mut.push(ms.map(m => (m.target.className || m.target.id) + ':' + m.addedNodes.length).join(';')); }).observe(document.querySelector('#pane-realm'), { childList: true, subtree: true }); });
  const before = await p.$eval('#pane-realm .section', x => x.getBoundingClientRect().top);
  const t0 = Date.now();
  await p.hover(OPEN);
  await p.waitForFunction(() => { const e = document.querySelector('#pane-realm [data-wfore]'); return e && /3 of 3 throws/.test(e.textContent) && e.querySelector('ul.wf li'); }, null, { timeout: 30000 }).catch(() => null);
  const dt = Date.now() - t0;
  const lines = await p.$$eval('#pane-realm [data-wfore] ul.wf li', xs => xs.map(x => x.textContent));
  ok(lines.length >= 1, `a build button forecasts the region ten years on in ${dt} ms (${lines.join(' / ')})`);
  ok(dt < 8000, 'the forecast comes within eight seconds');
  const after = await p.$eval('#pane-realm .section', x => x.getBoundingClientRect().top);
  ok(Math.abs(after - before) < 1, 'the forecast moves nothing above it (rule 388)' + (Math.abs(after - before) < 1 ? '' : ` (${before} to ${after}; ${await p.evaluate(() => window.__mut.slice(0, 6).join(' | '))})`));
  // (the pane may be drawn again between finding a button and hovering it: a locator finds it afresh)
  const mb = p.locator('#pane-realm [data-method]:not([disabled])').first();
  if (await mb.count()) {
    await p.evaluate(() => { window.__redraws = 0; new MutationObserver(() => window.__redraws++).observe(document.querySelector('#pane-realm'), { childList: true }); });
    await mb.hover();
    await p.waitForFunction(() => { const e = document.querySelector('#pane-realm [data-wfore]'); return e && /every works|works /i.test(e.textContent) && /3 of 3 throws/.test(e.textContent) && e.querySelector('ul.wf li'); }, null, { timeout: 30000 }).catch(() => null);
    const ml = await p.$$eval('#pane-realm [data-wfore] ul.wf li', xs => xs.map(x => x.textContent));
    ok(ml.length >= 1, `a method button forecasts too (${ml.join(' / ')})`);
    console.log('--   pane redrawn ' + await p.evaluate(() => window.__redraws) + ' times while the method forecast ran');
  } else console.log('--   no method lever under this order');
  if (process.argv[2]) { await p.keyboard.press('Escape'); await p.mouse.move(900, 20); await p.mouse.click(900, 20); await p.waitForTimeout(500); await p.$eval('#pane-realm .yard', x => x.scrollIntoView({ block: 'start' })); await p.screenshot({ path: process.argv[2] }); }
  await p.evaluate(() => strataPanel.open('region')); await p.waitForTimeout(250);
  const rs = await p.$('#pane-region [data-sub="buildings"]');
  if (rs) { await rs.click(); await p.waitForTimeout(300); }
  const strip = await p.$$eval('#pane-region .wforce .wfg', xs => xs.map(x => x.textContent));
  ok(strip.length >= 1, `the region page shows its workforce as counted figures (${strip.join(' · ')})`);
  // item 541: the orders on the books are set against the treasury, and what the treasury cannot
  // carry is named as credit
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(250);
  { const sb = await p.$('[data-rail="realm:build"]'); if (sb) { await sb.click(); await p.waitForTimeout(400); } }
  if (!(await p.evaluate(() => ((window.__strata.frame().build || {}).sites || []).length))) { await p.evaluate(sel => { const o = document.querySelector(sel); if (o) o.click(); }, OPEN); await p.waitForTimeout(600); }
  const due = await p.evaluate(() => { const d = document.querySelector('#pane-realm .duebar'); if (!d) return null; const n = x => +x.replace(/[^0-9-]/g, ''); const b = [...d.querySelectorAll('b')].map(x => n(x.textContent)); return { b, t: Math.floor(window.__strata.frame().seat.treasury) }; });
  if (due) {
    ok(due.b[0] > 0 && due.b[1] === due.t, `orders on the books show what is still to pay against the treasury (${due.b[0]} against ${due.b[1]})`);
    ok((due.b.length === 3) === (due.b[0] > Math.max(0, due.t)) && (due.b.length < 3 || due.b[2] === due.b[0] - Math.max(0, due.t)), `and what the treasury cannot carry is named as credit (${due.b[2] || 0})`);
  } else ok(false, 'an order on the books shows what is still to pay: ' + JSON.stringify(await p.evaluate(() => ({ sites: (window.__strata.frame().build || {}).sites, works: (window.__strata.frame().build || {}).works, box: !!document.querySelector('#pane-realm .lh2'), any: !!document.querySelector('.duebar') }))).slice(0, 300));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
