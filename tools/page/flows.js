// Page test: what comes in and what goes out (items 525 and 529). Thesis: a table of flows is
// right if it draws. Counter: a split of a good's uses that does not come to what was there to
// use is a second set of books. Synthesis: read the engine's rows and hold them to their own
// sum, in and out, good by good; hold the inputs of every trade to the uses of what it draws;
// then open the window from both its doors, press each good, and check that the lists shown
// carry the row's figures, that the window fits and that the clock waits for it.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/flows.js [shot-prefix]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=7&era=160';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch(), shot = process.argv[2];
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: shot ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => { const S = window.__strata; for (let m = 0; m < 14; m++) S.month(); });
  await p.evaluate(() => document.querySelectorAll('#card').forEach(c => { c.hidden = true; c.innerHTML = ''; }));
  await p.evaluate(() => window.strataPanel.open('realm')); await p.click('[data-rail="realm:market"]'); await p.waitForTimeout(400);
  const j = await p.evaluate(() => window.STRATA_BENCH.flows());
  ok(j && j.g.length === 8 && j.g.every(r => r.length === 11), 'every good has a row of eleven figures');
  // in = out: made + from abroad = to abroad + works + homes + state + army + plant + sites + laid by
  const off = j.g.map(r => Math.abs(r[0] + r[1] - r[2] - r[3] - r[4] - r[5] - r[6] - r[7] - r[8] - r[10]));
  ok(off.every((d, g) => d < 1 + 0.002 * j.g[g][0]), `what came in is what went out, for every good (furthest apart ${Math.max(...off).toFixed(2)})`);
  const uses = [[4, 0], [1, 1], [2, 2]].map(([g, k]) => Math.abs(j.g[g][3] - j.in.reduce((a, t) => a + t[k], 0)));
  ok(uses.every(d => d < 0.6), `what the trades took is what tools, fuel and ore say went to works (${uses.map(x => x.toFixed(2)).join(', ')})`);
  ok(j.in[4][2] > 0 && j.in[4][1] > 0 && j.in[0][2] === 0, 'tools take ore and fuel; grain takes no ore');
  // the market's own table and this one say the same of what is made
  const made = await p.evaluate(() => window.__strata.frame().seat.market.map(m => m[0]));
  ok(made.every((m, g) => Math.abs(m - j.g[g][0]) < 1), 'the Market page and this window agree on what is made');

  await p.click('#pane-realm [data-figopen="goods flow"]'); await p.waitForTimeout(300);
  const look = () => p.evaluate(() => { const f = document.querySelector('#card .flowwin'); if (!f) return null; const r = f.getBoundingClientRect(), t = f.querySelector('.flscroll'); return { rows: f.querySelectorAll('tr[data-flow]').length, on: +f.querySelector('.flgood').dataset.flowGood, heads: [...f.querySelectorAll('.flist h3')].map(x => x.textContent), list: [...f.querySelectorAll('.flrow, .flchip')].map(x => x.textContent), tall: Math.round(r.height), more: f.scrollHeight - f.clientHeight, inside: r.width > 100 && r.left >= 0 && r.right <= innerWidth && r.top >= -1 && r.bottom <= innerHeight + 1, wide: t.scrollWidth <= t.clientWidth + 1 }; });
  let w = await look();
  ok(!!w && w.rows === 8 && w.heads[0].startsWith('In') && w.heads.some(h => h.startsWith('Out')), `the Market's button opens it: ${w && w.rows} goods, ${w && w.heads.join(' / ')}`);
  ok(!!w && w.inside && w.wide, 'at 1280 by 720 the window is whole on the screen and its table is not cut');
  if (shot) await p.screenshot({ path: shot + '-open.png' });
  const tall = w.tall;
  for (let g = 0; g < 8; g++) {
    await p.click(`#card tr[data-flow="${g}"] td:nth-child(3)`); w = await look();
    const want = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(k => j.g[g][k] >= 0.05).length + (Math.abs(j.g[g][10]) >= 0.05 ? 1 : 0) + j.in[g].filter(x => x >= 0.05).length + (({ 4: 0, 1: 1, 2: 2 })[g] === undefined ? 0 : j.in.filter(t => t[({ 4: 0, 1: 1, 2: 2 })[g]] >= 0.05).length);
    ok(w.on === g && w.list.length === want, `good ${g}: pressed, it opens with ${w.list.length} lines (${want} in the engine's row)`);
    ok(w.inside && w.more <= 1 && Math.abs(w.tall - tall) <= 1, `good ${g}: the window is whole on the screen and no taller or shorter (${w.tall} px)`);
  }
  await p.click('#card tr[data-flow="4"]'); if (shot) await p.screenshot({ path: shot + '-tools.png' });
  const day = () => p.evaluate(() => { const F = window.__strata.frame(); return F.y * 360 + F.mo * 30 + F.d; });
  const d0 = await day(); await p.waitForTimeout(700); ok(await day() === d0, 'the clock holds still while the window is open');
  await p.click('#card [data-sub-go="budget"]'); await p.waitForTimeout(300);
  ok(await p.locator('[data-rail="realm:budget"][aria-pressed="true"]').count() === 1 && await p.evaluate(() => document.querySelector('#card').hidden), 'Books closes it on the books');
  await p.click('#ticker .res[data-fig="total product"] .v'); await p.waitForTimeout(300);
  await p.click('#card [data-figopen="goods flow"]'); w = await look();
  ok(!!w && w.rows === 8, 'the Product window leads to it');
  await p.click('#figclose'); ok(await p.evaluate(() => document.querySelector('#card').hidden), 'Close shuts it');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join('; ') : ''));
  await b.close(); console.log(failed ? failed + ' failed' : 'all pass'); process.exit(failed ? 1 : 0);
})();
