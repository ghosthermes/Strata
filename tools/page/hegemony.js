// Page test: the hegemony read (item 429, superstructure slice 1). Thesis: the engine's consent,
// hegemony, the hour and the laws' compliance are shown as badges and bars on the realm's and
// the region's Hegemony pages, and as a chart on the map. Counter: a read that does not add up
// (consent outside its formula, a band without its hour), or that moves while the page is
// paused, teaches the player something false and breaks rule 388. Synthesis: check the figures
// against their formula, the pages and the map view, and that a paused page holds still.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/hegemony.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  const R = await p.evaluate(() => STRATA_BENCH.living().per.length);
  let H = await p.evaluate(() => STRATA_BENCH.hegemony());
  const j = H.j;
  ok(H.all === R, `every region has a read for the map (${H.all} of ${R})`);
  ok(j && j.h >= 0 && j.h <= 1 && j.band >= 0 && j.band <= 2 && j.hour >= 0.5 && j.hour <= 2, `the seat's hegemony ${j && j.h} and hour ${j && j.hour} (band ${j && j.band}) in range`);
  // (the page holds the hour to two places and the band from the engine's unrounded figure, so a
  // figure within half a hundredth of a boundary may carry either neighbour's name)
  const bandOf = h => h > 1.5 ? 2 : h >= 0.9 ? 1 : 0;
  ok(j.band === bandOf(j.hour) || j.band === bandOf(j.hour - 0.005) || j.band === bandOf(j.hour + 0.005), `the hour's name follows its figure (hour ${j.hour}, band ${j.band})`);
  // (with no ruling class there is no ruling creed, and nobody consents to it)
  // (where trained trades drift, item 476, a share d of the one exploited class reads the ruling
  // creed through the payer's: its consent is 1 - d of the formula's and d of the payer's, which
  // is 1 where the payer's creed rules and otherwise somewhere from 1 - own to 1)
  const plain = ([k, sh, own, ag, c, cr]) => j.ruling === null ? 0 : cr === j.ruling ? 1 : (1 - own) + own * ag;
  const off = j.classes.filter(x => !(Math.abs(x[4] - plain(x)) < 0.03));
  const drifted = x => { if (!j.drift) return false; const [d, pc] = j.drift, base = (1 - d) * plain(x); return x[4] < base + d + 0.03 && x[4] > base + (pc === j.ruling ? d : d * (1 - x[2])) - 0.03; };
  ok(j.classes.length > 0 && j.classes.every(x => x[4] >= 0 && x[4] <= 1) && (off.length === 0 || off.length === 1 && drifted(off[0])), `consent follows its formula for each of ${j.classes.length} classes${off.length ? ", one through the payer's creed" : ''}` + (off.length ? ' ' + JSON.stringify([off, j.drift, j.ruling]) : ''));
  const people = j.classes.reduce((s, c) => s + c[1], 0), mean = j.classes.reduce((s, c) => s + c[1] * c[4], 0) / people;
  ok(Math.abs(mean - j.h) < 0.02, `hegemony is consent by people (${mean.toFixed(3)} against ${j.h})`);
  ok(j.laws.every(([l, fit, comp, name, carried]) => name && Math.abs(comp - carried * (0.3 + 0.7 * (0.5 * fit + 0.5 * j.h))) < 0.02), `the compliance of ${j.laws.length} laws in force follows fit, hegemony and what the region's offices carry out`);
  ok(/Hegemony of/.test(H.html) && /the hour: (settled|stirring|open)/.test(H.html), 'the Hegemony page leads with its badges');
  // the realm's Hegemony page
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(300);
  await p.evaluate(() => strataPanel.open('realm', 'hegemony')); await p.waitForTimeout(400);
  const shown = await p.evaluate(() => { const d = [...document.querySelectorAll('#pane-realm > div')].find(x => x.dataset.sub === 'hegemony'); return d && !d.hidden ? d.textContent : ''; });
  ok(/Hegemony of/.test(shown) && (!j.laws.length || /compliance/.test(shown)), `the realm has a Hegemony page with consent${j.laws.length ? ' and compliance' : ' (no law in force here)'}`);
  // paused, it holds still
  await p.waitForTimeout(1200);
  const again = await p.evaluate(() => { const d = [...document.querySelectorAll('#pane-realm > div')].find(x => x.dataset.sub === 'hegemony'); return d ? d.textContent : ''; });
  ok(again === shown, 'paused, the page holds still');
  // the state's line and the apparatuses (item 430)
  const sub = () => p.evaluate(() => { const d = [...document.querySelectorAll('#pane-realm > div')].find(x => x.dataset.sub === 'hegemony'); return d ? d.textContent : ''; });
  if (/intellectuals/.test(shown)) {
    await p.click('#pane-realm [data-line="0"]'); await p.waitForTimeout(400);
    ok(/censorship: Censored/.test(await sub()), 'the state\'s line is set from its five settings');
    const before = await p.evaluate(() => (STRATA_BENCH.hegemony().j.app || []).map(a => a[0]).join());
    const raise = await p.$('#pane-realm [data-raise]:not([disabled])');
    if (raise) {
      await raise.click(); await p.waitForTimeout(400);
      const after = await p.evaluate(() => (STRATA_BENCH.hegemony().j.app || []).map(a => a[0]).join());
      ok(after !== before, `an apparatus is raised a level (${before} to ${after})`);
    }
  } else ok(false, 'the realm\'s Hegemony page shows its intellectuals');
  // the doctrine and a congress (item 432)
  if (/Doctrine of/.test(await sub())) {
    await p.evaluate(() => document.querySelectorAll('#pane-realm details[data-dk=docrest]').forEach(d => { d.open = true; }));
    const amend = await p.$$('#pane-realm [data-amend]:not([disabled])');
    if (amend.length) {
      const d0 = await p.evaluate(() => STRATA_BENCH.hegemony().j.doc[1]);
      await amend[amend.length - 1].click(); await p.waitForTimeout(300);
      await p.click('#pane-realm [data-congress]'); await p.waitForTimeout(400);
      const d = await p.evaluate(() => STRATA_BENCH.hegemony().j.doc);
      ok(d[5] >= 0 && !d[2], `a congress sits and closes until the next (drift ${d0} to ${d[1]})`);
    } else ok(/next congress/.test(await sub()), 'the doctrine says when the next congress sits');
  } else ok(false, 'the seat\'s Hegemony page shows its doctrine');
  // the map's Hegemony view
  await p.selectOption('#overlay', 'hegemony'); await p.waitForTimeout(600);
  const key = await p.evaluate(() => document.getElementById('key').textContent);
  ok(/organic crisis/.test(key), 'the map has a Hegemony view with its key');
  H = await p.evaluate(() => STRATA_BENCH.hegemony());
  ok(H.stain[1] > 0 && H.stain[1] <= 1, `the seat's stain weighs ${H.stain[1].toFixed(2)}`);
  if (process.env.PROMO) { await p.screenshot({ path: process.env.PROMO }); }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
