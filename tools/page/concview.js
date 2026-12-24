// Page test: the map's view of concentration (item 514, the credit Update). Thesis: the figure
// stands on each region's page and in the realm's overview. Counter: where capital is gathering is
// a question about the whole map, and the cointegration checklist (337) asks every expansion for a
// map overlay. Synthesis: a view in the menu with its swatch and its own explanation, each region
// stained by its figure, the lands lettered by band (Many houses, Gathering, A few houses, Cartel
// ground) with the figure, and nothing thrown on the way.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/concview.js [shot-prefix]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=77&era=160';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const shot = process.argv[2];
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: shot ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => { const c = document.querySelector('#card'); if (c) c.hidden = true; });
  const opt = await p.$eval('#overlay option[value="concentration"]', o => [o.textContent, o.dataset.note]).catch(() => null);
  ok(opt && /Concentration/.test(opt[0]) && opt[1].length > 10, `the view is in the menu with a line on what it shows (${opt && opt[1]})`);
  await p.click('#modebtn'); await p.waitForTimeout(300);
  const row = await p.$eval('#modemenu [data-mode="concentration"]', x => [x.dataset.t, getComputedStyle(x.querySelector('.sw')).backgroundColor]).catch(() => null);
  ok(row && row[0] === 'view-concentration' && row[1] !== 'rgba(0, 0, 0, 0)', `its row carries a swatch and its own explanation (${row})`);
  // (a tip opened by the keyboard's focus can lie over the lower rows, so the press is made on the row itself)
  await p.evaluate(() => document.querySelector('#modemenu [data-mode="concentration"]').click());
  // (the lands are lettered a frame or two after the view changes, later on a loaded machine: wait for them, not for a fixed time)
  await p.waitForFunction(() => { const l = window.__strata.lands() || []; return l.length > 0 && l.every(x => /houses|gathering|cartel/i.test(x.name)); }, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(300);
  const conc = await p.evaluate(() => window.__strata.frame().r.map(r => r[24]));
  const lands = await p.evaluate(() => (window.__strata.lands() || []).map(l => l.name.replace(/\s+\d+%.*$/, '').toLowerCase()));
  const BANDS = ['many houses', 'gathering', 'a few houses', 'cartel ground'];
  ok(lands.length > 0 && lands.every(n => BANDS.includes(n)), `the lands are lettered by how far capital has gathered (${[...new Set(lands)].join(', ')})`);
  const top = Math.max(...conc), want = top >= 0.5 ? 'cartel ground' : top >= 0.3 ? 'a few houses' : top >= 0.1 ? 'gathering' : 'many houses';
  ok(lands.includes(want), `the region where the most is held (${top}) reads ${want}`);
  if (shot) await p.screenshot({ path: shot + '-concentration.png' });
  // (item 1049: the stain was squares that grew with the zoom, as large as a town near by)
  for (const z of [1, 4, 12]) {
    await p.evaluate(z => STRATA_BENCH.look(STRATA_BENCH.seatTile(), z), z); await p.waitForTimeout(600);
    const g = await p.evaluate(() => STRATA_BENCH.stain());
    ok(g && Math.abs(g.grain - 2) < 0.01 && g.part > 0, `at zoom ${z} the stain is laid in grains of two pixels (${g && g.grain.toFixed(2)}, over ${g && (100 * g.part).toFixed(1)}% of the sheets)`);
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
