// Page test: towns, armies, fields, roads and buildings on the map (M8 slice 4, items 398, 399,
// 229, 400). Thesis: towns stand where
// people live and banners where a realm keeps its arms, and both come in as the map is zoomed.
// Counter: the engine keeps a region's people and a realm's arms as numbers, not places, so a
// map can draw towns and columns that tell the player something the engine does not hold, and a
// map that shows them at every zoom buries the borders. Synthesis: read what the page holds
// against the frame (a town for every 3,000 of a region's people, a banner at a realm's seat in
// peace and at its fronts in war), then draw the map whole and near and count what is drawn.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/living.js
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
  // a world eighty years on, where wars are more often under way
  await p.click('[data-era="80"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.mouse.move(5, 5);
  const L = await p.evaluate(() => STRATA_BENCH.living());
  const R = L.per.length;
  ok(L.seats === R && L.per.every(n => n >= 1), `every region has its seat's town (${L.seats} of ${R})`);
  const want = L.pop.map((x, r) => Math.max(1, Math.min(L.sites[r], Math.round(x / 3000))));
  ok(L.per.every((n, r) => n === want[r]), `a town for every 3,000 of a region's people (${L.towns} towns, ${L.houses} houses; most ${Math.max(...L.per)}, fewest ${Math.min(...L.per)})`);
  ok(L.sites.every(n => n >= 2), `each region keeps places for towns to grow on (${Math.min(...L.sites)} to ${Math.max(...L.sites)})`);
  // banners: one at the seat of every realm in arms at peace, at its fronts in war
  const info = await p.evaluate(() => {
    const F = STRATA_BENCH.living(), reg = i => STRATA_BENCH.regionOf(i);
    return { armies: F.armies.map(([i, m, q]) => [reg(i), m, q]), fronts: STRATA_BENCH.fronts() };
  });
  const armed = L.mil.map((m, q) => m > 0 && L.pseat[q] >= 0 ? q : -1).filter(q => q >= 0);
  const atWar = new Set(Object.keys(info.fronts).map(Number));
  ok(armed.every(q => info.armies.some(a => a[2] === q)), `every realm in arms has a banner (${armed.length} realms, ${info.armies.length} banners)`);
  ok(info.armies.every(([r, , q]) => atWar.has(q) ? info.fronts[q].includes(r) : r === L.pseat[q]), `at peace a realm's banner stands at its seat, at war on its fronts (${atWar.size} realms at war)`);
  const sum = q => info.armies.filter(a => a[2] === q).reduce((s, a) => s + a[1], 0);
  ok(armed.every(q => Math.abs(sum(q) - L.mil[q]) <= 0.02 * L.mil[q] + 0.05), 'the banners of a realm hold its whole strength, split among its fronts');
  // fields, roads and buildings (0.102.0): as many as the engine's levels, roads by the works built
  const Wy = await p.evaluate(() => STRATA_BENCH.ways());
  const farms = Wy.lv.reduce((a, l) => a + l[0], 0);
  ok(Wy.fields > 0 && Wy.fields <= 3 * farms, `fields lie round the towns, three tiles a farm level at most (${Wy.fields} tiles for ${farms} levels)`);
  // (a seat on an island has no way by land to its places over the water: no road is drawn there)
  const walked = Wy.trees.filter(n => n >= 1).length;
  ok(walked >= 0.8 * R && Wy.links >= R / 2, `regions have ways from their places to their seats, and the seats are joined (${walked} of ${R} regions, ${Wy.links} ways between seats)`);
  const built = new Set(Wy.roadsBuilt);
  ok(Wy.gr.every((g, r) => (g > 0) === built.has(r) && (g === 2) === (built.has(r) && Wy.tools[r] >= 12)), `a region's tracks are made roads only where it has built a road, railways once its tools reach 12 (${Wy.gr.filter(g => g === 0).length} with tracks, ${Wy.gr.filter(g => g === 1).length} roads, ${Wy.gr.filter(g => g === 2).length} railways)`);
  ok(Wy.marks.every((m, r) => m[0] <= 6 && m[1] <= 6) && Wy.shops > 0, `mines and fuel works have their places, mills and forges stand in the towns (${Wy.shops} in towns)`);
  // drawn whole, the map shows none of it; near, all of it, the seat's own town among them
  // (a seat taken opens on the whole realm, item 451: the whole map is one press away)
  await p.click('#mapzoom [data-z="0"]'); await p.waitForTimeout(400);
  const whole = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(whole.every(x => x === 0), `the whole map draws no towns, banners or buildings (${whole})`);
  const seat = await p.evaluate(() => STRATA_BENCH.seatTile());
  await p.evaluate(i => STRATA_BENCH.look(i, 4), seat); await p.waitForTimeout(300);
  const mid = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(mid[0] > 0 && mid[1] > 0 && mid[2] === 0, `zoomed in, towns and banners show, the seat still under its mark (${mid})`);
  await p.evaluate(i => STRATA_BENCH.look(i, 16), seat); await p.waitForTimeout(300);
  const near = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(near[2] > 0 && near[1] > 0, `near, the seat's own town is drawn beside its banner (${near})`);
  // item 900 (Raven, 23 Dec: "some of my city's buildings appear on the sea"): no house or works takes ground whose middle is water
  { const [wet, all] = await p.evaluate(() => STRATA_BENCH.townsWet()); ok(wet === 0 && all > 100, `no town sets a building on water (${wet} of ${all} pictures)`); }
  await p.evaluate(i => STRATA_BENCH.look(i, 9), seat); await p.waitForTimeout(300);
  const nine = await p.evaluate(() => STRATA_BENCH.livingDrawn());
  ok(nine[3] > 0, `nearer, the buildings show (${nine[3]} drawn)`);
  await p.evaluate(i => STRATA_BENCH.look(i, 16), seat); await p.waitForTimeout(300);
  // near, the night falls on each tile evenly (a dither of whole tiles reads as a chequerboard)
  const n = await p.evaluate(() => STRATA_BENCH.night());
  ok(n.dith === false, 'near, the night is shaded tile by tile, not dithered');
  // paused, nothing moves: the towns and banners change only when the engine's frame does
  const a = await p.evaluate(() => JSON.stringify(STRATA_BENCH.living().armies)); await p.waitForTimeout(1200);
  const c = await p.evaluate(() => JSON.stringify(STRATA_BENCH.living().armies));
  ok(a === c, 'paused, the banners hold still');
  // works going up carry how far along they are, and rise out of their scaffolds by it (item 63)
  const wk = await p.evaluate(() => STRATA_BENCH.wk());
  ok(wk.length > 0 && wk.every(w => w.length === 5 && w[4] >= 0 && w[4] <= 1 && (!w[2] || w[4] === 1)), `each work carries the share of its months done (${wk.filter(w => !w[2]).length} going up)`);
  // picket lines (item 63): a figure for every twentieth of a region's hands out, ten at most
  const Pk = await p.evaluate(() => STRATA_BENCH.pickets());
  ok(Pk.counts.every((n, r) => n === (Pk.out[r] > 0.004 ? Math.min(10, Math.ceil(Pk.out[r] / 0.05 - 1e-9)) : 0)), `a picket for every twentieth of a region's hands out, ten at most (${Pk.counts.filter(n => n).length} regions with hands out)`);
  const pr = Pk.counts.findIndex(n => n > 0);
  if (pr >= 0) {
    await p.evaluate(i => STRATA_BENCH.look(i, 12), Pk.at[pr]); await p.waitForTimeout(400);
    const q0 = await p.evaluate(() => STRATA_BENCH.pickets()); await p.waitForTimeout(1000);
    const q1 = await p.evaluate(() => STRATA_BENCH.pickets());
    ok(q0.drawn > 0 && q0.step === q1.step, `near, the picket line stands at its town, and holds still while paused (${Pk.counts[pr]} figures)`);
  } else console.log('note no hands out in this world: the picket line is not drawn');
  // the debates at the seats (item 63): a house over each seat with a bill on its table, as many
  // benches for it as it has come, the side its backing favours standing while the clock runs
  const Db = await p.evaluate(() => STRATA_BENCH.debates());
  ok(Db.bl.every((b, k) => b.length === 6 && b[1] >= -0.5 && b[1] <= 1 && Db.ayes[k] === Math.round(9 * (b[1] + 0.5) / 1.5) && Db.at[k] >= 0), `a bill on a realm's table fills as many of nine benches as it has come (${Db.bl.length} bills: ${Db.bl.map((b, k) => Db.ayes[k]).join(' ')})`);
  if (Db.bl.length) {
    await p.evaluate(i => STRATA_BENCH.look(i, 12), Db.at[0]); await p.waitForTimeout(400);
    const d0 = await p.evaluate(() => STRATA_BENCH.debates()); await p.waitForTimeout(1000);
    const d1 = await p.evaluate(() => STRATA_BENCH.debates());
    ok(d0.on && d0.drawn > 0 && d0.step === d1.step && /On the table/.test(d0.line[0]), `near, the house sits over the seat and holds still while paused (${d0.line[0].replace(/<[^>]+>/g, '')})`);
    await p.click('#strata [data-stratum="3"]'); await p.waitForTimeout(300);
    const d2 = await p.evaluate(() => STRATA_BENCH.debates());
    ok(!d2.on && d2.drawn === 0, 'peeling the superstructure takes the debates away');
    await p.click('#strata [data-stratum="3"]'); await p.waitForTimeout(200);
  } else console.log('note no bill on any table in this world: no debate is drawn');
  // figures thrown up from the map (item 375): run months at speed 4 until one throws figures
  // up (most months move nothing past the line); each region's large changes rise beside its
  // seat, two at most, then settle and hold still while paused
  await p.click('#speed [data-s="4"]'); await p.click('#play');
  let Fl = null;
  for (let i = 0; i < 220; i++) {
    await p.waitForTimeout(150);
    if (!(await p.$eval('#card', c => c.hidden))) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(100); if (await p.$eval('#play', x => x.getAttribute('aria-pressed') !== 'true')) await p.click('#play').catch(() => {}); continue; }
    Fl = await p.evaluate(() => STRATA_BENCH.floats()); if (Fl.was && Fl.list.length) break;
  }
  if (await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true')) await p.click('#play');
  await p.click('#speed [data-s="3"]');
  for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  Fl = await p.evaluate(() => STRATA_BENCH.floats());
  const big = (w, n) => { if (!w || !n || w[0] !== n[0]) return 0; return (Math.abs(n[2] - w[2]) >= 0.03 ? 1 : 0) + (Math.abs(n[3] - w[3]) >= 0.03 ? 1 : 0) + (w[1] > 0 && Math.abs(n[1] - w[1]) / w[1] >= 0.02 ? 1 : 0); };
  if (Fl.was && Fl.list.length) {
    const per = new Map(); for (const [r] of Fl.list) per.set(r, (per.get(r) || 0) + 1);
    const moved = Fl.now.map((n, r) => big(Fl.was[r], n)), others = moved.filter((m, r) => m && !Fl.mine[r]).length;
    ok(Fl.now.every((n, r) => !per.has(r) || per.get(r) === Math.min(2, moved[r])) && Fl.now.every((n, r) => !Fl.mine[r] || (per.get(r) || 0) === Math.min(2, moved[r])), `a month throws up a region's changes past the line, two at most, and every one of your own regions' (${Fl.list.length} figures in ${per.size} regions: ${Fl.list.slice(0, 3).map(x => x[1]).join(', ')})`);
    ok([...per.keys()].filter(r => !Fl.mine[r]).length === Math.min(6, others), `beyond your realm only the six regions moved most (${others} moved past the line)`);
    const r0 = Fl.list[0][0];
    await p.evaluate(([i, z]) => STRATA_BENCH.look(i, z), [Fl.cap[r0], Fl.mine[r0] ? 4 : 8]); await p.waitForTimeout(500);
    const a = await p.evaluate(() => STRATA_BENCH.floats()); await p.waitForTimeout(800); const c = await p.evaluate(() => STRATA_BENCH.floats());
    ok(a.on && a.drawn > 0 && a.age === c.age, `near, the figures stand beside the seat and hold still while paused (${a.drawn} drawn)`);
    await p.evaluate(i => STRATA_BENCH.look(i, 1), Fl.cap[r0]); await p.waitForTimeout(400);
    const d = await p.evaluate(() => STRATA_BENCH.floats());
    ok(d.drawn <= Fl.list.filter(x => Fl.mine[x[0]]).length, `from the whole map only your own regions' figures show (${d.drawn})`);
  } else console.log('note no month moved any region past the line in this run');
  // the harvest sweep (item 63): through the year the fields grow, ripen, are reaped from the
  // towns out as the engine's grain comes in, stand in stubble, then lie bare; south of the
  // equator six months on; and every field is some stage, none lost or doubled
  const Hv = await p.evaluate(() => { STRATA_BENCH.ways(); const out = {}; for (const [mo, d] of [[1, 0], [4, 0], [6, 0], [7, 0], [8, 0], [8, 15], [9, 20], [10, 0]]) { out['n' + mo + '.' + d] = STRATA_BENCH.harvestAt(mo, d, false); out['s' + mo + '.' + d] = STRATA_BENCH.harvestAt((mo + 6) % 12, d, true); } return out; });
  const tot = h => h.stages.reduce((a, b) => a + b, 0), all = tot(Hv['n4.0']), blight = Hv['n4.0'].stages[4], sAll = tot(Hv['s4.0']);
  const keys = ['1.0', '4.0', '6.0', '7.0', '8.0', '8.15', '9.20', '10.0'];
  ok(all > 0 && keys.every(k => tot(Hv['n' + k]) === all && tot(Hv['s' + k]) === sAll), `every field stands at one stage the whole year round (${all} fields north, ${sAll} south)`);
  ok(Hv['n4.0'].stages[0] === all - blight && Hv['n6.0'].stages[1] === all - blight, `in the north the crop is green in May and gold in July, but for what the weather blighted (${blight} fields)`);
  const r = k => Hv['n' + k].reapedShare;
  ok(r('7.0') === 0 && r('8.0') > 0.2 && r('8.0') < 0.4 && r('8.15') > r('8.0') && r('9.20') > r('8.15') && r('9.20') < 1, `the reaping follows the grain coming in: none on 1 August, ${Math.round(r('8.0') * 100)}% by September, ${Math.round(r('8.15') * 100)}% mid-September, ${Math.round(r('9.20') * 100)}% late October`);
  ok(Hv['n10.0'].stages[2] + Hv['n10.0'].stages[4] === all && Hv['n1.0'].stages[3] === all, `the stubble stands in November and the earth lies bare in winter (${Hv['n10.0'].stages} ; ${Hv['n1.0'].stages})`);
  // (each region rounds its own reaped fields, so the two halves' shares agree to that rounding)
  const slack = h => 0.5 * h.regions / Math.max(1, tot(h)) + 0.005;
  ok(sAll === 0 || keys.every(k => Hv['s' + k].bases === Hv['n' + k].bases && Math.abs(Hv['s' + k].reapedShare - Hv['n' + k].reapedShare) <= slack(Hv['s' + k]) + slack(Hv['n' + k])), `south of the equator the same year comes six months on (${keys.map(k => Hv['s' + k].bases + '/' + Math.round(100 * Hv['s' + k].reapedShare)).join(' ')})`);
  // the Buildings page shows each building as the map draws it
  await p.evaluate(() => strataPanel.open('region')); await p.waitForTimeout(250);
  const sub = await p.$('#pane-region [data-sub="buildings"]');
  if (sub) { await sub.click(); await p.waitForTimeout(250); }
  const icons = await p.$$eval('#pane-region img.bico', xs => xs.filter(x => x.offsetParent && x.naturalWidth > 0).length);
  ok(icons === 8, `the Buildings page shows a picture of each building (${icons} of 8)`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
